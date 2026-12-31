// 마이크 소리를 21밀리초씩 모아 그대로 넘긴다.
class Tape extends AudioWorkletProcessor {
  constructor() { super(); this.a = new Float32Array(1024); this.n = 0; }
  process([input]) {
    const x = input[0];
    if (x) for (let i = 0; i < x.length; i += 1) { this.a[this.n] = x[i]; this.n += 1; if (this.n === 1024) { this.port.postMessage(this.a, [this.a.buffer]); this.a = new Float32Array(1024); this.n = 0; } }
    return true;
  }
}
registerProcessor('tape', Tape);
