import { chromium } from 'playwright';
import fs from 'fs';
const U='http://localhost:8123/';
const b = await chromium.launch();
const errs=[]; let fails=0;
const ok=(c,m)=>{ if(!c){fails++;console.log('FALHA:',m);} else console.log('ok:',m); };
async function mk(w,h,url,opts={}){
  const ctx = await b.newContext({ viewport:{width:w,height:h}, deviceScaleFactor:2, locale:opts.locale||'pt-BR', acceptDownloads:true });
  const p = await ctx.newPage();
  p.on('console',m=>{ if(m.type()==='error') errs.push(m.text())}); p.on('pageerror',e=>errs.push('PAGEERR '+e.message));
  await p.goto(url); await p.waitForTimeout(600); return {ctx,p};
}
const S=(p,n,full=true)=>p.screenshot({path:`prints/${n}.png`,fullPage:full});
// ---- primeira abertura
{
const {ctx,p}=await mk(390,844,U);
await S(p,'01-onb1',false);
await p.click('[data-a="onbNext"]'); await p.waitForTimeout(200);
await p.click('[data-a="onbNext"]'); ok(await p.locator('#toast.show').count()>0,'bloqueia protocolo vazio');
await p.fill('[data-f="conc"]','200'); await p.fill('[data-f="doseMg"]','60');
ok((await p.textContent('#mlPrev')).includes('0,30'),'mL calculado 0,30');
await p.selectOption('[data-f="ester"]','other'); ok(await p.locator('[data-f="halfLife"]').count()==1,'campo meia-vida em Outro'); await p.selectOption('[data-f="ester"]','cypionate');
await S(p,'02-onb2',false);
await p.click('[data-a="onbNext"]'); await p.waitForTimeout(200);
await S(p,'03-onb3',false);
await p.click('[data-a="onbNext"]'); await p.waitForTimeout(200);
await p.fill('[data-f="bTotal"]','290'); await p.fill('[data-f="bMin"]','600'); await p.fill('[data-f="bMax"]','900');
await S(p,'04-onb4',false);
await p.click('button.btn.ice[data-a="onbFinish"]'); await p.waitForTimeout(400);
await S(p,'05-hoje-1dose');
ok((await p.textContent('.hero-num')).includes('% DO PICO')||(await p.textContent('.hero-num')).toLowerCase().includes('% do pico'),'sem exame mostra % do pico');
for (const m of ['energy','libido','mood','sleep']) await p.click(`[data-a="checkin"][data-m=${m}][data-v="4"]`);
ok(await p.locator('.seg.on').count()==16,'check-in 4x4');
await p.click('.due, [data-a="openDose"]'); await p.waitForTimeout(300);
await S(p,'06-dose',false);
ok((await p.textContent('#mlBig'))=='0,30','dose 0,30 mL');
await p.click('[data-a="moreDose"]'); await p.fill('[data-f="d.mg"]','50'); ok((await p.textContent('#mlBig'))=='0,25','dose alterada 0,25');
await p.click('[data-a="applied"]'); await p.waitForTimeout(300);
await p.click('[data-a="tab"][data-tab="doses"]'); await p.waitForTimeout(300); await S(p,'07-doses');
ok(await p.locator('.hist').count()==2,'2 doses no histórico');
await p.click('.hist >> nth=0'); await p.waitForTimeout(200); await S(p,'08-dose-edit',false); await p.click('.sheet-h [data-a="closeSheet"]');
await p.click('[data-a="tab"][data-tab="exames"]'); await p.click('[data-a="newExam"]'); await p.waitForTimeout(200);
await p.fill('[data-f="x.total.v"]','650'); await p.fill('[data-f="x.total.min"]','264'); await p.fill('[data-f="x.total.max"]','916');
await p.fill('[data-f="x.hct.v"]','47,5'); await S(p,'09-exam-form',false);
await p.click('[data-a="saveExam"]'); await p.waitForTimeout(300); await S(p,'10-exames');
await p.click('[data-a="tab"][data-tab="hoje"]'); await p.waitForTimeout(300);
const hn=await p.textContent('.hero-num'); ok(/6[0-9]{2}|[0-9]{3}/.test(hn)&&!hn.includes('%'),'curva calibrada mostra número: '+hn.trim()); await S(p,'11-hoje-calibrado');
// Você
await p.click('[data-a="tab"][data-tab="voce"]'); await p.waitForTimeout(200); await S(p,'12-voce');
await p.click('[data-a="sheet"][data-s="lang"]'); await p.click('[data-a="setLang"][data-v="en"]'); await p.waitForTimeout(200);
ok((await p.textContent('.set-row >> nth=0')).includes('Report'),'inglês');
await p.click('[data-a="sheet"][data-s="unit"]'); await p.click('[data-a="unitPick"][data-v="nmol"]'); await p.waitForTimeout(200);
await S(p,'13-voce-en-nmol');
await p.click('[data-a="tab"][data-tab="exames"]'); await S(p,'14-exames-en-nmol');
ok((await p.textContent('.num-l')).includes('22.5'),'650 ng/dL = 22.5 nmol/L: '+await p.textContent('.num-l'));
await p.click('[data-a="tab"][data-tab="voce"]'); await p.click('[data-a="sheet"][data-s="backup"]');
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('[data-a="export"]')]);
await dl.saveAs('prints/_backup.json'); const j=JSON.parse(fs.readFileSync('prints/_backup.json','utf8')); ok(j.data.doses.length==2&&j.app=='ttrack','export .json');
await p.click('[data-a="sheet"][data-s="erase"]'); await S(p,'15-erase',false); await p.click('[data-a="eraseGo"]'); await p.waitForTimeout(300);
ok(await p.locator('.onb1').count()==1,'apagar tudo volta ao início');
await p.setInputFiles('#filepick','prints/_backup.json'); await p.waitForTimeout(300);
await p.evaluate(()=>0);
// restaurar via tela Você após restaurar: precisa onboarding; testa com demo abaixo
await ctx.close();
}
// ---- restaurar
{
const {ctx,p}=await mk(390,844,U+'?demo=1');
await p.click('[data-a="tab"][data-tab="voce"]'); await p.click('[data-a="sheet"][data-s="backup"]');
await p.setInputFiles('#filepick','prints/_backup.json'); await p.waitForTimeout(300);
ok((await p.textContent('.sheet h2')).includes('Restaurar'),'restaurar abre confirmação'); await S(p,'16-restore',false);
await p.click('[data-a="restoreGo"]'); await p.waitForTimeout(300);
ok(await p.locator('.hero').count()==1,'restaurado');
await p.setInputFiles('#filepick',{name:'x.json',mimeType:'application/json',buffer:Buffer.from('{"a":1}')}); await p.waitForTimeout(300);
ctx.close();
}
// ---- demo: todas as telas, celular e desktop
for (const [w,h,tag] of [[390,844,'m'],[1440,900,'d']]) {
const {ctx,p}=await mk(w,h,U+'?demo=1');
await S(p,`20-${tag}-demo-hoje`);
for (const t of ['doses','exames','voce']) { await p.click(`[data-a="tab"][data-tab=${t}]`); await p.waitForTimeout(250); await S(p,`2${t=='doses'?1:t=='exames'?2:3}-${tag}-demo-${t}`); }
await p.click('[data-a="tab"][data-tab="hoje"]'); await p.click('[data-a="openDose"]'); await p.waitForTimeout(250); await S(p,`24-${tag}-demo-dose`,false);
await p.click('[data-a="closeDose"]');
await p.click('[data-a="tab"][data-tab="voce"]'); await p.click('[data-a="report"]'); await p.waitForTimeout(300); await S(p,`25-${tag}-demo-relatorio`);
if(tag=='m'){ await p.emulateMedia({media:'print'}); await p.pdf({path:'prints/relatorio.pdf',format:'A4'}); }
await ctx.close();
}
// ---- inglês do aparelho
{ const {ctx,p}=await mk(390,844,U+'?demo=1',{locale:'en-US'}); ok((await p.textContent('.tab >> nth=0')).includes('Today'),'idioma do aparelho en'); await S(p,'26-en-hoje'); await ctx.close(); }
// ---- deep link e offline
{ const {ctx,p}=await mk(390,844,U+'?demo=1#dose'); ok(await p.locator('.dose-screen').count()==1,'#dose abre Hora da dose'); await ctx.close(); }
console.log('ERROS CONSOLE:',errs.filter(e=>!e.includes('favicon')));
console.log('falhas:',fails);
await b.close();
