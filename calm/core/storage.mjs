// SYNK Calm이 기억하는 것: 지난 일주일에 쉰 날과 방 이름, 「내일은 가볍게」, 저장한 소리, 손님이 고른 것. 이 기기의 브라우저에만 남는다.
// 몇 시에 얼마나 쉬었는지는 적지 않고, 어땠는지도 묻지 않는다.
import { sanitizeLayers, sanitizeMix } from './sound-engine.mjs';
import { PROTOCOL_IDS, ROOM_IDS, getProtocol, getRoom } from './protocols.mjs';

export const DAYS_KEY = 'synk.calm.days'; // 쉰 날과 그날의 방
export const STORAGE_KEY = 'synk.calm.v1'; // 판 3까지의 자리. 열어 둔 옛 화면이 또 적을 수 있어, 볼 때마다 위의 자리에 합치고 지운다
export const CHOICE_KEY = 'synk.calm.choice'; // 고른 소리와 장면. 소리를 고치는 사이 다른 탭이 적은 기록을 덮어쓰지 않게 따로 담는다
export const WISH_KEY = 'synk.calm.wish'; // 「내일은 가볍게」를 고른 날. 그 하루가 지나면 지운다
export const WEEK = 7; // 쉰 날은 오늘까지 이레만 남긴다
export const PRESET_LIMIT = 5;
export const MIN_RECORD_SEC = 30;

const DAWN_HOUR = 4; // 하루는 새벽 네 시에 바뀐다. 자정을 넘겨 누운 밤은 아직 그날이다

const keyOf = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

function shiftDateKey(key, days) {
  const [y, m, d] = key.split('-').map(Number);
  return keyOf(new Date(y, m - 1, d + days, 12));
}

/** 새벽 네 시부터 센 하루 */
export function dayOf(input) {
  const d = new Date(input);
  d.setHours(d.getHours() - DAWN_HOUR);
  return keyOf(d);
}

/** 판 4. 쉰 시각과 길이와 별점을 적던 칸(daily, streak, history)을 걷고 날짜와 방 이름(days)만 남긴다 */
export function createDefaultState() {
  return { version: 4, days: {}, mix: null, presets: [], prefs: { muted: false, guide: false, scene: {}, length: {} } };
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function normalizePrefs(raw) {
  const prefs = createDefaultState().prefs;
  if (!isObj(raw)) return prefs;
  prefs.muted = raw.muted === true;
  prefs.guide = raw.guide === true;
  for (const [room, scene] of Object.entries(isObj(raw.scene) ? raw.scene : {})) if (ROOM_IDS.includes(room) && PROTOCOL_IDS.includes(scene)) prefs.scene[room] = scene;
  for (const [scene, sec] of Object.entries(isObj(raw.length) ? raw.length : {})) if (getProtocol(scene)?.durationsSec.includes(sec)) prefs.length[scene] = sec;
  return prefs;
}

/** 판 3 앞의 저장한 소리에는 숨을 알려 주는 소리의 크기가 옛 뜻으로 담겨 있다. 그대로 쓰면 방의 소리가 꺼지므로 곁 소리만 옮긴다 */
function normalizePreset(raw, idx, old) {
  if (!isObj(raw)) return null;
  const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 24) : '';
  if (!name) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `preset-${idx + 1}`,
    name,
    protocolId: typeof raw.protocolId === 'string' ? raw.protocolId : 'reset',
    layers: sanitizeLayers(old ? { ...raw.layers, breathWave: 1 } : raw.layers),
    binauralEnabled: Boolean(raw.binauralEnabled),
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : null,
  };
}

/** 숨을 이끄는 방인지. 유리창처럼 스스로 흐르는 방에 다녀간 것은 어디에도 남기지 않는다 */
const leads = (id) => ROOM_IDS.includes(id) && !getRoom(id).own;

/** 쉰 날과 그날의 방. 옛 판의 기록에서는 날짜와 방 이름만 옮긴다 */
function normalizeDays({ days, daily, history }) {
  const out = {};
  const told = {};
  const rest = (day, rooms) => { if (DATE_RE.test(day) && !(rooms.length && rooms.every((id) => getRoom(id)?.own))) out[day] = [...new Set([...(out[day] ?? []), ...rooms.filter(leads)])]; };
  for (const h of Array.isArray(history) ? history : []) {
    if (!isObj(h) || !DATE_RE.test(h.date)) continue;
    told[h.date] = (told[h.date] ?? 0) + 1;
    const end = new Date(typeof h.endedAt === 'string' ? h.endedAt : NaN);
    rest(Number.isNaN(end.getTime()) ? h.date : dayOf(end), [h.room]); // 옛 판의 하루는 자정에 바뀌었다
  }
  // 하루치 합계에는 때가 없다. 하나하나 적힌 숨으로 다 설명되는 날은 위에서 제 날을 찾았다
  for (const [day, v] of Object.entries(isObj(daily) ? daily : {})) if (v?.seconds > 0 && !(told[day] >= v.sessions)) rest(day, []);
  for (const [day, rooms] of Object.entries(isObj(days) ? days : {})) rest(day, Array.isArray(rooms) ? rooms : []);
  return out;
}

export function normalizeState(raw) {
  const state = createDefaultState();
  if (!isObj(raw)) return state;
  state.days = normalizeDays(raw);
  if (isObj(raw.mix)) state.mix = sanitizeMix(raw.mix);
  state.prefs = normalizePrefs(raw.prefs);
  if (Array.isArray(raw.presets)) {
    state.presets = raw.presets.map((p, i) => normalizePreset(p, i, !(raw.version >= 3))).filter(Boolean).slice(0, PRESET_LIMIT);
  }
  return state;
}

const freshId = (kind) => `${kind}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
  };
}

export function createCalmStorage(storageLike, { now = () => new Date() } = {}) {
  const lasts = typeof storageLike?.getItem === 'function' && typeof storageLike.setItem === 'function'; // 막혀 있으면 이 화면을 열어 둔 동안만 기억한다
  const store = lasts ? storageLike : createMemoryStorage();
  const today = () => dayOf(now());

  let blind = false; // 방금 저장소를 읽지 못했다. 빈 줄 알고 덮어쓰면 남아 있던 것이 지워진다
  let apart = false; // 고른 것이 따로 담겨 있다
  let text = null; // 방금 읽은 글 그대로
  let old = null; // 옛 판의 기록이 남아 있으면 그 글
  function load(key) {
    try { text = store.getItem(key); } catch (_) { blind = true; return undefined; }
    try { return text ? JSON.parse(text) : null; } catch (_) { return null; }
  }
  /** 고른 것을 아직 따로 담지 않은 기기에서는 기록에 함께 있던 것을 쓴다. 읽지 못했을 때는 옛것을 대신 내놓지 않는다 */
  function read() {
    blind = false;
    const before = load(STORAGE_KEY);
    old = isObj(before) ? text : null;
    const state = normalizeState(before);
    for (const [day, rooms] of Object.entries(normalizeDays({ days: load(DAYS_KEY)?.days }))) state.days[day] = [...new Set([...rooms, ...(state.days[day] ?? [])])];
    const choice = load(CHOICE_KEY);
    apart = choice !== null;
    if (!apart) return state;
    const { mix, prefs, presets } = normalizeState({ ...choice, version: 4 });
    return { ...state, mix, prefs, presets };
  }

  function save(key, value) {
    if (blind) return false;
    try {
      store.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }
  const choose = ({ mix, prefs, presets }) => save(CHOICE_KEY, { mix, prefs, presets });
  const since = () => shiftDateKey(today(), 1 - WEEK);
  /** 옛 자리는 쉰 날과 고른 것을 다 옮긴 뒤에만 지운다. 그대로 두면 지운 소리와 쉰 시각이 거기 남는다. 옮기는 사이 열어 둔 옛 화면이 또 적었으면 두고, 다음에 읽을 때 합친다 */
  const write = (state) => {
    const days = Object.fromEntries(Object.entries(state.days).filter(([day]) => day >= since()));
    if (!save(DAYS_KEY, { version: state.version, days })) return false;
    if (old !== null && (apart || choose(state))) try { if (store.getItem(STORAGE_KEY) === old) store.removeItem(STORAGE_KEY); } catch (_) { /* 다음에 다시 옮긴다 */ }
    return true;
  };

  const ahead = (kept) => (Array.isArray(kept?.light) ? kept.light : []).filter((day) => DATE_RE.test(day) && day >= today());
  /** 「내일은 가볍게」를 고른 날들. 오늘과 내일 것만 본다 */
  function wishes() {
    blind = false;
    const to = shiftDateKey(today(), 1);
    return ahead(load(WISH_KEY)).filter((day) => day <= to);
  }
  function wish(light) {
    if (blind) return false;
    if (light.length) return save(WISH_KEY, { light });
    try { store.removeItem(WISH_KEY); return true; } catch (_) { return false; }
  }

  return {
    key: DAYS_KEY,
    read,
    today,

    /** 앱을 열 때와 돌아왔을 때. 지난 날과, 옛 판이 적어 둔 시각과 길이와 별점을 걷어 낸다 */
    tidy() {
      const state = read();
      if (old !== null || Object.keys(state.days).some((day) => day < since())) write(state);
      const kept = load(WISH_KEY);
      if (kept && ahead(kept).length !== kept.light?.length) wish(ahead(kept));
    },

    /** 엿새 전부터 오늘까지. rooms는 그날 쉰 방이고, 쉬지 않은 날은 rested가 false다 */
    getWeek() {
      const { days } = read();
      const key = today();
      return Array.from({ length: WEEK }, (_, i) => {
        const ago = WEEK - 1 - i;
        const day = shiftDateKey(key, -ago);
        return { day, ago, rested: Boolean(days[day]), rooms: days[day] ?? [] };
      });
    },

    /** 쉰 날과 방 이름을 남긴다. lateSec은 숨이 끝나고 지금까지 지난 초. 30초를 못 채웠거나 저장하지 못했으면 false */
    recordSession({ room = null, completedSec, lateSec = 0 } = {}) {
      if (!(completedSec >= MIN_RECORD_SEC) || getRoom(room)?.own) return false;
      const state = read();
      const rooms = (state.days[dayOf(new Date(now().getTime() - lateSec * 1000))] ??= []);
      if (leads(room) && !rooms.includes(room)) rooms.push(room);
      return write(state);
    },

    /** 오늘이 방 하나만 놓기로 한 날인지 */
    isLight: () => wishes().includes(today()),
    isLightTomorrow: () => wishes().includes(shiftDateKey(today(), 1)),
    /** 내일 하루 방 하나만 놓을지. 다시 열었을 때 기억하지 못할 것이면 false */
    setLightTomorrow(on) {
      const next = shiftDateKey(today(), 1);
      const light = wishes().filter((day) => day !== next);
      return lasts && wish(on ? [...light, next] : light);
    },

    getPresets() {
      return read().presets.map((p) => ({ ...p, layers: { ...p.layers } }));
    },

    /** 저장하지 못했으면 null */
    savePreset({ name, protocolId = 'reset', layers, binauralEnabled = false } = {}) {
      const cleanName = typeof name === 'string' ? name.trim().slice(0, 24) : '';
      if (!cleanName || !lasts) return null;
      const state = read();
      const item = {
        id: freshId('p'),
        name: cleanName,
        protocolId: typeof protocolId === 'string' ? protocolId : 'reset',
        layers: sanitizeLayers(layers),
        binauralEnabled: Boolean(binauralEnabled),
        createdAt: now().toISOString(),
      };
      // 같은 이름이면 교체, 최대 5개 유지
      const filtered = state.presets.filter((p) => p.name !== cleanName);
      state.presets = [item, ...filtered].slice(0, PRESET_LIMIT);
      return choose(state) ? { ...item, layers: { ...item.layers } } : null;
    },

    deletePreset(id) {
      if (typeof id !== 'string') return false;
      const state = read();
      const before = state.presets.length;
      state.presets = state.presets.filter((p) => p.id !== id);
      return state.presets.length !== before && choose(state);
    },

    /** 곁에 까는 소리. 장면이나 방이 바뀌어도 하나다 */
    getMix() {
      return read().mix;
    },

    /** 저장하지 못했으면 null */
    saveMix(mix) {
      const state = read();
      state.mix = sanitizeMix(mix, state.mix || undefined);
      return choose(state) ? state.mix : null;
    },

    getPrefs() {
      return read().prefs;
    },

    /** 손님이 고른 것을 기억한다. scene은 방마다 고른 장면, length는 장면마다 고른 길이(초)다 */
    savePrefs(partial = {}) {
      const state = read();
      const { prefs } = state;
      state.prefs = normalizePrefs({ ...prefs, ...partial, scene: { ...prefs.scene, ...partial.scene }, length: { ...prefs.length, ...partial.length } });
      choose(state);
      return state.prefs;
    },

    reset() {
      for (const key of [DAYS_KEY, STORAGE_KEY, CHOICE_KEY, WISH_KEY]) {
        try {
          if (typeof store.removeItem === 'function') store.removeItem(key); else store.setItem(key, '');
        } catch (_) { /* 무시 */ }
      }
    },
  };
}
