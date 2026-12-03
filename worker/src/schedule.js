// Regra de agenda: quem recebe aviso agora. Código puro, sem nada de saúde: só fuso, horário, regra de dias e idioma.
export const WINDOW_MIN = 5; // o cron roda a cada 5 min

export function localParts(ms, tz) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' });
  const o = {};
  f.formatToParts(new Date(ms)).forEach((p) => { o[p.type] = p.value; });
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday);
  return { y: +o.year, m: +o.month, d: +o.day, minutes: +o.hour * 60 + +o.minute, wd, key: `${o.year}-${o.month}-${o.day}` };
}
const utcDay = (y, m, d) => Date.UTC(y, m - 1, d) / 86400000;
const addDay = (p, n) => { const dt = new Date(Date.UTC(p.y, p.m - 1, p.d + n)); return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate(), wd: dt.getUTCDay() }; };

// a regra vale neste dia local?
export function ruleHits(rule, day) {
  if (!rule) return false;
  if (rule.type === 'days') return Array.isArray(rule.days) && rule.days.includes(day.wd);
  if (rule.type === 'every') {
    const [fy, fm, fd] = String(rule.from).split('-').map(Number);
    const diff = utcDay(day.y, day.m, day.d) - utcDay(fy, fm, fd);
    return rule.n >= 1 && diff >= 0 && diff % rule.n === 0;
  }
  return false;
}

// devolve null ou { kind: 'dose' | 'eve', key } (key evita enviar duas vezes o mesmo aviso)
export function dueNow(sched, nowMs) {
  const p = localParts(nowMs, sched.tz);
  const [h, m] = sched.time.split(':').map(Number);
  const at = h * 60 + m;
  if (sched.until && p.key > sched.until) return null; // TPC terminou
  const kind = sched.kind === 'med' ? 'med' : 'dose';
  if (p.minutes >= at && p.minutes < at + WINDOW_MIN && ruleHits(sched.rule, p)) return { kind, key: p.key + ':' + kind };
  if (sched.eve && p.minutes >= 1200 && p.minutes < 1200 + WINDOW_MIN) {
    const tom = addDay(p, 1);
    if (ruleHits(sched.rule, tom)) return { kind: 'eve', key: p.key + ':eve' };
  }
  return null;
}

export function validSchedule(s) {
  if (!s || typeof s.tz !== 'string' || !/^\d{2}:\d{2}$/.test(s.time || '') || !s.rule) return false;
  try { new Intl.DateTimeFormat('en', { timeZone: s.tz }); } catch (e) { return false; }
  const [h, m] = s.time.split(':').map(Number);
  if (h > 23 || m > 59) return false;
  if (s.kind != null && s.kind !== 'dose' && s.kind !== 'med') return false;
  if (s.until != null && !/^\d{4}-\d{2}-\d{2}$/.test(s.until)) return false;
  const r = s.rule;
  if (r.type === 'days') return Array.isArray(r.days) && r.days.length > 0 && r.days.length <= 7 && r.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  if (r.type === 'every') return Number.isInteger(r.n) && r.n >= 1 && r.n <= 60 && /^\d{4}-\d{2}-\d{2}$/.test(r.from || '');
  return false;
}

export const TEXTS = {
  pt: { dose: 'Hora da sua aplicação', eve: 'Amanhã é dia da sua aplicação', med: 'Hora do seu remédio' },
  en: { dose: 'Time for your dose', eve: 'Your dose is tomorrow', med: 'Time for your medication' },
};
