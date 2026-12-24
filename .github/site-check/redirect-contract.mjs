// Fixed profile links discard the incoming suffix. Check the destination and its attribution together.
const profileLinks = Object.freeze({
  '/tbr/': ['/go/brief/?from=p-synkbrief-tiktok'],
  '/tid/': ['/lab/?from=p-lab-id-tiktok', '/korean/?from=p-lab-id-tiktok'],
  '/tkh/': ['/en/lab/?from=p-lab-kh-tiktok', '/en/korean/?from=p-lab-kh-tiktok'],
  '/tkz/': ['/lab/?from=p-lab-kz-tiktok', '/korean/?from=p-lab-kz-tiktok'],
  '/tmm/': ['/en/korean/?from=p-lab-mm-tiktok'],
  '/tmn/': ['/mn/?from=p-lab-tiktok', '/reserve/?from=p-lab-tiktok&lang=mn'],
  '/tmx/': ['/lab/?from=p-lab-mx-tiktok', '/korean/?from=p-lab-mx-tiktok'],
  '/tpl/': ['/go/pulse/?from=p-pulse-tiktok'],
  '/tsh/': ['/en/shift/?from=p-yuhokorean-tiktok'],
  '/tth/': ['/lab/?from=p-lab-th-tiktok', '/korean/?from=p-lab-th-tiktok'],
  '/tvn/': ['/lab/?from=p-lab-vn-tiktok', '/korean/?from=p-lab-vn-tiktok'],
});

// Printed QR codes have fixed destinations. Each one must arrive at its own library title.
const qrLinks = Object.freeze({
  '/tea5286/': {target: 'https://synk.im/ai/r/d0279a3339a348/', heading: 'h1#doc-title', title: 'AI 실무 자료실', name: 'AI course library'},
  '/tea5286/book/': {target: 'https://synk.im/ai/r/d0279a3339a348/book/', heading: 'h1', title: '책 속 글 복사하는 곳', name: 'book reader library'},
  '/book3/': {target: 'https://synk.im/ai/r/d0279a3339a348/book/', heading: 'h1', title: '책 속 글 복사하는 곳', name: 'book reader library'},
});

// Both internal aliases and their destinations stay in the page and visual checks.
// The first load can precede an asynchronous redirect or an immediate meta refresh.
export async function openCheckedPage(page, base, route, timeout = 90000) {
  const source = new URL(base + route);
  const qr = qrLinks[source.pathname];
  const profile = profileLinks[source.pathname];
  if (!profile && !qr && source.pathname !== '/genie/') {
    return page.goto(source.href, {waitUntil: 'load', timeout});
  }

  // Only the Motif redirect forwards the suffix.
  const target = new URL(profile?.at(-1) || qr?.target || '/shift/motif/', source);
  if (!qr && !profile) {
    target.search = source.search;
    target.hash = source.hash;
  }
  let arrival;
  const hops = [];
  const observe = response => {
    const request = response.request();
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
      arrival = response;
      if (profile) hops.push(response);
    }
  };
  page.on('response', observe);
  try {
    const first = await page.goto(source.href, {waitUntil: 'commit', timeout});
    if (first?.status() !== 200) throw new Error(`${source.pathname} HTTP ${first?.status() ?? 'missing'}`);
    // Do not inspect either document until the expected top-level page has loaded.
    let loadFailed = false;
    try {
      await page.waitForURL(target.href, {waitUntil: 'load', timeout});
    } catch (error) {
      if (!profile) throw error;
      // Diagnose the first incorrect response even if the expected URL never loaded.
      loadFailed = true;
    }
    if (!profile && (arrival?.status() !== 200 || arrival.url() !== target.origin + target.pathname + target.search)) {
      throw new Error(`${target.pathname} HTTP ${arrival?.status() ?? 'missing'} at ${arrival?.url()}`);
    }
    if (profile) {
      const expected = [withoutHash(source), ...profile.map(path => new URL(path, source).href)];
      for (let i = 0; i < Math.max(hops.length, expected.length); i++) {
        const hop = hops[i];
        if (hop?.status() === 200 && hop.url() === expected[i]) continue;
        // Never print request parameters from an unexpected destination.
        const actual = hop && new URL(hop.url());
        const observed = actual ? 'HTTP ' + hop.status() + ' ' + actual.origin + actual.pathname : 'missing';
        const query = actual && expected[i] && actual.search !== new URL(expected[i]).search ? ' (query differs)' : '';
        const wanted = i === 0 ? source.pathname : (profile[i - 1] ?? 'end');
        throw new Error('Unexpected profile navigation chain for ' + source.pathname +
          ' at step ' + (i + 1) + ', expected ' + wanted + ', got ' + observed + query);
      }
      if (loadFailed) throw new Error('Profile destination did not finish loading for ' + source.pathname);
      if (page.url() !== target.href || !(await page.locator('body').innerText({timeout})).trim()) {
        throw new Error(`Expected the visible profile destination ${target.href}`);
      }
      return arrival;
    }
    const heading = page.locator(qr?.heading || 'main h1').first();
    const text = await heading.isVisible() ? (await heading.innerText({timeout})).replace(/\s+/g, ' ').trim() : '';
    if (page.url() !== target.href || !text || (qr && text !== qr.title)) {
      throw new Error(qr ? `Expected the visible ${qr.name} heading` : 'Expected the visible Motif heading at /shift/motif/');
    }
    return arrival;
  } finally {
    page.off('response', observe);
  }
}

// External compatibility URLs have their own contract. Their destination application
// is not a static synk.im page and must not be booted by this anonymous site check.
export const REDIRECT_CONTRACTS = Object.freeze([
  Object.freeze({path: '/pulse-app/', destination: 'https://workspace.synk.im/pulse-app/', script: '/assets/v10/pulse-redirect.js'}),
]);
export const REDIRECT_CASES = Object.freeze([
  Object.freeze({search: '', hash: ''}),
  Object.freeze({search: '?demo=film', hash: ''}),
  Object.freeze({search: '', hash: '#invite=site-check%2Fsynthetic'}),
  Object.freeze({search: '?demo=film&next=https%3A%2F%2Fexample.invalid%2F', hash: '#invite=site-check%2Fsynthetic'}),
]);

export function splitPageRoutes(routes) {
  for (const contract of REDIRECT_CONTRACTS) {
    if (!routes.includes(contract.path)) throw new Error(`Missing redirect entry: ${contract.path}`);
  }
  const aliases = new Set(REDIRECT_CONTRACTS.map(c => c.path));
  return {pages: routes.filter(route => !aliases.has(route)), redirects: [...REDIRECT_CONTRACTS]};
}

export function redirectDestination(contract, {search = '', hash = ''} = {}) {
  const destination = new URL(contract.destination);
  destination.search = search;
  destination.hash = hash;
  return destination.href;
}

const withoutHash = value => { const url = new URL(value); url.hash = ''; return url.href; };
const neutralDocument = '<!doctype html><html lang="en"><head><title>Redirect contract destination</title><link rel="icon" href="data:,"></head><body><p id="redirect-contract-arrival">Destination intercepted for the redirect contract only.</p></body></html>';

export async function checkRedirectContract({browser, base, device, contract, search = '', hash = '', javaScriptEnabled = true, timeout = 15000}) {
  const source = new URL(contract.path, base);
  source.search = search; source.hash = hash;
  const expected = redirectDestination(contract, {search, hash});
  const scriptUrl = new URL(contract.script, base).href;
  const issues = [], arrivals = [];
  let sourceStatus = null, scriptStatus = null, actual = null, fallback = null;
  const context = await browser.newContext({...device, serviceWorkers: 'block', javaScriptEnabled});
  try {
    const page = await context.newPage();
    // No credentials are supplied, and no write or unexpected external request
    // can leave this context. Only the exact destination's main document is fake.
    await context.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (!['GET', 'HEAD'].includes(request.method())) {
        issues.push(`Write blocked: ${request.method()} ${url.href}`);
        return route.abort('blockedbyclient');
      }
      if (url.origin === source.origin) return route.continue();
      if (javaScriptEnabled && request.method() === 'GET' && request.isNavigationRequest()
        && request.frame() === page.mainFrame() && url.href === withoutHash(expected)) {
        arrivals.push(url.href);
        return route.fulfill({status: 200, contentType: 'text/html; charset=utf-8', body: neutralDocument});
      }
      issues.push(`Unexpected external request: ${url.href}`);
      return route.abort('blockedbyclient');
    });
    context.on('response', response => {
      const url = new URL(response.url()), status = response.status();
      if (withoutHash(url.href) === withoutHash(source.href)) sourceStatus = status;
      if (url.href === scriptUrl) scriptStatus = status;
      if (url.origin === source.origin && status >= 400 && url.pathname !== '/favicon.ico') issues.push(`HTTP ${status} ${url.href}`);
    });
    context.on('requestfailed', request => {
      const failure = request.failure()?.errorText || 'request failed';
      if (!/ERR_ABORTED/.test(failure)) issues.push(`Request failed: ${request.url()} ${failure}`);
    });
    page.on('pageerror', error => issues.push(`Page error: ${String(error)}`));
    page.on('console', message => {
      if (message.type() === 'error' && !/\/favicon\.ico(?:\?|$)/.test(message.location()?.url || '')) issues.push(`Console error: ${message.text()}`);
    });
    try {
      await page.goto(source.href, {waitUntil: 'load', timeout});
      if (javaScriptEnabled) {
        await page.waitForURL(expected, {waitUntil: 'load', timeout});
        await page.waitForSelector('#redirect-contract-arrival', {state: 'attached', timeout});
        actual = page.url();
        if (actual !== expected) issues.push(`Destination mismatch: ${actual}`);
        if (arrivals.length !== 1) issues.push(`Expected one main-document arrival, got ${arrivals.length}`);
        if (scriptStatus !== 200) issues.push(`Redirect script did not load: ${scriptStatus}`);
      } else {
        actual = page.url();
        fallback = await page.evaluate(() => ({
          link: document.querySelector('#pulse-link')?.href || '',
          text: document.querySelector('#pulse-link')?.textContent.trim() || '',
          canonical: document.querySelector('link[rel="canonical"]')?.href || '',
          robots: document.querySelector('meta[name="robots"]')?.content || '',
        }));
        if (actual !== source.href) issues.push(`No-script page navigated: ${actual}`);
        if (fallback.link !== contract.destination || !fallback.text) issues.push('Missing or incorrect no-script link');
        if (fallback.canonical !== contract.destination) issues.push('Incorrect canonical destination');
        if (!fallback.robots.split(/\s*,\s*/).includes('noindex')) issues.push('Alias is not marked noindex');
      }
    } catch (error) { issues.push(String(error).split('\n')[0].slice(0, 240)); }
    if (sourceStatus !== 200) issues.push(`Alias HTML did not load: ${sourceStatus}`);
    return {ok: issues.length === 0, route: contract.path, device: device.name, mode: javaScriptEnabled ? 'redirect' : 'no-script',
      search, hash, expected: javaScriptEnabled ? expected : source.href, actual, sourceStatus, scriptStatus, arrivals, fallback, issues};
  } finally { await context.close(); }
}
