# Deployment runbook (015)

The app runs on the owner's own Docker server as two containers: `finance-web` (Nuxt, behind the
reverse proxy, fixed LAN address) and `finance-api` (NestJS + SQLite, internal only). Everything
private (addresses, domain, secrets, folders) lives in the server's `.env`, never in this
repository.

**Rule: every command on the server is shown first and run only after the owner's OK.** Reading
the current state uses filtered queries; `.env` contents and unfiltered `docker inspect` output are
never printed.

## 1. Release

1. Merge the feature PR after green CI.
2. Tag the release on `main` and push the tag:

   ```powershell
   git tag v0.15.0
   git push origin v0.15.0
   ```

3. The `Release images` workflow publishes `ghcr.io/<owner>/finanzguru-clone-api:0.15.0` and
   `…-web:0.15.0`. If the packages are private, the server logs in once with a read-only token
   (`read:packages`); the owner does that on the server.

## 2. Test the release locally

```powershell
$env:FINANCE_IMAGE_TAG = '0.15.0'; pnpm docker:release
```

Open `http://localhost:3000`, log in, check Einstellungen (backup, restore, Über die App shows
the version), then `pnpm docker:local:down`. The local test uses `apps/api/.env` and `data-local/`.

## 3. First rollout on the server

1. **State check (read-only)** – networks exist, planned address and MAC are unused, the stack
   folder does not exist yet, e.g.:

   ```sh
   docker network ls --format '{{.Name}}'
   docker network inspect <macvlan-network> -f '{{range .Containers}}{{.Name}} {{.IPv4Address}} {{.MacAddress}}{{println}}{{end}}'
   ```

2. **Stack folder** – create the stack folder, copy `compose.yaml` and `.env.example` (as `.env`)
   from this directory, fill `.env`: version, image owner, network names, address, MAC, domain,
   proxy names, `DATA_DIR`, **new** secrets (generate on the server, never shown in the chat):

   ```sh
   openssl rand -base64 48   # API_SESSION_SECRET
   openssl rand -base64 32   # API_ENCRYPTION_KEY
   ```

   The data folder must belong to uid 1000 (the containers run as `node`):
   `mkdir -p data && chown 1000:1000 data`.

3. **Start**:

   ```sh
   docker compose pull
   docker compose up -d
   docker ps --format 'table {{.Names}}\t{{.Status}}' | grep finance
   ```

   Both containers report `healthy` within about a minute.

4. **Check** – `https://<domain>` shows the login page at home and over VPN; from a mobile network
   without VPN the address does not answer.

   The proxy issues a certificate for the new host name on the first request (DNS challenge of
   the existing certificate resolver); existing certificates are not touched. Internal name
   resolution must point the host name to the proxy.

5. **Owner** – set the password once on the server:

   ```sh
   docker exec -it finance-api node dist/scripts/set-password.js
   ```

## 3b. Access from outside (tunnel with client certificate)

Like the owner's other apps: in the tunnel provider's account add a public host name for the
app's domain to the existing tunnel, pointing to the reverse proxy the same way as the other
host names, and add the host name to the client-certificate (mTLS) rule. Check: with the client
certificate the login page loads; without it the request is refused. The owner makes these
changes, or the agent with the owner's OK per change.

## 4. Move the owner's data

1. Local app: Einstellungen › Daten › **Sicherung herunterladen**.
2. Server app: Einstellungen › Daten › **Wiederherstellen** with that file, confirm.
3. Restart the API: `docker compose restart finance-api`.
4. Compare accounts, number of bookings and net worth with the local app.
5. Bank and broker show **Neu verbinden** (the server has its own encryption key):
   - Enable Banking: register `https://<domain>/api/sources/bank/callback` as return address in
     the Enable Banking control panel, then reconnect in Datenquellen.
   - Scalable: reconnect in Datenquellen. Scalable allows only loopback return addresses for
     self-hosted apps (`SCALABLE_REDIRECT_URI`, default `http://localhost:3000/…`), so after the
     login the new tab shows an error page: copy its full address into the field the app shows
     and choose **Verbindung abschließen**. Later syncs need no login; the server refreshes the
     access itself.
6. The restore brings the local owner and password along: log in with the local app's password
   (all sessions end with the restart).

## 5. Backups

`backup.sh` writes a consistent copy of the database into `<DATA_DIR>/backup/` while the app
runs, checks it and keeps the copies of the last 7 days (`app-YYYY-MM-DD.db`); copies with other
names, made by hand, are never removed. Run once by hand, then schedule after the owner's OK, e.g.:

```sh
./backup.sh
# crontab: 30 3 * * * /path/to/stack/backup.sh >> /var/log/finance-backup.log 2>&1
```

Restore a copy: stop the API, copy `backup/app-<date>.db` to `app.db` (remove `app.db-wal` and
`app.db-shm`), start the API.

## 6. Update

1. Einstellungen › Daten › Sicherung herunterladen (or `./backup.sh`).
2. Set `IMAGE_TAG` in `.env` to the new version.
3. `docker compose pull && docker compose up -d`; the database is upgraded on start.
4. Über die App shows the new version (the image carries it since 0.16; older images show 0.0.0).

## 7. Rollback

1. Set `IMAGE_TAG` back to the previous version.
2. If the newer version changed the database (new migration in Über die App), restore the copy
   from before the update (section 5).
3. `docker compose up -d`.

## 8. Server documentation

After the first rollout, add the address and MAC to the server's address table and the stack to
the server's stack overview; commit and push the homelab repository only after the owner's OK.
