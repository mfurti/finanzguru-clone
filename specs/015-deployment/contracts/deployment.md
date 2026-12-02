# Contracts (015)

## Stack (`deploy/compose.yaml`)

| Service | Image | Networks | Mounts | Health |
|---|---|---|---|---|
| `finance-api` | `ghcr.io/${IMAGE_OWNER}/finanzguru-clone-api:${IMAGE_TAG}` | internal | `${DATA_DIR}:/data`, key file read-only | `GET /api/health` 200 |
| `finance-web` | `ghcr.io/${IMAGE_OWNER}/finanzguru-clone-web:${IMAGE_TAG}` | internal, macvlan (`${FINANCE_WEB_IP}`, `${FINANCE_WEB_MAC}`), proxy `{}` | none | `GET /` 200; starts after API healthy |

Proxy: `Host(${FINANCE_DOMAIN})`, entrypoint `websecure`, TLS via `${CERT_RESOLVER}`, middleware `${SECURE_MIDDLEWARE}`, port 3000.

## App behaviour

| Area | Contract |
|---|---|
| Client address | with `TRUST_PROXY_HOPS=1` the login limit counts per forwarded client address; with 0 per connection |
| Stored credentials | undecryptable → source state "Neu verbinden", `GET /api/sources` 200, nothing deleted |
| Start | missing or invalid setting → exit with the setting's name, never its value |

## Backup script (`deploy/backup.sh`)

Exit 0 and one new `backup/app-YYYY-MM-DD.db` that passes `integrity_check`; copies older than 7 days removed; exit ≠ 0 with a message when the API container is not running.
