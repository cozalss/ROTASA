# Kampüsya Case Bible

This file is the single source of truth for the game's case. It replaces the course's Rotaşa case, which became class and exam material. Every player-facing text, name and number in the game must follow it.

The case is the team's own fiction. Its evidence structure follows the same assessment flow as before (documents A–J, interviews H1–H6, one observation), so the TMMi findings, expert ratings, decisions and the learning layer keep working unchanged. Only the story changes.

## 1. Rules for the rewrite

- **Keep every mechanic.** Keep evidence ids (A–J, H1–H6, OBS, T1–T3), goal ids, ratings, costs in minutes, budgets (400 person-hours, TRY 150,000), time on site, decision ids and effects, action ids and costs, and achievement logic.
- **Keep each finding's TMMi meaning.** Only the story details change. Each mapping in §5 says what replaces what.
- **No Rotaşa leftovers.** Remove Rotaşa, RotaPlan, ROTA-/SAHA-/ENT- ids, routes, deliveries, drivers, time windows, midnight, overnight, time zones, trucks and 140 business customers. Exceptions: the generic route metaphor of the seven-step process map (see §6), and Selin, the player's mentor, who is not part of the company.
- **Rename person ids in code too.** Use the table in §3. Saves from the old game are dropped (new storage key, §6).
- **English is the source language.** Turkish comes later through the i18n dictionaries, so don't hand-write Turkish into the source. Exceptions: Turkish proper names, and the Ü in the logo.
- **Style.** Plain, short sentences, matching the existing tone. Official TMMi names stay in English.
- **Fiction only.** Kampüsya and all its people are fictional. No real university, company or product names.

## 2. The company

| Item | Value |
|---|---|
| Company | **Kampüsya Teknoloji A.Ş.** (Ankara, fictional) |
| Product | **Kampüsya**: a mobile and web app for course registration, cafeteria meal booking (QR meal tickets) and campus-card balance |
| Reach | 18 universities, about 240,000 students |
| Teams | **Registration** (course registration, quotas, waitlist), **Integration** (imports from university student-information systems, cafeteria menus, card-balance API), **Mobile** (student mobile app, offline QR tickets) |
| Customers | the universities. They renew yearly contracts, and some tenders now ask for a recognised test-process level. |
| Game title | **Kampüsya Assessment Desk** |
| Logo | KAMP**Ü**SYA (the Ü takes the accent the Ş had in ROTAŞA), sub-line ASSESSMENT DESK |

## 3. People (id → name, role)

| Old id → new id | Name | Role | Notes |
|---|---|---|---|
| murat → tolga | **Tolga Erdem** | CTO, all technical teams report to him | he/him. Same views as before: quality is the QA team's job, plans "count as approved", automation will bring Level 2, wants a certificate for university tenders, offers 400 person-hours, no new hires. |
| deniz → gamze | **Gamze Aydın** | QA lead; the test engineers report to her; she is also the only tester in the Registration team | she/her. 80% of her time is testing. Uses boundary value analysis, others don't. Keeps the metrics spreadsheet. |
| kerem → emre | **Emre Koç** | Product owner, Registration and Integration; decides releases with the CTO | he/him |
| ece → elif | **Elif Şen** | Developer, Registration team | she/her |
| burak → can | **Can Polat** | DevOps; runs CI/CD and the environments | he/him |
| onur → mert | **Mert Uysal** | Test engineer, Mobile team; tests the student mobile app | he/him |
| aylin → derya | **Derya Güneş** | Product owner, Mobile | she/her |
| (mentor) | **Selin** | the player's mentor, a senior assessor | unchanged |

Kerem's old roster line "Kerem Demir (Routing, Integration), Aylin Çelik (Field)" becomes "Emre Koç (Registration, Integration), Derya Güneş (Mobile)".

## 4. The incident and the release

| Old (Rotaşa) | New (Kampüsya) |
|---|---|
| Release 4.1, overnight time windows crossing midnight scheduled wrongly | **Release 3.4**, in fall **registration week**. When two students took the **last seat** of a section at the same moment, both were registered. **1,900 students** ended up in sections that were already full. |
| ran 41 hours in production before the fix (4.1.1) | ran **31 hours** in production before the fix (**3.4.1**) |
| 4.2 now in test (RotaPlan 4.2) | **3.5** now in test (**Kampüsya 3.5**) |
| "12,000 deliveries a day for 140 business customers" | "course registration and meal booking for 240,000 students at 18 universities" |
| CTO: "We promised the customers this week, so we are releasing." | CTO: "Registration week starts on Monday at every university, so we are releasing." |
| midnight case known at design time, never a test condition | the **last-seat case** (two requests for the final seat at once) was known at design time and never became a test condition |
| after the fix a developer added one unit test | after the fix a developer added a lock and **one unit test**, with no record in the test tool |
| Prologue mood: night, rain, street with delivery trucks | Prologue mood: late evening at the Kampüsya office during registration week. Rain can stay. The street has **campus shuttle buses** instead of delivery trucks. |
| "Sprint 38 · RotaPlan 4.2 in test" | "Sprint 38 · Kampüsya 3.5 in test" |

Chapter 0 briefing lines:

1. "Kampüsya runs course registration and cafeteria booking for 240,000 students at 18 universities."
2. "In registration week, release 3.4 let 1,900 students into sections that were already full. It ran 31 hours in production before the fix."
3. "Tolga Erdem, the CTO, wants TMMi Level 2 within 12 months. He has called you in as the external assessor."
4. "Your job: find out where testing really stands, then plan what to fix first."

Prologue chapter title: "Registration week" (was "Night shift").

## 5. Evidence: item-by-item replacements

Keep each item's id, kind, nature, cost, structure (headings, lists, tables with the same number of rows and columns) and **every goal key in `findings`**. Rewrite the text as below and keep all the numbers not mentioned here.

### A · Draft test policy and test approach (wiki)
- Teaser: "Two internal wiki pages on how Kampüsya tests."
- A1 is "Kampüsya Test Policy" (Status: Draft). The same six lines, with the same 14 months and 3 views.
- A2 is "Our Test Approach" by **Can Polat**, updated 5 months ago. The same levels. "~30 nightly E2E tests for the web portal".

### B · Kampüsya 3.5 test plan v0.3
- Scope: "new waitlist engine, bulk course import from university systems (CSV and API), offline QR meal tickets in the mobile app."
- Risks: "High-risk area: registration engine."
- Approvals: QA lead **Gamze Aydın**, Sprint 37, day 1. Product owner and CTO are empty. Everything else is the same.

### C · Quota and registration test cases (was time-window test cases)
- Teaser: "All test cases in the 'Registration engine' folder (Sprint 38 export)."
- Acceptance criterion of **KAY-412**: "A student can register for a section only while seats are available. A section quota is at least 10 and at most 400 seats."
- Table, the same 8 rows with the same techniques and statuses:

| ID | Story | Title | Expected | Technique | Status |
|---|---|---|---|---|---|
| TC-1201 | KAY-412 | Register in a section with free seats | Student registered, seat count down by one | | Passed |
| TC-1202 | KAY-412 | Minimum quota (10 seats) | Accepted | Boundary value | Passed |
| TC-1203 | KAY-412 | Below minimum (9 seats) | Error message shown | Boundary value | Passed |
| TC-1204 | KAY-412 | Maximum quota (400 seats) | "Should work correctly" | | Passed |
| TC-1205 | | Two sections in the same time slot | "Schedule should be logical" | | Passed |
| TC-1206 | KAY-412 | Drop a course | Seat freed, waitlist updated | | Failed (KAY-1188) |
| TC-1207 | | Prerequisite + quota | | | Not run |
| TC-1208 | KAY-412 | Registration opens for 30,000 students at 10:00 | Registrations accepted | | Blocked (environment) |

- After the table: "There is no test case for two students taking the last seat at the same moment. After 3.4 a developer added a single unit test; there is no matching record in the test management tool."
- Findings:
  - **TDE-G1:** no test condition for the last seat taken twice at once, the exact 3.4 failure. Boundary value analysis is used on the minimum only, never on "quota reached". Expected results are vague, and TC-1205 and TC-1207 have no story link.
  - **TEV-G1:** TC-1208 is blocked because the environment cannot simulate thousands of students registering at once.

### D · Defect records (last two months)
The same table shape and counts (19 production defects, 7 "cannot reproduce"). Prefixes: **KAY-** Registration, **ENT-** Integration, **MOB-** Mobile.

| Old | New |
|---|---|
| ROTA-1188 Route not updated when window edited | KAY-1188 Seat not freed when a course is dropped |
| ROTA-1179 Overnight window scheduled incorrectly (fixed in 4.1.1) | KAY-1179 Full sections over-enrolled in registration week (fixed in 3.4.1; root cause empty) |
| ROTA-1171 Logo misaligned on route screen (Critical/Low, opened by PO) | KAY-1171 University logo misaligned on the timetable screen (Critical/Low, opened by PO) |
| SAHA-640 Delivery confirmation lost offline | MOB-640 Meal booking lost when campus Wi-Fi drops |
| SAHA-652 App freezes returning from background | MOB-652 App freezes returning from background |
| ENT-311 Turkish characters corrupted in CSV | ENT-311 Turkish characters corrupted in course CSV import |
| ENT-318 Timeout for files > 5,000 rows | ENT-318 Timeout for course files > 5,000 rows |
| ENT-322 API date format differs from docs | ENT-322 Card-balance API date format differs from docs |
| ROTA-1194 Nightly E2E failing on staging | KAY-1194 Nightly E2E failing on staging |
| SAHA-661 Map does not load on iOS 18 | MOB-661 QR meal ticket not shown on iOS 18 |

Findings: the same as before, with the new ids. The example "a misaligned logo is 'Critical'" stays, and **MOB-640** is the one reopened twice.

### E · Test metrics, last six sprints
The same numbers. Sprint 36 is the **3.4** regression and release sprint. "Of the 8 production defects in Sprint 37, 3 relate to release 3.4."

### F · CI pipeline and test environment notes
- Prepared by **Can Polat**.
- "Nightly E2E web tests at 02:00" stays.
- Environments:
  - "Staging is refreshed monthly with an unmasked copy of production: real student names, national ID numbers and phone numbers."
  - "No load-test environment and no way to simulate thousands of students registering at once."
  - iOS 17 only, as before.
- **TEV-G2** finding: real student names, ID numbers and phone numbers (a KVKK risk).

### G · Release 3.4 email thread
- **G1** is from the QA lead to the CTO and the product owners: "We were able to complete 73% of the regression. Because staging was unavailable for two days, part of the mobile regression and some quota scenarios could not be run. Two critical defects are currently open (one is a misaligned logo, KAY-1171). We could not fully test the changes made to the registration engine in the last week. The release decision is yours."
- **G2** is the CTO's reply 45 minutes later: "Registration week starts on Monday at every university, so we are releasing. The logo bug isn't critical anyway. Finish the remaining tests after the release."
- **G3** stays the same. Mentions of "time-window scenarios" become "quota scenarios".

### J · Process ownership, tools and configuration
The same, with the file name "Kampusya_3.5_TestPlan_v0.3_final.docx".

### Interviews
| Id | Person | Changes |
|---|---|---|
| H1 | Tolga Erdem, CTO | Same Q&A. "quality is Gamze's team's responsibility"; "We need a certificate we can show the universities; some tenders already ask for it." |
| H2 | Gamze Aydın, QA lead | Same. She is the only tester in the **Registration** team. "What changed after 3.4? A unit test was added for the last-seat case. Nothing changed in the process." |
| H4 | Emre Koç, product owner | Same. Teaser: "Registration and Integration; decides releases with the CTO." "Based on the date the universities open registration and whether any critical defects are open." |
| H3 | Elif Şen, developer (Registration) | "The last-seat defect? We discussed two students clicking at the same moment during design, but it wasn't in the acceptance criteria and it didn't come up in testing. We assumed QA would find it." |
| H5 | Can Polat, DevOps | Same. KVKK line about real student data. |
| H6 | Mert Uysal, test engineer (Mobile) | Tests the student mobile app. "Why was the offline defect reopened twice? The developer can't reproduce it on his device. I couldn't clearly describe which Wi-Fi conditions cause it either." |

### Time sinks
- **T1:** "Read the registration engine source for the last-seat fix". "You confirm that the fix locks the last seat and that one unit test covers it. This tells you about the product, not about how the test process works."
- **T2:** "Re-run part of the 3.4 regression on staging". Staging is booked by the **Mobile** team.
- **T3:** "Second meeting with the CTO". Ask **Tolga Erdem**.

### OBS · Staging outage, Sprint 38
"At 14:10 the Integration team runs a data migration on staging to import next term's course catalogue. The Registration team's API tests start failing. In Slack, two people write 'staging is mine' within four minutes. Can restores a database snapshot by hand at 15:05. No ticket is opened and the change is not written down anywhere."

## 6. World, visuals and shell

| Item | New |
|---|---|
| Storage keys | `kampusya-assessment-v1` and every other `rotasa-*` key (language, settings, achievements and so on) become `kampusya-*` |
| Street vehicles | campus shuttle buses (a longer box body, a destination sign with the text "KAMPÜS", the same motion code) |
| Office screens and props | registration dashboards, a "Seats left" counter, cafeteria menu boards. No maps or routes. |
| Briefing hero (intro) | The route network becomes a network of **18 campuses** linked to one Kampüsya server, with one link highlighted. The 22:00–02:00 clock and the midnight bar become a **seat gauge**: one section with the largest quota (400 seats) shows 400 / 400, then the bar overflows to 640 enrolled. The 1,900 figure is the total over-quota students across all sections and stays in the briefing stats. Caption: "Release 3.4 · the last seat was never tested twice." |
| Process-map vehicle (seven-step bar) | a small **campus shuttle bus** instead of the truck. The seven stops stay. |
| HTML title, meta, package name | Kampüsya Assessment Desk / `kampusya-assessment-desk` |
| Credits, case line | "Kampüsya case written by the team. Kampüsya and every person in it are fictional." |

## 7. Decisions, actions and consequences (decisions.js, outcome.js)

Keep every id, cost, effect and the expert path. Rewrite only the text:

- Product and release numbers: 4.1 becomes 3.4, 4.2 becomes 3.5.
- People: names follow §3.
- Domain words:

| Old | New |
|---|---|
| deliveries | registrations or meals |
| customers | universities and students |
| drivers' phone numbers | students' phone numbers |
| routing engine | registration engine |
| field app | student mobile app |
| time windows | quotas and the last seat |

- The KVKK consequence now concerns student data.
- Six-month stories should read naturally in a university setting. Examples: the spring registration period, a university's tender, the student council complaining.

## 8. Not affected

These have no Rotaşa content, so they stay as they are:

- TMMi goal names
- TAMAR rules
- the rating scale
- the learning objectives and lessons (`js/data/learning.js`)

The only exceptions are two scenario questions. `q-tev-2` becomes "real student names and ID numbers". `q-tpl-2` stays.
