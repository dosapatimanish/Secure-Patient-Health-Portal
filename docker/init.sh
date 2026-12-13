#!/bin/sh
# Runs once before the other services. Creates any secret that does not exist
# yet, so a fresh clone needs no setup. A value given in .env takes priority.
set -eu

# secret <file> <value from .env, may be empty> <random bytes>
secret() {
  if [ -n "$2" ]; then
    printf %s "$2" > "$1.new"
  elif [ ! -s "$1" ]; then
    openssl rand -base64 "$3" | tr -d '\n' > "$1.new"
  else
    return 0
  fi
  mv -f "$1.new" "$1"
  chmod 444 "$1"
}

# Each service gets a volume holding only its own secrets.
secret /out/db/HAVEN_DB_PASSWORD "${HAVEN_DB_PASSWORD:-}" 24
secret /out/api/HAVEN_DB_PASSWORD "$(cat /out/db/HAVEN_DB_PASSWORD)" 24
secret /out/api/HAVEN_PAYLOAD_KEY "${HAVEN_PAYLOAD_KEY:-}" 32
secret /out/api/HAVEN_DB_KEY "${HAVEN_DB_KEY:-}" 32
secret /out/keycloak/admin "${KEYCLOAK_ADMIN_PASSWORD:-}" 24

# A self-signed certificate for localhost. Replace it for any real host.
if [ ! -s /out/tls/cert.pem ]; then
  openssl req -x509 -newkey rsa:2048 -nodes -days 825 -subj "/CN=localhost" \
    -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" \
    -keyout /out/tls/key.pem -out /out/tls/cert.pem
  chmod 400 /out/tls/key.pem
fi
