// Dados só neste aparelho (localStorage). Nada sai daqui sem o usuário pedir (cópia de segurança).
export const VERSION = 1;
export const isDemo = new URLSearchParams(location.search).get('demo') === '1';
export const isDemoTpc = new URLSearchParams(location.search).get('tpc') === '1'; // exemplo já em TPC: ?demo=1&tpc=1
const KEY = isDemo ? 'ttrack.demo.v1' : 'ttrack.v1';

export const defaults = () => ({
  v: VERSION,
  lang: null,          // null = idioma do aparelho
  unit: 'ng',          // 'ng' | 'nmol'
  name: '',
  onboarded: false,
  protocol: null,      // { ester, halfLife, conc, doseMg, route, freq, time, eveBefore, fresh }
  baseline: { total: null, min: null, max: null }, // sempre em ng/dL
  doses: [],           // { id, t, mg, ml, site, status: 'done'|'skipped', planned }
  checkins: {},        // 'YYYY-MM-DD' -> { energy, libido, mood, sleep }
  exams: [],           // { id, date, total:{v,min,max}, free:{v,unit,min,max}, e2:{...}, hct:{...}, psa:{...} }
  examEveryWeeks: 12,
  push: { id: null, enabled: false },
  tpc: null,           // { meds, other, start, weeks, last, time, taken: { 'YYYY-MM-DD': true } }
  tpcPast: [],         // TPCs encerradas
});

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    return normalize(JSON.parse(raw));
  } catch (e) {
    return defaults();
  }
}

export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* armazenamento cheio ou bloqueado */ }
}

export function wipe() {
  try { localStorage.removeItem(KEY); } catch (e) { /* ignora */ }
}

export function normalize(s) {
  const d = defaults();
  const out = Object.assign(d, s || {});
  out.baseline = Object.assign(defaults().baseline, out.baseline || {});
  out.push = Object.assign(defaults().push, out.push || {});
  if (!Array.isArray(out.doses)) out.doses = [];
  if (!Array.isArray(out.exams)) out.exams = [];
  if (!Array.isArray(out.tpcPast)) out.tpcPast = [];
  if (out.tpc && !(out.tpc.start && out.tpc.last && out.tpc.weeks > 0 && Array.isArray(out.tpc.meds))) out.tpc = null;
  if (out.tpc) out.tpc.taken = out.tpc.taken || {};
  if (!out.checkins || typeof out.checkins !== 'object') out.checkins = {};
  return out;
}

// cópia de segurança
export function exportJson(state) {
  return JSON.stringify({ app: 'ttrack', exportedAt: new Date().toISOString(), data: state }, null, 2);
}

export function parseBackup(text) {
  const j = JSON.parse(text);
  if (!j || j.app !== 'ttrack' || !j.data || typeof j.data !== 'object') throw new Error('formato');
  const s = normalize(j.data);
  if (s.protocol && (!s.protocol.freq || !(s.protocol.doseMg > 0))) throw new Error('protocolo');
  return s;
}
