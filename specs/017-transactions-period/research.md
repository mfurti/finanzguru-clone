# Research: Period Switcher for Transactions (017)

## R1 – Where the period lives

- **Decision**: the switcher keeps no state of its own. It derives its selection from the booking query's `from`/`to` (address, `useBookingQuery({ routeSync: true })`) and changes the period only through `set({ from, to })`. Granularity is inferred by matching `from`/`to` against month, then quarter, then year bounds for the owner's budget month start; no match → "Eigener Zeitraum"; both empty → "Alle". The granularity chosen in the tabs is kept in component state only while it cannot be inferred (Alle or Eigener Zeitraum) and defaults to Monat.
- **Rationale**: FR-003/FR-008/FR-010: links, the Ungeprüft tile, export and the filter panel already use `from`/`to`; a second parameter could contradict them.
- **Alternatives**: a `period=2026-11` address parameter (two sources of truth, old links without it); a stored setting (the spec keeps the period only in the address).

## R2 – One calculation for budget and transactions

- **Finding**: the API's `periodBounds`/`shiftPeriod` (`apps/api/src/domain/period.ts`) compute budget ranges incl. budget month start; the web's budget switcher re-implements the range text separately.
- **Decision**: move `periodBounds`, `shiftPeriod` and the `Granularity` type into `packages/shared/src/period.ts` (pure, UTC, no dependencies) and re-export them from the API module so its callers and tests stay unchanged. Add `matchPeriod(from, to, startDay)` and `periodChoices(granularity, today, startDay, years = 5)` there. The web uses the same functions; the budget switcher's range text switches to `periodBounds` too.
- **Rationale**: SC-003 requires exactly the budget's ranges; one function guarantees it.

## R3 – Reusing the budget's look

- **Decision**: extract the visual bar of `budget/PeriodSwitcher.vue` into `common/PeriodBar.vue` (props: label, range text, choices, selected key, granularity, prev/next/current disabled; emits prev, next, current, pick, granularity) with a slot for extra actions. The budget switcher keeps its behaviour and test ids; the transactions switcher adds an "Alle" button and the "Eigener Zeitraum" label.
- **Rationale**: same look and keyboard behaviour (FR-011, assumption "like the budget").
- **Alternatives**: copy the component (two places to keep in sync).

## R4 – Edges

- Next arrow disabled when the shown period contains today; from "Eigener Zeitraum" or "Alle" the arrows start from the period containing `from` (or today).
- Changing the budget month start does not rewrite an open address (exact dates stay); the label may then turn into "Eigener Zeitraum".
- Filter reset (`reset()`) clears `from`/`to`, so the switcher shows "Alle".
- 360 px: the bar wraps into two rows (arrows + label, then current + tabs + Alle); the range text is hidden below `sm` like in the budget.
