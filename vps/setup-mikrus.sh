#!/usr/bin/env bash
set -euo pipefail

echo "=== Konfiguracja Vibely na serwerze VPS Mikrus ==="

if ! command -v docker >/dev/null 2>&1; then
  echo "Brak Docker. Zainstaluj najpierw: curl -fsSL https://get.docker.com | sh"
  exit 1
fi

read -r -p "Podaj swoją domenę (np. vibely.twojadomena.pl): " DOMAIN
DOMAIN="${DOMAIN// /}"
if [ -z "$DOMAIN" ]; then
  echo "Domena jest wymagana."
  exit 1
fi

PG_PASS="$(openssl rand -hex 24)"
JWT_SECRET="$(openssl rand -base64 48 | tr -d '\n')"
JWT_REFRESH_SECRET="$(openssl rand -base64 48 | tr -d '\n')"

cat > vps/.env.vps <<EOF
DOMAIN="${DOMAIN}"
APP_URL="https://${DOMAIN}"

BACKEND_PROVIDER="vps"
VITE_BACKEND_PROVIDER="vps"
VITE_VPS_API_URL="https://${DOMAIN}"
VITE_VPS_MEDIA_URL="https://${DOMAIN}/uploads"
VITE_VPS_WS_URL="wss://${DOMAIN}"

POSTGRES_DB="vibely"
POSTGRES_USER="vibely"
POSTGRES_PASSWORD="${PG_PASS}"
DATABASE_URL="postgres://vibely:${PG_PASS}@postgres:5432/vibely"

JWT_SECRET="${JWT_SECRET}"
JWT_REFRESH_SECRET="${JWT_REFRESH_SECRET}"

UPLOADS_DIR="/var/lib/vibely/uploads"
MAX_UPLOAD_MB="50"
CORS_ORIGINS="https://${DOMAIN}"
EOF

chmod 600 vps/.env.vps
echo "Utworzono vps/.env.vps z losowymi kluczami bezpieczeństwa."

echo "Uruchamiam PostgreSQL, Vibely oraz Caddy (HTTPS)..."
docker compose -f vps/docker-compose.yml --env-file vps/.env.vps up -d --build

echo "Gotowe! Sprawdź status:"
echo "  docker compose -f vps/docker-compose.yml ps"
echo "  curl -fsS https://${DOMAIN}/api/vps/health"
