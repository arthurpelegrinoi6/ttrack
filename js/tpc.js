// T-Track: modo TPC. Estimativa em FAIXA e fase da recuperação. Sem dependências de tela (testável no Node).
//
// A faixa soma duas partes:
//  1) o que sobrou da testosterona aplicada (mesma curva do pk.js, sem doses futuras);
//  2) a produção própria voltando, entre um ritmo rápido e um lento, depois que a aplicada acaba.
//
// DE ONDE VÊM OS NÚMEROS (aproximações, não é medição):
//  - Ritmo: estudo com 641 homens que pararam anabolizantes (PubMed 37951896). Entre os que fizeram TPC, a
//    recuperação levou 13 semanas na mediana (metade central: 8 a 19), contando da parada. Descontando ~3 semanas
//    de saída do que foi aplicado: rápido = 5 semanas, lento = 16.
//  - Nível durante o uso, sem exame: 4 a 7 ng/dL por mg semanal. Sem dose: 500 a 1.000 ng/dL. São suposições do modelo.
//  - Destino: baseline da pessoa (0,8x a 1,8x, porque o remédio pode empurrar acima) ou 300 a 700 ng/dL sem baseline.
//  - Exame colhido depois da última aplicação estreita a faixa, que volta a abrir com o passar das semanas.
import { DAY, HOUR, REL_MG, buildModel, dayStart, addDays, parseYmd, daysBetween, maxGapDays } from './pk.js';

export const TPC_MEDS = ['clomiphene', 'tamoxifen', 'enclomiphene', 'other'];
export const FAST_WEEKS = 5, SLOW_WEEKS = 16;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (x) => { const c = clamp(x, 0, 1); return c * c * (3 - 2 * c); };

// semana atual (1..n), dias restantes e situação
export function tpcProgress(T, now = Date.now()) {
  const d = daysBetween(parseYmd(T.start), now); // 0 = primeiro dia
  return { day: d + 1, week: Math.max(1, Math.floor(d / 7) + 1), pending: d < 0, done: d >= T.weeks * 7, end: addDays(parseYmd(T.start), T.weeks * 7 - 1) };
}

export function tpcModel(S, now = Date.now()) {
  const T = S.tpc, p = S.protocol;
  if (!T || !p) return null;
  const last = parseYmd(T.last, 12, 0);
  const doses = S.doses.filter((d) => d.status === 'done' && dayStart(d.t) <= dayStart(last));
  if (!doses.some((d) => dayStart(d.t) === dayStart(last))) doses.push({ t: last, mg: p.doseMg || REL_MG, status: 'done' });
  const m = buildModel({ ...S, doses, exams: S.exams.filter((e) => e.date <= T.last) }, now, { noPlanned: true });

  // nível de referência enquanto a pessoa aplicava
  const gap = maxGapDays(p.freq);
  let sum = 0, n = 0, peak = 0;
  for (let t = last - gap * DAY; t <= last; t += 6 * HOUR) { sum += m.raw(t); n++; }
  for (let t = last; t <= last + 14 * DAY; t += 6 * HOUR) peak = Math.max(peak, m.raw(t));
  const ref = Math.max(sum / n, peak * 0.6, 1e-9);
  const perWeek = p.freq.type === 'days' ? p.freq.days.length : 7 / Math.max(1, p.freq.n);
  const L0 = m.calibrated ? [ref * m.scale * 0.85, ref * m.scale * 1.15]
    : p.doseMg ? [p.doseMg * perWeek * 4, p.doseMg * perWeek * 7] : [500, 1000];
  const ext = (t) => m.raw(t) / ref;

  // quando o que foi aplicado deixa de sustentar o nível (e de frear a produção própria)
  const thr = Math.min(0.2, 200 / ((L0[0] + L0[1]) / 2));
  let clear = last;
  for (let t = last; t <= last + 500 * DAY; t += 12 * HOUR) if (ext(t) >= thr) clear = t;

  const b = S.baseline && S.baseline.total;
  const target = b ? [b * 0.8, b * 1.8] : [300, 700];
  const back = (t, weeks) => smooth((t - clear) / (weeks * 7 * DAY));
  const prior = (t) => {
    const e = ext(t);
    const lo = e * L0[0] + 30 + Math.max(0, target[0] - 30) * back(t, SLOW_WEEKS);
    const hi = e * L0[1] + 120 + Math.max(0, target[1] - 120) * back(t, FAST_WEEKS);
    return [lo, Math.max(hi, lo)];
  };

  // exame depois da última aplicação
  const exam = S.exams.filter((e) => e.date > T.last && e.total && e.total.v > 0).sort((x, y) => x.date.localeCompare(y.date)).pop() || null;
  let pos = null, k = 1;
  const te = exam ? parseYmd(exam.date, 8, 0) : 0;
  if (exam) {
    const [lo, hi] = prior(te);
    pos = clamp((exam.total.v - lo) / Math.max(hi - lo, 1), 0, 1);
    k = exam.total.v / (lo + pos * (hi - lo));
  }
  const range = (t) => {
    const [lo, hi] = prior(t);
    if (!exam) return [lo, hi];
    const mid = k * (lo + pos * (hi - lo));
    const w = Math.min(0.5, 0.12 + 0.05 * (Math.abs(t - te) / (7 * DAY)));
    return [mid * (1 - w), mid * (1 + w)];
  };

  const phase = (t) => {
    if (t < clear) return ext(t) >= 0.5 ? 'exit' : 'drop';
    const w = (t - clear) / (7 * DAY);
    let ph = w < 3 ? 'low' : w < 8 ? 'rise' : 'settle';
    if (exam) { // o exame manda no texto: não dizer "no ponto mais baixo" a quem colheu um resultado bom, nem o contrário
      const [lo, hi] = range(t); const mid = (lo + hi) / 2;
      const ok = Math.max(300, target[0]);
      if (mid >= ok * 1.4) ph = 'settle';
      else if (mid >= ok && ph === 'low') ph = 'rise';
      else if (mid < ok && ph === 'settle') ph = 'rise';
    }
    return ph;
  };
  return { range, phase, clear, last, exam, ext, L0 };
}

// arredonda para não fingir precisão
export const roundRange = ([lo, hi], step = 50) => {
  const a = Math.max(step, Math.floor(lo / step) * step);
  return [a, Math.max(a + step, Math.ceil(hi / step) * step)];
};

// meio de cada semana da TPC
export function tpcWeeks(T, tm) {
  return Array.from({ length: T.weeks }, (_, i) => {
    const t = addDays(parseYmd(T.start, 12, 0), i * 7 + 3);
    return { n: i + 1, t, phase: tm.phase(t), range: tm.range(t) };
  });
}
