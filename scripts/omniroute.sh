#!/usr/bin/env bash
# Démarre OmniRoute (passerelle IA) dans un conteneur Docker, le temps d'un job
# GitHub Actions, puis attend qu'il réponde. Le bot l'appelle ensuite sur
# http://127.0.0.1:${OMNIROUTE_PORT}, au format API Messages d'Anthropic.
#
# Entrée : OMNIROUTE_ENV, lignes NOM=valeur avec les clés des fournisseurs
# (ex. ANTHROPIC_API_KEY=…, GROQ_API_KEY=…), lu depuis un secret GitHub.
# Aucune valeur n'est jamais affichée.
set -euo pipefail

IMAGE="${OMNIROUTE_IMAGE:-diegosouzapw/omniroute:3.8.55}"
PORT="${OMNIROUTE_PORT:-20128}"
WAIT_SECONDS="${OMNIROUTE_WAIT_SECONDS:-90}"
CONTAINER_PORT=20128
ENV_FILE="${RUNNER_TEMP:-/tmp}/omniroute.env"
# Réglages fixés par ce script : un secret ne doit pas pouvoir les changer.
RESERVED_NAMES=" REQUIRE_API_KEY OMNIROUTE_HEADLESS OMNIROUTE_PROVIDER_ENV_KEYS PORT \
JWT_SECRET API_KEY_SECRET STORAGE_ENCRYPTION_KEY INITIAL_PASSWORD "

fail() {
  echo "OmniRoute : $*" >&2
  exit 1
}

random_secret() {
  openssl rand -hex 32
}

write_env_file() {
  local line_number=0 line name
  umask 077
  : > "$ENV_FILE"
  while IFS= read -r line || [ -n "$line" ]; do
    line_number=$((line_number + 1))
    line="${line%$'\r'}"
    [[ -z "${line// }" || "$line" == \#* ]] && continue
    [[ "$line" =~ ^[A-Z][A-Z0-9_]*=.+$ ]] \
      || fail "ligne ${line_number} du secret OMNIROUTE_ENV invalide (format attendu : NOM=valeur)"
    name="${line%%=*}"
    [[ "$RESERVED_NAMES" == *" $name "* ]] \
      && fail "${name} est réglé par le script et ne peut pas venir d'OMNIROUTE_ENV"
    printf '%s\n' "$line" >> "$ENV_FILE"
  done <<< "${OMNIROUTE_ENV:-}"

  # Base SQLite jetable (une par passage) : ces secrets n'ont pas à être conservés.
  {
    echo "JWT_SECRET=$(random_secret)"
    echo "API_KEY_SECRET=$(random_secret)"
    echo "STORAGE_ENCRYPTION_KEY=$(random_secret)"
    echo "INITIAL_PASSWORD=$(random_secret)"
    echo "OMNIROUTE_PROVIDER_ENV_KEYS=true"
    echo "OMNIROUTE_HEADLESS=1"
    echo "REQUIRE_API_KEY=false"
    echo "PORT=${CONTAINER_PORT}"
  } >> "$ENV_FILE"
}

wait_until_healthy() {
  local deadline=$((SECONDS + WAIT_SECONDS))
  while ((SECONDS < deadline)); do
    if curl -fsS -m 5 --noproxy "*" -o /dev/null "http://127.0.0.1:${PORT}/api/monitoring/health" 2>/dev/null; then
      return 0
    fi
    sleep 1
  done
  return 1
}

write_env_file
trap 'rm -f "$ENV_FILE"' EXIT

# Le port n'est publié que sur la boucle locale du runner (/v1 sans clé d'accès).
docker run -d --name omniroute \
  -p "127.0.0.1:${PORT}:${CONTAINER_PORT}" \
  --env-file "$ENV_FILE" \
  "$IMAGE" > /dev/null

if ! wait_until_healthy; then
  echo "OmniRoute ne répond pas après ${WAIT_SECONDS} s. Fin du journal :"
  docker logs --tail 50 omniroute 2>&1 || true
  fail "démarrage impossible, les alertes partiront sans avis IA"
fi
echo "OmniRoute prêt sur http://127.0.0.1:${PORT}"
