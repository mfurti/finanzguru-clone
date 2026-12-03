# Research: Installable App, Update Check and Touch Polish (016)

## R1 – Installable app and service worker

- **Decision**: `@vite-pwa/nuxt` (exact version pinned in T001, at least two weeks old) with `registerType: 'prompt'` and a generated service worker (Workbox `generateSW`). Precache only the built client assets under `/_nuxt/`, the icons, fonts and one static offline page (`/offline.html`). No runtime caching at all: navigations and `/api/**` always go to the network (`NetworkOnly`); when a navigation fails, the service worker answers with the precached offline page. `navigateFallback` is not used (it would serve a cached app shell for pages that need login and fresh data).
- **Rationale**: the module is the standard way for Nuxt, keeps the manifest and service worker in the build, and exposes `needRefresh`/`updateServiceWorker` for the "Neu laden" notice (FR-006). Precache-only plus `NetworkOnly` guarantees FR-004 (no server answers on the device).
- **Alternatives**: hand-written service worker (more code to keep correct, no precache manifest); `navigateFallback` to an SSR shell (would show an empty shell or stale page instead of the offline notice); `NetworkFirst` for `/api` (stores answers on the device, violates FR-004).

## R2 – Manifest, icons, iOS

- **Decision**: manifest from the module config: `name` "Vermögenskompass", `short_name` "Kompass", `lang` `de`, `start_url` `/`, `scope` `/`, `display` `standalone`, `background_color` and `theme_color` from the dark theme surface; per-scheme `<meta name="theme-color" media="(prefers-color-scheme: …)">` for light and dark (FR-002). Icon source: a new own SVG `apps/web/public/icon.svg` (compass mark on the app's primary colour, no third-party brand); PNGs (192, 512, maskable 512, `apple-touch-icon` 180, favicon) generated once with `@vite-pwa/assets-generator` (dev dependency, script `pnpm --filter web icons`) and committed. iOS: `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style` `black-translucent`, `apple-mobile-web-app-title`.
- **Rationale**: one source image, reproducible sizes; iOS still needs its own meta tags and touch icon.
- **Alternatives**: hand-made PNGs (drift between sizes); icons from a brand pack (license, not the app's own mark).

## R3 – Security headers with a service worker

- **Decision**: extend the existing CSP with `worker-src 'self'` and `manifest-src 'self'`; serve `/sw.js` and `/manifest.webmanifest` with `Cache-Control: no-cache` so a new version is found at once; keep every other header. The service worker's scope is `/`.
- **Rationale**: FR-008; without `no-cache` a browser may keep an old worker for up to 24 h.

## R4 – Client certificate (mTLS) and installed iOS apps

- **Decision**: no app change can make iOS present a client certificate in a standalone window. The owner checks it on their devices (quickstart Q4); at home and over VPN no certificate is needed, so the installed app works there; from outside the browser stays the way if the check fails. The result is written into quickstart status.
- **Rationale**: behaviour of the operating system, outside the app; the spec records it as an assumption.

## R5 – Running version in the images

- **Finding**: the release images do not set `APP_VERSION`; `appVersion()` falls back to the API package version `0.0.0`, so Über die App on the server shows 0.0.0.
- **Decision**: `release.yml` passes the tag version (`steps.meta.outputs.version`) as build argument `APP_VERSION` to both Dockerfiles; the runtime stages set `ENV APP_VERSION=$APP_VERSION`. Local and CI builds without the argument keep `0.0.0`, which the update check treats as a development build (no "Update verfügbar").
- **Rationale**: the update check compares this value; one source of truth (the git tag).

## R6 – Release source for the update check

- **Decision**: each `v*` tag also gets a GitHub Release (in `release.yml`, `gh release create "$TAG" --generate-notes --verify-tag`, after both images are pushed). The API reads `GET https://api.github.com/repos/<owner>/<repo>/releases/latest` (latest non-draft, non-pre-release), anonymous, header `Accept: application/vnd.github+json`, a generic `User-Agent: Vermoegenskompass-Update-Check`, timeout 10 s. Fields used: `tag_name`, `published_at`, `html_url`. Repository from `UPDATE_CHECK_REPOSITORY` (default the public project repository `owner/name`); host and path are fixed on an allowlist (constitution II).
- **Rationale**: one request gives version, date and the "Was ist neu" link (FR-012) and skips pre-releases (FR-009); 60 anonymous requests per hour are far above one per day.
- **Alternatives**: `/tags` (no date, needs a second request per tag, includes any tag); GHCR tag list (needs a token for the registry API, no notes link).
- **Version compare**: strict `MAJOR.MINOR.PATCH` with optional leading `v`; anything else is ignored. Running version not matching (e.g. `0.0.0` local, `sha-…`) counts as a development build.

## R7 – Scheduling and on-demand check

- **Decision**: `UpdateCheckService` + `UpdateCheckScheduler` (pattern of `RefreshScheduler`, `SchedulerRegistry`, unref'd timer): at start, plan the next check 24 h after the last attempt (at least 1 minute after start); after each attempt plan the next in 24 h. `POST /api/about/update-check` runs it now; a second call within 60 s returns the stored result without a new request (FR-010). Switching the setting off clears the timer (FR-014); on re-planning when switched on.
- **Storage**: `user_setting` key `update_check.state` (JSON: last attempt, last success, outcome, release) and owner settings `updateCheck: boolean` (default `true`) and `updateHintDismissed: string | null`.

## R8 – Charts on touch devices

- **Decision**: one shared utility for every chart with a readout: container class `chart-touch` (`user-select: none`, `-webkit-user-select: none`, `-webkit-touch-callout: none`, `touch-action: pan-y`) so horizontal drags go to the chart and vertical swipes scroll the page (FR-018, FR-019). ECharts charts keep their axis tooltip and get `tooltip.triggerOn: 'mousemove|click'` plus `axisPointer` handling for touch (ECharts maps touch to its pointer events once the page does not claim the gesture). Hand-drawn SVG charts (`Sparkline`, `NetWorthChart` if SVG, others found in T-inventory) switch from mouse events to Pointer Events with `setPointerCapture`, so mouse and finger share one code path and lifting the finger ends the readout (FR-017).
- **Rationale**: the text selection comes from the long press and the missing `touch-action`; Pointer Events remove the mouse-only handlers.
- **Inventory (from code search)**: `NetWorthChart`, `PerformanceChart`, `CompareChart`, `ReturnViews`, `CashflowBars`, `MonthBars`, `SankeyChart`, `DividendHistory`, `AccountDetail`, `investments/[instrumentId]`, `DonutChart`, `Sparkline`; each gets the class and, if hand-drawn, pointer handling.

## R9 – Moving subcategories

- **Decision**: new `POST /api/categories/:id/move` `{ parentId }` in `CategoriesService.move()`: target must be a main category, not the current parent, the moved node must be a subcategory, the name must be unique under the target (existing `assertUniqueName`); sets `parentId`, `color` = target colour, `kind` = target kind, in one transaction. Bookings, rules and budgets reference the subcategory id and stay; sums are grouped by the current parent at query time (verified per report in T-task), so past periods follow (FR-022).
- **Drag and drop**: `sortablejs` (exact version pinned, MIT) with a shared group across the subcategory lists: mouse and touch, drop onto another category's list calls `move`; dropping in the same list changes nothing. Keyboard and screen readers: "Verschieben nach…" menu item on each subcategory with the main categories as choices (FR-020). A kind change shows a confirmation first (FR-021).
- **Alternatives**: native HTML drag and drop (no touch support on iOS); own pointer-based drag (more code); reuse of `PATCH` with `parentId` (would not take colour and kind and keeps the 006 semantics).

## R10 – Category dividers

- **Decision**: each main-category group in Kategorien & Regeln gets a bottom border in the theme's neutral border colour (`border-default`, 1 px) and vertical spacing; none after the last group. No new colour.
