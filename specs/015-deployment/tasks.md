# Tasks: Deployment (015)

**Input**: Design documents from `specs/015-deployment/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/deployment.md, quickstart.md

**Tests**: included (Constitution IV). One commit per repository task; gates per commit: lint, format check, typecheck, API and web unit tests, leak guard. Server tasks (marked **[server]**) change nothing in the repository except their status; every server command is shown first and run only after the owner's OK in the chat. No private value (IP, MAC, domain, host, server path, secret) in any commit, issue or PR.

## Phase 1: Foundational (app ready for the server)

- [X] T001 Proxy trust: `TRUST_PROXY_HOPS` ("integer 0–5, default 0") in `apps/api/src/config/env.schema.ts`, Fastify `trustProxy` set from it in `apps/api/src/app.setup.ts`, login throttler tracks `request.ip` in `apps/api/src/modules/auth/`; API e2e: with 1 hop two forwarded client addresses are limited separately, a forged left-most `X-Forwarded-For` value does not count; with 0 hops the connection address counts.
- [X] T002 Undecryptable credentials: Enable Banking and Scalable credential loads return "no credentials" on a failed decrypt and the source reports its reconnect state; nothing is deleted; `GET /api/sources` stays 200; unit + API e2e with credentials encrypted under another key.
- [X] T003 Start errors name the missing or invalid setting without its value (env validation message); unit test.

## Phase 2: User Story 1 – App runs on the owner's server (P1) 🎯 MVP

- [X] T004 [US1] `deploy/compose.yaml` and `deploy/.env.example` per contracts/deployment.md and data-model.md: order `name`, `networks`, `services`; external `${MACVLAN_NETWORK}` and `${PROXY_NETWORK}`, internal network; web with `ipv4_address`/`mac_address`, proxy network `{}`, Traefik labels (`Host`, `websecure`, cert resolver, middleware, port 3000, docker network); API internal only; bind mounts only (`${DATA_DIR}:/data`, key file read-only); health checks, `depends_on: service_healthy`, `restart: unless-stopped`, log rotation, `TZ`; every `.env.example` key with a comment and placeholder.
- [X] T005 [US1] Guard test `apps/api/test/unit/deploy-guard.spec.ts`: `deploy/*` contains no IPv4 except `127.0.0.1`/`0.0.0.0`, no MAC, no domain except `example.com`/`localhost`, no absolute host path; compose check in CI (`docker compose -f deploy/compose.yaml --env-file deploy/.env.example config`) in `.github/workflows/ci.yml`.
- [X] T006 [US1] Local run of the release images: `compose.local.yaml` can run published images by tag (`FINANCE_IMAGE_TAG`), runbook section "Lokal testen"; owner check Q2–Q3.

## Phase 3: User Story 2 – Release, update, rollback (P1)

- [X] T007 [US2] `deploy/README.md` runbook: release (`git tag v0.15.0` + push → images), registry login if packages are private (owner), update (backup → tag → `pull` → `up -d`), rollback (previous tag, backup when the schema changed), each server command with what it changes; README "Deployment" section points to it.

## Phase 4: User Story 3 – Data moved and kept safe (P2)

- [X] T008 [US3] `deploy/backup.sh`: online backup via the running API container into `${DATA_DIR}/backup/app-YYYY-MM-DD.db`, `integrity_check`, 7-day retention, clear exit codes; tested locally against the local container (Q8 locally).

## Phase 4b: Release (after the PR is merged)

- [X] T009 [US2] Release `v0.15.0` (tag after the owner's OK; release workflow green; both images exist with the tag).

## Phase 5: Rollout on the server [server] (each step only after the owner's OK)

- [X] T010 [server] State check (read-only, filtered): networks exist, planned IP and MAC unused, stack folder free, registry access; result reported without secrets.
- [X] T011 [server] Stack folder with `compose.yaml` and `.env` (new secrets generated on the server, values never shown), `docker compose up -d`, health and HTTPS check from LAN and VPN, not from outside (Q5).
- [X] T012 [server] Data migration: backup of the local app → restore on the server → restart → compare counts and net worth (Q6); reconnect bank (new return address registered by the owner) and broker (Q7).
- [X] T013 [server] Backup: copy `backup.sh`, run once, crontab entry after OK (Q8). Owner decision 2026-12-02: run by hand only, no crontab entry.
- [X] T016 [US1] [server] Tunnel access like the other apps: public host name in the existing tunnel pointing to the proxy, host name added to the client-certificate (mTLS) rule; check with and without client certificate (SC-002). Done in the tunnel provider's account by the owner or with the owner's OK per change.
- [X] T014 [US4] [server] Server documentation: IP/MAC table and stack overview updated; homelab commit and push after OK.

## Phase 5b: Broker login on the server (found during T012)

Scalable registers OAuth clients only with redirect addresses on its own allowlist or loopback addresses (`localhost`, `127.0.0.1`); the server's domain is refused (`invalid_redirect_uri`). The server therefore signs in with a fixed loopback address, and the owner hands the address Scalable forwards to back to the app.

- [X] T017 [US1] API: `POST /api/sources/scalable/complete` (`{ url }`) accepts only the configured redirect address (same origin and path), reads `code`, `state` or `error` from it and finishes the login like the callback; `connect` tells the web which origin Scalable will forward to; a stored client registration for another redirect address is dropped and registered again; Scalable's refusal reasons (redirect not allowed, Agentic Investing off) reach the owner instead of "not reachable", with the cause logged; unit + API e2e.
- [X] T018 [US1] Web: Scalable card opens Scalable's login in a new tab when it forwards to another origin than the app's, then shows a guided step with an address field and "Verbindung abschließen"; errors are explained; component test.
- [X] T019 [US1] Deployment: `SCALABLE_REDIRECT_URI` defaults to the loopback address in `deploy/compose.yaml`, `.env.example` and runbook explain why; release `v0.15.2`; on the server: switch, reconnect Scalable.

## Phase 6: Polish

- [X] T015 Update and rollback rehearsal on the server (Q9) after OK; quickstart status; spec Status "Implemented".

## Dependencies

- T001–T003 → T004 → T005, T006 → T007 → T008 → merge → T009 → T010 → T011 → T012 → T013 → T016 → T017 → T018 → T019 → T014 → T015.

## Implementation Strategy

1. Repository tasks T001–T008 on the feature branch, PR, merge after green CI and the owner's OK.
2. Release T009 from `main` after the merge.
3. Server tasks T010–T015 step by step with the owner.
