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

## Where the alerts come from

The engine does not calculate any score. It reads the scores that the team's services already calculate and compares
them with the approved bands (GM-AI-001 v2.1). `evaluateAndGenerateAlerts` calls these once per evaluated project
(`fetchProjectScores` in `services/intelligence/alert.service.js`):

| Score | Service | Owner |
|---|---|---|
| Project Health | `getProjectHealthScore` (`services/intelligence/healthScore.service.js`) | Thabo |
| Risk Score (and its factors) | `getProjectRiskScore` (`services/intelligence/riskScore.service.js`) | Thabo |
| Predicted Delay Risk | `getProjectDelayRisk` (`services/intelligence/delayRisk.service.js`) | Thabo |
| Confidence | `calculateProjectConfidence` (`services/confidence.service.js`) | Mojalefa |

The engine reads no tasks, phases, capacity or effort from the database. It reads the project only for its name,
status, creator and members (to route and notify). If a lookup fails it is logged (`[alerts] ... unavailable`) and
that score is treated as N/A.

## Alert conditions

Only `ACTIVE` projects are evaluated. Values are in `utils/intelligence/alert.constants.js` and the comparisons are in
`utils/intelligence/alertRules.util.js`. Bands are read on the score rounded to two decimals. Every alert's metadata records
`formulaVersion`.

| Category | Condition | Severity |
|---|---|---|
| HEALTH | Health score 0 to 59.99 ("Critical") | CRITICAL |
| HEALTH | Health score 60 to 79.99 ("Needs Attention") | HIGH |
| RISK | Risk Score 30.01 to 70, 70.01 to 89, above 89 | MEDIUM, HIGH, CRITICAL |
| SCHEDULE | Predicted Delay Risk 49.01 to 69, 69.01 to 84, above 84 | MEDIUM, HIGH, CRITICAL |
| RESOURCE | The risk score's `resourceConstraintRisk` factor on the Risk Score bands | MEDIUM, HIGH, CRITICAL |
| MILESTONE | The risk score's `milestoneRisk` factor on the Risk Score bands | MEDIUM, HIGH, CRITICAL |
| RISK | Confidence `MEDIUM_VERIFY`, `MEDIUM_RESTRICTED`, `LOW_HOLD` | MEDIUM, HIGH, CRITICAL |

`HIGH` confidence raises no alert. Confidence alerts are filed under `RISK` (key `confidence:level`) because the
`AlertCategory` database enum has no confidence value and the database is not changed; clients cannot see `RISK`.
`LOW` is a defined severity that no condition uses. Scores in the Low bands raise no alert.

### N/A: missing data raises no alert

A score, or a risk factor, that is `null`, missing or not a number is N/A: no alert, no substitute value. The
intelligence services return `score: null` ("UNAVAILABLE") until their required data is recorded, so no health, risk,
delay, resource or milestone alert is raised until then. They return scores when `USE_PROXY_METRICS=true` (Thabo's
stand-in calculations) or once real data exists; the alert engine follows whichever they return.

### Approved and pending values

Approved in GM-AI-001 v2.1: the health bands, the Risk Score bands (30, 70, 89) and the Delay Risk bands (49, 69, 84).

**Still pending approval**: using the Risk Score bands on the resource-constraint and milestone factors. The guide
does not define separate bands for them.

## Confidence gating (GM-AI-001 section 6)

Confidence gates automation only: alerts are always created and notified.

| Rating | Auto-escalation | Alert metadata and notification |
|---|---|---|
| `HIGH` (80+) | Allowed | None |
| `MEDIUM_VERIFY` (75 to 79.99) | Allowed | `pmVerificationRequired`; notification title gets `[PM VERIFY]` |
| `MEDIUM_RESTRICTED` (60 to 74.99) | Disabled | `missingDataNotice`; notification says it is not escalated automatically |
| `LOW_HOLD` (below 60) | Disabled | Same as above |

The result is stored in `metadata.confidence`. If the confidence lookup fails it is treated as `LOW_HOLD`, so a
failure never enables automation. Manual escalation (`POST /api/escalations/create`) is never blocked. When
confidence recovers, the next evaluation escalates the alert if it qualifies and has no escalation yet.

## Duplicate prevention and lifecycle

- Each condition has one key per project: `health`, `risk:score`, `schedule:delay-risk`, `resource:project`,
  `milestone:risk` and `confidence:level`.
- A unique `openKey` allows one open alert per key, including under concurrent requests.
- Higher severity updates the alert and notifies again. Lower severity updates it silently. Same severity with newer
  figures (score, confidence) refreshes the title, message and metadata silently. No change does nothing.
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
| Risk Score, Resource, Milestone, Confidence or Delay Risk: Medium or Moderate | PM | Project Manager | 12h |
| Risk Score, Resource, Milestone or Confidence: High | ADMIN | Business Owner | 4h |
| Delay Risk: High | PM | Project Manager | 12h |
| Risk Score, Resource, Milestone, Confidence or Delay Risk: Critical | ADMIN | Executive Sponsor | Immediate |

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

No schema or migration change. The engine uses the existing `Alert` and `Escalation` tables (migration
`20261130120000_add_alerts_escalations`) and reads nothing new from the database.

## Tests

```bash
cd apps/backend
npm run test:api -- tests/api/intelligence/alert-rules.spec.js tests/api/intelligence/alerts-escalations.spec.js
```

The run truncates the database in `.env.test`. Make sure it is a separate database from the one in `.env`.

- `alert-rules.spec.js`: bands at two decimals, which score raises which alert, N/A scores, confidence alerts and
  gate, and routing order (no database)
- `alerts-escalations.spec.js`: permissions, validation, generation, duplicate prevention, routing, notifications,
  confidence gating, visibility and pagination. It runs the engine with fixed scores (`scoreProvider`) so each case
  is exact; the HTTP generate case uses the real services

## Not implemented

- Schedule-overdue alerts (they read the project's dates from the database; the delay-risk score now covers lateness)
- SLA timers or reminders (the SLA is recorded only)
- Scheduled evaluation (alerts are generated only when the endpoint is called)
- Endpoints to dismiss alerts, or to acknowledge and resolve escalations. Until then escalations stay unresolved.
  Whatever resolves one must also clear its `openKey`
- Frontend screens
