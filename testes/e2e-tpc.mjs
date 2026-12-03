// Modo TPC de ponta a ponta. Servir a pasta do app em :8123 e rodar, dentro de testes/: node e2e-tpc.mjs
import { chromium } from 'playwright';

const U = 'http://localhost:8123/';
const b = await chromium.launch();
const errs = [];
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ok:' : 'FALHA:', m); };

async function mk(w, h, url, locale = 'pt-BR') {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1.5, locale, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
  await p.goto(url);
  await p.waitForTimeout(600);
  return { ctx, p };
}
const shot = (p, n, full = true) => p.screenshot({ path: `prints/tpc-${n}.png`, fullPage: full });
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const day = (n) => {
  const d = new Date(); d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ---- ligar e desligar a partir do app normal
{
  const { p, ctx } = await mk(390, 844, U + '?demo=1');
  ok(await p.locator('.curve').count() === 1, 'sem TPC, Hoje continua com a curva');
  await p.click('[data-a="tab"][data-tab="voce"]');
  await p.click('[data-s="tpc"]');
  await p.waitForTimeout(350);
  await p.click('[data-a="saveTpc"]');
  ok(await p.locator('.sheet').count() === 1, 'não liga sem escolher remédio');
  await p.click('[data-a="tpcMed"][data-v="clomiphene"]');
  await p.click('[data-a="tpcMed"][data-v="other"]');
  await p.fill('[data-f="t.other"]', 'hCG');
  await p.click('[data-a="tpcWk"][data-v="1"]');
  await p.click('[data-a="tpcWk"][data-v="1"]');
  ok((await p.textContent('.stepper b')).includes('8'), 'escolhe 8 semanas');
  ok(await p.inputValue('[data-f="t.other"]') === 'hCG', 'nome do remédio não some ao mudar as semanas');
  await p.fill('[data-f="t.last"]', day(0));
  await p.click('[data-a="saveTpc"]');
  ok(await p.locator('.sheet').count() === 1, 'última aplicação precisa ser antes do início');
  await p.fill('[data-f="t.last"]', day(-20));
  await shot(p, 'form', false);
  await p.click('[data-a="saveTpc"]');
  await p.waitForTimeout(300);
  ok((await p.textContent('.hero-date')).includes('semana 1 de 8'), 'Hoje mostra semana 1 de 8');
  ok(await p.locator('.weeks li').count() === 8, 'lista com 8 semanas');
  await p.click('[data-a="tab"][data-tab="voce"]');
  await p.click('[data-s="tpc"]');
  await p.click('[data-s="tpcStop"]');
  await p.waitForTimeout(300);
  await shot(p, 'desligar', false);
  await p.click('[data-a="tpcStopGo"]');
  await p.waitForTimeout(200);
  ok(await p.locator('.curve').count() === 1, 'desligar volta à curva');
  await ctx.close();
}

// ---- exemplo em TPC, celular e computador
for (const [w, h, tag] of [[390, 844, 'm'], [1440, 900, 'd']]) {
  const { p, ctx } = await mk(w, h, U + '?demo=1&tpc=1');
  await shot(p, tag + '-hoje');
  ok(await overflow(p) <= 0, tag + ': nada vaza da tela');
  ok((await p.textContent('.hero-date')).includes('semana 3 de 6'), tag + ': semana 3 de 6');
  await p.click('[data-a="tpcTake"]');
  ok((await p.textContent('.med-f')).startsWith('16 de 17'), tag + ': Tomei conta o dia (' + await p.textContent('.med-f span') + ')');
  await p.locator('.med').screenshot({ path: `prints/tpc-${tag}-tomado.png` });
  for (const k of ['doses', 'exames', 'voce']) {
    await p.click(`[data-a="tab"][data-tab=${k}]`);
    await p.waitForTimeout(150);
    await shot(p, tag + '-' + k);
  }
  await p.click('[data-a="report"]');
  await p.waitForTimeout(150);
  ok((await p.textContent('.rep-doc')).toLowerCase().includes('clomifeno'), tag + ': relatório cita a TPC');
  await p.click('[data-a="closeReport"]');
  await p.click('[data-a="tab"][data-tab="hoje"]');
  const before = (await p.textContent('.num-range')).trim();
  await p.click('[data-a="newExam"]');
  await p.fill('[data-f="x.total.v"]', '220');
  await p.click('[data-a="saveExam"]');
  await p.waitForTimeout(200);
  const after = (await p.textContent('.num-range')).trim();
  ok(before !== after, tag + ': exame de 220 ajusta a faixa (' + before + ' → ' + after + ')');
  await shot(p, tag + '-hoje-exame', false);
  await ctx.close();
}

// ---- tela estreita, inglês e nmol/L
{
  const { p, ctx } = await mk(320, 640, U + '?demo=1&tpc=1', 'en-US');
  await shot(p, 'en-320');
  ok(await overflow(p) <= 0, '320 px: nada vaza da tela');
  const fits = () => p.evaluate(() => document.querySelector('.hero-num .num-unit').getBoundingClientRect().right <= innerWidth);
  ok(await fits(), '320 px: faixa e unidade cabem');
  await p.click('[data-a="tab"][data-tab="voce"]');
  await p.click('[data-s="unit"]');
  await p.click('[data-a="unitPick"][data-v="nmol"]');
  await p.click('[data-a="tab"][data-tab="hoje"]');
  await p.waitForTimeout(150);
  ok(await fits(), '320 px em nmol/L: faixa e unidade cabem');
  await shot(p, 'en-320-nmol', false);
  await ctx.close();
}

console.log('ERROS CONSOLE:', errs);
console.log('falhas:', fails);
await b.close();
process.exitCode = fails ? 1 : 0;
