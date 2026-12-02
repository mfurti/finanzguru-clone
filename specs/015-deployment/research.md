# Research: Deployment (015)

## R1 – Stack shape

- **Decision**: two services. `finance-web` (published web image) joins the external macvlan network with `ipv4_address: ${FINANCE_WEB_IP}` and `mac_address: ${FINANCE_WEB_MAC}`, the external proxy network as `{}`, and the stack's internal network. `finance-api` (published API image) only on the internal network. Top-level order `name`, `networks`, `services`; external networks named by `${MACVLAN_NETWORK}` and `${PROXY_NETWORK}`.
- **Rationale**: server rules (fixed IP **and** MAC for every macvlan container, proxy network written as `{}`); the API never needs a LAN address.
- **Alternatives**: API on the macvlan too (unneeded exposure); one container for both (would change the images).

## R2 – Reverse proxy

- **Decision**: Traefik labels on `finance-web`: router rule `Host(\`${FINANCE_DOMAIN}\`)`, `entrypoints=websecure`, `tls.certresolver=${CERT_RESOLVER}`, `middlewares=${SECURE_MIDDLEWARE}`, service port 3000, `traefik.docker.network=${PROXY_NETWORK}`.
- **Rationale**: the server routes every service this way; `websecure` is internal, the domain resolves only inside the LAN/VPN, so no public port is opened.

## R3 – Client address behind two proxies

- **Decision**: chain is browser → Traefik → web (Nuxt proxy forwards the request headers) → API. The API trusts exactly one hop (`TRUST_PROXY_HOPS`, default 0 = off; deployment sets 1), so `request.ip` is the address Traefik put into `X-Forwarded-For`. The login throttler tracks `request.ip`, not the left-most `X-Forwarded-For` entry (client-controlled).
- **Alternatives**: `trustProxy: true` (takes a spoofable value); no trust (all logins share the web container's address, one bad actor locks out the owner).

## R4 – Secrets per environment and stored credentials

- **Decision**: the server gets its own `API_SESSION_SECRET` and `API_ENCRYPTION_KEY`. Credentials restored from the local backup were encrypted with the local key: decrypting them fails, which today throws. Change: a failed decrypt is treated as "no credentials" and the source shows its reconnect state; nothing is deleted until the owner reconnects.
- **Rationale**: no reuse of development secrets; the Datenquellen page must not break.
- **Alternatives**: copy the local key to the server (keeps a development secret alive in production).

## R5 – Enable Banking key file and return addresses

- **Decision**: the private key file is mounted read-only (`${ENABLE_BANKING_KEY_HOST_PATH}` → `/run/secrets/enable-banking.pem`, `ENABLE_BANKING_KEY_FILE` points there). `ENABLE_BANKING_REDIRECT_URL` and `SCALABLE_REDIRECT_URI` use `https://${FINANCE_DOMAIN}/api/sources/…/callback`; the owner registers the new bank return address in the Enable Banking control panel. Scalable's OAuth client is registered dynamically with the redirect URI at connect time (004), so reconnecting is enough.

## R6 – Backups

- **Decision**: `deploy/backup.sh` runs `docker exec finance-api node -e …` with better-sqlite3's online `backup()` into `/data/backup/app-<date>.db`, checks `PRAGMA integrity_check`, deletes copies older than 7 days, logs to stdout; cron time chosen next to the existing backup jobs (owner decides). The server's daily folder sync then copies consistent files.
- **Alternatives**: sqlite3 CLI on the host (not installed, package install needs approval); copying the live file (inconsistent).

## R7 – Images, versions, updates

- **Decision**: `IMAGE_TAG` in `.env` pins both images to one version (e.g. `0.15.0`); update = change the tag, `pull`, `up -d` after a backup; rollback = previous tag (plus the backup when the newer version migrated the schema). No auto-update tool touches the stack (no labels for it; the owner's update routine is manual). If the GHCR packages are private, the server logs in once with a read-only token (owner does that).

## R8 – Health and start order

- **Decision**: keep the Dockerfiles' `HEALTHCHECK`s and repeat them in compose (interval 30 s, start period 30 s) so `depends_on: condition: service_healthy` works; `restart: unless-stopped`; log rotation `json-file` (`max-size: 10m`, `max-file: 3`); `TZ=Europe/Berlin`.

## R9 – Guarding the public repository

- **Decision**: an API unit test reads `deploy/*` and fails on IPv4 addresses (except `127.0.0.1`/`0.0.0.0`), MAC addresses, private domains (anything but `example.com`/`localhost`) and absolute host paths; the commit helper's leak guard stays.
