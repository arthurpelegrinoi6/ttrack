import test from 'node:test';
import assert from 'node:assert/strict';
import { dueNow, ruleHits, validSchedule } from '../src/schedule.js';
import { encryptPayload, b64uEnc, b64uDec, vapidHeader } from '../src/webpush.js';
import { handle, runCron } from '../src/index.js';
import { generateKeyPairSync, webcrypto } from 'node:crypto';

const at = (iso) => Date.parse(iso);
test('dias da semana, fuso de São Paulo', () => {
  const s = { tz: 'America/Sao_Paulo', time: '07:30', rule: { type: 'days', days: [0, 3] } };
  // dom 29 nov 2026 07:31 em SP = 10:31 UTC
  assert.equal(dueNow(s, at('2026-11-29T10:31:00Z')).kind, 'dose');
  assert.equal(dueNow(s, at('2026-11-29T10:36:00Z')), null);   // fora da janela de 5 min
  assert.equal(dueNow(s, at('2026-11-30T10:31:00Z')), null);   // segunda: não é dia
  assert.equal(dueNow(s, at('2026-12-02T10:30:00Z')).kind, 'dose'); // quarta
});
test('a cada N dias a partir de uma data', () => {
  const s = { tz: 'Europe/London', time: '08:00', rule: { type: 'every', n: 3, from: '2026-11-29' } };
  assert.ok(dueNow(s, at('2026-12-02T08:02:00Z')));  // +3
  assert.equal(dueNow(s, at('2026-12-01T08:02:00Z')), null);
  assert.equal(dueNow(s, at('2026-11-26T08:02:00Z')), null); // antes da data inicial
  assert.ok(ruleHits({ type: 'every', n: 1, from: '2026-01-01' }, { y: 2026, m: 5, d: 5 }));
});
test('aviso da noite anterior às 20h', () => {
  const s = { tz: 'America/Sao_Paulo', time: '07:30', eve: true, rule: { type: 'days', days: [3] } };
  assert.equal(dueNow(s, at('2026-12-01T23:01:00Z')).kind, 'eve'); // terça 20:01 SP
  assert.equal(dueNow(s, at('2026-12-02T23:01:00Z')), null);       // quarta 20:01: quinta não é dia
});
test('remédio da TPC: todo dia, do início até o último dia', () => {
  const s = { tz: 'America/Sao_Paulo', time: '09:00', eve: false, kind: 'med', until: '2026-12-10', rule: { type: 'every', n: 1, from: '2026-12-03' } };
  assert.equal(validSchedule(s), true);
  assert.equal(dueNow(s, at('2026-12-02T12:01:00Z')), null);
  assert.equal(dueNow(s, at('2026-12-03T12:01:00Z')).kind, 'med');
  assert.equal(dueNow(s, at('2026-12-10T12:01:00Z')).kind, 'med');
  assert.equal(dueNow(s, at('2026-12-11T12:01:00Z')), null);
  assert.equal(validSchedule({ ...s, kind: 'x' }), false);
  assert.equal(validSchedule({ ...s, until: 'amanhã' }), false);
});
test('agenda inválida é recusada', () => {
  assert.equal(validSchedule({ tz: 'Nada/Existe', time: '07:30', rule: { type: 'days', days: [1] } }), false);
  assert.equal(validSchedule({ tz: 'UTC', time: '25:00', rule: { type: 'days', days: [1] } }), false);
  assert.equal(validSchedule({ tz: 'UTC', time: '07:30', rule: { type: 'days', days: [1] } }), true);
});

// receptor de teste: decifra o que o worker cifrou (RFC 8291)
async function decrypt(body, uaPriv, uaPubRaw, auth) {
  const salt = body.slice(0, 16); const idlen = body[20]; const asPub = body.slice(21, 21 + idlen); const ct = body.slice(21 + idlen);
  const enc = new TextEncoder();
  const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; a.forEach((x) => { o.set(x, i); i += x.length; }); return o; };
  const hk = async (s, ikm, info, n) => new Uint8Array(await webcrypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: s, info }, await webcrypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
  const pub = await webcrypto.subtle.importKey('raw', asPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const secret = new Uint8Array(await webcrypto.subtle.deriveBits({ name: 'ECDH', public: pub }, uaPriv, 256));
  const ikm = await hk(auth, secret, cat(enc.encode('WebPush: info\0'), uaPubRaw, asPub), 32);
  const cek = await hk(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hk(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const pt = new Uint8Array(await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, await webcrypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']), ct));
  return new TextDecoder().decode(pt.slice(0, pt.length - 1));
}
async function fakeSub() {
  const kp = await webcrypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const pub = new Uint8Array(await webcrypto.subtle.exportKey('raw', kp.publicKey));
  const auth = webcrypto.getRandomValues(new Uint8Array(16));
  return { kp, pub, auth, sub: { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: b64uEnc(pub), auth: b64uEnc(auth) } } };
}
test('criptografia do Web Push: ida e volta', async () => {
  const f = await fakeSub();
  const body = await encryptPayload(f.sub, '{"body":"Hora da sua aplicação"}');
  assert.equal(await decrypt(body, f.kp.privateKey, f.pub, f.auth), '{"body":"Hora da sua aplicação"}');
});
test('cabeçalho VAPID é um JWT ES256 verificável', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const j = privateKey.export({ format: 'jwk' });
  const pub = Buffer.concat([Buffer.from([4]), Buffer.from(j.x, 'base64url'), Buffer.from(j.y, 'base64url')]);
  const h = await vapidHeader('https://fcm.googleapis.com/fcm/send/x', { publicKey: b64uEnc(pub), privateKey: j.d, subject: 'mailto:a@b.c' });
  const [, t] = h.match(/t=([^,]+),/); const [hd, bd, sg] = t.split('.');
  const key = await webcrypto.subtle.importKey('raw', pub, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await webcrypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, b64uDec(sg), new TextEncoder().encode(hd + '.' + bd)));
  assert.equal(JSON.parse(Buffer.from(bd, 'base64url')).aud, 'https://fcm.googleapis.com');
});

function kv() {
  const m = new Map();
  return { m, async put(k, v, o) { m.set(k, { v, metadata: o && o.metadata }); }, async get(k) { return m.has(k) ? m.get(k).v : null; }, async delete(k) { m.delete(k); },
    async list() { return { keys: [...m.entries()].map(([name, x]) => ({ name, metadata: x.metadata })), list_complete: true }; } };
}
const ORIGIN = 'https://arthurpelegrinoi6.github.io';
const post = (path, body, origin = ORIGIN) => new Request('https://w.test' + path, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('/subscribe, /update, /unsubscribe e CORS', async () => {
  const env = { SUBS: kv(), ALLOWED_ORIGIN: ORIGIN };
  const f = await fakeSub();
  const body = { id: 'abc123def456ghi789', subscription: f.sub, schedule: { tz: 'America/Sao_Paulo', time: '07:30', rule: { type: 'days', days: [0, 3] }, eve: true }, lang: 'pt' };
  let r = await handle(post('/subscribe', body), env); assert.equal(r.status, 200);
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  const saved = JSON.parse(await env.SUBS.get('sub:abc123def456ghi789'));
  assert.deepEqual(Object.keys(saved).sort(), ['id', 'lang', 'lastSent', 'schedule', 'subscription']); // nada de saúde
  r = await handle(post('/update', { ...body, schedule: { ...body.schedule, time: '08:00' } }), env); assert.equal(r.status, 200);
  assert.equal(JSON.parse(await env.SUBS.get('sub:abc123def456ghi789')).schedule.time, '08:00');
  r = await handle(post('/subscribe', body, 'https://evil.example'), env); assert.equal(r.status, 403);
  r = await handle(post('/subscribe', { ...body, subscription: { ...f.sub, endpoint: 'https://evil.example/x' } }, ORIGIN), env); assert.equal(r.status, 400);
  r = await handle(post('/unsubscribe', { id: body.id }), env); assert.equal(r.status, 200);
  assert.equal(await env.SUBS.get('sub:abc123def456ghi789'), null);
});
test('cron envia 1 vez, texto neutro, e remove inscrição 410', async () => {
  const env = { SUBS: kv(), ALLOWED_ORIGIN: ORIGIN, VAPID_PUBLIC_KEY: 'x', VAPID_PRIVATE_KEY: 'y' };
  const f = await fakeSub();
  const sched = { tz: 'America/Sao_Paulo', time: '07:30', rule: { type: 'days', days: [0] } };
  for (const [id, lang] of [['aaaaaaaaaaaa1', 'pt'], ['bbbbbbbbbbbb2', 'en']]) await handle(post('/subscribe', { id, subscription: f.sub, schedule: sched, lang }), env);
  await handle(post('/subscribe', { id: 'cccccccccccc3', subscription: f.sub, schedule: { ...sched, time: '09:00' }, lang: 'pt' }), env);
  const calls = [];
  const t0 = at('2026-11-29T10:31:00Z');
  let res = await runCron(env, t0, async (s, p) => { calls.push(p.body); return 201; });
  assert.deepEqual(calls.sort(), ['Hora da sua aplicação', 'Time for your dose']);
  assert.equal(res.sent, 2);
  calls.length = 0; await runCron(env, t0 + 60000, async (s, p) => { calls.push(p); return 201; });
  assert.equal(calls.length, 0); // não repete
  assert.ok(!/testosterona|trt/i.test(JSON.stringify(['Hora da sua aplicação', 'Time for your dose'])));
  res = await runCron(env, at('2026-12-06T10:31:00Z'), async () => 410);
  assert.equal(res.removed, 2); assert.equal(await env.SUBS.get('sub:aaaaaaaaaaaa1'), null);
});
