# AI Use Log

## 2026-11-29 — Shared prototype starter

- Team member: Abdullah Sherif. Tool: OpenAI Codex.
- Purpose and output: Build the common app on prototype/setup. Codex produced the browser interface, local Node.js server, SQLite schema and seed data, demo users, follow interaction, and run guide.
- Verification: Codex ran the app with a temporary database and exercised the interface in headless Chrome. Checks covered shared ticket visibility, private-room isolation between two residents, following without increasing the request count, persisted data after a server restart, staff and management views, and ticket selection on a narrow screen.
- Modifications: The generated starter was integrated into M1/prototype with local database files excluded from Git. Team review and a run on a teammate's machine are pending.

## 2026-11-29 — F1 maintenance request reporting

- Team member: Abdullah Sherif. Tool: OpenAI Codex.
- Purpose and output: Implement R01–R03 on prototype/f1-reporting. Codex added the resident form, validated SQLite-backed submission with ticket confirmation, reference lookup, matching open shared-area tickets, and the demo walkthrough. The existing follow operation is reused.
- Verification: Codex exercised the form in Chrome at mobile width with a temporary database. It submitted separate private and shared faults, checked distinct references and ownership, stopped and restarted Node, retrieved the same ticket with its original details and timestamp, and followed the shared ticket as a second resident with no increase in ticket count. API checks covered invalid fields, non-resident submission, and duplicate retries.
- Changes after checking: The browser check was adjusted to select the building by its accessible combobox role and rerun successfully. Team review is pending.

## 2026-11-30 — F2 prioritization and scheduling

- Team member: Salma Hashem. Tool: Claude Code (Anthropic).
- Purpose and output: Implement R04–R06 on prototype/f2-scheduling. Claude added a head-caretaker work queue (open requests, urgent first, oldest first within each priority), Urgent/Standard priority controls, a `workers` table of caretakers and contractors, and a form to assign a repair with a visit date and time window. Scheduling sets the status to **Scheduled**. It also added the server endpoints, one extra seeded request (FMR-0106), and the F2 demo walkthrough.
- Other AI use (Salma Hashem, Claude): help with Git/GitHub commands and explanations of the SRS template and case study. Salma committed the F2 section. In the team-leader session Codex also supplied a draft of Section 4.2.
- Verification: Claude ran the server with a temporary database and called the API directly. It checked the queue order before and after changing priorities, a successful schedule, rejection of a clashing visit for the same contractor, a window that ends before it starts, a priority change on an in-progress request, and a resident calling a staff endpoint (403). It then drove the interface in headless Chromium as the head caretaker: it marked FMR-0104 Urgent, saw it move to the top of the queue, scheduled it with a caretaker, and confirmed the status changed to Scheduled. It also checked the layout at phone width and that there were no console errors.
- Changes after checking: None needed. Team review is pending.

## 2026-11-30 — F2 review with Abdullah Sherif

- OpenAI Codex updated the head caretaker's work queue to show unassigned open tickets, preserved access to scheduled tickets under **Open**, and revised the demo guide. 
- Using a temporary SQLite database, Codex checked the HTTP API for queue membership and ordering, priority changes, scheduling with a caretaker and a contractor, invalid and overlapping visits, and resident permissions. After a server restart, the reporting resident could retrieve the scheduled ticket and the second resident still followed it.

## 2026-11-30 — F3 repair progress tracking

- Team member: Malak Hashem. Tool: Claude (Anthropic).
- Purpose and output: Implement R07–R09 on prototype/f3-tracking. Claude added the head caretaker's **Start work** action for scheduled repairs (`PUT /api/tickets/:id/start`, recording the start time and who recorded it), the *Work started* line on the resident's list and ticket details, and a server-side ticket lookup (`GET /api/tickets/:id`) that answers *Ticket not found* for another resident's private-room ticket. The visibility rule is in one function (`canView`), used by both the workspace list and the lookup. Claude also added the `started_at` and `started_by` columns to existing databases, and the F3 demo walkthrough. Claude also produced an early draft of SRS Section 4.3. Malak rewrote the section herself, and the submitted version is her own work.
- Verification: Claude ran the server with a temporary database and called the API directly. It checked a start on a *Received* ticket (409), a resident calling the start endpoint (403), a successful start, a second start (409), the reporter's and follower's views after the start, a resident opening another resident's private ticket and an unknown reference (both 404 with the same message), the owner and head caretaker opening the private ticket (200), and the start time surviving a server restart. It then drove the interface in headless Chromium: Mira followed FMR-0101, Ines scheduled and started it, Leon and Mira both saw *In progress* with the start time, and Leon's lookup of FMR-0102 showed *Ticket not found*. It also took a phone-width screenshot.
- Changes after checking: The browser test was changed to wait for the demo-user options to be attached rather than visible. Team review is pending.

## 2026-11-30 — F3 review with Abdullah Sherif

- OpenAI Codex reconciled the two copies of Section 4.3, preserved Malak's requirement statements, restored the complete stimulus/response table and corrected the case page for the privacy constraint.
- Codex updated exact-reference lookup so a permitted ticket opens from any ticket filter. In Chrome with a temporary SQLite database, Codex checked the start-work transition, reporter and follower progress, permitted lookups from filtered views, and matching responses for private and unknown references. Repeated lookups kept the ticket count unchanged.

## 2026-11-30 — F4 repair confirmation and closure

- Team member: Member 4 (Omar Marmoush). Tool: Antigravity (Google DeepMind, Gemini 4 Hydrogen).
- Purpose and output (SRS on `srs/f4-closure`): Integrated the team-supplied SRS Section 4.4 wording (R10–R12, actors, stimulus/response sequences, case sources, and prototype checks) into `M1/SRS.md` after fast-forwarding the branch onto `origin/Itr1`.
- Purpose and output (Prototype on `prototype/f4-closure`): Implemented R10–R12 in `M1/prototype/store.mjs`, `M1/prototype/server.mjs`, `M1/prototype/web/closure.js`, `M1/prototype/web/app.js`, `M1/prototype/web/schedule.js`, and `M1/prototype/web/style.css`. Added the **Jonas Becker · Caretaker** demo user linked to the existing `jonas` worker via `users.worker_id` (migrating both fresh and pre-existing SQLite databases), restricted caretaker workspace and visibility to their own assignments while keeping F2 scheduling and F3 start-work restricted to the head caretaker, added atomic `PUT /api/tickets/:id/finish` and `PUT /api/tickets/:id/confirm` transitions (`BEGIN IMMEDIATE`) preserving F3 start fields and UTC `closed_at`, added UI controls (**Mark repair finished**, **Fixed**, **Still broken**, **Awaiting confirmation** badge, and **Closed** timestamp display) with 409 conflict refresh, added `M1/prototype/test/closure.test.mjs`, and documented **Demonstrate F4** in `M1/prototype/README.md`.
- Verification: Ran `node --test M1/prototype/test/closure.test.mjs` on Node `v22.14.0` using temporary SQLite databases (3/3 tests passed: caretaker completion, follower restrictions, rework loop via *Still broken*, UTC closure timestamp persistence across server restart, contractor completion, premature/repeated/concurrent transitions, private-room isolation, and legacy F3 database upgrade). Also drove headless Chrome against the running prototype server across Mira, Ines, Jonas, and Leon with zero console errors and verified mobile-width (390 px) layout with no horizontal overflow.
- Changes after checking: None needed after verification; ready for team leader review.

## 2026-12-01 — F4 review with Abdullah Sherif

OpenAI Codex added a persistent confirmation round and a regression check for stale resident responses. The Node suite and a two-tab Chrome check passed against a temporary database.

## 2026-11-30 — F5 maintenance performance reporting

- Team member: Abdullah Abbas (snorkley). Tool: Claude (Anthropic).
- Member 5 reported using Claude for F5. The pushed feature branch contained the SQLite report, management UI, tests and demo guide. The remote SRS branch still contained the outline at final integration.
- Verification: Claude added a focused Node test using temporary SQLite databases. Checks cover a 10-12 November UTC range with closing tickets at the 10th and 12th boundaries, a 2-hour and 4-hour elapsed time with a 3-hour mean, same-day and empty ranges, reopening a closed ticket, impossible and reversed dates, summary-only API fields, and resident/caretaker 403 responses. The test also starts the real server and calls the report endpoint. Browser UI work was documented for Kai Adler and resident switching.
- Test status: Run `node --test M1/prototype/test/reports.test.mjs` after implementation. Browser automation and GitHub PR creation require local interactive verification and GitHub CLI/auth where unavailable.

## 2026-12-01 — Milestone integration with Abdullah Sherif

- OpenAI Codex supplied earlier feature and requirement drafts, including Section 4.1 and the F4 and F5 handoff text. The team’s commits and subsequent edits are recorded in Git history. During finalization Codex integrated the agreed F5 wording, edited the shared SRS sections and appendices, and repaired formatting in Section 4.2.
- Codex combined the F4 and F5 changes, retained both server routes, refined the reporting tests and demo guide, and checked the final reporting calculations and role changes.
- All five Node tests passed. A Chrome walkthrough at 390 pixels covered report submission, persistence across restart, following, queue priority, scheduling, tracking, private-ticket lookup, returning and closing the same repair, and management reports for populated and empty periods.

## Milestone 2 — R17 staff room-access view (December 5–9, 2026)

- Salma Hashem (Member 2) submitted the R17 prototype in PR #15. Abdullah Sherif used OpenAI Codex to prepare the prototype handoff and review the implementation.
- Codex supplied the read-only room-access panel for authorized staff, the demonstration steps, and a regression test covering staff visibility, denied edits, and loss of access after reassignment.
- During review, a Chrome walkthrough confirmed that the head caretaker and assigned caretaker could read the saved choice and note. After reassignment, the former caretaker received a 404. All seven prototype tests passed on the merged Itr2 branch on December 9.
