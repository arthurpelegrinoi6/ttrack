// T-Track V1: app inteiro em JS puro. Dados só no aparelho.
import {
  DAY, HOUR, esterParams, buildModel, series, status, crossCheckins, nextSlot, plannedSlots, maxGapDays,
  dayStart, addDays, ymd, parseYmd, atTime, daysBetween, toNg, fromNg, mlFor, nextSlotDay,
} from './pk.js';
import { TPC_MEDS, tpcModel, tpcProgress, tpcWeeks, roundRange } from './tpc.js';
import { load, save, wipe, defaults, uid, exportJson, parseBackup, isDemo, isDemoTpc } from './store.js';
import { setLang, t, LANG, resolveLang, fmtNum, parseNum, fmtLevel, dateShort, dateLong, weekdayName, weekdayInitial, monthName, monthShort, dayWord, fmtTime, siteLong, siteShort, SITES } from './i18n.js';

const C = window.TTRACK_CONFIG || {};
let S = load();
setLang(resolveLang(S.lang));

const METRICS = ['energy', 'libido', 'mood', 'sleep'];
const ESTERS = ['cypionate', 'enanthate', 'blend', 'undecanoate', 'propionate', 'other'];
// primeira abertura: o nome da caixa já define o tipo e a concentração (mg/mL)
const BRANDS = {
  deposteron: () => ({ ester: 'cypionate', conc: LANG === 'en' ? 200 : 100 }),
  durateston: () => ({ ester: 'blend', conc: 250 }),
  nebido: () => ({ ester: 'undecanoate', conc: 250, freq: 'n84' }),
  enanthate: () => ({ ester: 'enanthate', conc: LANG === 'en' ? 200 : 250 }),
  unsure: () => ({ ester: 'cypionate', conc: LANG === 'en' ? 200 : 100 }),
};
const FREQS = { weekly: null, twice: null, n10: 10, n14: 14, n84: 84, other: null };
const ui = { tab: 'hoje', screen: null, onb: 0, draft: null, sheet: null, month: null, dose: null, reportWeeks: 12, histAll: false };

// ---------- util ----------
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const persist = () => save(S);
const now = () => Date.now();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const ICON = {
  pulse: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h4l3-7 4 14 3-7h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  syringe: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 2l4 4M20 4l-9.5 9.5M14 6l4 4M15 7l-9 9-3 1 1-3 9-9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  drop: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  user: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  chev: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  back: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  close: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2600);
}

// ---------- dados derivados ----------
const sortedDoses = () => [...S.doses].sort((a, b) => a.t - b.t);
const lastDone = () => sortedDoses().filter((d) => d.status === 'done').pop() || null;
const todayKey = () => ymd(now());
const levelNg = (m, tms) => m.level(tms); // ng/dL quando calibrado

function siteLastUse() {
  const m = {};
  S.doses.filter((d) => d.status === 'done' && d.site).forEach((d) => { if (!m[d.site] || d.t > m[d.site]) m[d.site] = d.t; });
  return m;
}
function suggestedSite(list) {
  const last = siteLastUse();
  let best = null;
  list.forEach((s) => { const v = last[s] || 0; if (best == null || v < best.v) best = { s, v }; });
  return best ? best.s : list[0];
}
const sitesForRoute = (route) => (route === 'im' ? ['glute_l', 'glute_r', 'thigh_l', 'thigh_r', 'delt_l', 'delt_r'] : ['abd_l', 'abd_r', 'thigh_l', 'thigh_r']);

function monthStats(monthStartMs) {
  const d = new Date(monthStartMs);
  const start = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
  const inM = S.doses.filter((x) => x.t >= start && x.t < end);
  const done = inM.filter((x) => x.status === 'done').length;
  const skipped = inM.filter((x) => x.status === 'skipped').length;
  let planned = [];
  if (S.protocol && !S.tpc && end > now() - DAY) {
    const horizon = Math.ceil((end - now()) / DAY) + 2;
    planned = plannedSlots(S.protocol, S.doses, now(), horizon).filter((tt) => tt >= start && tt < end);
  }
  return { start, end, done, skipped, planned, total: done + skipped + planned.length };
}

function streakInfo() {
  if (!S.protocol) return 0;
  const gap = (maxGapDays(S.protocol.freq) + 1) * DAY;
  const logged = sortedDoses().filter((d) => d.status === 'done' || d.status === 'skipped').reverse();
  if (!logged.length) return 0;
  if (now() - logged[0].t > gap + DAY) return 0;
  let n = 0;
  for (let i = 0; i < logged.length; i++) {
    if (logged[i].status !== 'done') break;
    n++;
    if (i + 1 < logged.length && logged[i].t - logged[i + 1].t > gap) break;
  }
  return n;
}
function lateMs(d) {
  const slot = d.planned || (S.protocol ? atTime(dayStart(d.t), S.protocol.time) : d.t);
  return d.t - slot;
}
function onTimePct() {
  const from = now() - 90 * DAY;
  const done = S.doses.filter((d) => d.status === 'done' && d.t > from);
  if (!done.length) return null;
  const ok = done.filter((d) => lateMs(d) <= 90 * 60000).length;
  return Math.round((ok / done.length) * 100);
}
function fmtLate(ms) {
  const m = Math.round(ms / 60000);
  const h = Math.floor(m / 60), r = m % 60;
  return h ? t('lateHm', { h, m: String(r).padStart(2, '0') }) : t('lateM', { m });
}

function nextExamInfo() {
  const exams = [...S.exams].sort((a, b) => a.date.localeCompare(b.date));
  const last = exams[exams.length - 1];
  if (!last) return null;
  const target = addDays(parseYmd(last.date), S.examEveryWeeks * 7);
  const from = Math.max(target, dayStart(now()));
  let day = from;
  if (S.protocol && !S.tpc) {
    const slots = plannedSlots(S.protocol, S.doses, now(), Math.ceil((from - now()) / DAY) + 21);
    const hit = slots.find((tt) => dayStart(tt) >= from);
    if (hit) day = dayStart(hit);
  }
  return { day, target, overdue: target <= dayStart(now()), days: daysBetween(now(), day) };
}

// ---------- modelo ----------
let _model = null, _modelKey = '';
function model() {
  const key = S.doses.length + ':' + S.exams.length + ':' + JSON.stringify(S.protocol) + ':' + !!S.tpc + ':' + Math.floor(now() / 600000) + ':' + S.doses.map((d) => d.t + d.status).join(',').length;
  if (key !== _modelKey) { _model = S.protocol ? buildModel(S, now(), { noPlanned: !!S.tpc }) : null; _modelKey = key; }
  return _model;
}
const invalidate = () => { _modelKey = ''; };

// ---------- curva (SVG) ----------
function curveSvg(m, opts = {}) {
  const back = opts.back || 7, fwd = opts.fwd || 7, W = opts.w || 342, H = opts.h || 150;
  const n = now();
  const pts = series(m, n, back, fwd, back + fwd > 30 ? 6 : 3);
  let mn = Infinity, mx = -Infinity;
  pts.forEach((p) => { mn = Math.min(mn, p.v); mx = Math.max(mx, p.v); });
  const rng = Math.max(mx - mn, 1e-9);
  const x0 = n - back * DAY, span = (back + fwd) * DAY;
  const X = (tt) => ((tt - x0) / span) * W;
  const Y = (v) => (H - 32) - ((v - mn) / rng) * (H - 56);
  const past = pts.filter((p) => p.t <= n), fut = pts.filter((p) => p.t >= n);
  const pathOf = (a) => a.map((p, i) => (i ? 'L' : 'M') + X(p.t).toFixed(1) + ',' + Y(p.v).toFixed(1)).join(' ');
  const nowV = m.raw(n), cx = X(n), cy = Y(nowV);
  const base = H - 10;
  let ticks = '';
  S.doses.forEach((d) => {
    if (d.t < x0 || d.t > n + fwd * DAY) return;
    const x = X(d.t) - 2.5;
    ticks += d.status === 'done' ? `<rect x="${x.toFixed(1)}" y="${base - 4}" width="5" height="8" fill="var(--blue)"/>` : d.status === 'skipped' ? `<rect x="${x.toFixed(1)}" y="${base - 4}" width="5" height="8" fill="none" stroke="#b64a3a" stroke-opacity=".8"/>` : '';
  });
  (S.tpc ? [] : plannedSlots(S.protocol, S.doses, n, fwd)).forEach((tt) => {
    const x = X(Math.max(tt, n)) - 2.5;
    ticks += `<rect x="${x.toFixed(1)}" y="${base - 4}" width="5" height="8" fill="none" stroke="#1f1c1c" stroke-opacity=".5"/>`;
  });
  return `<svg class="curve" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('curveAria'))}">
    <line x1="0" y1="${base}" x2="${W}" y2="${base}" stroke="#d6d0c9" stroke-width="1"/>
    <path d="${pathOf(fut)}" fill="none" stroke="#1f1c1c" stroke-opacity=".3" stroke-width="1.5" stroke-dasharray="3 5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${pathOf(past)}" fill="none" stroke="var(--blue)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <line x1="${cx.toFixed(1)}" y1="${(cy + 8).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${base}" stroke="#1f1c1c" stroke-opacity=".25"/>
    <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="7" fill="var(--ice)" stroke="#1f1c1c" stroke-width="2.5"/>
    ${ticks}
  </svg>`;
}

// ---------- telas: Hoje ----------
function statusText(st) {
  const tail = st.turn ? ' · ' + t(st.turn.kind === 'peak' ? 'peakOn' : 'valleyOn', { when: dayWord(st.turn.t) }) : '';
  return t('st_' + st.code) + tail;
}

const checkinRows = (ck) => METRICS.map((k) => `<div class="ck-row"><span class="ck-label">${esc(t('m_' + k))}</span><div class="segs">${[1, 2, 3, 4, 5].map((i) => `<button class="seg ${ck[k] >= i ? 'on' : ''}" data-a="checkin" data-m="${k}" data-v="${i}" aria-label="${esc(t('m_' + k) + ' ' + t('noteOf', { n: i }))}" aria-pressed="${ck[k] === i}"></button>`).join('')}</div></div>`).join('');

// ---------- modo TPC ----------
const medNames = (T) => T.meds.map((k) => (k === 'other' ? T.other || t('medGeneric') : t('med_' + k + '_s'))).join(' + ');
const cap1 = (x) => x.charAt(0).toUpperCase() + x.slice(1);
const tpcWeeksText = (n) => (n === 1 ? t('tpcWeeks1') : t('tpcWeeksN', { n }));
const fmtRange = (r) => roundRange(r).map((v) => fmtLevel(v, S.unit, false)).join('–');
const tpcLabel = (T, pr) => (pr.pending ? t('tpcStarts', { d: dateShort(parseYmd(T.start)) }) : pr.done ? t('tpcAfter', { b: T.weeks }) : t('tpcWeekOf', { a: pr.week, b: T.weeks }));
const tpcTakenN = (T) => Object.keys(T.taken).filter((k) => k >= T.start).length;

function viewHojeTpc() {
  const T = S.tpc, n = now();
  const pr = tpcProgress(T, n), tm = tpcModel(S, n);
  const ph = tm.phase(n);
  const initial = (S.name || '').trim().charAt(0).toUpperCase();
  const ck = S.checkins[todayKey()] || {};
  const done4 = METRICS.every((k) => ck[k]);
  const hero = `<header class="hero">
    <img src="img/hero.jpg" alt="" class="hero-img"><div class="hero-shade"></div>
    <div class="hero-top">
      <div class="hero-brand"><span class="logo">T-TRACK</span><span class="hero-date">${esc(tpcLabel(T, pr))}</span></div>
      <button class="avatar-btn" data-a="tab" data-tab="voce" aria-label="${esc(t('yourProfile'))}">${initial ? esc(initial) : ICON.user}</button>
    </div>
    <div class="hero-main">
      <span class="eyebrow-w">${esc(t('tpcLevel'))}</span>
      <div class="hero-num"><span class="num-xl num-range">${esc(fmtRange(tm.range(n)))}</span><span class="num-unit">${esc(t('unit_' + S.unit))}</span></div>
      <span class="hero-status">${esc(t('phs_' + ph))}</span>
    </div>
  </header>`;

  const took = !!T.taken[todayKey()];
  const days = clamp(pr.day, 1, T.weeks * 7);
  const med = pr.pending || pr.done ? '' : `<section class="card med">
    <div class="med-t"><h2>${esc(t('tpcMedTitle'))}</h2><p>${esc(cap1(medNames(T)))} · ${esc(fmtTime(atTime(dayStart(n), T.time)))}</p></div>
    <button class="${took ? 'btn-o wide med-ok' : 'btn'}" data-a="tpcTake" aria-pressed="${took}">${took ? esc(t('tpcTaken')) + ' · ' + esc(t('tpcUndo')) : esc(t('tpcTake'))}</button>
    <div class="med-f"><span>${esc(t('tpcDays', { a: tpcTakenN(T), b: days }))}</span>${C.PUSH_API && !S.push.enabled ? `<button class="lnk" data-a="sheet" data-s="reminders">${esc(t('tpcRemind'))}</button>` : ''}</div>
  </section>`;
  const ended = pr.done ? `<section class="card med"><div class="med-t"><h2>${esc(t('tpcEndT', { n: T.weeks }))}</h2><p>${esc(t('tpcEndX'))}</p></div><button class="btn" data-a="newExam">${esc(t('tpcAddExam'))}</button></section>` : '';

  const serm = T.meds.some((k) => k !== 'other');
  const warns = [T.meds.includes('clomiphene') ? 'warn_eye_clo' : serm ? 'warn_eye' : '', serm ? 'warn_clot' : '', T.meds.includes('other') ? 'warn_other' : '', 'warn_mood'].filter(Boolean);
  const rows = tpcWeeks(T, tm).map((w) => {
    const cur = !pr.pending && !pr.done && w.n === pr.week;
    return `<li class="${cur ? 'cur' : w.n < pr.week || pr.done ? 'past' : ''}" ${cur ? 'aria-current="step"' : ''}><b>${esc(t('tpcW', { n: w.n }))}</b><span>${esc(t('phs_' + w.phase))}${cur ? ` <em>${esc(t('tpcNow'))}</em>` : ''}</span><i>${esc(fmtRange(w.range))}</i></li>`;
  }).join('');

  return `${hero}
  <div class="pad stack">
    ${ended}${med}
    <section class="stack-s"><h2>${esc(t('ph_' + ph))}</h2><p class="tpc-p">${esc(t('pht_' + ph, { n: Math.max(0, daysBetween(tm.last, n)) }))}</p></section>
    <section class="stack-s"><h2>${esc(t('tpcFeel'))}</h2><ul class="feel">${t('fe_' + ph).split('|').map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p class="micro">${esc(t('tpcFeelNote'))}</p></section>
    <section class="stack-s"><div class="h-row"><h2>${esc(t('howAreYou'))}</h2><span class="eyebrow">${esc(done4 ? t('savedToday') : t('tenSeconds'))}</span></div>${checkinRows(ck)}</section>
    <section class="stack-s"><h2>${esc(t('tpcWarn'))}</h2><ul class="warns">${warns.map((k) => { const [a, ...r] = t(k).split(': '); return `<li><b>${esc(a)}</b><span>${esc(cap1(r.join(': ')))}</span></li>`; }).join('')}</ul></section>
    <section class="stack-s"><div class="h-row"><h2>${esc(t('tpcPath'))}</h2><span class="eyebrow">${esc(t('unit_' + S.unit))}</span></div><ol class="card weeks">${rows}</ol>
      <p class="micro">${esc(tm.exam ? t('tpcWithExam', { date: dateShort(parseYmd(tm.exam.date)) }) : t('tpcNoExam'))}</p>
      ${pr.done ? '' : `<button class="btn-o wide" data-a="newExam">${esc(t('tpcAddExam'))}</button>`}
      <p class="micro">${esc(t('tpcBasis'))} ${esc(t('notAdvice'))}</p></section>
  </div>`;
}

const tpcDraft = () => {
  const T = S.tpc, ld = lastDone();
  return T ? { meds: [...T.meds], other: T.other || '', start: T.start, weeks: T.weeks, last: T.last, time: T.time }
    : { meds: [], other: '', start: todayKey(), weeks: 6, last: ld ? ymd(ld.t) : '', time: '09:00' };
};
function tpcSheetBody(d) {
  return `${S.tpc ? '' : `<p class="sub">${esc(t('tpcIntro'))}</p>`}<div class="stack-m">
    <div class="fld"><span>${esc(t('tpcMeds'))}</span><div class="chips">${TPC_MEDS.map((k) => `<button type="button" class="chip ${d.meds.includes(k) ? 'on' : ''}" data-a="tpcMed" data-v="${k}" aria-pressed="${d.meds.includes(k)}">${esc(t('med_' + k))}</button>`).join('')}</div><small class="micro">${esc(t('tpcMedsHint'))}</small></div>
    ${d.meds.includes('other') ? `<label class="fld"><span>${esc(t('medOtherName'))}</span><input data-f="t.other" value="${esc(d.other)}" maxlength="40" autocomplete="off"></label>` : ''}
    <div class="fld"><span>${esc(t('tpcWeeksL'))}</span><div class="stepper"><button type="button" data-a="tpcWk" data-v="-1" aria-label="${esc(t('tpcLess'))}" ${d.weeks <= 1 ? 'disabled' : ''}>−</button><b aria-live="polite">${esc(tpcWeeksText(d.weeks))}</b><button type="button" data-a="tpcWk" data-v="1" aria-label="${esc(t('tpcMore'))}" ${d.weeks >= 26 ? 'disabled' : ''}>+</button></div></div>
    <label class="fld"><span>${esc(t('tpcStart'))}</span><input type="date" data-f="t.start" value="${esc(d.start)}"></label>
    <label class="fld"><span>${esc(t('tpcLast'))}</span><input type="date" data-f="t.last" value="${esc(d.last)}" max="${todayKey()}"></label>
    <label class="fld"><span>${esc(t('tpcTime'))}</span><input type="time" data-f="t.time" value="${esc(d.time)}"></label>
  </div>`;
}
function saveTpc() {
  const d = ui.sheet.tpc;
  if (!d.meds.length) { toast(t('tpcNeedMed')); return; }
  if (d.meds.includes('other') && !d.other.trim()) { toast(t('tpcNeedName')); return; }
  if (!d.start || !d.last || d.last > todayKey()) { toast(t('tpcNeedDates')); return; }
  if (d.last >= d.start) { toast(t('tpcLastAfter')); return; }
  const was = S.tpc;
  S.tpc = { meds: TPC_MEDS.filter((k) => d.meds.includes(k)), other: d.meds.includes('other') ? d.other.trim() : '', start: d.start, weeks: d.weeks, last: d.last, time: d.time || '09:00', taken: was ? was.taken : {} };
  persist(); invalidate(); pushSyncSoon();
  if (was) { ui.sheet = null; render(); toast(t('saved')); } else { go('hoje'); toast(t('tpcOnOk')); }
}

function viewHoje() {
  if (S.tpc && S.protocol) return viewHojeTpc();
  const m = model();
  const n = new Date();
  const st = m && m.hasData ? status(m, now()) : null;
  const initial = (S.name || '').trim().charAt(0).toUpperCase();
  let big, unit, sub;
  if (!st) { big = '–'; unit = ''; sub = t('noDoseYet'); }
  else if (m.calibrated) { big = fmtLevel(m.level(now()), S.unit, false); unit = t('unit_' + S.unit); sub = statusText(st); }
  else { big = String(st.pct); unit = t('ofPeak'); sub = statusText(st); }
  const slot = S.protocol ? nextSlot(S.protocol, S.doses, now()) : null;
  const dueNow = slot && slot.t <= now() + 3 * HOUR && dayStart(slot.t) <= dayStart(now());
  const exInfo = nextExamInfo();
  const ck = S.checkins[todayKey()] || {};
  const nCk = Object.keys(S.checkins).length;

  const hero = `<header class="hero">
    <img src="img/hero.jpg" alt="" class="hero-img">
    <div class="hero-shade"></div>
    <div class="hero-top">
      <div class="hero-brand"><span class="logo">T-TRACK</span><span class="hero-date">${esc(dateLong(now(), false))}</span></div>
      <button class="avatar-btn" data-a="tab" data-tab="voce" aria-label="${esc(t('yourProfile'))}">${initial ? esc(initial) : ICON.user}</button>
    </div>
    <div class="hero-main">
      <span class="eyebrow-w">${esc(t('levelToday'))}</span>
      <div class="hero-num"><span class="num-xl" id="heroNum">${esc(big)}</span><span class="num-unit">${esc(unit)}</span></div>
      <span class="hero-status">${esc(sub)}</span>
    </div>
  </header>`;

  const curve = m && m.hasData
    ? `<div class="curve-card">${curveSvg(m)}<div class="curve-axis"><span>${esc(t('minus7'))}</span><span class="now">${esc(t('today'))}</span><span>${esc(t('plus7'))}</span></div></div>
       <p class="micro">${esc(m.calibrated ? t('disclaimerCal', { date: dateShort(parseYmd(m.calibExam.date)) }) : t('disclaimerRel'))}</p>`
    : `<div class="card empty"><p>${esc(t('emptyCurve'))}</p><button class="btn" data-a="openDose">${esc(t('logFirst'))}</button></div>`;

  const dueCard = dueNow
    ? `<button class="due" data-a="openDose"><span><b>${esc(t('doseTime'))}</b><small>${esc(fmtTime(slot.t))} · ${esc(t('tapToLog'))}</small></span>${ICON.chev}</button>`
    : '';

  let doseRow = '';
  if (slot) {
    const ml = S.protocol.doseMg ? mlFor(S.protocol.doseMg, S.protocol.conc) : 0;
    const tomorrow = daysBetween(now(), slot.t) === 1;
    const today = daysBetween(now(), slot.t) === 0;
    const overdue = slot.t < now() - 3 * HOUR;
    const title = overdue ? t('doseLate') : today ? t('doseToday') : t('nextDose', { when: tomorrow ? t('tomorrow') : weekdayName(slot.t) });
    const sg = suggestedSite(sitesForRoute(S.protocol.route));
    doseRow = `<button class="row-img" data-a="openDose"><img src="img/dose.jpg" alt=""><span class="row-txt"><b>${esc(title)}</b><small>${esc(fmtTime(slot.t))}${ml ? '  |  ' + esc(fmtMl(ml)) + ' mL' : ''}  |  ${esc(siteShort(sg))}</small></span>${ICON.chev}</button>`;
  }
  const examRow = `<button class="row-img" data-a="tab" data-tab="exames"><img src="img/exame.jpg" alt=""><span class="row-txt"><b>${esc(t('bloodTest'))}</b><small>${esc(exInfo ? (exInfo.overdue && exInfo.days <= 0 ? t('examNow') : exInfo.days <= 14 ? t('inDays', { n: exInfo.days }) : t('inWeeks', { n: Math.round(exInfo.days / 7) })) + '  |  ' + t('collectAtValley') : t('examFirst'))}</small></span>${ICON.chev}</button>`;

  const rows = checkinRows(ck);
  const done4 = METRICS.every((k) => ck[k]);

  let pattern;
  if (m && m.hasData && nCk >= 14) {
    const x = crossCheckins(m, S.checkins);
    if (x.nValley >= 3 && x.nPeak >= 3) {
      const diffs = x.rows.filter((r) => r.valley != null && r.peak != null).map((r) => ({ ...r, d: r.peak - r.valley })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
      const top = diffs[0];
      const line = Math.abs(top.d) < 0.4 ? t('patternFlat') : t(top.d > 0 ? 'patternHigherPeak' : 'patternHigherValley', { m: t('m_' + top.m).toLowerCase(), v: fmtNum(top.valley, 1), p: fmtNum(top.peak, 1) });
      pattern = `<div class="card pattern"><div class="eyebrow">${esc(t('yourPattern'))}</div>
        <p class="pattern-line">${esc(line)}</p>
        <div class="pat-head"><span></span><span>${esc(t('valley'))}</span><span>${esc(t('peak'))}</span></div>
        ${x.rows.map((r) => `<div class="pat-row"><span>${esc(t('m_' + r.m))}</span><b>${r.valley == null ? '–' : fmtNum(r.valley, 1)}</b><b>${r.peak == null ? '–' : fmtNum(r.peak, 1)}</b></div>`).join('')}
        <p class="micro">${esc(t('patternCaution', { a: x.nValley, b: x.nPeak }))}</p></div>`;
    } else pattern = `<div class="card pattern"><div class="eyebrow">${esc(t('yourPattern'))}</div><p class="pattern-line">${esc(t('patternNeedMore'))}</p></div>`;
  } else {
    pattern = `<div class="card pattern"><div class="eyebrow">${esc(t('yourPattern'))}</div><p class="pattern-line">${esc(t('patternTeaser'))}</p>
      <div class="prog"><div class="prog-bar"><i style="width:${Math.min(100, (nCk / 14) * 100)}%"></i></div><span>${nCk} / 14</span></div></div>`;
  }

  return `${hero}
  <div class="pad stack">
    <section class="stack-s"><div class="h-row"><h2>${esc(t('yourCurve'))}</h2><span class="eyebrow">${esc(t('estimate'))}</span></div>${curve}</section>
    ${dueCard}
    <section class="stack-s"><h2>${esc(t('nextSteps'))}</h2><div class="card list">${doseRow}${doseRow ? '<div class="hr"></div>' : ''}${examRow}</div></section>
    <section class="stack-s"><div class="h-row"><h2>${esc(t('howAreYou'))}</h2><span class="eyebrow">${esc(done4 ? t('savedToday') : t('tenSeconds'))}</span></div>${rows}</section>
    ${pattern}
  </div>`;
}
const fmtMl = (v) => fmtNum(v, 2, true);

// ---------- telas: Doses ----------
function viewDoses() {
  const base = ui.month || dayStart(now());
  const mDate = new Date(base);
  const ms = monthStats(new Date(mDate.getFullYear(), mDate.getMonth(), 1).getTime());
  const segs = Math.min(ms.total, 31);
  const sg = Array.from({ length: segs }, (_, i) => `<i class="${i < ms.done ? 'on' : ''}"></i>`).join('');
  const slot = S.protocol && !S.tpc ? nextSlot(S.protocol, S.doses, now()) : null;
  const dUntil = slot ? Math.max(0, daysBetween(now(), slot.t)) : null;
  const pct = onTimePct();
  const stre = streakInfo();
  const empty = !S.protocol;

  // calendário
  const first = new Date(mDate.getFullYear(), mDate.getMonth(), 1);
  const pad = first.getDay();
  const dim = new Date(mDate.getFullYear(), mDate.getMonth() + 1, 0).getDate();
  const byDay = {};
  S.doses.forEach((d) => { const k = ymd(d.t); (byDay[k] = byDay[k] || []).push(d); });
  const plannedKeys = new Set(ms.planned.map((tt) => ymd(tt)));
  let cells = '';
  for (let i = 0; i < pad; i++) cells += '<span class="cal-c empty"></span>';
  for (let d = 1; d <= dim; d++) {
    const key = ymd(new Date(mDate.getFullYear(), mDate.getMonth(), d).getTime());
    const list = byDay[key] || [];
    const hasDone = list.some((x) => x.status === 'done'), hasSkip = list.some((x) => x.status === 'skipped');
    const isPlan = plannedKeys.has(key) && !hasDone && !hasSkip;
    const isToday = key === todayKey();
    const cls = hasDone ? 'done' : hasSkip ? 'skip' : isPlan ? 'plan' : '';
    cells += `<span class="cal-c ${cls} ${isToday ? 'today' : ''}" ${hasDone ? `aria-label="${esc(t('applied'))}"` : hasSkip ? `aria-label="${esc(t('skipped'))}"` : isPlan ? `aria-label="${esc(t('planned'))}"` : ''}><b>${d}</b></span>`;
  }
  const wd = Array.from({ length: 7 }, (_, i) => `<span>${esc(weekdayInitial(i))}</span>`).join('');

  const hist = sortedDoses().reverse();
  const shown = ui.histAll ? hist : hist.slice(0, 12);
  const histRows = shown.map((d) => {
    const late = d.status === 'done' && lateMs(d) > 90 * 60000;
    const tag = d.status === 'skipped' ? `<span class="tag tag-skip">${esc(t('skippedU'))}</span>` : late ? `<span class="tag tag-late">${esc(t('lateU'))}</span>` : `<span class="tag">${esc(t('appliedU'))}</span>`;
    const detail = d.status === 'skipped' ? fmtTime(d.planned || d.t) : `${fmtMl(d.ml)} mL · ${fmtTime(d.t)}${late ? ' · ' + fmtLate(lateMs(d)) : ''}`;
    const wdn = weekdayName(d.t, true);
    return `<button class="hist" data-a="editDose" data-id="${d.id}"><span class="hist-d"><b>${new Date(d.t).getDate()}</b><small>${esc(wdn)}</small></span><span class="hist-t"><b>${esc(d.status === 'skipped' ? t('skippedNote') : d.site ? siteLong(d.site) : t('siteUnknown'))}</b><small>${esc(detail)}</small></span>${tag}</button>`;
  }).join('');

  return `<div class="pad stack top-pad">
    <div class="title-row"><h1>${esc(t('tabDoses'))}</h1>${S.tpc ? '' : `<button class="btn-sm" data-a="openDose">+ ${esc(t('register'))}</button>`}</div>
    ${S.tpc ? `<div class="mute-box">${esc(t('tpcDoses'))}</div>` : ''}
    ${empty ? `<div class="card empty"><p>${esc(t('noProtocol'))}</p></div>` : `
    <div class="card sum">
      <div class="sum-head"><b>${esc(monthName(mDate.getMonth()))}</b><span>${esc(t('dosesOf', { a: ms.done, b: ms.total }))}</span></div>
      <div class="bars">${sg || '<i></i>'}</div>
      <div class="stats">
        <div><b>${stre}</b><small>${esc(t('streakLabel'))}</small></div>
        <div><b>${pct == null ? '–' : pct + '%'}</b><small>${esc(t('onTime'))}</small></div>
        <div><b>${dUntil == null ? '–' : dUntil}</b><small>${esc(t('daysToNext'))}</small></div>
      </div>
    </div>
    <section class="stack-s"><div class="h-row"><h2>${esc(t('calendar'))}</h2><div class="mnav"><button data-a="month" data-d="-1" aria-label="${esc(t('prevMonth'))}">${ICON.back}</button><span>${esc(monthShort(mDate.getMonth()))} ${mDate.getFullYear()}</span><button data-a="month" data-d="1" aria-label="${esc(t('nextMonth'))}" class="flip">${ICON.back}</button></div></div>
      <div class="card cal"><div class="cal-wd">${wd}</div><div class="cal-g">${cells}</div>
      <div class="legend"><span><i class="lg done"></i>${esc(t('applied'))}</span><span><i class="lg skip"></i>${esc(t('skipped'))}</span><span><i class="lg plan"></i>${esc(t('planned'))}</span></div></div></section>`}
    <section class="stack-s"><h2>${esc(t('history'))}</h2>${hist.length ? `<div class="card list">${histRows}</div>${hist.length > 12 && !ui.histAll ? `<button class="link-btn" data-a="histAll">${esc(t('seeAll', { n: hist.length }))}</button>` : ''}` : `<div class="card empty"><p>${esc(t('noHistory'))}</p></div>`}</section>
  </div>`;
}

// ---------- telas: Exames ----------
const MARKERS = [
  { k: 'free', units: ['ng/dL', 'pg/mL'] },
  { k: 'e2', units: ['pg/mL', 'pmol/L'] },
  { k: 'hct', units: ['%'] },
  { k: 'psa', units: ['ng/mL'] },
];
const refText = (r, unit) => {
  if (!r || (r.min == null && r.max == null)) return '';
  const u = unit ? ' ' + unit : '';
  if (r.min != null && r.max != null) return t('refRange', { a: fmtNum(r.min, 2), b: fmtNum(r.max, 2) }) + u;
  if (r.max != null) return t('refUpTo', { b: fmtNum(r.max, 2) }) + u;
  return t('refFrom', { a: fmtNum(r.min, 2) }) + u;
};

function examChart(totals) {
  const W = 300, H = 150, padL = 14, padR = 14, top = 14, bot = 34;
  const b = S.baseline;
  const vals = totals.map((e) => e.total.v);
  const all = [...vals];
  if (b.min != null) all.push(b.min); if (b.max != null) all.push(b.max); if (b.total != null) all.push(b.total);
  let mn = Math.min(...all), mx = Math.max(...all);
  const padv = (mx - mn || mx * 0.2 || 100) * 0.12; mn -= padv; mx += padv;
  const Y = (v) => top + (1 - (v - mn) / (mx - mn)) * (H - top - bot);
  const t0 = parseYmd(totals[0].date), t1 = parseYmd(totals[totals.length - 1].date);
  const X = (d) => (t1 === t0 ? W / 2 : padL + ((parseYmd(d) - t0) / (t1 - t0)) * (W - padL - padR));
  let band = '';
  if (b.min != null && b.max != null) band = `<rect x="0" y="${Y(b.max).toFixed(1)}" width="${W}" height="${(Y(b.min) - Y(b.max)).toFixed(1)}" fill="#eaf6fe"/><text x="6" y="${(Y(b.max) + 13).toFixed(1)}" class="svg-lab" fill="var(--blue)">${esc(t('doctorRange'))}</text>`;
  const baseLine = b.total != null ? `<line x1="0" x2="${W}" y1="${Y(b.total).toFixed(1)}" y2="${Y(b.total).toFixed(1)}" stroke="#8f8888" stroke-dasharray="3 4"/><text x="${W - 4}" y="${(Y(b.total) - 5).toFixed(1)}" text-anchor="end" class="svg-lab" fill="#3d3737">${esc(t('yourBaselineShort'))} · ${esc(fmtLevel(b.total, S.unit, true))}</text>` : '';
  const line = totals.length > 1 ? `<path d="${totals.map((e, i) => (i ? 'L' : 'M') + X(e.date).toFixed(1) + ',' + Y(e.total.v).toFixed(1)).join(' ')}" fill="none" stroke="var(--blue)" stroke-width="2.5" stroke-linejoin="round"/>` : '';
  const dots = totals.map((e, i) => `<circle cx="${X(e.date).toFixed(1)}" cy="${Y(e.total.v).toFixed(1)}" r="${i === totals.length - 1 ? 7 : 4.5}" fill="${i === totals.length - 1 ? 'var(--ice)' : 'var(--blue)'}" stroke="${i === totals.length - 1 ? '#1f1c1c' : 'none'}" stroke-width="2"/>`).join('');
  const sp = Math.max(1, Math.ceil(totals.length / 5));
  const labs = totals.map((e, i) => ((i % sp === 0 || i === totals.length - 1) ? `<text x="${Math.min(W - 10, Math.max(10, X(e.date))).toFixed(1)}" y="${H - 10}" text-anchor="middle" class="svg-ax ${i === totals.length - 1 ? 'b' : ''}">${esc(monthShort(new Date(parseYmd(e.date)).getMonth()))}</text>` : '')).join('');
  return `<svg class="ex-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('examChartAria'))}"><line x1="0" x2="${W}" y1="${H - bot + 6}" y2="${H - bot + 6}" stroke="#e4dfd9"/>${band}${baseLine}${line}${dots}${labs}</svg>`;
}

function viewExames() {
  const exams = [...S.exams].sort((a, b) => a.date.localeCompare(b.date));
  const nx = nextExamInfo();
  const totals = exams.filter((e) => e.total && e.total.v > 0);
  const last = exams[exams.length - 1];
  const lastT = totals[totals.length - 1];
  let next;
  if (S.tpc) next = `<div class="next-ex"><div><b>${esc(t('tpcExamTitle'))}</b><small>${esc(t('tpcExamHint'))}</small></div></div>`;
  else if (nx) {
    const dd = new Date(nx.day);
    next = `<div class="next-ex"><div class="date-tile"><b>${dd.getDate()}</b><small>${esc(monthShort(dd.getMonth()).toUpperCase())}</small></div><div><b>${esc(t('nextCollect', { d: dateLong(nx.day, true) }))}</b><small>${esc(t('collectHint'))}</small></div><button class="ex-weeks" data-a="sheet" data-s="examWeeks">${esc(t('everyWeeks', { n: S.examEveryWeeks }))}</button></div>`;
  } else next = `<div class="next-ex"><div class="date-tile"><b>?</b><small>${esc(t('examShort'))}</small></div><div><b>${esc(t('noExamYet'))}</b><small>${esc(t('noExamHint'))}</small></div></div>`;

  let chart = '';
  if (lastT) {
    const b = S.baseline;
    const inR = b.min != null && b.max != null ? (lastT.total.v < b.min ? t('belowRange') : lastT.total.v > b.max ? t('aboveRange') : t('inRange')) : '';
    chart = `<div class="card chart"><div class="h-row"><span class="eyebrow-d">${esc(t('totalT'))}</span><small class="mute">${esc(t('unit_' + S.unit))}</small></div>
      <div class="big-row"><span class="num-l">${esc(fmtLevel(lastT.total.v, S.unit, false))}</span><span class="mute-s">${esc(t('onDate', { d: dateShort(parseYmd(lastT.date)) }))}${inR ? ' · ' + esc(inR) : ''}</span></div>
      ${examChart(totals)}</div>`;
  }

  let latest = '';
  if (last) {
    const prev = exams[exams.length - 2];
    const row = (mk) => {
      const cur = last[mk.k];
      if (!cur || cur.v == null) return '';
      const p = prev && prev[mk.k] && prev[mk.k].unit === cur.unit ? prev[mk.k].v : null;
      const arrow = p == null ? '' : cur.v > p ? '↑ ' + t('sinceLast') : cur.v < p ? '↓ ' + t('sinceLast') : '= ' + t('same');
      return `<button class="ex-row" data-a="editExam" data-id="${last.id}"><span class="ex-l"><b>${esc(t('mk_' + mk.k))}</b><small>${esc(refText(cur, cur.unit) ? t('refLabel') + ' ' + refText(cur, cur.unit) : '')}</small></span><span class="ex-r"><b>${esc(fmtNum(cur.v, 2))} ${esc(cur.unit)}</b><small>${esc(arrow)}</small></span></button>`;
    };
    const rows = MARKERS.map(row).join('');
    latest = `<section class="stack-s"><h2>${esc(t('lastExam', { d: dateShort(parseYmd(last.date)).toUpperCase() }))}</h2><div class="card list">${rows || `<p class="empty-s">${esc(t('onlyTotal'))}</p>`}</div></section>`;
  }
  const older = [...exams].reverse().map((e) => `<button class="ex-row" data-a="editExam" data-id="${e.id}"><span class="ex-l"><b>${esc(dateShort(parseYmd(e.date), true))}</b><small>${esc(summaryExam(e))}</small></span>${ICON.chev}</button>`).join('');
  return `<div class="pad stack top-pad">
    <div class="title-row"><h1>${esc(t('tabExams'))}</h1><button class="btn-sm" data-a="newExam">+ ${esc(t('result'))}</button></div>
    ${next}${chart}${latest}
    ${exams.length ? `<section class="stack-s"><h2>${esc(t('allResults'))}</h2><div class="card list">${older}</div></section>` : `<div class="card empty"><p>${esc(t('noExamsText'))}</p><button class="btn" data-a="newExam">${esc(t('addFirstExam'))}</button></div>`}
    <p class="micro">${esc(t('refNote'))}</p>
  </div>`;
}
function summaryExam(e) {
  const parts = [];
  if (e.total && e.total.v) parts.push(t('mk_total_s') + ' ' + fmtLevel(e.total.v, S.unit, true));
  MARKERS.forEach((m) => { if (e[m.k] && e[m.k].v != null) parts.push(t('mk_' + m.k + '_s') + ' ' + fmtNum(e[m.k].v, 2) + ' ' + e[m.k].unit); });
  return parts.join(' · ');
}

// ---------- telas: Você ----------
function protocolRows() {
  const p = S.protocol;
  if (!p) return '';
  const rows = [
    [t('medication'), p.ester === 'other' ? t('ester_other_h', { n: fmtNum(p.halfLife, 1) }) : t('ester_' + p.ester)],
    [t('concentration'), `${fmtNum(p.conc, 1)} mg/mL`],
    [t('dose'), p.doseMg ? `${fmtNum(p.doseMg, 1)} mg · ${fmtMl(mlFor(p.doseMg, p.conc))} mL` : '–'],
    [t('frequency'), freqLabel(p.freq)],
    [t('routeTime'), `${t('route_' + p.route)} · ${p.time}`],
  ];
  return rows.map(([a, b]) => `<div class="kv"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('');
}
function freqLabel(f) {
  if (f.type === 'days') {
    if (f.days.length === 1) return t('f_weekly') + ' · ' + weekdayName(addDaysToDow(f.days[0]), true);
    return t('f_nweek', { n: f.days.length }) + ' · ' + f.days.slice().sort().map((d) => weekdayName(addDaysToDow(d), true)).join(', ');
  }
  if (f.n === 1) return t('f_daily');
  if (f.n === 2) return t('f_eod');
  return t('f_everyN', { n: f.n });
}
const addDaysToDow = (dow) => { const d = new Date(); d.setHours(12, 0, 0, 0); return d.setDate(d.getDate() + ((dow - d.getDay() + 7) % 7)); };

function pushRow() {
  if (!C.PUSH_API) return '';
  return `<button class="set-row" data-a="sheet" data-s="reminders"><b>${esc(t('reminders'))}</b><span>${esc(S.push.enabled ? t('on') : t('off'))}</span>${ICON.chev}</button>`;
}

function viewVoce() {
  const b = S.baseline;
  const first = sortedDoses()[0];
  const weeks = first ? Math.max(1, Math.round((now() - first.t) / (7 * DAY))) : 0;
  const initial = (S.name || '').trim().charAt(0).toUpperCase();
  const bl = `<div class="base-card"><div class="h-row"><span class="eyebrow-i">${esc(t('yourBaseline'))}</span><button class="lnk-w" data-a="sheet" data-s="baseline">${esc(t('edit'))}</button></div>
    <div class="base-grid"><div><b>${b.total != null ? esc(fmtLevel(b.total, S.unit, false)) : '–'}</b><small>${esc(t('unitBefore', { u: t('unit_' + S.unit) }))}</small></div>
    <div><b>${b.min != null && b.max != null ? esc(fmtLevel(b.min, S.unit, false) + '–' + fmtLevel(b.max, S.unit, false)) : '–'}</b><small>${esc(t('agreedRange'))}</small></div></div></div>`;
  return `<div class="pad stack top-pad">
    <div class="who"><div class="avatar-l">${initial ? esc(initial) : ICON.user}</div><div><h1 class="name">${esc(S.name || t('you'))}</h1><small>${esc(weeks ? t('trackedWeeks', { n: weeks }) : t('startTracking'))}</small></div></div>
    ${bl}
    <section class="stack-s"><div class="h-row"><h2>${esc(t('yourProtocol'))}</h2><button class="lnk" data-a="sheet" data-s="protocol">${esc(t('edit'))}</button></div><div class="card list kvs">${protocolRows()}</div></section>
    <section class="stack-s"><h2>${esc(t('settings'))}</h2><div class="card list">
      <button class="set-row" data-a="sheet" data-s="tpc"><b>${esc(t('tpcMode'))}</b><span>${esc(S.tpc ? tpcLabel(S.tpc, tpcProgress(S.tpc, now())).replace(/^\w+ · /, '') : t('tpcOff'))}</span>${ICON.chev}</button>
      <button class="set-row" data-a="report"><b>${esc(t('doctorReport'))}</b><span>PDF</span>${ICON.chev}</button>
      ${pushRow()}
      <button class="set-row" data-a="sheet" data-s="lang"><b>${esc(t('language'))}</b><span>${esc(LANG === 'pt' ? 'Português' : 'English')}</span>${ICON.chev}</button>
      <button class="set-row" data-a="sheet" data-s="unit"><b>${esc(t('units'))}</b><span>${esc(t('unit_' + S.unit))}</span>${ICON.chev}</button>
      <button class="set-row" data-a="sheet" data-s="name"><b>${esc(t('yourName'))}</b><span>${esc(S.name || t('optional'))}</span>${ICON.chev}</button>
      <button class="set-row" data-a="sheet" data-s="backup"><b>${esc(t('backup'))}</b><span></span>${ICON.chev}</button>
      <button class="set-row" data-a="sheet" data-s="about"><b>${esc(t('about'))}</b><span></span>${ICON.chev}</button>
    </div></section>
    ${isDemo ? `<p class="micro">${esc(t('demoNote'))}</p>` : ''}
    <p class="micro">${esc(t('notAdvice'))}</p>
  </div>`;
}

// ---------- tela Hora da dose ----------
function openDose(idEdit) {
  if (!S.protocol) { ui.tab = 'voce'; toast(t('noProtocol')); render(); return; }
  if (S.tpc) { go('hoje'); return; }
  const slot = nextSlot(S.protocol, S.doses, now());
  const sites = sitesForRoute(S.protocol.route);
  ui.dose = { slotT: slot.t, site: suggestedSite(sites), allSites: false, more: false, mg: S.protocol.doseMg ? String(S.protocol.doseMg) : '', ml: '', date: ymd(now()), time: fmtTimeInput(now()) };
  ui.screen = 'dose';
  render();
}
const fmtTimeInput = (ms) => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

function viewDose() {
  const p = S.protocol, D = ui.dose;
  const ask = !p.doseMg;
  const mg = ask ? (parseNum(D.ml) || 0) * p.conc : parseNum(D.mg) || p.doseMg;
  const ml = mlFor(mg, p.conc);
  const sM = monthStats(D.slotT);
  const logged = sM.done + sM.skipped;
  const total = Math.max(sM.total, logged + 1);
  const cur = Math.min(logged + 1, total);
  const bars = Array.from({ length: Math.min(total, 31) }, (_, i) => `<i class="${i < logged ? 'on' : i === logged ? 'cur' : ''}"></i>`).join('');
  const sites = D.allSites ? SITES : sitesForRoute(p.route);
  const last = siteLastUse();
  const sug = suggestedSite(sitesForRoute(p.route));
  const ordered = [...sites].sort((a, b) => (a === sug ? -1 : b === sug ? 1 : (last[a] || 0) - (last[b] || 0)));
  const cap = ml <= 1 ? 1 : ml <= 3 ? 3 : 5;
  const ticks = Array.from({ length: cap === 1 ? 9 : cap * 2 - 1 }, (_, i) => `<u style="left:${(((i + 1) / (cap === 1 ? 10 : cap * 2)) * 100).toFixed(2)}%"></u>`).join('');
  const siteRows = ordered.map((s) => `<label class="site ${D.site === s ? 'sel' : ''}"><input type="radio" name="site" value="${s}" data-a="site" ${D.site === s ? 'checked' : ''}><i class="radio"></i><span class="site-n">${esc(siteLong(s))}</span>${s === sug ? `<span class="badge">${esc(t('suggested'))}</span>` : `<span class="site-d">${last[s] ? esc(agoText(last[s])) : esc(t('neverUsed'))}</span>`}</label>`).join('');
  const header = D.slotT ? dateLong(D.slotT, true) + ' · ' + fmtTime(D.slotT) : '';
  return `<div class="dose-screen">
    <div class="bars bars-top">${bars}</div>
    <div class="dose-meta"><b>${esc(header)}</b><b>${esc(t('dosesInMonth', { a: cur, b: total }))}</b></div>
    <div class="dose-top"><button class="x-btn" data-a="closeDose" aria-label="${esc(t('close'))}">${ICON.close}</button></div>
    <h1 class="dose-h">${esc(t('doseTime'))}</h1>
    <p class="sub">${esc(p.ester === 'other' ? t('ester_other_h', { n: fmtNum(p.halfLife, 1) }) : t('ester_' + p.ester))} · ${esc(fmtNum(p.conc, 1))} mg/mL</p>
    ${ask ? `<label class="fld ask-ml"><span>${esc(t('howMuchMl'))}</span><div class="inp-u"><input inputmode="decimal" data-f="d.ml" value="${esc(D.ml)}"><i>mL</i></div><small class="micro">${esc(t('howMuchMlHint'))}</small></label>` : `<div class="dose-ml"><span class="num-xl blue" id="mlBig">${esc(fmtMl(ml))}</span><span class="num-unit dark">mL</span><span class="mg-eq" id="mgEq">= ${esc(fmtNum(mg, 1))} mg</span></div>
    <div class="syr"><div class="syr-bar"><i id="syrFill" style="width:${clamp((ml / cap) * 100, 0, 100)}%"></i>${ticks}</div><div class="syr-l"><span>0</span><span>${esc(t('syringeOf', { n: cap }))}</span><span>${cap} mL</span></div></div>`}
    <h2 class="h-site">${esc(t('whereInject'))}</h2>
    <div class="card list sites">${siteRows}</div>
    <button class="link-btn" data-a="allSites">${esc(D.allSites ? t('fewerSites') : t('allSites'))}</button>
    ${D.more ? `<div class="card more"><div class="f2"><label class="fld"><span>${esc(t('date'))}</span><input type="date" data-f="d.date" value="${esc(D.date)}"></label><label class="fld"><span>${esc(t('time'))}</span><input type="time" data-f="d.time" value="${esc(D.time)}"></label></div>
      ${ask ? '' : `<label class="fld"><span>${esc(t('doseMgOnce'))}</span><input inputmode="decimal" data-f="d.mg" value="${esc(D.mg)}"></label>`}</div>` : ''}
    <div class="dose-actions">
      <button class="btn big" data-a="applied"><i class="dot"></i>${esc(t('applied_btn'))}</button>
      <div class="f2"><button class="btn-o" data-a="skipDose">${esc(t('skipThis'))}</button><button class="btn-o" data-a="moreDose">${esc(D.more ? t('lessOptions') : t('otherDateDose'))}</button></div>
      <p class="micro center">${esc(t('notAdviceDose'))}</p>
    </div>
  </div>`;
}
function agoText(ms) {
  const d = daysBetween(ms, now());
  return d <= 0 ? t('today') : d === 1 ? t('yesterday') : t('daysAgo', { n: d });
}

function logDose(status) {
  const p = S.protocol, D = ui.dose;
  let tt = now();
  if (status === 'applied' || status === 'done') {
    if (D.more && D.date && D.time) { const [h, m] = D.time.split(':').map(Number); tt = parseYmd(D.date, h, m); }
    if (!p.doseMg) {
      // primeira dose com quantidade: vira a dose do protocolo e completa os registros sem quantidade
      const ml0 = parseNum(D.ml);
      if (!(ml0 > 0)) { toast(t('needMl')); return; }
      p.doseMg = ml0 * p.conc;
      S.doses.forEach((x) => { if (x.status === 'done' && !x.mg) { x.mg = p.doseMg; x.ml = ml0; } });
    }
    const mg = parseNum(D.mg) || p.doseMg;
    S.doses.push({ id: uid(), t: tt, mg, ml: mlFor(mg, p.conc), site: D.site, status: 'done', planned: D.slotT });
    toast(t('loggedOk'));
  } else {
    S.doses.push({ id: uid(), t: Math.min(D.slotT, now()), mg: 0, ml: 0, site: null, status: 'skipped', planned: D.slotT });
    toast(t('skippedOk'));
  }
  persist(); invalidate(); ui.screen = null; ui.dose = null; ui.tab = 'hoje';
  history.replaceState(null, '', location.pathname + location.search);
  pushSyncSoon();
  render();
}

// ---------- relatório ----------
function viewReport() {
  const p = S.protocol;
  const n = now();
  const from = ui.reportWeeks ? n - ui.reportWeeks * 7 * DAY : 0;
  const doses = sortedDoses().filter((d) => d.t >= from);
  const done = doses.filter((d) => d.status === 'done'), skip = doses.filter((d) => d.status === 'skipped');
  const m = model();
  const cks = Object.entries(S.checkins).filter(([k]) => parseYmd(k) >= from);
  const avg = (k) => (cks.length ? cks.reduce((s, [, c]) => s + (c[k] || 0), 0) / cks.length : null);
  const exams = S.exams.filter((e) => parseYmd(e.date) >= from - 90 * DAY).sort((a, b) => b.date.localeCompare(a.date));
  const periods = [4, 12, 26, 0];
  const cross = m && m.hasData && cks.length >= 14 ? crossCheckins(m, S.checkins) : null;
  const firstD = sortedDoses()[0];
  const sinceFirst = firstD ? Math.ceil((n - firstD.t) / DAY) + 7 : 28;
  const back = Math.max(14, Math.min(ui.reportWeeks ? ui.reportWeeks * 7 : 90, 90, sinceFirst));
  const patients = S.name ? esc(S.name) : '';
  return `<div class="report">
    <div class="rep-bar noprint"><button class="x-btn" data-a="closeReport" aria-label="${esc(t('close'))}">${ICON.back}</button>
      <select data-f="reportWeeks" aria-label="${esc(t('period'))}">${periods.map((w) => `<option value="${w}" ${ui.reportWeeks === w ? 'selected' : ''}>${esc(w ? t('lastWeeks', { n: w }) : t('allTime'))}</option>`).join('')}</select>
      <button class="btn-sm" data-a="print">${esc(t('printSave'))}</button></div>
    <article class="rep-doc">
      <header class="rep-h"><span class="logo-d">T-TRACK</span><span>${esc(t('reportTitle'))}${patients ? ' · ' + patients : ''}<br><small>${esc(dateShort(n, true))} · ${esc(ui.reportWeeks ? t('lastWeeks', { n: ui.reportWeeks }) : t('allTime'))}</small></span></header>
      <h3>${esc(t('yourProtocol'))}</h3>
      ${p ? `<div class="rep-kv">${protocolRows()}</div>` : `<p>${esc(t('noProtocol'))}</p>`}
      ${[...(S.tpc ? [S.tpc] : []), ...S.tpcPast].map((T) => `<h3>${esc(t('tpcRep'))}</h3><p class="rep-p">${esc(t('tpcRepLine', { m: cap1(medNames(T)), d: dateShort(parseYmd(T.start), true), n: T.weeks, l: dateShort(parseYmd(T.last), true), a: tpcTakenN(T) }))}</p>`).join('')}
      ${S.baseline.total != null || S.baseline.min != null ? `<p class="rep-p"><b>${esc(t('yourBaseline'))}:</b> ${S.baseline.total != null ? esc(fmtLevel(S.baseline.total, S.unit, true)) : '–'}${S.baseline.min != null && S.baseline.max != null ? ' · ' + esc(t('agreedRange')) + ': ' + esc(fmtLevel(S.baseline.min, S.unit, false) + '–' + fmtLevel(S.baseline.max, S.unit, true)) : ''}</p>` : ''}
      ${m && m.hasData ? `<h3>${esc(t('estimatedCurve'))}</h3>${curveSvg(m, { back, fwd: 14, w: 520, h: 170 })}<p class="rep-note">${esc(m.calibrated ? t('disclaimerCal', { date: dateShort(parseYmd(m.calibExam.date)) }) : t('disclaimerRel'))} ${esc(t('curveReportKey'))}</p>` : ''}
      <h3>${esc(t('checkinAvg'))}</h3>
      ${cks.length ? `<table class="rep-t"><tr>${METRICS.map((k) => `<th>${esc(t('m_' + k))}</th>`).join('')}<th>${esc(t('days'))}</th></tr><tr>${METRICS.map((k) => `<td>${fmtNum(avg(k), 1)} / 5</td>`).join('')}<td>${cks.length}</td></tr>
      ${cross && cross.nValley >= 3 && cross.nPeak >= 3 ? `<tr><th colspan="5">${esc(t('valleyVsPeak'))}</th></tr>${cross.rows.map((r) => `<tr><td>${esc(t('m_' + r.m))}</td><td>${esc(t('valley'))}: ${r.valley == null ? '–' : fmtNum(r.valley, 1)}</td><td>${esc(t('peak'))}: ${r.peak == null ? '–' : fmtNum(r.peak, 1)}</td><td></td><td></td></tr>`).join('')}` : ''}</table>` : `<p>${esc(t('noCheckins'))}</p>`}
      <h3>${esc(t('dosesTitle'))}</h3>
      <p class="rep-p">${esc(t('repDoses', { a: done.length, b: skip.length }))}${onTimePct() != null ? ' · ' + esc(t('onTimePct', { n: onTimePct() })) : ''}</p>
      ${doses.length ? `<table class="rep-t"><tr><th>${esc(t('date'))}</th><th>${esc(t('time'))}</th><th>mg</th><th>mL</th><th>${esc(t('site'))}</th><th></th></tr>${[...doses].reverse().map((d) => `<tr><td>${esc(dateShort(d.t, true))}</td><td>${esc(fmtTime(d.t))}</td><td>${d.status === 'done' ? fmtNum(d.mg, 1) : '–'}</td><td>${d.status === 'done' ? fmtMl(d.ml) : '–'}</td><td>${esc(d.site ? siteLong(d.site) : '')}</td><td>${esc(d.status === 'skipped' ? t('skipped') : '')}</td></tr>`).join('')}</table>` : ''}
      <h3>${esc(t('tabExams'))}</h3>
      ${exams.length ? `<table class="rep-t"><tr><th>${esc(t('date'))}</th><th>${esc(t('mk_total_s'))}</th>${MARKERS.map((mk) => `<th>${esc(t('mk_' + mk.k + '_s'))}</th>`).join('')}</tr>${exams.map((e) => `<tr><td>${esc(dateShort(parseYmd(e.date), true))}</td><td>${e.total && e.total.v ? esc(fmtLevel(e.total.v, S.unit, true)) + (refText(e.total && { min: e.total.min != null ? fromNg(e.total.min, S.unit) : null, max: e.total.max != null ? fromNg(e.total.max, S.unit) : null }, '') ? '<br><small>' + esc(t('refLabel') + ' ' + refText({ min: e.total.min != null ? fromNg(e.total.min, S.unit) : null, max: e.total.max != null ? fromNg(e.total.max, S.unit) : null }, '')) + '</small>' : '') : '–'}</td>${MARKERS.map((mk) => { const c = e[mk.k]; return `<td>${c && c.v != null ? esc(fmtNum(c.v, 2) + ' ' + c.unit) + (refText(c, '') ? '<br><small>' + esc(t('refLabel') + ' ' + refText(c, '')) + '</small>' : '') : '–'}</td>`; }).join('')}</tr>`).join('')}</table>` : `<p>${esc(t('noExamsText'))}</p>`}
      <p class="rep-note">${esc(t('reportDisclaimer'))}</p>
    </article>
  </div>`;
}

// ---------- onboarding ----------
function newDraft() {
  const dow = new Date().getDay();
  return {
    brand: null, freqPick: null, lastPick: null,
    ester: 'cypionate', halfLife: '7', conc: '', doseMg: '', route: 'im',
    freqMode: 'twice', everyN: '5', days: [dow, (dow + 3) % 7], time: '08:00', eveBefore: true, fresh: false,
    noLast: false, lastDate: ymd(now()), lastTime: '08:00',
    bTotal: '', bMin: '', bMax: '',
  };
}
function draftFromProtocol() {
  const p = S.protocol, b = S.baseline;
  const f = p.freq;
  let mode, everyN = '5', days = [];
  if (f.type === 'days') { days = [...f.days]; mode = days.length === 1 ? 'weekly' : days.length === 2 ? 'twice' : 'custom'; }
  else { mode = f.n === 1 ? 'daily' : f.n === 2 ? 'eod' : 'everyN'; everyN = String(f.n); days = [new Date().getDay()]; }
  const f2 = (v) => (v == null ? '' : String(+fmtNumRaw(fromNg(v, S.unit))));
  return { ester: p.ester, halfLife: String(p.halfLife || 7), conc: String(p.conc), doseMg: p.doseMg ? String(p.doseMg) : '', route: p.route, freqMode: mode, everyN, days, time: p.time, eveBefore: !!p.eveBefore, fresh: !!p.fresh, bTotal: f2(b.total), bMin: f2(b.min), bMax: f2(b.max) };
}
const fmtNumRaw = (v) => (Math.round(v * 10) / 10).toString();

function protocolFromDraft(d) {
  let freq;
  if (d.freqMode === 'weekly' || d.freqMode === 'twice' || d.freqMode === 'custom') freq = { type: 'days', days: [...d.days].sort() };
  else freq = { type: 'every', n: d.freqMode === 'daily' ? 1 : d.freqMode === 'eod' ? 2 : Math.max(1, Math.round(parseNum(d.everyN) || 7)) };
  return { ester: d.ester, halfLife: parseNum(d.halfLife) || 7, conc: parseNum(d.conc), doseMg: parseNum(d.doseMg) || null, route: d.route, freq, time: d.time || '07:30', eveBefore: !!d.eveBefore, fresh: !!d.fresh };
}

const stepHead = (step, titleKey, subKey) => `<div class="onb-head"><button class="x-btn left" data-a="onbBack" aria-label="${esc(t('back'))}">${ICON.back}</button><div class="onb-prog">${[1, 2, 3].map((i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div><b class="onb-n">${step} / 3</b></div>
  <div class="stack-xs"><h1 class="onb-h">${esc(t(titleKey))}</h1><p class="sub">${esc(t(subKey))}</p></div>`;

function fieldsDrug(d) {
  const ml = mlFor(parseNum(d.doseMg), parseNum(d.conc));
  const modes = [['weekly', 'f_m_weekly'], ['twice', 'f_m_twice'], ['custom', 'f_m_custom'], ['eod', 'f_m_eod'], ['daily', 'f_m_daily'], ['everyN', 'f_m_everyN']];
  return `<div class="stack-m">
    <label class="fld"><span>${esc(t('medication'))}</span><select data-f="ester">${ESTERS.map((e) => `<option value="${e}" ${d.ester === e ? 'selected' : ''}>${esc(t('ester_' + e))}</option>`).join('')}</select></label>
    ${d.ester === 'other' ? `<label class="fld"><span>${esc(t('halfLifeDays'))}</span><input inputmode="decimal" data-f="halfLife" value="${esc(d.halfLife)}" placeholder="7"></label>` : ''}
    <div class="f2"><label class="fld"><span>${esc(t('concentration'))} (mg/mL)</span><input inputmode="decimal" data-f="conc" value="${esc(d.conc)}" placeholder="200"></label>
    <label class="fld"><span>${esc(t('doseRx'))} (mg)</span><input inputmode="decimal" data-f="doseMg" value="${esc(d.doseMg)}" placeholder="60"></label></div>
    <div class="ml-prev"><span>${esc(t('inSyringe'))}</span><b id="mlPrev">${ml > 0 ? esc(fmtMl(ml)) + ' mL' : '–'}</b></div>
    <div class="fld"><span>${esc(t('frequency'))}</span><div class="chips">${modes.map(([k, l]) => `<button type="button" class="chip ${d.freqMode === k ? 'on' : ''}" data-a="freqMode" data-v="${k}">${esc(t(l))}</button>`).join('')}</div></div>
    ${d.freqMode === 'everyN' ? `<label class="fld"><span>${esc(t('everyNDays'))}</span><input inputmode="numeric" data-f="everyN" value="${esc(d.everyN)}"></label>` : ''}
    <div class="fld"><span>${esc(t('route'))}</span><div class="two"><button type="button" class="${d.route === 'im' ? 'on' : ''}" data-a="route" data-v="im">${esc(t('route_im'))}</button><button type="button" class="${d.route === 'sc' ? 'on' : ''}" data-a="route" data-v="sc">${esc(t('route_sc'))}</button></div></div>
  </div>`;
}

function fieldsSchedule(d, withLast) {
  const isDays = ['weekly', 'twice', 'custom'].includes(d.freqMode);
  return `<div class="stack-m">
    ${isDays ? `<div class="fld"><span>${esc(t('days'))}</span><div class="dows">${Array.from({ length: 7 }, (_, i) => `<button type="button" class="dow ${d.days.includes(i) ? 'on' : ''}" data-a="dow" data-v="${i}" aria-label="${esc(weekdayName(addDaysToDow(i)))}" aria-pressed="${d.days.includes(i)}">${esc(weekdayInitial(i))}</button>`).join('')}</div></div>`
      : `<p class="sub">${esc(d.freqMode === 'daily' ? t('everyDayInfo') : t('everyInfo', { n: d.freqMode === 'eod' ? 2 : Math.max(1, Math.round(parseNum(d.everyN) || 7)) }))}</p>`}
    <label class="fld"><span>${esc(t('reminderTime'))}</span><div class="time-big"><input type="time" data-f="time" value="${esc(d.time)}"><small>${esc(t('tapToChange'))}</small></div></label>
    ${withLast ? `<div class="fld"><span>${esc(t('lastDose'))}</span>${d.noLast ? `<div class="mute-box">${esc(t('noLastInfo'))}</div>` : `<div class="f2"><input type="date" data-f="lastDate" value="${esc(d.lastDate)}" max="${ymd(now())}"><input type="time" data-f="lastTime" value="${esc(d.lastTime)}"></div>`}
      <button type="button" class="link-btn left" data-a="noLast">${esc(d.noLast ? t('haveLast') : t('noLast'))}</button></div>` : ''}
    <label class="check"><input type="checkbox" data-f="eveBefore" ${d.eveBefore ? 'checked' : ''}><i></i><span>${esc(t('eveBefore'))}</span></label>
    <label class="check"><input type="checkbox" data-f="fresh" ${d.fresh ? 'checked' : ''}><i></i><span>${esc(t('freshStart'))}</span></label>
  </div>`;
}

function viewOnb() {
  const d = ui.draft;
  const step = ui.onb;
  if (step === 0) {
    return `<div class="onb1">
      <img src="img/hero.jpg" alt="" class="hero-img o1">
      <div class="shade1"></div>
      <div class="o1-top"><span class="logo lg">T-TRACK</span><div class="lang-t"><button class="${LANG === 'pt' ? 'on' : ''}" data-a="setLang" data-v="pt">PT</button><button class="${LANG === 'en' ? 'on' : ''}" data-a="setLang" data-v="en">EN</button></div></div>
      <div class="o1-b"><h1>${esc(t('onb1Title'))}</h1><p>${esc(t('onb1Sub'))}</p>
        <button class="btn ice" data-a="onbNext">${esc(t('start'))}</button><p class="o1-note">${esc(t('onb1Note'))}</p></div></div>`;
  }
  let body, foot;
  const pick = (act, k, label, sub) => `<button class="pick ${d[act === 'onbBrand' ? 'brand' : act === 'onbFreq' ? 'freqPick' : 'lastPick'] === k ? 'on' : ''}" data-a="${act}" data-v="${k}"><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
  if (step === 1) {
    foot = '';
    body = stepHead(1, 'q1T', 'q1S') + `<div class="picks">${Object.keys(BRANDS).map((k) => pick('onbBrand', k, t('b_' + k), t('b_' + k + '_s'))).join('')}</div>`;
  } else if (step === 2) {
    foot = '';
    body = stepHead(2, 'q2T', 'q2S') + `<div class="picks">${Object.keys(FREQS).map((k) => pick('onbFreq', k, t('fq_' + k))).join('')}</div>
      ${d.freqPick === 'other' ? `<label class="fld"><span>${esc(t('everyNDays'))}</span><input inputmode="numeric" data-f="onbEveryN" value="${esc(d.everyN)}"></label>` : ''}`;
    if (d.freqPick === 'other') foot = `<button class="btn" data-a="onbFreqGo">${esc(t('continue'))}</button>`;
  } else {
    body = stepHead(3, 'q3T', 'q3S') + `<div class="picks">${['today', 'yesterday', 'other'].map((k) => pick('onbLast', k, t('lp_' + k))).join('')}</div>
      ${d.lastPick === 'other' ? `<label class="fld"><span>${esc(t('date'))}</span><input type="date" data-f="onbLastDate" value="${esc(d.lastDate)}" max="${ymd(now())}"></label>` : ''}`;
    foot = d.lastPick === 'other' ? `<button class="btn ice" data-a="onbFinish">${esc(t('seeCurve'))}</button>` : `<button class="link-btn dark" data-a="onbLast" data-v="none">${esc(t('noLast'))}</button>`;
  }
  return `<div class="onb pad">${body}<div class="onb-foot">${foot}</div></div>`;
}

// ---------- sheets ----------
function sheetHtml() {
  const sh = ui.sheet;
  if (!sh) return '';
  const close = `<button class="x-btn" data-a="closeSheet" aria-label="${esc(t('close'))}">${ICON.close}</button>`;
  let title = '', body = '', foot = '';
  const d = ui.draft;
  switch (sh.type) {
    case 'protocol':
      title = t('yourProtocol');
      body = fieldsDrug(d) + '<div class="sp"></div>' + fieldsSchedule(d, false);
      foot = `<button class="btn" data-a="saveProtocol">${esc(t('save'))}</button>`; break;
    case 'tpc':
      title = t('tpcMode'); body = tpcSheetBody(sh.tpc);
      foot = `<button class="btn" data-a="saveTpc">${esc(S.tpc ? t('save') : t('tpcOn'))}</button>${S.tpc ? `<button class="btn-o wide danger" data-a="sheet" data-s="tpcStop">${esc(t('tpcStop'))}</button>` : ''}`; break;
    case 'tpcStop':
      title = t('tpcStopTitle'); body = `<p class="sub">${esc(t('tpcStopText'))}</p>`;
      foot = `<button class="btn danger-f" data-a="tpcStopGo">${esc(t('tpcStop'))}</button><button class="btn-o wide" data-a="closeSheet">${esc(t('cancel'))}</button>`; break;
    case 'baseline':
      title = t('yourBaseline');
      body = `<p class="sub">${esc(t('onb4Sub'))}</p><div class="stack-m"><label class="fld"><span>${esc(t('totalBefore'))} (${esc(t('unit_' + S.unit))})</span><input inputmode="decimal" data-f="bTotal" value="${esc(d.bTotal)}"></label>
        <div class="f2"><label class="fld"><span>${esc(t('from'))}</span><input inputmode="decimal" data-f="bMin" value="${esc(d.bMin)}"></label><label class="fld"><span>${esc(t('to'))}</span><input inputmode="decimal" data-f="bMax" value="${esc(d.bMax)}"></label></div></div>`;
      foot = `<button class="btn" data-a="saveBaseline">${esc(t('save'))}</button>`; break;
    case 'lang':
      title = t('language');
      body = `<div class="card list">${[['pt', 'Português'], ['en', 'English']].map(([k, l]) => `<button class="set-row" data-a="setLang" data-v="${k}"><b>${l}</b><span>${LANG === k ? '●' : ''}</span></button>`).join('')}</div>`; break;
    case 'unit':
      title = t('units');
      body = `<p class="sub">${esc(t('unitInfo'))}</p><div class="card list">${[['ng', 'ng/dL'], ['nmol', 'nmol/L']].map(([k, l]) => `<button class="set-row" data-a="unitPick" data-v="${k}"><b>${l}</b><span>${S.unit === k ? '●' : ''}</span></button>`).join('')}</div>`; break;
    case 'name':
      title = t('yourName');
      body = `<label class="fld"><span>${esc(t('yourName'))}</span><input data-f="nameField" value="${esc(S.name)}" maxlength="30" autocomplete="off"></label>`;
      foot = `<button class="btn" data-a="saveName">${esc(t('save'))}</button>`; break;
    case 'examWeeks':
      title = t('examEvery');
      body = `<div class="card list">${[8, 12, 16, 24].map((w) => `<button class="set-row" data-a="setWeeks" data-v="${w}"><b>${esc(t('everyWeeks', { n: w }))}</b><span>${S.examEveryWeeks === w ? '●' : ''}</span></button>`).join('')}</div>`; break;
    case 'reminders': {
      title = t('reminders');
      body = remindersBody();
      break;
    }
    case 'backup':
      title = t('backup');
      body = `<p class="sub">${esc(t('backupInfo'))}</p><div class="stack-m"><button class="btn" data-a="export">${esc(t('exportBtn'))}</button><button class="btn-o wide" data-a="restore">${esc(t('restoreBtn'))}</button><button class="btn-o wide danger" data-a="sheet" data-s="erase">${esc(t('eraseBtn'))}</button></div>`; break;
    case 'erase':
      title = t('eraseTitle');
      body = `<p class="sub">${esc(t('eraseText'))}</p>`;
      foot = `<button class="btn danger-f" data-a="eraseGo">${esc(t('eraseConfirm'))}</button><button class="btn-o wide" data-a="closeSheet">${esc(t('cancel'))}</button>`; break;
    case 'restore':
      title = t('restoreTitle');
      body = `<p class="sub">${esc(t('restoreText', { a: sh.counts.doses, b: sh.counts.exams, c: sh.counts.checkins }))}</p>`;
      foot = `<button class="btn" data-a="restoreGo">${esc(t('restoreConfirm'))}</button><button class="btn-o wide" data-a="closeSheet">${esc(t('cancel'))}</button>`; break;
    case 'about':
      title = t('about');
      body = `<div class="about"><p>${esc(t('aboutBody1'))}</p><p>${esc(t('aboutBody2'))}</p><p>${esc(t('aboutBody3'))}</p><p>${esc(t('aboutBody4'))}</p><p class="micro">T-Track · v1</p></div>`; break;
    case 'doseEdit': {
      const x = sh.dose;
      title = t('editDose');
      body = `<div class="stack-m"><div class="f2"><label class="fld"><span>${esc(t('date'))}</span><input type="date" data-f="e.date" value="${esc(x.date)}"></label><label class="fld"><span>${esc(t('time'))}</span><input type="time" data-f="e.time" value="${esc(x.time)}"></label></div>
        <div class="fld"><span>${esc(t('status'))}</span><div class="two"><button type="button" class="${x.status === 'done' ? 'on' : ''}" data-a="editStatus" data-v="done">${esc(t('applied'))}</button><button type="button" class="${x.status === 'skipped' ? 'on' : ''}" data-a="editStatus" data-v="skipped">${esc(t('skipped'))}</button></div></div>
        ${x.status === 'done' ? `<label class="fld"><span>${esc(t('doseMgOnce'))}</span><input inputmode="decimal" data-f="e.mg" value="${esc(x.mg)}"></label>
        <label class="fld"><span>${esc(t('site'))}</span><select data-f="e.site"><option value="">${esc(t('siteUnknown'))}</option>${SITES.map((s) => `<option value="${s}" ${x.site === s ? 'selected' : ''}>${esc(siteLong(s))}</option>`).join('')}</select></label>` : ''}</div>`;
      foot = `<button class="btn" data-a="saveDose">${esc(t('save'))}</button><button class="btn-o wide danger" data-a="deleteDose">${esc(t('delete'))}</button>`; break;
    }
    case 'exam': {
      const x = sh.exam;
      title = x.id ? t('editExam') : t('newExam');
      const unitTotal = t('unit_' + S.unit);
      const refRow = (k, pre) => `<div class="f2 refs"><label class="inp-l"><small>${esc(t('refMin'))}</small><input inputmode="decimal" data-f="x.${k}.min" value="${esc(x[k].min)}"></label><label class="inp-l"><small>${esc(t('refMax'))}</small><input inputmode="decimal" data-f="x.${k}.max" value="${esc(x[k].max)}"></label></div>`;
      body = `<div class="stack-m"><label class="fld"><span>${esc(t('examDate'))}</span><input type="date" data-f="x.date" value="${esc(x.date)}" max="${ymd(now())}"></label>
        <div class="mk"><div class="mk-h"><b>${esc(t('mk_total'))}</b><small>${esc(unitTotal)}</small></div><input inputmode="decimal" data-f="x.total.v" value="${esc(x.total.v)}" placeholder="–">${refRow('total')}</div>
        ${MARKERS.map((mk) => `<div class="mk"><div class="mk-h"><b>${esc(t('mk_' + mk.k))}</b>${mk.units.length > 1 ? `<select data-f="x.${mk.k}.unit">${mk.units.map((u) => `<option ${x[mk.k].unit === u ? 'selected' : ''}>${u}</option>`).join('')}</select>` : `<small>${mk.units[0]}</small>`}</div><input inputmode="decimal" data-f="x.${mk.k}.v" value="${esc(x[mk.k].v)}" placeholder="–">${refRow(mk.k)}</div>`).join('')}
        <p class="micro">${esc(t('labRefHint'))}</p></div>`;
      foot = `<button class="btn" data-a="saveExam">${esc(t('save'))}</button>${x.id ? `<button class="btn-o wide danger" data-a="deleteExam">${esc(t('delete'))}</button>` : ''}`; break;
    }
  }
  return `<div class="scrim" data-a="closeSheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-h"><h2>${esc(title)}</h2>${close}</div><div class="sheet-b">${body}</div>${foot ? `<div class="sheet-f">${foot}</div>` : ''}</div>`;
}

// ---------- avisos (Web Push) ----------
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
function remindersBody() {
  const p = S.protocol;
  let info = '';
  if (!C.PUSH_API) return `<p class="sub">${esc(t('pushOff'))}</p>`;
  if (isIOS() && !isStandalone()) info = `<div class="mute-box">${esc(t('pushIosInstall'))}</div>`;
  else if (!('serviceWorker' in navigator) || !('PushManager' in window)) info = `<div class="mute-box">${esc(t('pushUnsupported'))}</div>`;
  else if (typeof Notification !== 'undefined' && Notification.permission === 'denied') info = `<div class="mute-box">${esc(t('pushDenied'))}</div>`;
  const can = !info;
  return `<p class="sub">${esc(t(S.tpc ? 'pushInfoTpc' : 'pushInfo'))}</p>${p ? `<div class="kvs card list"><div class="kv"><span>${esc(t('reminderTime'))}</span><input type="time" class="rem-time" data-f="remTime" value="${esc(S.tpc ? S.tpc.time : p.time)}" aria-label="${esc(t('reminderTime'))}"></div><div class="kv"><span>${esc(t('frequency'))}</span><b>${esc(S.tpc ? t('f_daily') : freqLabel(p.freq))}</b></div></div><p class="micro">${esc(t(S.tpc ? 'pushHintTpc' : 'pushEditHint'))}</p>` : ''}
    <div class="stack-m">${info}${can ? (S.push.enabled ? `<button class="btn-o wide" data-a="pushOff">${esc(t('pushDisable'))}</button>` : `<button class="btn" data-a="pushOn">${esc(t('pushEnable'))}</button>`) : ''}</div>
    <p class="micro">${esc(t('pushPrivacy'))}</p>`;
}
function b64urlToU8(s) {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const b = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}
function pushSchedule() {
  const p = S.protocol;
  if (S.tpc) return { tz: Intl.DateTimeFormat().resolvedOptions().timeZone, time: S.tpc.time, rule: { type: 'every', n: 1, from: S.tpc.start }, eve: false, kind: 'med', until: ymd(tpcProgress(S.tpc, now()).end) };
  const slot = nextSlot(p, S.doses, now());
  const rule = p.freq.type === 'days' ? { type: 'days', days: p.freq.days } : { type: 'every', n: p.freq.n, from: ymd(slot.t) };
  return { tz: Intl.DateTimeFormat().resolvedOptions().timeZone, time: p.time, rule, eve: !!p.eveBefore };
}
async function api(path, body) {
  const r = await fetch(C.PUSH_API.replace(/\/$/, '') + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('api ' + r.status);
}
async function pushOn() {
  try {
    if (!S.protocol) return;
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast(t('pushDenied')); return; }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64urlToU8(C.VAPID_PUBLIC_KEY) });
    if (!S.push.id) S.push.id = uid() + uid();
    await api('/subscribe', { id: S.push.id, subscription: sub.toJSON(), schedule: pushSchedule(), lang: LANG });
    S.push.enabled = true; persist();
    toast(t('pushOnOk'));
  } catch (e) { toast(t('pushFail')); }
  render();
}
async function pushOff() {
  try { await api('/unsubscribe', { id: S.push.id }); } catch (e) { /* servidor fora do ar: só desliga aqui */ }
  try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) { /* ignora */ }
  S.push.enabled = false; persist();
  render();
}
let _pushT = null;
function pushSyncSoon() {
  if (!C.PUSH_API || !S.push.enabled || !S.protocol) return;
  clearTimeout(_pushT);
  _pushT = setTimeout(() => api('/update', { id: S.push.id, schedule: pushSchedule(), lang: LANG }).catch(() => {}), 1500);
}

// ---------- render ----------
const TABS = [['hoje', 'pulse', 'tabToday'], ['doses', 'syringe', 'tabDoses'], ['exames', 'drop', 'tabExams'], ['voce', 'user', 'tabYou']];
function render() {
  const y = window.scrollY;
  const app = $('#app');
  document.documentElement.lang = LANG === 'pt' ? 'pt-BR' : 'en';
  let html;
  if (!S.onboarded) {
    html = viewOnb();
    app.className = 'app onb-app';
  } else if (ui.screen === 'dose' && S.protocol) {
    html = viewDose(); app.className = 'app';
  } else if (ui.screen === 'report') {
    html = viewReport(); app.className = 'app app-report';
  } else {
    const v = { hoje: viewHoje, doses: viewDoses, exames: viewExames, voce: viewVoce }[ui.tab];
    html = `<main class="view" data-tab="${ui.tab}">${v()}</main><nav class="tabbar" aria-label="Tabs">${TABS.map(([k, ic, lb]) => `<button class="tab ${ui.tab === k ? 'on' : ''}" data-a="tab" data-tab="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${ICON[ic]}${esc(t(lb))}</button>`).join('')}</nav>`;
    app.className = 'app';
  }
  app.innerHTML = html + sheetHtml();
  document.title = 'T-Track';
  if (ui._keepScroll !== false) window.scrollTo(0, y);
  const sb = $('.sheet-b'); if (sb && ui._sheetScroll) sb.scrollTop = ui._sheetScroll;
}

function go(tab) { ui.tab = tab; ui.screen = null; ui.sheet = null; window.scrollTo(0, 0); render(); }

// ---------- eventos ----------
function readDraftField(el) {
  const f = el.dataset.f;
  if (!f) return;
  const val = el.type === 'checkbox' ? el.checked : el.value;
  const d = ui.draft;
  if (f.startsWith('d.')) { ui.dose[f.slice(2)] = val; if (f === 'd.mg') liveDose(); return; }
  if (f === 'reportWeeks') { ui.reportWeeks = Number(val); render(); return; }
  if (f === 'nameField') { ui._name = val; return; }
  if (f.startsWith('t.')) { if (ui.sheet && ui.sheet.tpc) ui.sheet.tpc[f.slice(2)] = val; return; }
  if (f === 'remTime' && S.tpc) { if (val) { S.tpc.time = val; persist(); pushSyncSoon(); } return; }
  if (f === 'remTime') { if (S.protocol && val) { S.protocol.time = val; persist(); invalidate(); pushSyncSoon(); } return; }
  if (f === 'onbEveryN' || f === 'onbLastDate') { if (d) d[f === 'onbEveryN' ? 'everyN' : 'lastDate'] = val; return; }
  if (f.startsWith('e.')) { ui.sheet.dose[f.slice(2)] = val; return; }
  if (f.startsWith('x.')) {
    const parts = f.slice(2).split('.');
    if (parts.length === 1) ui.sheet.exam[parts[0]] = val; else ui.sheet.exam[parts[0]][parts[1]] = val;
    return;
  }
  if (!d) return;
  d[f] = val;
  if (f === 'conc' || f === 'doseMg') {
    const ml = mlFor(parseNum(d.doseMg), parseNum(d.conc));
    const el2 = $('#mlPrev'); if (el2) el2.textContent = ml > 0 ? fmtMl(ml) + ' mL' : '–';
  }
  if (f === 'ester' || f === 'everyN') { if (f === 'ester') { ui._sheetScroll = $('.sheet-b') ? $('.sheet-b').scrollTop : 0; render(); } }
  if (f === 'fresh' || f === 'eveBefore') { /* só guarda */ }
}
function liveDose() {
  const p = S.protocol, D = ui.dose;
  const mg = parseNum(D.mg) || 0;
  const ml = mlFor(mg, p.conc);
  const cap = ml <= 1 ? 1 : ml <= 3 ? 3 : 5;
  const a = $('#mlBig'); if (a) a.textContent = fmtMl(ml);
  const b = $('#mgEq'); if (b) b.textContent = '= ' + fmtNum(mg, 1) + ' mg';
  const c = $('#syrFill'); if (c) c.style.width = clamp((ml / cap) * 100, 0, 100) + '%';
}

// fecha a primeira abertura: monta o protocolo com o que foi tocado nas 3 telas
function finishOnb() {
  const d = ui.draft;
  const ref = d.lastDate ? parseYmd(d.lastDate) : now();
  const dow = new Date(ref).getDay();
  const k = d.freqPick || 'weekly';
  if (k === 'weekly') { d.freqMode = 'weekly'; d.days = [dow]; }
  else if (k === 'twice') { d.freqMode = 'twice'; d.days = [dow, (dow + 3) % 7]; }
  else { d.freqMode = 'everyN'; if (FREQS[k]) d.everyN = String(FREQS[k]); }
  const p = validProtocolDraft(d); if (!p) { ui.onb = 1; render(); return; }
  S.protocol = p;
  if (!d.noLast && d.lastDate) {
    const [h, m] = (d.lastTime || p.time).split(':').map(Number);
    const tt = Math.min(parseYmd(d.lastDate, h, m), now());
    S.doses.push({ id: uid(), t: tt, mg: p.doseMg, ml: p.doseMg ? mlFor(p.doseMg, p.conc) : null, site: null, status: 'done', planned: null });
  }
  S.onboarded = true; persist(); invalidate(); ui.tab = 'hoje'; window.scrollTo(0, 0); render();
  if (d.brand === 'unsure') toast(t('checkBox'));
  location.hash === '#dose' && openDose();
}

function validProtocolDraft(d) {
  const p = protocolFromDraft(d);
  if (!(p.conc > 0)) { toast(t('needConcDose')); return null; }
  if (p.freq.type === 'days' && !p.freq.days.length) { toast(t('needDays')); return null; }
  return p;
}

function newExamDraft(e) {
  const last = [...S.exams].sort((a, b) => b.date.localeCompare(a.date))[0] || {};
  const base = (k, unit) => {
    const src = e ? e[k] : null; const ref = last[k];
    const v = (x) => (x == null ? '' : String(+fmtNumRaw2(x)));
    return { v: src && src.v != null ? v(src.v) : '', unit: (src && src.unit) || (ref && ref.unit) || unit, min: v(src ? src.min : ref ? ref.min : null), max: v(src ? src.max : ref ? ref.max : null) };
  };
  const x = { id: e ? e.id : null, date: e ? e.date : ymd(now()) };
  // total em unidade de exibição
  const tt = e ? e.total : last.total;
  const disp = (v) => (v == null ? '' : String(+fmtNumRaw2(fromNg(v, S.unit))));
  x.total = { v: e && tt && tt.v ? disp(tt.v) : '', min: tt && tt.min != null ? disp(tt.min) : '', max: tt && tt.max != null ? disp(tt.max) : '' };
  MARKERS.forEach((mk) => { x[mk.k] = base(mk.k, mk.units[0]); });
  return x;
}
const fmtNumRaw2 = (v) => Math.round(v * 100) / 100;

function saveExam() {
  const x = ui.sheet.exam;
  const out = { id: x.id || uid(), date: x.date };
  if (!x.date) { toast(t('needDate')); return; }
  const tv = parseNum(x.total.v);
  if (tv > 0) out.total = { v: toNg(tv, S.unit), min: parseNum(x.total.min) != null ? toNg(parseNum(x.total.min), S.unit) : null, max: parseNum(x.total.max) != null ? toNg(parseNum(x.total.max), S.unit) : null };
  let any = tv > 0;
  MARKERS.forEach((mk) => {
    const v = parseNum(x[mk.k].v);
    if (v != null && !isNaN(v)) { any = true; out[mk.k] = { v, unit: x[mk.k].unit, min: parseNum(x[mk.k].min), max: parseNum(x[mk.k].max) }; }
  });
  if (!any) { toast(t('needResult')); return; }
  const i = S.exams.findIndex((e) => e.id === out.id);
  if (i >= 0) S.exams[i] = out; else S.exams.push(out);
  persist(); invalidate(); ui.sheet = null; render(); toast(t('saved'));
}

function onClick(e) {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  const a = el.dataset.a;
  const v = el.dataset.v;
  switch (a) {
    case 'tab': go(el.dataset.tab); break;
    case 'openDose': openDose(); break;
    case 'closeDose': ui.screen = null; ui.dose = null; history.replaceState(null, '', location.pathname + location.search); render(); break;
    case 'site': ui.dose.site = el.value; ui._keepScroll = true; render(); break;
    case 'allSites': ui.dose.allSites = !ui.dose.allSites; render(); break;
    case 'moreDose': ui.dose.more = !ui.dose.more; render(); break;
    case 'applied': logDose('done'); break;
    case 'skipDose': logDose('skipped'); break;
    case 'checkin': {
      const k = todayKey();
      S.checkins[k] = Object.assign({}, S.checkins[k], { [el.dataset.m]: Number(el.dataset.v) });
      persist(); render(); break;
    }
    case 'month': { const b = new Date(ui.month || dayStart(now())); ui.month = new Date(b.getFullYear(), b.getMonth() + Number(el.dataset.d), 1).getTime(); render(); break; }
    case 'histAll': ui.histAll = true; render(); break;
    case 'editDose': {
      const x = S.doses.find((d) => d.id === el.dataset.id); if (!x) break;
      ui.sheet = { type: 'doseEdit', id: x.id, dose: { date: ymd(x.t), time: fmtTimeInput(x.t), status: x.status, mg: x.status === 'done' ? String(x.mg || '') : String((S.protocol && S.protocol.doseMg) || ''), site: x.site || '' } };
      render(); break;
    }
    case 'editStatus': ui.sheet.dose.status = v; render(); break;
    case 'saveDose': {
      const x = S.doses.find((d) => d.id === ui.sheet.id); const f = ui.sheet.dose;
      const [h, m] = f.time.split(':').map(Number);
      x.t = parseYmd(f.date, h, m); x.status = f.status;
      if (x.status === 'done') { x.mg = parseNum(f.mg) || (S.protocol && S.protocol.doseMg) || 0; x.ml = S.protocol ? mlFor(x.mg, S.protocol.conc) : 0; x.site = f.site || null; } else { x.mg = 0; x.ml = 0; x.site = null; }
      persist(); invalidate(); ui.sheet = null; pushSyncSoon(); render(); toast(t('saved')); break;
    }
    case 'deleteDose': S.doses = S.doses.filter((d) => d.id !== ui.sheet.id); persist(); invalidate(); ui.sheet = null; pushSyncSoon(); render(); toast(t('deleted')); break;
    case 'newExam': ui.sheet = { type: 'exam', exam: newExamDraft(null) }; render(); break;
    case 'editExam': { const x = S.exams.find((q) => q.id === el.dataset.id); if (x) { ui.sheet = { type: 'exam', exam: newExamDraft(x) }; render(); } break; }
    case 'saveExam': saveExam(); break;
    case 'deleteExam': S.exams = S.exams.filter((q) => q.id !== ui.sheet.exam.id); persist(); invalidate(); ui.sheet = null; render(); toast(t('deleted')); break;
    case 'sheet': {
      const s = el.dataset.s;
      ui.sheet = { type: s };
      if (s === 'protocol') ui.draft = draftFromProtocol();
      if (s === 'baseline') ui.draft = S.protocol ? draftFromProtocol() : newDraft();
      if (s === 'tpc') ui.sheet.tpc = tpcDraft();
      ui._name = S.name; ui._sheetScroll = 0;
      render(); break;
    }
    case 'tpcTake': { const k = todayKey(); if (S.tpc.taken[k]) delete S.tpc.taken[k]; else S.tpc.taken[k] = true; persist(); render(); break; }
    case 'tpcMed': { const d = ui.sheet.tpc; d.meds = d.meds.includes(v) ? d.meds.filter((x) => x !== v) : [...d.meds, v]; ui._sheetScroll = $('.sheet-b').scrollTop; render(); break; }
    case 'tpcWk': { const d = ui.sheet.tpc; d.weeks = clamp(d.weeks + Number(v), 1, 26); ui._sheetScroll = $('.sheet-b').scrollTop; render(); break; }
    case 'saveTpc': saveTpc(); break;
    case 'tpcStopGo': S.tpcPast.unshift(S.tpc); S.tpc = null; persist(); invalidate(); if (S.push.enabled) pushOff(); go('hoje'); toast(t('tpcStopOk')); break;
    case 'closeSheet': ui.sheet = null; render(); break;
    case 'freqMode': {
      const d = ui.draft; d.freqMode = v;
      const dow = new Date().getDay();
      if (v === 'weekly') d.days = d.days.length ? [d.days[0]] : [dow];
      if (v === 'twice') { d.days = d.days.length >= 2 ? d.days.slice(0, 2) : [d.days[0] ?? dow, ((d.days[0] ?? dow) + 3) % 7]; }
      if (v === 'custom' && !d.days.length) d.days = [1, 3, 5];
      ui._sheetScroll = $('.sheet-b') ? $('.sheet-b').scrollTop : 0;
      render(); break;
    }
    case 'dow': {
      const d = ui.draft, i = Number(v);
      d.days = d.days.includes(i) ? d.days.filter((x) => x !== i) : [...d.days, i];
      if (d.freqMode === 'weekly' && d.days.length !== 1) d.freqMode = d.days.length === 2 ? 'twice' : 'custom';
      else if (d.freqMode === 'twice' && d.days.length !== 2) d.freqMode = d.days.length === 1 ? 'weekly' : 'custom';
      else if (d.freqMode === 'custom' && d.days.length === 1) d.freqMode = 'weekly';
      else if (d.freqMode === 'custom' && d.days.length === 2) d.freqMode = 'twice';
      ui._sheetScroll = $('.sheet-b') ? $('.sheet-b').scrollTop : 0;
      render(); break;
    }
    case 'route': ui.draft.route = v; render(); break;
    case 'noLast': ui.draft.noLast = !ui.draft.noLast; render(); break;
    case 'saveProtocol': {
      const p = validProtocolDraft(ui.draft); if (!p) break;
      S.protocol = p; persist(); invalidate(); ui.sheet = null; pushSyncSoon(); render(); toast(t('saved')); break;
    }
    case 'saveBaseline': {
      const d = ui.draft;
      const cv = (x) => { const n = parseNum(x); return n > 0 ? toNg(n, S.unit) : null; };
      S.baseline = { total: cv(d.bTotal), min: cv(d.bMin), max: cv(d.bMax) };
      persist(); ui.sheet = null; render(); toast(t('saved')); break;
    }
    case 'saveName': S.name = (ui._name || '').trim(); persist(); ui.sheet = null; render(); break;
    case 'setWeeks': S.examEveryWeeks = Number(v); persist(); ui.sheet = null; render(); break;
    case 'setLang': S.lang = v; persist(); setLang(v); ui.sheet = null; render(); break;
    case 'unitPick': {
      // baseline em rascunho: converte o que já foi digitado
      if (ui.draft && S.unit !== v) ['bTotal', 'bMin', 'bMax'].forEach((k) => { const n = parseNum(ui.draft[k]); if (n > 0) ui.draft[k] = String(+fmtNumRaw(fromNg(toNg(n, S.unit), v))); });
      S.unit = v; persist(); if (ui.sheet && ui.sheet.type === 'unit') ui.sheet = null; render(); break;
    }
    case 'export': doExport(); break;
    case 'restore': $('#filepick').click(); break;
    case 'restoreGo': S = ui.sheet.next; persist(); setLang(resolveLang(S.lang)); invalidate(); ui.sheet = null; ui.tab = 'hoje'; render(); toast(t('restoredOk')); break;
    case 'eraseGo': {
      if (S.push.enabled) pushOff();
      wipe(); const lang = S.lang; S = defaults(); S.lang = lang; invalidate();
      ui.sheet = null; ui.onb = 0; ui.draft = newDraft(); ui.tab = 'hoje'; render(); break;
    }
    case 'report': ui.screen = 'report'; window.scrollTo(0, 0); render(); break;
    case 'closeReport': ui.screen = null; render(); break;
    case 'print': window.print(); break;
    case 'pushOn': pushOn(); break;
    case 'pushOff': pushOff(); break;
    case 'onbBack': if (ui.onb > 0) { ui.onb--; window.scrollTo(0, 0); render(); } break;
    case 'onbNext': {
      if (ui.onb === 1 && !validProtocolDraft(ui.draft)) break;
      if (ui.onb === 2 && ['weekly', 'twice', 'custom'].includes(ui.draft.freqMode) && !ui.draft.days.length) { toast(t('needDays')); break; }
      ui.onb++; window.scrollTo(0, 0); render(); break;
    }
    case 'onbFinish': finishOnb(); break;
    case 'onbBrand': {
      const d = ui.draft, b = BRANDS[v]();
      d.brand = v; d.ester = b.ester; d.conc = String(b.conc); if (b.freq) d.freqPick = b.freq;
      ui.onb = 2; window.scrollTo(0, 0); render(); break;
    }
    case 'onbFreq': {
      if (v === 'other' && ui.draft.freqPick !== 'other') ui.draft.everyN = '';
      ui.draft.freqPick = v;
      if (v !== 'other') { ui.onb = 3; window.scrollTo(0, 0); }
      render(); break;
    }
    case 'onbFreqGo': {
      if (!(parseNum(ui.draft.everyN) > 0)) { toast(t('needEvery')); break; }
      ui.onb = 3; window.scrollTo(0, 0); render(); break;
    }
    case 'onbLast': {
      const d = ui.draft;
      if (v === 'other') { d.lastPick = 'other'; render(); break; }
      if (v === 'none') { d.lastPick = null; d.noLast = true; d.fresh = true; d.lastDate = ymd(now()); }
      else { d.lastPick = v; d.noLast = false; d.fresh = false; d.lastDate = ymd(v === 'today' ? now() : addDays(now(), -1)); }
      finishOnb(); break;
    }
  }
}

function doExport() {
  const blob = new Blob([exportJson(S)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'ttrack-backup-' + ymd(now()) + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast(t('exportedOk'));
}

function onFile(e) {
  const f = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const next = parseBackup(String(r.result));
      ui.sheet = { type: 'restore', next, counts: { doses: next.doses.length, exams: next.exams.length, checkins: Object.keys(next.checkins).length } };
      render();
    } catch (err) { toast(t('badBackup')); }
  };
  r.readAsText(f);
}

function route() {
  if (location.hash === '#med' && S.onboarded) { history.replaceState(null, '', location.pathname + location.search); go('hoje'); return; }
  if (location.hash === '#dose' && S.onboarded && S.protocol) { ui.sheet = null; openDose(); }
}

// ---------- início ----------
async function boot() {
  if (isDemo) { const { fillDemo } = await import('./demo.js'); S = fillDemo(S, isDemoTpc); const qlang = new URLSearchParams(location.search).get('lang'); if (qlang) S.lang = qlang; setLang(resolveLang(S.lang)); }
  if (!S.onboarded) ui.draft = newDraft();
  const app = $('#app');
  app.addEventListener('click', onClick);
  app.addEventListener('input', (e) => { if (e.target.dataset && e.target.dataset.f && e.target.type !== 'checkbox' && e.target.tagName !== 'SELECT') readDraftField(e.target); });
  app.addEventListener('change', (e) => { if (e.target.dataset && e.target.dataset.f) readDraftField(e.target); });
  $('#filepick').addEventListener('change', onFile);
  window.addEventListener('hashchange', route);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { invalidate(); if (!ui.sheet && !(document.activeElement && /INPUT|SELECT/.test(document.activeElement.tagName))) render(); } });
  render();
  route();
  registerSw();
}

function registerSw() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const had = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'go') { const h = String(e.data.url || '').split('#')[1]; if (h === 'dose' || h === 'med') { location.hash = '#' + h; route(); } }
  });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
}

boot();
