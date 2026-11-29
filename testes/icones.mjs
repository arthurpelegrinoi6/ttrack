import { chromium } from 'playwright';
import fs from 'fs';
const exe = process.env.CHROME || undefined;
const b = await chromium.launch(exe?{executablePath:exe}:{});
const out = '../icons/';
async function render(svgFile, size, name){
  const svg = fs.readFileSync(svgFile,'utf8');
  const p = await b.newPage({viewport:{width:size,height:size}});
  await p.setContent(`<body style="margin:0;background:transparent">${svg.replace('<svg ',`<svg width="${size}" height="${size}" `)}</body>`);
  await p.screenshot({path: out+name, omitBackground:true});
  await p.close();
}
await render('../icons/icon.svg',192,'icon-192.png');
await render('../icons/icon.svg',512,'icon-512.png');
await render('../icons/maskable.svg',512,'icon-maskable-512.png');
// apple touch: sem cantos arredondados (iOS arredonda)
await render('../icons/maskable.svg',180,'apple-touch-icon.png');
await b.close();
