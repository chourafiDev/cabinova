#!/bin/sh
# HTTPS once the certificate exists, plain HTTP until then (so Let's Encrypt
# can reach /.well-known/acme-challenge/ for the first one).
set -eu
mode=http
listen=80
if [ -f /etc/letsencrypt/live/cabinova/fullchain.pem ]; then
  mode=https
  listen="443 ssl"
fi
rm -f /etc/nginx/conf.d/*.conf
envsubst '${BASE_DOMAIN}' < "/etc/nginx/cabinova/${mode}.conf.template" > /etc/nginx/conf.d/00-${mode}.conf
LISTEN=$listen envsubst '${BASE_DOMAIN} ${LISTEN}' < /etc/nginx/cabinova/sites.conf.template > /etc/nginx/conf.d/10-sites.conf
# The landing page stays hidden until LANDING_PUBLIC=true (GitHub variable).
landing=coming-soon
if [ "${LANDING_PUBLIC:-}" = true ]; then landing=landing; fi
LISTEN=$listen envsubst '${BASE_DOMAIN} ${LISTEN}' < "/etc/nginx/cabinova/${landing}.conf.template" > /etc/nginx/conf.d/05-landing.conf
echo "nginx: ${mode} for ${BASE_DOMAIN}, root: ${landing}"
