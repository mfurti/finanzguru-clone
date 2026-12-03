# Feature Specification: Period Switcher for Transactions

**Feature Branch**: created with the issue (`gh issue develop`)

**Created**: 2026-12-03

**Status**: Implemented (local production build 2026-12-03; the owner's check on the dev server with real data follows)

**Input**: User description: "Monatsauswahl in Übersicht › Transaktionen (owner wish 2026-12-03): Today the period can only be set with two date fields Von/Bis in the filter panel. Add a period switcher above the bookings table like the budget period switcher: arrows ‹ › to step, 'Aktueller Monat' to jump back, a dropdown to pick a month, quarter or year of the last five years, plus 'Alle' (default, the list opens unchanged). The selection sets the existing period filter (the address stays the source, so links, the Ungeprüft tile and the export keep working); the date fields stay for custom ranges and a custom range shows as 'Eigener Zeitraum'. A month follows the owner's budget month start. Phone 360 px, light/dark, German. Not in scope: other pages, deployment."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Pick a month without typing dates (Priority: P1)

In Übersicht › Transaktionen the owner wants to see the bookings of one month, for example last November, to check what came in and went out. Instead of opening the filter panel and entering a start and an end date, they pick the month directly above the list or step through the months with arrows.

**Why this priority**: This is the owner's request; looking at one month is the most common way to read the bookings.

**Independent Test**: Open Übersicht › Transaktionen, pick "November 2026" in the period switcher: the list shows only bookings from that month; press ‹: October 2026 is shown; press "Aktueller Monat": the current month is shown.

**Acceptance Scenarios**:

1. **Given** the transactions view shows all bookings, **When** the owner picks a month in the period switcher, **Then** the list, its totals and the count show only bookings of that month, and the switcher shows the month name and its date range.
2. **Given** a month is selected, **When** the owner presses ‹ or ›, **Then** the previous or next month is shown; › is not available beyond the current period.
3. **Given** a month other than the current one is selected, **When** the owner presses "Aktueller Monat", **Then** the current month is shown; while the current month is shown this action is not available.
4. **Given** the owner set a budget month start other than the 1st (for example the 25th), **When** they pick "Dezember 2026", **Then** the list covers 25.11.2026 to 24.12.2026, the same range the budget uses for that month.
5. **Given** a month is selected, **When** the owner chooses "Alle", **Then** the period restriction is removed and all bookings are shown again.

---

### User Story 2 - Quarter and year (Priority: P2)

For a wider look, for example at the end of the year, the owner switches the switcher from month to quarter or year and steps through those periods the same way.

**Why this priority**: Useful for reviews and taxes, but less frequent than a single month.

**Independent Test**: Switch to "Jahr", pick 2025: only bookings from 2025 are listed; ‹ shows 2024.

**Acceptance Scenarios**:

1. **Given** the switcher, **When** the owner chooses "Quartal" or "Jahr", **Then** the current quarter or year is shown, and the arrows step by one quarter or one year.
2. **Given** the dropdown, **When** the owner opens it, **Then** it offers the months, quarters or years of the last five years, newest first, matching the chosen granularity.

---

### User Story 3 - Works together with the other filters and links (Priority: P2)

The period switcher is a shortcut for the existing period filter, not a second filter. Everything that already works with a period keeps working: other filters, the address of the page, the Ungeprüft tile and the export.

**Why this priority**: Two independent period settings would contradict each other and confuse the owner.

**Independent Test**: Pick a month, then open the filter panel: Von/Bis show that month's dates. Enter a custom range there: the switcher shows "Eigener Zeitraum". Copy the address and open it in a new tab: the same period is shown. Export: the file contains only the selected period.

**Acceptance Scenarios**:

1. **Given** a period is picked in the switcher, **When** the owner opens the filter panel, **Then** its Von/Bis fields show the dates of that period.
2. **Given** the owner enters dates in the filter panel that are not exactly one month, quarter or year, **When** the filter is applied, **Then** the switcher shows "Eigener Zeitraum" with the dates, and the arrows and "Aktueller Monat" still work starting from the month of the start date.
3. **Given** dates in the filter panel that match exactly one month, quarter or year, **When** the filter is applied, **Then** the switcher shows that period by name.
4. **Given** a period is selected, **When** the owner reloads the page, uses the browser's back button, or opens the copied address, **Then** the same period is shown.
5. **Given** a period is selected, **When** the owner combines it with other filters (account, category, search, Ungeprüft) or exports, **Then** both apply together and the export contains only the bookings shown.
6. **Given** a link from elsewhere in the app opens the transactions view with a period, **When** the page opens, **Then** the switcher shows that period.

---

### Edge Cases

- No bookings in the chosen period: the list shows its usual empty state with the period still visible, so the owner can step on.
- Stepping back past five years: ‹ stays available; the dropdown only lists the last five years, but older periods reached by arrows or by address are shown normally.
- Budget month start changes while a month is selected: the next selection uses the new start; an open address keeps its exact dates.
- Only a start date or only an end date in the filter panel: the switcher shows "Eigener Zeitraum" with "ab …" or "bis …".
- Narrow phone screen (360 px): the switcher fits in one or two lines without horizontal scrolling; month names may be shortened.
- The current period is still running: bookings up to today are shown; no future period beyond the current one is offered by ›.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Übersicht › Transaktionen MUST show a period switcher above the bookings list with: a granularity choice Monat/Quartal/Jahr, arrows to the previous and next period, an action "Aktueller Monat" (or "Aktuelles Quartal"/"Aktuelles Jahr"), a dropdown of the periods of the last five years, newest first, and a choice "Alle".
- **FR-002**: "Alle" MUST be the default; opening the view without a period in the address MUST show all bookings as today.
- **FR-003**: Picking a period MUST set the existing period filter of the view (start and end date); the switcher MUST NOT keep a second, independent period.
- **FR-004**: A month MUST start on the owner's budget month start day (setting from feature 014) and end the day before the next month's start; quarters and years MUST follow the same rule, matching the budget's ranges.
- **FR-005**: The switcher MUST display the selected period by name (e.g. "November 2026", "Q4 2026", "2026") together with its date range.
- **FR-006**: When the period filter does not match exactly one month, quarter or year, the switcher MUST show "Eigener Zeitraum" with the dates; arrows MUST then step from the month containing the start date (or today, if there is no start date).
- **FR-007**: The next-period arrow MUST NOT go beyond the current period; "Aktueller …" MUST NOT be available while the current period is shown.
- **FR-008**: The selected period MUST be part of the page address, so reload, back/forward and shared links show the same period, and existing links that already carry a period MUST open with the switcher showing it.
- **FR-009**: The filter panel's Von/Bis fields MUST remain and MUST show the dates the switcher set; resetting the filters MUST also reset the switcher to "Alle".
- **FR-010**: All other filters, totals, the Ungeprüft tile's link and the export MUST use the same period as the list.
- **FR-011**: The switcher MUST be usable with keyboard and screen readers (labelled arrows and dropdown), on screens from 360 px wide without horizontal scrolling, and in light and dark mode; all texts German.
- **FR-012**: Other views (budget, dashboard, account details) MUST stay unchanged.

### Key Entities

- **Period selection**: granularity (Monat, Quartal, Jahr, Alle, Eigener Zeitraum) and an anchor period; always expressed as the view's existing start and end date.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The owner shows the bookings of a chosen month with at most 2 taps or clicks from opening the view, without typing a date.
- **SC-002**: Stepping to the previous or next month takes 1 tap and updates the list within 1 second on the owner's data.
- **SC-003**: For every month of the last five years, the listed bookings are exactly those in the budget's range for the same month (0 differences in an automated check with a budget month start of 1 and of 25).
- **SC-004**: Reloading or opening a copied address shows the same period in 100 % of tries.
- **SC-005**: On a 360 px wide screen the switcher is fully usable without horizontal scrolling, in light and dark mode.
- **SC-006**: Existing ways to open the view (menu, Ungeprüft tile, links with dates) behave as before when no period is picked.

## Assumptions

- The switcher looks and behaves like the budget's period switcher, so the owner already knows it; reusing its behaviour is preferred over a new design.
- "Aktueller Monat" follows the granularity ("Aktuelles Quartal", "Aktuelles Jahr").
- The period is kept only in the page address, not stored as a setting; opening the view from the menu starts with "Alle".
- The tiles above the list (Kontostand, Ungeprüft) keep their current meaning; only their link to the list carries the period.
- No server change is expected, because the list already filters by start and end date.
- Local dev server first; deployment follows the 015 runbook with the next release.
