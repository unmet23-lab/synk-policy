// Anonymous interaction states outside the normal crawl. Keep the approved images
// read-only. Changed pixels need review, incomplete evidence fails the check.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {createBrowserProbe} from './browser-probe.mjs';
import {canRetryScenario} from './scenario-recovery.mjs';
import {classify, ODIFF_OPTIONS, stableShot, FIXED_TIME, tilesOf, stitchJpeg} from './visual.mjs';

const sha = data => createHash('sha256').update(data).digest('hex');
const widths = {desktop: 1440, mobile: 390, narrow: 320};
const both = ['mobile', 'desktop'], all = ['narrow', ...both];
export const states = [
  ['/account/client.html', all, 'client'],
  ['/account/platform.html#discover', all, 'news'],
  ['/shift/solio/#downloads', both, 'downloads'],
  ['/entertainment/contents/#ct-panel-4', both, 'studios'],
  ['/en/entertainment/contents/#ct-panel-4', both, 'studios'],
  ['/study-abroad/topik-expiry/#sample', both, 'expiry'],
  ['/path/app/#explore', both, 'jobs'],
  ['/name/', ['narrow'], 'name'],
  ['/name/family/', ['narrow'], 'name'],
  ...['ko', 'mn', 'en'].map(lang => ['/world/seoul-arrival/?lang=' + lang, ['narrow'], 'seoul'])
].flatMap(([route, devices, kind]) => devices.map(device => ({route, device, kind})));

const idiomRoot = '/en/korean/idioms/w/';
export function inventory(dir, staticPaths) {
  const {shots} = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json')));
  const files = new Set();
  for (const devices of Object.values(shots)) for (const {file, sha256} of Object.values(devices)) {
    assert.match(file, /^(?:[\w-]+\/)+[\w-]+\.(?:jpg|png)$/);
    assert.ok(!files.has(file), 'Duplicate baseline: ' + file);
    files.add(file);
    assert.equal(sha(fs.readFileSync(path.join(dir, file))), sha256, 'Baseline hash: ' + file);
  }
  assert.ok(files.size >= 221, 'Incomplete supplemental baseline');
  const routes = Object.keys(shots).filter(r => r.startsWith(idiomRoot)).sort();
  assert.ok(routes.includes(idiomRoot) && routes.length >= 89, 'Incomplete idiom baseline');
  const entries = [...staticPaths].filter(f => f.startsWith(idiomRoot.slice(1)) && f.endsWith('/index.html'));
  assert.deepEqual(entries.sort(), routes.map(r => r.slice(1) + 'index.html').sort(), 'Idiom pages and baselines differ');
  const idioms = routes.flatMap(route => {
    const slug = route === idiomRoot ? 'w' : route.slice(idiomRoot.length, -1);
    assert.match(route, /^\/en\/korean\/idioms\/w\/(?:[a-z0-9-]+\/)?$/);
    assert.deepEqual(Object.keys(shots[route]).sort(), ['desktop', 'mobile']);
    return both.map(device => {
      assert.equal(shots[route][device].file, 'idioms/' + device + '/' + slug + '.jpg');
      return {route, device, kind: 'idiom'};
    });
  });
  const selected = [...states, ...idioms].map(item => {
    const row = shots[item.route]?.[item.device];
    assert.ok(row, 'Missing state: ' + item.route + ' ' + item.device);
    return {...item, file: row.file, expected: row.sha256};
  });
  return {verified: files.size, selected};
}

export function validateDownloads(version, urls) {
  assert.match(version, /^\d+\.\d+\.\d+$/);
  const prefix = 'https://github.com/unmet23-lab/synk-policy/releases/download/platform-preview-' + version + '/SYNK-Platform-Preview-' + version + '-';
  assert.equal(urls.length, 3);
  for (const suffix of ['win-x64.exe', 'mac-arm64.dmg', 'mac-x64.dmg']) {
    assert.ok(urls.some(url => url.startsWith(prefix) && /^[\w.-]+$/.test(url.slice(prefix.length)) && url.endsWith('-' + suffix)), 'Missing installer ' + suffix);
  }
}

async function center(locator) {
  await locator.waitFor({state: 'visible'});
  await locator.evaluate(el => el.scrollIntoView({block: 'center', behavior: 'instant'}));
}
async function prepare(page, base, {route, kind}) {
  const url = base + (kind === 'news' ? route : route.split('#')[0]);
  const open = async (guest = false) => {
    const response = await page.goto(url, {timeout: 30000, waitUntil: 'load'});
    // Changing just the hash on the already loaded guest page returns null.
    if (!guest || response) assert.equal(response?.status(), 200, route);
    assert.equal(page.url().split('#')[0], url.split('#')[0]);
  };
  await open();
  let target = page;
  if (kind === 'news') {
    await page.getByText('로그인 없이 둘러보기', {exact: true}).first().click();
    await page.waitForTimeout(650);
    await open(true);
    const title = page.locator('.news-section .news-title').last();
    await page.waitForTimeout(950);
    await center(title);
  } else if (kind === 'jobs') {
    const goal = page.getByText('한국에서 일하고 싶어요', {exact: true}).filter({visible: true}).first();
    const nav = page.locator('[data-page=explore]:visible').first();
    const more = page.getByText('더 보기', {exact: true}).filter({visible: true}).first();
    await goal.or(nav).or(more).first().waitFor({state: 'visible'});
    if (await goal.isVisible()) await goal.click();
    await nav.or(more).first().waitFor({state: 'visible'});
    if (!await nav.isVisible()) await more.click();
    await nav.click();
    await page.locator('.jobs-results a[href]').first().waitFor({state: 'visible'});
    await page.mouse.move(0, 0);
    await page.evaluate(() => scrollTo(0, 0));
  } else if (kind === 'downloads') {
    const version = await page.locator('[data-platform-version]').getAttribute('data-platform-version');
    validateDownloads(version, await page.locator('[data-platform-downloads] a[href]').evaluateAll(links => links.map(a => a.href)));
    const label = page.getByText('Preview ' + version).first();
    await center(label);
    await page.waitForTimeout(350);
    await center(label);
  } else if (kind === 'studios') {
    await page.locator('#ct-tab-4').click();
    await page.mouse.move(0, 0);
    target = page.locator('#ct-panel-4');
    await center(target);
    assert.equal(await target.locator('a[href]').count(), 3);
  } else if (kind === 'expiry') {
    await page.locator('[data-lang=ko]').click();
    await page.locator('#date').fill('2026-05-29');
    await page.locator('#date').blur();
    await page.locator('#save').waitFor({state: 'visible'});
    assert.match(await page.locator('body').innerText(), /2028년\s*5월\s*28일/);
    await page.evaluate(() => scrollTo(0, 0));
  }
  await page.evaluate(() => document.fonts.ready);
  if (kind !== 'idiom') await page.waitForTimeout(950);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Horizontal overflow');
  const opts = {animations: 'disabled', caret: 'hide',
    ...(['name', 'seoul'].includes(kind) ? {type: 'png'} : {type: 'jpeg', quality: ['studios', 'downloads'].includes(kind) ? 90 : 88})};
  if (kind === 'name') opts.clip = {x: 0, y: 0, width: 320, height: 180};
  if (['client', 'expiry'].includes(kind)) opts.fullPage = true;
  if (['jobs', 'idiom'].includes(kind)) {
    opts.fullPage = true;
    opts.quality = kind === 'jobs' ? 85 : 86;
  }
  if (opts.fullPage) return fullPageJpeg(page, opts);
  return stableShot(page, () => target.screenshot(opts));
}

// SwiftShader wraps the image at device row 8192 even when two consecutive shots agree.
export async function fullPageJpeg(page, opts) {
  const {width} = page.viewportSize();
  const {height, scale} = await page.evaluate(() => ({
    height: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
    scale: window.devicePixelRatio
  }));
  const tiles = tilesOf(Math.ceil(height * scale), 1);
  if (tiles.length <= 1) return stableShot(page, () => page.screenshot(opts));
  const stable = await stableShot(page, async () => {
    const parts = [];
    for (const tile of tiles) {
      const y = tile.y / scale;
      parts.push(await page.screenshot({type: 'png', fullPage: true, animations: opts.animations, caret: opts.caret,
        clip: {x: 0, width, y, height: Math.min(tile.height / scale, height - y)}}));
    }
    return parts;
  });
  const image = await stitchJpeg(page, stable.image, opts.quality);
  assert.ok(image.length, 'Empty full-page capture');
  assert.equal(await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)),
    height, 'Document height changed during capture');
  return {...stable, image, tiles: tiles.length};
}

async function capture({browser, base, staticPaths}, state) {
  const width = widths[state.device], mobile = width < 500;
  const device = {viewport: {width, height: state.kind === 'seoul' ? 640 : mobile ? 844 : 900},
    isMobile: mobile, hasTouch: mobile, deviceScaleFactor: !mobile && ['jobs', 'idiom'].includes(state.kind) ? 0.5 : 1,
    locale: state.kind === 'idiom' ? 'en-US' : 'ko-KR', timezoneId: 'Asia/Seoul', reducedMotion: 'reduce'};
  const probe = await createBrowserProbe({browser, base, staticPaths, route: state.route.split('#')[0], device});
  const {context, page} = probe;
  try {
    page.setDefaultTimeout(12000);
    // Ignore visit counters and never submit the sample or any guest actions.
    await context.route('**/*', r => ['GET', 'HEAD'].includes(r.request().method()) ? r.fallback() : r.fulfill({status: 204}));
    await page.clock.setFixedTime(new Date(FIXED_TIME));
    let shot, exception;
    try { shot = await prepare(page, base, state); }
    catch (e) { exception = e.message; }
    return {shot, network: probe.snapshot({exception})};
  } finally { await context.close(); }
}

export async function runExtended(opts, observe = capture) {
  const {base, baselineDir, shotsDir, diffDir, odiff} = opts;
  const {verified, selected} = inventory(baselineDir, opts.staticPaths);
  const result = {verified, planned: selected.length, checked: 0, errors: [], retries: [], changed: [], shots: []};
  for (const state of selected) {
    const {file, expected} = state;
    let retry;
    try {
      let {shot, network} = await observe(opts, state);
      if (network.bad.length && canRetryScenario(network, base)) {
        retry = {file, first: network.bad, recovered: false};
        result.retries.push(retry);
        await new Promise(resolve => setTimeout(resolve, 1500));
        ({shot, network} = await observe(opts, state));
        if (network.writeRequests?.length) throw Error('Write attempted during retry');
      }
      if (network.bad.length) throw Error(network.bad.join(', ').slice(0, 500));
      if (!shot || shot.unstable) throw Error('Unstable screenshot');
      const dest = path.join(shotsDir, file), diff = path.join(diffDir, file + '.png');
      fs.mkdirSync(path.dirname(dest), {recursive: true});
      fs.mkdirSync(path.dirname(diff), {recursive: true});
      fs.writeFileSync(dest, shot.image);
      const compared = await odiff.compare(path.join(baselineDir, file), dest, diff, {...ODIFF_OPTIONS, diffOverlay: true});
      const verdict = classify(compared);
      if (verdict === 'missing') throw Error('Missing comparison');
      const row = {file, expected, sha256: sha(shot.image), verdict, percent: compared.diffPercentage ?? null};
      result.shots.push(row);
      if (verdict !== 'same') result.changed.push(file);
      result.checked++;
      if (retry) retry.recovered = true;
    } catch (err) { result.errors.push({file, message: err.message}); }
  }
  return result;
}
export function extendedSummary(result) {
  return ['추가 기준 사진 ' + result.verified + '장 파일 확인, 이번 배포 촬영과 비교 ' + result.checked + '/' + result.planned + '장, 재시도 ' + result.retries.length + '건',
    ...result.changed.map(file => '- 변경 확인 필요 ' + file)];
}
export function completeCrawl(visual, a11y, expected) {
  return [visual, a11y].every(r => r?.checked === expected && r.errors?.length === 0);
}
