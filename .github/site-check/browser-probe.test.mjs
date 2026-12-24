import assert from 'node:assert/strict';
import http from 'node:http';
import {readFileSync} from 'node:fs';
import {openCheckedPage} from './redirect-contract.mjs';
import {after, before, test} from 'node:test';
import {pathToFileURL} from 'node:url';
import {createBrowserProbe} from './browser-probe.mjs';
import {runScenarioCheck} from './scenario-recovery.mjs';

const {chromium} = await import(process.env.PLAYWRIGHT_MODULE
  ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright');
let browser;
before(async () => {
  browser = await chromium.launch({headless: true,
    ...(process.platform === 'win32' && process.env.CI !== 'true' ? {channel: 'chrome'} : {})});
});
after(async () => { await browser?.close(); });

test('a 503 for a tracked static directory entry is retried in a new context, not an untracked or redirected entry', async t => {
  const route = '/en/atlas/';
  let count = 0;
  const server = http.createServer((req, res) => {
    if (req.url === '/skip/') { res.writeHead(302, {Location: route}); return res.end(); }
    if (req.url !== route) { res.writeHead(204); return res.end(); }
    res.writeHead(++count === 2 ? 200 : 503, {'Content-Type':'text/html'});
    res.end('<link rel="icon" href="data:,"><main>atlas</main>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  const run = async (attempt, tracked = true, start = route) => {
    const probe = await createBrowserProbe({browser, base, route, device: {}, readOnly: attempt > 1,
      staticPaths: new Set(tracked ? ['en/atlas/index.html'] : [])});
    try { await openCheckedPage(probe.page, base, start); await probe.page.waitForTimeout(100); return probe.snapshot(); }
    finally { await probe.context.close(); }
  };
  const first = await runScenarioCheck({base, run, delayMs: 0});
  assert.ok(first.recovered, JSON.stringify(first));
  assert.equal(first.attempts[0].httpFailures[0].entry, route);
  assert.equal((await run(1, false)).httpFailures[0].staticFile, false);
  assert.equal((await run(1, true, '/skip/')).httpFailures[0].staticFile, false);
});

// These anonymous fixtures only contact their ephemeral loopback HTTP server.
// The MP3 case verifies a GET for audio bytes; it does not claim playback QA.
async function scenario(t, {status = attempt => attempt === 1 ? 503 : 200,
  asset = 'asset.js', tracked = true, runtimeError = false, writeOn = []} = {}) {
  const counts = {documents: 0, assets: 0, starts: 0, writes: 0};
  const records = [], contexts = [], evidence = [], external = [], waits = [];
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost');
    response.setHeader('Cache-Control', 'no-store');
    if (url.pathname === '/') {
      const attempt = ++counts.documents;
      const audio = asset.endsWith('.mp3');
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      response.end(`<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">
        <button id="start">Start</button><script>
          window.fixtureBefore = localStorage.getItem('fixture-marker');
          localStorage.setItem('fixture-marker', 'document-${attempt}');
          window.fixtureDone = false;
          window.fixtureAssetSettled = ${audio ? 'false' : 'true'};
          document.querySelector('#start').addEventListener('click', async () => {
            await fetch('/started?attempt=${attempt}');
            ${writeOn.includes(attempt) ? "await fetch('/save', {method: 'POST', body: 'fixture'}).catch(() => {});" : ''}
            window.fixtureDone = true;
          });
          ${runtimeError ? "throw new Error('fixture runtime failure');" : ''}
        </script>
        ${audio ? `<script>fetch('/${asset}').then(r => r.arrayBuffer()).catch(() => {}).finally(() => { window.fixtureAssetSettled = true; });</script>`
          : `<script src="/${asset}"></script>`}`);
    } else if (url.pathname === `/${asset}`) {
      counts.assets++;
      const code = status(counts.documents);
      response.statusCode = code;
      response.setHeader('Content-Type', asset.endsWith('.mp3') ? 'audio/mpeg' : 'text/javascript');
      response.end(code === 200 ? (asset.endsWith('.mp3') ? Buffer.from('ID3 fixture bytes') : 'window.fixtureScriptLoaded = true;') : 'unavailable');
    } else if (url.pathname === '/started') {
      counts.starts++;
      response.end('started');
    } else if (url.pathname === '/save' && request.method === 'POST') {
      counts.writes++;
      request.resume();
      response.end('saved');
    } else {
      response.statusCode = 404;
      response.end('missing');
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await Promise.all(contexts.map(context => context.close().catch(() => {})));
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const result = await runScenarioCheck({base, delayMs: 0,
    wait: async milliseconds => { waits.push(milliseconds); },
    onAttempt: async (observation, attempt) => { evidence.push({attempt, observation: structuredClone(observation)}); },
    run: async attempt => {
      // The first evidence must exist before any second navigation or button action.
      assert.equal(evidence.length, attempt - 1);
      const probe = await createBrowserProbe({browser, base, device: {viewport: {width: 640, height: 480}},
        staticPaths: new Set(tracked ? [asset] : []), readOnly: attempt === 2});
      contexts.push(probe.context);
      await probe.context.route('**/*', async route => {
        if (new URL(route.request().url()).origin === base) return route.fallback();
        external.push(route.request().url());
        return route.abort('blockedbyclient');
      });
      try {
        await probe.page.goto(base, {waitUntil: 'load', timeout: 10000});
        await probe.page.waitForFunction(() => window.fixtureAssetSettled, undefined, {timeout: 10000});
        await probe.page.click('#start');
        await probe.page.waitForFunction(() => window.fixtureDone, undefined, {timeout: 10000});
        records.push(await probe.page.evaluate(() => ({before: window.fixtureBefore,
          marker: localStorage.getItem('fixture-marker'), done: window.fixtureDone})));
        return probe.snapshot();
      } finally {
        await probe.context.close();
      }
    },
  });
  assert.deepEqual(external, [], 'No fixture may make an external request');
  assert.equal(evidence.length, result.attempts.length);
  assert.deepEqual(evidence.map(item => item.observation), result.attempts, 'Both attempts retain their original evidence');
  return {result, counts, contexts, records, evidence, waits};
}

test('tracked JavaScript 503 then 200 repeats the full scenario in a fresh anonymous context', async t => {
  const {result, counts, contexts, records, evidence, waits} = await scenario(t);
  assert.equal(result.ok, true);
  assert.equal(result.recovered, true);
  assert.equal(result.attempts.length, 2);
  assert.deepEqual(counts, {documents: 2, assets: 2, starts: 2, writes: 0});
  assert.notEqual(contexts[0], contexts[1]);
  assert.deepEqual(records.map(record => record.before), [null, null]);
  assert.deepEqual(records.map(record => record.marker), ['document-1', 'document-2']);
  assert.equal(evidence[0].observation.httpFailures[0].staticFile, true);
  assert.equal(evidence[0].observation.httpFailures[0].status, 503);
  assert.equal(evidence[0].observation.bad.length > 0, true);
  assert.deepEqual(evidence[1].observation.bad, []);
  assert.deepEqual(waits, [0]);
});

test('tracked MP3 GET 503 then 200 repeats and preserves the audio request evidence', async t => {
  const {result, counts} = await scenario(t, {asset: 'voice/r02.mp3'});
  assert.equal(result.ok, true);
  assert.equal(result.recovered, true);
  assert.equal(counts.starts, 2);
  assert.equal(result.attempts[0].httpFailures[0].method, 'GET');
  assert.equal(result.attempts[0].httpFailures[0].url.endsWith('/voice/r02.mp3'), true);
  assert.equal(result.attempts[0].httpFailures[0].staticFile, true);
});

test('persistent tracked 503 fails after exactly two full attempts', async t => {
  const {result, counts, waits} = await scenario(t, {status: () => 503});
  assert.equal(result.ok, false);
  assert.equal(result.recovered, false);
  assert.equal(result.attempts.length, 2);
  assert.equal(counts.documents, 2);
  assert.equal(counts.starts, 2);
  assert.equal(waits.length, 1);
  assert.deepEqual(result.attempts.map(attempt => attempt.httpFailures[0].status), [503, 503]);
});

test('tracked 404 remains a one-attempt failure', async t => {
  const {result, counts, waits} = await scenario(t, {status: () => 404});
  assert.equal(result.ok, false);
  assert.equal(result.attempts.length, 1);
  assert.equal(counts.starts, 1);
  assert.equal(result.attempts[0].httpFailures[0].status, 404);
  assert.deepEqual(waits, []);
});

test('a runtime error together with a tracked 503 remains a one-attempt failure', async t => {
  const {result, counts} = await scenario(t, {runtimeError: true});
  assert.equal(result.ok, false);
  assert.equal(result.attempts.length, 1);
  assert.equal(counts.starts, 1);
  assert.equal(result.attempts[0].pageErrors.some(error => error.includes('fixture runtime failure')), true);
});

test('a first-attempt POST prevents replay and is sent only once', async t => {
  const {result, counts} = await scenario(t, {writeOn: [1, 2]});
  assert.equal(result.ok, false);
  assert.equal(result.attempts.length, 1);
  assert.equal(counts.starts, 1);
  assert.equal(counts.writes, 1);
  assert.deepEqual(result.attempts[0].writeRequests.map(request => request.method), ['POST']);
});

test('a POST introduced only on the second attempt is blocked before server receipt and fails', async t => {
  const {result, counts} = await scenario(t, {writeOn: [2]});
  assert.equal(result.ok, false);
  assert.equal(result.recovered, false);
  assert.equal(result.attempts.length, 2);
  assert.equal(counts.starts, 2);
  assert.equal(counts.writes, 0);
  assert.deepEqual(result.attempts[1].writeRequests.map(request => request.method), ['POST']);
  assert.equal(result.attempts[1].bad.some(error => error.includes('재검사 쓰기 차단 POST')), true);
});

test('an untracked JavaScript URL with 503 is not eligible for retry', async t => {
  const {result, counts} = await scenario(t, {tracked: false});
  assert.equal(result.ok, false);
  assert.equal(result.attempts.length, 1);
  assert.equal(counts.starts, 1);
  assert.equal(result.attempts[0].httpFailures[0].staticFile, false);
});

// Exercise the shipping alias, including its asynchronous redirect, in a fresh
// context. Only the landing page and explicit failure cases are synthetic.
const genie = readFileSync(new URL('../../genie/index.html', import.meta.url), 'utf8');
const site = 'https://synk.test';
async function aliasPage(t, {javaScriptEnabled = true, entry = genie, status = 200,
  landing = '<main><h1>Motif</h1></main>'} = {}) {
  const page = await browser.newPage({javaScriptEnabled});
  t.after(() => page.close());
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== site) return route.abort();
    if (url.pathname === '/genie/') return route.fulfill({contentType: 'text/html', body: entry});
    if (url.pathname === '/shift/motif/') return route.fulfill({status, contentType: 'text/html', body: landing});
    return route.fulfill({status: 200, contentType: 'text/html', body: '<main><h1>Other</h1></main>'});
  });
  return page;
}

test('Genie waits through load and preserves the original query and fragment', async t => {
  const page = await aliasPage(t);
  const suffix = '?from=old#example';
  await openCheckedPage(page, site, '/genie/' + suffix, 10000);
  assert.equal(page.url(), site + '/shift/motif/' + suffix);
  assert.equal(await page.evaluate(() => document.querySelector('h1').textContent), 'Motif');
});

test('Genie also reaches Motif via meta refresh without JavaScript', async t => {
  const page = await aliasPage(t, {javaScriptEnabled: false});
  await openCheckedPage(page, site, '/genie/', 10000);
  assert.equal(page.url(), site + '/shift/motif/');
});

test('a wrong destination or a missing redirect cannot pass as a normal page', async t => {
  for (const entry of ['<script>location.replace("/other/")</script>', '<main><h1>Not redirected</h1></main>']) {
    const page = await aliasPage(t, {entry});
    await assert.rejects(openCheckedPage(page, site, '/genie/', 1200), {name: 'TimeoutError'});
  }
});

test('Genie rejects an HTTP error and a 200 response with no visible content', async t => {
  const missing = await aliasPage(t, {status: 404});
  await assert.rejects(openCheckedPage(missing, site, '/genie/', 10000), /HTTP 404/);
  const blank = await aliasPage(t, {landing: '<main><h1 hidden>Motif</h1></main>'});
  await assert.rejects(openCheckedPage(blank, site, '/genie/', 10000), /visible Motif heading/);
});

test('other pages are still measured at their own URL', async t => {
  const page = await aliasPage(t);
  await openCheckedPage(page, site, '/other/', 10000);
  assert.equal(page.url(), site + '/other/');
});

// Intercept the actual QR document's absolute refresh URL without leaving the fixture.
const qrEntry = readFileSync(new URL('../../tea5286/index.html', import.meta.url), 'utf8');
const qrTarget = 'https://synk.im/ai/r/d0279a3339a348/';
const library = '<header><h1 id="doc-title">AI 실무 자료실</h1></header><main></main>';
async function qrPage(t, {entry = qrEntry, sourceStatus = 200, status = 200, landing = library, javaScriptEnabled = true} = {}) {
  const page = await browser.newPage({javaScriptEnabled});
  t.after(() => page.close());
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === site && url.pathname === '/tea5286/')
      return route.fulfill({status: sourceStatus, contentType: 'text/html; charset=utf-8', body: entry});
    if (url.href === qrTarget)
      return route.fulfill({status, contentType: 'text/html; charset=utf-8', body: landing});
    return route.fulfill({status: 200, contentType: 'text/html', body: '<h1>Unexpected</h1>'});
  });
  return page;
}

test('course QR waits for the fixed destination with JavaScript enabled or disabled', async t => {
  for (const javaScriptEnabled of [true, false]) {
    const page = await qrPage(t, {javaScriptEnabled});
    const result = await openCheckedPage(page, site, '/tea5286/?from=print', 10000);
    assert.equal(result.url(), qrTarget);
    assert.equal(page.url(), qrTarget);
    assert.equal(await page.locator('#doc-title').innerText(), 'AI 실무 자료실');
  }
});

test('course QR rejects a broken entry, a wrong or absent redirect, a bad response and a missing title', async t => {
  for (const [options, error] of [
    [{sourceStatus: 404, entry: 'missing'}, /HTTP 404/],
    [{entry: '<meta http-equiv="refresh" content="0;url=/other/">'}, {name:'TimeoutError'}],
    [{entry: library}, {name:'TimeoutError'}],
    [{status: 404}, /HTTP 404/],
    [{landing: '<h1 id="doc-title" hidden>AI 실무 자료실</h1>'}, /visible AI course/],
    [{landing: '<h1 id="doc-title">Wrong</h1>'}, /visible AI course/],
  ]) {
    const page = await qrPage(t, options);
    await assert.rejects(openCheckedPage(page, site, '/tea5286/', error.name ? 1500 : 10000), error);
  }
});

// The book has its own short addresses. Neither may be satisfied by the course library.
const bookPaths = ['/tea5286/book/', '/book3/'];
const bookEntryOf = path => readFileSync(new URL('../..' + path + 'index.html', import.meta.url), 'utf8');
const bookLibrary = '<header><h1>책 속 글<br>복사하는 곳</h1></header><main></main>';
const bookTarget = qrTarget + 'book/';
async function bookPage(t, {path = bookPaths[0], entry = bookEntryOf(path), sourceStatus = 200, status = 200, landing = bookLibrary, javaScriptEnabled = true} = {}) {
  const page = await browser.newPage({javaScriptEnabled});
  t.after(() => page.close());
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin === site && url.pathname === path)
      return route.fulfill({status: sourceStatus, contentType: 'text/html; charset=utf-8', body: entry});
    if (url.href === bookTarget)
      return route.fulfill({status, contentType: 'text/html; charset=utf-8', body: landing});
    return route.fulfill({status: 200, contentType: 'text/html; charset=utf-8', body: library});
  });
  return page;
}

test('book QR waits for its own reader library with JavaScript enabled or disabled', async t => {
  for (const path of bookPaths) for (const javaScriptEnabled of [true, false]) {
    const page = await bookPage(t, {path, javaScriptEnabled});
    const result = await openCheckedPage(page, site, path + '?from=print', 10000);
    assert.equal(result.url(), bookTarget);
    assert.equal(page.url(), bookTarget);
  }
});

test('book QR rejects a broken entry, the course library, an absent redirect, a bad response and a wrong title', async t => {
  for (const [options, error] of [
    [{sourceStatus: 404, entry: 'missing'}, /HTTP 404/],
    [{entry: qrEntry}, {name: 'TimeoutError'}],
    [{entry: bookLibrary}, {name: 'TimeoutError'}],
    [{status: 404}, /HTTP 404/],
    [{landing: '<h1 hidden>책 속 글 복사하는 곳</h1>'}, /visible book reader library/],
    [{landing: library}, /visible book reader library/],
  ]) {
    for (const path of bookPaths) {
      const page = await bookPage(t, {path, ...options});
      await assert.rejects(openCheckedPage(page, site, path, error.name ? 1500 : 10000), error);
    }
  }
});
