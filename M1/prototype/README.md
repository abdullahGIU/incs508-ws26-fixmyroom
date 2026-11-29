# Run FixMyRoom

From the repository root, run the following commands with Node.js 22.13 or newer (tested with 25.7). The starter uses Node's built-in HTTP and SQLite modules. There are no packages to install.

```powershell
cd M1/prototype
node server.mjs
```

Open **http://127.0.0.1:4173** in a browser. To stop the server, press **Ctrl+C**. Run the same command to start it again. If the port is in use, set `$env:PORT = '4174'` in PowerShell before starting the server and open the URL printed in the terminal.

## Try the shared starter

1. Start as **Mira Weber**. Select **Dripping kitchen tap** (FMR-0101), a shared request originally reported by **Leon Fischer**. Observe the visible request count.
2. Click **Follow request** and then **Following**. The original reference appears in the list and the visible request count stays the same.
3. Stop and restart the server, refresh the browser, and open **Following** as Mira again. The original ticket and the follow relationship persist.
4. Switch the demo user to **Leon**. He sees his private desk-drawer request. Mira sees her private wardrobe request. Both residents see shared-area requests. **Ines Roth**, the head caretaker, sees all repairs. **Kai Adler**, the management user, receives aggregate counts only.

The user picker simulates identities for a local classroom demonstration. The server listens on the loopback address. It uses fictional residents and buildings and does not implement production authentication.

## Technology and storage

- **Interface:** HTML, CSS, and browser JavaScript in `web/`. The request list and detail panel stack on small screens.
- **Server:** `server.mjs` serves the interface and same-origin JSON API.
- **Database:** `store.mjs` creates `data/fixmyroom.sqlite` on first launch and seeds fictional users and tickets. The SQLite file is local to the running server. Two tabs connected to the same server share records. Separate student checkouts start with separate databases. Git ignores the generated data directory. For an isolated demo, set `FIXMYROOM_DB` to a new database file path.
- **Shared records:** `users` stores demo identities and roles, `tickets` stores the repair and timestamps, and `followers` links residents to existing ticket IDs. The displayed reference is derived from the ticket ID. Timestamps are persisted as UTC ISO strings.

## Team integration

The starter includes the ticket browser, record persistence, role-based read views, and follow/unfollow interaction. The five feature branches extend the same records. F1 adds new request submission, F2 fills assignment and scheduling fields, F3 records progress, F4 handles closure and rework, and F5 builds date-range reporting. Align each feature with its merged SRS requirements.

| API | Purpose |
| --- | --- |
| `GET /api/users` | List the fictional demo identities. |
| `GET /api/workspace` | Return visible tickets for a resident or caretaker, or counts for management. |
| `PUT /api/tickets/:id/follow` | Follow an open shared ticket using its numeric ID. Repeated calls keep one follow relationship. |
| `DELETE /api/tickets/:id/follow` | Remove the selected resident's follow relationship. |

The interface supplies the selected demo identity in the `X-Demo-User` header. Keep database reads and permission checks on the server, and use the existing ticket ID when adding a feature.
