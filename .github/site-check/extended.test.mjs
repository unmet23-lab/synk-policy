import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {states, inventory, runExtended, validateDownloads, completeCrawl} from './extended.mjs';

function sample(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'supplemental-'));
  t.after(() => fs.rmSync(dir, {force: true, recursive: true}));
  const baselineDir = path.join(dir, 'baseline');
  fs.mkdirSync(path.join(baselineDir, 'refs'), {recursive: true});
  const shots = {}, data = Buffer.from('original');
  const sha256 = createHash('sha256').update(data).digest('hex');
  for (let i = 0; i < 221; i++) {
    const {route, device} = states[i] || {route: '/' + i, device: 'mobile'};
    const file = 'refs/' + i + '.jpg';
    (shots[route] ||= {})[device] = {file, sha256};
    fs.writeFileSync(path.join(baselineDir, file), data);
  }
  fs.writeFileSync(path.join(baselineDir, 'manifest.json'), JSON.stringify({shots}));
  return {baselineDir, shotsDir: path.join(dir, 'shots'), diffDir: path.join(dir, 'diff')};
}
test('all stored references, including states outside scheduled captures, are verified before navigation', t => {
  const {baselineDir} = sample(t);
  const {selected, verified} = inventory(baselineDir);
  assert.equal(verified, 221);
  assert.equal(selected.length, 19);
  assert.equal(new Set(selected.map(x => x.route + '|' + x.device)).size, 19);
  fs.writeFileSync(path.join(baselineDir, 'refs/220.jpg'), 'invalid');
  assert.throws(() => inventory(baselineDir), /Baseline hash/);
});
test('installer targets follow the version on the page and cover all three platforms', () => {
  const version = '0.8.9';
  const urls = ['win-x64.exe', 'mac-arm64.dmg', 'mac-x64.dmg'].map(s =>
    'https://github.com/unmet23-lab/synk-policy/releases/download/platform-preview-0.8.9/SYNK-Platform-Preview-0.8.9-Test-' + s);
  validateDownloads(version, urls);
  assert.throws(() => validateDownloads(version, [urls[0], urls[0], urls[2]]));
  assert.throws(() => validateDownloads('0.9.0', urls));
});
test('changes are reported without overwriting references, lost captures are errors, remaining states still run', async t => {
  const dirs = sample(t);
  const odiff = {compare: async file => file.endsWith('/3.jpg') || file.endsWith('\\3.jpg')
    ? {match: false, reason: 'layout-diff'} : {match: true}};
  const result = await runExtended({...dirs, odiff, base: 'https://synk.im'}, async (_, state) => {
    if (state.file === 'refs/0.jpg') throw Error('not loaded');
    return {shot: {image: Buffer.from('candidate'), unstable: state.file === 'refs/1.jpg'},
      network: {bad: state.file === 'refs/2.jpg' ? ['page error'] : [], httpFailures: [], requestFailures: [],
        consoleErrors: [], pageErrors: state.file === 'refs/2.jpg' ? ['page error'] : [], writeRequests: [], assertions: [], exception: null}};
  });
  assert.deepEqual(result.changed, ['refs/3.jpg']);
  assert.equal(result.checked, 16);
  assert.deepEqual(result.retries, []);
  assert.deepEqual(result.errors, [
    {file: 'refs/0.jpg', message: 'not loaded'},
    {file: 'refs/1.jpg', message: 'Unstable screenshot'},
    {file: 'refs/2.jpg', message: 'page error'}
  ]);
  assert.equal(result.shots.length, result.checked);
  assert.equal(inventory(dirs.baselineDir).verified, 221);
});
test('incomplete crawl or accessibility coverage cannot pass the deployment check', () => {
  const ok = {checked: 306, errors: []};
  assert.ok(completeCrawl(ok, ok, 306));
  for (const incomplete of [null, {checked: 305, errors: []}, {checked: 306, errors: ['lost']}, {checked: 306}]) {
    assert.equal(completeCrawl(ok, incomplete, 306), false);
    assert.equal(completeCrawl(incomplete, ok, 306), false);
  }
});
test('a proven transient 503 gets one new attempt. Preserve its cause, a missing comparison still fails', async t => {
  const dirs = sample(t);
  const base = 'https://synk.im', url = base + '/try/rhythm/dist/game.js';
  const odiff = {compare: async file => path.basename(file) === '1.jpg' ? {match: false, reason: 'file-not-exists'} : {match: true}};
  let calls = 0;
  const result = await runExtended({...dirs, odiff, base}, async () => {
    calls++;
    if (calls === 5) return {network: {bad: ['503 ' + url, 'Page not ready'], exception: 'Page not ready',
      httpFailures: [{status: 503, url, staticFile: true, method: 'GET', resourceType: 'script'}],
      requestFailures: [], consoleErrors: [], pageErrors: [], writeRequests: [], assertions: []}};
    if (calls === 1 || calls === 3) return {network: {bad: ['503 ' + url],
      httpFailures: [{status: 503, url, staticFile: true, method: 'GET', resourceType: 'script'}],
      requestFailures: [], consoleErrors: [], pageErrors: [], writeRequests: [], assertions: [], exception: null}};
    return {shot: {image: Buffer.from('ok'), unstable: false}, network: {bad: []}};
  });
  assert.equal(calls, 21);
  assert.deepEqual(result.retries, [
    {file: 'refs/0.jpg', first: ['503 ' + url], recovered: true},
    {file: 'refs/1.jpg', first: ['503 ' + url], recovered: false}
  ]);
  assert.deepEqual(result.errors, [
    {file: 'refs/1.jpg', message: 'Missing comparison'},
    {file: 'refs/2.jpg', message: '503 ' + url + ', Page not ready'}
  ]);
  assert.equal(result.checked, 17);
});
