# Feature Specification: Analyse for the Bank Accounts

**Feature Branch**: created with the issue (`gh issue develop`)

**Created**: 2026-12-04

**Status**: Implemented (local E2E server 2026-12-05; the owner's check with real data follows)

**Input**: User description: "Feature 018 'Analyse' for the bank accounts (owner wish 2026-12-04, concept in specs/018-account-analysis/concept.html, decisions there are final). New top tab 'Analyse' between Übersicht and Investments: analysis of the bank accounts only (Girokonto, Tagesgeld, Kreditkarte), the counterpart of Investments for the broker; sidebar views like Investments, account filter, period ranges. Views: Überblick (KPIs incl. expected balance at month end, balance history per account and total, split by account), Geldfluss (income/expenses per month over 12/24 months, saldo, savings rate, month table with prior-year comparison), Prognose (Einnahmen-Überschuss-Rechnung actual + expected for month and year, expected balance at month end with range and lowest point, owner can enter one-off expected amounts), Verträge (contracts like Finanzguru: create, take over suggestions detected from recurring payments, area, amount, interval, account, start, minimum term, notice period, renewal, cancellable-by date with reminder, linked payments with price change; insurance stays under Versicherung but shows up in Verträge automatically), Gegenparteien (top payees and payers, click opens filtered bookings), Zinsen & Gebühren (per year). Transfers between own accounts never count as income or expense; savings into the depot count as saved. Also in 018: Budget › Analyse and Budget › Budgets merge into one 'Kategorien & Budgets' view (Sankey stays, old /budget/budgets links redirect); Investments › Buchungen all in one card (filter in the card header, card fits the screen, table scrolls inside, pagination visible); light hover highlight on all checkboxes across the app. Phone 360 px, light/dark, German. Not in scope: deployment."

**Concept**: [concept.html](./concept.html) (mock-ups with example values; the owner approved its decisions on 2026-12-04).

## Terms

- **Bank account**: every account of the owner that is not a depot (for example Girokonto, Tagesgeld, Kreditkarte). Depots stay in Investments.
- **Transfer**: a booking between two of the owner's own bank accounts. It is never income or expense.
- **Saving into the depot**: a booking from a bank account to one of the owner's depots. It lowers the account balance and counts as saved, not as an expense.
- **Income / expenses**: all other incoming / outgoing bookings of the selected bank accounts, with the same classification the budget already uses.
- **Savings rate**: (income − expenses) ÷ income of a period; savings into the depot are part of the saved amount.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Analyse tab with Überblick (Priority: P1)

The owner wants one place that shows how the money on their bank accounts develops, like Investments does for the broker. A new main tab "Analyse" sits between Übersicht and Investments. It opens on "Überblick": key figures, the balance history per account and in total, and the split by account. An account filter and period ranges (6M, 1J, 3J, Max) apply to all views of the tab.

**Why this priority**: It creates the tab, its navigation and filter, and answers the most common question ("how much do I have and where is it going?").

**Independent Test**: Open "Analyse": the Überblick shows the total balance, its change in the range, Ø income and Ø expenses per month, the savings rate, the emergency reserve in months and the expected balance at month end; the chart shows one line per account and the total; selecting only "Tagesgeld" in the account filter changes all figures to that account.

**Acceptance Scenarios**:

1. **Given** the owner is logged in, **When** they look at the main navigation, **Then** it shows Übersicht · Analyse · Investments · Budget · Versicherung, on phone and desktop.
2. **Given** the owner opens Analyse, **When** the page loads, **Then** the side navigation (a dropdown below tablet width) lists Überblick, Geldfluss, Prognose, Verträge, Gegenparteien and Zinsen & Gebühren, and Überblick is shown.
3. **Given** the Überblick with range 1J, **When** the owner reads the tiles, **Then** they see the total balance today, its change over the range, Ø income and Ø expenses per month over the range, the savings rate over the range, the emergency reserve (balance ÷ Ø monthly expenses, in months, one decimal) and the expected balance at the end of the current month (from User Story 4).
4. **Given** the Überblick, **When** the owner looks at the balance chart, **Then** it shows the end-of-day balance of each selected account and their total for the chosen range, and pointing at (or touching) the chart shows the date and the values.
5. **Given** the account filter, **When** the owner selects a subset of bank accounts, **Then** all figures, charts and tables of every Analyse view use only those accounts, and the selection is kept when switching views and in the page address.
6. **Given** the split-by-account card, **When** the owner selects an account there, **Then** the account filter is set to that account.
7. **Given** the owner has no bank account, **When** they open Analyse, **Then** an empty state explains that bank accounts are needed and links to adding one; no zero figures are shown as if they were real.

---

### User Story 2 - Geldfluss over months (Priority: P1)

The owner wants to see the trend: how income and expenses developed month by month, whether they saved, and how a month compares with the same month a year earlier.

**Why this priority**: The trend over many months is what the budget (one period at a time) does not show.

**Independent Test**: Open Analyse › Geldfluss with range 1J: 12 pairs of bars (income, expenses) with a saldo line and a savings-rate line; the month table lists the same months newest first with income, expenses, saldo, savings rate and the change of expenses against the same month a year earlier.

**Acceptance Scenarios**:

1. **Given** range 1J (or 3J/Max), **When** the owner opens Geldfluss, **Then** income and expenses are shown per calendar month (following the budget month start setting) with the saldo per month.
2. **Given** the month table, **When** a month has a month one year earlier with bookings, **Then** the change of income and of expenses against that month is shown in percent; otherwise "–".
3. **Given** a transfer between Girokonto and Tagesgeld, **When** both accounts are selected, **Then** it appears neither as income nor as expense; **and when** only one of them is selected, **Then** it still does not count as income or expense but changes that account's balance.
4. **Given** a saving into the depot, **When** the month is shown, **Then** it is not an expense, it is listed as "gespart" in the month table, and it is part of the savings rate.
5. **Given** a month bar, **When** the owner selects it, **Then** Übersicht › Transaktionen opens with that month and the selected accounts as filter.

---

### User Story 3 - Verträge (Priority: P2)

The owner wants to keep their contracts in one place, like in Finanzguru: rent, phone, streaming, gym, semester fee and so on. They can create a contract by hand or take over a suggestion that the app found in the bookings. Each contract knows its amount, interval, account, start, minimum term, notice period and renewal, so the app can say until when it can be cancelled and remind the owner in time. Insurance contracts stay under Versicherung but appear here too, so the total of fixed costs is complete.

**Why this priority**: The owner explicitly asked for contracts; the Prognose needs them for expected fixed costs.

**Independent Test**: Take over the suggestion "Streaming, monthly 13,99 €" as a contract: it appears under "Aktiv" in the area "Streaming & Abos" with its past payments linked; enter a phone contract by hand with start 01.02.2025, minimum term 24 months, notice 1 month: "Vertragsende 31.01.2027, kündbar bis 31.12.2026" is shown; an existing liability insurance appears in the list, marked "aus Versicherung".

**Acceptance Scenarios**:

1. **Given** Analyse › Verträge, **When** it opens, **Then** it shows the tabs Aktiv, Gekündigt and Vorschläge, the monthly and yearly total of active contracts, their share of the average monthly income, the number of contracts that can be cancelled within the next 60 days, the totals per area and the list of active contracts.
2. **Given** "＋ Vertrag anlegen", **When** the owner saves name, counterparty, area, category, amount, interval (monthly, quarterly, half-yearly, yearly), account and start date, **Then** the contract is listed; minimum term, notice period, renewal (monthly cancellable, or extension by a number of months), contract number and note are optional.
3. **Given** a contract with start date, minimum term and notice period, **When** it is shown, **Then** "kündbar bis" shows the last day on which a cancellation reaches the next possible end, and the next payment date is shown from the interval and the last linked payment.
4. **Given** a contract whose "kündbar bis" is within its reminder lead time (default 14 days, editable per contract), **When** the owner opens the app, **Then** a reminder is shown in the app (Übersicht and Analyse › Verträge) until the owner dismisses it or marks the contract as cancelled.
5. **Given** bookings where the same counterparty paid or was paid at least 3 times in the same rhythm with amounts at most 10 % apart, and no contract or insurance covers them, **When** the owner opens "Vorschläge", **Then** they are listed with rhythm, amount and count; "Als Vertrag anlegen" opens the form prefilled; "Ignorieren" hides the suggestion permanently.
6. **Given** a contract, **When** new bookings of its counterparty with a matching amount arrive, **Then** they are linked to it; the owner can unlink a booking or link another one by hand; the contract's detail lists its payments.
7. **Given** a linked payment that differs from the previous one, **When** the contract is shown, **Then** it is marked "teurer" or "günstiger" with the old and new amount and the date of the change.
8. **Given** a contract marked as cancelled with an end date, **When** the end date has passed, **Then** it moves to "Gekündigt", leaves the totals and is no longer expected in the Prognose.
9. **Given** insurance contracts under Versicherung, **When** Verträge is shown, **Then** they appear in the area "Versicherungen" with their premium converted to the shown interval, count in all totals, are marked "aus Versicherung", and opening one leads to the insurance contract; they cannot be edited or deleted from Verträge.

---

### User Story 4 - Prognose and Einnahmen-Überschuss-Rechnung (Priority: P2)

The owner wants to know how much will be left at the end of the month (and of the year): an income-surplus statement with what already happened and what is still expected, the expected balance at month end with a range, and the lowest point before the next income.

**Why this priority**: The owner asked for it after seeing the concept; it builds on Verträge.

**Independent Test**: On 04.12. with income from the parents already received and salary expected on the 28th, the Prognose for December lists income, Verträge and variable expenses in the columns "Ist bis heute", "noch erwartet" and "Monat", the surplus, the expected balance on 31.12. with a range, and the lowest expected balance with its date.

**Acceptance Scenarios**:

1. **Given** Analyse › Prognose with "Dieser Monat", **When** it opens, **Then** the income-surplus statement shows rows for each regular income source, a row for Verträge (fixed costs) and a row for variable expenses, each with "Ist bis heute", "noch erwartet" and the month total, then income, expenses and surplus; savings into the depot appear as a separate line below the surplus.
2. **Given** a regular income (detected like contract suggestions, or an active contract with incoming payments) that has not arrived this month, **When** the Prognose is computed, **Then** it is expected on its usual day with its usual amount.
3. **Given** active contracts and insurance premiums due this month and not yet paid, **When** the Prognose is computed, **Then** they are expected on their next payment date.
4. **Given** variable expenses (all expenses not linked to a contract or insurance), **When** the Prognose is computed, **Then** the expected rest is the usual variable spending of the whole month (average per day of the last 3 complete months × days of the month) minus what was already spent this month, spread over the remaining days; the range uses the cheapest and the most expensive of the last 12 complete months the same way.
5. **Given** the expected bookings, **When** the expected balance is shown, **Then** it equals today's balance + expected income − expected fixed costs − expected variable expenses − planned savings into the depot, with the range, and the chart shows the actual balance up to today, the expected course to month end, the range and the lowest expected point with its date.
6. **Given** a lower limit set by the owner (default none), **When** the lowest expected point is below it, **Then** a warning with the date is shown.
7. **Given** "＋ erwarteter Betrag", **When** the owner enters a one-off expected income or expense (label, amount, date, account), **Then** it is part of the Prognose until a matching booking arrives or the date has passed by 7 days, after which it is no longer expected; the owner can edit or delete it.
8. **Given** "Dieses Jahr", **When** it is shown, **Then** completed months use actual values and the remaining months use the same rules, giving the expected yearly surplus and the expected balance on 31.12.
9. **Given** fewer than 3 complete months of bookings, **When** the Prognose is shown, **Then** it uses the months available and says so; with no complete month it shows no variable estimate instead of a made-up value.

---

### User Story 5 - Kategorien & Budgets in one view (Priority: P2)

Budget › Analyse lists the categories with their expenses, and Budget › Budgets lists the same categories again with their budget. The owner wants one list.

**Why this priority**: Removes a duplicate list the owner noticed; small and independent.

**Independent Test**: Open Budget: the navigation shows "Kategorien & Budgets" and "Sankey"; the list shows each category with its expenses and, if set, a budget bar; a category without budget offers "＋ Budget festlegen"; opening the old address of Budgets shows the new view.

**Acceptance Scenarios**:

1. **Given** the Budget section, **When** it opens, **Then** its navigation shows "Kategorien & Budgets" and "Sankey"; the separate "Budgets" entry is gone.
2. **Given** the new view, **When** it is shown, **Then** it contains the period switcher, the month bars, the summary tiles, the Sankey preview, the chart "Budget vs. Ausgaben" (when at least one budget exists) and one category list.
3. **Given** a category with a budget, **When** it is listed, **Then** it shows the expenses, the budget and a progress bar that is marked when the budget is exceeded; editing or deleting the budget works from the row.
4. **Given** a category without a budget, **When** it is listed, **Then** "＋ Budget festlegen" opens the existing budget form for that category.
5. **Given** an old link or bookmark to the Budgets page, **When** it is opened, **Then** the new view opens with the same period.

---

### User Story 6 - Gegenparteien (Priority: P3)

The owner wants to see to whom most money goes and from whom it comes.

**Why this priority**: Helpful insight, not needed for the other stories.

**Independent Test**: Analyse › Gegenparteien with range 1J lists the top payees and the top payers with count, average and sum; selecting "Supermarkt A" opens Übersicht › Transaktionen filtered to that counterparty, the range and the selected accounts.

**Acceptance Scenarios**:

1. **Given** the range and accounts, **When** Gegenparteien opens, **Then** two lists show payees (expenses) and payers (income), each sorted by sum, with count, average and sum; transfers and savings into the depot are not listed.
2. **Given** the lists, **When** there are more than 10 entries, **Then** the first 10 are shown and the rest can be expanded.
3. **Given** an entry, **When** the owner selects it, **Then** the bookings of that counterparty in the range and accounts open in Übersicht › Transaktionen.

---

### User Story 7 - Zinsen & Gebühren (Priority: P3)

The owner wants to see per year how much interest the accounts earned and how much fees and overdraft interest they cost.

**Why this priority**: Small yearly review.

**Independent Test**: Analyse › Zinsen & Gebühren lists per year interest earned, account fees and overdraft/credit interest and the net value; an account with fees is marked.

**Acceptance Scenarios**:

1. **Given** bookings in the categories for interest income, account fees and overdraft/credit interest, **When** the view opens, **Then** one row per year shows the three sums and the net value for the selected accounts.
2. **Given** an account with fees in the last 12 months, **When** the view is shown, **Then** that account is named with its fee sum.
3. **Given** no such bookings, **When** the view opens, **Then** an empty state explains which categories are used.

---

### User Story 8 - Investments › Buchungen in one card (Priority: P3)

The owner wants the investment bookings on one card that fits the screen, so the page itself does not scroll.

**Why this priority**: Small layout improvement.

**Independent Test**: Open Investments › Buchungen on desktop: the filter button sits in the card header, the card ends at the bottom of the screen, the table scrolls inside the card with its header row staying visible, and the page switcher is visible without scrolling the page.

**Acceptance Scenarios**:

1. **Given** Investments › Buchungen, **When** it opens on a desktop or tablet, **Then** the filter button (with its active-filter count) is in the card header next to the title and the page itself does not need to scroll to reach the page switcher.
2. **Given** more rows than fit, **When** the owner scrolls in the table, **Then** the header row stays visible.
3. **Given** a phone at 360 px, **When** the view opens, **Then** all content stays reachable and nothing overflows sideways (the card may grow with the page on a phone).

---

### User Story 9 - Hover on checkboxes (Priority: P3)

Wherever there are checkboxes, the owner wants a light highlight when the pointer is over a row or box.

**Why this priority**: Small polish across the app.

**Independent Test**: Hover over an entry in the account filter, the column choice, the dashboard customisation, the bookings list selection and the category window: the row gets a light background and the box a subtle ring, in light and dark mode.

**Acceptance Scenarios**:

1. **Given** any checkbox in the app with a label, **When** the pointer is over the box or its label, **Then** the row gets a light background and the box a subtle ring in the accent colour.
2. **Given** keyboard focus on a checkbox, **When** it is focused, **Then** the focus ring stays visible as before.
3. **Given** a touch device, **When** the owner taps a checkbox, **Then** no highlight sticks after the tap.

### Edge Cases

- An account added recently: the balance history starts at its first booking; averages use only months in which the account existed.
- Bookings in a foreign currency: all figures use the booking amount in euro as the app already does.
- A contract's counterparty also has unrelated bookings (for example a supermarket that also sells a subscription): only bookings matching the contract amount within 10 % are linked automatically; the owner can correct links.
- An insurance contract is also detected as a recurring payment: no suggestion is shown for it.
- A suggestion's counterparty changes its amount after the owner ignored it: it stays ignored.
- Budget month start other than the 1st: Geldfluss months and the Prognose month follow it, like the budget.
- The current month just started (day 1): "Ist bis heute" is empty; the Prognose consists of expected values.
- Two of the owner's accounts are selected and a transfer goes to an account outside the selection: it still is a transfer, not an expense.
- Amounts hidden (privacy mode): all Analyse figures follow the existing hide-amounts setting.
- Phone 360 px: tables scroll sideways inside their card; charts stay readable; no page overflow.

## Requirements *(mandatory)*

### Functional Requirements

**Navigation and filter**

- **FR-001**: The main navigation MUST show a tab "Analyse" between "Übersicht" and "Investments".
- **FR-002**: Analyse MUST have a side navigation with Überblick, Geldfluss, Prognose, Verträge, Gegenparteien and Zinsen & Gebühren, shown as a dropdown below tablet width, like Investments.
- **FR-003**: Analyse MUST offer an account filter limited to bank accounts and ranges 6M, 1J, 3J and Max; both apply to every view where a range makes sense, and are kept in the page address when switching views.
- **FR-004**: Transfers between the owner's own bank accounts MUST never count as income or expense; savings into a depot MUST count as saved, not as expense.

**Überblick and Geldfluss**

- **FR-005**: Überblick MUST show total balance, change over the range, Ø monthly income, Ø monthly expenses, savings rate, emergency reserve in months and the expected balance at the end of the current month.
- **FR-006**: Überblick MUST show the daily balance history per selected account and in total for the range, and the split of today's balance by account.
- **FR-007**: Geldfluss MUST show income, expenses and saldo per month (following the budget month start) with the savings rate, and a month table with the change against the same month one year earlier.
- **FR-008**: Selecting a month in Geldfluss or an entry in Gegenparteien MUST open Übersicht › Transaktionen filtered accordingly.

**Verträge**

- **FR-009**: The owner MUST be able to create, edit, mark as cancelled and delete contracts with: name, counterparty, area, category, amount, direction (out by default, in for regular income), interval, account, start date, optional minimum term, notice period, renewal rule, contract number, note and reminder lead time.
- **FR-010**: The app MUST compute for each active contract the monthly equivalent, the next payment date and the "kündbar bis" date.
- **FR-011**: The app MUST suggest contracts from bookings (same counterparty, at least 3 times in the same rhythm, amounts at most 10 % apart), excluding counterparties already covered by a contract or insurance; ignored suggestions stay hidden.
- **FR-012**: The app MUST link matching bookings to a contract automatically and let the owner unlink or link bookings by hand; price changes MUST be shown with old amount, new amount and date.
- **FR-013**: Insurance contracts MUST appear in Verträge in the area "Versicherungen", count in all totals and the Prognose, be marked as coming from Versicherung, and be maintained only under Versicherung.
- **FR-014**: The app MUST show an in-app reminder when a contract's "kündbar bis" date is within its lead time, until dismissed or the contract is marked as cancelled.

**Prognose**

- **FR-015**: Prognose MUST show an income-surplus statement for the current month (and, switchable, for the current year) with the columns actual to date, still expected and total, and the surplus.
- **FR-016**: Expected values MUST come from: regular incomes not yet received, active contracts and insurance premiums not yet paid, one-off expected amounts entered by the owner, planned savings into the depot (detected like contracts), and variable expenses estimated as the usual monthly amount (average per day of the last 3 complete months) minus what was already spent.
- **FR-017**: Prognose MUST show the expected balance at month end with a range, the expected course as a chart, and the lowest expected balance with its date; a warning MUST appear when it falls below an optional owner-set limit.
- **FR-018**: The owner MUST be able to add, edit and delete one-off expected amounts; they stop being expected when a matching booking arrives or 7 days after their date.
- **FR-019**: When data is missing (fewer than 3 complete months, no regular income), the Prognose MUST say which part is missing instead of showing an invented value.

**Gegenparteien, Zinsen & Gebühren**

- **FR-020**: Gegenparteien MUST list payees and payers with count, average and sum for the range and accounts, sorted by sum, first 10 with "mehr anzeigen".
- **FR-021**: Zinsen & Gebühren MUST list per year interest earned, account fees, overdraft/credit interest and the net value, based on categories, and name accounts with fees in the last 12 months.

**Budget, Investments, checkboxes**

- **FR-022**: Budget › Analyse and Budget › Budgets MUST be merged into one view "Kategorien & Budgets" with one category list that shows expenses and, where set, budget and progress; Sankey stays a separate view; the old Budgets address MUST open the new view with the same period.
- **FR-023**: Investments › Buchungen MUST show filter, table and page switcher in one card that fits the screen height on tablet and desktop, with the table scrolling inside and its header staying visible.
- **FR-024**: Every labelled checkbox in the app MUST get a light row background and a subtle ring on the box on hover, without changing focus visibility, and without a sticky highlight on touch.

**General**

- **FR-025**: All new texts MUST be German; all new views MUST work at 360 px without sideways page overflow and in light and dark mode; all amounts MUST follow the hide-amounts setting.
- **FR-026**: All amounts MUST be computed exactly to the cent from the bookings; empty or missing data MUST be shown as empty, never as invented zeros.

### Key Entities

- **Contract (Vertrag)**: name, counterparty, area, category, amount, direction, interval, account, start date, minimum term, notice period, renewal rule, contract number, note, reminder lead time, status (active, cancelled with end date), reminder dismissed until.
- **Contract payment link**: which booking belongs to which contract, and whether the owner set or removed the link by hand.
- **Ignored suggestion**: a counterparty and rhythm the owner chose to ignore.
- **Expected amount (erwarteter Betrag)**: label, amount, direction, date, account; one-off, owner-entered.
- **Prognose settings**: optional lower balance limit.
- Existing: bank accounts, bookings, categories, budgets, insurance contracts, the budget month start setting.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The owner reaches every Analyse view from the main navigation in at most 2 clicks or taps, on phone and desktop.
- **SC-002**: For every month of the selected range, income, expenses and saldo in Geldfluss equal the sums of the matching bookings in Übersicht › Transaktionen with 0 cent difference (checked automatically with transfers and depot savings in the test data).
- **SC-003**: A suggested contract can be taken over in at most 3 actions, and a contract entered by hand shows the correct "kündbar bis" date for minimum terms of 1, 12 and 24 months with notice periods of 0, 1 and 3 months (automated check).
- **SC-004**: In a check against the last 6 completed months of the demo data, the actual month-end balance lies within the forecast range computed on day 5 of that month in at least 4 of 6 months.
- **SC-005**: The total of fixed costs in Verträge equals the sum of the monthly equivalents of all active contracts and insurance premiums with 0 cent difference.
- **SC-006**: The Budget section shows one category list instead of two; every budget that existed before is shown in it with the same amount.
- **SC-007**: On a desktop of 1280 × 800, Investments › Buchungen needs no page scroll to reach the page switcher.
- **SC-008**: All new and changed views pass the 360 px layout check without sideways overflow, in light and dark mode.

## Assumptions

- "Bank account" means every account that is not a depot; the account types the app already knows decide this.
- Income/expense classification, transfers and depot savings use the rules the budget and cash flow already apply; the spec only requires that both stay consistent.
- Reminders are shown inside the app only (no e-mail or push), because the app has no outgoing messages.
- Contract areas are a fixed German list (Wohnen, Mobilfunk & Internet, Streaming & Abos, Sport & Freizeit, Bildung, Mobilität, Versicherungen, Energie, Kredite, Sonstiges); the category of a contract is one of the owner's categories.
- Contract detection extends the existing detection of insurance payments.
- Ranges in Analyse follow the budget month start setting for month boundaries.
- The Prognose estimate is a simple, explainable average, not a statistical model; the page says it is an estimate.
- Deployment is not part of this feature; release follows the existing runbook later.
