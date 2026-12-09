# AI Project Intelligence: Delivery Overview

## 1. Purpose

The AI Project Intelligence layer turns raw project data into clear, trustworthy
guidance. Instead of a project manager reading through tasks, dates and budgets to
work out whether a project is in trouble, the system does this continuously and
answers four questions:

1. **Can the data be trusted?** Is it complete, recent, consistent and traceable?
2. **How is the project doing?** What is its health, its risk, and the chance it will be late?
3. **Does anyone need to know?** Has something crossed a threshold that needs attention or escalation?
4. **What should be done about it?** What action does the evidence support, and how confident are we?

Every answer is explainable. Scores come with the indicators behind them, and every
recommendation points to the evidence that triggered it. Every automated action is
recorded so it can be reviewed later.

---

## 2. What was delivered

Sprint 5 added the backend for the whole intelligence layer as six connected
modules, each exposed through its own API routes and wired into the main server.

| Module | What was added |
|---|---|
| **Data Quality** | A validation service and API that checks a project for mandatory fields and returns a quality score with the list of missing fields. |
| **Confidence Framework** | A scoring service and API that rates a project's data on completeness, freshness, consistency and traceability. |
| **Intelligence Engine** | Calculation services for the health score, risk score and predicted delay risk, reusable calculation utilities, project-scoped endpoints for each, and a combined intelligence summary. |
| **Alert Engine** | Threshold-based alert generation with defined categories, severities and statuses, filterable alert listing, role-based visibility, and protection against duplicate alerts. |
| **Escalation Engine** | Automatic and manual escalations with target roles, a pending, acknowledged and resolved life cycle, and filterable listing. |
| **Recommendations** | Generation of evidence-based recommendations with priority and confidence, a per-project view, and a paginated history. |
| **Governance and Audit** | Record keeping across alerts, escalations and recommendations, so each action can be traced afterwards. |

Supporting work added alongside the modules:

- **Input validation** on every route, so bad IDs, unknown filter values and out-of-range paging are rejected with clear errors.
- **Role-based permissions** for viewing alerts, generating alerts, viewing escalations and creating escalations.
- **CSRF protection and rate limiting** on routes that change data.
- **Shared constants** for alert categories, severities, statuses, escalation statuses and the approved threshold bands.
- **Consistent response shapes**, with a `success` flag, so the frontend can handle every module the same way.
- **An API test script** that exercises every module end to end across all four user roles.

---

## 3. The flow

```
                 Project data
        (dates, tasks, milestones, budget, resources)
                        |
                        v
      +-----------------+-----------------+
      |                                   |
 Data Quality                        Confidence
 Are the mandatory                   How far can the
 fields present?                     data be trusted?
      |                                   |
      +-----------------+-----------------+
                        |
                        v
              Intelligence Metrics
        Health  |  Risk  |  Predicted Delay Risk
                        |
                        v
                 Intelligence Summary
                        |
                        v
                      Alerts
          A metric crosses a threshold
          -> alert with category and severity
                        |
                        v
                   Escalations
          A serious or unresolved alert
          -> routed to the right role
                        |
                        v
                 Recommendations
          Evidence-based action with
          priority and confidence
                        |
                        v
               Governance and Audit
          Every alert, escalation and
          recommendation is recorded
```

---

## 4. What each stage does

### 4.1 Data Quality
Checks that the information needed for any calculation exists: start date, due date,
milestones, and so on. It reports a quality score and lists the missing fields.
Without this stage, a score calculated from missing data would look reliable when it is not.

### 4.2 Confidence
Rates how much the results can be trusted, based on four things:

- **Completeness:** is all the needed data present?
- **Freshness:** was it updated recently?
- **Consistency:** does the data agree with itself?
- **Traceability:** can each figure be traced back to a source?

Low confidence does not hide a result. It tells the reader to treat the result with caution.

### 4.3 Intelligence Metrics
Three scores describe the state of a project:

- **Health score:** how well the project is progressing overall, banded from Healthy (80 to 100) to Needs Attention (60 to 79) to Critical (0 to 59).
- **Risk score:** how exposed the project is, with the indicators that contribute to it.
- **Predicted delay risk:** how likely the project is to miss its dates, based on timeline use, open critical tasks and similar signals.

The **intelligence summary** combines all three into one view. When the data needed
for a score is missing, the score is reported as unavailable instead of guessed.

### 4.4 Alerts
Watches the metrics and raises an alert when one crosses a defined threshold.
Each alert has:

- a **category** (health, schedule, risk, resource, milestone),
- a **severity** (low, medium, high, critical), and
- a **status** (open, resolved, dismissed).

Running the check again on unchanged data must not create duplicate alerts.
Visibility depends on role: a client sees only the categories meant for clients
(health, schedule and milestone), not internal risk or resource alerts.

### 4.5 Escalations
When an alert is serious enough, or stays unresolved, it is escalated to the role
that should act on it (administrator or project manager). Escalations can be created
from an alert or manually with a reason. Each moves through pending, acknowledged
and resolved.

### 4.6 Recommendations
Suggests what to do next. Each recommendation includes:

- the **evidence** that triggered it,
- a **priority**, and
- a **confidence** level.

Past recommendations are kept as a history so changes can be followed over time.

### 4.7 Governance and Audit
Records what the system did and why: alerts raised, escalations made,
recommendations given and decisions taken. The record shows what happened and when,
and it cannot be quietly changed afterwards.

---

## 5. How the stages depend on each other

- Metrics are only as good as the data, so **data quality** and **confidence** come first and travel alongside every result.
- **Alerts** depend on the metrics. With no usable score there is nothing to compare to a threshold.
- **Escalations** depend on alerts.
- **Recommendations** draw on the metrics, alerts and confidence together.
- **Governance** depends on every stage above it, because each one creates records to keep.

---

## 6. Access rules

| Role | Alerts | Escalations | Generate alerts | Create escalation | Recommendations |
|---|---|---|---|---|---|
| Administrator | View all | View | Yes | Yes | Yes |
| Project manager | View all | View | Yes | Yes | Yes |
| Intern | View | View | No | No | No |
| Client | View limited categories | No | No | No | No |

Any action that changes data requires a valid CSRF token.

---

## 7. Interfaces

| Stage | Endpoint |
|---|---|
| Data quality | `GET /api/projects/:id/data-quality` |
| Confidence | `GET /api/projects/:id/confidence` |
| Health | `GET /api/projects/:id/health` |
| Risk | `GET /api/projects/:id/risk` |
| Predicted delay risk | `GET /api/projects/:id/delay-risk` |
| Intelligence summary | `GET /api/projects/:id/intelligence-summary` |
| List alerts | `GET /api/alerts` |
| Generate alerts | `POST /api/alerts/generate` |
| List escalations | `GET /api/escalations` |
| Create escalation | `POST /api/escalations/create` |
| Project recommendations | `GET /api/projects/:id/recommendations` |
| Generate recommendations | `POST /api/recommendations/generate` |
| Recommendation history | `GET /api/recommendations/history` |

---

## 8. Verification

The whole layer was exercised with an API test script covering all four roles:
99 checks across data quality, confidence, intelligence metrics, alerts,
escalations, recommendations and the cross-module flow.

- **81 checks passed.** This includes every alert and escalation check (listing, filtering, role permissions, CSRF, input validation, manual escalation and duplicate prevention) and every confidence check.
- **18 checks failed.** They are listed below as follow-up work.

---

## 9. Follow-up work

These items were found during verification and are still open:

1. **Recommendations return a server error.** Listing, generating and reading history currently fail with a 500 because the database model the code relies on is not available at runtime. Validation and access checks on the same routes work.
2. **Intelligence and data-quality routes do not require login.** Health, risk, delay-risk, summary and data-quality can currently be read without signing in. Confidence, alerts, escalations and recommendations already require it.
3. **Unknown projects are handled inconsistently.** Health, summary and data-quality return 404 for a project that does not exist, but risk and delay-risk return 200 with an "unavailable" result.
4. **Malformed project IDs.** These return 404 or 200 on the intelligence routes instead of a 400 validation error.
5. **No dedicated audit endpoint.** Audit records are kept, but there is no route to read them directly. Recommendation history is the only readable trail.
6. **Alert thresholds awaiting approval.** The overdue-days and milestone thresholds are still pending sign-off. The health, risk, delay-risk and resource bands are approved.
7. **Alert threshold testing.** The duplicate-alert check passed on a project that produced no alerts, so threshold triggering needs to be tested again on a project with complete data that  crosses a threshold.
