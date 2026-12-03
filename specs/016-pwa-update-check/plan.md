# Implementation Plan: Installable App, Update Check and Touch Polish (016)

**Branch**: created with the issue (`gh issue develop`) | **Date**: 2026-12-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/016-pwa-update-check/spec.md`

## Summary

1. **Installable app (US1, US2)**: web app manifest, own icon set, iOS meta tags and a precache-only service worker through `@vite-pwa/nuxt`; navigations and `/api` always from the network, a static offline page when the server is unreachable, a "Neue Version verfügbar – Neu laden" notice when a new app version is deployed (research R1–R4).
2. **Update check (US3)**: the release images carry their version (`APP_VERSION` build argument); every version tag gets a GitHub Release; the API checks the latest release once a day and on demand, stores the result and exposes it to Über die App and a dismissable hint; the owner can switch it off (R5–R7).
3. **Charts on touch (US4)**: shared `chart-touch` styling and Pointer Events for hand-drawn charts; no text selection, sideways drag moves the readout, vertical swipes scroll (R8).
4. **Categories (US5)**: `POST /api/categories/:id/move` takes over colour and kind of the target; drag and drop with SortableJS plus a "Verschieben nach…" menu; subtle dividers between main categories (R9, R10).

## Technical Context

**Language/Version**: TypeScript 5 strict; Nuxt 4 + Nuxt UI 4 (web), NestJS 11 + Fastify + Drizzle + SQLite (API), zod schemas in `packages/shared`.

**Primary Dependencies (new)**: `@vite-pwa/nuxt` (web), `@vite-pwa/assets-generator` (web, dev, icon generation), `sortablejs` + `@types/sortablejs` (web). Pinned (T001, all MIT): `@vite-pwa/nuxt` 2.0.1, `@vite-pwa/assets-generator` 2.0.0, `sortablejs` 1.15.7, `@types/sortablejs` 1.15.9; each released at least two weeks before 2026-12-02.

**Storage**: no schema migration. Owner settings (014) gain `updateCheck: boolean` (default `true`) and `updateHintDismissed: string | null`; the check result is stored in `user_setting` under `update_check.state` (see data-model.md).

**Testing**: API unit (version compare, release parsing, scheduler planning, move rules), API e2e (`/api/about/update-check` with a stubbed release source; `/api/categories/:id/move`), web component tests (update card, hint, offline/new-version notice, category move menu, divider), Playwright: manifest and service worker registered, offline page, chart drag on a touch viewport selects no text, subcategory move by drag and by menu. Lighthouse-style installability check in quickstart.

**Target Platform**: browsers on Android, iOS/iPadOS and desktop; the app behind HTTPS (015). Local dev server first (web 3100 / API 3101); the service worker is only active in production builds, tested with `pnpm build` + preview locally.

**Constraints**: no server answer or personal data in any device cache; same-origin only in the browser (the release check runs in the API); outbound request limited to one allowlisted host and path; no private values in the repository; no deployment tasks in this feature (release and server update follow the 015 runbook afterwards).

## Coding Standards

Same as feature 005 (`specs/005-bank-sync-market-data/plan.md` › Coding Standards). Gates per task commit: lint, format check, typecheck, API and web unit tests, leak guard.

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Exact Money | No change to computations; moved subcategories are only regrouped | Pass |
| II. Owner-Controlled, Local Data | Device keeps only the app shell; release check is one anonymous, allowlisted read-only request, switchable off | Pass |
| III. Public Repo Hygiene | Repository name is public; no hosts, IPs or secrets; leak guard per commit | Pass |
| IV. Tested by Layer | Unit, API e2e, component and Playwright per story | Pass |
| V. Local First, Deploy by Separate Plan | Local dev server and local production build only; release/server update via the 015 runbook after the merge | Pass |
| VI. German, Responsive, Honest UI | German texts; offline notice instead of stale figures; touch on 360 px; light/dark colours | Pass |

Post-design re-check: Pass (no new violation from data-model.md or contracts).

## Project Structure

```text
specs/016-pwa-update-check/ plan.md research.md data-model.md contracts/api.md quickstart.md tasks.md

.github/workflows/release.yml                   # APP_VERSION build-arg, GitHub Release per tag
apps/api/Dockerfile, apps/web/Dockerfile         # ARG/ENV APP_VERSION
packages/shared/src/schemas/                     # settings fields, update-check DTO, category move input
apps/api/src/modules/about/                      # update-check.service, .scheduler, release client (allowlist), controller routes
apps/api/src/modules/settings/                   # updateCheck, updateHintDismissed
apps/api/src/modules/categories/                 # move()
apps/web/nuxt.config.ts                          # pwa module, manifest, CSP worker-src/manifest-src, sw no-cache
apps/web/public/                                 # icon.svg, generated PNGs, offline.html
apps/web/app/components/common/                  # AppUpdateNotice (new version), UpdateHint, OfflineNotice
apps/web/app/pages/settings/about.vue            # update card
apps/web/app/pages/settings/display.vue (or finance) # switch for the update check
apps/web/app/pages/settings/categories.vue       # dividers, drag and drop, "Verschieben nach…"
apps/web/app/assets/css/main.css                 # .chart-touch
apps/web/app/components/** charts                # chart-touch + pointer events
```

## Complexity Tracking

No violations.
