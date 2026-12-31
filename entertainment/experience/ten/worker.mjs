// 화면이 굳지 않게, 무거운 셈은 모두 여기서 한다. 목소리는 이 일꾼의 기억 안에만 있고, 일꾼을 끝내면 함께 사라진다.
import { Takes, openRefs } from './voice.mjs';
import { makeKit, voices, bake, SCENES } from './scene.mjs';

let kit, takes, voice;
const todo = {
  kit(m) { kit = makeKit(m); takes = new Takes(openRefs(m.refs)); voice = voices(takes, kit); return {}; },
  quiet(m) { takes.quiet(m.x, m.rate); return {}; },
  add(m) { return { good: takes.add(m.name, m.x, m.rate) }; },
  join() { const { ok, why } = takes.join(); return { good: ok, why }; },
  async bake(m) {
    const { reel, sec } = SCENES[m.name](kit, voice, m.with || {}), { parts, head, marks } = await bake(reel, sec);
    return { wav: new Blob([head, ...parts], { type: 'audio/wav' }), marks, sec };
  },
};
let line = Promise.resolve();
self.onmessage = ({ data: m }) => { line = line.then(async () => { try { self.postMessage({ id: m.id, ...(await todo[m.do](m)) }); } catch (e) { self.postMessage({ id: m.id, wrong: String(e?.stack || e) }); } }); };
