// Confere o app publicado (versão no ar) no celular e no computador: node no-ar.mjs
import { chromium } from 'playwright';
const U = 'https://arthurpelegrinoi6.github.io/ttrack/';
const b = await chromium.launch(); const errs = [];
for (const [w, h, tag] of [[390, 844, 'm'], [1440, 900, 'd']]) {
  for (const [q, n] of [['?demo=1&tpc=1', 'tpc'], ['?demo=1', 'trt'], ['', 'inicio']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, locale: 'pt-BR' }); const p = await ctx.newPage();
    p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
    await p.goto(U + q); await p.waitForTimeout(1500);
    console.log(tag, n, '| vaza:', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), '|', q ? (await p.textContent('.hero-date')) + ' ' + (await p.textContent('.hero-num')) : await p.textContent('.o1-b h1'));
    await p.screenshot({ path: `prints/noar-${tag}-${n}.png` });
    if (n === 'tpc') { await p.locator('.weeks').scrollIntoViewIfNeeded(); await p.evaluate(() => scrollTo(0, document.querySelector('.warns').offsetTop - 60)); await p.waitForTimeout(200); await p.screenshot({ path: `prints/noar-${tag}-tpc2.png` }); }
    await ctx.close();
  }
}
console.log('ERROS CONSOLE:', errs); await b.close();
