// T-Track: modelo da curva estimada e regras de agenda. Sem dependências, roda no navegador e no Node (testes).
//
// MODELO (1 compartimento com absorção, equação de Bateman):
//   C(t) = dose * ka / (ka - ke) * (exp(-ke t) - exp(-ka t)),  t em dias desde a aplicação
//   ke = ln2 / meia-vida aparente do éster;  ka = ln2 / meia-vida de absorção do depósito de óleo.
//   A curva final é a soma de todas as doses registradas (superposição).
//
// NÚMEROS PADRÃO (aproximações da literatura e das bulas, só para a FORMA da curva):
//   éster          meia-vida aparente (dias)   absorção (dias)   pico previsto
//   propionato     0,8                         0,35              ~0,7 dia
//   enantato       4,5                         0,8               ~2,4 dias
//   cipionato      8                           1,0               ~3,4 dias
//   undecanoato    33,9                        2,0               ~8,7 dias
//   outro          informado pelo usuário      clamp(t/8, 0,3..2)
// A curva é RELATIVA. O número em ng/dL só aparece quando há exame: a escala é ajustada para o
// modelo bater com o exame mais recente. Não é medição e não substitui exame.
// Antes da primeira dose registrada, o modelo assume que a pessoa já aplicava no mesmo ritmo
// (estado estável), a não ser que ela marque "primeira aplicação" (protocol.fresh).

export const DAY = 86400000;
export const HOUR = 3600000;
export const NG_PER_NMOL = 28.84; // 1 nmol/L = 28,84 ng/dL

export const ESTERS = {
  cypionate: { t: 8, abs: 1.0 },
  enanthate: { t: 4.5, abs: 0.8 },
  propionate: { t: 0.8, abs: 0.35 },
  undecanoate: { t: 33.9, abs: 2.0 },
  // mistura de 4 ésteres (Durateston / Sustanon 250): por mL, 30 mg propionato, 60 fenilpropionato,
  // 60 isocaproato e 100 decanoato. Meias-vidas aproximadas, só para a forma da curva.
  blend: { t: 7.5, abs: 1.0, mix: [
    { f: 30 / 250, t: 0.8, abs: 0.35 }, { f: 60 / 250, t: 2.5, abs: 0.6 },
    { f: 60 / 250, t: 3.1, abs: 0.7 }, { f: 100 / 250, t: 7.5, abs: 1.0 }] },
};
// sem dose informada ainda, a curva usa uma quantidade relativa (a forma não depende dela)
export const REL_MG = 100;

export function esterParams(p) {
  if (p && ESTERS[p.ester]) return ESTERS[p.ester];
  const t = Math.max(0.3, Number(p && p.halfLife) || 7);
  return { t, abs: Math.min(2, Math.max(0.3, t / 8)) };
}

export function bateman(tDays, dose, params) {
  if (tDays <= 0) return 0;
  if (params.mix) return params.mix.reduce((acc, c) => acc + bateman(tDays, dose * c.f, c), 0);
  const { t, abs } = params;
  const ke = Math.LN2 / t;
  let ka = Math.LN2 / abs;
  if (Math.abs(ka - ke) < 1e-6) ka *= 1.001;
  return (dose * ka / (ka - ke)) * (Math.exp(-ke * tDays) - Math.exp(-ka * tDays));
}

// ---------- datas locais ----------
export const dayStart = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const addDays = (ms, n) => { const d = new Date(ms); d.setDate(d.getDate() + n); return d.getTime(); };
export const ymd = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export const parseYmd = (s, hh = 0, mm = 0) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, hh, mm, 0, 0).getTime(); };
export const hhmm = (s) => { const [h, m] = String(s || '07:30').split(':').map(Number); return [h || 0, m || 0]; };
export function atTime(dayMs, time) { const [h, m] = hhmm(time); const d = new Date(dayMs); d.setHours(h, m, 0, 0); return d.getTime(); }
export const daysBetween = (a, b) => Math.round((dayStart(b) - dayStart(a)) / DAY);

// ---------- agenda ----------
// freq: { type:'every', n } ou { type:'days', days:[0..6] } (0 = domingo)
export function nextSlotDay(dayMs, freq, dir = 1) {
  if (freq.type === 'days' && freq.days && freq.days.length) {
    for (let i = 1; i <= 7; i++) {
      const c = addDays(dayMs, dir * i);
      if (freq.days.includes(new Date(c).getDay())) return c;
    }
  }
  return addDays(dayMs, dir * Math.max(1, Number(freq.n) || 7));
}

export function isSlotDay(dayMs, freq) {
  return freq.type === 'days' ? freq.days.includes(new Date(dayMs).getDay()) : false;
}

// maior intervalo (dias) entre duas doses previstas seguidas
export function maxGapDays(freq) {
  if (freq.type === 'days' && freq.days && freq.days.length) {
    const d = [...freq.days].sort((a, b) => a - b);
    if (d.length === 1) return 7;
    let g = 0;
    for (let i = 0; i < d.length; i++) g = Math.max(g, ((d[(i + 1) % d.length] - d[i]) + 7) % 7 || 7);
    return g;
  }
  return Math.max(1, Number(freq.n) || 7);
}

// primeira dose prevista a partir do último registro (feito ou pulado). Sem registro: primeiro dia previsto de hoje em diante.
export function nextSlot(protocol, doses, now = Date.now()) {
  const logged = doses.filter((d) => d.status === 'done' || d.status === 'skipped').sort((a, b) => a.t - b.t);
  const last = logged[logged.length - 1];
  let day;
  // dias fixos: o ciclo segue a data prevista (dose adiantada ou atrasada não desloca o próximo dia); a cada N dias: segue a aplicação real
  if (last) day = nextSlotDay(dayStart(protocol.freq.type === 'days' && last.planned ? last.planned : last.t), protocol.freq);
  else {
    day = dayStart(now);
    if (protocol.freq.type === 'days') { let i = 0; while (!isSlotDay(day, protocol.freq) && i++ < 8) day = addDays(day, 1); }
  }
  return { day, t: atTime(day, protocol.time) };
}

// próximas doses previstas (a primeira pode estar atrasada)
export function plannedSlots(protocol, doses, now = Date.now(), horizonDays = 16) {
  const out = [];
  let s = nextSlot(protocol, doses, now);
  let day = s.day;
  const end = now + horizonDays * DAY;
  let guard = 0;
  while (atTime(day, protocol.time) <= end && guard++ < 400) {
    out.push(atTime(day, protocol.time));
    day = nextSlotDay(day, protocol.freq);
  }
  return out;
}

// ---------- modelo ----------
function backfill(protocol, firstDoneT, params) {
  const out = [];
  if (protocol.fresh || !firstDoneT) return out;
  let day = nextSlotDay(dayStart(firstDoneT), protocol.freq, -1);
  const limit = firstDoneT - 6 * params.t * DAY;
  let guard = 0;
  while (atTime(day, protocol.time) > limit && guard++ < 60) {
    out.push({ t: atTime(day, protocol.time), mg: protocol.doseMg || REL_MG });
    day = nextSlotDay(day, protocol.freq, -1);
  }
  return out;
}

export function buildModel(state, now = Date.now(), opts = {}) {
  const p = state.protocol;
  if (!p) return null;
  const params = esterParams(p);
  const done = state.doses.filter((d) => d.status === 'done').sort((a, b) => a.t - b.t);
  const list = [];
  if (done.length) {
    list.push(...backfill(p, done[0].t, params));
    done.forEach((d) => list.push({ t: d.t, mg: d.mg || p.doseMg || REL_MG }));
  }
  const planned = plannedSlots(p, state.doses, now).map((t) => ({ t: Math.max(t, now), mg: p.doseMg || REL_MG, planned: true }));
  // sem nenhum registro não há curva
  const hasData = done.length > 0;
  if (hasData && !opts.noPlanned) list.push(...planned);
  const raw = (t) => {
    let s = 0;
    for (const d of list) {
      const x = (t - d.t) / DAY;
      if (x > 0 && x < params.t * 14) s += bateman(x, d.mg, params);
    }
    return s;
  };
  // calibração pelo exame mais recente com testosterona total (ng/dL)
  const exams = (state.exams || []).filter((e) => e.total && e.total.v > 0).sort((a, b) => a.date.localeCompare(b.date));
  let scale = null;
  let calibExam = null;
  if (exams.length && hasData) {
    const e = exams[exams.length - 1];
    const m = raw(parseYmd(e.date, 8, 0));
    if (m > 1e-6) { scale = e.total.v / m; calibExam = e; }
  }
  const lv = (t) => raw(t) * (scale || 1);
  return { hasData, scale, calibrated: scale != null, calibExam, raw, level: lv, params, list };
}

// série −7..+7 dias ao redor de agora (a cada 3 h)
export function series(model, now = Date.now(), back = 7, fwd = 7, stepH = 3) {
  const pts = [];
  for (let t = now - back * DAY; t <= now + fwd * DAY + 1; t += stepH * HOUR) pts.push({ t, v: model.raw(t) });
  return pts;
}

// onde a pessoa está na curva agora
export function status(model, now = Date.now()) {
  const pts = series(model, now, 7, 7, 1);
  let mn = Infinity, mx = -Infinity;
  pts.forEach((p) => { mn = Math.min(mn, p.v); mx = Math.max(mx, p.v); });
  const L = model.raw(now);
  const slope = model.raw(now + 3 * HOUR) - model.raw(now - 3 * HOUR);
  const range = Math.max(mx - mn, 1e-9);
  const pos = (L - mn) / range;
  let code;
  if (pos >= 0.93) code = 'peak';
  else if (slope > 0) code = 'rising';
  else code = pos <= 0.3 ? 'valley' : 'falling';
  // próximo ponto de virada
  let turn = null;
  const idx = pts.findIndex((p) => p.t >= now);
  for (let i = Math.max(idx, 1); i < pts.length - 1; i++) {
    const a = pts[i].v - pts[i - 1].v, b = pts[i + 1].v - pts[i].v;
    if (code === 'rising' || code === 'peak') { if (a > 0 && b <= 0) { turn = { kind: 'peak', t: pts[i].t }; break; } }
    else if (a < 0 && b >= 0) { turn = { kind: 'valley', t: pts[i].t }; break; }
  }
  return { code, pos, pct: mx > 0 ? Math.round((L / mx) * 100) : 0, turn, min: mn, max: mx, level: L };
}

// posição relativa (0 = vale, 1 = pico) no meio-dia de um dia
export function posAtDay(model, dayMs) {
  const noon = dayMs + 12 * HOUR;
  let mn = Infinity, mx = -Infinity;
  for (let t = noon - 7 * DAY; t <= noon + 7 * DAY; t += 3 * HOUR) { const v = model.raw(t); mn = Math.min(mn, v); mx = Math.max(mx, v); }
  const v = model.raw(noon);
  return mx - mn < 1e-9 ? null : (v - mn) / (mx - mn);
}

// cruza check-ins com a curva: média das notas em dias de vale (pos <= .33) e de pico (pos >= .66)
export function crossCheckins(model, checkins) {
  const keys = Object.keys(checkins);
  const groups = { valley: [], peak: [] };
  keys.forEach((k) => {
    const pos = posAtDay(model, parseYmd(k));
    if (pos == null) return;
    if (pos <= 0.33) groups.valley.push(checkins[k]);
    else if (pos >= 0.66) groups.peak.push(checkins[k]);
  });
  const avg = (arr, m) => (arr.length ? arr.reduce((s, c) => s + (c[m] || 0), 0) / arr.length : null);
  const metrics = ['energy', 'libido', 'mood', 'sleep'];
  return {
    nValley: groups.valley.length,
    nPeak: groups.peak.length,
    rows: metrics.map((m) => ({ m, valley: avg(groups.valley, m), peak: avg(groups.peak, m) })),
  };
}

// ---------- unidades ----------
export const toNg = (v, unit) => (unit === 'nmol' ? v * NG_PER_NMOL : v);
export const fromNg = (v, unit) => (unit === 'nmol' ? v / NG_PER_NMOL : v);

// mL = mg / (mg/mL): só conversão de unidade
export const mlFor = (mg, conc) => (conc > 0 ? mg / conc : 0);
