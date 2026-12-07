#!/usr/bin/env bash
# On the server, in /opt/cabinova: pull the new images, migrate, restart.
set -euo pipefail
cd "$(dirname "$0")"
trap 'docker logout ghcr.io >/dev/null 2>&1 || true' EXIT

# The secrets are put on the server by hand, once: see README.md.
for f in admin-api.env clinic-api.env; do
  [ -f "$f" ] || { echo "$f is missing in $(pwd)" >&2; exit 1; }
done

apps="admin-api clinic-api admin-web clinic-web landing"
docker compose --profile tools pull --quiet $apps nginx migrate certbot
docker compose run --rm -T migrate
docker compose up -d --remove-orphans $apps
# Recreated so a changed Nginx config is picked up, and it finds the new containers.
docker compose up -d --force-recreate nginx

check() { # service port
  docker compose exec -T "$1" node -e "fetch('http://127.0.0.1:$2/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" 2>/dev/null
}
for i in $(seq 1 40); do
  if check admin-api 4000 && check clinic-api 4100; then healthy=1; break; fi
  sleep 3
done
[ "${healthy:-}" = 1 ] || {
  docker compose logs --tail 40 admin-api clinic-api >&2
  exit 1
}

# Certificates: new cabinets every 10 minutes, renewal once a day (it only
# acts when the certificate nears its end).
cat > /etc/cron.d/cabinova-cert <<CRON
*/10 * * * * root $(pwd)/certificate.sh sync >> /var/log/cabinova-cert.log 2>&1
17 4 * * * root $(pwd)/certificate.sh renew >> /var/log/cabinova-cert.log 2>&1
CRON

# Old images would fill the disk.
docker image prune -af --filter "until=72h" >/dev/null
echo "released $(grep ^TAG= .env)"
