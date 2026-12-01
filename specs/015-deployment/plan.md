# Implementation Plan: Deployment to the Owner's Server (015)

**Branch**: created with the issue (`gh issue develop`) | **Date**: 2026-12-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/015-deployment/spec.md`

## Summary

1. **Repository side**: `deploy/compose.yaml` and `deploy/.env.example` built from `compose.local.yaml`, but with published images, the server's compose rules and only `${VARIABLES}` for private values; `deploy/backup.sh` (SQLite online backup, 7 days); `deploy/README.md` runbook (rollout, update, rollback, backup).
2. **App changes**: trust exactly one proxy hop (the web container) so the login limit uses the client address Traefik forwards; a stored credential that cannot be decrypted with the server's key counts as "needs reconnect" instead of breaking the Datenquellen page; settings missing at start fail with the setting's name only.
3. **Release**: first version tag (`v0.15.0`) through the existing release workflow; images `…-web` and `…-api` with that tag.
4. **Rollout** (server, each step only after the owner's OK): state check with filtered read-only queries, stack folder and `.env`, first start, data migration (014 backup → restore), reconnect bank and broker with the new return addresses, backup cron, address table and stack overview in the server's documentation.

## Technical Context

**Language/Version**: TypeScript 5 strict, Node 26 images (existing Dockerfiles), Docker Compose v5 on the server, POSIX shell for the backup script.

**Primary Dependencies**: none new. Images from GHCR via `.github/workflows/release.yml` (`v*` tags).

**Storage**: one bind-mounted data folder per stack: `app.db` (+ WAL), `logos/`, `brand-logos/`, `restore/`, `backup/` (copies), plus a read-only mount for the Enable Banking key file.

**Testing**: API unit/e2e for proxy trust and undecryptable credentials; a compose check (`docker compose config` with an example `.env`) and a guard test that `deploy/` contains no private values; local container run with the release images (`compose.local.yaml` pointed at the published tag) before the server.

**Target Platform**: the owner's Linux server with Docker, Traefik v3 (DNS-challenge certificates), an external macvlan network and an external proxy network; internal DNS only.

**Constraints**: public repository — no IPs, MACs, domain, host name, server paths or secrets in any committed file, issue or PR; every server command shown first and run only after the owner's OK; never print `.env` contents or unfiltered `docker inspect`; never create or change the server's networks, firewall or router.

## Coding Standards

Same as feature 005 (`specs/005-bank-sync-market-data/plan.md` › Coding Standards). Gates per task commit: lint, format check, typecheck, API and web unit tests, leak guard.

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Exact Money | No change to computations | Pass |
| II. Owner-Controlled, Local Data | Runs on the owner's server, LAN/VPN only; backups stay on the server; new secrets per environment | Pass |
| III. Public Repo Hygiene | Only `${VARIABLES}`; guard test on `deploy/`; leak guard before every commit | Pass |
| IV. Tested by Layer | API tests for the app changes; compose and guard checks; local container run | Pass |
| V. Local First, Deploy by Separate Plan | This is that separate plan; local container test first; every server command after the owner's OK | Pass |
| VI. German, Responsive, Honest UI | "Neu verbinden" state instead of an error page | Pass |

## Project Structure

```text
specs/015-deployment/ plan.md research.md data-model.md contracts/deployment.md quickstart.md tasks.md

deploy/
├── compose.yaml        # server stack, ${VARIABLES} only
├── .env.example        # every variable with a comment, no real values
├── backup.sh           # SQLite online backup into the data folder, 7 days
└── README.md           # runbook: rollout, update, rollback, backup, restore of a copy
apps/api/src/app.setup.ts                       # trustProxy from TRUST_PROXY_HOPS
apps/api/src/config/env.schema.ts               # TRUST_PROXY_HOPS
apps/api/src/modules/auth/…                     # throttler tracker = request.ip
apps/api/src/modules/sources/…                  # undecryptable credentials → needs reconnect
```

## Complexity Tracking

No violations.
