// Manda UM aviso de teste agora para todos os aparelhos inscritos (hoje: só o Arthur).
// Uso (na pasta worker/):  node scripts/aviso-teste.mjs
// Precisa: login da Cloudflare (npx wrangler login) e ~/.config/ttrack/vapid.txt (chaves).
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { sendPush } from '../src/webpush.js';

const KV = '72ef143bd6b6495d9a6b5eb82af6e286';
const lines = readFileSync(homedir() + '/.config/ttrack/vapid.txt', 'utf8').split('\n');
const vapid = { publicKey: lines[1].trim(), privateKey: lines[4].trim(), subject: 'https://arthurpelegrinoi6.github.io/ttrack/' };
const run = (c) => execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const keys = JSON.parse(run(`npx wrangler kv key list --namespace-id ${KV} --prefix sub: --remote`));
if (!keys.length) { console.log('Nenhum aparelho inscrito. Ative os avisos em Você no app instalado.'); process.exit(0); }
for (const k of keys) {
  const rec = JSON.parse(run(`npx wrangler kv key get "${k.name}" --namespace-id ${KV} --remote`));
  const body = rec.lang === 'pt' ? 'Aviso de teste. Se chegou, está funcionando.' : 'Test reminder. If you see this, it works.';
  const status = await sendPush(rec.subscription, { title: 'T-Track', body, tag: 'teste', url: './#dose' }, vapid);
  console.log(k.name, '→', status, status >= 200 && status < 300 ? 'enviado' : 'FALHOU');
}
