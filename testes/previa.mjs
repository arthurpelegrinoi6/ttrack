// Confere a cópia da prévia antes de subir no Artefato. Servir a pasta da prévia em :8124 e rodar: node previa.mjs
import { chromium } from 'playwright';

const b = await chromium.launch();
const errs = [];
for (const [w, h, tag] of [[390, 844, 'm'], [1440, 900, 'd']]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: 'pt-BR' });
  const p = await ctx.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errs.push(tag + ' ' + m.text()); });
  p.on('pageerror', (e) => errs.push(tag + ' PAGEERR ' + e.message));
  await p.goto('http://localhost:8124/');
  await p.waitForTimeout(700);
  console.log(tag, '|', await p.textContent('.hero-date'), '|', (await p.textContent('.hero-num')).trim());
  await p.screenshot({ path: `prints/previa-${tag}.png` });
  await ctx.close();
}
console.log('ERROS CONSOLE:', errs);
await b.close();
