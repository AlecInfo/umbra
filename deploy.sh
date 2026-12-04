#!/usr/bin/env bash
set -euo pipefail

# ── First run ────────────────────────────────────────────────────────────────
# A fresh clone has no .env. Start one from the template and stop: the
# addresses in it are the person's own, nothing can guess them.
if [ ! -f .env ]; then
  cp .env.example .env
  chmod 600 .env
  echo "Created .env from .env.example."
  echo "Fill in your addresses (the first block), then run ./deploy.sh again."
  echo "Guide: https://umbravpn.io/docs/install"
  exit 1
fi

# Load .env
set -a; source .env; set +a

# Writes KEY=value into .env, replacing an existing KEY= line or appending one.
set_env() {
  python3 - "$1" "$2" <<'PY'
import re, sys
key, value = sys.argv[1], sys.argv[2]
lines = open('.env').read().splitlines()
for i, line in enumerate(lines):
    if re.match(r'^\s*' + re.escape(key) + r'=', line):
        lines[i] = f'{key}={value}'
        break
else:
    lines.append(f'{key}={value}')
open('.env', 'w').write('\n'.join(lines) + '\n')
PY
}

random_secret() {
  python3 -c 'import secrets; print(secrets.token_hex(32))'
}

# Secrets nobody should have to make up by hand. Generated once, kept in .env.
if [ -z "${APP_KEY:-}" ]; then
  APP_KEY="$(random_secret)"; export APP_KEY
  set_env APP_KEY "$APP_KEY"
  echo "Generated APP_KEY in .env."
fi
# Postgres fixes its password when it creates its volume, so one is only
# generated for a database that does not exist yet.
if [ -z "${DB_PASSWORD:-}" ] \
  && [ -z "$(docker volume ls -q --filter label=com.docker.compose.volume=umbra-pgdata 2>/dev/null)" ]; then
  DB_PASSWORD="$(random_secret)"; export DB_PASSWORD
  set_env DB_PASSWORD "$DB_PASSWORD"
  echo "Generated DB_PASSWORD in .env."
fi

# ── Data-plane topology ──────────────────────────────────────────────────────
# Headscale carries its embedded DERP relay on its own listener, and a reverse
# proxy cannot carry DERP (long-lived non-WebSocket upgrade + UDP STUN). There
# are therefore exactly two working topologies:
#
#   1. TLS mode  — HEADSCALE_TLS_HOSTNAME set. Headscale terminates TLS on 443
#      itself and relays through its embedded DERP. No proxy in front of it.
#      This is the setup validated end-to-end (Pi + phone on 5G/CGNAT).
#   2. Proxy mode — Headscale behind Caddy/Cloudflare Tunnel, WITH a standalone
#      derper (DERP_HOSTNAME) on a public host providing the relay.
#
# Anything else leaves CGNAT clients unable to connect, so it is refused below.
COMPOSE_FILES=(-f docker-compose.yml)
TLS_MODE=0

if [ -n "${HEADSCALE_TLS_HOSTNAME:-}" ]; then
  TLS_MODE=1
  COMPOSE_FILES+=(-f docker-compose.tls.yml)

  EXPECTED_URL="https://${HEADSCALE_TLS_HOSTNAME}"
  if [ "${HEADSCALE_EXTERNAL_URL:-}" != "$EXPECTED_URL" ]; then
    echo "ERROR: TLS mode expects HEADSCALE_EXTERNAL_URL=${EXPECTED_URL}" >&2
    echo "       (currently: ${HEADSCALE_EXTERNAL_URL:-unset})" >&2
    echo "       Agents join the mesh at that URL — it must match the certificate." >&2
    exit 1
  fi

  echo "Headscale: native TLS on 443 for ${HEADSCALE_TLS_HOSTNAME} (no proxy)."

  # Without this, a bare `docker compose up` silently brings Headscale back on
  # plain 8080 — a different topology from the one deploy.sh just built, and one
  # where nothing answers on 443. Setting COMPOSE_FILE in .env makes every
  # docker compose command in this directory include the overlay.
  if [ -f .env ] && ! grep -q '^COMPOSE_FILE=' .env; then
    echo 'COMPOSE_FILE=docker-compose.yml:docker-compose.tls.yml' >> .env
    echo "  Note: COMPOSE_FILE ajouté à .env — les commandes docker compose"
    echo "        directes incluront désormais l'overlay TLS."
  fi
  echo "  Required: 443/tcp + 3478/udp forwarded to this host, and the DNS"
  echo "  record resolving DIRECTLY (Cloudflare: DNS-only, grey cloud)."
  if [ -n "${CLOUDFLARE_TUNNEL_TOKEN:-}" ]; then
    echo "  Note: the tunnel carries web + API only. Do NOT add a tunnel route"
    echo "        for ${HEADSCALE_TLS_HOSTNAME} — it would break DERP and ACME."
  fi
fi

# Generate cloudflared local config from CLOUDFLARE_TUNNEL_TOKEN
# Cloudflare Tunnel → Caddy (HTTP/1.1) → services
# Caddy handles WebSocket Upgrade natively (required for Headscale TS2021)
if [ -n "${CLOUDFLARE_TUNNEL_TOKEN:-}" ]; then
  mkdir -p cloudflared
  python3 - <<'PY'
import base64, json, os
from urllib.parse import urlparse

def host(url):
    p = urlparse(url)
    return p.netloc if p.netloc else url

token = os.environ['CLOUDFLARE_TUNNEL_TOKEN']
padding = (4 - len(token) % 4) % 4
data = json.loads(base64.b64decode(token + '=' * padding).decode())

with open('cloudflared/creds.json', 'w') as f:
    json.dump({'AccountTag': data['a'], 'TunnelID': data['t'], 'TunnelSecret': data['s']}, f)

lines = [
    'tunnel: ' + data['t'],
    'credentials-file: /etc/cloudflared/creds.json',
    '',
    '# All traffic → Caddy. Caddy routes by hostname and handles WebSocket upgrades.',
    'originRequest:',
    '  http2Origin: false',
    '',
    'ingress:',
    '  - service: http://caddy:80',
    '',
]

with open('cloudflared/config.yaml', 'w') as f:
    f.write('\n'.join(lines))

print('Cloudflare Tunnel config generated → caddy:80 (tunnel: ' + data['t'] + ')')
PY
fi

# Generate the DERP map served by Headscale to all clients.
# DERP_HOSTNAME must point (direct DNS, NOT Cloudflare-proxied) to the host
# running the derper with 80/443 TCP and 3478 UDP reachable.
if [ -n "${DERP_HOSTNAME:-}" ]; then
  cat > headscale/derp.yaml <<EOF
# Generated by deploy.sh — do not edit manually.
regions:
  900:
    regionid: 900
    regioncode: umbra
    regionname: "Umbra DERP"
    nodes:
      - name: "900a"
        regionid: 900
        hostname: "${DERP_HOSTNAME}"
        stunport: 3478
        stunonly: false
        derpport: 443
EOF
  echo "DERP map generated for ${DERP_HOSTNAME}"
  # The standalone derper replaces the embedded DERP server.
  export HEADSCALE_DERP_SERVER_ENABLED=false
else
  cat > headscale/derp.yaml <<EOF
# Generated by deploy.sh — no external DERP relay configured.
regions: {}
EOF
  if [ "$TLS_MODE" = "1" ]; then
    echo "DERP: Headscale's embedded relay, served directly over TLS on 443."
  elif [ -n "${CLOUDFLARE_TUNNEL_TOKEN:-}" ] || [[ "${HEADSCALE_EXTERNAL_URL:-}" == https://* ]]; then
    # Headscale is (or is about to be) proxied, and nothing else provides a
    # relay. This is the combination that produces "Relay server unavailable"
    # on every CGNAT client — fail now rather than after a day of debugging.
    echo "ERROR: Headscale is served through a proxy/tunnel with no DERP relay." >&2
    echo "       A proxy cannot carry the embedded DERP channel, so nodes behind" >&2
    echo "       CGNAT will never connect. Pick one:" >&2
    echo "         - set HEADSCALE_TLS_HOSTNAME (Headscale serves TLS itself), or" >&2
    echo "         - set DERP_HOSTNAME (+ DERP_RUN_LOCAL=1 on a public host)." >&2
    echo "       See DEPLOYMENT.md." >&2
    exit 1
  else
    echo "WARNING: no DERP relay configured — LAN-only deployment."
    echo "         Nodes behind CGNAT or UDP-filtered networks will NOT connect."
  fi
fi

# Export Caddy hostname env vars derived from public URLs.
# In TLS mode Headscale is served directly, so Caddy must NOT claim its
# hostname — point that vhost at an inert name instead.
if [ "$TLS_MODE" = "1" ]; then
  export HS_HOST="headscale.disabled.invalid"
else
  export HS_HOST=$(python3 -c "from urllib.parse import urlparse; import os; u=os.environ.get('HEADSCALE_EXTERNAL_URL','http://localhost:8080'); print(urlparse(u).netloc or u.split('/')[0])")
fi
export API_HOST=$(python3 -c "from urllib.parse import urlparse; import os; u=os.environ.get('API_PUBLIC_URL','http://localhost:3333'); print(urlparse(u).netloc or u.split('/')[0])")
export WEB_HOST=$(python3 -c "from urllib.parse import urlparse; import os; u=os.environ.get('WEB_PUBLIC_URL','http://localhost:3000'); print(urlparse(u).netloc or u.split('/')[0])")

echo "Caddy hostnames: web=$WEB_HOST  api=$API_HOST  hs=$HS_HOST"

# Bearer tokens in cleartext over the internet is the quiet way to lose an
# account: a single captured request hands over a session valid for 30 days.
for pair in "API_PUBLIC_URL:${API_PUBLIC_URL:-}" "WEB_PUBLIC_URL:${WEB_PUBLIC_URL:-}"; do
  name="${pair%%:*}"; url="${pair#*:}"
  case "$url" in
    ""|http://localhost*|http://127.0.0.1*) ;;
    http://*)
      echo "WARNING: $name is plain HTTP on a non-local address ($url)."
      echo "         Session tokens will travel in the clear. Put it behind TLS —"
      echo "         a Cloudflare Tunnel works for the API and the dashboard"
      echo "         (never for Headscale). See DEPLOYMENT.md."
      ;;
  esac
done

if [ -z "${DB_PASSWORD:-}" ]; then
  echo "WARNING: DB_PASSWORD is not set — postgres uses the default password."
  echo "         It only listens on 127.0.0.1, but set DB_PASSWORD in .env"
  echo "         BEFORE the first deploy (it is baked in at volume init)."
fi

PROFILES=(--profile prod)
[ -n "${CLOUDFLARE_TUNNEL_TOKEN:-}" ] && PROFILES+=(--profile tunnel)
# Run the derper here only when THIS host has a public IP (VPS deployment).
if [ "${DERP_RUN_LOCAL:-0}" = "1" ]; then
  if [ -z "${DERP_HOSTNAME:-}" ]; then
    echo "ERROR: DERP_RUN_LOCAL=1 requires DERP_HOSTNAME to be set." >&2
    exit 1
  fi
  PROFILES+=(--profile derp)
fi

# ── Images ───────────────────────────────────────────────────────────────────
# CI publishes api and web for every commit on main, tagged with its SHA.
# Pulling that image takes seconds; building it here takes minutes on a Pi, and
# the published API image is also the only one carrying signed agent binaries
# unless ./agent/build-releases.sh was run on this host.
#
# A deploy started right after a push waits for that commit's CI rather than
# building: CI takes about five minutes, a build on a Pi twelve. A commit whose
# CI failed is not deployed at all — it failed its tests.
#
# Built here instead when the code differs from any commit (local edits), when
# there is no CI to wait for (a fork, a host without GitHub access), or when
# UMBRA_BUILD=1.
UP_ARGS=(up -d)

# What GitHub's checks say about $SHA: pending, success, failure, none (no check
# yet, or a repository without CI) or "unknown (why)" — not a GitHub remote, API
# unreachable or rate-limited (60 requests an hour per IP without a token).
# Only used to stop waiting early: "success" does not mean the images exist, the
# publish jobs only appear once the tests have passed.
ci_state() {
  local slug body code
  slug="$(git remote get-url origin 2>/dev/null \
    | sed -nE 's#^(https://|git@)github\.com[:/]([^/]+/[^/]+)$#\2#p' | sed 's/\.git$//')"
  [ -n "$slug" ] || { echo "unknown (not a GitHub remote)"; return; }
  body="$(curl -sS --max-time 15 -w '\n%{http_code}' \
    "https://api.github.com/repos/${slug}/commits/${SHA}/check-runs?per_page=100" 2>&1)" \
    || { echo "unknown (${body##*$'\n'})"; return; }
  code="${body##*$'\n'}"
  [ "$code" = 200 ] || { echo "unknown (HTTP ${code})"; return; }
  python3 -c '
import json, sys
try:
    runs = json.loads(sys.argv[1])["check_runs"]
except Exception:
    print("unknown (unreadable answer)"); sys.exit()
if not runs:
    print("none")
elif any(r["conclusion"] in ("failure", "cancelled", "timed_out") for r in runs):
    print("failure")
elif any(r["status"] != "completed" for r in runs):
    print("pending")
else:
    print("success")' "${body%$'\n'*}"
}

images_published() {
  local repo="${UMBRA_IMAGE_REPO:-ghcr.io/alecinfo}"
  docker buildx imagetools inspect "${repo}/umbra-api:${SHA}" >/dev/null 2>&1 \
    && docker buildx imagetools inspect "${repo}/umbra-web:${SHA}" >/dev/null 2>&1
}

SHA="$(git rev-parse HEAD 2>/dev/null || true)"

# Releases are tags vX.Y.Z (release.yml). Installs follow them; a checkout of
# main runs code that is tested but not released, which is the maintainers'
# setup, not one to run for others.
RELEASE="$(git describe --tags --exact-match --match 'v[0-9]*.[0-9]*.[0-9]*' 2>/dev/null || true)"
if [ -n "$RELEASE" ]; then
  echo "Deploying UMBRA ${RELEASE#v}."
elif [ -n "$SHA" ]; then
  BRANCH="$(git symbolic-ref --short -q HEAD || echo 'a detached checkout')"
  echo "Deploying ${BRANCH} at ${SHA:0:7}, which is not a release."
  echo "  To run a release instead: git fetch --tags && git checkout vX.Y.Z"
fi
BUILD_REASON=""
if [ "${UMBRA_BUILD:-0}" = "1" ]; then
  BUILD_REASON="UMBRA_BUILD=1"
elif [ -z "$SHA" ]; then
  BUILD_REASON="not a git checkout"
elif [ -n "$(git status --porcelain -- apps packages agent pnpm-lock.yaml)" ]; then
  BUILD_REASON="local changes under apps/, packages/ or agent/"
else
  export UMBRA_IMAGE_TAG="$SHA"
  # Waits for the images themselves. Stops early when CI failed, when no check
  # has shown up after 2 min (no CI: they appear seconds after a push), or when
  # CI is done or unreachable for a minute and still nothing is published.
  # Gives up after 30 minutes.
  WAITED=0
  STALL=0
  STATE=""
  while ! images_published; do
    STATE="$(ci_state)"
    case "$STATE" in
      failure) break ;;
      pending) STALL=0 ;;
      none)    STALL=$((STALL + 1)); [ "$STALL" -ge 6 ] && break ;;
      *)       STALL=$((STALL + 1)); [ "$STALL" -ge 3 ] && break ;;
    esac
    [ "$WAITED" -ge 1800 ] && break
    [ "$WAITED" = 0 ] && printf 'Waiting for CI to publish %s (about 5 min) ' "${SHA:0:7}"
    printf '.'
    sleep 20
    WAITED=$((WAITED + 20))
  done
  [ "$WAITED" -gt 0 ] && echo " $((WAITED / 60)) min $((WAITED % 60)) s"

  if [ "$STATE" = failure ]; then
    echo "ERROR: CI failed for ${SHA:0:7}; nothing was deployed." >&2
    echo "       Fix it and push again, or deploy it anyway with UMBRA_BUILD=1 ./deploy.sh" >&2
    exit 1
  fi

  echo "Pulling the images CI published for ${SHA:0:7}…"
  if ! docker compose "${COMPOSE_FILES[@]}" "${PROFILES[@]}" pull api web; then
    BUILD_REASON="no published image for ${SHA:0:7} (CI: ${STATE:-not asked})"
  fi
fi

if [ -n "$BUILD_REASON" ]; then
  echo "Building the images on this host: $BUILD_REASON. This takes a while."
  export UMBRA_IMAGE_TAG="local"
  # Refreshes the API's GeoIP file once a month (see apps/api/Dockerfile).
  export GEOIP_MONTH="${GEOIP_MONTH:-$(date +%Y-%m)}"
  UP_ARGS+=(--build)
fi

# The API manages Headscale through an API key, which only Headscale can
# issue, so on the first deploy Headscale is started alone to create one.
if [ -z "${HEADSCALE_API_KEY:-}" ]; then
  echo "Creating the API's Headscale key…"
  docker compose "${COMPOSE_FILES[@]}" up -d headscale
  HS_KEY=""
  for _ in $(seq 1 30); do
    if docker exec umbra-headscale /ko-app/headscale version >/dev/null 2>&1; then
      HS_KEY="$(docker exec umbra-headscale /ko-app/headscale apikeys create --expiration 999d 2>/dev/null | tail -n 1 | tr -d '[:space:]')"
      break
    fi
    sleep 2
  done
  if [[ ! "$HS_KEY" =~ ^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$ ]]; then
    echo "ERROR: could not create a Headscale API key. Check: docker logs umbra-headscale" >&2
    exit 1
  fi
  HEADSCALE_API_KEY="$HS_KEY"; export HEADSCALE_API_KEY
  set_env HEADSCALE_API_KEY "$HEADSCALE_API_KEY"
  echo "Generated HEADSCALE_API_KEY in .env (valid 999 days)."
fi

docker compose "${COMPOSE_FILES[@]}" "${PROFILES[@]}" "${UP_ARGS[@]}"

# Every deploy pulls two new tags; on a Pi's SD card the old ones add up fast.
# Whatever is not the tag just deployed goes, along with the images compose
# named umbra-api and umbra-web before they had a registry name.
OLD_IMAGES="$(docker images --format '{{.Repository}}:{{.Tag}}' \
  | grep -E '(^|/)umbra-(api|web):' | grep -v ":${UMBRA_IMAGE_TAG}\$" || true)"
if [ -n "$OLD_IMAGES" ]; then
  docker rmi $OLD_IMAGES >/dev/null 2>&1 || true
fi

# The Caddyfile is a bind mount, so editing it changes nothing on its own:
# compose sees no difference in the service definition and leaves the container
# running with the configuration it started with. The edit appears to have been
# applied — the file on disk is right, the deploy reports success — and the
# tunnel goes on reporting 502 against a Caddy still listening where it used to.
RUNNING="$(docker ps --format '{{.Names}}' || true)"
if [[ "$RUNNING" == *"umbra-caddy"* ]]; then
  if ! docker exec umbra-caddy caddy reload --config /etc/caddy/Caddyfile 2>/dev/null; then
    echo "WARNING: Caddy refused to reload its configuration — check the Caddyfile."
    echo "         The old one stays in effect until it does."
    echo ""
  fi
fi

echo ""

# A tunnel configured from the Cloudflare dashboard ignores the config.yaml we
# just generated — silently, and with no sign of it anywhere in this repo. The
# hostnames then come from a web UI nobody can diff, and a mismatch surfaces as
# a bare 404 from the catch-all rule, which reads like a broken API and is not
# one. Cloudflare pushes such a config with a version number; the local file
# never has one.
#
# Matched in bash rather than through `| grep -q`: this script runs under
# `set -o pipefail`, and grep -q exits on its first match, which hands the
# upstream `docker logs` a SIGPIPE. The pipeline then reports failure exactly
# when the pattern was found, so the warning could never fire.
if [ -n "${CLOUDFLARE_TUNNEL_TOKEN:-}" ]; then
  sleep 2
  TUNNEL_LOG="$(docker logs umbra-cloudflared 2>&1 || true)"
  if [[ "$TUNNEL_LOG" == *"Updated to new configuration"* ]]; then
    echo "WARNING: this tunnel is managed from the Cloudflare dashboard, so the"
    echo "         config.yaml generated above is never read. The hostnames in"
    echo "         effect are the ones under Zero Trust > Networks > Tunnels >"
    echo "         Published application routes, and they can disagree with the"
    echo "         ones printed here without anything saying so — a mismatch"
    echo "         comes back as a bare 404 from the catch-all rule."
    echo ""
    echo "         Point those routes at http://caddy:80 so the Caddyfile in this"
    echo "         repo is what actually routes. Emptying the list does NOT hand"
    echo "         control back: a dashboard-created tunnel stays that way, and"
    echo "         with no routes left the catch-all 404s everything. Only a"
    echo "         tunnel created with 'cloudflared tunnel create' reads"
    echo "         config.yaml."
    echo ""
  fi
fi

echo "Umbra deployed."

# A newer release, said once at the end of each deploy. Asks the same remote
# that deploy.sh already reaches for CI; quiet when it cannot.
if [ -n "$RELEASE" ]; then
  NEWEST="$(git ls-remote --tags --refs origin 'v*' 2>/dev/null \
    | sed -nE 's#.*refs/tags/(v[0-9]+\.[0-9]+\.[0-9]+)$#\1#p' | sort -V | tail -n 1 || true)"
  if [ -n "$NEWEST" ] && [ "$NEWEST" != "$RELEASE" ] \
    && [ "$(printf '%s\n%s\n' "$RELEASE" "$NEWEST" | sort -V | tail -n 1)" = "$NEWEST" ]; then
    echo ""
    echo "UMBRA ${NEWEST#v} is available (this server runs ${RELEASE#v})."
    echo "Read its notes (https://umbravpn.io/docs/releases/), then:"
    echo "  git fetch --tags && git checkout ${NEWEST} && ./deploy.sh"
  fi
fi
if [ "$TLS_MODE" = "1" ]; then
  echo "Headscale certificate is issued lazily, on the first TLS handshake."
  echo "Check it with:  curl -sSI ${HEADSCALE_EXTERNAL_URL}/health"
fi
