#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

REPO="ledboot/playdock"
WORKFLOW_FILE="ci.yml"
WAIT_TIMEOUT_SEC="${CI_WAIT_TIMEOUT_SEC:-2400}"
POLL_INTERVAL_SEC="${CI_POLL_INTERVAL_SEC:-15}"

log() {
  printf '[deploy-yecaoyun] %s\n' "$*"
}

die() {
  printf '[deploy-yecaoyun] ERROR: %s\n' "$*" >&2
  exit 1
}

fetch_ci_runs_json() {
  local sha="$1"
  local endpoint="repos/${REPO}/actions/workflows/${WORKFLOW_FILE}/runs?head_sha=${sha}&per_page=10"
  if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
    gh api "$endpoint"
  else
    curl -fsSL -H "Accept: application/vnd.github+json" "https://api.github.com/${endpoint}"
  fi
}

parse_latest_run() {
  python3 -c '
import json, sys

data = json.load(sys.stdin)
runs = data.get("workflow_runs") or []
if not runs:
    sys.exit(0)

# Prefer push / workflow_dispatch runs over pull_request runs when multiple exist for the same SHA
preferred = [r for r in runs if r.get("event") in ("push", "workflow_dispatch")]
run = preferred[0] if preferred else runs[0]
print("\t".join([
    str(run.get("id", "")),
    str(run.get("status", "")),
    str(run.get("conclusion") or ""),
    str(run.get("event", "")),
    str(run.get("html_url", "")),
]))
'
}

branch="$(git rev-parse --abbrev-ref HEAD)"
if [ "$branch" != "main" ]; then
  die "Current branch is '$branch'; deployments must run from 'main'."
fi

if [ -n "$(git status --porcelain)" ]; then
  die "Working tree is dirty. Commit and push your changes to origin/main first."
fi

log "Fetching origin/main..."
git fetch origin main

LOCAL_SHA="$(git rev-parse HEAD)"
REMOTE_SHA="$(git rev-parse origin/main)"

if [ "$LOCAL_SHA" != "$REMOTE_SHA" ]; then
  if git merge-base --is-ancestor "$LOCAL_SHA" "$REMOTE_SHA"; then
    log "Fast-forwarding local main ($LOCAL_SHA) -> origin/main ($REMOTE_SHA)..."
    git pull --ff-only origin main
    LOCAL_SHA="$(git rev-parse HEAD)"
  else
    die "Local HEAD ($LOCAL_SHA) is not aligned with origin/main ($REMOTE_SHA). Push commits to origin/main first."
  fi
fi

log "Waiting for GitHub Actions CI (${WORKFLOW_FILE}) for commit ${LOCAL_SHA}..."

deadline=$(( $(date +%s) + WAIT_TIMEOUT_SEC ))
reg_deadline=$(( $(date +%s) + 60 ))
run_id=""
run_status=""
run_conclusion=""
run_event=""
run_url=""

while true; do
  runs_json="$(fetch_ci_runs_json "$LOCAL_SHA")"
  parsed="$(printf '%s' "$runs_json" | parse_latest_run)"

  if [ -n "$parsed" ]; then
    IFS=$'\t' read -r run_id run_status run_conclusion run_event run_url <<< "$parsed"
    log "CI run #${run_id} (event=${run_event}, status=${run_status}, conclusion=${run_conclusion:-pending}) ${run_url}"
    if [ "$run_status" = "completed" ]; then
      if [ "$run_conclusion" = "success" ]; then
        break
      fi
      die "CI run #${run_id} finished with conclusion='${run_conclusion}'. Aborting deployment."
    fi
  else
    now=$(date +%s)
    if [ "$now" -ge "$reg_deadline" ]; then
      die "No GitHub Actions CI run found for commit ${LOCAL_SHA} within 60s. Push to main or trigger workflow first."
    fi
    log "CI run not registered yet for ${LOCAL_SHA}; retrying in 5s..."
    sleep 5
    continue
  fi

  now=$(date +%s)
  if [ "$now" -ge "$deadline" ]; then
    die "Timed out waiting for CI run #${run_id} after ${WAIT_TIMEOUT_SEC}s."
  fi
  sleep "$POLL_INTERVAL_SEC"
done

log "CI passed! Pulling prebuilt GHCR images (backend, frontend)..."
docker compose pull backend frontend

log "Updating yecaoyun services without local build..."
docker compose up -d --no-build --remove-orphans

log "Waiting for containers to become healthy..."
health_deadline=$(( $(date +%s) + 120 ))
for svc in playdock-postgres playdock-backend playdock-frontend; do
  while true; do
    state="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$svc" 2>/dev/null || echo "missing")"
    if [ "$state" = "healthy" ]; then
      log "Container ${svc}: ${state}"
      break
    fi
    if [ "$(date +%s)" -ge "$health_deadline" ]; then
      docker logs --tail 40 "$svc" 2>&1 || true
      die "Container ${svc} did not become healthy (last state=${state})."
    fi
    sleep 3
  done
done

if docker ps --format '{{.Names}}' | grep -qx '1Panel-openresty-Ha5B'; then
  log "Purging OpenResty ISR proxy cache and reloading 1Panel OpenResty..."
  rm -rf /opt/1panel/www/cache/playdock_isr/* 2>/dev/null || true
  docker exec 1Panel-openresty-Ha5B openresty -t
  docker exec 1Panel-openresty-Ha5B openresty -s reload
fi

log "Running post-deploy HTTP smoke checks..."
if docker ps --format '{{.Names}}' | grep -qx '1Panel-openresty-Ha5B'; then
  http_ads_headers="$(curl -sSI --resolve playdock.top:80:127.0.0.1 http://playdock.top/ads.txt)"
  printf '%s\n' "$http_ads_headers" | grep -qiE '^HTTP/[0-9.]+ 301'
  printf '%s\n' "$http_ads_headers" | grep -qiE '^Location:[[:space:]]*https://playdock\.top/ads\.txt'
  curl -kfsSI --resolve playdock.top:443:127.0.0.1 https://playdock.top/favicon.ico >/dev/null
  curl -kfsSI --resolve playdock.top:443:127.0.0.1 https://playdock.top/icon.svg >/dev/null
  curl -kfsS --resolve playdock.top:443:127.0.0.1 https://playdock.top/api/health >/dev/null
  curl -kfsSI --resolve sandbox.playdock.top:443:127.0.0.1 https://sandbox.playdock.top/hosted-games/neon-breaker/index.html >/dev/null
else
  docker exec playdock-frontend wget -qO- http://127.0.0.1:3000/favicon.ico >/dev/null
  docker exec playdock-backend wget -qO- http://127.0.0.1:8090/api/health >/dev/null
fi

log "Pruning dangling Docker images..."
docker image prune -f >/dev/null || true

log "Deployment to yecaoyun completed successfully for commit ${LOCAL_SHA}."
