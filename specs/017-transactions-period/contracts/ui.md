# Contracts: 017

No API change. `GET /api/transactions` (and the export) keep their `from`/`to` parameters.

## Address of Übersicht › Transaktionen

- `?from=YYYY-MM-DD&to=YYYY-MM-DD` as before; the switcher only writes these two values (plus the page reset to 1 that every filter change does).
- No other new parameter. Existing links with `from`/`to` open with the switcher showing the matching period or "Eigener Zeitraum".

## Period switcher (`data-testid="booking-period"`)

| Element | Test id | Behaviour |
|---|---|---|
| Previous | `booking-period-prev` | Previous period of the shown granularity |
| Next | `booking-period-next` | Next period; disabled when the shown period contains today |
| Picker | `booking-period-picker` / options `booking-period-options` | Periods of the last five years, newest first |
| Label | `booking-period-label` | "November 2026", "Q4 2026", "2026", "Alle Buchungen" or "Eigener Zeitraum" |
| Range | `booking-period-range` | "01.11. – 30.11.2026"; both years when the range spans two ("25.12.2026 – 24.03.2027"); for custom "ab …"/"bis …" when one date is empty; hidden below `sm` |
| Current | `booking-period-current` | "Aktueller Monat"/"Aktuelles Quartal"/"Aktuelles Jahr"; disabled while current |
| Granularity | `booking-period-granularity` | Monat / Quartal / Jahr; switching shows the period of that granularity containing the current anchor |
| Alle | `booking-period-all` | Clears `from`/`to`; disabled while "Alle" |

German texts in `i18n/locales/de.json` (`periodPicker.*`).
