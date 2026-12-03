#!/bin/bash
# Monta a cópia do app usada na prévia do Artefato (sempre o MESMO link:
# https://claude.ai/artifact/KF6AT3pkqHqJjKdbNB4BnP).
# Diferenças em relação ao app: modo demonstração ligado (link com #inicio abre a primeira abertura) e index.html sem
# doctype (o Artefato monta o esqueleto da página). Service worker e avisos não
# funcionam dentro do Artefato; isso só se testa no app instalado.
# Uso: scripts/montar-previa.sh [pasta de saída]   (padrão: /tmp/ttrack-previa)
set -e
APP="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-/tmp/ttrack-previa}"
rm -rf "$OUT"; mkdir -p "$OUT"
cd "$APP"; cp -R js fonts icons img styles.css config.js manifest.webmanifest "$OUT/"
cd "$OUT"
# Modo demonstração ligado, menos com #inicio no fim do link (mostra a primeira abertura, vazia).
sed -i '' "s#^export const isDemo = .*#export const isDemo = location.hash !== '\\#inicio';#" js/store.js
sed -i '' "s#new URLSearchParams(location.search).get('lang')#null#" js/app.js
# PREVIA_TPC=1 abre a prévia já no modo TPC (semana 3 de 6).
if [ "$PREVIA_TPC" = "1" ]; then sed -i '' "s#^export const isDemoTpc = .*#export const isDemoTpc = true;#" js/store.js; fi
cat > index.html <<'HTML'
<title>T-Track</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="styles.css">
<div id="app" class="app" aria-live="polite"></div>
<div id="toast" class="toast" role="status" aria-live="polite"></div>
<input type="file" id="filepick" accept="application/json,.json" hidden>
<script src="config.js"></script>
<script type="module" src="js/app.js"></script>
HTML
echo "Prévia montada em $OUT. Publicar index.html com root=$OUT e os demais arquivos em files."
