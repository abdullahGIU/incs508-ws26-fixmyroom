# Run FixMyRoom

From the repository root, run the following commands with Node.js 22.13 or newer (tested with 25.7). The starter uses Node's built-in HTTP and SQLite modules. There are no packages to install.

```powershell
cd M2/prototype
node server.mjs
```

Open **http://127.0.0.1:4173** in a browser. To stop the server, press **Ctrl+C**. Run the same command to start it again. If the port is in use, set `$env:PORT = '4174'` in PowerShell before starting the server and open the URL printed in the terminal.

## Try the shared starter

1. Start as **Mira Weber**. Select **Dripping kitchen tap** (FMR-0101), a shared request originally reported by **Leon Fischer**. Observe the visible request count.
2. Click **Follow request** and then **Following**. The original reference appears in the list and the visible request count stays the same.
3. Stop and restart the server, refresh the browser, and open **Following** as Mira again. The original ticket and the follow relationship persist.
4. Switch the demo user to **Leon**. He sees his private desk-drawer request. Mira sees her private wardrobe request. Both residents see shared-area requests. **Ines Roth**, the head caretaker, sees all repairs.

The user picker simulates identities for a local classroom demonstration. The server listens on the loopback address. It uses fictional residents and buildings and does not implement production authentication.

## Demonstrate F1 — Maintenance request reporting

1. **R01:** As Mira, choose **Report a fault**, pick a building and **Private room**, then enter a room and fault description. Submit and record the reference from the **Received** confirmation. Repeat with a **Shared area** and a different fault. Both references appear once under **Reported by me**.
2. **R02:** Stop Node with **Ctrl+C**, restart it using the same database, and reload the page. Choose Mira, type the saved reference into **Find by ticket reference**, and compare the location, description and submission time with the original ticket.
3. **R03:** Switch to Leon. Under **Following**, verify the new shared ticket is absent and note the total count. Open **Report a fault**, choose the same building and **Shared area**, and select or type the same location. Under **Open requests here**, choose **Follow this request** on the matching reference. The original ticket now appears under **Following** and the total count stays the same.

## Demonstrate F2 — Prioritize and schedule repairs

Switch the demo user to **Ines Roth · Head caretaker**. The **Work queue** shows open requests waiting for assignment. Each row shows its priority and how long it has been waiting.

1. **R04 (set urgency):** Select **FMR-0106 Water leaking under sink**. Under **Priority**, choose **Urgent**. A confirmation appears and the request moves up the queue. Choose **Standard** to undo the change. Requests that are already *In progress* or *Closed* show the controls as locked.
2. **R05 (queue order):** Read the queue from top to bottom. All **Urgent** requests come before **Standard** ones, and within each priority the request that has waited longest comes first. For example, mark **FMR-0104** (about 2 days old) as Urgent. It goes to the top, ahead of the newer urgent requests.
3. **R06 (assign and schedule):** Note the reference of a *Received* request. Choose a caretaker or contractor under **Assign to**, enter a visit date and **From** and **To** times, then click **Schedule repair**. Confirm that the reference disappears from **Work queue**. Open **Open** and select the same reference to see its **Scheduled** status, assignee and visit window. Switch to the reporting resident to verify the details on the same ticket.
4. **Checks:** The server rejects a window that ends before it starts, lasts more than 8 hours, starts in the past, or overlaps another scheduled visit for the same person (try booking **Spree Plumbing GmbH** twice at the same time). Residents get *403* if they call the scheduling API.

Note: the F2 branch seeds one more request (**FMR-0106**). If you already have a `data/` database from an earlier branch, delete the `data/` folder or set `FIXMYROOM_DB` to a new file to see it. The new `workers` table is added automatically to an existing database. The F3 columns `started_at` and `started_by` are also added to an existing database on start-up.

## Demonstrate R18 — Missed visit

On a fresh demo database open FMR-0110 as Jonas and choose Record No access. Confirm the action. Switch to Ines and find the same ticket under Work queue with status Received, its priority intact and no assignee. Jonas can no longer open it. The head caretaker records missed contractor visits.

## Demonstrate F3 — Track repair progress

Uses the starter's demo users: **Leon** reported **FMR-0101**, and **Mira** follows it after choosing **Follow request** in *Try the shared starter*.

1. **R07 (start work):** As **Ines Roth · Head caretaker**, schedule **FMR-0101** with F2 if it is still *Received*. Open it under **Open**. The **Repair progress** box shows **Start work**. Click it. The confirmation shows *In progress* and the start time. **Start work** only appears on *Scheduled* requests. The API rejects a start on any other status (*409*) and from residents (*403*).
2. **R08 (status for reporter and followers):** Switch to **Leon**, choose **Reported by me** and select **FMR-0101**. It shows *In progress*, a *Work started* time in the list, and *Work started … · recorded by Ines Roth* in the details. Switch to **Mira** and choose **Following** to see the same status.
3. **R09 (private-room privacy):** As **Mira**, choose **Following**, enter **FMR-0102** (her own private ticket) and press **Enter**. It opens under **All visible**. Now enter **FMR-0104** (Leon's private ticket) and press **Enter**. The server answers *Ticket not found*. Try **FMR-9999** to see the same message for an unknown reference. Switch to **Leon** and open **FMR-0104** to confirm the reporting resident can see it. Ines can open both tickets.

## Demonstrate R19 — Missed-visit history

1. After the R18 walkthrough, open **FMR-0110** as Mira and as Ines. Under **Missed visits**, check the original visit window and the time Jonas recorded the attempt.
2. As Ines, schedule the same ticket with Jonas again. Once the new window starts, record **No access** as Jonas.
3. Restart the server using the same database. Reopen the ticket as Mira and Ines and verify that both visits appear, newest first.

For a quick check without waiting for a second appointment, run `node --test M2/prototype/test/visit-history.test.mjs` from the repository root.

## Demonstrate F4 — Repair confirmation and closure

Start from the repository root with a temporary SQLite database so you can also verify persistence across a restart:

```powershell
$env:FIXMYROOM_DB = Join-Path ([System.IO.Path]::GetTempPath()) ('fixmyroom-f4-' + [guid]::NewGuid().ToString() + '.sqlite')
node M2/prototype/server.mjs
```

1. **Setup & R10 (caretaker completion):** As **Mira Weber · Resident**, select **FMR-0101** (*Dripping kitchen tap*, reported by **Leon**) and click **Follow request**. Switch to **Ines Roth · Head caretaker**, schedule **FMR-0101** with **Jonas Becker**, open it under **Open**, and click **Start work**. Notice Ines does not see **Mark repair finished** on Jonas's ticket. Switch to **Jonas Becker · Caretaker**; his workspace shows only his own assignments. Select **FMR-0101** and click **Mark repair finished** — the status becomes **Awaiting confirmation**.
2. **R10 (contractor completion):** Switch back to **Ines Roth · Head caretaker**, schedule **FMR-0106** with **Spree Plumbing GmbH** (at a non-overlapping time), open it under **Open**, click **Start work**, and then click **Mark repair finished**. **Jonas** cannot see or finish this contractor ticket.
3. **Follower check & R12 (rework loop):** Switch to **Mira Weber · Resident** under **Following** and open **FMR-0101**. She sees **Awaiting confirmation**, without **Fixed** or **Still broken** buttons. Switch to **Leon Fischer · Resident** under **Reported by me** and open **FMR-0101**. Note the reference and total count, then click **Still broken**. The same ticket returns to **In progress** with **Closed** showing *Not closed yet* and the recorded *Work started* time preserved.
4. **R11 (closure & restart persistence):** As **Jonas**, open **FMR-0101** and click **Mark repair finished** again. Switch to **Leon**, open **FMR-0101**, and click **Fixed**. The status changes to **Closed** and **Closed** displays the saved closure timestamp. Stop the server with **Ctrl+C**, rerun `node M2/prototype/server.mjs` in the same PowerShell terminal, reload the browser, and reopen **FMR-0101** as **Leon** to verify **Closed** and the exact closure time persist.

Run the automated F4 suite from the repository root:

```powershell
node --test M2/prototype/test/closure.test.mjs
```

## Demonstrate R17 — Staff access summary

As Mira, save a room-access note on FMR-0110. As Jonas, open it under Assigned to me. As Ines, open it under Open. Each sees Room access with the saved choice and note, with no edit controls. Reassign the ticket away from Jonas and verify his lookup now returns Ticket not found.

## Technology and storage

- **Interface:** HTML, CSS, and browser JavaScript in `web/`. The request list and detail panel stack on small screens.
- **Server:** `server.mjs` serves the interface and same-origin JSON API.
- **Database:** `store.mjs` creates `data/fixmyroom.sqlite` on first launch and seeds fictional users and tickets. The SQLite file is local to the running server. Two tabs connected to the same server share records. Separate student checkouts start with separate databases. Git ignores the generated data directory. For an isolated demo, set `FIXMYROOM_DB` to a new database file path.
- **Shared records:** `users` stores demo identities and roles, `tickets` stores the repair and timestamps, and `followers` links residents to existing ticket IDs. The displayed reference is derived from the ticket ID. Timestamps are persisted as UTC ISO strings.

## Demonstrate R20 — Erase notes at closure

On a fresh demo database, save a note on FMR-0110 as Mira. Start work as Ines and finish it as Jonas. Choose Still broken as Mira and verify the note remains. Have Jonas finish again and choose Fixed as Mira. Reload the same ticket and verify its access note is empty, including after restarting on the same database. The automated erasure test checks the persisted field and both read interfaces.

## Team integration

The five features share the same ticket ID, role checks and SQLite database. A change of worker or visit window resets the resident’s entry preference.

| API | Purpose |
| --- | --- |
| `GET /api/users` | List the fictional demo identities. |
| `GET /api/workspace` | Return visible tickets for a resident or caretaker. |
| `POST /api/tickets` | Submit a resident report with building, location, shared (boolean), description, and submission (a UUID reused when retrying). The server records the selected resident and UTC time, and returns the numeric ID and ticket status. |
| `PUT /api/tickets/:id/follow` | Follow an open shared ticket using its numeric ID. Repeated calls keep one follow relationship. |
| `DELETE /api/tickets/:id/follow` | Remove the selected resident's follow relationship. |
| `PUT /api/tickets/:id/priority` | Head caretaker only. Body `{ "priority": "Urgent" | "Standard" }`. Allowed while the ticket is *Received* or *Scheduled*. |
| `GET /api/tickets/:id` | F3. Open one ticket. Returns *404 Ticket not found* for an unknown ID **and** for another resident's private-room ticket. |
| `PUT /api/tickets/:id/start` | F3. Head caretaker only. Moves a *Scheduled* ticket to **In progress** and records `started_at` (UTC) and `started_by`. Any other status returns *409*. |
| `PUT /api/tickets/:id/schedule` | Head caretaker only. Body `{ worker, visitStart, visitEnd }` (worker ID and UTC ISO times). Sets `assignee`, `visit_start`, `visit_end`, and status **Scheduled**. |
| `PUT /api/tickets/:id/finish` | F4. Assigned caretaker, or head caretaker for an assigned contractor. Moves an *In progress* ticket to **Awaiting confirmation** while preserving `started_at` and `started_by`. |
| `PUT /api/tickets/:id/confirm` | F4. Original reporting resident only while **Awaiting confirmation**. Send the outcome (**Fixed** or **Still broken**) and `confirmationRound` from the displayed ticket field `confirmation_round`. A stale response returns 409. **Fixed** sets **Closed** and UTC `closed_at`; **Still broken** returns the same ticket to **In progress** with `closed_at` cleared. |

For the head caretaker, `GET /api/workspace` also returns `queue` (unassigned open ticket IDs ordered urgent first, then oldest first) and `workers` (caretakers and contractors from the `workers` table).

The interface supplies the selected demo identity in the `X-Demo-User` header. Keep database reads and permission checks on the server, and use the existing ticket ID when adding a feature.

## Demonstrate F6 — Set room-access preference (R16)

1. On a fresh database, open **FMR-0110 Radiator stays cold** as **Mira**. For an existing database, schedule her private **FMR-0102** as **Ines** first. Check the displayed worker and visit window.
2. The default is **Only when I am present**. Select **Staff may enter if I am out**, enter an optional note (up to 200 characters), and select **Save access**. Reload, or restart the server on the same database, and verify the saved choice and note.
3. Keep Mira’s ticket open in one tab. In another, switch to Ines and change the worker or window. Saving Mira’s stale form prompts her to review the visit. The new visit defaults to resident present. A Received ticket with no scheduled visit can hold a note but cannot grant entry while absent.
4. As Leon, search for Mira’s private reference. The application returns **Ticket not found**. Shared tickets do not offer this form.

From the repository root run `node --test M2/prototype/test/access.test.mjs M2/prototype/test/closure.test.mjs`.

**Integration for R17–R20.** Private tickets expose `access_choice`, `access_note` and `visit_revision` to authorized ticket readers. The reporter updates the preference and note through `PUT /api/tickets/:id/access` with `{choice, note, visitRevision}`. A change of worker or visit window resets the choice and increments the revision. Recording **No access** saves the attempt and clears the booking in one transaction. The workspace and ticket APIs return the visit windows and recording times in `visit_attempts` only to the reporter and head caretaker. Confirming **Fixed** clears the private ticket’s access note.
