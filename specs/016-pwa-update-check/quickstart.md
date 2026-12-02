# Quickstart: 016

Local dev server first (web 3100 / API 3101). Service worker checks need a local production build: `pnpm build`, then start web and API from the build (no container needed).

| # | Story | Steps | Expected |
|---|---|---|---|
| Q1 | US1 | Production build, open in Chrome desktop; DevTools › Application › Manifest; install | Installable, name and icons shown, opens standalone on login/overview |
| Q2 | US1 | Same build in a phone browser on the LAN (Android "Installieren", iOS "Zum Home-Bildschirm") | Own icon and name, no browser bars, colours match light/dark |
| Q3 | US2 | After use: DevTools › Cache Storage and IndexedDB | Only `/_nuxt/**`, icons, fonts, offline page; no `/api` answers |
| Q4 | US2 | Stop the server (or offline mode), start the installed app | Offline page "Keine Verbindung zum Server" with "Erneut versuchen"; no amounts |
| Q5 | US2 | Rebuild with a change, reload server, return to the open app | "Neue Version verfügbar – Neu laden"; after reload the change is there |
| Q6 | US3 | API with a stubbed release newer than the running version; open Über die App | Running, newest, date, check time, "Was ist neu", "Update verfügbar"; hint once in the app, dismiss → gone for this version |
| Q7 | US3 | "Jetzt prüfen" twice within 60 s | One outbound request; check time updated |
| Q8 | US3 | Release source unreachable | Quiet note, no error page, last result kept |
| Q9 | US3 | Switch the check off; wait for the planned time | No outbound request; "Update-Prüfung ausgeschaltet" |
| Q10 | US4 | Touch viewport (Playwright or phone): drag sideways across each chart, then swipe up/down | Readout follows the finger, 0 text selected; vertical swipe scrolls |
| Q11 | US5 | Move a subcategory with bookings, rule and budget by drag (mouse and touch) and by "Verschieben nach…" | New parent's colour, bookings/rules kept, sums of both parents updated, past months too |
| Q12 | US5 | Move to a target with the same name; move across income/expense | Refused with message; confirmation names the kind change |
| Q13 | US5 | Kategorien & Regeln in light and dark mode | Subtle neutral divider between main categories, none after the last |
| Q14 | US1 | After the next release on the server (015 runbook): iPhone installed app from outside with client certificate | Result recorded (works / browser needed) |
