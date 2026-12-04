# AGENTS.md — PlayDock Conventions & Deployment Rules

## Overview

PlayDock (`ledboot/playdock`) is a full-stack HTML5 & WebGL game aggregation platform:
- **Backend (`backend/`)**: Go 1.26 REST API (`:8090`) + isolated cross-origin game sandbox (`:8091`) + PostgreSQL 16 (`pgx/v5`).
- **Frontend (`frontend/`)**: Next.js 15 App Router + React 19 + Tailwind CSS v4 + TypeScript (`output: "standalone"`).
- **Assets (`assets/`)**: Built-in HTML5 games and covers copied into the backend image at build time (`backend/Dockerfile` uses repo root `.` as build context).

## Yecaoyun Production Deployment Rule (Mandatory)

1. **Always commit and push changes to `origin/main` first** — never run `docker compose build` or unthrottled `npm run build` directly on the `yecaoyun` production server (3.8 GiB RAM host).
2. **Wait for GitHub Actions CI (`CI` / `.github/workflows/ci.yml`) to pass** for the pushed `main` commit SHA. The CI pipeline validates Go formatting/vet/tests + Next.js typecheck/build and publishes multi-arch images to GHCR:
   - `ghcr.io/ledboot/playdock-backend:latest`
   - `ghcr.io/ledboot/playdock-frontend:latest`
3. **Update the `yecaoyun` service exclusively via `./scripts/deploy-yecaoyun.sh`**, which enforces `HEAD == origin/main`, waits for the `CI` workflow on that exact commit SHA to finish with `conclusion == "success"`, pulls the prebuilt GHCR images (`docker compose pull`), recreates containers with `--no-build`, reloads 1Panel OpenResty if running, and verifies health/favicon/API endpoints.
4. Keep `/root/projects/playdock/docker-compose.override.yml` local/untracked (via `.git/info/exclude`) for `yecaoyun` host paths (`/opt/playdock/postgres_data`, `/opt/playdock/data`, `1panel-network`).

## Pre-Push Checks

- Backend Go formatting (`gofmt -l .`), `go vet ./...`, and `go test -count=1 ./...` must pass before pushing.
- Frontend `package-lock.json` must remain in sync with `package.json`, and `frontend/src/app/favicon.ico`, `icon.svg`, and `apple-icon.png` must match `PlayDockLogoMark`.
- Do not commit `.env`, `tsconfig.tsbuildinfo`, or AI attribution trailers (`Co-Authored-By`).
