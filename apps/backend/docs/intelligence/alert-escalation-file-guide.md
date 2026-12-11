# Alert & Escalation Engine: File Guide (Task 3.3)

What each file does, and how a request moves through them. For the rules, thresholds and API contract, see
[`alert-escalation-engine.md`](./alert-escalation-engine.md). The calculations follow GM-AI-001 v2.1.

All paths are under `apps/backend/`.

## Where the files live

All alert and escalation code is in the four intelligence folders (`routes/`, `controllers/`, `services/` and
`utils/` under `intelligence`). The constants and the zod schemas are in `utils/intelligence/` because there is no
constants or schemas folder among them. Tests are in `tests/api/intelligence/` and these docs are in `docs/intelligence/`.

## How a request flows

```
Request
  -> routes/intelligence/*.route.js         rate limit, login, permission, CSRF, input validation
  -> utils/intelligence/*.schema.js       validates the query or body
  -> controllers/intelligence/*.controller.js   reads the request, sends the response
  -> services/intelligence/*.service.js     business logic and database access
  -> utils/intelligence/alertRules.util.js      pure rules: compare scores with the bands (no database)
  -> utils/intelligence/alertAccess.util.js     who may see what
```

## Escalation files

| File | What it does |
|---|---|
| `routes/intelligence/escalation.route.js` | Defines `GET /api/escalations` and `POST /api/escalations/create`. Runs, in order: rate limit, login, permission (`VIEW_ESCALATIONS` / `CREATE_ESCALATION`), CSRF check (POST only) and input validation, then calls the controller. |
| `utils/intelligence/escalation.schema.js` | Validates input. List: `projectId`, `status`, `targetRole`, `limit`, `cursor`. Create: `alertId` or `projectId` is required; `reason` is required when there is no `alertId`; optional `notes`, `targetRole` (ADMIN or PM) and `assignedToUserId`. |
| `controllers/intelligence/escalation.controller.js` | Thin layer. Reads the request, calls the service, returns 200 (list) or 201 (create). No business rules. |
| `services/intelligence/escalation.service.js` | The escalation logic (see below). |
| `utils/intelligence/alert.constants.js` | Escalation statuses (`PENDING`, `ACKNOWLEDGED`, `RESOLVED`), the routing table (role, guide target, SLA hours) and which alerts escalate automatically. |
| `utils/intelligence/alertAccess.util.js` | Who sees what. ADMIN sees everything. PM and INTERN see projects they created or belong to. CLIENT sees no escalations. Interns do not receive `notes` or `escalatedByUserId`. |
| `constants/permissions.js` | Permissions `VIEW_ALERTS`, `GENERATE_ALERTS`, `VIEW_ESCALATIONS`, `CREATE_ESCALATION`, given to the right roles. |
| `prisma/schema.prisma` | Defines the `Escalation` and `Alert` tables. |
| `prisma/migrations/20261209120000_add_project_sprint5_fields/` | Adds the Project capacity, effort, risk score and baseline fields the formulas read. |
| `prisma/migrations/20261130120000_add_alerts_escalations/` | Creates those tables. The unique `openKey` on `Escalation` allows only one unresolved escalation per alert, even with concurrent requests. |

### `services/intelligence/escalation.service.js`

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
| `routes/intelligence/alert.route.js` | Defines `GET /api/alerts` (`VIEW_ALERTS`) and `POST /api/alerts/generate` (`GENERATE_ALERTS`, CSRF required). |
| `utils/intelligence/alert.schema.js` | Validates list filters (`projectId`, `category`, `severity`, `status`, `limit`, `cursor`) and the optional `projectId` in the generate body. |
| `controllers/intelligence/alert.controller.js` | Reads the request, calls the service, returns 200 (list) or 201 (generate). |
| `services/intelligence/alert.service.js` | `evaluateAndGenerateAlerts` loads projects, fetches each project's scores (`fetchProjectScores`: health, risk and delay risk from `services/intelligence/*`, confidence from `services/confidence.service.js`; all read only), evaluates their conditions, saves alerts (one open alert per project and condition), updates severity changes and refreshes figures, notifies people, resolves alerts whose condition cleared, and triggers `autoEscalate` when confidence allows it. `listAlerts` returns what the user may see. |
| `utils/intelligence/alertRules.util.js` | Pure rules (no database). Compares the services' scores with the approved bands and returns alert conditions (health, risk, delay risk, resource and milestone factors, confidence). Also the routing helpers (`targetRoleForAlert`, `shouldAutoEscalate`, `routingNote`, `resolveAssignee`) and the confidence gate (`applyConfidenceGate`, `confidenceMetadata`). |
| `utils/intelligence/alert.constants.js` | Categories, severities, statuses, thresholds, band limits, the confidence gate and the routing table. |

## Other files

| File | What it does |
|---|---|
| `server.js` | Registers `/api/alerts` and `/api/escalations`. |
| `tests/api/intelligence/alert-rules.spec.js` | Tests band boundaries, which score raises which alert, N/A cases, confidence alerts and gate, and routing. No database needed. |
| `tests/api/intelligence/alerts-escalations.spec.js` | Tests the real API and the engine with fixed scores: permissions, validation, duplicate prevention, routing, notifications, confidence gating, visibility and paging. |
| `docs/intelligence/alert-escalation-engine.md` | The rules, thresholds, routing table and API contract. |

## Rules to remember
- The alert engine calculates no scores. It compares what Thabo's health, risk and delay-risk services and Mojalefa's confidence service return with the approved bands.
- A score that is null or missing means N/A and no alert. It is never turned into 0 and no substitute is used.
- Confidence gates automation only: below 75% an alert is still created but not escalated automatically. Manual escalation always works.
- Escalation SLAs are recorded in the notes only. Nothing tracks or enforces them yet.
- Recommendations (if added) must never create or escalate on their own. A person decides.
