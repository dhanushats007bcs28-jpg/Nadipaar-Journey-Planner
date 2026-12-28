# NOTES.md

## Bugs found in the starter and fixes

- `time.js` used JavaScript `Date` parsing, which wraps or rejects service-day times such as `24:10`. I now parse the hour and minute directly, preserve hours beyond 24, pad both fields, and convert `24:10` to `00:10 (next day)` only for display.
- `calendar.js` used local `getDay()`, which is Sunday-first and can shift the date according to the computer's time zone. `weekdayIndex` now uses UTC date components and converts Sunday-first numbering to Monday-first. The service exception logic now removes and adds service IDs for the matching date, and cancellation and closure alerts are checked inclusively.
- `planner.js` was a placeholder. It now validates the query in R2 order, filters active and non-cancelled trips, creates ride legs using departure times for boarding and arrival times for alighting, and searches journeys with up to two changes. It enforces minimum change waits and prevents revisiting a jetty. The chosen journey follows the R8 tie-break order and its fare follows R9.
- `url-state.js` returned no query and an empty search string. It now reads the four values in a stable object and builds the query in the required order, keeping the colon in the time value.
- `main.js` displayed raw JSON and did not restore URL state or handle loading errors. It now renders accessible journey details, supports Swap, Copy link, pushState/popstate, shared links, and the required data-load retry message.
- The starter CSS did not provide a mobile-first layout or reliably large touch targets. The updated layout stacks fields on narrow screens, uses at least 48px controls, and keeps visible keyboard focus.

## How the planner finds a boat (6 sentences)

First, the planner checks that the date and time are valid, that both jetty codes exist, that the jetties differ, and that the date is inside the timetable period. It then finds the weekday using UTC date components and applies any service exceptions before removing cancelled trips. For each available trip, it checks every possible boarding stop and later alighting stop, using the departure time to board and the arrival time to get off. It searches direct journeys first as part of a complete search, and also explores journeys with one or two changes when the next boat leaves after the required jetty change time. It rejects journeys that use closed jetties for boarding or getting off, or revisit a jetty already used in the journey. Finally, it chooses the journey with the earliest arrival, then applies the specified tie-break rules, and adds the fare for each leg including any night surcharge.

## Three hand-worked cases

### 1. Direct boat — BHG to PPT, 12 January 2027, from 07:30
The Tuesday service set includes `WKD` and `DLY`, so `R1-BHG-0730-WKD` is available. It boards at Bhuvanghat at 07:30 and reaches Pipaltola at 07:45. No change is needed; R1 has a flat adult fare of ₹10. The expected result is departure 07:30, arrival 07:45, zero changes, fare ₹10.

### 2. One change — PPT to MJT, 12 January 2027, from 06:45
The first suitable Town Crossing trip is `R1-PPT-0650-WKD`, which leaves Pipaltola at 06:50 and reaches Bhuvanghat at 07:05. Bhuvanghat requires an 8-minute change, so a connecting boat must leave at or after 07:13. `R2-BHG-0740-WKD` leaves at 07:40 and reaches Majhi Tapu at 08:00. The fares are ₹10 for R1 and ₹12 for one Island Line stop, giving ₹22 total.

### 3. Two changes — SSC to LHP, 12 January 2027, from 07:00
The planner takes `R2-SSC-0750-WKD` from Sarson Char to Bhuvanghat, arriving at 08:49. After the required Bhuvanghat change time, `R1-BHG-0900-WKD` leaves at 09:00 and reaches Pipaltola at 09:15. After the Pipaltola change time, `R3-PPT-0945-DLY` leaves at 09:45 and reaches Lohapul at 10:32. This is two changes and three boats; the fares ₹22, ₹10 and ₹15 total ₹47.

## One improvement for later

Add a compact day-alert panel that displays relevant cancellation, closure, notice and delay-warning messages beneath the result, while keeping the route calculation unchanged for display-only alerts.
