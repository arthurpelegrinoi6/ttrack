# T-Track (V1)

App web instalável (PWA) em HTML, CSS e JS puro, sem framework. Dados só no aparelho (localStorage). Sem login.

## Rodar
    python3 -m http.server 8123      # na pasta do app, depois abra http://localhost:8123
    http://localhost:8123/?demo=1    # modo demonstração (dados de exemplo; use &lang=en para inglês)

No iPhone: abrir o endereço no Safari, Compartilhar, Adicionar à Tela de Início.

## No ar
- App: https://arthurpelegrinoi6.github.io/ttrack/ (GitHub Pages: push na `main` = produção)
- Avisos: https://ttrack-avisos.ttrack-app.workers.dev (Cloudflare Worker, ver `worker/README.md`)
- Documentação completa do projeto (decisões, passo a passo, histórico de versões): `~/Documents/TTrack/docs/06-app-v1.md`

## Publicar um ajuste
1. Prévia: `scripts/montar-previa.sh <pasta>` e publicar no mesmo artefato; esperar o "aprovado".
2. Subir `VERSAO` no `sw.js`.
3. Commit e push; conferir no ar em 390 px e 1440 px.

## Aviso de teste
    cd worker && node scripts/aviso-teste.mjs   # manda um aviso agora para os aparelhos inscritos

## Estrutura
- `index.html`, `styles.css`, `js/app.js` (telas), `js/pk.js` (curva e agenda), `js/i18n.js` (PT/EN), `js/store.js` (dados e cópia), `js/demo.js`
- `sw.js`: service worker (rede primeiro, cópia offline, avisos). **Suba `VERSAO` a cada publicação.**
- `config.js`: `PUSH_API` e `VAPID_PUBLIC_KEY` (vazios = app sem avisos, o botão nem aparece)
- `worker/`: servidor de avisos (Cloudflare Worker), ver `worker/README.md`
- `scripts/montar-previa.sh`: monta a cópia do app para a prévia do Artefato
- `testes/`: `e2e.mjs` (Playwright, prints em `testes/prints/`) e `icones.mjs` (gera os PNG dos ícones)

## Curva estimada (como funciona)
Modelo de 1 compartimento com absorção (Bateman), somando todas as doses registradas:
`C(t) = dose * ka/(ka-ke) * (exp(-ke t) - exp(-ka t))`, com `ke = ln2 / meia-vida` e `ka = ln2 / absorção`.

| Éster | Meia-vida aparente | Absorção |
|---|---|---|
| Propionato | 0,8 dia | 0,35 dia |
| Enantato | 4,5 dias | 0,8 dia |
| Cipionato | 8 dias | 1,0 dia |
| Undecanoato | 33,9 dias | 2,0 dias |
| Outro | informada pela pessoa | clamp(meia-vida/8, 0,3 a 2) |

- Serve só para a **forma** da curva. Com exame de testosterona total registrado, a escala é ajustada para bater com o exame mais recente (suposição: coleta às 08:00 do dia). Sem exame, o app mostra "% do pico" e "Registre um exame para ver o número". O baseline sozinho não calibra (seria chute).
- Antes da primeira dose registrada, assume que a pessoa já aplicava no mesmo ritmo (estado estável), salvo se marcar "primeira aplicação".
- Nunca recomenda dose: mL = mg / (mg/mL) é só conversão de unidade.
- Unidade: 1 nmol/L = 28,84 ng/dL. Tudo é guardado em ng/dL.

## Cópia de segurança
Você, Cópia de segurança: exporta `.json` e restaura. "Apagar tudo" pede confirmação na própria tela.

## Ícones
`icons/icon.svg` (opção A). PNG: `cd testes && node icones.mjs`.
