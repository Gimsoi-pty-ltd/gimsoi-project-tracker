# Alert & Escalation Engine (Task 3.3)

Evaluates project conditions, raises alerts, escalates them to an owner and sends in-app notifications
through the existing notification service (`createNotification`).

## API

| Method | Endpoint | Roles | Notes |
|---|---|---|---|
| `GET` | `/api/alerts` | ADMIN, PM, INTERN, CLIENT | Filters: `projectId`, `category`, `severity`, `status`. Paging: `limit` (default 50, max 100), `cursor` |
| `POST` | `/api/alerts/generate` | ADMIN, PM | Optional body `{ "projectId" }`. Without it, every project in the caller's scope is evaluated |
| `GET` | `/api/escalations` | ADMIN, PM, INTERN | Filters: `projectId`, `status`, `targetRole`. Paging as above |
| `POST` | `/api/escalations/create` | ADMIN, PM | `alertId` or `projectId`; `reason` is required without `alertId`. Optional `notes`, `targetRole`, `assignedToUserId` |

Both `POST` routes require the `x-csrf-token` header.

Responses:

- List: `{ success, count, data, nextCursor }`
- Generate (201): `{ success, message, count, data, updated, resolvedCount }`, where `data` holds new alerts and
  `updated` holds alerts whose severity changed
- Create escalation (201): `{ success, message, data }`
- Errors: 400 invalid input or routing, 401 not signed in, 403 role or CSRF, 404 not found or outside scope,
  409 alert not open or already escalated

## Visibility

| Role | Projects | Alerts | Escalations |
|---|---|---|---|
| ADMIN | All | All | All |
| PM | Created or member of | All in scope | In scope, plus any assigned to them |
| INTERN | Created or member of | All except other people's resource alerts | Same limit; no notes, escalator or assignee email |
| CLIENT | Created or member of | Health, schedule and milestone only | None |

## Alert conditions

Only `ACTIVE` projects are evaluated. Cancelled and deleted tasks are ignored. "Overdue" starts after the due
day ends (UTC). Values are in `constants/alert.constants.js`; the calculations are in
`utils/projectRisk.util.js`. They follow GM-AI-001 v2.0.

| Category | Condition | Severity |
|---|---|---|
| HEALTH | Score 0 to 59, "Critical" (projects with tasks) | CRITICAL |
| HEALTH | Score 60 to 79, "Needs Attention" | HIGH |
| SCHEDULE | Incomplete project 1 to 6 days past its end date | HIGH |
| SCHEDULE | Incomplete project 7 or more days past its end date | CRITICAL |
| SCHEDULE | Predicted Delay Risk 49.01 to 84 (Moderate, High) | MEDIUM, HIGH |
| SCHEDULE | Predicted Delay Risk above 84 (Critical) | CRITICAL |
| RISK | Risk Score 30.01 to 70 (Medium) | MEDIUM |
| RISK | Risk Score 70.01 to 89 (High) | HIGH |
| RISK | Risk Score above 89 (Critical) | CRITICAL |
| RESOURCE | One person's Resource Constraint Risk 30.01 to 70, 70.01 to 89, above 89 | MEDIUM, HIGH, CRITICAL |
| MILESTONE | Phase due within 3 days with less than 50% done | MEDIUM |
| MILESTONE | Incomplete phase past its end date | HIGH |

`LOW` is a defined severity that no current condition uses. Risk Score, Delay Risk and Resource bands that are
Low (30 or below, 49 or below) raise no alert.

### N/A: no capacity data, no alert

The database holds no available capacity or assigned effort (only story points). GM-AI-001 sections 6 and 7
say what follows, and the engine does it:

- **Resource**: utilisation is U = effort / capacity x 100. If either value is missing, or capacity is 0 or
  less, the result is N/A and no alert is raised. Task count is never used as a proxy (QA-14).
- **Predicted Delay Risk** needs Resource Constraint Risk, so it is N/A without capacity. It is also N/A without
  project start and end dates (QA-08), without active tasks, or when Milestone Risk is N/A.
- **Risk Score** needs every one of its five components. If one is N/A the score is N/A. The other weights are
  never redistributed.
- **Milestone Risk** is N/A when a phase is COMPLETED: the schema has no verified actual completion date, and
  the phase end date must not stand in for one (QA-06).

Until a capacity source exists, `evaluateAndGenerateAlerts` passes no capacity data, so resource, risk-score and
delay-risk alerts do not appear. They fire as soon as `capacityByUser` (`{ [userId]: { capacity, effort } }`,
same units) is passed to `evaluateProjectConditions`; `tests/api/alert-rules.spec.js` covers the boundaries.

Assumptions where the guide is silent:

- Project Resource Constraint Risk is the highest risk of any person with open tasks. If any of them lacks
  capacity or effort, it is N/A.
- A phase is treated as a milestone (there is no Milestone model). Past due and unfinished scores 0; otherwise
  100, as no forecast dates exist.
- An open blocker is a task with `isBlocked` or status `BLOCKED`. Blockers have no severity field, so each
  takes the default Medium penalty of 8 (QA-17); the count is in the Risk alert's metadata.
- Data Quality Risk counts the mandatory fields the schema holds: project name, owner, status, start date, end
  date and milestone information, plus the status of each active task. Project priority is not stored, so it is
  not counted.
- Resource alerts reuse the Risk Score bands (30, 70, 89) on Resource Constraint Risk.

### Health classifications (approved)

| Score | Classification | Alert |
|---|---|---|
| 80 to 100 | Healthy | None |
| 60 to 79 | Needs Attention | HIGH |
| 0 to 59 | Critical | CRITICAL, escalated automatically |

The alert's `metadata.classification` holds the classification. The shared
`constants/projectHealth.constants.js`, used by the Zoho transformation, still has bands of 75 and 50, so the
alert engine does not read them.

The score comes from `calculateProjectHealth`. It is close to the percentage of completed tasks (minus 25 once
overdue), so an active project below 80% complete raises a health alert even if it is on schedule, and one below
60% complete is escalated. Changing that means changing the shared formula. The task and phase summaries
calculate their own health score differently, so their numbers can differ from the alert's.

### Approved and pending values

Approved in GM-AI-001 v2.0: the health bands, the Risk Score bands (30, 70, 89), the Delay Risk bands (49, 69,
84) and the resource utilisation bands (85, 100, 120).

**Still pending approval**: the 7-day limit that makes an overdue project CRITICAL, and the milestone values
(3 days, 50% progress). The guide does not define them.

## Duplicate prevention and lifecycle

- Each condition has a key: one per project for health and each schedule and risk check, one per person for
  resource, one per phase for milestones.
- A unique `openKey` allows one open alert per key, including under concurrent requests.
- Higher severity updates the alert and notifies again. Lower severity updates it silently. No change does nothing.
- When a condition clears (or the project is no longer `ACTIVE`), the next evaluation marks the alert `RESOLVED`.
  If it returns, a new alert is created.

## Escalation routing

The guide's targets are mapped onto the roles the app has (no Team Lead, Business Owner or Sponsor role exists).
The target and SLA are stored in the alert's `metadata.routing` and written into the escalation's `notes`.
The SLA is recorded only; nothing tracks or enforces it yet.

| Alert | Role | Guide target | SLA |
|---|---|---|---|
| Health, Needs Attention | PM | Project Manager | 12h |
| Health, Critical | ADMIN | Business Owner and Sponsor | Immediate |
| Risk Score, Resource or Delay Risk: Medium or Moderate | PM | Project Manager | 12h |
| Risk Score or Resource: High | ADMIN | Business Owner | 4h |
| Delay Risk: High | PM | Project Manager | 12h |
| Risk Score, Resource or Delay Risk: Critical | ADMIN | Executive Sponsor | Immediate |
| Schedule overdue, milestone | CRITICAL to ADMIN, otherwise PM | none | none |

- Alerts routed to an ADMIN cannot be sent elsewhere by a manual request.
- Automatic escalation happens for `CRITICAL` alerts and for High Risk Score alerts.
- Everything else goes to a PM by default; `targetRole: "ADMIN"` is allowed.
- PM owner order: project creator, PM project member, longest-standing PM, then an ADMIN (the target role changes
  to match). ADMIN owner: the longest-standing ADMIN. With nobody eligible the escalation is recorded unassigned.
- A chosen assignee must be an active ADMIN or PM whose role matches the target.
- One unresolved escalation per alert. If an alert becomes critical after being escalated to a PM, that
  escalation moves to an ADMIN.
- Manual escalations without an alert are not de-duplicated.

## Notifications

| Event | Recipients |
|---|---|
| New or worse alert | Project creator, managing members, the affected person (resource), all ADMINs for HIGH and CRITICAL. Never CLIENT users |
| Escalation created or moved | Assigned owner and all ADMINs |

## Database

Adds the `Alert` and `Escalation` tables (migration `20261130120000_add_alerts_escalations`). For local and test
databases use `npx prisma db push`: the older migration history cannot build a fresh database
(see `tests/README.md`).

## Tests

```bash
cd apps/backend
npm run test:api -- tests/api/alert-rules.spec.js tests/api/alerts-escalations.spec.js
```

The run truncates the database in `.env.test`.

- `alert-rules.spec.js`: threshold boundaries and routing order
- `alerts-escalations.spec.js`: permissions, validation, generation, duplicate prevention, routing,
  notifications, visibility and pagination

## Not implemented

- A source of available capacity and assigned effort. Without it, resource, risk-score and delay-risk alerts
  stay N/A
- A Milestone model with verified actual completion dates (phases stand in for milestones)
- Confidence gating (GM-AI-001 section 9) and SLA timers or reminders
- Scheduled evaluation (alerts are generated only when the endpoint is called)
- Endpoints to dismiss alerts, or to acknowledge and resolve escalations. Until then escalations stay unresolved.
  Whatever resolves one must also clear its `openKey`
- Frontend screens
