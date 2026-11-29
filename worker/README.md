# Servidor de avisos do T-Track

Cloudflare Worker + KV + Cron a cada 5 min. Guarda só: inscrição Web Push, agenda (fuso, horário, regra de dias) e idioma. Nada de dose, éster ou exame.

Endpoints (POST, só da origem `ALLOWED_ORIGIN`): `/subscribe`, `/update`, `/unsubscribe`.

## Deploy
    cd worker && npm install
    npm run vapid                              # gera as chaves; guarde a privada
    npx wrangler kv namespace create SUBS      # copie o id para wrangler.toml
    # em wrangler.toml: id do KV, VAPID_PUBLIC_KEY, VAPID_SUBJECT (mailto: seu), ALLOWED_ORIGIN
    npx wrangler secret put VAPID_PRIVATE_KEY  # cole a chave privada
    npx wrangler deploy
Depois, no app: `config.js` com `PUSH_API` (endereço do worker) e `VAPID_PUBLIC_KEY`, e suba `VERSAO` no `sw.js`.

## Testes
    npm test          # regra de agenda, criptografia Web Push (ida e volta), VAPID, endpoints, cron
    npx wrangler dev  # roda local
Limite conhecido: o cron lista as chaves do KV a cada 5 min (filtra pelo horário nos metadados). Serve para milhares de inscrições; acima disso, indexar por horário.
