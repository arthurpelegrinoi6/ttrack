// Modo demonstração (abra com ?demo=1): dados de exemplo para ver o app cheio.
// Cipionato 100 mg/semana em 2 aplicações de 50 mg (dom e qua), frasco de 200 mg/mL, 6 semanas de doses e check-ins, 2 exames.
import { DAY, dayStart, addDays, atTime, ymd, parseYmd, esterParams, bateman } from './pk.js';
import { defaults, uid } from './store.js';

// exemplo em TPC: última aplicação há 30 dias, remédio há 16 dias (semana 3 de 6)
function toTpc(S) {
  const now = Date.now(), off = 30;
  const lastDay = Math.max(...S.doses.map((d) => dayStart(d.t)));
  const shift = Math.round((addDays(dayStart(now), -off) - lastDay) / DAY);
  S.doses.forEach((d) => { d.t = addDays(d.t, shift); if (d.planned) d.planned = addDays(d.planned, shift); });
  S.exams.forEach((e) => { e.date = ymd(addDays(parseYmd(e.date), shift)); });
  const taken = {};
  for (let k = 16; k >= 1; k--) if (k !== 9) taken[ymd(addDays(dayStart(now), -k))] = true;
  S.tpc = { meds: ['clomiphene'], other: '', start: ymd(addDays(dayStart(now), -16)), weeks: 6, last: ymd(addDays(dayStart(now), -off)), time: '09:00', taken };
  return S;
}

export function fillDemo(base, tpc) {
  const S = defaults();
  S.lang = base.lang;
  S.unit = base.unit || 'ng';
  S.onboarded = true;
  S.name = 'Rafael';
  S.protocol = { ester: 'cypionate', halfLife: 8, conc: 200, doseMg: 50, route: 'sc', freq: { type: 'days', days: [0, 3] }, time: '07:30', eveBefore: true, fresh: false };
  S.baseline = { total: 290, min: 600, max: 900 };
  const now = Date.now();
  const sites = ['abd_r', 'abd_l', 'thigh_r', 'thigh_l'];
  // 6 semanas de doses (dom e qua) até a última dose já passada
  const slots = [];
  for (let d = addDays(dayStart(now), -43); d <= dayStart(now); d = addDays(d, 1)) {
    const dow = new Date(d).getDay();
    if ((dow === 0 || dow === 3) && atTime(d, '07:30') <= now - 30 * 60000) slots.push(d);
  }
  slots.forEach((d, i) => {
    const jitter = (i % 5 === 3 ? 100 : (i % 4) * 4 - 2) * 60000; // uma dose atrasada
    const t = atTime(d, '07:30') + jitter;
    if (i === 4) S.doses.push({ id: uid(), t: atTime(d, '07:30'), mg: 0, ml: 0, site: null, status: 'skipped', planned: atTime(d, '07:30') });
    else S.doses.push({ id: uid(), t, mg: 50, ml: 0.25, site: sites[i % 4], status: 'done', planned: atTime(d, '07:30') });
  });
  // check-ins: energia e libido seguem a curva (mais altas perto do pico)
  const params = esterParams(S.protocol);
  const lv = (t) => S.doses.filter((x) => x.status === 'done').reduce((s, x) => s + (t > x.t ? bateman((t - x.t) / DAY, 50, params) : 0), 0);
  for (let k = 40; k >= 0; k--) {
    if (k % 7 === 3 || k % 11 === 5) continue; // alguns dias sem registro
    const day = addDays(dayStart(now), -k);
    const noon = day + 12 * 3600000;
    let mn = Infinity, mx = -Infinity;
    for (let t = noon - 4 * DAY; t <= noon + 4 * DAY; t += 6 * 3600000) { const v = lv(t); mn = Math.min(mn, v); mx = Math.max(mx, v); }
    const pos = mx - mn > 1e-9 ? (lv(noon) - mn) / (mx - mn) : 0.5;
    const r = (n) => Math.max(1, Math.min(5, Math.round(n)));
    const wob = (k * 7) % 3 - 1;
    S.checkins[ymd(day)] = { energy: r(2.4 + pos * 2.2 + wob * 0.4), libido: r(2.2 + pos * 2 + wob * 0.3), mood: r(3 + pos * 1 + wob * 0.5), sleep: r(3.2 + (k % 4 === 0 ? -1 : 0.4) + wob * 0.3) };
  }
  // 2 exames: um há ~5 semanas e um na última coleta de vale (antes da dose), há ~1 semana
  const ex1 = ymd(addDays(dayStart(now), -36));
  const lastSlots = slots.slice(-3);
  const ex2 = ymd(lastSlots.length ? addDays(lastSlots[0], 0) : addDays(dayStart(now), -8));
  S.exams.push({ id: uid(), date: ex1, total: { v: 470, min: 264, max: 916 }, free: { v: 9.8, unit: 'ng/dL', min: 5, max: 21 }, e2: { v: 24, unit: 'pg/mL', min: 10, max: 40 }, hct: { v: 46, unit: '%', min: 40, max: 50 }, psa: { v: 0.8, unit: 'ng/mL', min: null, max: 4 } });
  S.exams.push({ id: uid(), date: ex2, total: { v: 680, min: 264, max: 916 }, free: { v: 14.6, unit: 'ng/dL', min: 5, max: 21 }, e2: { v: 31, unit: 'pg/mL', min: 10, max: 40 }, hct: { v: 48, unit: '%', min: 40, max: 50 }, psa: { v: 0.8, unit: 'ng/mL', min: null, max: 4 } });
  return tpc ? toTpc(S) : S;
}
