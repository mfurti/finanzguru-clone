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

## Status (T023, 2026-12-03)

Automated against the local production build (Playwright desktop + mobile, `pnpm test:e2e`) and component/API tests; the rest needs real devices or two releases.

| # | Result |
|---|---|
| Q1 | passed (automated): manifest with name, start address, standalone, icons; service worker scope `/`; theme colours light/dark; iOS tags. Installing by hand in desktop Chrome: owner check |
| Q2 | open: installing on Android and iPhone over the LAN needs the HTTPS server, owner check after the next release |
| Q3 | passed (automated): Cache Storage holds only `_nuxt/**`, icons, fonts, manifest and `offline.html`; no `/api` answer, no app page |
| Q4 | passed (automated): offline navigation shows the offline page, no amounts; in-app notice when the connection drops (component test) |
| Q5 | partly: the new worker waits for "Neu laden" (automated), the notice itself by component test; real switch between two versions after the next release |
| Q6 | passed (automated, faked release): versions, date, "Was ist neu", "Update verfügbar", hint once, dismissed per version |
| Q7 | passed (API e2e + unit): second check within 60 s sends no request |
| Q8 | passed (API e2e + component): unreachable source gives a quiet note, last result kept |
| Q9 | passed (automated): switched off shows "Update-Prüfung ausgeschaltet", no automatic check planned |
| Q10 | passed (automated, mobile, real touch input): sideways drag moves the readout, no text selected; vertical swipe scrolls |
| Q11 | passed (API e2e + Playwright): move by menu and by drag, new colour, bookings kept, past sums follow |
| Q12 | passed (API e2e + component): same-name target refused with message; income/expense change asks first |
| Q13 | passed (component): neutral divider between main categories, none after the last; light/dark by theme token |
| Q14 | open: installed iPhone app from outside with client certificate, owner check after the next release |

