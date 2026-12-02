# Data Model: 016

No database migration. New values live in the existing key/value table `user_setting` and in the owner settings (014).

## Owner settings (extended)

| Field | Type | Default | Rule |
|---|---|---|---|
| `updateCheck` | boolean | `true` | When `false`, no check request leaves the server and the timer is cleared (FR-014). |
| `updateHintDismissed` | string \| null | `null` | Version (`MAJOR.MINOR.PATCH`) the owner hid the hint for; hint hidden only while it equals the newest version (FR-013). |

## Update check state (`user_setting` key `update_check.state`, JSON)

| Field | Type | Rule |
|---|---|---|
| `lastAttemptAt` | ISO date-time \| null | Set on every attempt. |
| `lastSuccessAt` | ISO date-time \| null | Set only when the release was read. |
| `outcome` | `ok` \| `failed` \| `never` | `failed` keeps the previous `release` (FR-015). |
| `release` | object \| null | `{ version: "MAJOR.MINOR.PATCH", publishedAt: ISO date-time, url: https URL on the project repository }` |

Derived status (not stored), in this order:

1. `off` – `updateCheck` is `false`.
2. `unknown` – no `release` yet (`outcome` `never` or only failures).
3. `development` – running version is not `MAJOR.MINOR.PATCH`.
4. `available` – `release.version` > running version.
5. `current` – otherwise.

`failed` is shown in addition when the last attempt failed ("Prüfung nicht möglich, zuletzt erfolgreich am …").

## Category (existing, behaviour added)

| Field | Rule on move (FR-020–FR-023) |
|---|---|
| `parentId` | Must be a main category (`parentId` null), not the current parent; the moved node must be a subcategory. |
| `name` | Unchanged; unique under the target, else 409 with message. |
| `color` | Set to the target's colour. |
| `kind` | Set to the target's kind; the web asks for confirmation when it changes. |

Bookings, rules, budgets keep the subcategory id.

## App shell (device)

Precached files only: `/_nuxt/**` build assets, icons, fonts, `/offline.html`, `/manifest.webmanifest`. Versioned by the build's precache manifest; never server answers.
