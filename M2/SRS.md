# Software Requirements Specification for FixMyRoom

**Course:** Requirements Engineering (INCS508)  
**Semester:** Winter 2026  
**Milestone:** 2\
**Prepared by:** Team AMOSA  
**Version:** 2.0

**Date:** 12 December 2026

## Table of Contents

1. [Introduction](#1-introduction)
2. [Overall Description](#2-overall-description)
3. [External Interface Requirements](#3-external-interface-requirements)
4. [System Features](#4-system-features)
5. [Other Nonfunctional Requirements](#5-other-nonfunctional-requirements)
6. [Other Requirements](#6-other-requirements)
7. [Appendix A — Glossary](#appendix-a--glossary)
8. [Appendix B — Analysis Models](#appendix-b--analysis-models)
9. [Appendix C — To Be Determined List](#appendix-c--to-be-determined-list)

## Revision History

| Name | Date | Reason for change | Version |
| --- | --- | --- | --- |
| Abdullah Sherif | 22 November 2026 | Created the shared SRS outline. | 0.1 |
| Team AMOSA | 1 December 2026 | Integrated five features and completed the shared sections and verification references. | 1.0 |
| Team AMOSA | 4 December 2026 | Retired F5 and opened F6 with the resident access preference. | 2.0 draft |
| Team AMOSA | 12 December 2026 | Finalized F6 (R16–R20), including missed-visit history and access-note deletion at closure. | 2.0 |

## 1. Introduction

### 1.1 Purpose

This specification defines the second iteration of FixMyRoom for CampusLiving Berlin. It covers a maintenance request from a resident’s first report through assignment, private-room visits, repair and resident confirmation. The Milestone 2 prototype demonstrates these interactions with fictional records.

### 1.2 Document Conventions

F1–F4 and F6 identify active features. F5 and R13–R15 are historical. New, revised and retired requirements carry [new], [modified] and [deleted] respectively. FR denotes observable system behavior, NFR a quality attribute, and C a constraint. Each requirement has one owning feature, a case source and a prototype check. High priority means the feature directly supports a client goal selected for this milestone. A team decision records how AMOSA resolved a detail the case left open.

### 1.3 Intended Audience and Reading Suggestions

Client and housing staff can read Section 2 for the scope and roles, then review the scenarios in Section 4. Developers can use Sections 3–5 to connect each interaction to its rules. The instructor and TA can follow the checks in Section 4 using the [prototype run guide](prototype/README.md).

### 1.4 Product Scope

CampusLiving Berlin operates three student residences. Paper and email reports can be lost or duplicated, residents lack status updates, and management cannot measure repair times. This iteration focuses on the resident and caretaker workflow. The management reporting goal (BG4) is deferred. Rent payments, room allocation, spare-parts purchasing and contractor invoicing are outside this version.

### 1.5 References

- *FixMyRoom — Maintenance Requests for Student Housing*, course case, pp. 1–3 (stakeholders, goals, scope and open decisions).
- *Requirements Engineering Project — Milestone 1* (deliverables, traceability and evaluation).
- *Requirements Engineering Project — Milestone 2* (change tracking, adjusted SRS and updated prototype).
- *Lecture 7 — SRS*, supplied IEEE SRS template, and *Lecture 8 — Principle-Driven Requirements Engineering* (document structure and requirement formulation).
- [Prototype run guide and feature checks](prototype/README.md).

## 2. Overall Description

### 2.1 Product Perspective

Today residents email the housing office or leave a paper form, and caretakers receive a printed list. FixMyRoom gives residents and staff a shared ticket reference. The prototype is a standalone local application with a single database for all demo users.

### 2.2 Product Functions

A resident reports or follows a fault (F1). The head caretaker prioritizes and schedules it (F2), then records when work starts (F3). After staff finish the repair, the reporter closes the ticket or returns it for further work (F4). F6 covers room-access preferences for private visits and the handling of missed visits.

### 2.3 User Classes and Characteristics

| User | Tasks in this version |
| --- | --- |
| Resident | Report private or shared faults, follow a shared request, track progress and respond to repairs they reported, and set room-access preferences. |
| Head caretaker | Review the queue, prioritize and assign jobs, schedule visits, record work starting and record contractor completion. |
| Assigned caretaker | See their assignments and mark their repairs finished. |

External contractors perform assigned repairs. The head caretaker records completion on their behalf. The housing office and residents’ council are stakeholders in the case.

### 2.4 Operating Environment

The prototype runs locally with Node.js 22.13 or newer and its built-in SQLite module. Users open the loopback address printed by the server in a modern browser. The interface adapts to narrow screens. Each checkout has its own database.

### 2.5 Design and Implementation Constraints

The case identifies a limited budget, resident personal data and work in building service areas (p. 3). The team selected a local server, browser UI and embedded database for the demonstration. Demo roles limit access to private tickets (R09). Only the reporting resident sets the room-access choice (R16).

### 2.6 User Documentation

The [run guide](prototype/README.md) covers startup, demo identities, selecting a separate demo database and walking through F1–F4 and the implemented parts of F6. Each feature walkthrough corresponds to the checks in Section 4.

### 2.7 Assumptions and Dependencies

Demo identities stand in for authenticated users. Building names, residents and workers are fictional. The server supplies timestamps and needs writable local storage. The head caretaker records contractor actions.

## 3. External Interface Requirements

### 3.1 User Interfaces

Residents use the report form, ticket lists and reference search. The head caretaker uses the work queue and assignment controls. Assigned caretakers see their own repairs. The reporting resident sees confirmation controls once a repair awaits confirmation. The reporting resident uses the Room access form on active private-room tickets.

### 3.2 Hardware Interfaces

The prototype uses the browser and the host computer’s storage. There are no direct interfaces to building equipment, sensors or room-access devices.

### 3.3 Software Interfaces

Browser JavaScript calls the local Node.js HTTP API. The server reads and writes a SQLite file. Tickets, users, workers and follower relationships share one database. This version uses no external housing-office, contractor or accounting service.

### 3.4 Communications Interfaces

The browser and server exchange JSON over same-origin HTTP on the loopback interface. The browser sends the selected demo identity with each API request. Updates are visible when a workspace is fetched again. The prototype uses no external notification service.

## 4. System Features

### 4.1 F1 — Maintenance Request Reporting

#### 4.1.1 Description and Priority

Residents use FixMyRoom to report faults in their rooms or in shared areas. Each new request has a reference the resident can use to find it again. If another resident has already reported the same shared-area fault, a resident can follow that request using its existing reference.

**Priority — High.** CampusLiving currently loses reports and receives several reports about the same fault. Caretakers need a saved request with a clear location before they can assign a repair.

#### 4.1.2 Stimulus/Response Sequences

| User action or event | Expected system response |
| --- | --- |
| A resident enters the building, room or shared-area location, and fault description, then submits the report. | FixMyRoom saves the request and its submission time, then shows the resident its reference and initial status, **Received**. |
| After an application restart, the resident opens the confirmed request using its reference. | FixMyRoom displays the saved location and fault description under the original reference. |
| A second resident selects the same shared area while reporting a fault. | FixMyRoom shows open requests for that shared area so the resident can identify whether the fault has already been reported. |
| The second resident selects the matching request and chooses **Follow**. | FixMyRoom adds the resident as a follower of the existing request. The reference and the number of maintenance requests stay the same. |

#### 4.1.3 Requirements

R01 (FR, F1): When a resident submits a building, a room or shared-area location, and a fault description, FixMyRoom shall create one request linked to the submitting resident, record those details and the submission time, and confirm it with a unique reference and the status **Received**.

**Case source.** FixMyRoom case, p. 1, *Problem*, and p. 2, BG1 and BG4. The reference and initial status are team decisions.

**Prototype check.** Submit a private-room fault and a separate shared-area fault. Open the submitting resident's request list. Verify that each submission appears once with the entered details, submission time, a distinct reference, and the status **Received**.

R02 (NFR, F1): After FixMyRoom confirms a submission, the request shall remain retrievable by its original reference after the application restarts, with its submitted details and submission time preserved.

**Case source.** FixMyRoom case, p. 2, BG1. Surviving an application restart is the team's reliability criterion.

**Prototype check.** Record a confirmed request's reference, details, and submission time. Restart the application and retrieve the request as the same resident. Compare the saved values with the originals.

R03 (FR, F1): When a resident selects an open request for the same shared-area fault and chooses to follow it, FixMyRoom shall link that resident to the selected request without creating a second maintenance request.

**Case source.** FixMyRoom case, p. 1, *Problem*, and p. 3, *First Questions to Think About*, question 4. Following an existing request is the team's chosen response to duplicate reports.

**Prototype check.** Have one resident report a shared-kitchen fault. As a second resident, verify that the reference is absent from the followed list and note the total request count. Select the fault, choose **Follow**, and reopen the followed list. Verify that it now contains the original reference and the total request count is unchanged.

### 4.2 F2 — Work Prioritization and Scheduling

#### 4.2.1 Description and Priority

Description: The head caretaker uses this feature to decide which repair needs attention next, who will carry it out, and when the visit will take place.

Priority and rationale: High. The case identifies a problem with the current printed list. Caretakers can see the jobs but cannot tell which ones are urgent. A prioritized queue supports business goal BG2 by helping the head caretaker schedule urgent repairs first.

#### 4.2.2 Stimulus/Response Sequences

| User action or event | Expected system response |
| --- | --- |
| The head caretaker opens Work queue. | FixMyRoom lists open requests that have no assignee. Urgent requests appear first. Within each priority, the oldest request appears first |
| The head caretaker changes a leaking-pipe request from Standard to Urgent. | FixMyRoom saves the new priority and moves the request into the Urgent group according to its original submission time. |
| The head caretaker selects a contractor, enters a visit date and time window, and chooses Schedule repair. | FixMyRoom records the assignment on the same ticket, changes its status to Scheduled, and removes it from Work queue. The ticket remains visible under Open. |
| The head caretaker tries to book the same contractor for an overlapping visit. | FixMyRoom explains the conflict and leaves the second ticket unchanged. |


#### 4.2.3 Requirements

R04 (FR, F2): FixMyRoom shall allow the head caretaker to set a request’s priority to Urgent or Standard while its status is Received or Scheduled.

**Case source.** Case, p. 2, BG2, and p. 3, question 1. The team chose the head caretaker as the decision-maker and agreed on two priority levels.

**Prototype check.** As the head caretaker, change a Received request from Standard to Urgent. Refresh and verify the same ticket shows Urgent. Change it back and verify it shows Standard

R05 (FR, F2): The head caretaker’s work queue shall show only open requests without an assignee, ordered by priority (Urgent before Standard) and then by submission time (oldest first within each priority).

**Case source.** Case, p. 1, Problem, and p. 2, BG2. The unassigned-only filter and oldest-first rule are team decisions.

**Prototype check.** With at least three unassigned requests, mark two Urgent and leave one Standard. Verify the older Urgent request appears first, the newer Urgent request second, and the Standard request third. Schedule one of them and verify its reference disappears from the queue.

[modified] R06 (FR, F2): When the head caretaker schedules a Received request or reschedules a Scheduled request with a valid worker and visit window, FixMyRoom shall save the new caretaker or contractor and visit times on the original ticket with status Scheduled.

**Case source.** Case, p. 1, Context, and p. 2, Scope Hints — Assigning and scheduling work. The visit window and Scheduled status are team decisions.

**Prototype check.** Note a Received ticket’s reference. Select a caretaker and a future visit window, then save. Under Open, find the same reference and verify the assignee, visit times, and Scheduled status. Repeat on a second ticket with an external contractor. Reschedule with a different worker or window. Reopen the same reference and check the revised booking.

### 4.3 F3 — Repair Progress Tracking

#### 4.3.1 Description and Priority

Staff record the moment work on a scheduled repair begins.
Residents who reported or follow a request can then see that it is in progress and when work started. The details of a private-room request stay visible only to its reporter, the head caretaker and the currently assigned caretaker.

**Priority — High.**
The case names this problem directly: residents do not know whether anyone is working on their request (p. 1, Problem).
Business goal BG3 requires that residents always know the status of their request.
The case also says the system stores personal data about residents (p. 3, Known Constraints), so a private-room request must not be visible to other residents.

#### 4.3.2 Stimulus/Response Sequences

| User action or event | Expected system response |
| --- | --- |
| The head caretaker opens a **Scheduled** request and chooses **Start work**. | FixMyRoom changes the status to **In progress**, records the start time and the staff member who recorded it, and confirms the change. |
| The head caretaker views a request that is **Received**, **In progress** or **Closed**. | FixMyRoom does not offer **Start work**. A start request sent for that request is rejected and the status does not change. |
| The reporting resident or a following resident opens the request list after work has started. | FixMyRoom shows the request as **In progress** with the time work started, in the list and in the request details. |
| A resident enters the reference of another resident's private-room request. | FixMyRoom answers **Ticket not found**, the same response given for a reference that does not exist, and shows no details. |

#### 4.3.3 Requirements

R07 (FR, F3): When a request has the status Scheduled, the head caretaker shall be able to mark it In progress. FixMyRoom shall record the start time and the name of the staff member who recorded it. A request with any other status shall not be moved to In progress.

**Case source.** FixMyRoom case, p. 1, Problem ("Residents do not know whether anyone is working on their request"), and p. 2, BG3 and BG4. Recording the start through the head caretaker is a team decision, because the case leaves open how caretakers and contractors work today and which devices they have.

**Prototype check.** As Ines Roth, schedule FMR-0101 and choose Start work. Verify that the status becomes In progress with a start time and "recorded by Ines Roth". Verify that Start work is not offered on a Received or In progress request, and that the start API returns 409 for those requests and 403 for a resident.

R08 (FR, F3): For every request a resident reported or follows, FixMyRoom shall show the resident its current status and, once work has started, the time it started.

**Case source.** FixMyRoom case, p. 2, BG3 ("Residents always know the status of their request").

**Prototype check.** After R07, switch to Leon (reporter) under Reported by me and to Mira (follower) under Following. Verify that both see FMR-0101 as In progress with the same start time.

[modified] R09 (NFR, F3): FixMyRoom shall expose a private-room request only to its reporter, the head caretaker and the currently assigned caretaker. For another resident or an unassigned caretaker, a lookup by reference shall return the same Ticket not found response as an unknown reference.

**Case source.** FixMyRoom case, p. 3, Known Constraints ("The system will store personal data about residents"). Hiding whether the reference exists is a team decision.

**Prototype check.** As Mira, enter FMR-0104 (Leon's private-room request) and press Enter. Verify that Ticket not found appears and no details are shown, exactly as for FMR-9999. As Leon and as Ines, verify that FMR-0104 opens. As Jonas, look up the same unassigned private request and an unknown reference. Verify both return the same 404 response.

### 4.4 F4 — Repair Confirmation and Closure

#### 4.4.1 Description and Priority

When repair work finishes, the responsible caretaker records that the repair is ready for the resident to check. For a job assigned to an external contractor, the head caretaker records this step. The resident who originally reported the fault decides whether it is fixed. If the fault persists, work continues on the same ticket.

**Priority — High.** Residents need to know whether their fault has been resolved. The case identifies closing requests as in scope. The team chose the original reporter as the person who confirms the outcome.

#### 4.4.2 Stimulus/Response Sequences

| User action or event | Expected system response |
| --- | --- |
| The responsible caretaker marks an **In progress** repair as finished, or the head caretaker does so for a contractor. | The same ticket changes to **Awaiting confirmation**. The reporting resident sees **Fixed** and **Still broken**. |
| The reporting resident chooses **Fixed**. | The ticket changes to **Closed**. FixMyRoom records the closure time and displays the final status on the original reference. |
| The reporting resident chooses **Still broken**. | The ticket returns to **In progress** under the original reference. Its closure time remains empty and the caretaker can continue the repair. |
| A second resident follows the shared ticket and opens it while it awaits confirmation. | The follower can see the status. Only the original reporting resident can submit the closure decision. |

#### 4.4.3 Requirements

R10 (FR, F4): For an **In progress** request, FixMyRoom shall allow the assigned caretaker, or the head caretaker acting for an assigned external contractor, to mark the repair finished and change the same request to **Awaiting confirmation**.

**Case source.** FixMyRoom case, p. 2, Scope Hints (closing requests) and BG3. The team chose who records completion for each assignment type.

**Prototype check.** Start a caretaker-assigned repair and mark it finished as its assigned caretaker. Verify the reporting resident sees **Awaiting confirmation** on the same reference. Repeat for a contractor-assigned repair as the head caretaker.

R11 (FR, F4): When the original reporting resident chooses **Fixed** on a request that is **Awaiting confirmation**, FixMyRoom shall close that request and record its closure time.

**Case source.** FixMyRoom case, p. 2, Scope Hints (closing requests), BG3 and BG4. Resident confirmation defines when a ticket closes.

**Prototype check.** As the reporter, choose **Fixed**. Reload the ticket and verify the same reference shows **Closed** with a saved closure time. Verify a resident following a shared ticket cannot make this decision.

R12 (FR, F4): When the original reporting resident chooses **Still broken** on a request that is **Awaiting confirmation**, FixMyRoom shall return that request to **In progress** under its existing reference, without creating another request or recording a closure time.

**Case source.** FixMyRoom case, p. 1, Problem (duplicate requests), and p. 2, BG1 and BG3. Continuing work on the same request is a team decision.

**Prototype check.** Note the ticket reference and request count. Choose **Still broken** as its reporter. Verify **In progress**, the same reference and count, and an empty closure time. Mark it finished again and verify the reporter can confirm the later repair.

### 4.5 F5 — Maintenance Performance Reporting (retired)

Retired in Milestone 2. The original requirements are retained here for traceability.

[deleted] R13 (FR, F5): For a date range selected by management, FixMyRoom shall display the number of distinct closed maintenance requests whose closure date falls within the range, including both boundary dates.

[deleted] R14 (FR, F5): For the requests counted in R13, FixMyRoom shall display the arithmetic mean of the elapsed time from submission to resident-confirmed closure, in hours. When the count is zero, it shall display **No closed requests** in place of an average.

[deleted] R15 (C, F5): The management report shall contain only the selected date range, the aggregate closed-request count, and the aggregate average handling time or its empty-period message.

### 4.6 F6 — Room Access and Missed Visits

#### 4.6.1 Description and Priority

A resident can tell staff whether they may enter a private room during an agreed repair visit. If staff cannot get in, the planned workflow lets them record the missed visit and return the original ticket to the queue. This preserves the ticket history for the resident and the head caretaker.

**Priority — High.** A booked repair can stall at the door. Returning it to the queue supports BG1, and explaining the missed visit to the resident supports BG3. The access choice in this prototype records the resident’s preference for a particular visit. CampusLiving sets any physical entry and notice rules.

#### 4.6.2 Stimulus/Response Sequences

| User action or event | Expected system response |
| --- | --- |
| The reporter opens a private-room request with no visit booked. | Show **Only when I am present**. The reporter may save a note. Entry while absent is available once a worker and visit window are on the ticket. |
| The reporter reviews the assigned worker and visit window and saves a choice. | Confirm the save and show the choice and note when the ticket is reopened. |
| The visit window or assignee changes, or the visit is cleared after a missed attempt. | Restore **Only when I am present**. A form still showing the old visit cannot grant entry for the new one. |

#### 4.6.3 Requirements

##### R16 — Set room-access preference and note

[new] R16 (FR, F6): For a private-room request in Received, Scheduled or In progress, FixMyRoom shall let only the reporting resident save a room-access preference and an optional note of up to 200 characters. The default shall be **Only when I am present**. The resident may choose **Staff may enter if I am out** only for the displayed assignee and visit window. Changing or clearing either shall restore the default and require a new choice for entry while absent.

**Case source.** FixMyRoom case, p. 3, room-entry rules and question 3 (resident absent). The default, visit-specific consent and note limit are team decisions.

**Prototype check.** Open FMR-0110 as Mira on a fresh database. Check the default, save entry while absent with a note, restart and reopen the same ticket. Reschedule as Ines. An old form must reject a save, and reopening must show the default for the new visit. Check that a 201-character note is rejected and another resident cannot read or change the preference.

##### R17 — View room-access details as authorized staff

[new] R17 (FR, F6): For a private-room request, FixMyRoom shall show the head caretaker and its currently assigned caretaker the resident’s current room-access choice and optional note as read-only information.

**Case source.** FixMyRoom case p. 3, room entry when residents are absent and resident personal data. The team limits staff visibility to those already authorized for the ticket.

**Prototype check.** As Mira save a note on FMR-0110. Open it as Jonas and Ines and verify both see the same choice and note without a Save control. Reassign it to a contractor and verify Jonas can no longer open it.

##### R18 — Record a missed visit and return the ticket to the queue

[new] R18 (FR, F6): Once a scheduled private-room visit has started, FixMyRoom shall let the assigned caretaker, or the head caretaker for a contractor visit, record No access. It shall save the assignee, visit window, recording time and recorder, clear the current booking, and return the same ticket to Received in the work queue.

**Case source.** FixMyRoom case pp. 1–3, lost or delayed requests, BG1 and BG2, and the question about room entry during a resident’s absence. Requeuing the same ticket is a team decision.

**Prototype check.** Use a fresh database. As Jonas record No access on FMR-0110. As Ines verify the same reference is unassigned, Received and back in the queue with its original urgency and age. A repeat from Jonas returns 404. A future visit or stale booking cannot record an attempt.

##### R19 — View missed-visit history

[new] R19 (FR, F6): For a request with a recorded No-access attempt, FixMyRoom shall show the reporting resident and the head caretaker each missed visit’s scheduled window and recording time, most recent attempt first.

**Case source.** FixMyRoom case p. 1, residents lack updates, and p. 2, BG3. The team uses the original ticket to show why a scheduled repair has returned to the queue.

**Prototype check.** Record two missed visits on the same ticket, rescheduling between them. Reopen it as its reporter and as the head caretaker. Check the two windows and recording times are newest first and still present after restarting the server.

##### R20 — Erase the access note when the ticket closes

[new] R20 (C, F6): When a private-room request becomes Closed, FixMyRoom shall erase its access note so that no user can retrieve it afterward.

**Case source.** FixMyRoom case p. 3, resident personal data. The team’s retention rule ends when the reporter confirms the repair as Fixed.

**Prototype check.** Save a note on a private ticket. Return the first repair as Still broken and check the note remains. On the next repair choose Fixed. Verify the note is absent from the closure response, ticket details and workspace after restart.

## 5. Other Nonfunctional Requirements

### 5.1 Performance Requirements

BG2 concerns how quickly urgent repairs receive attention. R04–R05 address this through scheduling priority. The case supplies no numerical response-time or throughput target.

### 5.2 Safety Requirements

The system records maintenance work and its status. It does not operate building equipment or authorize physical entry. Urgent work can be flagged under R04 and appears first under R05. Room-entry permissions and emergency procedures remain operational matters for CampusLiving.

### 5.3 Security Requirements

R09 governs private-ticket visibility. Only the reporting resident can confirm or return a repair (R11–R12). Only the reporting resident may set access for their private-room visit (R16). Server-side checks enforce the selected demo role. The identity picker simulates sign-in for the classroom demonstration.

### 5.4 Software Quality Attributes

R02 verifies durability by retrieving a ticket after restarting the server with the same database. R03 preserves one ticket reference for a shared fault. R09 limits private-ticket visibility. The Section 4 checks give observable results for each quality decision.

### 5.5 Business Rules

An unassigned open request is queued by urgency and then age (R05). Staff finish repair work before the original reporter decides the outcome (R10–R12). A follower can track the repair. A return for rework retains the ticket reference. Room access defaults to resident present for each new visit or assignee (R16).

## 6. Other Requirements

Section 4 contains the active requirements and retains deleted statements for comparison with Milestone 1.

## Appendix A — Glossary

| Term | Meaning in FixMyRoom |
| --- | --- |
| Ticket reference | The identifier used to retrieve the same request throughout its life. |
| Shared-area fault | A problem in a common space that other residents may follow. |
| Reporter / follower | The reporter submitted the ticket. A follower subscribes to an existing shared ticket. |
| Room-access preference | The reporting resident’s recorded choice for the current assigned visit to a private room. |
| Visit window | The scheduled start and end of a caretaker or contractor visit. |

## Appendix B — Analysis Models

| Current state | Event and actor | Next state |
| --- | --- | --- |
| New report | Resident submits a valid fault report (R01). | Received |
| Received | Head caretaker assigns a worker and visit window (R06). | Scheduled |
| Scheduled | Responsible staff record No access after the private-room visit window begins (R18). | Received |
| Scheduled | Head caretaker records the start of work (R07). | In progress |
| In progress | Assigned caretaker records completion, or head caretaker records contractor completion (R10). | Awaiting confirmation |
| Awaiting confirmation | Original reporter selects **Still broken** (R12). | In progress |
| Awaiting confirmation | Original reporter selects **Fixed** (R11). | Closed |

## Appendix C — To Be Determined List

| Open question for deployment | Milestone decision |
| --- | --- |
| How will residents and staff authenticate? | The prototype uses a demo identity picker. Production authentication needs a client decision. |
| How will contractors communicate completion? | The head caretaker records contractor completion in F4. Direct contractor access is outside the milestone. |
| What operational response targets and room-entry rules apply? | CampusLiving has yet to specify them. The prototype records a visit-specific preference. CampusLiving must confirm required notice and whether that preference suffices for physical entry. |
