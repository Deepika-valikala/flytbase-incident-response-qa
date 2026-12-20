# Live Incident Response & Agentic QA System

## Overview

An extension of the FlytBase drone cockpit starter kit that enables incident coordination, participant collaboration, persistent incident history, automated quality assurance and AI-assisted defect analysis.

The project consists of two integrated systems:

- **Live Incident Response:** Incident creation, participant joining, observation sharing, incident closure and historical event tracking.
- **Agentic QA System:** Independent automated testing, configurable fault injection, evidence collection and Gemini-powered defect analysis through an interactive dashboard.

## Features

### Incident Response Application

- Create and manage incidents.
- Invite participants using incident-specific join tokens.
- Join incidents without creating permanent user accounts.
- Submit observations using participant access tokens.
- View incident observations and event timelines.
- Close incidents.
- Persist incident data across backend restarts.
- Integrate with the existing drone monitoring cockpit.

### QA System

- Independent Playwright test execution.
- Three configurable fault injection switches.
- Automated expected-versus-actual behavior verification.
- Classification of healthy workflows, confirmed defects and inconclusive failures.
- Interactive QA monitoring dashboard.
- Gemini-powered severity assessment, probable root cause analysis and regression test recommendations.
- Reproducible JSON execution reports.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express |
| Drone monitoring | Existing FlytBase simulator, Socket.IO, Cesium |
| Persistence | JSON file storage |
| Automated testing | Playwright |
| QA orchestration | Node.js, TypeScript |
| AI analysis | Google Gemini 3.5 Flash-Lite |
| Infrastructure | Docker Compose |

## Architecture

```mermaid
flowchart TD
    U[Incident Participants] --> F[React Cockpit]
    F --> B[Express Backend]
    B --> D[Persistent Incident Repository]
    B --> S[Drone Simulator]

    Q[QA Dashboard] --> R[QA Runner]
    Q --> I[Fault Injection Controller]
    I --> B

    R --> P[Playwright Scenarios]
    P --> F
    P --> B
    P --> E[Execution Evidence]
    E --> C[Deterministic Report Generator]
    C --> A[Gemini Analysis Agent]
    C --> Q
    A --> Q
```

The testing scenarios independently evaluate observable application behavior. They do not read the fault injection switches.

Deterministic assertions establish whether a defect is confirmed. Gemini analyzes the resulting evidence without overriding test classifications.

## Project Structure

```text
flytbase-ahc-swe-qa-hackathon/
├── backend/
│   └── src/
│       └── incidents/
│           ├── incident.repository.ts
│           ├── incident.routes.ts
│           └── bug-switches.ts
├── frontend/
│   └── src/
│       ├── components/
│       │   └── IncidentPanel.tsx
│       └── pages/
│           ├── CockpitPage.tsx
│           └── QADashboard.tsx
├── qa-agent/
│   ├── scenarios/
│   ├── evidence/
│   └── src/
│       ├── runner.ts
│       ├── generate-report.ts
│       └── analysis-agent.ts
├── docs/
│   └── evidence/
├── simulator/
├── protocol/
├── docker-compose.yml
├── playwright.config.ts
└── README.md
```

## Installation and Setup

### Prerequisites

- Node.js 20 or later
- npm
- Docker Desktop
- Git
- Gemini API key for optional AI analysis

### 1. Install dependencies

```bash
npm install
npx playwright install chromium
```

### 2. Start backend infrastructure

Ensure Docker Desktop is running.

```bash
docker compose up -d --build backend simulator video
```

Verify backend health:

```text
http://localhost:4000/api/health
```

### 3. Start the frontend

Open a separate terminal:

```bash
npm run dev:frontend
```

### 4. Configure Gemini

Create `qa-agent/.env`:

```env
GEMINI_API_KEY=your_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

The API key is excluded from version control. Deterministic QA testing does not require Gemini.

### 5. Start the QA Runner

Open another terminal:

```bash
npx tsx qa-agent/src/runner.ts
```

### Application URLs

| Service | URL |
|---|---|
| Incident Response Cockpit | http://localhost:5173 |
| QA Dashboard | http://localhost:5173/qa |
| Backend API | http://localhost:4000 |
| QA Runner | http://localhost:4200 |

Keep the frontend, backend infrastructure and QA Runner running during testing.

## Automated Test Scenarios

| Scenario | Verification |
|---|---|
| Incident workflow | End-to-end incident creation, joining and observation submission |
| Duplicate participant join | A single join request creates exactly one participant |
| Observation persistence | A successfully submitted observation is persisted |
| Incident closure | A successful closure changes the incident status to closed |

Run tests directly:

```bash
npx playwright test
```

## Fault Injection

Three independently configurable defects are implemented:

| Defect | Injected behavior |
|---|---|
| Duplicate Participant Join | One join request creates two participant records |
| Observation Sync Failure | The API accepts an observation without persisting it |
| Incident Closure Failure | The API reports successful closure without updating the incident status |

Fault injection is intended exclusively for local development and QA experimentation.

## Reproducing the Experiments

### Healthy baseline

1. Open the QA Dashboard.
2. Select Reset All Bugs.
3. Select Run QA Tests.
4. Verify that all four scenarios pass.
5. Optionally select Analyze with AI.

### Fault-injected execution

1. Enable all three fault switches.
2. Select Run QA Tests.
3. Inspect expected and actual behavior.
4. Verify that three defects are confirmed.
5. Select Analyze with AI to obtain diagnostic recommendations.

### Recovery verification

1. Reset all fault switches.
2. Run the QA tests again.
3. Verify that the tested workflows return to healthy behavior.
### Network Resilience Testing

An additional automated Playwright scenario verifies socket disconnection and automatic recovery using the starter kit's environment fault injection API.

The scenario:

1. Establishes a healthy socket connection.
2. Injects a temporary socket-refuse fault.
3. Verifies that the frontend no longer reports a connected state.
4. Captures screenshot evidence of the reconnecting state.
5. Removes the environment fault.
6. Verifies automatic reconnection without reloading the page.

The standalone scenario passed in 11.6 seconds.

This extends testing coverage to real-time connection status, network interruption and recovery under Level 3. Individual telemetry freshness and video freshness verification remain future work.
## Experimental Results

| Metric | Healthy baseline | Fault-injected run |
|---|---:|---:|
| Total scenarios | 4 | 4 |
| Passed | 4 | 0 |
| Failed | 0 | 4 |
| Confirmed defects | 0 | 3 |
| Healthy workflows | 4 | 0 |
| Inconclusive | 0 | 1 |

All three intentionally injected defects were detected. The end-to-end workflow also failed during the fault-injected execution and was classified as inconclusive rather than counted as an additional confirmed defect.

The measured detection rate was 100% for these three injected defects. This does not imply complete software defect coverage.

## AI Analysis

The Gemini analysis agent receives selected, normalized execution evidence and generates:

- Defect descriptions and severity assessments.
- Supporting expected-versus-actual evidence.
- Probable root cause hypotheses.
- User and operational impact.
- Recommended fixes.
- Suggested regression tests.
- Testing limitations and recommended next actions.

AI analysis is separated from deterministic verification. AI-generated root causes require independent confirmation.

## Evidence

Preserved experiment reports are available in `docs/evidence/`:

- `baseline-report.json`
- `baseline-ai-analysis.json`
- `faulty-report.json`
- `faulty-ai-analysis.json`

Generated runtime reports and Playwright artifacts are stored locally in `qa-agent/evidence/`.

## Security and Limitations

- Incident invitations use generated join tokens.
- Observation submission requires participant-specific access credentials.
- API keys are stored in environment variables.
- The AI agent receives selected evidence rather than raw traces or credentials.
- Owner authorization and incident-level read access controls require further development.
- Fault injection endpoints are intended for local testing and are not production-secured.
- JSON persistence is suitable for this prototype but not distributed production workloads.
- Test coverage is limited to four predefined scenarios.
- AI currently performs evidence analysis and recommendations rather than autonomous test generation.
- Comprehensive network degradation testing, mobile usability, advanced map collaboration and multi-user synchronization remain future work.

## Future Improvements

- Goal-driven AI test planning and bounded autonomous execution.
- Expanded concurrency, authorization and network resilience testing.
- PostgreSQL-backed incident and event storage.
- Secure incident-scoped authorization.
- Real-time participant collaboration and freshness indicators.
- Automated regression testing and CI integration.
- Improved evidence visualization and historical test reporting.

## Acknowledgements

Built on the FlytBase Agentic Development and Testing hiring assignment starter kit. The original drone simulator and cockpit infrastructure are retained, with additional incident management and QA capabilities implemented for this assignment.
