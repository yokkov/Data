#!/usr/bin/env bash
# Construit le site GitHub Pages dans _site/ :
#   /           l'annuaire (annuaire/)
#   /bonplans/  le tableau de bord des bons plans (tableau/) et annonces.json,
#               le journal écrit par le bot (.state/annonces.json) s'il existe.
# Utilisé par .github/workflows/pages.yml et alertes.yml.
set -euo pipefail
cd "$(dirname "$0")/.."

rm -rf _site
mkdir -p _site/bonplans
cp -r annuaire/index.html annuaire/css annuaire/js _site/

(cd tableau && npm ci --no-audit --no-fund && npm run build)
cp -r tableau/dist/. _site/bonplans/

if [ -f .state/annonces.json ]; then
  cp .state/annonces.json _site/bonplans/annonces.json
else
  echo "Pas encore de .state/annonces.json : le tableau de bord sera vide."
fi
touch _site/.nojekyll
