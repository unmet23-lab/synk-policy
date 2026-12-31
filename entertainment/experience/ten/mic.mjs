// 마이크. 켜는 동안만 켜고, 끄고 나면 이어폰 소리가 제 음질로 돌아올 때까지 기다려 준다.
//
// 휴대폰은 마이크를 켜는 순간 이어폰 소리를 통화 음질로 떨어뜨리는 일이 많다. 그래서 이 체험은 듣는 때와 들려주는 때를 겹치지 않는다.
// 아이폰 사파리는 마이크를 쓴 지 1분이 지나면 허락을 다시 묻는다. 장 안은 깜깜하므로, 물을 것 같으면 아예 켜지 않는다.
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const agent = globalThis.navigator?.userAgent || '';
export const apple = /iP(hone|ad|od)/.test(agent) || (/Macintosh/.test(agent) && (globalThis.navigator?.maxTouchPoints || 0) > 1);
export const canHear = () => !!(navigator.mediaDevices?.getUserMedia && globalThis.AudioWorkletNode && globalThis.isSecureContext);

// 무선 이어폰 마이크로 받으면 목소리가 전화기 소리가 된다. 그럴 때만 휴대폰 몸에 달린 마이크로 바꾼다. 줄 이어폰의 마이크는 입에 가까워 그대로 둔다.
const OWN = /iphone|ipad|아이폰|아이패드|built-?in|내장|speakerphone|스피커폰|본체/i, AIR = /bluetooth|블루투스|airpods|에어팟|buds|버즈|hands-?free/i, WIRE = /headset mic|헤드셋 마이크|earpods|이어팟|wired|유선|usb/i;
export function pickMic(now, list, ios = apple) {
  if (OWN.test(now) || (WIRE.test(now) && !AIR.test(now))) return null;
  return AIR.test(now) || ios || list.some((d) => AIR.test(d.label)) ? list.find((d) => OWN.test(d.label)) || null : null;
}

const mode = (type) => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* 옛 사파리에는 없다 */ } };
const mute = (stream) => stream?.getTracks().forEach((t) => t.stop());

export class Mic {
  constructor(light = () => {}) { this.light = light; this.device = null; this.air = false; this.last = 0; this.live = null; this.asking = 0; this.turn = 0; this.drop = null; this.lost = null; }
  // 켜져 있거나 켜지는 중.
  get on() { return !!this.live || (this.asking > 0 && this.asking === this.turn); }
  // 소리 토막이 올 때마다 hear(Float32Array)를 부른다. 표본률을 돌려준다. 켜는 사이에 close()가 불리면 켜진 것까지 거두고 던진다.
  async open(hear) {
    if (this.live) await this.close(false);
    const turn = this.turn += 1, live = { stream: null, ctx: null, node: null }, quit = () => new Error('그사이 그만두었다'); let fail;
    // close()가 불리면 기다리던 것을 곧바로 놓는다(or). 그 뒤에 늦게 켜진 마이크는 받자마자 끈다(grab).
    const gone = new Promise((_, no) => { fail = no; this.drop = () => no(quit()); }), or = (p) => Promise.race([p, gone]); gone.catch(() => {});
    const grab = (device) => or(this.ask(device).then((s) => { if (turn === this.turn) return s; mute(s); throw quit(); }));
    mode('play-and-record'); this.asking = turn;
    try {
      live.stream = await grab(this.device); // 허락 창을 읽는 동안은 얼마든지 기다린다
      this.live = live; this.light(true); // 마이크는 이때 켜졌다. 나머지 준비를 기다리지 않고 점부터 켠다
      if (!this.device) {
        const now = live.stream.getAudioTracks()[0]?.label || '', list = (await or(Promise.race([navigator.mediaDevices.enumerateDevices().catch(() => []), wait(1500).then(() => [])]))).filter((d) => d.kind === 'audioinput'), own = pickMic(now, list);
        const better = own?.deviceId && await or(grab(own.deviceId).catch(() => null)); if (better) { if (better !== live.stream) mute(live.stream); live.stream = better; this.device = own.deviceId; }
      }
      const track = live.stream.getAudioTracks()[0], out = () => Object.assign(new Error('마이크가 빠졌다'), { name: 'LostError' }); this.air = AIR.test(track.label || '');
      // 준비하는 사이에 빠질 수도 있다. 다 켜고 나서 지켜보면 그 소식을 놓치고, 들리지 않는 말을 기다리게 된다.
      track.addEventListener('ended', () => { if (this.live === live) { if (this.asking === turn) fail(out()); else this.lost?.(); } }); if (track.readyState === 'ended') throw out();
      const ctx = live.ctx = new AudioContext();
      await or(Promise.race([ctx.audioWorklet.addModule(new URL('./tape.js', import.meta.url)), wait(9000).then(() => { throw new Error('소리 길이 열리지 않는다'); })]));
      const node = live.node = new AudioWorkletNode(ctx, 'tape', { numberOfInputs: 1, numberOfOutputs: 0 });
      node.port.onmessage = (e) => { if (this.live === live) hear(e.data); };
      ctx.createMediaStreamSource(live.stream).connect(node);
      if (ctx.state !== 'running') await or(Promise.race([ctx.resume(), wait(1500)]));
      return ctx.sampleRate;
    } catch (e) {
      // 켜다 만 것을 켜진 채로 두지 않는다. 마이크는 켜졌는데 소리 길을 못 연 것이면, 고치는 법이 달라 따로 알린다.
      if (turn !== this.turn) throw e;
      const got = !!live.stream && e?.name !== 'LostError'; await this.close(false); throw got ? Object.assign(new Error(String(e?.message || e)), { name: 'RoadError' }) : e;
    } finally { if (this.asking === turn) this.asking = 0; }
  }
  async ask(device) {
    const turn = this.turn, audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
    try { return await navigator.mediaDevices.getUserMedia({ audio: device ? { ...audio, deviceId: { exact: device } } : audio }); }
    catch (e) { if (!device || e.name === 'NotAllowedError' || turn !== this.turn) throw e; this.device = null; return navigator.mediaDevices.getUserMedia({ audio }); }
  }
  // 끈다. 켜지는 중이던 것도 거둔다. back 이면 이어폰 소리가 돌아올 때까지 기다린다.
  async close(back = true) {
    const turn = this.turn += 1; this.drop?.(); this.drop = null; const live = this.live; this.live = null; this.light(false);
    if (live) { this.last = performance.now(); mute(live.stream); if (live.node) { live.node.port.onmessage = null; live.node.disconnect(); } await live.ctx?.close().catch(() => {}); }
    mode('playback');
    if (!live || !back) return;
    if (!apple) { await wait(this.air ? 1300 : 160); return; }
    // 아이폰: 새로 연 소리 길의 표본률이 전화 음질에서 벗어나는지 본다. 그사이 다시 켜거나 끄면 그만 본다.
    for (let i = 0; i < 9 && turn === this.turn; i += 1) {
      const c = new AudioContext(), good = c.sampleRate >= 44100; await c.close().catch(() => {});
      if (good && i > 0) return;
      if (i === 4) { mode('auto'); mode('playback'); }
      await wait(240);
    }
  }
  // 지금 켜도 허락 창이 뜨지 않는지. 물어볼 수 없으면 아이폰은 마지막으로 쓴 때로 어림한다. 1.5초가 지나도 대답이 없으면 켜지 않는 쪽으로 친다. 깜깜한 데서 하염없이 기다리게 할 수는 없다.
  async quiet() {
    if (!canHear()) return false;
    try { return (await Promise.race([navigator.permissions.query({ name: 'microphone' }), wait(1500)]))?.state === 'granted'; }
    catch { return !apple || performance.now() - this.last < 50000; }
  }
  // 아이폰이 허락을 잊기 전에 잠깐 켰다 끈다. 아무것도 담지 않는다. 아이폰이 아니면 할 일이 없다.
  // ask: 손님이 화면을 보고 있는 자리라 허락 창이 떠도 되는 때.
  async touch(ask = false) {
    const turn = this.turn; if (!apple || !(ask || await this.quiet()) || turn !== this.turn) return; // 허락이 남았는지 알아보는 사이에 close()가 불렸으면 켜지 않는다
    try { await Promise.race([this.open(() => {}), wait(ask ? 20000 : 2500)]); } catch { /* 못 켜면 그냥 넘어간다 */ }
    await this.close();
  }
}
