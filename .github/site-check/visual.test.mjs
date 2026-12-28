import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {after, before, test} from 'node:test';
import {pathToFileURL} from 'node:url';
import {fullPageJpeg} from './extended.mjs';
import {classify, compareAxe, axeTable, shotsManifest, summaryLines, slugOf, shotFile, runVisualCheck, capturePage, replayResize, stableShot, nearShot, tilesOf, CHANGE_PERCENT, TILE_LIMIT, VISUAL_DEVICES} from './visual.mjs';

const require = createRequire(import.meta.url);

test('쪽 이름과 그림 자리: / 는 home, 하위 쪽은 ~로 잇는다', () => {
  assert.equal(slugOf('/'), 'home');
  assert.equal(slugOf('/lab/topik4/'), 'lab~topik4');
  assert.equal(shotFile('/en/lab/', 'mobile'), 'mobile/en~lab.jpg');
});

test('나눠 찍기: 장치 화소 8192를 넘는 높이만 고르게 나누고, 조각은 빈틈없이 잇닿는다', () => {
  assert.deepEqual(tilesOf(8192, 1), [{y: 0, height: 8192}]);
  assert.deepEqual(tilesOf(12000, 1), [{y: 0, height: 6000}, {y: 6000, height: 6000}]);
  assert.deepEqual(tilesOf(12000, 0.5), [{y: 0, height: 12000}], '컴퓨터(0.5배)는 12000px까지 한 번에 찍는다');
  for (const [height, scale] of [[8193, 1], [9001, 1], [12000, 1], [24577, 1], [20000, 0.5]]) {
    const tiles = tilesOf(height, scale);
    assert.ok(tiles.length > 1 && tiles.every(t => t.height * scale <= TILE_LIMIT), `${height}px × ${scale}`);
    assert.ok(tiles.every((t, i) => t.y === (i ? tiles[i - 1].y + tiles[i - 1].height : 0)) && tiles.at(-1).y + tiles.at(-1).height === height);
  }
});

test('odiff 결과 가르기: 아주 작은 차이는 같음, 기준 파일이 없으면 기준 없음', () => {
  assert.equal(classify({match: true}), 'same');
  assert.equal(classify({match: false, reason: 'pixel-diff', diffPercentage: CHANGE_PERCENT / 2}), 'same');
  assert.equal(classify({match: false, reason: 'pixel-diff', diffPercentage: 3.2}), 'changed');
  assert.equal(classify({match: false, reason: 'layout-diff'}), 'layout');
  assert.equal(classify({match: false, reason: 'file-not-exists', file: 'x'}), 'missing');
  assert.equal(classify(null), 'missing');
});

test('흔들림 판정: 바이트가 같으면 안정 · 다르면 near가 참일 때만 안정(뒤 장을 남김) · near가 없거나 늘 거짓이면 흔들림', async t => {
  // nearShot은 dir에 0-a.jpg 같은 고정 이름을 쓴다 — 같은 PC에서 동시에 돌려도 부딪치지 않게 시험마다 새 폴더(11-29)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-check-near-unit-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const page = {waitForTimeout: async () => {}};
  const seq = list => { let i = 0; return async () => list[Math.min(i++, list.length - 1)]; };
  const [A, B, C] = ['a', 'b', 'c'].map(s => Buffer.from(s));
  assert.deepEqual(await stableShot(page, seq([A, A])), {image: A, unstable: false, near: false, shots: 2});
  const seen = [];
  const yes = async (x, y) => { seen.push(`${x}${y}`); return true; };
  assert.deepEqual(await stableShot(page, seq([A, B]), {near: yes}), {image: B, unstable: false, near: true, shots: 2});
  assert.deepEqual(seen, ['ab'], 'near는 앞 장, 뒤 장 차례로 받는다');
  seen.length = 0;
  assert.equal((await stableShot(page, seq([A, A]), {near: yes})).near, false, '바이트가 같으면 near를 부르지 않는다');
  assert.deepEqual(seen, []);
  const no = async () => false;
  assert.deepEqual(await stableShot(page, seq([A, B, C, A, B, C]), {near: no}), {image: C, unstable: true, near: false, shots: 6});
  assert.equal((await stableShot(page, seq([A, B, C, A, B, C]))).unstable, true, 'near가 없으면 옛 판정(바이트) 그대로');
  assert.equal((await stableShot(page, seq([[A, B], [A, B]]))).unstable, false, '나눠 찍은 조각도 바이트가 모두 같으면 안정');
  assert.equal(nearShot(null, dir), null, 'odiff가 없으면 near도 없다');
  assert.equal(await nearShot({compare: async () => ({match: true})}, dir)([A], [A, B]), false, '조각 수가 다르면 거짓');
  assert.equal(await nearShot({compare: async () => { throw new Error('odiff 실패'); }}, dir)(A, B), false, '견주기가 실패하면 거짓');
  assert.deepEqual(fs.readdirSync(dir), [], '견줄 그림은 견준 뒤 지운다');
});

test('axe 견주기: 기준에 없던 규칙과 곳 수가 는 규칙만 새것, 무거운 것부터', () => {
  const current = {'/lab/|desktop': {'color-contrast': {impact: 'serious', count: 8, targets: ['.a']}, 'button-name': {impact: 'critical', count: 1, targets: ['#go']}},
    '/|mobile': {region: {impact: 'moderate', count: 2}}};
  const baseline = {'/lab/|desktop': {'color-contrast': {impact: 'serious', count: 6}}, '/|mobile': {region: {impact: 'moderate', count: 3}}};
  const {fresh, known} = compareAxe(current, baseline);
  assert.deepEqual(fresh.map(x => `${x.impact} ${x.id} ${x.was}→${x.count}`), ['critical button-name 0→1', 'serious color-contrast 6→8']);
  assert.equal(known, 1);
  assert.equal(compareAxe(current, null).fresh.length, 3);
});

test('기준 목록: 흔들린 쪽은 기준 후보에 넣지 않는다 · axe 표는 쪽|기기 열쇠', () => {
  const pages = [
    {route: '/', device: 'desktop', shot: {file: 'desktop/home.jpg', sha256: 'a', cssHeight: 900}, unstable: false, axe: [{id: 'region', impact: 'moderate', count: 1, targets: []}]},
    {route: '/', device: 'mobile', shot: {file: 'mobile/home.jpg', sha256: 'b', cssHeight: 1200}, unstable: true, axe: []},
  ];
  const m = shotsManifest(pages, {commit: 'c', run: 7, env: {os: 'ubuntu24'}});
  assert.deepEqual(Object.keys(m.shots['/']), ['desktop']);
  assert.equal(m.run, 7);
  assert.deepEqual(Object.keys(axeTable(pages)), ['/|desktop', '/|mobile']);
});

test('요약 줄: 기준이 없으면 올리는 명령을, 있으면 달라진 쪽과 고르는 명령을 보인다', () => {
  const none = summaryLines({baseline: null, checked: 2, same: 0, changed: [], layout: [], missing: [], unstable: [], removed: [], errors: []}, null);
  assert.match(none.join('\n'), /공개\.js 기준 --전부/);
  const some = summaryLines({baseline: {commit: 'abcdef123', run: 5}, run: 9, checked: 66, same: 64, changed: [{route: '/lab/', device: 'mobile', percent: 3.21, rows: [120, 860], height: [5000, 5100]}],
    layout: [], missing: [], unstable: [{route: '/world/', device: 'desktop'}], removed: [], errors: []},
  {baseline: true, checked: 66, fresh: [{key: '/lab/|desktop', id: 'button-name', impact: 'critical', count: 1, was: 0, targets: ['#go']}], known: 40, errors: []}).join('\n');
  assert.match(some, /달라짐 \/lab\/ 휴대폰 3\.21% \(위에서 120~860px\) · 높이 5000→5100px\(늘거나 준 줄도 차이로 센다\)/);
  assert.match(some, /달라짐 1\(그중 높이 바뀜 1\)/);
  assert.ok(!/크기만 다름/.test(some), 'odiff가 크기 다름을 따로 내지 않으면 그 칸을 보이지 않는다');
  assert.match(some, /`node tools\/공개\.js 기준 --점검 9 <쪽 경로…>`/);
  assert.match(some, /흔들림.*\/world\/ 컴퓨터/);
  assert.match(some, /치명 1 · 심각 0/);
  assert.ok(!/거의 같음/.test(some), 'near가 없으면 그 줄을 보이지 않는다');
  const nearOnly = summaryLines({baseline: null, checked: 2, same: 0, changed: [], layout: [], missing: [], unstable: [], removed: [], errors: [],
    near: [{route: '/', device: 'desktop'}, {route: '/en/', device: 'mobile'}]}, null).join('\n');
  assert.match(nearOnly, /거의 같음으로 안정 2장.*\/ 컴퓨터, \/en\/ 휴대폰.*그림을 열어/, '기준이 없을 때도 near 쪽을 보인다(처음 --전부로 올릴 때 볼 것)');
  const many = summaryLines({baseline: null, checked: 50, same: 0, changed: [], layout: [], missing: [], unstable: [], removed: [], errors: [],
    near: Array.from({length: 23}, (_, i) => ({route: `/p${i}/`, device: 'desktop'}))}, null).join('\n');
  assert.match(many, /거의 같음으로 안정 23장.*\/p19\/ 컴퓨터 … 외 3장/);
});

// 실제로 찍고 견주기: 이 PC 고리 주소의 작은 쪽 하나. 플레이라이트·odiff가 없으면(손으로 돌릴 때) 건너뛴다.
// 브라우저는 CI 점검(check.mjs)과 같은 SwiftShader로 띄운다 — 긴 그림의 8192행 되풀이가 이 PC에서도 난다.
let browser = null, odiff = null, axeSource = null;
before(async () => {
  try {
    const {chromium} = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright');
    browser = await chromium.launch({headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
      ...(process.platform === 'win32' && process.env.CI !== 'true' ? {channel: 'chrome'} : {})});
  } catch { /* 아래 시험이 건너뛴다 */ }
  try {
    odiff = require(process.env.ODIFF_MODULE || 'odiff-bin');
    axeSource = fs.readFileSync(process.env.AXE_SOURCE || require.resolve('axe-core/axe.min.js'), 'utf8');
  } catch { /* 아래 시험이 건너뛴다 */ }
});
after(async () => { await browser?.close(); });

test('찍고 견주기: 첫 회차는 기준 없음 → 그 캡처를 기준으로 두면 같음 → 글을 바꾸면 달라짐 · 새 치명 위반만 알린다', async t => {
  if (!browser || !odiff || !axeSource) return t.skip('플레이라이트·odiff·axe-core가 없다');
  let page = '<h1>SYNK</h1><p>첫 판</p>';
  const server = http.createServer((request, response) => {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.setHeader('Cache-Control', 'no-store');
    response.end(`<!doctype html><html lang="ko"><meta charset="utf-8"><link rel="icon" href="data:,"><title>시험</title><main style="font:20px sans-serif;padding:40px">${page}</main></html>`);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise(r => server.close(r)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'site-check-visual-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  const dirs = {baselineDir: path.join(root, 'baseline'), shotsDir: path.join(root, 'shots'), diffDir: path.join(root, 'artifacts', 'visual')};
  const run = async () => { const critical = []; const r = await runVisualCheck({browser, base, routes: ['/'], ...dirs, odiff, axeSource, env: {os: 'test'}, onCritical: x => critical.push(x)}); return {...r, critical}; };

  const first = await run();
  assert.equal(first.visual.baseline, null);
  const shots = JSON.parse(fs.readFileSync(path.join(dirs.shotsDir, 'manifest.json'), 'utf8')).shots;
  assert.deepEqual(Object.keys(shots['/']).sort(), ['desktop', 'mobile']);
  fs.cpSync(dirs.shotsDir, dirs.baselineDir, {recursive: true});

  const second = await run();
  assert.equal(second.visual.same, 2);
  assert.equal(second.visual.changed.length, 0);
  assert.equal(second.a11y.fresh.length, 0);

  page = '<h1>SYNK</h1><p>둘째 판 — 글이 바뀌었다</p><button></button>';
  const third = await run();
  assert.deepEqual(third.visual.changed.map(x => x.device).sort(), ['desktop', 'mobile']);
  assert.ok(third.visual.changed.every(x => x.percent > CHANGE_PERCENT && fs.existsSync(path.join(root, 'artifacts', x.diff))));
  assert.ok(third.critical.some(x => x.id === 'button-name'), '이름 없는 단추는 새 치명 위반');
});

test('동영상은 숨긴 채 찍어 위에 얹은 글이 보이고, 캔버스는 그대로 분홍 상자다(11-07)', async t => {
  if (!browser) return t.skip('플레이라이트가 없다');
  // 화면 전부를 덮는 영상(포스터 = 빨강) 위에 흰 판(글 자리), 뒤 바탕은 남색. 아래에 캔버스(초록으로 칠함). 쪽 스크립트가 나중에 붙이는 영상도 하나.
  // CSP가 인라인 스타일 태그를 막아도(style-src 'self') 숨김은 먹어야 한다.
  const poster = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4" fill="#e00"/></svg>');
  const server = http.createServer((request, response) => {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.setHeader('Content-Security-Policy', "default-src 'self' data:; script-src 'unsafe-inline'; style-src 'self' 'unsafe-hashes'");
    response.end(`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="icon" href="data:,"><title>영상</title>
<body><section id="s"><video id="v" poster="${poster}" muted></video><div id="board"></div></section><canvas id="c" width="300" height="200"></canvas><div id="late"></div>
<script>
const css=(el,o)=>{for(const[k,v]of Object.entries(o))el.style.setProperty(k,v)};
css(document.body,{margin:'0',background:'#123456'});css(document.getElementById('s'),{position:'relative',height:'600px'});
css(document.getElementById('v'),{position:'absolute',inset:'0',width:'100%',height:'100%','object-fit':'cover'});
css(document.getElementById('board'),{position:'absolute',left:'40px',top:'40px',width:'200px',height:'120px',background:'#fff'});
css(document.getElementById('c'),{display:'block',width:'300px',height:'200px'});css(document.getElementById('late'),{position:'relative',height:'300px'});
const g=document.getElementById('c').getContext('2d');g.fillStyle='#0a0';g.fillRect(0,0,300,200);
setTimeout(()=>{const v=document.createElement('video');v.poster=${JSON.stringify(poster)};css(v,{position:'absolute',inset:'0',width:'100%',height:'100%','object-fit':'cover'});document.getElementById('late').appendChild(v)},50);
</script></body></html>`);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise(r => server.close(r)));
  const shotsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-check-video-'));
  t.after(() => fs.rmSync(shotsDir, {recursive: true, force: true}));
  const mobile = VISUAL_DEVICES.find(d => d.key === 'mobile');
  const p = await capturePage({browser, base: `http://127.0.0.1:${server.address().port}`, route: '/', device: mobile, shotsDir});
  const page = await browser.newPage();
  t.after(() => page.context().close());
  const at = await page.evaluate(async b64 => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], {type: 'image/jpeg'}));
    const canvas = Object.assign(document.createElement('canvas'), {width: image.width, height: image.height});
    const g = canvas.getContext('2d', {willReadFrequently: true});
    g.drawImage(image, 0, 0);
    const px = (x, y) => [...g.getImageData(x, y, 1, 1).data.slice(0, 3)];
    return {board: px(140, 100), behind: px(320, 400), canvas: px(150, 700), late: px(200, 950)};
  }, fs.readFileSync(path.join(shotsDir, p.shot.file)).toString('base64'));
  const near = (c, want, tol = 24) => c.every((v, i) => Math.abs(v - want[i]) <= tol);
  assert.ok(near(at.board, [255, 255, 255]), `영상 위 흰 판이 보인다: ${at.board}`);
  assert.ok(near(at.behind, [0x12, 0x34, 0x56]), `영상 자리는 뒤 바탕(포스터 · 분홍 아님): ${at.behind}`);
  assert.ok(near(at.canvas, [255, 0, 255]), `캔버스는 분홍 상자: ${at.canvas}`);
  assert.ok(near(at.late, [0x12, 0x34, 0x56]), `나중에 붙은 영상도 숨긴다: ${at.late}`);
});

test('supplemental mobile list keeps the last row and footer below the GPU limit', async t => {
  if (!browser) return t.skip('플레이라이트가 없다');
  const page = await browser.newPage(VISUAL_DEVICES.find(d => d.key === 'mobile').options);
  t.after(() => page.close());
  await page.setContent('<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0">' +
    '<main style="height:9500px;background:#fff"></main><footer style="height:806px;background:#000"></footer>');
  const shot = await fullPageJpeg(page, {type: 'jpeg', quality: 86, fullPage: true, animations: 'disabled', caret: 'hide'});
  assert.equal(shot.unstable, false);
  assert.equal(shot.tiles, 2);
  const [width, height, middle, last] = await page.evaluate(async data => {
    const img = new Image();
    img.src = 'data:image/jpeg;base64,' + data;
    await img.decode();
    const ctx = document.createElement('canvas').getContext('2d');
    const value = y => {
      ctx.drawImage(img, 0, y, 1, 1, 0, 0, 1, 1);
      return ctx.getImageData(0, 0, 1, 1).data[0];
    };
    return [img.width, img.height, value(9300), value(10305)];
  }, shot.image.toString('base64'));
  assert.deepEqual([width, height], [390, 10306]);
  assert.ok(middle > 245 && last < 10);
});

test('긴 휴대폰 쪽: 8192px 아래도 그 자리의 화면이 찍히고, 조각 사이에 이음매가 없다', async t => {
  if (!browser) return t.skip('플레이라이트가 없다');
  // 띠마다 색이 다르고(500px) 맨 위는 100vh 머리 — 나눠 찍을 때 화면 높이가 바뀌면 머리 높이가 달라진다.
  const bands = Array.from({length: 20}, (_, i) => `<div style="height:500px;background:hsl(${i * 37 % 360},70%,60%)"></div>`).join('');
  const server = http.createServer((request, response) => {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end(`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="icon" href="data:,"><title>긴 쪽</title><body style="margin:0"><div style="height:100vh;background:#000"></div>${bands}</body></html>`);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise(r => server.close(r)));
  const shotsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-check-tall-'));
  t.after(() => fs.rmSync(shotsDir, {recursive: true, force: true}));
  const mobile = VISUAL_DEVICES.find(d => d.key === 'mobile');
  const p = await capturePage({browser, base: `http://127.0.0.1:${server.address().port}`, route: '/', device: mobile, shotsDir});
  assert.equal(p.shot.cssHeight, 844 + 20 * 500);
  assert.equal(p.shot.tiles, 2);
  // 찍힌 JPEG를 브라우저에서 풀어, 띠마다 위·가운데·아래 줄의 색을 페이지가 그린 색과 견준다(머리가 밀리면 띠 끝이 어긋난다).
  const page = await browser.newPage();
  t.after(() => page.context().close());
  const {width, height, rows} = await page.evaluate(async b64 => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], {type: 'image/jpeg'}));
    const canvas = Object.assign(document.createElement('canvas'), {width: image.width, height: image.height});
    const g = canvas.getContext('2d', {willReadFrequently: true});
    g.drawImage(image, 0, 0);
    const at = y => [...g.getImageData(195, y, 1, 1).data.slice(0, 3)];
    return {width: image.width, height: image.height, rows: Array.from({length: 20}, (_, i) => [20, 250, 480].map(d => at(844 + i * 500 + d)))};
  }, fs.readFileSync(path.join(shotsDir, p.shot.file)).toString('base64'));
  assert.deepEqual([width, height], [390, 844 + 20 * 500]);
  const want = await page.evaluate(() => Array.from({length: 20}, (_, i) => {
    const probe = Object.assign(document.createElement('canvas'), {width: 1, height: 1}).getContext('2d');
    probe.fillStyle = `hsl(${i * 37 % 360},70%,60%)`; probe.fillRect(0, 0, 1, 1);
    return [...probe.getImageData(0, 0, 1, 1).data.slice(0, 3)];
  }));
  const off = rows.map((band, i) => Math.max(...band.flatMap(c => c.map((v, k) => Math.abs(v - want[i][k])))));
  assert.ok(off.every(d => d <= 12), `띠 색 차이(위에서 띠마다): ${off.join(' ')}`);
});

test('resize 바로잡기: 낡은 배치에서 뗀 tabindex를 쪽의 resize 처리기가 지금 배치로 다시 붙인다', async t => {
  if (!browser) return t.skip('플레이라이트가 없다');
  const page = await browser.newPage({viewport: {width: 390, height: 844}});
  t.after(() => page.context().close());
  // synk.im 가로 칸(site.js [data-scroll-x])과 같은 처리기: 넘치면 tabindex를 붙이고 아니면 뗀다.
  await page.setContent(`<div id="x" style="overflow-x:auto;width:300px"><div style="width:900px;height:20px"></div></div>
    <script>const x = document.getElementById('x'); const sync = () => x.scrollWidth > x.clientWidth + 1 ? x.tabIndex = 0 : x.removeAttribute('tabindex');
    sync(); addEventListener('resize', sync);</script>`);
  // 4×4에서 돌아오는 resize가 낡은 배치로 tabindex를 뗀 때와 같은 상태
  await page.evaluate(() => document.getElementById('x').removeAttribute('tabindex'));
  await replayResize(page);
  assert.equal(await page.evaluate(() => document.getElementById('x').getAttribute('tabindex')), '0');
});

test('거의 같음(11-21): 색값 몇만 다른 작은 칸이 계속 움직이는 쪽은 odiff로 안정, 큰 상자가 움직이는 쪽은 그대로 흔들림', async t => {
  if (!browser || !odiff) return t.skip('플레이라이트·odiff가 없다');
  // /faint: 회색 바탕 위 40×40 칸(바탕과 색값 6 차이)이 40ms마다 1px씩 옮겨 간다 — 줄여 그린 큰 그림의 색값 1~2 흔들림처럼 바이트는 늘 달라도 눈에는 같다.
  // /moving: 흰 바탕 위 150×150 검은 상자가 40ms마다 3px씩 옮겨 간다 — 진짜 움직임.
  const body = (bg, box, size, step) => `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="icon" href="data:,"><title>흔들림</title>
<body style="margin:0;background:${bg}"><div style="height:1200px"></div><div id="b" style="position:absolute;top:200px;left:0;width:${size}px;height:${size}px;background:${box}"></div>
<script>let x=0;setInterval(()=>{x=(x+${step})%200;document.getElementById('b').style.left=x+'px'},40);</script></body></html>`;
  const pages = {'/faint/': body('#808080', '#868686', 40, 1), '/moving/': body('#fff', '#000', 150, 3)};
  const server = http.createServer((request, response) => {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end(pages[request.url] || '');
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise(r => server.close(r)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const shotsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-check-near-test-'));
  t.after(() => fs.rmSync(shotsDir, {recursive: true, force: true}));
  const mobile = VISUAL_DEVICES.find(d => d.key === 'mobile');
  const faint = await capturePage({browser, base, route: '/faint/', device: mobile, shotsDir, odiff});
  assert.deepEqual([faint.unstable, faint.near], [false, true], `옅은 칸: 거의 같음으로 안정(찍은 장 ${faint.shots})`);
  const faintBytes = await capturePage({browser, base, route: '/faint/', device: mobile, shotsDir});
  assert.equal(faintBytes.unstable, true, 'odiff 없이(바이트만) 보면 같은 쪽이 흔들림 — 이 시험 쪽이 실제로 바이트를 흔든다');
  const moving = await capturePage({browser, base, route: '/moving/', device: mobile, shotsDir, odiff});
  assert.deepEqual([moving.unstable, moving.near, moving.shots], [true, false, 6], '큰 상자가 움직이면 odiff로도 흔들림');
});

test('촬영은 인라인 스타일 금지를 지키고 axe는 CSS 파일 기준으로 가져온 상대 주소를 다시 읽는다', async t => {
  if (!browser || !axeSource) return t.skip('플레이라이트나 axe가 없다');
  const requested = [];
  const server = http.createServer((req, res) => {
    requested.push([req.url, req.headers['sec-fetch-dest']]);
    if (req.url === '/path/airport/' || req.url === '/world/') {
      const airport = req.url === '/path/airport/';
      if (airport) res.setHeader('Content-Security-Policy', "style-src 'self'");
      res.writeHead(200, {'Content-Type': 'text/html'});
      return res.end('<!doctype html><html lang="ko"><title>Test</title><link rel="icon" href="data:,">' +
        (airport ? '<link rel="stylesheet" href="/skin/theme.css">' : '<link rel="stylesheet" href="/skin/home.css">') +
        '<canvas id="stage"></canvas><button></button></html>');
    }
    res.writeHead(['/skin/home.css', '/skin/theme.css'].includes(req.url) ? 200 : 404,
      {'Content-Type': 'text/css', 'Cache-Control': 'no-store'});
    res.end(req.url === '/skin/home.css' ? '@import url("theme.css");' : 'canvas{background:green}');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(r => server.close(r)));
  const shotsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-check-css-'));
  t.after(() => fs.rmSync(shotsDir, {recursive: true, force: true}));
  for (const route of ['/path/airport/', '/world/']) {
    requested.length = 0;
    const result = await capturePage({browser, base: 'http://127.0.0.1:' + server.address().port, route,
      device: VISUAL_DEVICES[0], shotsDir, axeSource:
        'if (getComputedStyle(document.querySelector("canvas")).visibility !== "visible") throw Error("canvas hidden");\n' + axeSource});
    assert.equal(result.axeError, null);
    assert.ok(result.axe.some(v => v.id === 'button-name'));
    // 외부 CSS를 처음 읽는 style과 axe가 다시 읽는 XHR(empty)을 구분한다.
    const reads = requested.filter(([url]) => url === '/skin/theme.css').map(([, dest]) => dest);
    assert.deepEqual(reads, route === '/world/' ? ['style', 'empty'] : ['style']);
    assert.ok(!requested.some(([url]) => url === route + 'theme.css'));
    assert.deepEqual(result.network.bad, []);
    if (route === '/path/airport/') {
      const view = await browser.newPage();
      t.after(() => view.context().close());
      const pixel = await view.evaluate(async data => {
        const img = new Image();
        img.src = 'data:image/jpeg;base64,' + data;
        await img.decode();
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.drawImage(img, 0, 0);
        return [...ctx.getImageData(40, 40, 1, 1).data].slice(0, 3);
      }, fs.readFileSync(path.join(shotsDir, result.shot.file)).toString('base64'));
      assert.ok(pixel.every(value => value > 243), '촬영 중 초록 캔버스 자리에는 흰 배경이 보여야 한다: ' + pixel);
    }
  }
});

test('배경 위의 단추와 서울행 본문은 찍되 보조 캔버스와 별도 프레임은 가린다', async t => {
  if (!browser) return t.skip('플레이라이트가 없다');
  let wrongFrame = false;
  const server = http.createServer((req, res) => {
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
    if (req.url === '/other/') return res.end('<button></button>');
    if (req.url.startsWith('/world/seoul-arrival/')) return res.end('<body style="background:white">서울행' +
      '<div style="opacity:0"><canvas style="position:absolute;inset:0;width:100%;height:100%"></canvas></div>' +
      '<canvas style="position:absolute;top:120px;left:0;width:90px;height:70px"></canvas>' +
      '<iframe style="position:absolute;top:120px;left:150px;width:90px;height:70px"></iframe></body>');
    const layer = req.url === '/reserve/play/'
      ? '<iframe class="pl-story on" src="' + (wrongFrame ? '/other/' : '/world/seoul-arrival/') + '"></iframe>'
      : req.url === '/calm/' ? '<div class="stage" id="stage"><canvas></canvas></div><canvas class="stage"></canvas><button>시작</button>'
      : req.url === '/calm-water/' ? '<canvas id="bowl" aria-hidden="true"></canvas><button>소리 켜기</button>'
      : '<canvas id="' + (req.url === '/world/subway-rush/' ? 'gl' : 'stage') + '"></canvas><button>시작</button>';
    res.end('<!doctype html><meta name="viewport" content="width=device-width">' +
      '<style>body{background:#123456}canvas,iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:green}' +
      'button{position:absolute;left:0;top:0;width:180px;height:100px;background:white} .other{top:360px;width:90px;height:70px}</style>' +
      layer + '<iframe class="other"></iframe><canvas class="other" style="left:150px"></canvas>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const shotsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-check-layers-'));
  t.after(() => fs.rmSync(shotsDir, {recursive: true, force: true}));
  const view = await browser.newPage();
  t.after(() => view.context().close());
  for (const route of ['/path/airport/', '/world/subway-rush/', '/calm/', '/calm-water/', '/reserve/play/']) {
    const result = await capturePage({browser, base: 'http://127.0.0.1:' + server.address().port,
      route, device: VISUAL_DEVICES.find(d => d.key === 'mobile'), shotsDir});
    assert.ok(result.shot, JSON.stringify(result));
    const pixels = await view.evaluate(async data => {
      const img = new Image();
      img.src = 'data:image/jpeg;base64,' + data;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.width; canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      const px = (x, y) => [...ctx.getImageData(x, y, 1, 1).data].slice(0, 3);
      return [px(50, 70), px(50, 390), px(200, 390), px(50, 240), px(50, 150), px(200, 150)];
    }, fs.readFileSync(path.join(shotsDir, result.shot.file)).toString('base64'));
    const expected = [[255,255,255], [255,0,255], [255,0,255], route === '/reserve/play/' ? [255,255,255] : [18,52,86]];
    if (route === '/reserve/play/') expected.push([255,0,255], [255,0,255]);
    else expected.push([18,52,86], [18,52,86]);
    pixels.forEach((p, i) => assert.ok(p.every((value, j) => Math.abs(value - expected[i][j]) < 12), route + ' ' + i + ' ' + p));
  }
  wrongFrame = true;
  const wrong = await capturePage({browser, base: 'http://127.0.0.1:' + server.address().port, route: '/reserve/play/',
    device: VISUAL_DEVICES.find(d => d.key === 'mobile'), shotsDir, axeSource});
  assert.match(wrong.layerError, /도착 주소/);
  assert.ok(wrong.unstable);
  assert.deepEqual(shotsManifest([wrong]).shots, {});
  if (axeSource) assert.ok(Array.isArray(wrong.axe), '프레임 내용이 잘못되어도 axe는 검사한다');
});

test('WORLD 이름표가 늦게 켜지면 켜진 그림을 남기고 끝내 안 켜지면 오류와 접근성 결과만 남긴다', async t => {
  if (!browser) return t.skip('플레이라이트가 없다');
  let delayed = true;
  const server = http.createServer((req, res) => {
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
    res.end('<!doctype html><html lang="ko"><title>WORLD</title><style>.spot:not(.on){opacity:0}</style>' +
      '<main class="spot">학생 식당</main>' +
      (delayed ? '<script>setTimeout(()=>document.querySelector(".spot").classList.add("on"), 2000)</script>' : ''));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-check-spot-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const route = '/world/world-front/', base = 'http://127.0.0.1:' + server.address().port;
  const shotsDir = path.join(dir, 'shots');
  const ready = await capturePage({browser, base, route, device: VISUAL_DEVICES[0], shotsDir, axeSource});
  assert.equal(ready.unstable, false);
  const view = await browser.newPage();
  t.after(() => view.context().close());
  const ink = await view.evaluate(async data => {
    const img = new Image();
    img.src = 'data:image/jpeg;base64,' + data;
    await img.decode();
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.drawImage(img, 0, 0);
    return ctx.getImageData(0, 0, 100, 40).data.some(v => v < 200);
  }, fs.readFileSync(path.join(shotsDir, ready.shot.file)).toString('base64'));
  assert.ok(ink, '흰 바탕 위에 이름표가 보인다');
  delayed = false;
  const r = await runVisualCheck({browser, base, routes: [route], shotsDir, axeSource, baselineDir: path.join(dir, 'baseline'), diffDir: path.join(dir, 'diff')});
  assert.equal(r.visual.errors.length, 2);
  for (const error of r.visual.errors) assert.match(error, /이름표/);
  assert.equal(r.visual.unstable.length, 2);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(shotsDir, 'manifest.json'), 'utf8')).shots, {});
  if (axeSource) assert.equal(r.a11y.checked, 2);
});

test('레이싱은 준비 문구가 사라지고 찍으며 다시 열기 상태는 비교 기준에서 제외한다', async t => {
  if (!browser) return t.skip('플레이라이트가 없다');
  let fail = false;
  const server = http.createServer((req, res) => {
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
    res.end('<!doctype html><html lang="ko"><title>레이싱</title><main><p id="world-status">' +
      (fail ? '<button>다시 열기</button></p>' :
        '준비 중</p><script>setTimeout(()=>{document.getElementById("world-status").hidden=true;' +
        'document.body.style.background="black"},2200)</script>') + '</main></html>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const shotsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-check-ride-'));
  t.after(() => fs.rmSync(shotsDir, {recursive: true, force: true}));
  const opts = {browser, base: 'http://127.0.0.1:' + server.address().port, route: '/world/korean-racing/',
    device: VISUAL_DEVICES.find(d => d.key === 'mobile'), shotsDir, axeSource};
  const ready = await capturePage(opts);
  assert.equal(ready.unstable, false);
  const view = await browser.newPage();
  t.after(() => view.context().close());
  assert.ok(await view.evaluate(async data => {
    const img = new Image();
    img.src = 'data:image/jpeg;base64,' + data;
    await img.decode();
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.drawImage(img, 0, 0);
    return ctx.getImageData(80, 80, 1, 1).data[0] < 10;
  }, fs.readFileSync(path.join(shotsDir, ready.shot.file)).toString('base64')), '준비가 끝난 검은 배경');
  fail = true;
  const failed = await capturePage(opts);
  assert.match(failed.layerError, /레이싱 준비에 실패/);
  assert.ok(failed.unstable);
  assert.deepEqual(shotsManifest([failed]).shots, {});
  if (axeSource) assert.ok(Array.isArray(failed.axe));
});
// Model each device's first failed request independently, even if their retries overlap.
const taggedBrowser = {newContext: opts => browser.newContext({...opts,
  extraHTTPHeaders: {'x-test-width': String(opts.viewport.width)}})};
function firstRequest() {
  const seen = new Set();
  return req => {
    const width = req.headers['x-test-width'];
    if (seen.has(width)) return false;
    seen.add(width);
    return true;
  };
}
test('재촬영은 첫 503 증거를 남기고 두 번째도 못 받으면 두 그림 모두 기준에서 뺀다', async t => {
  if (!browser) return t.skip('플레이라이트가 없다');
  let hits = 0, permanent = false, missing = false;
  const first = firstRequest();
  const server = http.createServer((req, res) => {
    if (req.url === '/photo.svg') {
      hits++;
      const fail = first(req) || permanent;
      res.writeHead(missing ? 404 : fail ? 503 : 200, {'Content-Type': 'image/svg+xml'});
      return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"></svg>');
    }
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
    res.end('<!doctype html><html lang="ko"><title>사진</title><link rel="icon" href="data:,"><main><h1>사진</h1><img alt="그림" src="/photo.svg"></main></html>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-retry-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const shotsDir = path.join(dir,'shots'), diffDir = path.join(dir,'diff');
  const run = () => runVisualCheck({browser: taggedBrowser, base:'http://127.0.0.1:' + server.address().port, staticPaths:new Set(['photo.svg']),
    routes:['/'], baselineDir:path.join(dir,'base'), shotsDir, diffDir, axeSource});
  const good = await run();
  assert.equal(good.visual.retries.filter(r=>r.recovered).length, 2, JSON.stringify(good));
  assert.ok(summaryLines(good.visual, good.a11y).some(line => line.includes('재촬영') && line.includes('503')));
  assert.ok(fs.existsSync(path.join(diffDir, 'attempt-1', 'desktop', 'home.jpg')));
  assert.equal(good.visual.errors.length, 0);
  permanent = true;
  const bad = await run();
  assert.equal(bad.visual.errors.length, 2);
  assert.equal(bad.visual.unstable.length, 2);
  assert.equal(bad.a11y.checked, 0);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(shotsDir, 'axe.json'), 'utf8')), {});
  if (axeSource) assert.ok(fs.existsSync(path.join(diffDir, 'incomplete', 'desktop', 'home.jpg.axe.json')));
  assert.equal(hits, 8);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(shotsDir, 'manifest.json'), 'utf8')).shots, {});
  missing = true;
  const absent = await run();
  assert.equal(absent.visual.retries.length, 0);
  assert.equal(absent.a11y.checked, 0);
  assert.equal(absent.visual.unstable.length, 2);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(shotsDir, 'manifest.json'), 'utf8')).shots, {});
});

test('503 오류 HTML의 axe 위반은 남기고 정상 문서의 접근성을 새로 검사한다', async t => {
  if (!browser || !axeSource) return t.skip('플레이라이트나 axe가 없다');
  const first = firstRequest();
  const server = http.createServer((req, res) => {
    if (req.url !== '/') return res.end();
    const fail = first(req);
    res.writeHead(fail ? 503 : 200, {'Content-Type': 'text/html; charset=utf-8'});
    res.end(fail ? '<html><body>503</body></html>' : '<!doctype html><html lang="ko"><title>정상</title><main><h1>본문</h1></main></html>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-503-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const {visual} = await runVisualCheck({browser: taggedBrowser, base:'http://127.0.0.1:' + server.address().port, staticPaths:new Set(['index.html']),
    routes:['/'], baselineDir:path.join(dir,'base'), shotsDir:path.join(dir,'shots'), diffDir:path.join(dir,'diff'), axeSource});
  assert.equal(visual.retries.length, 2, JSON.stringify(visual));
  assert.ok(visual.retries.every(r => r.recovered && r.firstAxe.length));
  assert.equal(visual.errors.length, 0);
});

test('모바일 홈 전체 촬영에서 터치 배치와 아래쪽 내용을 보존하고 axe 전에 원래 조건을 복원한다', async t => {
  if (!browser) return t.skip('플레이라이트가 없다');
  const server = http.createServer((req, res) => {
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
    res.end(`<!doctype html><html lang="ko"><meta name="viewport" content="width=device-width, initial-scale=1">
      <style>body{margin:0}main{height:2050px;background:red}footer{height:100px;background:red}
      @media (max-width:760px) and (pointer:coarse){main{height:1100px;background:green}}
      @media (min-width:800px) and (pointer:coarse){main{background:red}}
      @supports (display:grid) {
        @media (pointer:coarse){footer{background:blue}}
        @media (hover:hover), (pointer:fine){main{background:red}}
      }</style>
      <main>앱</main><footer>소식</footer></html>`);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise(r => server.close(r)));
  const shotsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-check-touch-'));
  t.after(() => fs.rmSync(shotsDir, {recursive: true, force: true}));
  const axeSource = `window.axe = {run: async () => {
    if (!matchMedia('(pointer:coarse)').matches || !document.styleSheets[0].cssRules[3].media.mediaText.includes('pointer')) throw Error('터치 조건 미복원');
    return {violations: []};
  }};`;
  const p = await capturePage({browser, base: `http://127.0.0.1:${server.address().port}`, route: '/',
    device: VISUAL_DEVICES.find(d => d.key === 'mobile'), shotsDir, axeSource});
  assert.equal(p.shot.cssHeight, 1200);
  const page = await browser.newPage();
  t.after(() => page.context().close());
  const colors = await page.evaluate(async data => {
    const img = new Image();
    img.src = 'data:image/jpeg;base64,' + data;
    await img.decode();
    const ctx = Object.assign(document.createElement('canvas'), {width: 390, height: 1200}).getContext('2d');
    ctx.drawImage(img, 0, 0);
    return [ctx.getImageData(100, 900, 1, 1).data[1], ctx.getImageData(100, 1150, 1, 1).data[2]];
  }, fs.readFileSync(path.join(shotsDir, p.shot.file)).toString('base64'));
  assert.ok(colors[0] > 100 && colors[1] > 230, '터치 배치의 초록 본문과 파랑 꼬리말이 모두 찍힌다');
  assert.equal(p.axeError, null);
  assert.equal(p.unstable, false);
});

test('Calm 두 화면은 다른 촬영이 모두 끝난 뒤 하나씩 찍고 검사 결과의 순서를 지킨다', async t => {
  if (!browser || !axeSource) return t.skip('플레이라이트나 axe-core가 없다');
  let active = 0, max = 0, extraDone = false;
  const observed = [];
  const tracked = {async newContext(options) {
    max = Math.max(max, ++active);
    const context = await browser.newContext(options);
    context.once('close', () => { active--; });
    return context;
  }};
  const server = http.createServer((req, res) => {
    observed.push([req.url, active, extraDone]);
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'});
    res.end('<!doctype html><html lang="ko"><title>촬영</title><link rel="icon" href="data:,"><main><h1>고요</h1></main></html>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'site-check-serial-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  const routes = ['/calm-water/', '/care/', '/calm/'], shotsDir = path.join(root, 'shots');
  const {visual} = await runVisualCheck({browser: tracked, base: 'http://127.0.0.1:' + server.address().port,
    routes, baselineDir: path.join(root, 'base'), shotsDir, diffDir: path.join(root, 'diff'), axeSource,
    waitForExtra: async () => {
      assert.equal(active, 0);
      await new Promise(resolve => setImmediate(resolve));
      extraDone = true;
    }});
  assert.deepEqual(visual.errors, []);
  assert.equal(max, 2, '일반 화면은 두 기기를 함께 찍는다');
  assert.deepEqual(observed.filter(([url]) => url === '/care/').map(row => row[2]), [false, false]);
  for (const route of ['/calm-water/', '/calm/']) {
    assert.deepEqual(observed.filter(([url]) => url === route), [[route, 1, true], [route, 1, true]]);
  }
  assert.equal(visual.checked, 6);
  const json = file => JSON.parse(fs.readFileSync(path.join(shotsDir, file), 'utf8'));
  assert.deepEqual(Object.keys(json('manifest.json').shots), routes);
  assert.deepEqual(Object.keys(json('axe.json')), VISUAL_DEVICES.flatMap(d => routes.map(r => r + '|' + d.key)));
  assert.match(fs.readFileSync(new URL('./check.mjs', import.meta.url), 'utf8'), /waitForExtra: \(\) => extra\b/);
});

test('Calm 촬영 중에도 오류는 기기별로 처음 요청한 주소 순서에 맞춰 기록한다', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'site-check-order-'));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  const routes = ['/calm-water/', '/care/', '/calm/'];
  const browser = {async newContext() { throw Error('촬영 실패'); }};
  const {visual, a11y} = await runVisualCheck({browser, base: 'http://127.0.0.1:9', routes,
    shotsDir: path.join(root, 'shots'), baselineDir: path.join(root, 'base'), diffDir: path.join(root, 'diff')});
  assert.equal(visual.checked, 0);
  assert.equal(a11y.checked, 0);
  assert.deepEqual(visual.errors, VISUAL_DEVICES.flatMap(d => routes.map(r => r + ' ' + d.name + ': Error: 촬영 실패')));
});
