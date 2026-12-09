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
| INTERN | Created or member of | All except resource alerts not about them (project-level resource alerts are hidden) | Same limit; no notes, escalator or assignee email |
| CLIENT | Created or member of | Health, schedule and milestone only | None |

## Alert conditions (GM-AI-001 v2.1)

Only `ACTIVE` projects are evaluated. Cancelled and deleted tasks are ignored. "Overdue" starts after the due
day ends (UTC). Values are in `constants/alert.constants.js`; the calculations are in
`utils/projectRisk.util.js`. They follow **GM-AI-001 v2.1**; every alert's metadata records `formulaVersion`.

| Category | Condition | Severity | Fires today? |
|---|---|---|---|
| HEALTH | Project Health (Formula A) 0 to 59.99, "Critical" | CRITICAL | No: N/A until all four components exist |
| HEALTH | Project Health 60 to 79.99, "Needs Attention" | HIGH | No: same |
| SCHEDULE | Incomplete project 1 to 6 days past its end date | HIGH | Yes |
| SCHEDULE | Incomplete project 7 or more days past its end date | CRITICAL | Yes |
| SCHEDULE | Predicted Delay Risk 49.01 to 84 (Moderate, High) | MEDIUM, HIGH | No: needs Milestone Risk |
| SCHEDULE | Predicted Delay Risk above 84 (Critical) | CRITICAL | No: same |
| RISK | Risk Score 30.01 to 70 (Medium) | MEDIUM | No: needs all five components |
| RISK | Risk Score 70.01 to 89 (High) | HIGH | No: same |
| RISK | Risk Score above 89 (Critical) | CRITICAL | No: same |
| RESOURCE | Project Resource Constraint Risk 30.01 to 70, 70.01 to 89, above 89 | MEDIUM, HIGH, CRITICAL | Yes, once `availableCapacity` and `assignedEffort` are set on the project |
| MILESTONE | Milestone Risk 30.01 to 70, 70.01 to 89, above 89 | MEDIUM, HIGH, CRITICAL | No: there are no milestone records |

`LOW` is a defined severity that no current condition uses. Risk Score, Delay Risk, Resource and Milestone
bands that are Low (30 or below, 49 or below) raise no alert. Bands are read on the score rounded to two decimals.

### The formulas

- **Project Health** = 0.35 Schedule + 0.30 Milestone + 0.20 Dependency + 0.15 Resource (Formula A, the only
  production formula). Any component N/A makes it N/A: no alert, never defaulted to 0 or 100.
- **Schedule Health** uses OTCR, SAS and SVS with the composite for the sprint state (both: 0.50/0.35/0.15,
  active only: 0.70/0.30, done only: 0.75/0.25). It needs task start dates and actual or forecast completion dates.
- **Milestone Health** scores milestone records (late = 5 points a day, missed = 0). Weights are 1/N unless every
  milestone has a criticality weight.
- **Dependency Risk** = min(100, 0.60 BTR + 0.40 BSP), from unresolved blockers (severity points 25/15/8/3, a
  missing severity takes 8).
- **Resource Constraint Risk** is piecewise on U = effort / capacity x 100: 0 up to 85, then x2, then 30 + 2.5 per
  point over 100, then 80 + 1 per point over 120, capped at 100.
- **Predicted Delay Risk** = 0.40 Timeline + 0.30 Open Critical (URGENT tasks / active tasks x 200) + 0.20 Milestone
  Risk + 0.10 Resource Constraint Risk. Timeline uses `Project.baselineDurationDays` (the confirmed baseline).
- **Risk Score** = 0.30 Delay + 0.25 Milestone + 0.20 Resource + 0.15 Dependency + 0.10 Data Quality.
- Every weight set is asserted to sum to 1 (within 1e-9) before it is used. No component is ever re-weighted.

### N/A: missing data raises no alert

Missing data is never turned into 0, and a zero denominator returns N/A (GM-AI-001 section 2).

- **Milestone**: the database has no milestone table. Phases are not milestones, so phase end dates are not used.
  Milestone Health, Milestone Risk and the milestone alert are N/A.
- **Dependency**: the database has no blocker table. The `isBlocked` flag and the `BLOCKED` status are not blocker
  records and are not used. Dependency Risk is N/A.
- **Schedule Health**: tasks have no start date or forecast date, so SVS is N/A and so is Schedule Health.
- **Health, Delay Risk and Risk Score** each need components that are N/A today, so they are N/A.
- **Resource**: needs `Project.availableCapacity` (net of approved leave) and `Project.assignedEffort` in matching
  units. If either is missing, or capacity is 0 or less, it is N/A. Task counts are never a proxy.
- **Delay Risk** is also N/A without `Project.baselineDurationDays`, a start date or active tasks.

The engine passes no milestone or blocker records to `evaluateProjectConditions`. When those tables exist, pass
`{ milestones, blockers }` (see `evaluateAndGenerateAlerts`); the rules and `tests/api/alert-rules.spec.js`
already cover them.

Assumptions where the guide is silent:

- Resource and Milestone alerts reuse the Risk Score bands (30, 70, 89).
- Resource capacity and effort are read at project level, so a resource alert is about the project and has no
  `subjectUserId`.
- Data Quality Risk counts the mandatory fields the schema holds: project name, owner, status, start date, end
  date and milestone information, plus the status of each active task. Project priority is not stored, so it is
  not counted. It is calculated locally, and may differ from `dataQuality.service.js`.

### Health classifications (approved)

| Score | Classification | Alert |
|---|---|---|
| 80 to 100 | Healthy | None |
| 60 to 79.99 | Needs Attention | HIGH |
| 0 to 59.99 | Critical | CRITICAL, escalated automatically |

The alert's `metadata.classification` holds the classification. The shared
`constants/projectHealth.constants.js`, used by the Zoho transformation, still has bands of 75 and 50, so the
alert engine does not read them.

### Approved and pending values

Approved in GM-AI-001 v2.1: the health bands, the Risk Score bands (30, 70, 89), the Delay Risk bands (49, 69,
84) and the resource utilisation bands (85, 100, 120).

**Still pending approval**: the 7-day limit that makes an overdue project CRITICAL, and using the Risk Score bands
on Milestone Risk. The guide does not define them.

## Confidence gating (GM-AI-001 section 6)

The engine calls `calculateProjectConfidence` (Confidence Framework service) once per evaluated project that has
conditions. Confidence gates automation only: alerts are always created and notified.

| Rating | Auto-escalation | Alert metadata and notification |
|---|---|---|
| `HIGH` (80+) | Allowed | None |
| `MEDIUM_VERIFY` (75 to 79.99) | Allowed | `pmVerificationRequired`; notification title gets `[PM VERIFY]` |
| `MEDIUM_RESTRICTED` (60 to 74.99) | Disabled | `missingDataNotice`; notification says it is not escalated automatically |
| `LOW_HOLD` (below 60) | Disabled | Same as above |

The result is stored in `metadata.confidence`. If the lookup fails it is logged and treated as `LOW_HOLD`, so a
failure never enables automation. Manual escalation (`POST /api/escalations/create`) is never blocked. When
confidence recovers, the next evaluation escalates the alert if it qualifies and has no escalation yet.

## Duplicate prevention and lifecycle

- Each condition has a key: one per project for health and each schedule and risk check, one per project for
  resource (`resource:project`) and milestone risk (`milestone:risk`).
- A unique `openKey` allows one open alert per key, including under concurrent requests.
- Higher severity updates the alert and notifies again. Lower severity updates it silently. Same severity with newer
  figures (score, days overdue, confidence) refreshes the title, message and metadata silently. No change does nothing.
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
| Schedule overdue, milestone risk | CRITICAL to ADMIN, otherwise PM | none | none |

- Alerts routed to an ADMIN cannot be sent elsewhere by a manual request.
- Automatic escalation happens for `CRITICAL` alerts and for High Risk Score alerts, when confidence allows it.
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
| New or worse alert | Project creator, managing members, all ADMINs for HIGH and CRITICAL. Never CLIENT users |
| Escalation created or moved | Assigned owner and all ADMINs |

## Database

Adds the `Alert` and `Escalation` tables (migration `20261130120000_add_alerts_escalations`). The Project fields
`availableCapacity`, `assignedEffort`, `riskScore` and `baselineDurationDays` are added by migration
`20261209120000_add_project_sprint5_fields`. For local and test
databases use `npx prisma db push`: the older migration history cannot build a fresh database
(see `tests/README.md`).

## Tests

```bash
cd apps/backend
npm run test:api -- tests/api/alert-rules.spec.js tests/api/alerts-escalations.spec.js
```

The run truncates the database in `.env.test`. Make sure it is a separate database from the one in `.env`.

- `alert-formulas-v21.spec.js`: the QA cases VAL-01 to VAL-04, every v2.1 formula, N/A handling and band boundaries (no database)
- `alert-rules.spec.js`: which alerts fire, N/A inputs, confidence gate and routing order (no database)
- `alerts-escalations.spec.js`: permissions, validation, generation, duplicate prevention, routing,
  notifications, confidence gating, visibility and pagination

## Not implemented

- Milestone and blocker tables (`milestones`, `blockers`). Until they exist, Health, Milestone, Dependency, Delay Risk
  and Risk Score alerts stay N/A
- Per-person capacity (`resource_allocations`). Resource alerts use the project's `availableCapacity` and `assignedEffort`
- Task `startDate` and `forecastCompletionDate`, needed for Schedule Health (SVS)
- SLA timers or reminders (the SLA is recorded only)
- Scheduled evaluation (alerts are generated only when the endpoint is called)
- Endpoints to dismiss alerts, or to acknowledge and resolve escalations. Until then escalations stay unresolved.
  Whatever resolves one must also clear its `openKey`
- Frontend screens
