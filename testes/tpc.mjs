// Testes do cálculo do modo TPC: node testes/tpc.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tpc-'));
fs.writeFileSync(dir + '/package.json', '{"type":"module"}');
for (const f of ['pk.js', 'tpc.js']) fs.copyFileSync(new URL('../js/' + f, import.meta.url), dir + '/' + f);
const { DAY, ymd, addDays, dayStart } = await import(pathToFileURL(dir + '/pk.js'));
const { tpcModel, tpcProgress, tpcWeeks, roundRange } = await import(pathToFileURL(dir + '/tpc.js'));
const now = new Date(2026, 11, 3, 12).getTime();
const day = (n) => ymd(addDays(dayStart(now), n));
const mk = (o = {}) => ({ protocol: { ester: 'cypionate', conc: 200, doseMg: 100, freq: { type: 'days', days: [4] }, time: '08:00', ...o.p },
  baseline: { total: o.b || null }, doses: [], exams: o.exams || [], tpc: { meds: ['clomiphene'], start: day(-14), weeks: 6, last: day(-28), time: '09:00', taken: {}, ...o.t } });
const show = (name, S) => { const m = tpcModel(S, now); console.log(name, '| acaba', ((m.clear - m.last) / DAY).toFixed(0) + 'd'); tpcWeeks(S.tpc, m).forEach((w) => console.log('  sem', w.n, w.phase, roundRange(w.range).join('–'))); return m; };
show('cipionato 100/sem', mk());
show('cipionato 100/sem, TPC 12 sem', mk({ t: { weeks: 12 } }));
show('enantato 500/sem, TPC no dia 14', mk({ p: { ester: 'enanthate', doseMg: 500 }, t: { last: day(-14), start: day(0), weeks: 8 } }));
show('sem dose, propionato', mk({ p: { ester: 'propionate', doseMg: null, freq: { type: 'every', n: 2 } }, t: { last: day(-14), start: day(-10) } }));
show('Nebido', mk({ p: { ester: 'undecanoate', doseMg: 1000, freq: { type: 'every', n: 84 } }, t: { last: day(-30), start: day(-7), weeks: 12 } }));
const c = show('com exame 220 há 3 dias', mk({ exams: [{ date: day(-3), total: { v: 220 } }] }));
const [lo, hi] = c.range(now - 3 * DAY); assert.ok(lo < 220 && hi > 220 && hi - lo < 80, 'o exame estreita a faixa');
const good = tpcModel(mk({ exams: [{ date: day(-1), total: { v: 600 } }] }), now); assert.equal(good.phase(now), 'settle');
for (const S of [mk(), mk({ b: 290 }), mk({ p: { ester: 'blend' } })]) { const m = tpcModel(S, now); for (let d = -28; d < 300; d++) { const r = m.range(now + d * DAY); assert.ok(isFinite(r[0]) && r[0] > 0 && r[1] >= r[0]); } }
assert.equal(tpcProgress(mk().tpc, now).week, 3); assert.equal(tpcProgress(mk({ t: { start: day(0) } }).tpc, now).week, 1);
assert.equal(tpcProgress(mk({ t: { start: day(-41) } }).tpc, now).done, false); assert.equal(tpcProgress(mk({ t: { start: day(-42) } }).tpc, now).done, true);
assert.equal(tpcProgress(mk({ t: { start: day(2) } }).tpc, now).pending, true);
console.log('tudo certo');
