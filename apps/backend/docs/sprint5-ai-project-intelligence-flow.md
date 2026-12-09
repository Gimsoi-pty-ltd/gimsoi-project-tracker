# Sprint 5: AI Project Intelligence, Flow and Test Results

**Test date:** 2026-12-04
**Branch:** `feat/backend/sprint-5/api-enhancement-integration`
**Team Lead:** Thabang
**Result:** 81 checks passed, 18 failed (99 total)

---

## 1. What Sprint 5 is supposed to do

Sprint 5 delivers the backend foundation of the **AI Project Intelligence layer**.
The layer looks at a project's data and answers four questions:

1. Is the project data good enough to trust? (data quality, confidence)
2. How is the project doing? (health, risk, predicted delay risk)
3. Does anyone need to be told? (alerts, escalations)
4. What should be done about it? (recommendations, history)

Work is split into six workstreams, one per developer. The Team Lead coordinates
integration, reviews deliverables and signs off the sprint.

| Owner | Workstream | Responsible for |
|---|---|---|
| Thabo | AI Intelligence Engine APIs | Health, risk, predicted delay risk, intelligence summary |
| Muhmood | Recommendations & AI Insights | Evidence-based recommendations, priority, confidence, history |
| Sello | Alert & Escalation Engine | Threshold alerts, categorisation, escalation routing and triggers |
| Mojalefa | Confidence Framework | Completeness, freshness, consistency, traceability scoring |
| Tebogo | Governance & Audit | Audit records, decision logs, recommendation logs, history |
| Minenhle | Data Quality & Validation | Mandatory field validation, quality score, validation API |
| Thabang | Coordination & Integration | Planning, reviews, integration, sprint sign-off |

---

## 2. Project flow for this sprint

```
                    Project data (dates, tasks, milestones, budget)
                                      |
                                      v
                 +--------------------+--------------------+
                 |                                         |
        Data Quality (Minenhle)                  Confidence (Mojalefa)
   "Are mandatory fields present?"        "How far can we trust the data?"
                 |                                         |
                 +--------------------+--------------------+
                                      |
                                      v
                  Intelligence Engine (Thabo)
        Health score  |  Risk score  |  Predicted delay risk
                      -> Intelligence summary
                                      |
                                      v
                    Alert Engine (Sello)
     Metric crosses a threshold -> alert (category + severity)
                                      |
                                      v
                  Escalation Engine (Sello)
     Serious / unresolved alert -> routed to ADMIN or PM
                                      |
                                      v
              Recommendations (Muhmood)
     Evidence-based action with priority and confidence
                                      |
                                      v
                  Governance & Audit (Tebogo)
     Every alert, escalation and recommendation is logged
```

Reading the flow: data quality and confidence decide how much the numbers can be
trusted; the intelligence engine produces the numbers; alerts and escalations react
to them; recommendations suggest what to do; governance keeps the record.

---

## 3. Results by workstream

Legend: PASS = works as the sprint intends. FAIL = does not yet.

### 3.1 Data Quality & Validation (Minenhle)
Endpoint: `GET /api/projects/:id/data-quality`

| Check | Result |
|---|---|
| Valid project returns quality score and missing fields | PASS |
| Unknown project returns 404 | PASS |
| Malformed project id returns 400 | FAIL (returns 404) |
| Request without login is rejected | FAIL (returns 200, data is public) |

### 3.2 Confidence Framework (Mojalefa)
Endpoint: `GET /api/projects/:id/confidence`

| Check | Result |
|---|---|
| Valid project returns confidence | PASS |
| Unknown project returns 404 | PASS |
| Request without login returns 401 | PASS |

### 3.3 AI Intelligence Engine (Thabo)
Endpoints: `GET /api/projects/:id/health`, `/risk`, `/delay-risk`, `/intelligence-summary`

| Check | Health | Risk | Delay risk | Summary |
|---|---|---|---|---|
| Valid project returns 200 | PASS | PASS | PASS | PASS |
| Unknown project returns 404 | PASS | FAIL (200) | FAIL (200) | PASS |
| Malformed id returns 400 | FAIL (404) | FAIL (200) | FAIL (200) | FAIL (404) |
| Request without login is rejected | FAIL (200) | FAIL (200) | FAIL (200) | FAIL (200) |

Other checks that passed:
- The summary contains health, risk and delay-risk sections.
- Repeated health calls on the same data return the same result.

Notes:
- Risk and delay-risk return 200 for projects that do not exist, while health returns 404.
- On the test project, health returned `score: null` / `INCOMPLETE` because the project has no start date, due date or milestones.

### 3.4 Alert & Escalation Engine (Sello)
Endpoints: `GET /api/alerts`, `POST /api/alerts/generate`, `GET /api/escalations`, `POST /api/escalations/create`

| Area | Result |
|---|---|
| List alerts for admin, PM, intern and client | PASS |
| Filter by severity (LOW, MEDIUM, HIGH, CRITICAL) | PASS |
| Filter by category (HEALTH, SCHEDULE, RISK, RESOURCE, MILESTONE) | PASS |
| Reject invalid severity, category, status, projectId and limit | PASS |
| Client cannot see internal RISK alerts | PASS |
| Generate alerts allowed for admin and PM only | PASS |
| Generate alerts rejected for intern, client, anonymous and missing CSRF | PASS |
| Generate alerts: bad projectId returns 400, unknown project returns 404 | PASS |
| Re-running generate adds no duplicates | PASS (see note) |
| List escalations: admin, PM and intern allowed; client and anonymous blocked | PASS |
| Filter escalations by status; reject invalid status and targetRole | PASS |
| Manual escalation created by PM and visible in the list | PASS |
| Escalation rejected when reason is missing or empty | PASS |
| Escalation rejected when neither alertId nor projectId is given | PASS |
| Escalation rejected for invalid targetRole | PASS |
| Escalation blocked for intern, client, anonymous and missing CSRF | PASS |

**Failures in this workstream: none.**

Note: the duplicate check passed with 0 alerts before and after, because the test
project has incomplete data and does not cross any threshold. Threshold triggering
and duplicate prevention still need to be tested with a project that has complete
data and breaches a threshold.

### 3.5 Recommendations & AI Insights (Muhmood)
Endpoints: `GET /api/projects/:id/recommendations`, `POST /api/recommendations/generate`, `GET /api/recommendations/history`

| Check | Result |
|---|---|
| Intern blocked (403), anonymous blocked (401) | PASS |
| Invalid project id returns 400 | PASS |
| Generate: missing or invalid projectId returns 400 | PASS |
| Generate without CSRF token returns 403 | PASS |
| History: missing projectId, limit over 50 and page 0 return 400 | PASS |
| Unknown project returns 404 | PASS |
| List recommendations for PM | FAIL (500) |
| List recommendations for admin | FAIL (500) |
| Generate recommendations | FAIL (500) |
| Recommendation history | FAIL (500) |

All four failures return the same error:
`Cannot read properties of undefined (reading 'findFirst' / 'create' / 'findMany')`.
This means the database model the code calls is not available at runtime. The
exact cause has not been confirmed.

### 3.6 Governance & Audit (Tebogo)

| Check | Result |
|---|---|
| Dedicated audit or governance endpoint | Not found, nothing to test |
| Recommendation history as an audit trail | FAIL (500, same cause as 3.5) |
| Escalation trail kept after the flow runs | PASS |

---

## 4. Cross-team flow checks

| Check | Result |
|---|---|
| Unknown project returns 404 on health, data-quality, confidence and recommendations | PASS |
| Alerts can be generated for a project | PASS |
| Escalation created earlier is still visible after the flow | PASS |
| Recommendations can be generated in the same flow | FAIL (500) |
| History is readable after the flow runs | FAIL (500) |

---

## 5. Summary of what is not yet working

| # | Problem | Owner | Checks failing |
|---|---|---|---|
| 1 | Recommendations return 500 (database model undefined at runtime) | Muhmood | 6 |
| 2 | Health, risk, delay-risk, summary and data-quality can be read without logging in | Thabo, Minenhle | 5 |
| 3 | Risk and delay-risk return 200 for unknown projects | Thabo | 2 |
| 4 | Malformed project id returns 404 or 200 instead of 400 | Thabo, Minenhle | 5 |
| | **Total** | | **18** |

The audit and governance workstream has no endpoint to test yet.

---

## 6. How the test was run

- Script: `sprint-test.sh`, run with Git Bash against the local server on port 5001.
- Users: the seeded admin, PM, intern and client accounts.
- Project used: one seeded project with incomplete data (no dates or milestones).
- The run created one test escalation (reason starting with `sprint-test-`) in the database.
