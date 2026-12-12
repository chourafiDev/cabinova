# Deployment

Push to `master` → checks → images to ghcr.io → release on the EC2 server
through Session Manager (no SSH). The server is in `../infra` (Terraform).

| Address | App |
|---|---|
| `<BASE_DOMAIN>`, `www.` | landing, or a "bientôt disponible" page until the repository variable `LANDING_PUBLIC` is `true` (`nginx/coming-soon/`) |
| `console.<BASE_DOMAIN>` | Super Admin (admin-web, `/api` → admin-api) |
| `<cabinet>.<BASE_DOMAIN>` | clinic app (clinic-web, `/api` → clinic-api) |

Until there's a domain, `BASE_DOMAIN` is the server's sslip.io address
(`terraform output base_domain`, e.g. `56-228-150-192.sslip.io`).

## Files

- `docker-compose.yml`: the 5 apps, Nginx, and the `migrate` / `certbot` tools.
- `nginx/`: one site per host; HTTP until the certificate exists, then HTTPS.
- `certificate.sh`: one Let's Encrypt certificate for the landing page,
  `console.` and every cabinet. sslip.io has no wildcard, so `sync` (cron,
  every 10 minutes) adds each new cabinet's name: a new cabinet has HTTPS
  within ~10 minutes of its creation.
- `release.sh`: on the server: pull, migrate the catalog, restart, health check.
- `send-release.sh`: run by GitHub Actions, sends the above to the server.
- `docker/`: the images (`api.Dockerfile`, `web.Dockerfile`).

## Once

1. Infrastructure: see `../infra/README.md`.
2. On the server (EC2 → Connect → Session Manager), as root:
   `/opt/cabinova/admin-api.env` and `/opt/cabinova/clinic-api.env` from the
   `*.env.example` files, then `chmod 600` both.
3. In GitHub (Settings → Secrets and variables → Actions → Variables):
   `AWS_ROLE_ARN`, `AWS_INSTANCE_ID`, `BASE_DOMAIN`, then `DEPLOY_ENABLED=true`.
4. After the first release, on the server in `/opt/cabinova`:
   - `docker compose run --rm migrate pnpm db:seed` once: permissions, roles,
     features, plans, and the Super Admin account from `SEED_ADMIN_EMAIL` /
     `SEED_ADMIN_PASSWORD` (then remove those two lines from `admin-api.env`).
     Not on every release: it also re-syncs the platform roles.
   - `./certificate.sh you@example.com` for HTTPS.

## Moving to a real domain

Point `cabinova.ma` and `*.cabinova.ma` at the server's IP, set `BASE_DOMAIN`
in GitHub to `cabinova.ma` and release (the landing page is rebuilt: it bakes
the domain in). Then a wildcard certificate through the DNS provider replaces
the per-cabinet list.

## Roll back

Set `TAG=` in `/opt/cabinova/.env` to an earlier commit and run
`docker compose up -d` (catalog migrations are not undone).
