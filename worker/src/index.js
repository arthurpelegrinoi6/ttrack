// T-Track: servidor de avisos. Guarda só inscrição Web Push + agenda + idioma. Nada de saúde (sem dose, éster ou exame).
import { dueNow, validSchedule, TEXTS } from './schedule.js';
import { sendPush } from './webpush.js';

const PUSH_HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com', 'push.apple.com', 'notify.windows.com', 'push.services.mozilla.com'];
const hostOk = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && PUSH_HOSTS.some((h) => x.hostname === h || x.hostname.endsWith('.' + h)); } catch (e) { return false; } };
const idOk = (id) => typeof id === 'string' && /^[a-z0-9]{12,64}$/.test(id);
const subKey = (id) => 'sub:' + id;

function cors(env, req) {
  const allowed = env.ALLOWED_ORIGIN || 'https://arthurpelegrinoi6.github.io';
  const h = { 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
  if (req.headers.get('Origin') === allowed) h['Access-Control-Allow-Origin'] = allowed;
  return h;
}
const json = (env, req, obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...cors(env, req) } });

async function readBody(req) {
  const text = await req.text();
  if (text.length > 8192) throw new Error('grande');
  return JSON.parse(text);
}
const meta = (rec) => ({ t: rec.schedule.time, tz: rec.schedule.tz });

export async function handle(req, env) {
  const url = new URL(req.url);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env, req) });
  if (req.method !== 'POST') return json(env, req, { error: 'metodo' }, 405);
  const origin = req.headers.get('Origin');
  if (origin !== (env.ALLOWED_ORIGIN || 'https://arthurpelegrinoi6.github.io')) return json(env, req, { error: 'origem' }, 403);
  let b;
  try { b = await readBody(req); } catch (e) { return json(env, req, { error: 'corpo' }, 400); }
  if (!idOk(b.id)) return json(env, req, { error: 'id' }, 400);
  const lang = b.lang === 'pt' ? 'pt' : 'en';

  if (url.pathname === '/subscribe') {
    const s = b.subscription;
    if (!s || !hostOk(s.endpoint) || !s.keys || typeof s.keys.p256dh !== 'string' || typeof s.keys.auth !== 'string') return json(env, req, { error: 'inscricao' }, 400);
    if (!validSchedule(b.schedule)) return json(env, req, { error: 'agenda' }, 400);
    const rec = { id: b.id, subscription: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, schedule: b.schedule, lang, lastSent: null };
    await env.SUBS.put(subKey(b.id), JSON.stringify(rec), { metadata: meta(rec) });
    return json(env, req, { ok: true });
  }
  if (url.pathname === '/update') {
    if (!validSchedule(b.schedule)) return json(env, req, { error: 'agenda' }, 400);
    const raw = await env.SUBS.get(subKey(b.id));
    if (!raw) return json(env, req, { error: 'nao-encontrado' }, 404);
    const rec = JSON.parse(raw);
    rec.schedule = b.schedule; rec.lang = lang;
    await env.SUBS.put(subKey(b.id), JSON.stringify(rec), { metadata: meta(rec) });
    return json(env, req, { ok: true });
  }
  if (url.pathname === '/unsubscribe') {
    await env.SUBS.delete(subKey(b.id));
    return json(env, req, { ok: true });
  }
  return json(env, req, { error: 'rota' }, 404);
}

// cron: a cada 5 min, vê quem tem aviso agora
export async function runCron(env, nowMs = Date.now(), send = sendPush) {
  const vapid = { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT || 'mailto:avisos@example.com' };
  let cursor, sent = 0, removed = 0;
  do {
    const page = await env.SUBS.list({ prefix: 'sub:', cursor });
    cursor = page.list_complete ? undefined : page.cursor;
    const cand = [];
    for (const k of page.keys) {
      const m = k.metadata;
      if (m && m.t && m.tz) { // filtra pelo horário sem ler o valor
        const probe = dueNow({ tz: m.tz, time: m.t, eve: true, rule: { type: 'days', days: [0, 1, 2, 3, 4, 5, 6] } }, nowMs);
        if (!probe) continue;
      }
      cand.push(k.name);
    }
    for (let i = 0; i < cand.length; i += 25) {
      await Promise.all(cand.slice(i, i + 25).map(async (name) => {
        const raw = await env.SUBS.get(name);
        if (!raw) return;
        const rec = JSON.parse(raw);
        const due = dueNow(rec.schedule, nowMs);
        if (!due || rec.lastSent === due.key) return;
        const text = TEXTS[rec.lang] || TEXTS.en;
        let status;
        try { status = await send(rec.subscription, { title: 'T-Track', body: text[due.kind], tag: 'dose', url: due.kind === 'med' ? './#med' : './#dose' }, vapid); } catch (e) { status = 0; }
        if (status === 404 || status === 410) { await env.SUBS.delete(name); removed++; return; }
        if (status >= 200 && status < 300) { rec.lastSent = due.key; await env.SUBS.put(name, JSON.stringify(rec), { metadata: meta(rec) }); sent++; }
      }));
    }
  } while (cursor);
  return { sent, removed };
}

export default {
  fetch: (req, env) => handle(req, env),
  scheduled: (event, env, ctx) => { ctx.waitUntil(runCron(env)); },
};
