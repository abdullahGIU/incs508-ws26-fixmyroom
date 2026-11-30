# Software Requirements Specification for FixMyRoom

**Course:** Requirements Engineering (INCS508)  
**Semester:** Winter 2026  
**Milestone:** 1  
**Prepared by:** Team AMOSA  
**Version:** 0.1 — Draft  
**Date:** [Enter date]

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
| [Author] | [Date] | Created the shared SRS outline | 0.1 |

## 1. Introduction

### 1.1 Purpose

[Identify the product and explain what this SRS specifies for Milestone 1.]

### 1.2 Document Conventions

[Explain the feature IDs F1–F5, requirement IDs R01–R15, and classifications FR, NFR, and C. Define the priority scale used in Section 4.]

### 1.3 Intended Audience and Reading Suggestions

[Identify who will read the SRS and which sections are most relevant to each audience.]

### 1.4 Product Scope

[Summarize the client’s problem, the goals of FixMyRoom, and the boundaries of this version.]

### 1.5 References

[List the FixMyRoom case description, Milestone 1 brief, and other sources the team actually uses.]

## 2. Overall Description

### 2.1 Product Perspective

[Explain how maintenance requests are handled today and where FixMyRoom fits into that process.]

### 2.2 Product Functions

[Give a short overview of F1–F5 and how they work together. Refer to Section 4 for the details.]

### 2.3 User Classes and Characteristics

[Identify the people who will directly use this version and what each needs to do. Distinguish users from other interested stakeholders.]

### 2.4 Operating Environment

[Describe where and on what devices or software the system is expected to run.]

### 2.5 Design and Implementation Constraints

[Record relevant limits from the case or agreed project decisions. Identify the source of each.]

### 2.6 User Documentation

[Identify the instructions that will accompany the prototype and where the reader can find them.]

### 2.7 Assumptions and Dependencies

[Record assumptions the team made about details left open in the case. Identify anything the system depends on.]

## 3. External Interface Requirements

### 3.1 User Interfaces

[Describe the main user-facing screens and which user classes interact with each.]

### 3.2 Hardware Interfaces

[Describe any direct hardware interfaces that apply to this version.]

### 3.3 Software Interfaces

[Identify any software systems or services that FixMyRoom exchanges information with.]

### 3.4 Communications Interfaces

[Describe the communication mechanisms the agreed system depends on, where applicable.]

## 4. System Features

<!-- Editing guide for the five feature owners:
Type = FR (functional), NFR (non-functional), or C (constraint).
Case source = a specific case section, business goal, or stakeholder need.
If a detail is a team decision, identify it as an assumption or decision.
Prototype check = the action a reviewer takes and the result they should observe.
Define each requirement once. Refer to its ID elsewhere in the SRS.
Remove this editing guide before submission. -->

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

**Description:** [The head caretaker uses this feature to decide which repair needs attention next, who will carry it out, and when the visit will take place.]  
**Priority and rationale:** [High, The case identifies a problem with the current printed list. Caretakers can see the jobs but cannot tell which ones are urgent. A prioritized queue supports business goal BG2 by helping the head caretaker schedule urgent repairs first.]

#### 4.2.2 Stimulus/Response Sequences

| User action or event | Expected system response |
| --- | --- |
| The head caretaker opens *Work queue*.| FixMyRoom lists open requests that have no assignee. Urgent requests appear first. Within each priority, the oldest request appears first |
|The head caretaker changes a leaking-pipe request from *Standard* to *Urgent*.| FixMyRoom saves the new priority and moves the request into the Urgent group according to its original submission time. |
| The head caretaker selects a contractor, enters a visit date and time window, and chooses *Schedule repair. | FixMyRoom records the assignment on the same ticket, changes its status to **Scheduled, and removes it from **Work queue. The ticket remains visible under **Open*. |
| The head caretaker tries to book the same contractor for an overlapping visit. | FixMyRoom explains the conflict and leaves the second ticket unchanged. |


#### 4.2.3 Requirements

| ID | Type | Requirement statement | Case source | Prototype check |
| --- | --- | --- | --- | --- |
| R04 | FR |FixMyRoom shall allow the head caretaker to set a request’s priority to *Urgent* or *Standard* while its status is *Received* or *Scheduled.| Case, p. 2, BG2, and p. 3, question 1. The team chose the head caretaker as the decision-maker and agreed on two priority levels. | As the head caretaker, change a **Received* request from *Standard* to *Urgent. Refresh and verify the same ticket shows **Urgent. Change it back and verify it shows **Standard*|
| R05 | FR |The head caretaker’s work queue shall show only open requests without an assignee, ordered by priority (*Urgent* before *Standard) and then by submission time (oldest first within each priority). |  Case, p. 1, *Problem, and p. 2, BG2. The unassigned-only filter and oldest-first rule are team decisions.| With at least three unassigned requests, mark two *Urgent* and leave one *Standard*. Verify the older Urgent request appears first, the newer Urgent request second, and the Standard request third. Schedule one of them and verify its reference disappears from the queue.|
| R06 | FR | When the head caretaker assigns a *Received* request to a caretaker or external contractor and saves a valid visit window, FixMyRoom shall store the assignee and visit start and end times on the original ticket and change its status to *Scheduled. |Case, p. 1, *Context, and p. 2, Scope Hints — Assigning and scheduling work. The visit window and *Scheduled* status are team decisions.| Note a Received ticket’s reference. Select a caretaker and a future visit window, then save. Under *Open, find the same reference and verify the assignee, visit times, and **Scheduled* status. Repeat on a second ticket with an external contractor.|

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

**Description:** [Describe F5 and the need it addresses.]  
**Priority and rationale:** [State the priority and explain why.]

#### 4.5.2 Stimulus/Response Sequences

| User action or event | Expected system response |
| --- | --- |
| [Action or event] | [Observable response] |

#### 4.5.3 Requirements

| ID | Type | Requirement statement | Case source | Prototype check |
| --- | --- | --- | --- | --- |
| R13 | | | | |
| R14 | | | | |
| R15 | | | | |

## 5. Other Nonfunctional Requirements

### 5.1 Performance Requirements

[Reference any applicable requirement IDs and explain how performance will be assessed.]

### 5.2 Safety Requirements

[Document applicable safety considerations and reference the requirements they affect.]

### 5.3 Security Requirements

[Reference requirements that address access to information, privacy, or permissions.]

### 5.4 Software Quality Attributes

[Reference relevant quality requirements, such as reliability or usability, and their verification methods.]

### 5.5 Business Rules

[Record the agreed business rules that apply across features. Refer to existing requirement IDs where appropriate.]

## 6. Other Requirements

[Document any remaining applicable considerations. Keep the milestone total at 15 uniquely identified requirements.]

## Appendix A — Glossary

| Term | Meaning in FixMyRoom |
| --- | --- |
| [Term] | [Agreed definition] |

## Appendix B — Analysis Models

[Include or link any models the team uses to explain the system, such as an agreed request-status diagram.]

## Appendix C — To Be Determined List

| Open question | Affected feature or section | Owner | Status or decision |
| --- | --- | --- | --- |
| [Question] | [Feature ID or section] | [Team member] | [Open or resolved] |