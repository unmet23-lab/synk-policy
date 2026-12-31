// 이 진입점이 실행되는 전역에만 빠진 기능을 채운다.
(function installSafariFallbacks() {
  function define(target, name, value) {
    if (typeof target[name] !== 'function') {
      Object.defineProperty(target, name, { value, configurable: true, writable: true });
    }
  }
  define(Object, 'hasOwn', (object, key) => Object.prototype.hasOwnProperty.call(object, key));
  function at(index) {
    const length = this.length;
    let i = Math.trunc(index) || 0;
    if (i < 0) i += length;
    return i < 0 || i >= length ? undefined : this[i];
  }
  define(Array.prototype, 'at', at);
  define(String.prototype, 'at', at);
  if (typeof Int8Array === 'function') define(Object.getPrototypeOf(Int8Array.prototype), 'at', at);

  // 순환 참조와 여러 뷰가 가리키는 같은 버퍼를 보존한다.
  define(globalThis, 'structuredClone', value => {
    const seen = new Map();
    function copy(item) {
      if (typeof item === 'function' || typeof item === 'symbol') throw new DOMException('Cannot clone value', 'DataCloneError');
      if (item === null || typeof item !== 'object') return item;
      if (seen.has(item)) return seen.get(item);
      let result;
      if (item instanceof Date) result = new Date(item.getTime());
      else if (item instanceof RegExp) result = new RegExp(item.source, item.flags);
      else if (item instanceof ArrayBuffer) result = item.slice(0);
      else if (ArrayBuffer.isView(item)) result = new item.constructor(copy(item.buffer), item.byteOffset, item instanceof DataView ? item.byteLength : item.length);
      else if (typeof File === 'function' && item instanceof File) result = new File([item], item.name, { type: item.type, lastModified: item.lastModified });
      else if (typeof Blob === 'function' && item instanceof Blob) result = item.slice(0, item.size, item.type);
      else if (item instanceof Map) result = new Map();
      else if (item instanceof Set) result = new Set();
      else {
        result = Array.isArray(item) ? new Array(item.length) : {};
        seen.set(item, result);
        for (const key of Object.keys(item)) Object.defineProperty(result, key, {
          value: copy(item[key]), enumerable: true, configurable: true, writable: true
        });
        return result;
      }
      seen.set(item, result);
      if (item instanceof Map) item.forEach((v, k) => result.set(copy(k), copy(v)));
      if (item instanceof Set) item.forEach(v => result.add(copy(v)));
      return result;
    }
    return copy(value);
  });
  if (typeof crypto === 'object' && crypto && typeof crypto.getRandomValues === 'function') {
    try {
      define(crypto, 'randomUUID', function randomUUID() {
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        bytes[6] = (bytes[6] & 15) | 64;
        bytes[8] = (bytes[8] & 63) | 128;
        const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
        return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
      });
    } catch { /* 확장할 수 없는 Crypto 객체는 그대로 둔다. */ }
  }
})();

/** Same-origin worker adapter for the interview's local speech model: one live worker, replaced once by
 * a worker that loads this site's copy when the bucket copy fails. */
export const WHISPER_WORKER_URL = new URL('./whisper-worker.mjs', import.meta.url).href;

export class WhisperModel {
  constructor({ Worker = globalThis.Worker, workerUrl = WHISPER_WORKER_URL,
    inferenceTimeoutMs = 45_000, timers = globalThis } = {}) {
    const target = new URL(workerUrl, import.meta.url);
    if (target.origin !== new URL(import.meta.url).origin) throw new Error('Speech worker must be same-origin');
    this.ready = false;
    this.disposed = false;
    this.failed = false;
    this.events = new Map();
    this.recognizers = new Map();
    this.nextId = 0;
    this.timers = timers;
    this.watchdog = null;
    this.Worker = Worker;
    this.workerUrl = target.href;
    const model = this;
    this.KaldiRecognizer = class {
      constructor(sampleRate) {
        if (!model.ready || model.disposed) throw new Error('Speech model is not ready');
        if (!Number.isFinite(sampleRate) || sampleRate < 8_000 || sampleRate > 192_000) throw new Error('Unsupported microphone sample rate');
        this.id = `whisper-${++model.nextId}`;
        this.events = new Map();
        this.removed = false;
        model.recognizers.set(this.id, this);
        model.worker.postMessage({ action: 'create', recognizerId: this.id, sampleRate });
      }
      on(name, callback) {
        const listeners = this.events.get(name) || new Set();
        listeners.add(callback); this.events.set(name, listeners);
        return () => listeners.delete(callback);
      }
      setWords() { /* Word decoder scores are always returned; never accuracy probabilities. */ }
      retrieveFinalResult() {
        if (!this.removed && !model.disposed) model.worker.postMessage({ action: 'retrieveFinalResult', recognizerId: this.id });
      }
      remove() {
        if (this.removed) return;
        this.removed = true; this.events.clear(); model.recognizers.delete(this.id);
        if (!model.disposed) model.worker.postMessage({ action: 'remove', recognizerId: this.id });
      }
    };
    this.inferenceTimeoutMs = inferenceTimeoutMs;
    this.spawn(false);
  }
  /** The public build first loads the model from the PATH media bucket. If that fails (the monthly cap
   * closed it, a file is missing), ONNX Runtime refuses every later session in that worker
   * (transformers.js 3.8.1 keeps the first failed session), so a fresh worker loads this site's copy. */
  spawn(localOnly) {
    const worker = new this.Worker(this.workerUrl, { type: 'module', name: 'synk-local-whisper' });
    this.worker = worker; this.localOnly = localOnly;
    const current = () => worker === this.worker && !this.disposed && !this.failed;
    worker.onmessage = ({ data }) => {
      if (!current()) return;
      if (data.event === 'inference-start') {
        this.clearWatchdog();
        this.watchdog = this.timers.setTimeout(() => this.fail(new Error('Speech inference timeout')), this.inferenceTimeoutMs);
      } else if (data.event === 'inference-end') this.clearWatchdog();
      else if (data.event === 'load') {
        this.ready = Boolean(data.result); this.emit('load', data);
      } else if (data.event === 'error' && !data.recognizerId) {
        if (data.fallback && !localOnly && !this.ready) { this.clearWatchdog(); worker.terminate(); this.spawn(true); return; }
        this.fail(new Error(data.error || 'Speech worker failed'));
      } else if (data.recognizerId) {
        const recognizer = this.recognizers.get(data.recognizerId);
        if (recognizer && !recognizer.removed) for (const callback of recognizer.events.get(data.event) || []) callback(data);
      } else this.emit(data.event, data);
    };
    worker.onerror = (event) => { if (current()) this.fail(new Error(event.message || 'Speech worker failed')); };
    worker.onmessageerror = () => { if (current()) this.fail(new Error('Speech worker message failed')); };
    worker.postMessage(localOnly ? { action: 'load', localOnly: true } : { action: 'load' });
  }
  on(name, callback) {
    const listeners = this.events.get(name) || new Set();
    listeners.add(callback); this.events.set(name, listeners);
    return () => listeners.delete(callback);
  }
  emit(name, event) { for (const callback of this.events.get(name) || []) callback(event); }
  clearWatchdog() { if (this.watchdog !== null) this.timers.clearTimeout(this.watchdog); this.watchdog = null; }
  fail(error) {
    if (this.disposed || this.failed) return;
    this.failed = true; this.ready = false; this.clearWatchdog();
    this.worker.terminate();
    // The voice owner closes the microphone and disposes the failed adapter.
    this.emit('error', { event: 'error', error: error.message });
  }
  connectAudioPort(port) {
    if (this.disposed || !this.ready) { port.close?.(); throw new Error('Speech model is not ready'); }
    this.worker.postMessage({ action: 'connectAudioPort', port }, [port]);
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.ready = false; this.clearWatchdog();
    for (const recognizer of this.recognizers.values()) { recognizer.removed = true; recognizer.events.clear(); }
    this.recognizers.clear(); this.events.clear(); this.worker.terminate();
  }
}

export function createWhisperModel(options) { return new WhisperModel(options); }
