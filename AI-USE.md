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
