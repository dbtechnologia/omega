#!/bin/sh
# Omega OS — builds the self-contained, offline single file (index.html) from src/.
# Layout: head (meta, inline icon) · styles (by file) · body markup · one script (by module).
# Edit modules in src/ and rerun this; the output index.html is what the repo serves.
cd "$(dirname "$0")"
OUT=index.html
CSS="style themes"
JS="core perf i18n1 i18n2 manual i18n3 i18n4 i18n5 i18n6 i18n7 i18n8 i18n9 i18n10 i18n11 i18n12 i18n13 i18n14 i18n15 i18n16 i18n17 i18n18 i18n19 i18n20 parsers webparse osint intel layers lens geodata geo vault analysis os charts apps1 apps2 apps3 apps4 apps5 apps6 cases assist labs support xref spot translate transcribe sensitive media conclude reportx vision catalog extract voices auto speech weblab restore previews wlplus intelhub system shell tm guide ux autosave main"
{
cat src/skel/head.html
for f in $CSS; do printf '/* ══════════ %s.css ══════════ */\n' "$f"; cat "src/$f.css"; printf '\n'; done
cat src/skel/body.html
for f in $JS; do printf '/* ══════════ module: %s ══════════ */\n' "$f"; cat "src/$f.js"; printf '\n'; done
cat src/skel/foot.html
} > "$OUT"
echo built $(wc -c < "$OUT") bytes
