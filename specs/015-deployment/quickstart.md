# Quickstart: 015

Local checks first (dev machine), then the server runbook in `deploy/README.md`; every server step only after the owner's OK.

| # | Where | Steps | Expected |
|---|---|---|---|
| Q1 | local | `docker compose -f deploy/compose.yaml --env-file deploy/.env.example config` | valid; no private value in the output |
| Q2 | local | Run the release images with a test `.env` (local macvlan-free override) | both healthy; login works; settings, backup, restore work |
| Q3 | local | Restore a backup made with another `API_ENCRYPTION_KEY` | Datenquellen loads, bank/broker show "Neu verbinden" |
| Q4 | server (read-only) | filtered checks: networks exist, planned IP and MAC unused, folder free | nothing in use |
| Q5 | server | stack folder, `.env`, `up -d` | both healthy < 2 min; login page over HTTPS at home and over VPN; not reachable from outside |
| Q6 | server | backup local → restore on server → restart | counts and net worth equal the local app |
| Q7 | server | reconnect bank (new return address registered) and broker | sync runs |
| Q8 | server | `backup.sh` once, then cron after OK | consistent copy, 7-day retention |
| Q9 | server | update to a new tag and back | data intact, version shown in Über die App |

## Status (T015, 2026-12-02)

| # | Result |
|---|---|
| Q1 | passed (CI step `docker compose … config --quiet`) |
| Q2 | not run on the dev machine (no local container engine); covered by the first start on the server (Q5) with the same images |
| Q3 | passed (API e2e `foreign-credentials`; on the server after the restore bank and broker showed "Neu verbinden") |
| Q4 | passed (filtered read-only checks) |
| Q5 | passed: both healthy in under 1 minute; login page over HTTPS at home; from outside only with the client certificate (403 without, SC-002) |
| Q6 | passed: account count, booking count and net worth equal the local app |
| Q7 | passed: bank reconnected (longest history the bank gives), broker reconnected through the paste step (T017–T019); both synced without errors |
| Q8 | passed: consistent copy with integrity check, retention of dated copies only (#28); by the owner's decision run by hand, no cron |
| Q9 | passed: 0.15.2 → 0.15.1 → 0.15.2, about 20 s each, bookings, accounts and sources unchanged |
