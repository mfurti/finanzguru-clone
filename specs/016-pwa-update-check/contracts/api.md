# Contracts: 016

All routes need the owner session (existing guard); errors use the existing German `statusMessage`.

## `GET /api/about` (extended)

Adds `update`:

```json
{
  "version": "0.16.0",
  "migration": "…",
  "databaseBytes": 0,
  "sources": [],
  "update": {
    "status": "available",
    "failed": false,
    "running": "0.16.0",
    "latest": { "version": "0.16.1", "publishedAt": "2026-12-10T18:00:00Z", "url": "https://github.com/<owner>/<repo>/releases/tag/v0.16.1" },
    "lastSuccessAt": "2026-12-11T06:00:00Z",
    "lastAttemptAt": "2026-12-11T06:00:00Z",
    "hintDismissed": false
  }
}
```

`status`: `off` | `unknown` | `development` | `available` | `current`. `latest` is `null` while unknown. `hintDismissed` is true when `updateHintDismissed` equals `latest.version`.

## `POST /api/about/update-check`

Runs the check now; 200 with the same `update` object. Within 60 s of the last attempt: no outbound request, returns the stored state. 409 `Update-Prüfung ist ausgeschaltet` when `updateCheck` is off. A failing release source never yields an error status here: 200 with `failed: true`.

## `PATCH /api/settings` (extended)

Accepts `updateCheck: boolean` and `updateHintDismissed: string | null` (pattern `^\d+\.\d+\.\d+$`).

## `POST /api/categories/:id/move`

Body `{ "parentId": "<main category id>" }` → 200 with the full category tree.

| Case | Status |
|---|---|
| `:id` unknown or `parentId` unknown | 404 |
| `:id` is a main category | 400 `Nur Unterkategorien können verschoben werden` |
| `parentId` is a subcategory | 400 `Ziel muss eine Hauptkategorie sein` |
| `parentId` equals current parent | 400 `Unterkategorie ist bereits in dieser Kategorie` |
| Same name under target | 409 `In dieser Kategorie gibt es schon „<Name>“` |

## Outbound (API → release source)

Only `GET https://api.github.com/repos/<UPDATE_CHECK_REPOSITORY>/releases/latest`, no credentials, `User-Agent: Vermoegenskompass-Update-Check`, timeout 10 s. Any other host or path is refused by the client's allowlist.

## Web app shell

- `/manifest.webmanifest`: name, short name, `de`, `start_url` `/`, `scope` `/`, `display` `standalone`, colours, icons 192/512/maskable.
- `/sw.js`: precache only (see data-model.md › App shell); `Cache-Control: no-cache`.
- `/offline.html`: static German offline page with "Erneut versuchen".
