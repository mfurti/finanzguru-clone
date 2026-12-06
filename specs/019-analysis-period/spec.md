# Feature Specification: Choose a Period in Analyse

**Feature Branch**: created with the issue (`gh issue develop`)

**Created**: 2026-12-05

**Status**: Implemented

**Input**: User description: "Feature 019 'Zeitraum wählen in Analyse' (owner wish 2026-12-05, after 018 went live in 0.18.0). In Analyse the owner can pick a specific period, not only the rolling ranges 6M/1J/3J/Max. Überblick and Gegenparteien: besides the ranges, the period switcher known from Übersicht › Transaktionen (017: Monat/Quartal/Jahr, arrows, 'Aktueller …', dropdown of five years) – the key figures, balance history and counterparties then cover only that period; the budget month start applies. Geldfluss: picking a month (in the chart, table or switcher) highlights it and shows its figures in a detail card; the chart keeps its range. Prognose: the month (or year) switcher also offers past months – shown as the actual result with what the forecast expected on day 5 of that month – and the next month as a forward forecast. The selection lives in the page address and is kept when switching views where it applies. Phone 360 px, light/dark, German. Not in scope: Verträge, Zinsen & Gebühren, other tabs, deployment."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Überblick and Gegenparteien for one month (Priority: P1)

The owner wants to see how November went: what came in and went out, how the balance moved, to whom the money went. Today Analyse only offers rolling ranges (6M, 1J, 3J, Max). Next to them, the owner picks "Monat", "Quartal" or "Jahr" in the period switcher they know from Übersicht › Transaktionen, steps with the arrows or picks a period from the dropdown, and Überblick and Gegenparteien show only that period.

**Why this priority**: This is the owner's request; one month is the most common question.

**Independent Test**: Open Analyse › Überblick, choose "Monat" and "November 2026": the tiles show November's income, expenses, savings rate and the balance change from the start to the end of November; the balance chart shows November only. Switch to Gegenparteien: November is still selected and the lists contain only November's bookings.

**Acceptance Scenarios**:

1. **Given** Analyse › Überblick with the default range 1J, **When** the owner looks at the toolbar, **Then** they see the ranges 6M/1J/3J/Max and the choice of a period (Monat, Quartal, Jahr); the ranges stay the default.
2. **Given** the owner picks "Monat", **When** the view loads, **Then** the current month is selected, shown with its name and date range like in Übersicht › Transaktionen, with ‹ ›, "Aktueller Monat" and a dropdown of the months of the last five years.
3. **Given** a selected month, **When** the Überblick is shown, **Then** income, expenses and savings rate are the sums of that month (not monthly averages), the change is the balance at the end of the period minus the balance at its start, the balance chart covers only that period, the emergency reserve uses the average of the last 12 complete months as before, and the expected month end is shown only when the selected period contains today.
4. **Given** a selected quarter or year, **When** the Überblick is shown, **Then** income and expenses are the sums of the period and additionally shown as averages per month.
5. **Given** a selected period, **When** the owner opens Gegenparteien, **Then** the same period is selected and only bookings of that period are counted; a row opens Übersicht › Transaktionen with that period.
6. **Given** a period is selected, **When** the owner chooses a range again (6M/1J/3J/Max), **Then** the period selection is removed and the rolling range applies.
7. **Given** a budget month start other than the 1st (for example the 25th), **When** the owner picks "Dezember 2026", **Then** the period is 25.11.2026–24.12.2026, the same range the budget uses.

---

### User Story 2 - Geldfluss: pick a month (Priority: P1)

In Geldfluss the owner wants to look at one month in detail without losing the overview of the trend.

**Why this priority**: Part of the request; small and independent.

**Independent Test**: In Geldfluss with range 1J, select "Oktober 2026" (by clicking its bar, its table row or in the period switcher): the bar and the row are highlighted and a detail card shows October's income, expenses, saved, saldo, savings rate and the change against October 2025; the chart still shows 12 months.

**Acceptance Scenarios**:

1. **Given** Geldfluss, **When** the owner selects a month in the chart, in the table or with the month switcher, **Then** that month is highlighted in chart and table, a detail card shows its figures and the comparison with the same month a year earlier, and the chart keeps its range.
2. **Given** a selected month outside the chart's range, **When** it is selected with the switcher, **Then** the chart range is extended so that the month is visible.
3. **Given** a selected month, **When** the owner uses "Buchungen ansehen" in the detail card, **Then** Übersicht › Transaktionen opens with that month and the selected accounts.
4. **Given** a selected month, **When** the owner switches to Überblick or Gegenparteien, **Then** that month is selected there too; switching back keeps it selected in Geldfluss.

---

### User Story 3 - Prognose for past and next months (Priority: P2)

The owner wants to check how good the forecast was for a past month and to look ahead to the next month.

**Why this priority**: Requested, but builds on the existing forecast and is less frequent.

**Independent Test**: In Prognose, step back to "November 2026": the page shows November's actual income, expenses and surplus next to what the forecast expected on 05.11.2026 and the difference; step forward to "Januar 2027" (when today is in December): the page shows a forward forecast for January without actual values.

**Acceptance Scenarios**:

1. **Given** Prognose with "Dieser Monat", **When** the owner looks at the header, **Then** a month switcher (‹ › and a dropdown) shows the current month; with "Dieses Jahr" it switches years.
2. **Given** a past month, **When** it is selected, **Then** the statement shows per row the actual amount, the amount the forecast expected as of day 5 of that month and the difference; the balance chart shows the actual course with the then expected course and range; the page says whether the actual month end was inside the expected range.
3. **Given** a past month with fewer than 5 days of data before day 5 or no data at all, **When** it is selected, **Then** the page shows only the actual result and says that no forecast from day 5 is available.
4. **Given** the next month, **When** it is selected, **Then** the page shows a forward forecast: expected income, contract payments, savings and variable expenses of that month, starting from the expected balance at the end of the current month; no actual column.
5. **Given** the switcher, **When** the owner tries to go further than the next month (or the next year), **Then** this is not offered.
6. **Given** a past year with "Dieses Jahr", **When** it is selected, **Then** the actual result of that year is shown with its months; a forecast comparison is shown per month where available.

### Edge Cases

- A period before the first booking: tiles and lists show empty states, no zero figures that look real.
- The current period: behaves like today's views (Überblick adds the expected month end; Prognose shows actual and expected).
- Selected accounts change: the selected period stays.
- An address with an invalid period or a period in the far future: the current month (or the default range) is used instead.
- Budget month start changed while a period is in the address: the dates in the address stay; the label may show "Eigener Zeitraum" like in Übersicht › Transaktionen.
- Phone 360 px: the period switcher wraps into two rows like in Übersicht › Transaktionen; no sideways page overflow.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Überblick, Geldfluss and Gegenparteien MUST offer, next to the rolling ranges, the choice of a period (month, quarter, year) with arrows, "Aktueller …" and a dropdown of the last five years, following the owner's budget month start.
- **FR-002**: With a selected period, Überblick MUST show the sums of that period, the balance change within it and the balance history of it; for quarters and years also the averages per month; the expected month end only when the period contains today.
- **FR-003**: With a selected period, Gegenparteien MUST count only bookings of that period, and drill-downs MUST carry the period.
- **FR-004**: In Geldfluss, a selected month MUST be highlighted in chart and table and its figures shown in a detail card with the prior-year comparison and a link to its bookings; the chart MUST keep its range and extend it only when the selected month lies outside.
- **FR-005**: Prognose MUST let the owner step from the current month back to past months and forward to exactly one next month (years likewise).
- **FR-006**: For a past month, Prognose MUST show the actual result next to the forecast as computed with the data available on day 5 of that month, with the difference per row and whether the actual month end lay in the expected range.
- **FR-007**: For the next month, Prognose MUST show a forward forecast starting from the expected balance at the end of the current month.
- **FR-008**: The selected period MUST be part of the page address; switching between Überblick, Geldfluss and Gegenparteien MUST keep it; choosing a rolling range MUST remove it.
- **FR-009**: All new texts MUST be German; all changed views MUST work at 360 px without sideways page overflow and in light and dark mode; amounts follow the hide-amounts setting.

### Key Entities

- **Selected period**: granularity (month, quarter, year) and its start and end dates, following the budget month start; stored only in the page address.
- **Forecast as of a date**: the forecast of a period computed only from the bookings, contracts and expected amounts known on that date (used for past months).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The owner reaches any month of the last five years in Überblick in at most 3 clicks or taps.
- **SC-002**: For every month of the last 12, income, expenses and saved in Überblick (period mode) equal that month's row in Geldfluss with 0 cent difference.
- **SC-003**: The period selected in Überblick is still selected after switching to Gegenparteien and Geldfluss and after a reload in 100 % of tested cases.
- **SC-004**: For a past month, the forecast "as of day 5" shown in Prognose equals the forecast computed on that day from the same data (checked automatically on demo data for 6 months).
- **SC-005**: All changed views pass the 360 px layout check without sideways overflow, in light and dark mode.

## Assumptions

- The rolling ranges remain the default; a period is an additional mode, not a replacement.
- The period switcher reuses the look and behaviour of the one in Übersicht › Transaktionen (feature 017).
- "As of day 5" means: bookings dated up to day 5 of the month, contracts and expected amounts as they are stored today (their history is not kept), which is stated on the page.
- The emergency reserve keeps using the last 12 complete months, because one month alone is not meaningful for it.
- Verträge and Zinsen & Gebühren keep their current behaviour.
- Deployment is not part of this feature; release follows the existing runbook later.
