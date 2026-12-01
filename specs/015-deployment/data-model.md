# Data Model: 015

No database change.

**Server settings file (`.env`, server only, never committed)** – every key appears in `deploy/.env.example` with a comment and a placeholder:

| Key | Rule |
|---|---|
| `IMAGE_TAG` | release version without `v`, same for both images |
| `IMAGE_OWNER` | registry owner of the images |
| `FINANCE_WEB_IP` | free LAN address on the macvlan network, checked before the first start |
| `FINANCE_WEB_MAC` | fixed, locally administered MAC (`x2:…`), unique on the LAN |
| `MACVLAN_NETWORK`, `PROXY_NETWORK` | names of the existing external networks |
| `FINANCE_DOMAIN` | host name the proxy routes; resolves only inside LAN/VPN |
| `CERT_RESOLVER`, `SECURE_MIDDLEWARE` | the server's existing proxy names |
| `DATA_DIR` | host folder for the API data (database, logos, restore, backup) |
| `API_SESSION_SECRET` | ≥ 32 bytes, new for the server |
| `API_ENCRYPTION_KEY` | 32 bytes base64, new for the server |
| `TRUST_PROXY_HOPS` | `1` on the server |
| `ENABLE_BANKING_APP_ID`, `ENABLE_BANKING_KEY_HOST_PATH` | optional; key file mounted read-only |
| `SCALABLE_DAILY_SYNC`, `BANK_DAILY_SYNC` | optional, default `false` (014 schedule preferred) |
