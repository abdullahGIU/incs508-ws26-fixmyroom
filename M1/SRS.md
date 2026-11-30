# Software Requirements Specification for FixMyRoom

**Course:** Requirements Engineering (INCS508)  
**Semester:** Winter 2026  
**Milestone:** 1  
**Prepared by:** Team AMOSA  
**Version:** 1.0

**Date:** 1 December 2026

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

## 1. Introduction

### 1.1 Purpose

This specification defines the first version of FixMyRoom for CampusLiving Berlin. It covers a maintenance request from a resident’s first report through assignment, repair, resident confirmation and management reporting. The Milestone 1 prototype demonstrates these interactions with fictional records.

### 1.2 Document Conventions

F1–F5 identify features. R01–R15 identify individual requirements. FR denotes observable system behavior, NFR a quality attribute, and C a constraint. Each requirement has one owning feature, a case source and a prototype check. High priority means the feature directly supports a client goal selected for this milestone. A team decision records how AMOSA resolved a detail the case left open.

### 1.3 Intended Audience and Reading Suggestions

Client and housing staff can read Section 2 for the scope and roles, then review the scenarios in Section 4. Developers can use Sections 3–5 to connect each interaction to its rules. The instructor and TA can follow the checks in Section 4 using the [prototype run guide](prototype/README.md).

### 1.4 Product Scope

CampusLiving Berlin operates three student residences. Paper and email reports can be lost or duplicated, residents lack status updates, and management cannot measure repair times. The selected workflow addresses those problems. Rent payments, room allocation, spare-parts purchasing and contractor invoicing are outside this version.

### 1.5 References

- *FixMyRoom — Maintenance Requests for Student Housing*, course case, pp. 1–3 (stakeholders, goals, scope and open decisions).
- *Requirements Engineering Project — Milestone 1* (deliverables, traceability and evaluation).
- *Lecture 7 — SRS*, supplied IEEE SRS template, and *Lecture 8 — Principle-Driven Requirements Engineering* (document structure and requirement formulation).
- [Prototype run guide and feature checks](prototype/README.md).

## 2. Overall Description

### 2.1 Product Perspective

Today residents email the housing office or leave a paper form, and caretakers receive a printed list. FixMyRoom gives residents and staff a shared ticket reference. The prototype is a standalone local application with a single database for all demo users.

### 2.2 Product Functions

A resident reports or follows a fault (F1). The head caretaker prioritizes and schedules it (F2), then records when work starts (F3). After staff finish the repair, the reporter closes the ticket or returns it for further work (F4). Management measures completed work over a selected period (F5).

### 2.3 User Classes and Characteristics

| User | Tasks in this version |
| --- | --- |
| Resident | Report private or shared faults, follow a shared request, track progress and respond to repairs they reported. |
| Head caretaker | Review the queue, prioritize and assign jobs, schedule visits, record work starting and record contractor completion. |
| Assigned caretaker | See their assignments and mark their repairs finished. |
| Management | View aggregate counts and run a date-range report. |

External contractors perform assigned repairs. The head caretaker records completion on their behalf. The housing office and residents’ council are stakeholders in the case.

### 2.4 Operating Environment

The prototype runs locally with Node.js 22.13 or newer and its built-in SQLite module. Users open the loopback address printed by the server in a modern browser. The interface adapts to narrow screens. Each checkout has its own database.

### 2.5 Design and Implementation Constraints

The case identifies a limited budget, resident personal data and work in building service areas (p. 3). The team selected a local server, browser UI and embedded database for the demonstration. Separate demo roles limit access to ticket details and management reports (R09, R15).

### 2.6 User Documentation

The [run guide](prototype/README.md) covers startup, demo identities, selecting a separate demo database and walking through F1–F5. Each feature walkthrough corresponds to the checks in Section 4.

### 2.7 Assumptions and Dependencies

Demo identities stand in for authenticated users. Building names, residents and workers are fictional. The server supplies timestamps and needs writable local storage. The head caretaker records contractor actions. Management measures submission to resident-confirmed closure using UTC reporting dates.

## 3. External Interface Requirements

### 3.1 User Interfaces

Residents use the report form, ticket lists and reference search. The head caretaker uses the work queue and assignment controls. Assigned caretakers see their own repairs. The reporting resident sees confirmation controls once a repair awaits confirmation. Management has a date-range form and summary results.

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

| ID | Type | Requirement statement | Case source | Prototype check |
| --- | --- | --- | --- | --- |
| R01 | FR | When a resident submits a building, a room or shared-area location, and a fault description, FixMyRoom shall create one request linked to the submitting resident, record those details and the submission time, and confirm it with a unique reference and the status **Received**. | FixMyRoom case, p. 1, *Problem*, and p. 2, BG1 and BG4. The reference and initial status are team decisions. | Submit a private-room fault and a separate shared-area fault. Open the submitting resident's request list. Verify that each submission appears once with the entered details, submission time, a distinct reference, and the status **Received**. |
| R02 | NFR | After FixMyRoom confirms a submission, the request shall remain retrievable by its original reference after the application restarts, with its submitted details and submission time preserved. | FixMyRoom case, p. 2, BG1. Surviving an application restart is the team's reliability criterion. | Record a confirmed request's reference, details, and submission time. Restart the application and retrieve the request as the same resident. Compare the saved values with the originals. |
| R03 | FR | When a resident selects an open request for the same shared-area fault and chooses to follow it, FixMyRoom shall link that resident to the selected request without creating a second maintenance request. | FixMyRoom case, p. 1, *Problem*, and p. 3, *First Questions to Think About*, question 4. Following an existing request is the team's chosen response to duplicate reports. | Have one resident report a shared-kitchen fault. As a second resident, verify that the reference is absent from the followed list and note the total request count. Select the fault, choose **Follow**, and reopen the followed list. Verify that it now contains the original reference and the total request count is unchanged. |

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

| ID | Type | Requirement statement | Case source | Prototype check |
| --- | --- | --- | --- | --- |
| R04 | FR | FixMyRoom shall allow the head caretaker to set a request’s priority to Urgent or Standard while its status is Received or Scheduled. | Case, p. 2, BG2, and p. 3, question 1. The team chose the head caretaker as the decision-maker and agreed on two priority levels. | As the head caretaker, change a Received request from Standard to Urgent. Refresh and verify the same ticket shows Urgent. Change it back and verify it shows Standard |
| R05 | FR | The head caretaker’s work queue shall show only open requests without an assignee, ordered by priority (Urgent before Standard) and then by submission time (oldest first within each priority). | Case, p. 1, Problem, and p. 2, BG2. The unassigned-only filter and oldest-first rule are team decisions. | With at least three unassigned requests, mark two Urgent and leave one Standard. Verify the older Urgent request appears first, the newer Urgent request second, and the Standard request third. Schedule one of them and verify its reference disappears from the queue. |
| R06 | FR | When the head caretaker assigns a Received request to a caretaker or external contractor and saves a valid visit window, FixMyRoom shall store the assignee and visit start and end times on the original ticket and change its status to Scheduled. | Case, p. 1, Context, and p. 2, Scope Hints — Assigning and scheduling work. The visit window and Scheduled status are team decisions. | Note a Received ticket’s reference. Select a caretaker and a future visit window, then save. Under Open, find the same reference and verify the assignee, visit times, and Scheduled status. Repeat on a second ticket with an external contractor. |

### 4.3 F3 — Repair Progress Tracking

#### 4.3.1 Description and Priority

Staff record the moment work on a scheduled repair begins.
Residents who reported or follow a request can then see that it is in progress and when work started. The details of a private-room request stay visible only to the resident who reported it and to staff.

**Priority — High.**
The case names this problem directly: residents do not know whether anyone is working on their request (p. 1, Problem).
Business goal BG3 requires that residents always know the status of their request.
The recorded start time also gives F5 a timestamp for measuring how quickly requests are handled (BG4).
The case also says the system stores personal data about residents (p. 3, Known Constraints), so a private-room request must not be visible to other residents.

#### 4.3.2 Stimulus/Response Sequences

| User action or event | Expected system response |
| --- | --- |
| The head caretaker opens a **Scheduled** request and chooses **Start work**. | FixMyRoom changes the status to **In progress**, records the start time and the staff member who recorded it, and confirms the change. |
| The head caretaker views a request that is **Received**, **In progress** or **Closed**. | FixMyRoom does not offer **Start work**. A start request sent for that request is rejected and the status does not change. |
| The reporting resident or a following resident opens the request list after work has started. | FixMyRoom shows the request as **In progress** with the time work started, in the list and in the request details. |
| A resident enters the reference of another resident's private-room request. | FixMyRoom answers **Ticket not found**, the same response given for a reference that does not exist, and shows no details. |

#### 4.3.3 Requirements

| ID | Type | Requirement statement | Case source | Prototype check |
| --- | --- | --- | --- | --- |
| R07 | FR | When a request has the status Scheduled, the head caretaker shall be able to mark it In progress. FixMyRoom shall record the start time and the name of the staff member who recorded it. A request with any other status shall not be moved to In progress. | FixMyRoom case, p. 1, Problem ("Residents do not know whether anyone is working on their request"), and p. 2, BG3 and BG4. Recording the start through the head caretaker is a team decision, because the case leaves open how caretakers and contractors work today and which devices they have. | As Ines Roth, schedule FMR-0101 and choose Start work. Verify that the status becomes In progress with a start time and "recorded by Ines Roth". Verify that Start work is not offered on a Received or In progress request, and that the start API returns 409 for those requests and 403 for a resident. |
| R08 | FR | For every request a resident reported or follows, FixMyRoom shall show the resident its current status and, once work has started, the time it started. | FixMyRoom case, p. 2, BG3 ("Residents always know the status of their request"). | After R07, switch to Leon (reporter) under Reported by me and to Mira (follower) under Following. Verify that both see FMR-0101 as In progress with the same start time. |
| R09 | NFR | The details of a private-room request shall be available only to the resident who reported it and to staff. When any other resident requests it, including by entering its reference, FixMyRoom shall answer Ticket not found, the same response given for a reference that does not exist. | FixMyRoom case, p. 3, Known Constraints ("The system will store personal data about residents"). Hiding whether the reference exists is a team decision. | As Mira, enter FMR-0104 (Leon's private-room request) and press Enter. Verify that Ticket not found appears and no details are shown, exactly as for FMR-9999. As Leon and as Ines, verify that FMR-0104 opens. |

### 4.4 F4 — Repair Confirmation and Closure

#### 4.4.1 Description and Priority

When repair work finishes, the responsible caretaker records that the repair is ready for the resident to check. For a job assigned to an external contractor, the head caretaker records this step. The resident who originally reported the fault decides whether it is fixed. If the fault persists, work continues on the same ticket.

**Priority — High.** Residents need to know whether their fault has been resolved. A resident-confirmed closure also gives management a clear end time for measuring how long requests take. The case identifies closing requests as in scope. The team chose the original reporter as the person who confirms the outcome.

#### 4.4.2 Stimulus/Response Sequences

| User action or event | Expected system response |
| --- | --- |
| The responsible caretaker marks an **In progress** repair as finished, or the head caretaker does so for a contractor. | The same ticket changes to **Awaiting confirmation**. The reporting resident sees **Fixed** and **Still broken**. |
| The reporting resident chooses **Fixed**. | The ticket changes to **Closed**. FixMyRoom records the closure time and displays the final status on the original reference. |
| The reporting resident chooses **Still broken**. | The ticket returns to **In progress** under the original reference. Its closure time remains empty and the caretaker can continue the repair. |
| A second resident follows the shared ticket and opens it while it awaits confirmation. | The follower can see the status. Only the original reporting resident can submit the closure decision. |

#### 4.4.3 Requirements

| ID | Type | Requirement statement | Case source | Prototype check |
| --- | --- | --- | --- | --- |
| R10 | FR | For an **In progress** request, FixMyRoom shall allow the assigned caretaker, or the head caretaker acting for an assigned external contractor, to mark the repair finished and change the same request to **Awaiting confirmation**. | FixMyRoom case, p. 2, Scope Hints (closing requests) and BG3. The team chose who records completion for each assignment type. | Start a caretaker-assigned repair and mark it finished as its assigned caretaker. Verify the reporting resident sees **Awaiting confirmation** on the same reference. Repeat for a contractor-assigned repair as the head caretaker. |
| R11 | FR | When the original reporting resident chooses **Fixed** on a request that is **Awaiting confirmation**, FixMyRoom shall close that request and record its closure time. | FixMyRoom case, p. 2, Scope Hints (closing requests), BG3 and BG4. Resident confirmation defines the end of handling time for this project. | As the reporter, choose **Fixed**. Reload the ticket and verify the same reference shows **Closed** with a saved closure time. Verify a resident following a shared ticket cannot make this decision. |
| R12 | FR | When the original reporting resident chooses **Still broken** on a request that is **Awaiting confirmation**, FixMyRoom shall return that request to **In progress** under its existing reference, without creating another request or recording a closure time. | FixMyRoom case, p. 1, Problem (duplicate requests), and p. 2, BG1 and BG3. Continuing work on the same request is a team decision. | Note the ticket reference and request count. Choose **Still broken** as its reporter. Verify **In progress**, the same reference and count, and an empty closure time. Mark it finished again and verify the reporter can confirm the later repair. |

### 4.5 F5 — Maintenance Performance Reporting

#### 4.5.1 Description and Priority

CampusLiving management uses this report to answer two questions for a selected period. How many maintenance requests were closed, and how long did those requests take from submission to resident-confirmed closure? The report uses the submission time recorded by F1 and the closure time recorded by F4.

**Priority — High.** Management currently cannot measure how quickly repairs are handled. This feature provides the measure requested in business goal BG4.

For this milestone, the team uses UTC calendar dates for reporting. Both selected dates are included. A ticket belongs to the period in which it was closed, even if it was submitted before that period.

#### 4.5.2 Stimulus/Response Sequences

| User action or event | Expected system response |
| --- | --- |
| A management user selects a start date and an end date and chooses **Generate report**. | FixMyRoom shows the selected period, the number of closed requests in it, and their average handling time in hours. |
| The user selects a period in which no requests were closed. | FixMyRoom shows the selected period, a count of **0**, and **No closed requests** in place of an average. |
| The user enters an end date earlier than the start date. | FixMyRoom asks the user to correct the dates before generating a report. |

#### 4.5.3 Requirements

| ID | Type | Requirement statement | Case source | Prototype check |
| --- | --- | --- | --- | --- |
| R13 | FR | For a date range selected by management, FixMyRoom shall display the number of distinct closed maintenance requests whose closure date falls within the range, including both boundary dates. | FixMyRoom case, p. 2, BG4 and Scope Hints (reports for management). Counting requests by closure date is a team decision. | Prepare one ticket closed on the first selected date, one on the last, one just outside the range, and one still open. Generate the report and verify the count is **2**. |
| R14 | FR | For the requests counted in R13, FixMyRoom shall display the arithmetic mean of the elapsed time from submission to resident-confirmed closure, in hours. When the count is zero, it shall display **No closed requests** in place of an average. | FixMyRoom case, p. 1, Problem, and p. 2, BG4. The start and end of the measurement are team decisions. | Use two qualifying tickets that took **2 hours** and **4 hours**. Verify the average is **3 hours**. Select an empty period and verify the count is **0** and the message is **No closed requests**. |
| R15 | C | The management report shall contain only the selected date range, the aggregate closed-request count, and the aggregate average handling time or its empty-period message. | FixMyRoom case, p. 2, management board stakeholder and BG4, and p. 3, Known Constraints (resident personal data). Limiting the report to summary data is a team decision. | Generate the report from tickets containing resident names, room numbers, descriptions, and ticket references. Inspect both the report and its API response. Verify that only the permitted summary data appears. |

## 5. Other Nonfunctional Requirements

### 5.1 Performance Requirements

BG2 concerns how quickly urgent repairs receive attention. R04–R05 address this through scheduling priority. BG4 is evaluated through the measured handling time in R14. The case supplies no numerical response-time or throughput target.

### 5.2 Safety Requirements

The system records maintenance work and its status. It does not operate building equipment or authorize physical entry. Urgent work can be flagged under R04 and appears first under R05. Room-entry permissions and emergency procedures remain operational matters for CampusLiving.

### 5.3 Security Requirements

R09 governs private-ticket visibility. Only the reporting resident can confirm or return a repair (R11–R12). R15 restricts management reports to summary data. Server-side checks enforce the selected demo role. The identity picker simulates sign-in for the classroom demonstration.

### 5.4 Software Quality Attributes

R02 verifies durability by retrieving a ticket after restarting the server with the same database. R03 preserves one ticket reference for a shared fault. R09 and R15 cover privacy. The Section 4 checks give observable results for each quality decision.

### 5.5 Business Rules

An unassigned open request is queued by urgency and then age (R05). Staff finish repair work before the original reporter decides the outcome (R10–R12). A follower can track the repair. A return for rework retains the ticket reference. Only currently closed tickets with a closure date inside the reporting range contribute to R13–R14.

## 6. Other Requirements

The 15 milestone requirements are defined in Section 4. No additional system requirements have been selected for this version.

## Appendix A — Glossary

| Term | Meaning in FixMyRoom |
| --- | --- |
| Ticket reference | The identifier used to retrieve the same request throughout its life. |
| Shared-area fault | A problem in a common space that other residents may follow. |
| Reporter / follower | The reporter submitted the ticket. A follower subscribes to an existing shared ticket. |
| Handling time | Elapsed hours between submission and resident-confirmed closure. |
| Visit window | The scheduled start and end of a caretaker or contractor visit. |

## Appendix B — Analysis Models

| Current state | Event and actor | Next state |
| --- | --- | --- |
| New report | Resident submits a valid fault report (R01). | Received |
| Received | Head caretaker assigns a worker and visit window (R06). | Scheduled |
| Scheduled | Head caretaker records the start of work (R07). | In progress |
| In progress | Assigned caretaker records completion, or head caretaker records contractor completion (R10). | Awaiting confirmation |
| Awaiting confirmation | Original reporter selects **Still broken** (R12). | In progress |
| Awaiting confirmation | Original reporter selects **Fixed** (R11). | Closed |

## Appendix C — To Be Determined List

| Open question for deployment | Milestone decision |
| --- | --- |
| How will residents and staff authenticate? | The prototype uses a demo identity picker. Production authentication needs a client decision. |
| How will contractors communicate completion? | The head caretaker records contractor completion in F4. Direct contractor access is outside the milestone. |
| What operational response targets and room-entry rules apply? | CampusLiving has yet to specify them. The prototype schedules visits and measures elapsed time without enforcing a response target or granting entry. |
