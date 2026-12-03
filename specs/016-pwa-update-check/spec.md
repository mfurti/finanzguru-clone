# Feature Specification: Installable App, Update Check and Touch Polish

**Feature Branch**: created with the issue (`gh issue develop`)

**Created**: 2026-12-02

**Status**: Implemented (local production build and dev server 2026-12-03; phone installation and the installed iPhone app from outside are the owner's checks after the next release)

**Input**: User description: "Feature 016: PWA installation and image update check. (A) Installable app: the owner installs Vermögenskompass on phone (Android, iOS) and desktop from the browser; own name, icon, start screen, standalone window, theme colours for light/dark; only the app shell is kept on the device, financial data never; offline notice instead of stale figures; after a server update the installed app offers 'Neu laden'. Risk: installed iOS apps and the client-certificate access from outside. (B) Update check for the server image, like Bambuddy: running version vs. newest published version under Einstellungen › Über die App, with link to the changes and an 'Update verfügbar' notice (small hint in the app, dismissable per version); check on the server, at most once a day and on demand, can be switched off, sends no owner data, failures show a quiet note. The update itself stays manual. Out of scope: push notifications, offline editing, automatic updates, app stores." Added by the owner on 2026-12-02: on the phone, dragging the chart cursor must not select text and must work like the mouse; in Einstellungen › Kategorien & Regeln subcategories can be moved to another category and take its colour; categories are separated by subtle divider lines.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Install the app on phone and desktop (Priority: P1)

The owner opens the app's address in the browser on their phone or computer and adds it to the home screen or installs it as an app. From then on it starts from its own icon, in its own window without browser bars, with the app's name, colours and a start screen, and opens the login page or, when still logged in, the overview.

**Why this priority**: Daily use on the phone is the main reason for the feature; everything else builds on an installable app.

**Independent Test**: Open the app address on an Android phone, an iPhone and a desktop browser; install it; start it from the icon; it shows the app's own icon and name, runs without browser bars and lands on login or overview.

**Acceptance Scenarios**:

1. **Given** the app address is open in a supporting browser, **When** the owner chooses "install" or "add to home screen", **Then** an icon named "Vermögenskompass" (short name on small screens) with the app's logo appears.
2. **Given** the installed app, **When** the owner starts it, **Then** it opens in its own window without address bar, shows a start screen in the app's colours and then the login page or, with a valid session, the overview.
3. **Given** the device uses dark mode, **When** the installed app starts, **Then** window and status bar colours match the dark theme; in light mode they match the light theme.
4. **Given** the installed app, **When** the owner follows a link that leaves the app (e.g. the bank's or broker's login page), **Then** it opens in the browser and the app stays where it was.

---

### User Story 2 - Never stale figures, always current app code (Priority: P1)

The installed app starts quickly because its own code, styles, fonts and icons are kept on the device, but every figure comes fresh from the server. Without a connection it says so clearly. After the owner updated the server, the installed app notices the new version and offers to reload instead of running old code against the new server.

**Why this priority**: A finance app must never show outdated amounts as if they were current, and old app code against a new server could show wrong figures or fail.

**Independent Test**: Install, load the overview, switch the device offline and restart the app: an offline notice appears and no amounts. Then publish a new app version on the test server: the open app offers "Neu laden" and shows the new version after reloading.

**Acceptance Scenarios**:

1. **Given** the installed app without connection, **When** the owner starts it or changes the page, **Then** a clear notice "Keine Verbindung zum Server" appears with a "Erneut versuchen" action, and no amounts, bookings or account data are shown.
2. **Given** the app was used, **When** the device's stored app data is inspected, **Then** it contains no amounts, bookings, account names or other server answers, only the app's own code, styles, fonts and icons.
3. **Given** the server runs a newer app version than the one kept on the device, **When** the owner opens or returns to the app, **Then** a notice "Neue Version verfügbar" with "Neu laden" appears; after reloading the new version runs.
4. **Given** the owner ignores the notice, **When** they continue, **Then** the app keeps working until the next start, which uses the new version.
5. **Given** the owner logs out, **When** the app is started again, **Then** the login page appears; nothing from the previous session is shown.

---

### User Story 3 - See when a new server version is available (Priority: P2)

Like other self-hosted apps, Vermögenskompass tells the owner when a newer version has been published. Under Einstellungen › Über die App the owner sees the running version, the newest published version, when this was last checked, and a link to what changed. When an update exists, a small, dismissable hint appears in the app. Updating the server stays the owner's own step following the runbook.

**Why this priority**: Without it the owner has to remember to look for releases; it is useful but the app works without it.

**Independent Test**: With a running version older than the newest published one, open Über die App: both versions, check time, link and "Update verfügbar" are shown, and the hint appears once in the app; with the same version "Aktuell" is shown and no hint.

**Acceptance Scenarios**:

1. **Given** the running version is older than the newest published version, **When** the owner opens Über die App, **Then** it shows the running version, the newest version with its release date, the time of the last check, a link "Was ist neu" to the changes, and "Update verfügbar" with a short pointer to the update steps.
2. **Given** an update is available, **When** the owner uses the app, **Then** a small hint "Version X verfügbar" appears; after dismissing it, it does not appear again for this version, but again for a later one.
3. **Given** the running version equals or is newer than the newest published version, **When** the owner opens Über die App, **Then** it shows "Aktuell" and no hint appears anywhere.
4. **Given** the owner presses "Jetzt prüfen", **When** the check finishes, **Then** the shown newest version and check time are updated within a few seconds.
5. **Given** the check cannot reach the release source (offline, refused, rate limited), **When** the owner opens Über die App, **Then** a quiet note "Prüfung nicht möglich, zuletzt erfolgreich am …" appears; no error page, no hint, the rest of the app is unaffected.
6. **Given** the owner switched the update check off in the settings, **When** time passes or the app starts, **Then** no request leaves the server for the check, and Über die App shows "Update-Prüfung ausgeschaltet" with the running version.

---

### User Story 4 - Read chart values with the finger (Priority: P2)

On the phone the owner drags a finger across a chart (net worth, cash flow, budget analysis and the other charts with a value readout) to read the value at each point, just as with the mouse pointer on the desktop. Nothing on the page gets selected or highlighted while doing so.

**Why this priority**: The installed app is used mostly on the phone; today the readout is awkward there because the finger selects text instead of moving the cursor.

**Independent Test**: On a phone (or a touch emulation) touch a chart and drag sideways: the readout follows the finger point by point, no text is selected, no selection handles or copy menu appear; lifting the finger ends the readout like leaving with the mouse.

**Acceptance Scenarios**:

1. **Given** a chart with a value readout on a touch device, **When** the owner touches it and drags sideways, **Then** the cursor and the readout follow the finger to the nearest data point, as the mouse does on the desktop.
2. **Given** the owner drags across the chart, **When** the finger passes over labels, legends or the page around it, **Then** no text is selected and no system selection menu or magnifier appears.
3. **Given** the owner swipes mainly up or down over a chart, **When** the gesture starts, **Then** the page scrolls as usual; only a mainly sideways drag moves the cursor.
4. **Given** the owner lifts the finger, **When** the touch ends, **Then** the readout behaves as when the mouse leaves the chart.
5. **Given** a long press on text outside the charts, **When** the owner wants to copy it, **Then** text selection still works there.

---

### User Story 5 - Reorganise subcategories (Priority: P2)

Under Einstellungen › Kategorien & Regeln the owner moves a subcategory from one category to another, for example "Handy" from "Lebenshaltung" to a new "Kommunikation". The subcategory takes the colour of its new category. The categories in the list are separated by subtle divider lines so the groups are easy to tell apart.

**Why this priority**: The owner's categories grow over time; today a misplaced subcategory has to be deleted and recreated, which loses its bookings and rules.

**Independent Test**: Move a subcategory with bookings, rules and a budget to another category, by dragging and by the "Verschieben nach…" action; it appears under the new category in its colour, keeps all bookings and rules, and the sums of both categories change accordingly.

**Acceptance Scenarios**:

1. **Given** the category list, **When** the owner drags a subcategory onto another category (mouse or finger), **Then** it is moved there, shown at the end of that category's subcategories, and takes that category's colour.
2. **Given** a subcategory, **When** the owner chooses "Verschieben nach…" and a target category, **Then** the same move happens without dragging (also usable with the keyboard).
3. **Given** the moved subcategory has bookings, rules and a budget, **When** the move is done, **Then** they all still belong to it; overviews, budgets of the parent categories and charts count it under the new category from then on, also for past months.
4. **Given** the target category already has a subcategory with the same name, **When** the owner moves it there, **Then** the move is refused with a clear message and nothing changes.
5. **Given** the target category is of the other kind (income vs. expense), **When** the owner moves a subcategory there, **Then** the subcategory takes the target's kind as well, after a confirmation that names the effect on its bookings.
6. **Given** the category list, **When** it is shown, **Then** each main category with its subcategories is separated from the next by a subtle divider line in the app's neutral border style, in light and dark mode.

### Edge Cases

- The browser does not offer installation (e.g. a desktop browser without support): the app works as before in the browser; nothing breaks.
- From outside the home network the access needs the client certificate; an installed app on iOS may not present it. At home and over VPN the installed app must work; from outside the owner can always use the browser. The result on the owner's devices is recorded.
- The session expires while the installed app is open: the next action leads to the login page, as in the browser.
- The server is updated while a form is open: the "Neu laden" notice does not discard input without the owner's action.
- The newest published version is a pre-release or a malformed tag: it is ignored; only regular versions count.
- The running version is a local development build without version number: the check shows the newest version but no "Update verfügbar".
- The check runs while the server has no internet access: it fails quietly and retries at the next daily check.
- The owner dismissed the hint for version X and then version Y appears: the hint shows again for Y.
- A chart is so small that a sideways drag and a scroll are hard to tell apart: scrolling wins; the readout still works by tapping a point.
- A subcategory is dragged onto itself, onto its current category or outside any category: nothing changes.
- A main category cannot be dropped into another category; only subcategories move (categories stay two levels deep).
- A subcategory is moved while a booking list or budget is open in another tab: after reloading it shows the new grouping.

## Requirements *(mandatory)*

### Functional Requirements

**Installable app**

- **FR-001**: The app MUST be installable from supporting browsers on Android, iOS/iPadOS and desktop, with the name "Vermögenskompass", a short name, the app's logo in all required sizes (including a version suitable for round and square masks and for iOS home screens) and a start address that opens the login page or the overview.
- **FR-002**: The installed app MUST open in its own window without browser controls, with a start screen and window colours that follow the app's light and dark themes.
- **FR-003**: Links to other sites (bank, broker, release notes) MUST open outside the installed app's window.

**Data on the device**

- **FR-004**: The app MAY keep only its own code, styles, fonts, icons and images on the device to start faster. It MUST NOT keep server answers, amounts, bookings, account or person data, or anything that requires login, on the device for offline use.
- **FR-005**: Without a connection to the server the app MUST show a clear offline notice with a retry action instead of any figures.
- **FR-006**: When the server provides a newer app version than the one kept on the device, the app MUST notice it at the latest when opened or brought to the front and MUST offer "Neu laden"; it MUST NOT reload by itself while the owner has unsaved input.
- **FR-007**: Logging out MUST leave nothing from the session visible when the app is started again.
- **FR-008**: The existing security rules of the app (only its own host, login, session cookies, security headers) MUST stay in force for the installed app.

**Update check**

- **FR-009**: The server MUST determine the newest published regular version of the project (version tags of the public repository, pre-releases ignored) and compare it with the running version.
- **FR-010**: The check MUST run on the server, not in the browser, at most once per day automatically and additionally when the owner presses "Jetzt prüfen"; repeated presses within a short time MUST NOT cause repeated requests.
- **FR-011**: The check MUST send no owner data: no account data, no identifiers of the owner or installation, only a plain anonymous request for the public version list.
- **FR-012**: Einstellungen › Über die App MUST show the running version, the newest published version with its date, the time of the last successful check, a link to the changes of the newest version, and the state "Aktuell", "Update verfügbar" (with a pointer to the update steps in the runbook), "Prüfung nicht möglich" or "Update-Prüfung ausgeschaltet".
- **FR-013**: When an update is available, the app MUST show a small, non-blocking hint that the owner can dismiss; a dismissed hint MUST stay hidden for that version and appear again for a newer one.
- **FR-014**: The owner MUST be able to switch the update check on and off in the settings; it is on by default. When off, no check request leaves the server.
- **FR-015**: A failed check MUST NOT show an error page, block the app or remove the last successful result; it MUST be retried at the next scheduled check.
- **FR-016**: The app MUST NOT update itself or the server; updating stays the owner's manual step following the runbook.

**Charts on touch devices**

- **FR-017**: Every chart with a value readout MUST let the owner move its cursor by dragging a finger, point by point like the mouse pointer, and end the readout when the finger is lifted.
- **FR-018**: While dragging on a chart, no text on the page MUST be selected and no system selection menu, magnifier or callout MUST appear; text outside charts stays selectable.
- **FR-019**: Mainly vertical swipes over a chart MUST keep scrolling the page.

**Categories**

- **FR-020**: In Einstellungen › Kategorien & Regeln the owner MUST be able to move a subcategory to another main category by dragging (mouse and touch) and by a "Verschieben nach…" action usable with the keyboard.
- **FR-021**: A moved subcategory MUST take the colour of its new main category, and its kind (income/expense) when the target has the other kind, after a confirmation in that case.
- **FR-022**: A move MUST keep the subcategory's bookings, rules, budgets and name; all sums, budgets and charts MUST count it under the new main category, for past periods as well.
- **FR-023**: A move to a main category that already has a subcategory of the same name MUST be refused with a clear message; main categories cannot be moved into others.
- **FR-024**: The list MUST separate main categories by subtle divider lines in the app's neutral border style, in light and dark mode.

### Key Entities

- **App shell**: the app's own code, styles, fonts, icons and images, with a version; the only content kept on the device.
- **Release information**: newest published version, its date and the link to its changes, the time of the last successful check and the last check result; kept on the server.
- **Update check setting**: on/off, part of the owner's settings.
- **Dismissed hint**: the version for which the owner hid the update hint.
- **Category**: main category with subcategories; a subcategory has one main category, a name unique within it, a colour and a kind, both taken from its main category when moved.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The owner installs the app on an Android phone, an iPhone and a desktop browser in under 1 minute each, and it starts from its icon in its own window.
- **SC-002**: A second start of the installed app shows the login page or overview within 2 seconds on the home network.
- **SC-003**: With the device offline, 0 amounts or bookings are shown; the offline notice appears within 2 seconds.
- **SC-004**: An inspection of the data kept on the device after normal use finds 0 server answers, amounts or account data.
- **SC-005**: After a server update, the installed app shows the "Neu laden" notice at its next opening in 100% of the tests, and after reloading shows the new version in Über die App.
- **SC-006**: When a newer version is published, Über die App shows "Update verfügbar" at the latest 24 hours later, or immediately after "Jetzt prüfen".
- **SC-007**: With the check switched off, 0 check requests leave the server over 48 hours.
- **SC-008**: With the release source unreachable, the app shows no error page and every other page works unchanged.
- **SC-009**: On a phone, dragging across each chart with a readout shows the values of all points it passes and selects 0 characters of text.
- **SC-010**: Moving a subcategory takes under 10 seconds, keeps 100% of its bookings and rules, and shows it in the new category's colour at once.

## Assumptions

- The app is reached over HTTPS at the owner's address (feature 015); installation requires it.
- Versions follow the existing tag scheme (`vMAJOR.MINOR.PATCH`) of the public repository, and each tag has published images; the running version is the one the app already shows in Über die App.
- The public repository's version list can be read without login; its usage limits are far above one check per day.
- Release notes are reachable at the public repository; the link may point to the tag or the comparison with the running version.
- Times follow Europe/Berlin; texts are German like the rest of the app.
- Whether an installed iOS app presents the client certificate from outside is not under the app's control; the owner checks it on their devices, and the browser remains the way from outside if not.
- A subcategory's own colour is replaced by the new main category's colour on a move; the owner can change it afterwards as before.
- Out of scope: moving main categories into others, three category levels, push notifications, offline viewing or editing of data, automatic updates of app or server, distribution through app stores, multi-user operation.
