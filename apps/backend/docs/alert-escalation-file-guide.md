# Alert & Escalation Engine: File Guide (Task 3.3)

What each file does, and how a request moves through them. For the rules, thresholds and API contract, see
[`alert-escalation-engine.md`](./alert-escalation-engine.md). The calculations follow GM-AI-001 v2.0.

All paths are under `apps/backend/`.

## How a request flows

```
Request
  -> routes/*.route.js         rate limit, login, permission, CSRF, input validation
  -> schemas/*.schema.js       validates the query or body
  -> controllers/*.controller.js   reads the request, sends the response
  -> services/*.service.js     business logic and database access
  -> utils/alertRules.util.js, utils/projectRisk.util.js   pure rules and calculations (no database)
  -> utils/alertAccess.util.js     who may see what
```

## Escalation files

| File | What it does |
|---|---|
| `routes/escalation.route.js` | Defines `GET /api/escalations` and `POST /api/escalations/create`. Runs, in order: rate limit, login, permission (`VIEW_ESCALATIONS` / `CREATE_ESCALATION`), CSRF check (POST only) and input validation, then calls the controller. |
| `schemas/escalation.schema.js` | Validates input. List: `projectId`, `status`, `targetRole`, `limit`, `cursor`. Create: `alertId` or `projectId` is required; `reason` is required when there is no `alertId`; optional `notes`, `targetRole` (ADMIN or PM) and `assignedToUserId`. |
| `controllers/escalation.controller.js` | Thin layer. Reads the request, calls the service, returns 200 (list) or 201 (create). No business rules. |
| `services/escalation.service.js` | The escalation logic (see below). |
| `constants/alert.constants.js` | Escalation statuses (`PENDING`, `ACKNOWLEDGED`, `RESOLVED`), the routing table (role, guide target, SLA hours) and which alerts escalate automatically. |
| `utils/alertAccess.util.js` | Who sees what. ADMIN sees everything. PM and INTERN see projects they created or belong to. CLIENT sees no escalations. Interns do not receive `notes` or `escalatedByUserId`. |
| `constants/permissions.js` | Permissions `VIEW_ALERTS`, `GENERATE_ALERTS`, `VIEW_ESCALATIONS`, `CREATE_ESCALATION`, given to the right roles. |
| `prisma/schema.prisma` | Defines the `Escalation` and `Alert` tables. |
| `prisma/migrations/20261130120000_add_alerts_escalations/` | Creates those tables. The unique `openKey` on `Escalation` allows only one unresolved escalation per alert, even with concurrent requests. |

### `services/escalation.service.js`

| Function | Purpose |
|---|---|
| `createEscalation` | Manual escalation, from an open alert or directly from a project. Checks the alert is open and the project is in the user's scope, and blocks illegal routing (for example, an alert routed to an ADMIN cannot go to a PM). |
| `autoEscalate` | Called by the alert service for CRITICAL alerts and High risk-score alerts. If the alert already has an escalation aimed at a different role, it moves that escalation to the correct owner instead of creating another. |
| `routeEscalation` | Finds the owner. PM route: project creator, then a PM member of the project, then any PM, then an ADMIN. ADMIN route: an ADMIN. |
| `routeToChosenUser` | Validates an owner picked by the caller (must be an active ADMIN or PM matching the target role). |
| `recordEscalation` | Saves it. A duplicate returns 409. Writes the note "Guide target: X. SLA: Y." |
| `notifyEscalation` | Notifies the assigned owner and all ADMINs through the notification service. |
| `listEscalations` | Returns the escalations the user may see, with cursor paging. |

## Alert files

| File | What it does |
|---|---|
| `routes/alert.route.js` | Defines `GET /api/alerts` (`VIEW_ALERTS`) and `POST /api/alerts/generate` (`GENERATE_ALERTS`, CSRF required). |
| `schemas/alert.schema.js` | Validates list filters (`projectId`, `category`, `severity`, `status`, `limit`, `cursor`) and the optional `projectId` in the generate body. |
| `controllers/alert.controller.js` | Reads the request, calls the service, returns 200 (list) or 201 (generate). |
| `services/alert.service.js` | `evaluateAndGenerateAlerts` loads projects, evaluates their conditions, saves alerts (one open alert per project and condition), updates severity changes, notifies people, resolves alerts whose condition cleared, and triggers `autoEscalate`. `listAlerts` returns what the user may see. |
| `utils/alertRules.util.js` | Pure rules (no database). Evaluates a project and returns alert conditions (health, schedule, risk, resource, milestone). Also the routing helpers: `targetRoleForAlert`, `shouldAutoEscalate`, `routingNote`, `resolveAssignee`. |
| `utils/projectRisk.util.js` | The GM-AI-001 calculations: resource utilisation and constraint risk, Milestone Risk, Dependency Risk, Data Quality Risk, Predicted Delay Risk, Risk Score and the bands. Returns `null` (N/A) when an input is missing. |
| `constants/alert.constants.js` | Categories, severities, statuses, thresholds, band limits, weights and the routing table. |

## Other files

| File | What it does |
|---|---|
| `server.js` | Registers `/api/alerts` and `/api/escalations`. |
| `tests/api/alert-rules.spec.js` | Tests rules, band boundaries, N/A cases and routing. No database needed. |
| `tests/api/alerts-escalations.spec.js` | Tests the real API: permissions, validation, duplicate prevention, routing, notifications, visibility and paging. |
| `docs/alert-escalation-engine.md` | The rules, thresholds, routing table and API contract. |

## Rules to remember
- Missing data means N/A and no alert. It is never turned into 0 and weights are never redistributed.
- Resource, risk-score and delay-risk alerts need capacity and effort data, which the database does not hold yet, so they do not fire yet.
- Escalation SLAs are recorded in the notes only. Nothing tracks or enforces them yet.
- Recommendations (if added) must never create or escalate on their own. A person decides.
