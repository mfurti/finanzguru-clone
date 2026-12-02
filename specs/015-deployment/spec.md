# Feature Specification: Deployment to the Owner's Server

**Feature Branch**: created with the issue (`gh issue develop`)

**Created**: 2026-11-27

**Status**: Implemented (rollout 2026-12-02: v0.15.2 on the owner's server; update and rollback rehearsed)

**Input**: User description: "Deployment (015) of Vermögenskompass to the owner's self-hosted Docker server: compose file and example settings following the server's rules, web container with fixed LAN address and fixed hardware address, health checks, reverse proxy with the owner's domain, images from the registry with a pinned version, app ready to run behind the proxy, rollout runbook with the owner's approval for every server step, data migration, backups, rollback. LAN/VPN only. No private values in the public repository."

## Clarifications

### Session 2026-11-27

- Q: Reachable from where? → A: From the home network and the owner's VPN, and from outside through the owner's existing tunnel with client certificates (mTLS), exactly like the owner's other apps (updated 2026-12-02). No port is opened to the internet.
- Q: Who runs commands on the server? → A: The agent prepares each step and runs it only after the owner's explicit OK in the chat; reading the current state with filtered, read-only queries is part of the preparation.
- Q: How do the owner's current local data get to the server? → A: With the app's own backup and restore (014). Connections to bank and broker are set up again on the server because the server uses its own secret keys.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The app runs on the owner's server (Priority: P1)

The owner opens the app at their own address from any device at home or over their VPN, logs in and works with it like on the local dev server. The app restarts by itself after a server reboot and reports when it is unhealthy.

**Why this priority**: This is the purpose of the feature; everything else supports it.

**Independent Test**: Start the stack from the repository's deployment files with a filled settings file; the address answers with the login page over HTTPS, both containers report healthy, and the app is not reachable from the internet.

**Acceptance Scenarios**:

1. **Given** the deployment files and a filled settings file on the server, **When** the owner approves the start, **Then** the web part gets the fixed LAN address and fixed hardware address, joins the reverse proxy, and both parts report healthy within 2 minutes.
2. **Given** the running stack, **When** the owner opens the address at home, over VPN or from outside with their client certificate, **Then** the login page loads over HTTPS with a valid certificate; from outside without the client certificate the address is refused.
3. **Given** the stack runs, **When** the server restarts, **Then** both parts come back without manual steps.
4. **Given** the app part is not healthy yet, **When** the stack starts, **Then** the web part waits for it.

---

### User Story 2 - Release, update and roll back safely (Priority: P1)

The owner publishes a version; the server runs exactly that version. An update moves to a newer version only on the owner's command, and a bad update is undone by going back to the previous version without data loss.

**Why this priority**: A finance app must never change under the owner's feet or lose data on an update.

**Independent Test**: Publish two versions, run the first, update to the second, roll back to the first; the data stay intact and the shown version matches each time.

**Acceptance Scenarios**:

1. **Given** a new version number is published, **When** the release runs, **Then** images for both parts exist with that exact version.
2. **Given** the server runs version A, **When** the owner sets version B and approves, **Then** version B runs and the database is upgraded once on start.
3. **Given** version B misbehaves, **When** the owner sets version A again (with the backup from before the update when the database schema changed), **Then** the app runs as before the update.
4. **Given** no command from the owner, **When** a newer image exists, **Then** nothing on the server changes by itself.

---

### User Story 3 - The owner's data move to the server and stay safe (Priority: P2)

The owner moves their current data from the local app to the server, connects bank and broker again, and the server keeps consistent daily copies of the data.

**Why this priority**: Without the owner's data the server app is empty; without copies a disk problem loses everything.

**Independent Test**: Download a backup locally, restore it on the server, compare counts and sums; run the copy job and restore one of its copies in a test stack.

**Acceptance Scenarios**:

1. **Given** a backup of the local app, **When** the owner restores it on the server and the app restarts, **Then** accounts, bookings and sums match the local app.
2. **Given** the restored data, **When** the owner opens the data sources, **Then** bank and broker show as "needs reconnect" and can be connected again at the new address.
3. **Given** the daily copy job, **When** it runs while the app is in use, **Then** it produces a consistent copy that opens and passes an integrity check; copies older than the retention period are removed.

---

### User Story 4 - The server stays documented and tidy (Priority: P3)

The server's own documentation lists the new stack and its fixed addresses, so no address is given out twice.

**Why this priority**: Prevents address conflicts and duplicate devices in the router.

**Independent Test**: The server's address table and stack overview contain the new entries after the rollout.

**Acceptance Scenarios**:

1. **Given** the rollout, **When** it is finished, **Then** the server's address table names the new LAN address and hardware address and the stack overview names the new stack.

### Edge Cases

- The planned LAN address is already in use: the rollout stops before starting the stack and the owner picks another one.
- The settings file misses a required value: the app part refuses to start with a clear message naming the missing setting (never its value).
- A backup from a newer app version is restored on an older server version: refused (014 restore rule).
- The image of a version cannot be pulled: the running version keeps running.
- The copy job runs during a restore or an update: it skips that run and reports it.
- The proxy sends the client address in a header: the login limit counts per client, not per proxy.
- The certificate cannot be issued: the address shows a proxy error; the app itself stays unchanged.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The repository MUST contain the deployment files (stack definition and an example settings file). They MUST NOT contain private values: no LAN addresses, hardware addresses, domain names, host names, server paths or secrets. Every such value comes from the server's git-ignored settings file.
- **FR-002**: The stack definition MUST follow the server's rules: top-level order name, networks, services; the existing LAN network and the existing proxy network declared as external and never created or changed; only folder mounts with an explicit host path; secrets only in the settings file.
- **FR-003**: The web part MUST run from the published image with a pinned version, with a fixed LAN address, a fixed hardware address, membership in the proxy network, a health check and an automatic restart.
- **FR-004**: The web part MUST be published only through the reverse proxy on the owner's domain, over HTTPS with the certificate method the server already uses, on the internal HTTPS entry and with the server's standard security middleware. Access from outside MUST go only through the owner's existing tunnel with client-certificate check, configured like the owner's other apps. No port may be opened to the internet.
- **FR-005**: The app part MUST run from the published image with the same pinned version, only on the stack's internal network, with a health check, an automatic restart and one data folder for the database, uploaded logos, local logos and a staged restore.
- **FR-006**: The web part MUST start only after the app part is healthy.
- **FR-007**: The app MUST work behind the proxy: client addresses for the login limit come from the proxy's forwarded headers, and session cookies are marked secure.
- **FR-008**: Publishing a version number MUST build and publish images for both parts tagged with that version; nothing is published on ordinary merges.
- **FR-009**: The documentation MUST include a rollout runbook in which every command on the server is listed, explained and run only after the owner's OK; reading the current state uses filtered queries that never print secrets or settings values.
- **FR-010**: The runbook MUST include a local test of the same images, the check that the planned LAN address is free, the first start, the data migration by backup and restore with new secret keys, reconnecting bank and broker including updating their return addresses to the new domain, and the entries in the server's address table and stack overview.
- **FR-011**: A copy job MUST produce consistent copies of the database while the app runs, keep them for 7 days, and be scheduled only after the owner's OK.
- **FR-012**: The runbook MUST describe update and rollback by version number, including a backup before every update.
- **FR-013**: The rollout MUST NOT change the server's proxy or LAN networks, firewall, router port forwarding or automatic updates.

### Key Entities

- **Stack definition**: the two app parts, their networks, folders, health checks and proxy settings, with placeholders for private values.
- **Settings file (server only)**: private values (addresses, domain, secrets, version) for the stack; never in the repository.
- **Release**: a version number with one image per app part.
- **Data copy**: a consistent snapshot of the database with its date, kept 7 days.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: After approval, the stack is running and healthy within 2 minutes; the login page loads at the owner's address over HTTPS at home and over VPN.
- **SC-002**: From outside the home network and VPN, the address answers only with a valid client certificate; without it the request is refused before it reaches the app.
- **SC-003**: After the data migration, account count, booking count and total net worth on the server equal the local app.
- **SC-004**: An update and a rollback each take under 5 minutes of the owner's time and lose no data.
- **SC-005**: A scan of the repository finds no private LAN address, hardware address, domain, host name, server path or secret.
- **SC-006**: Every copy from the copy job opens and passes an integrity check; never more than 7 days of copies exist.
- **SC-007**: No command changed anything on the server without the owner's OK in the chat.

## Assumptions

- The server already runs a container engine, the reverse proxy with automatic certificates for the owner's domain, the LAN network for containers with fixed addresses, and internal name resolution of the owner's domain; this feature uses them unchanged.
- Images are published in the existing image registry of the repository; if the server needs a read-only login to pull them, the owner provides it on the server.
- The server's documentation (compose rules, address table, stack overview) is the authority for style and addresses; its changes are committed only with the owner's OK.
- Times follow Europe/Berlin.
- Out of scope: opening a port to the internet, changing networks, firewall or router, automatic updates, multi-user operation. The tunnel entry and its client-certificate rule are set up in the tunnel provider's account by the owner (or by the agent with the owner's OK per change).
