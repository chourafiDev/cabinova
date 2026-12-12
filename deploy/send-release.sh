#!/usr/bin/env bash
# Run by GitHub Actions: copies deploy/ to the server through Session Manager
# (no SSH), runs release.sh there and waits for it.
set -euo pipefail
: "${INSTANCE_ID:?}" "${BASE_DOMAIN:?}" "${GHCR_USER:?}" "${GHCR_TOKEN:?}" "${GITHUB_REPOSITORY:?}" "${RELEASE_SHA:?}"

repo=${GITHUB_REPOSITORY,,}
files=$(tar -C deploy -czf - docker-compose.yml nginx certificate.sh release.sh | base64 -w0)

params=$(jq -n --arg files "$files" --arg domain "$BASE_DOMAIN" --arg repo "$repo" \
  --arg landing "${LANDING_PUBLIC:-false}" \
  --arg tag "$RELEASE_SHA" --arg user "$GHCR_USER" --arg token "$GHCR_TOKEN" '{
  executionTimeout: ["1200"],
  commands: [
    "set -eu",
    "mkdir -p /opt/cabinova && cd /opt/cabinova",
    "echo \($files | @sh) | base64 -d | tar -xzf -",
    "chmod +x certificate.sh release.sh nginx/select-config.sh",
    "printf \"BASE_DOMAIN=%s\\nIMAGE_PREFIX=ghcr.io/%s\\nTAG=%s\\nLANDING_PUBLIC=%s\\n\" \($domain | @sh) \($repo | @sh) \($tag | @sh) \($landing | @sh) > .env",
    "echo \($token | @sh) | docker login ghcr.io -u \($user | @sh) --password-stdin",
    "bash release.sh"
  ]
}')

id=$(aws ssm send-command --instance-ids "$INSTANCE_ID" --document-name AWS-RunShellScript \
  --comment "release ${RELEASE_SHA:0:7}" --parameters "$params" --query Command.CommandId --output text)
echo "command $id"

while :; do
  sleep 10
  status=$(aws ssm get-command-invocation --command-id "$id" --instance-id "$INSTANCE_ID" --query Status --output text 2>/dev/null || echo Pending)
  case "$status" in Pending | InProgress | Delayed) ;; *) break ;; esac
done

aws ssm get-command-invocation --command-id "$id" --instance-id "$INSTANCE_ID" \
  --query '[StandardOutputContent, StandardErrorContent]' --output text
[ "$status" = Success ] || { echo "release failed: $status"; exit 1; }
