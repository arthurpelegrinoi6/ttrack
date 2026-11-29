// Gera o par de chaves VAPID. Rode uma vez: node scripts/gerar-chaves-vapid.mjs
import { generateKeyPairSync } from 'node:crypto';
const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const j = privateKey.export({ format: 'jwk' });
const b64u = (b) => Buffer.from(b).toString('base64url');
const pub = Buffer.concat([Buffer.from([4]), Buffer.from(j.x, 'base64url'), Buffer.from(j.y, 'base64url')]);
console.log('VAPID_PUBLIC_KEY  (vai no wrangler.toml e no config.js do app):\n' + b64u(pub));
console.log('\nVAPID_PRIVATE_KEY (secret, NUNCA no código):\n' + j.d);
console.log('\nDepois: npx wrangler secret put VAPID_PRIVATE_KEY   (cole a chave privada)');
