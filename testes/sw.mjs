import { chromium } from 'playwright';
const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:390,height:844}}); const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8123/?demo=1'); await p.waitForTimeout(1500);
console.log('sw ativo:',await p.evaluate(async()=>!!(await navigator.serviceWorker.ready).active));
await ctx.setOffline(true); await p.reload(); await p.waitForTimeout(800);
console.log('offline abre o app:',await p.locator('.hero').count()==1, errs);
await b.close();
