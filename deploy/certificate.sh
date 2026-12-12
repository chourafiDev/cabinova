#!/bin/sh
# On the server, from the folder holding docker-compose.yml. One Let's Encrypt
# certificate ("cabinova") for the landing page, console. and every cabinet:
# without a DNS provider (sslip.io) there's no wildcard, so each cabinet's
# name is on it.
#   ./certificate.sh you@example.com   first certificate
#   ./certificate.sh sync              adds new cabinets (cron, every 10 min)
#   ./certificate.sh renew             renewal (cron, once a day)
set -eu
cd "$(dirname "$0")"
. ./.env

# The cabinets' subdomains, read from the catalog by admin-api's own driver.
cabinets() {
  docker compose exec -T admin-api node --input-type=module -e "
    import { Pool, neonConfig } from '@neondatabase/serverless';
    import ws from 'ws';
    neonConfig.webSocketConstructor = ws;
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const { rows } = await pool.query('select subdomain from tenant_domains order by subdomain');
    console.log(rows.map((r) => r.subdomain).join(' '));
    await pool.end();
  "
}

names() {
  # Assigned first: a catalog that can't be read stops here (set -e)
  # instead of giving a list without the cabinets.
  subs=$(cabinets)
  echo "$BASE_DOMAIN www.$BASE_DOMAIN console.$BASE_DOMAIN"
  for s in $subs; do echo "$s.$BASE_DOMAIN"; done
}

# $1: the names, read once (saved as they were certified, not read again).
issue() {
  list=$1
  set --
  for n in $list; do set -- "$@" -d "$n"; done
  docker compose run --rm certbot certonly --webroot -w /var/www/acme \
    --cert-name cabinova --expand --non-interactive --agree-tos --no-eff-email \
    ${EMAIL:+--email "$EMAIL"} "$@"
  echo "$list" > .cert-names
  # A new certificate: Nginx switches from HTTP to HTTPS on restart.
  docker compose up -d --force-recreate nginx
}

case "${1:-}" in
  renew)
    docker compose run --rm certbot renew --quiet
    docker compose exec nginx nginx -s reload
    ;;
  sync)
    [ -f .cert-names ] || exit 0 # no certificate yet: see the first form
    current=$(names)
    if [ "$current" != "$(cat .cert-names)" ]; then issue "$current"; fi
    ;;
  *@*)
    EMAIL=$1
    current=$(names)
    issue "$current"
    ;;
  *)
    echo "usage: $0 you@example.com | sync | renew" >&2
    exit 1
    ;;
esac
