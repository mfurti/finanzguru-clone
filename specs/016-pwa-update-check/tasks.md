# Tasks: Installable App, Update Check and Touch Polish (016)

**Input**: Design documents from `specs/016-pwa-update-check/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, quickstart.md

**Tests**: included (Constitution IV). One commit per task; gates per commit: lint, format check, typecheck, API and web unit tests, leak guard. Local dev server (web 3100 / API 3101) and a local production build only; no deployment tasks (release and server update follow the 015 runbook after the merge). New dependencies pinned to exact versions at least two weeks old.

## Phase 1: Setup

- [X] T001 Add `@vite-pwa/nuxt`, `@vite-pwa/assets-generator` (dev) and `sortablejs` + `@types/sortablejs` (dev) with exact versions to `apps/web/package.json`, update `pnpm-lock.yaml`; record name, version and license in the plan's dependency note (`specs/016-pwa-update-check/plan.md` › Technical Context).

## Phase 2: Foundational (blocking)

- [X] T002 Release images carry their version (research R5): `ARG APP_VERSION=0.0.0` + `ENV APP_VERSION=$APP_VERSION` in the runtime stages of `apps/api/Dockerfile` and `apps/web/Dockerfile`; `.github/workflows/release.yml` passes `build-args: APP_VERSION=${{ steps.meta.outputs.version }}`; after both images are pushed a job creates the GitHub Release with `gh release create "$GITHUB_REF_NAME" --generate-notes --verify-tag` (only for `v*` tags, `contents: write`); unit test in `apps/api/test/unit/app-version.spec.ts` that `appVersion()` returns `APP_VERSION` when set and `0.0.0` otherwise; `deploy/README.md` notes that Über die App shows the image version.
- [X] T003 Shared schemas in `packages/shared/src/schemas/`: owner settings fields `updateCheck: boolean` (default `true`) and `updateHintDismissed: string | null` (pattern `^\d+\.\d+\.\d+$`); `updateInfo` DTO per contracts/api.md (`status`: `off` | `unknown` | `development` | `available` | `current`, `failed`, `running`, `latest` `{ version, publishedAt, url } | null`, `lastSuccessAt`, `lastAttemptAt`, `hintDismissed`) (added to the `about` DTO in T014 together with its route); `categoryMoveInput = { parentId: string }`; schema unit tests in `packages/shared` (or `apps/api/test/unit/shared-schemas-016.spec.ts`).

## Phase 3: User Story 1 – Install the app (P1) 🎯 MVP

**Goal**: installable from Android, iOS and desktop with own name, icon, colours and standalone window.

**Independent test**: quickstart Q1–Q2.

- [X] T004 [US1] App icon: own SVG `apps/web/public/icon.svg` (compass mark on the primary colour, no third-party brand); `apps/web/pwa-assets.config.ts` + script `icons` in `apps/web/package.json` generating `pwa-192x192.png`, `pwa-512x512.png`, `maskable-icon-512x512.png`, `apple-touch-icon-180x180.png`, `favicon.ico` into `apps/web/public/`; generated files committed; unit test `apps/web/tests/pwa-assets.spec.ts` that every icon referenced by the manifest exists.
- [X] T005 [US1] Manifest and service worker in `apps/web/nuxt.config.ts` with the options in `apps/web/app-shell.config.ts` (not `pwa.config.ts`: the module loads that name by itself; module skipped under Vitest) (research R1–R3): `pwa` module with `registerType: 'prompt'`, manifest (`name` "Vermögenskompass", `short_name` "Kompass", `lang` `de`, `start_url` `/`, `scope` `/`, `display` `standalone`, colours, icons), Workbox `globPatterns` only for `_nuxt/**`, icons, fonts, `offline.html`; `navigateFallback: null`; no `runtimeCaching`; `/sw.js` and `/manifest.webmanifest` with `Cache-Control: no-cache`; CSP adds `worker-src 'self'` and `manifest-src 'self'`; `app.head` with `theme-color` for light and dark (`media`), `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style` `black-translucent`, `apple-mobile-web-app-title`, `apple-touch-icon`; unit test `apps/web/tests/pwa-config.spec.ts` on the exported config (no runtime caching, no `/api` pattern, CSP directives present).
- [X] T006 [US1] External links open outside the installed window (FR-003): links to other hosts (bank/broker login, release notes) use `target="_blank" rel="noopener noreferrer"` via a shared helper in `apps/web/app/utils/external-link.ts` used by the Scalable login link and the release link (T015); bank and broker login redirects that must return to the app (callback) stay `window.location.assign`; same-host downloads unchanged; component test `apps/web/tests/external-link.spec.ts`.
- [X] T007 [US1] Playwright `e2e/us016-install.spec.ts` against the local production build (new `e2e` project or `webServer` entry using `pnpm --filter web preview` + API): manifest served with the required fields, service worker registered with scope `/`, page has `theme-color` for both schemes; quickstart Q1–Q2 noted as owner check.

## Phase 4: User Story 2 – Never stale figures (P1)

**Goal**: only the app shell on the device, offline notice, "Neu laden" after a server update.

**Independent test**: quickstart Q3–Q5.

- [X] T008 [US2] Offline page `apps/web/public/offline.html` (static, German "Keine Verbindung zum Server", "Erneut versuchen" reloading the current address, own inline styles in light and dark, no amounts) and Workbox navigation handler: navigations `NetworkOnly`, on failure the precached `offline.html` (custom `navigateFallback`-free handler via `workbox.runtimeCaching` with `handlerDidError` only for `request.mode === 'navigate'`, no cache name for answers); in-app notice when `/api` calls fail with a network error: `apps/web/app/components/common/OfflineNotice.vue` mounted in the default layout; component test `apps/web/tests/offline-notice.spec.ts`.
- [X] T009 [US2] New-version notice `apps/web/app/components/common/AppUpdateNotice.vue` using the PWA module's `needRefresh`/`updateServiceWorker`: shows "Neue Version verfügbar" + "Neu laden" when the app becomes visible or opens; never reloads by itself (FR-006); logout clears nothing but leads to login as before (FR-007, verify `useAuth` logout path); i18n keys in `apps/web/i18n/locales/de.json`; component test `apps/web/tests/app-update-notice.spec.ts` with a mocked registration.
- [X] T010 [US2] Playwright `e2e/us016-offline.spec.ts` on the production build: after loading the overview, Cache Storage contains no URL under `/api` and no HTML of logged-in pages (Q3); with the network set offline a navigation shows the offline page and no amounts (Q4); Q5: the service worker waits for SKIP_WAITING instead of taking over; the notice itself is covered by the component test (the server answers the update request with the build-time ETag, so a second version cannot be faked in one build) and checked manually in quickstart Q5.

## Phase 5: User Story 3 – Update check (P2)

**Goal**: running vs. newest version under Über die App, dismissable hint, on/off, quiet failures.

**Independent test**: quickstart Q6–Q9.

- [X] T011 [P] [US3] Domain: `apps/api/src/domain/version.ts` with `parseVersion` (strict `MAJOR.MINOR.PATCH`, optional leading `v`, else `null`), `compareVersions`, `updateStatus(settings, state, running)` returning `off` | `unknown` | `development` | `available` | `current` in the order of data-model.md; unit tests `apps/api/test/unit/version.spec.ts` (pre-release and malformed tags ignored, `0.0.0`/`sha-…` → `development`).
- [X] T012 [US3] Release client `apps/api/src/modules/about/release-client.ts`: only `GET https://api.github.com/repos/<UPDATE_CHECK_REPOSITORY>/releases/latest`, allowlist check before every call, no credentials, `User-Agent: Vermoegenskompass-Update-Check`, `Accept: application/vnd.github+json`, 10 s timeout, maps `tag_name`/`published_at`/`html_url` (URL must be `https://github.com/` + repository), rejects anything else; `UPDATE_CHECK_REPOSITORY` in `apps/api/src/config/env.schema.ts` (pattern `owner/name`, default the public project repository) and `deploy/.env.example` comment; unit tests `apps/api/test/unit/release-client.spec.ts` with a stubbed fetch (ok, 404, 403 rate limit, timeout, foreign URL).
- [X] T013 [US3] `UpdateCheckService` + `UpdateCheckScheduler` in `apps/api/src/modules/about/` (research R7): state in `user_setting` key `update_check.state` (`lastAttemptAt`, `lastSuccessAt`, `outcome` `ok` | `failed` | `never`, `release` `{ version, publishedAt, url } | null`; a failure keeps `release`); next check 24 h after the last attempt, at least 1 minute after start; off clears the timer, on re-plans (settings `change` event); `check({ force })` with 60 s cooldown; settings `updateCheck` and `updateHintDismissed` in `apps/api/src/modules/settings/`; unit tests `apps/api/test/unit/update-check.spec.ts` (planning, cooldown, off → no call, failure keeps result).
- [X] T014 [US3] Routes per contracts/api.md: `GET /api/about` adds `update`; `POST /api/about/update-check` (200 with `update`, 409 "Update-Prüfung ist ausgeschaltet" when off, failure → 200 `failed: true`); `PATCH /api/settings` accepts both new fields; API e2e `apps/api/test/e2e/update-check.e2e-spec.ts` with the release client stubbed (available, current, development, failed, off, dismissed).
- [X] T015 [US3] Web: update card on `apps/web/app/pages/settings/about.vue` (`apps/web/app/components/settings/UpdateCard.vue`: running, newest with date, last check, "Was ist neu" link via T006 helper, states "Aktuell" / "Update verfügbar" + pointer "Update auf dem Server: siehe Runbook" / "Prüfung nicht möglich, zuletzt erfolgreich am …" / "Update-Prüfung ausgeschaltet", "Jetzt prüfen"); switch "Täglich nach Updates suchen" in the same card (Über die App, next to the versions); hint `apps/web/app/components/common/UpdateHint.vue` in the default layout (small, dismissable, stores `updateHintDismissed`); dates via `formatDateTime` (Europe/Berlin); i18n `de.json`; component tests `apps/web/tests/update-card.spec.ts`, `apps/web/tests/update-hint.spec.ts`.
- [X] T016 [US3] Playwright `e2e/us016-update-check.spec.ts` with the API's release source stubbed through a test-only env (`UPDATE_CHECK_FAKE_RELEASE`, honoured only when `NODE_ENV=test`): card shows "Update verfügbar", hint appears once and stays hidden after dismissing, switching off shows "Update-Prüfung ausgeschaltet" (Q6, Q9).

## Phase 6: User Story 4 – Charts by finger (P2)

**Goal**: sideways drag moves the readout, no text selection, vertical swipes scroll.

**Independent test**: quickstart Q10.

- [X] T017 [US4] Shared touch behaviour: class `.chart-touch` in `apps/web/app/assets/css/main.css` (`user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; touch-action: pan-y;`) and `apps/web/app/utils/chart-touch.ts` + directive `v-chart-touch` (`apps/web/app/plugins/chart-touch.ts`): touch pointer moves are forwarded as `mousemove` to the element under the finger (the chart libraries move their readout on mouse events only), lifting or cancelling sends `mouseout`; mouse and pen untouched; unit test `apps/web/tests/chart-touch.spec.ts`.
- [ ] T018 [US4] Apply to every chart with a readout (research R8 inventory): ECharts-based `NetWorthChart`, `PerformanceChart`, `CompareChart`, `ReturnViews`, `CashflowBars`, `MonthBars`, `SankeyChart`, `DividendHistory`, `AccountDetail`, `pages/investments/[instrumentId].vue` get `.chart-touch` on the container and `tooltip.triggerOn: 'mousemove|click'`; hand-drawn `DonutChart` and `Sparkline` (and any SVG chart found) switch mouse handlers to `useChartPointer`; component tests for one ECharts and one SVG chart (`apps/web/tests/chart-touch.spec.ts`).
- [ ] T019 [US4] Playwright `e2e/us016-chart-touch.spec.ts` on the mobile project (touch enabled): drag sideways across the net worth chart and a budget chart → readout text changes, `window.getSelection().toString()` is empty; vertical swipe scrolls the page.

## Phase 7: User Story 5 – Reorganise subcategories (P2)

**Goal**: move subcategories by drag or menu, colour and kind follow the target, dividers between groups.

**Independent test**: quickstart Q11–Q13.

- [ ] T020 [US5] API: `CategoriesService.move(id, parentId)` + `POST /api/categories/:id/move` in `apps/api/src/modules/categories/` per contracts/api.md (404 unknown, 400 "Nur Unterkategorien können verschoben werden", 400 "Ziel muss eine Hauptkategorie sein", 400 "Unterkategorie ist bereits in dieser Kategorie", 409 "In dieser Kategorie gibt es schon „<Name>“"; sets `parentId`, `color` = target colour, `kind` = target kind in one transaction; returns the tree); check every report that groups by main category (budget, cash flow, Sankey, analysis) reads the parent at query time so past periods follow, fix any that stores the parent; unit tests + API e2e `apps/api/test/e2e/category-move.e2e-spec.ts` (bookings, rules and budget kept; sums of both parents change for a past month).
- [ ] T021 [US5] Web: `apps/web/app/pages/settings/categories.vue` (and its components) – SortableJS shared group across subcategory lists (mouse and touch, handle on the row, drop in another list calls move, same list no-op), "Verschieben nach…" in each subcategory's menu listing main categories (keyboard usable), confirmation when the kind changes naming the effect on bookings, error toast with the API message; dividers between main-category groups (`border-b border-default`, none after the last); component tests `apps/web/tests/category-move.spec.ts` (menu move, kind confirmation, name clash message, divider count = groups − 1).
- [ ] T022 [US5] Playwright `e2e/us016-category-move.spec.ts` (desktop and mobile projects): move a subcategory by menu and by drag; new parent's colour shown; bookings filter by the subcategory still lists its bookings.

## Phase 8: Polish

- [ ] T023 Quickstart run Q1–Q13 on the local production build and the dev server, results in `specs/016-pwa-update-check/quickstart.md` (status table); Q14 (installed iPhone app from outside with client certificate) left for the owner after the next release; README section "App installieren" in `README.md`; spec status "Implemented" in `specs/016-pwa-update-check/spec.md`.

## Dependencies

- T001 → T002 → T003 → US1 (T004 → T005 → T006 → T007) → US2 (T008 → T009 → T010).
- US3 (T011 → T012 → T013 → T014 → T015 → T016) needs T002, T003 and T006 (link helper).
- US4 (T017 → T018 → T019) needs only T001; independent of US1–US3.
- US5 (T020 → T021 → T022) needs T001 (SortableJS) and T003 (move input); independent of US1–US4.
- T023 last.

## Parallel Opportunities

- T011 (pure domain) can run alongside US1/US2 work.
- US4 and US5 touch different files from US1–US3 and from each other; with separate sessions they could run in parallel, but commits stay one per task on one branch.

## Implementation Strategy

1. MVP: Setup + Foundational + US1 + US2 (installable app that never shows stale figures).
2. Then US3 (update check), US4 (charts by finger), US5 (subcategories), each a complete, testable increment.
3. Polish with the quickstart run; release and server update afterwards through the 015 runbook (not part of this feature).
