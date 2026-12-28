// 기준 이미지·접근성(2026-10-21). 쪽마다 컴퓨터·휴대폰 전체 화면을 찍어 baseline/의 기준 그림과 odiff로 견주고,
// axe로 접근성 규칙을 재어 기준(baseline/axe.json)에 없던 위반을 센다.
// 기준은 이 점검이 바꾸지 않는다. 의도한 변경일 때만 SYNK-appsscript의 `node tools/공개.js 기준 …`이
// 이 점검이 남긴 그 회차 캡처(아티팩트 site-check-shots)를 골라 기준으로 올린다.
// 그림: 컴퓨터 0.5배(720px 폭)·휴대폰 1배(390px 폭) JPEG, 높이 12000px까지 — 33쪽 × 2기기 한 벌이 14MB 안팎(10-21 실측).
// 한 번에 찍는 높이는 장치 화소 8192까지다(10-26) — CI 실행기의 소프트웨어 GPU(SwiftShader)는 그보다 긴 전체 화면을 8192행부터
// 쪽 머리로 되풀이해 찍는다. 그보다 긴 그림(휴대폰의 긴 쪽)은 고르게 나눠 PNG로 찍고 그 쪽에서 떼어 둔 캔버스로 이어 JPEG 한 장으로 만든다.
// 흔들림: 두 번 잇달아 같은 그림이 나올 때까지(최대 6번) 찍고, 끝내 같지 않으면 견주지 않고 「흔들림」으로 남긴다
// (10-21 두 회차 견줌에서 /world/는 한 번은 검은 화면, 한 번은 첫 그림이었다). 캔버스·iframe은 아래 captureLayers에서 처리한다.
// 「같은 그림」은 바이트가 같거나, 바이트는 달라도 기준 견주기와 같은 잣대(odiff 같은 옵션 · CHANGE_PERCENT)로 같음인 그림이다(11-21).
// 큰 그림을 줄여 그리는 쪽(새 홈 컴퓨터 — 마을 지도 · 장면 WebP를 0.5배로)은 찍을 때마다 화소 수백 개가 색값 1~2씩 달라
// 바이트가 같은 두 장이 끝내 안 나왔다(새 홈 공개 뒤 일곱 회차 모두 흔들림). 그만한 차이는 기준과 견줘도 같음이라 흔들림으로 뺄 까닭이 없다.
// 동영상은 상자째 가리지 않고 숨긴 채 찍는다(11-07) — 화면 전부를 덮는 쇼릴 위에 얹은 제목 · 단추 · 글(/pulse/ 첫 화면)이 분홍에 묻혀
// 그림 비교의 사각이 됐다. 영상 자체(프레임 · 포스터)는 여전히 견주지 않고, 그 자리에는 영상 뒤 바탕이 찍힌다(hideVideos).
// 새로 생긴 치명(critical) 접근성 위반만 점검을 실패시키고, 그림 차이와 나머지 위반은 보고만 한다.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {openCheckedPage} from './redirect-contract.mjs';
import {createBrowserProbe} from './browser-probe.mjs';
import {canRetryScenario} from './scenario-recovery.mjs';

export const VISUAL_DEVICES = [
  {key: 'desktop', name: '컴퓨터', options: {viewport: {width: 1440, height: 900}, deviceScaleFactor: 0.5}},
  {key: 'mobile', name: '휴대폰', options: {viewport: {width: 390, height: 844}, deviceScaleFactor: 1, isMobile: true, hasTouch: true}},
];
export const FIXED_TIME = '2026-10-01T10:00:00+09:00';
export const MAX_HEIGHT = 12000;
export const TILE_LIMIT = 8192;
export const JPEG_QUALITY = 70;
// 이보다 작은 차이는 같은 것으로 본다 — 10-21 두 회차 견줌에서 흔들리지 않은 쪽의 차이는 모두 0.01% 아래(글자 가장자리 몇십 화소)였다.
export const CHANGE_PERCENT = 0.05;
// odiff 견주기 옵션 — 기준 견주기와 흔들림 판정이 같은 잣대를 쓴다.
export const ODIFF_OPTIONS = {threshold: 0.1, antialiasing: true};
export const IMPACTS = ['critical', 'serious', 'moderate', 'minor'];
export const IMPACT_NAME = {critical: '치명', serious: '심각', moderate: '보통', minor: '가벼움'};
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
export const slugOf = route => route === '/' ? 'home' : route.replace(/^\/+|\/+$/g, '').replace(/\//g, '~');
export const shotFile = (route, device) => `${device}/${slugOf(route)}.jpg`;
export const deviceName = key => VISUAL_DEVICES.find(d => d.key === key)?.name || key;

/** 글꼴·늦게 뜨는 그림을 기다리고 끝까지 한 번 훑는다(스크롤로 나타나는 지면). */
export async function settle(page) {
  await page.waitForLoadState('networkidle', {timeout: 10000}).catch(() => {});
  await page.evaluate(async () => {
    await document.fonts?.ready;
    const end = Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0);
    for (let y = 0; y < end; y += Math.max(400, innerHeight * 0.8)) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); }
    scrollTo(0, 0);
    await Promise.all([...document.images].filter(i => !i.complete).map(i => new Promise(r => {
      i.addEventListener('load', r, {once: true}); i.addEventListener('error', r, {once: true}); setTimeout(r, 4000);
    })));
  }).catch(() => {});
  await page.waitForLoadState('networkidle', {timeout: 5000}).catch(() => {});
}

/**
 * 쪽의 모든 video를 visibility:hidden으로 숨긴다(포스터도 함께 안 보인다) — 겹쳐 놓은 글은 그대로 찍힌다(11-07).
 * 스타일 태그가 아니라 요소마다 CSSOM으로 넣는다: CSP가 인라인 스타일을 막는 쪽에서도 먹고(CSSOM은 CSP 대상이 아니다),
 * 찍는 사이에 스크립트가 새로 붙이는 video도 MutationObserver로 같이 숨긴다.
 */
export async function hideVideos(page) {
  await page.evaluate(() => {
    const hide = root => { for (const v of root.querySelectorAll ? root.querySelectorAll('video') : []) v.style.setProperty('visibility', 'hidden', 'important'); if (root.tagName === 'VIDEO') root.style.setProperty('visibility', 'hidden', 'important'); };
    hide(document);
    new MutationObserver(list => { for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) hide(n); }).observe(document.documentElement, {childList: true, subtree: true});
  }).catch(() => {});
}

/** 위에서 height(CSS px)까지를 scale배로 찍을 조각: 조각마다 장치 화소 limit 아래가 되게 고르게 나눈다(짧으면 한 조각). */
export function tilesOf(height, scale, limit = TILE_LIMIT) {
  const count = Math.max(1, Math.ceil(height * scale / limit));
  const step = Math.ceil(height / count);
  const tiles = [];
  for (let y = 0; y < height; y += step) tiles.push({y, height: Math.min(step, height - y)});
  return tiles;
}

/**
 * 두 번 잇달아 같은 그림이 나올 때까지 찍는다. 끝내 같지 않으면 unstable. shoot은 Buffer나 Buffer 배열(나눠 찍은 조각)을 낸다.
 * near(앞, 뒤)를 주면 바이트가 다른 두 장도 near가 참이면 같은 그림으로 친다(near: true — 뒤 장을 남긴다).
 */
export async function stableShot(page, shoot, {tries = 6, gap = 500, near = null} = {}) {
  const parts = x => Array.isArray(x) ? x : [x];
  const same = (a, b) => parts(a).length === parts(b).length && parts(a).every((x, i) => x.equals(parts(b)[i]));
  let last = await shoot();
  for (let i = 1; i < tries; i++) {
    await page.waitForTimeout(gap);
    const next = await shoot();
    if (same(next, last)) return {image: next, unstable: false, near: false, shots: i + 1};
    if (near && await near(last, next)) return {image: next, unstable: false, near: true, shots: i + 1};
    last = next;
  }
  return {image: last, unstable: true, near: false, shots: tries};
}

/**
 * 흔들림 판정의 「거의 같음」(11-21): 두 캡처(Buffer나 조각 배열)를 조각마다 odiff로 기준 견주기와 같은 옵션으로 견줘
 * 모든 조각이 classify로 same이면 참이다. 조각 수가 다르거나 크기가 다르면(layout) 거짓. 견주기가 실패해도 거짓(옛 판정 그대로).
 * odiff가 없으면 null — stableShot은 바이트만 본다. 견줄 그림은 dir에 잠깐 쓰고 바로 지운다.
 */
export function nearShot(odiff, dir) {
  if (!odiff) return null;
  let n = 0;
  return async (a, b) => {
    const pa = Array.isArray(a) ? a : [a], pb = Array.isArray(b) ? b : [b];
    if (pa.length !== pb.length) return false;
    for (let i = 0; i < pa.length; i++) {
      if (pa[i].equals(pb[i])) continue;
      const ext = pa[i][0] === 0x89 ? 'png' : 'jpg', k = n++;
      const [fa, fb, fd] = [`${k}-a.${ext}`, `${k}-b.${ext}`, `${k}-d.png`].map(f => path.join(dir, f));
      try {
        fs.writeFileSync(fa, pa[i]);
        fs.writeFileSync(fb, pb[i]);
        if (classify(await odiff.compare(fa, fb, fd, {...ODIFF_OPTIONS, noFailOnFsErrors: true})) !== 'same') return false;
      } catch { return false; }
      finally { for (const f of [fa, fb, fd]) fs.rmSync(f, {force: true}); }
    }
    return true;
  };
}

/**
 * 나눠 찍은 쪽의 resize 흔적을 지운다. 실행기 브라우저는 조각을 찍거나 같은 브라우저에 새 쪽을 열 때 가끔 쪽을 4×4로 resize했다가
 * 되돌리는데, 되돌리는 resize 때 배치가 아직 낡아 resize마다 넘침을 재는 쪽 스크립트가 엉뚱하게 판정한다(10-27 진단 —
 * /path/ 휴대폰 가로 칸의 tabindex가 빠져 axe scrollable-region-focusable). 배치가 자리 잡은 뒤 지금 크기로 resize를 한 번 더 보낸다.
 */
export async function replayResize(page) {
  await page.evaluate(() => new Promise(done => {
    const timer = setTimeout(done, 1500);
    const frame = f => requestAnimationFrame(() => requestAnimationFrame(f));
    frame(() => { dispatchEvent(new Event('resize')); frame(() => { clearTimeout(timer); done(); }); });
  })).catch(() => {});
}

/**
 * 나눠 찍은 PNG 조각을 찍은 그 쪽에서, 문서에 붙이지 않은 캔버스에 위아래로 잇고 JPEG로 굽는다(쪽의 화면은 건드리지 않는다).
 * 같은 브라우저에 새 쪽을 열지 않는다 — 열면 위의 4×4 resize가 더 잦다(10-27 진단).
 */
export async function stitchJpeg(page, tiles, quality = JPEG_QUALITY) {
  const data = await page.evaluate(async ({tiles, quality}) => {
    const images = await Promise.all(tiles.map(b64 => createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], {type: 'image/png'}),
      {colorSpaceConversion: 'none', premultiplyAlpha: 'none'})));
    const canvas = document.createElement('canvas');
    canvas.width = images[0].width;
    canvas.height = images.reduce((sum, image) => sum + image.height, 0);
    const g = canvas.getContext('2d');
    let y = 0;
    for (const image of images) { g.drawImage(image, 0, y); y += image.height; image.close(); }
    return canvas.toDataURL('image/jpeg', quality / 100).split(',')[1];
  }, {tiles: tiles.map(b => b.toString('base64')), quality});
  return Buffer.from(data, 'base64');
}

/** axe 위반: CSP가 인라인 스크립트를 막는 쪽(/care/·/fortune/)이 있어 script 태그가 아니라 evaluate로 넣는다(10-21). */
export async function runAxe(page, axeSource) {
  await page.evaluate(axeSource);
  return page.evaluate(async () => {
    // axe는 외부 CSS 안의 @import 상대 주소를 문서 기준으로 다시 요청한다.
    // 검사 중에만 해당 규칙에서 브라우저가 읽은 같은 출처의 CSS 주소를 돌려준다.
    const adjusted = [];
    try {
      for (const sheet of document.styleSheets) {
        if (!sheet.href || new URL(sheet.href).origin !== location.origin) continue;
        let rules;
        try { rules = sheet.cssRules; } catch { continue; }
        for (const rule of rules) {
          if (!(rule instanceof CSSImportRule) || !rule.styleSheet?.href || Object.hasOwn(rule, 'href')) continue;
          const css = new URL(rule.styleSheet.href);
          if (css.origin !== location.origin || new URL(rule.href, document.baseURI).href === css.href) continue;
          Object.defineProperty(rule, 'href', {value: css.href, configurable: true});
          adjusted.push(rule);
        }
      }
      const {violations} = await window.axe.run(document, {resultTypes: ['violations']});
      return violations.map(v => ({id: v.id, impact: v.impact || 'minor', count: v.nodes.length, targets: v.nodes.slice(0, 3).map(n => String(n.target?.[0] ?? '').slice(0, 120))}));
    } finally {
      for (const rule of adjusted) delete rule.href;
    }
  });
}

// Playwright의 mask는 해당 요소 위에 있는 글과 단추도 덮는다. 배경 캔버스는 촬영 순간에만 숨겨
// 윗면을 비교한다. 다른 캔버스와 외부 프레임에는 종전대로 가림막을 씌운다.
async function captureLayers(page, route) {
  const backdrop = /^\/path\/(airport|cafe|kbeauty|medical|startup|trade|workday)\/$/.test(route)
    ? '#stage'
    : route === '/world/subway-rush/' ? '#gl'
    // Calm은 그림을 담은 칸에 stage를 붙인다. 예전에는 그림판 자체에 붙였다.
    : route === '/calm/' ? ':is(.stage, #stage.stage > canvas)'
    : route === '/calm-water/' ? '#bowl[aria-hidden="true"]'
    : null;
  const canvas = backdrop ? `canvas:not(${backdrop})` : 'canvas';
  const innerMasks = [];
  let frame = 'iframe', layerError = null;
  if (route === '/world/korean-racing/') {
    // lobby.js는 준비가 끝나면 상태 문구를 숨기고 실패하면 그 안에 다시 열기 단추를 붙인다.
    try {
      await page.waitForFunction(() => Boolean(document.querySelector('#world-status[hidden], #world-status button')), null, {timeout: 20000});
      if (!await page.locator('#world-status[hidden]').count()) layerError = '한국어 레이싱 준비에 실패했다';
    } catch { layerError = '한국어 레이싱 준비를 확인하지 못했다'; }
  }
  if (route === '/world/world-front/') {
    // placeSpot은 장면에 따라 1.3초 또는 1.65초 뒤에 이름표를 켠다. 이름표 없는 장면은 바로 찍는다.
    try {
      await page.waitForFunction(() => !document.querySelector('.spot:not(.on)'), null, {timeout: 5000});
    } catch { layerError = 'WORLD 장소 이름표가 표시 준비를 마치지 못했다'; }
  }
  if (route === '/reserve/play/') {
    // 주소 표기와 언어에 관계없이 실제로 도착한 같은 사이트의 서울행 본문만 연다.
    // 준비되지 않으면 접근성 검사는 계속하고 가려진 그림은 새 기준 후보에서 제외한다.
    try {
      const story = await page.waitForSelector('iframe.pl-story.on', {strict: true, timeout: 16000});
      const child = await story.contentFrame();
      if (!child) throw new Error('서울행 프레임이 없다');
      await child.waitForLoadState('load', {timeout: 16000});
      const actual = new URL(child.url());
      if (actual.origin !== new URL(page.url()).origin || actual.pathname !== '/world/seoul-arrival/') {
        throw new Error('서울행 도착 주소가 다르다');
      }
      await settle(child);
      await hideVideos(child);
      // 뒤 장면의 투명한 전체 화면 캔버스까지 가리면 시작 화면을 통째로 덮는다.
      const inner = child.locator('canvas');
      const visible = await inner.evaluateAll(nodes => nodes.flatMap((node, i) =>
        node.checkVisibility({opacityProperty: true, visibilityProperty: true}) ? [i] : []));
      innerMasks.push(child.locator('iframe'), ...visible.map(i => inner.nth(i)));
      frame = 'iframe:not(.pl-story.on)';
    } catch (error) { layerError = String(error).split('\n')[0].slice(0, 180); }
  }
  return {
    layerError,
    backdrop,
    mask: [page.locator(`${canvas}, ${frame}`), ...innerMasks], maskColor: '#FF00FF',
  };
}

// Chromium 151은 전체 화면을 찍는 도중에 터치 기기를 마우스로 바꾼다.
// 홈에서 포인터와 호버의 미디어 판정만 촬영 동안 유지한다. CSS 선언과
// 나머지 조건은 건드리지 않고, 접근성 검사는 원래 조건과 입력 장치로 돌린다.
async function keepTouchMedia(page) {
  const saved = await page.evaluateHandle(() => {
    if (!matchMedia('(pointer: coarse)').matches) throw Error('홈 촬영 전 터치 설정이 풀렸다');
    const active = [];
    function visit(rules) {
      for (const rule of rules) {
        if (rule instanceof CSSMediaRule) {
          const query = rule.media.mediaText;
          if (/\(\s*(?:any-)?(?:pointer|hover)\b/i.test(query)) {
            active.push([rule, query, matchMedia(query).matches]);
          }
        }
        if (rule.cssRules) visit(rule.cssRules);
      }
    }
    for (const sheet of document.styleSheets) {
      if (sheet.href && new URL(sheet.href).origin !== location.origin) continue;
      visit(sheet.cssRules);
    }
    for (const [rule, , matches] of active) rule.media.mediaText = matches ? 'all' : 'not all';
    return active;
  });
  return async () => {
    try {
      await saved.evaluate(active => {
        for (const [rule, query] of active) rule.media.mediaText = query;
      });
      if (!await page.evaluate(() => matchMedia('(pointer: coarse)').matches)) {
        const client = await page.context().newCDPSession(page);
        await client.send('Emulation.setTouchEmulationEnabled', {enabled: true});
        await page.waitForFunction(() => matchMedia('(pointer: coarse)').matches, null, {timeout: 3000});
        // CDP 세션은 이 쪽의 접근성 검사를 마친 뒤 context와 함께 닫는다.
      }
    } finally {
      await saved.dispose();
    }
  };
}

/** 한 쪽·한 기기: 새 context(고정 시각·움직임 줄임)에서 열어 그림 한 장과 axe 결과를 낸다. odiff를 주면 흔들림을 「거의 같음」까지 본다. */
export async function capturePage({browser, base, route, device, shotsDir, axeSource, odiff = null, staticPaths = new Set(), readOnly = false}) {
  const probe = await createBrowserProbe({browser, base, route, staticPaths, readOnly,
    device: {...device.options, reducedMotion: 'reduce', locale: 'ko-KR', timezoneId: 'Asia/Seoul'}});
  const {context, page} = probe;
  const nearDir = odiff ? fs.mkdtempSync(path.join(os.tmpdir(), 'site-check-near-')) : null;
  try {
    await context.clock.setFixedTime(new Date(FIXED_TIME));
    await openCheckedPage(page, base, route);
    await settle(page);
    await hideVideos(page);
    const {layerError, backdrop, ...layers} = await captureLayers(page, route);
    const height = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0));
    const clipHeight = Math.min(height, MAX_HEIGHT);
    const width = device.options.viewport.width;
    const common = {fullPage: true, animations: 'disabled', caret: 'hide', ...layers};
    const tiles = tilesOf(clipHeight, device.options.deviceScaleFactor);
    const shoot = tiles.length === 1
      ? () => page.screenshot({type: 'jpeg', quality: JPEG_QUALITY, ...common, clip: {x: 0, y: 0, width, height: clipHeight}})
      : async () => { const parts = []; for (const t of tiles) parts.push(await page.screenshot({type: 'png', ...common, clip: {x: 0, y: t.y, width, height: t.height}})); return parts; };
    // style 태그를 허용하지 않는 페이지에서도 배경만 가린 뒤 axe 시작 전에 원상복구한다.
    const cover = backdrop && await page.evaluateHandle(selector => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(`canvas${selector} { visibility: hidden !important; }`);
      document.adoptedStyleSheets.push(sheet);
      return sheet;
    }, backdrop);
    let captured;
    try {
      const restore = route === '/' && device.options.hasTouch ? await keepTouchMedia(page) : null;
      // 촬영 실패 때는 바깥 finally에서 context를 닫는다. 복원 오류로 첫 원인을 덮지 않는다.
      captured = await stableShot(page, shoot, {near: nearShot(odiff, nearDir)});
      if (restore) await restore();
    } finally {
      if (cover) {
        await cover.evaluate(sheet => { document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== sheet); });
        await cover.dispose();
      }
    }
    let {image, unstable, near, shots} = captured;
    if (tiles.length > 1) await replayResize(page);
    let axe = null, axeError = null;
    if (axeSource) { try { axe = await runAxe(page, axeSource); } catch (error) { axeError = String(error).split('\n')[0].slice(0, 200); } }
    // 잇기는 쪽 화면을 건드리지 않지만 재는 일(axe)을 먼저 둔다.
    if (tiles.length > 1) image = await stitchJpeg(page, image);
    const file = shotFile(route, device.key);
    fs.mkdirSync(path.dirname(path.join(shotsDir, file)), {recursive: true});
    fs.writeFileSync(path.join(shotsDir, file), image);
    return {route, device: device.key, shot: {file, sha256: sha(image), bytes: image.length, cssHeight: height, clipped: height > MAX_HEIGHT, tiles: tiles.length},
      unstable: unstable || Boolean(layerError), layerError, near, shots, axe, axeError, network: probe.snapshot()};
  } finally {
    await context.close();
    if (nearDir) fs.rmSync(nearDir, {recursive: true, force: true});
  }
}

/**
 * odiff 결과 하나를 가른다: same | changed | layout | missing(기준 없음). odiff-bin 4.5.0은 크기가 다른 그림도 layout-diff가 아니라
 * 겹치는 곳을 견주고 남는 줄을 모두 차이로 센 pixel-diff로 돌려준다(10-22 확인: 40×40과 40×60 → pixel-diff 33%) — 높이가 바뀐 쪽은 changed로 오고 퍼센트에 그 줄이 든다.
 */
export function classify(result, {threshold = CHANGE_PERCENT} = {}) {
  if (!result) return 'missing';
  if (result.match) return 'same';
  if (result.reason === 'layout-diff') return 'layout';
  if (result.reason === 'file-not-exists') return 'missing';
  return (result.diffPercentage ?? 100) >= threshold ? 'changed' : 'same';
}

/** 기준 axe(쪽|기기 → 규칙 → 곳 수)와 견줘 새로 생기거나 늘어난 위반만. */
export function compareAxe(current, baseline) {
  const fresh = [];
  let known = 0;
  for (const [key, rules] of Object.entries(current)) {
    const before = baseline?.[key] || {};
    for (const [id, v] of Object.entries(rules)) {
      const was = before[id]?.count ?? 0;
      if (v.count > was) fresh.push({key, id, impact: v.impact, count: v.count, was, targets: v.targets || []});
      else known++;
    }
  }
  return {fresh: fresh.sort((a, b) => IMPACTS.indexOf(a.impact) - IMPACTS.indexOf(b.impact) || a.key.localeCompare(b.key)), known};
}

/** 쪽|기기 → 규칙 → {impact, count, targets} (기준 axe.json의 꼴). */
export function axeTable(pages) {
  const table = {};
  for (const p of pages) if (p.axe) table[`${p.route}|${p.device}`] = Object.fromEntries(p.axe.map(v => [v.id, {impact: v.impact, count: v.count, targets: v.targets}]));
  return table;
}

/** 이 회차 캡처의 목록(기준 manifest.json과 같은 꼴). */
export function shotsManifest(pages, {commit = null, run = null, env = {}} = {}) {
  const shots = {};
  for (const p of pages) if (p.shot && !p.unstable) (shots[p.route] ||= {})[p.device] = {file: p.shot.file, sha256: p.shot.sha256, cssHeight: p.shot.cssHeight};
  return {createdAt: new Date().toISOString(), commit, run, env, shots};
}

/** 요약 줄(마크다운). */
export function summaryLines(visual, a11y) {
  const lines = [];
  if (visual) {
    const who = x => `${x.route} ${deviceName(x.device)}`;
    if (!visual.baseline) lines.push(`- 기준 이미지가 아직 없다 — 이 회차 캡처(site-check-shots)를 \`node tools/공개.js 기준 --전부\`로 기준으로 올린다`);
    else {
      const from = visual.baseline.commit ? visual.baseline.commit.slice(0, 7) : visual.baseline.createdAt ? visual.baseline.createdAt.slice(0, 10) : '?';
      const 높이바뀜 = x => Array.isArray(x.height) && x.height[0] != null && x.height[0] !== x.height[1];
      const 높이수 = visual.changed.filter(높이바뀜).length;
      lines.push(`- 기준(${from}${visual.baseline.run ? ` · 실행 ${visual.baseline.run}` : ''})과 견줌: 쪽 ${visual.checked}장 · 같음 ${visual.same}${visual.tiny?.length ? `(그중 ${CHANGE_PERCENT}% 미만 작은 차이 ${visual.tiny.length})` : ''} · 달라짐 ${visual.changed.length}${높이수 ? `(그중 높이 바뀜 ${높이수})` : ''}${visual.layout.length ? ` · 크기만 다름 ${visual.layout.length}` : ''} · 기준 없음 ${visual.missing.length} · 흔들림 ${visual.unstable.length}`);
      for (const x of visual.changed.slice(0, 20)) lines.push(`  - 달라짐 ${who(x)} ${x.percent.toFixed(2)}%${x.rows ? ` (위에서 ${x.rows[0]}~${x.rows[1]}px)` : ''}${높이바뀜(x) ? ` · 높이 ${x.height[0]}→${x.height[1]}px(늘거나 준 줄도 차이로 센다)` : ''}`);
      for (const x of visual.layout.slice(0, 10)) lines.push(`  - 크기만 다름 ${who(x)} · 높이 ${x.height ? `${x.height[0]}→${x.height[1]}` : '?'}`);
      if (visual.missing.length) lines.push(`  - 기준 없음(새 쪽): ${visual.missing.slice(0, 10).map(who).join(', ')}`);
      if (visual.removed.length) lines.push(`  - 기준에만 있음(없어진 쪽): ${visual.removed.slice(0, 10).map(who).join(', ')}`);
      if (visual.envChanged) lines.push(`  - 점검 환경이 기준과 다르다(${visual.envChanged}) — 모든 쪽이 조금씩 달라질 수 있다`);
      const update = `node tools/공개.js 기준${visual.run ? ` --점검 ${visual.run}` : ''} <쪽 경로…>`;
      if (visual.changed.length || visual.layout.length) lines.push(`  - 의도한 변경이면 \`${update}\`로 그 쪽만 기준을 바꾼다. 차이 그림은 아티팩트 site-check-screens의 visual/`);
    }
    if (visual.unstable.length) lines.push(`- 흔들림(두 번 잇달아 같은 그림이 안 나와 견주지 않음): ${visual.unstable.slice(0, 10).map(who).join(', ')}`);
    // 거의 같음은 잇단 두 장만 본다 — 조금씩 계속 그려지는 쪽은 그리다 만 그림이 안정으로 남을 수 있다(11-21 최종 검수 재현, 11-29)
    const near = visual.near || [];
    if (near.length) lines.push(`- 거의 같음으로 안정 ${near.length}장(바이트는 달랐고 odiff로 같음): ${near.slice(0, 20).map(who).join(', ')}${near.length > 20 ? ` … 외 ${near.length - 20}장` : ''} — 기준으로 올리기 전에 그림을 열어 끝까지 그려졌는지 본다`);
    for (const r of visual.retries || []) lines.push(`- 재촬영 ${r.route} ${deviceName(r.device)}: 첫 ${r.first} → ${r.recovered ? '복구' : '실패'} (첫 그림 보존)`);
    for (const e of visual.errors.slice(0, 5)) lines.push(`- 캡처 오류: ${e}`);
  }
  if (a11y) {
    const by = impact => a11y.fresh.filter(x => x.impact === impact).length;
    lines.push(`- 접근성(axe): ${a11y.baseline ? '기준에 없던 위반' : '기준 없음 — 지금 위반'} 치명 ${by('critical')} · 심각 ${by('serious')} · 보통 ${by('moderate')} · 가벼움 ${by('minor')}${a11y.baseline ? ` / 알던 것 ${a11y.known}` : ''} (쪽 ${a11y.checked}장)`);
    for (const x of a11y.fresh.slice(0, 15)) {
      const [route, device] = x.key.split('|');
      lines.push(`  - ${IMPACT_NAME[x.impact] || x.impact} ${x.id} ${route} ${deviceName(device)} ${x.was}→${x.count}곳${x.targets.length ? ` · 예: ${x.targets.slice(0, 2).join(' , ')}` : ''}`);
    }
    for (const e of a11y.errors.slice(0, 5)) lines.push(`- axe 오류: ${e}`);
  }
  return lines;
}

/**
 * 6단계 전체: 쪽마다 찍고 기준과 견준다. 기준 폴더에 manifest.json이 없으면 견주지 않고 이 회차 캡처만 남긴다.
 * 반환 {visual, a11y} — result.json에 그대로 싣는다. 새 치명 위반은 onCritical로 알린다(점검 실패).
 */
export async function runVisualCheck({browser, base, routes, staticPaths, baselineDir, shotsDir, diffDir, odiff, axeSource, env = {}, commit = null, run = null, log = () => {}, onCritical = () => {}, waitForExtra = () => {}}) {
  fs.rmSync(shotsDir, {recursive: true, force: true});
  fs.mkdirSync(shotsDir, {recursive: true});
  const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const baseline = read(path.join(baselineDir, 'manifest.json'));
  const baseAxe = read(path.join(baselineDir, 'axe.json'));
  // One isolated page per device at a time. Merge in device order, not completion order.
  const failed = new Set();
  const lanes = VISUAL_DEVICES.map(device => {
    const pages = [], errors = [], retries = [];
    return {pages, errors, retries, capture};
    async function capture(index) {
      const route = routes[index];
      try {
        const opts = {browser, base, route, device, shotsDir, axeSource, odiff, staticPaths};
        let p = await capturePage(opts);
        const loadFailed = p.network.bad.length > 0;
        if (loadFailed) {
          const first = [...p.network.httpFailures, ...p.network.requestFailures]
            .map(f => (f.status || f.error) + ' ' + new URL(f.url).pathname).join(', ') || '쪽 실행 오류';
          // 503 오류 문서나 스타일을 못 받은 화면의 위반은 따로 남기고 새 화면에서 axe까지 다시 검사한다.
          if (!p.axeError && canRetryScenario(p.network, base)) {
            const evidence = path.join(diffDir, 'attempt-1', p.shot.file);
            fs.mkdirSync(path.dirname(evidence), {recursive: true});
            fs.copyFileSync(path.join(shotsDir, p.shot.file), evidence);
            const record = {route, device: device.key, first, layerError: p.layerError, firstAxe: p.axe, recovered: false};
            retries[index] = record;
            await new Promise(resolve => setTimeout(resolve, 1500));
            p = await capturePage({...opts, readOnly: true});
            record.recovered = !p.network.bad.length && !p.network.writeRequests.length && !p.unstable && !p.axeError;
            if (!record.recovered) p.layerError ||= '재촬영 실패 (첫 오류 ' + first + ')';
          } else p.layerError ||= '화면을 온전히 받지 못함: ' + first;
          if (p.layerError) p.unstable = true;
        }
        // 네트워크 또는 실행 오류로 불완전한 화면의 접근성 기록은 증거로만 남겨 다음 비교의 기준과 분리한다.
        if (loadFailed && p.layerError && p.axe) {
          const file = path.join(diffDir, 'incomplete', p.shot.file + '.axe.json');
          fs.mkdirSync(path.dirname(file), {recursive: true});
          fs.writeFileSync(file, JSON.stringify(p.axe));
          p.axe = null;
        }
        pages[index] = p;
      }
      catch (error) { failed.add(`${route}|${device.key}`); errors[index] = `${route} ${device.name}: ${String(error).split('\n')[0].slice(0, 200)}`; }
    }
  });
  // 같은 Chromium에서 SwiftShader로 물과 고양이를 그리면 옆 탭의 촬영까지 늦어진다.
  // 일반 쪽은 기기별로 함께 돌고, 두 방은 추가 촬영까지 끝난 뒤 하나씩 연다.
  const ordinary = [], separate = [];
  routes.forEach((route, i) => (route === '/calm/' || route === '/calm-water/' ? separate : ordinary).push(i));
  await Promise.all(lanes.map(async lane => {
    for (const i of ordinary) await lane.capture(i);
  }));
  if (separate.length) {
    await waitForExtra();
    for (const lane of lanes) for (const i of separate) await lane.capture(i);
  }
  // flatMap은 빈 칸을 건너뛰므로 성공한 기록, 오류, 재시도 모두 원래 주소 순서로 남는다.
  const pages = lanes.flatMap(x => x.pages), errors = lanes.flatMap(x => x.errors), retries = lanes.flatMap(x => x.retries);
  const visual = {baseline: baseline ? {commit: baseline.commit, run: baseline.run, createdAt: baseline.createdAt} : null, run, checked: pages.length,
    same: 0, tiny: [], changed: [], layout: [], missing: [], unstable: [], removed: [], errors, retries, envChanged: null,
    // 바이트는 끝내 같지 않았지만 거의 같음(odiff same)으로 안정한 쪽 — 견주기는 다른 쪽과 같다(11-21)
    near: pages.filter(p => p.near).map(p => ({route: p.route, device: p.device}))};
  if (baseline && JSON.stringify(baseline.env || {}) !== JSON.stringify(env)) {
    visual.envChanged = Object.keys({...baseline.env, ...env}).filter(k => (baseline.env || {})[k] !== env[k]).map(k => `${k} ${(baseline.env || {})[k] ?? '-'}→${env[k] ?? '-'}`).join(', ');
  }
  for (const p of pages) {
    if (p.layerError) errors.push(`${p.route} ${deviceName(p.device)}: ${p.layerError}`);
    if (p.unstable) { visual.unstable.push({route: p.route, device: p.device}); continue; }
    const want = baseline?.shots?.[p.route]?.[p.device];
    if (!baseline) continue;
    if (!want) { visual.missing.push({route: p.route, device: p.device}); continue; }
    if (want.sha256 === p.shot.sha256) { visual.same++; continue; }
    const diffFile = path.join(diffDir, p.shot.file.replace(/\.jpg$/, '.png'));
    fs.mkdirSync(path.dirname(diffFile), {recursive: true});
    let result;
    try {
      result = await odiff.compare(path.join(baselineDir, want.file), path.join(shotsDir, p.shot.file), diffFile, {...ODIFF_OPTIONS, captureDiffLines: true, diffOverlay: true, noFailOnFsErrors: true});
    } catch (error) { errors.push(`${p.route} ${deviceName(p.device)} 견주기: ${String(error).split('\n')[0].slice(0, 200)}`); continue; }
    const kind = classify(result);
    const scale = VISUAL_DEVICES.find(d => d.key === p.device).options.deviceScaleFactor;
    const height = [want.cssHeight ?? null, p.shot.cssHeight];
    if (kind === 'same') {
      visual.same++;
      if (!result.match) visual.tiny.push({route: p.route, device: p.device, percent: result.diffPercentage});
      fs.rmSync(diffFile, {force: true});
    }
    else if (kind === 'missing') visual.missing.push({route: p.route, device: p.device});
    else if (kind === 'layout') visual.layout.push({route: p.route, device: p.device, height});
    else visual.changed.push({route: p.route, device: p.device, percent: result.diffPercentage, height,
      ...(result.diffLines?.length ? {rows: [Math.round(result.diffLines[0] / scale), Math.round(result.diffLines.at(-1) / scale)]} : {}),
      diff: path.relative(path.dirname(diffDir), diffFile).split(path.sep).join('/')});
  }
  if (baseline) for (const [route, devices] of Object.entries(baseline.shots || {})) for (const device of Object.keys(devices)) {
    if (!failed.has(`${route}|${device}`) && !pages.some(p => p.route === route && p.device === device)) visual.removed.push({route, device});
  }
  const current = axeTable(pages);
  const {fresh, known} = compareAxe(current, baseAxe);
  const a11y = {baseline: Boolean(baseAxe), checked: pages.filter(p => p.axe).length, fresh, known,
    errors: pages.filter(p => p.axeError).map(p => `${p.route} ${deviceName(p.device)}: ${p.axeError}`)};
  // 새 치명 위반만 실패 — 기준이 없을 때는 지금 위반이 다 새것이라 실패시키지 않는다.
  if (baseAxe) for (const x of fresh.filter(v => v.impact === 'critical')) onCritical(x);
  fs.writeFileSync(path.join(shotsDir, 'manifest.json'), JSON.stringify(shotsManifest(pages, {commit, run, env}), null, 1) + '\n');
  fs.writeFileSync(path.join(shotsDir, 'axe.json'), JSON.stringify(current, null, 1) + '\n');
  // 기준 갱신(공개.js 기준)이 쪽 일부만 바꿀 때 나머지를 잇도록 견준 기준도 같이 남긴다
  if (baseline) fs.writeFileSync(path.join(shotsDir, 'baseline-before.json'), JSON.stringify(baseline, null, 1) + '\n');
  if (baseAxe) fs.writeFileSync(path.join(shotsDir, 'baseline-axe-before.json'), JSON.stringify(baseAxe, null, 1) + '\n');
  log(`  쪽 ${routes.length}개 × ${VISUAL_DEVICES.length}기기 · 찍음 ${pages.length} · 흔들림 ${visual.unstable.length} · 거의 같음으로 안정 ${visual.near.length} · 오류 ${errors.length}`);
  return {visual, a11y};
}
