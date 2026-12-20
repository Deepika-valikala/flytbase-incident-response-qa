
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const QA_API = "http://localhost:4200/api/qa";
const BUG_API = "http://localhost:4000/api/dev/bugs";

type BugName =
  | "duplicate-join"
  | "observation-sync"
  | "close-incident";

type BugSwitches = Record<BugName, boolean>;

const BUG_OPTIONS: {
  name: BugName;
  title: string;
  description: string;
}[] = [
  {
    name: "duplicate-join",
    title: "Duplicate Participant Join",
    description: "A single join creates two participant records."
  },
  {
    name: "observation-sync",
    title: "Observation Sync Failure",
    description: "Observations are accepted but not persisted."
  },
  {
    name: "close-incident",
    title: "Incident Closure Failure",
    description: "Closure succeeds but the incident remains active."
  }
];

interface QAResult {
  scenario: string;
  expected: string;
  actual: string;
  bugDetected: boolean;
  testStatus: string;
  classification: "HEALTHY" | "BUG_DETECTED" | "INCONCLUSIVE";
  durationMs: number;
  timestamp: string;
}

interface QAReport {
  project: string;
  generatedAt: string;
  summary: {
    totalScenarios: number;
    passed: number;
    failed: number;
    detectedBugs: number;
    healthyWorkflows: number;
    inconclusive: number;
  };
  results: QAResult[];
}
interface AIAnalysis {
  generatedAt: string;
  sourceReportGeneratedAt: string;
  model: string;
  analysis: string;
}
export function QADashboard() {
  const [aiAnalysis, setAiAnalysis] =
  useState<AIAnalysis | null>(null);

const [analyzing, setAnalyzing] = useState(false);
const [aiError, setAiError] = useState('');
  const [report, setReport] = useState<QAReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const [runMessage, setRunMessage] = useState('');

  const [bugs, setBugs] = useState<BugSwitches | null>(null);
  const [bugLoading, setBugLoading] = useState(true);
  const [bugError, setBugError] = useState('');

  const activeBugs = bugs
    ? Object.values(bugs).filter(Boolean).length
    : 0;

  async function loadReport() {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(
        `${QA_API}/report`,
        { cache: "no-store" }
      );

      if (!response.ok) {
        throw new Error("Unable to load QA report");
      }

      const data: QAReport = await response.json();
      setReport(data);

    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setLoading(false);
    }
  }

  async function runTests() {
    setRunning(true);
    setAiAnalysis(null);
setAiError('');
    setRunMessage('');
    setError('');

    try {
      const response = await fetch(
        `${QA_API}/run`,
        { method: "POST" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Test execution failed");
      }

      setRunMessage(
        data.exitCode === 0
          ? "QA execution completed. All tests passed."
          : "QA execution completed. Review defects and execution errors below."
      );

      await loadReport();

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to execute tests"
      );
    } finally {
      setRunning(false);
    }
  }

  async function loadBugs() {
    setBugLoading(true);
    setBugError('');

    try {
      const response = await fetch(
        BUG_API,
        { cache: "no-store" }
      );

      if (!response.ok) {
        throw new Error("Unable to load bug switches");
      }

      const data = await response.json();
      setBugs(data.bugs);

    } catch (err) {
      setBugs(null);
      setBugError(
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setBugLoading(false);
    }
  }

  async function toggleBug(
    name: BugName,
    enabled: boolean
  ) {
    setBugLoading(true);
    setBugError('');

    try {
      const response = await fetch(BUG_API, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ name, enabled })
      });

      if (!response.ok) {
        throw new Error("Unable to update bug switch");
      }

      await loadBugs();

    } catch (err) {
      setBugs(null);
      setBugError(
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setBugLoading(false);
    }
  }

  async function resetBugs() {
    setBugLoading(true);
    setBugError('');

    try {
      const response = await fetch(
        `${BUG_API}/reset`,
        { method: "POST" }
      );

      if (!response.ok) {
        throw new Error("Unable to reset bugs");
      }

      await loadBugs();

    } catch (err) {
      setBugs(null);
      setBugError(
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setBugLoading(false);
    }
  }
async function analyzeWithAI() {
  setAnalyzing(true);
  setAiError('');
  setAiAnalysis(null);

  try {
    const response = await fetch(
      `${QA_API}/analyze`,
      { method: "POST" }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "AI analysis failed"
      );
    }

    setAiAnalysis(data);

  } catch (err) {
    setAiError(
      err instanceof Error
        ? err.message
        : "Unable to analyze QA results"
    );
  } finally {
    setAnalyzing(false);
  }
}
  useEffect(() => {
    void loadReport();
    void loadBugs();
  }, []);

  function formatScenario(name: string) {
    return name
      .split('-')
      .map(word =>
        word.charAt(0).toUpperCase() + word.slice(1)
      )
      .join(' ');
  }

  return (
    <div className="qa-page">

      <header className="cockpit-top">
        <div className="brand">FlytBase Cockpit</div>

        <div className="top-right">
          <button
            className="qa-run-button"
            onClick={runTests}
            disabled={running || loading || bugLoading || analyzing}
          >
            {running ? "Running QA Tests..." : "Run QA Tests"}
          </button>

          <Link className="dashboard-link" to="/">
            ← Back to Cockpit
          </Link>
        </div>
      </header>

      <main className="qa-content">

        <div className="qa-heading">
          <div>
            <h1>QA Monitoring</h1>
            <p className="muted">
              Independent incident workflow testing and defect detection
            </p>
          </div>

          <button
            className="btn btn-primary"
            onClick={() => void loadReport()}
            disabled={loading || running}
          >
            {loading ? "Refreshing..." : "Refresh Report"}
          </button>
        </div>

        {/* Execution status */}

        {running && (
          <div className="qa-run-message">
            Executing independent QA scenarios.
            Please wait for the results.
          </div>
        )}

        {runMessage && (
          <div className="qa-run-message">
            {runMessage}
          </div>
        )}

        {/* Independent fault injection controls */}

        <section className="panel qa-fault-panel">

          <div className="panel-title">
            <h2>Fault Injection Controls</h2>

            <span className={
              activeBugs > 0
                ? "qa-status qa-bug"
                : "qa-status qa-healthy"
            }>
              {bugs ? `${activeBugs} active` : "Unknown"}
            </span>
          </div>

          <p className="muted">
            Enable simulated defects independently of the QA tests.
            The testing scenarios do not read these switches.
          </p>

          {bugError && (
            <p className="incident-error">{bugError}</p>
          )}

          {bugLoading && (
            <p className="muted">Synchronizing fault controls...</p>
          )}

          {BUG_OPTIONS.map(bug => (
            <div className="qa-fault-row" key={bug.name}>

              <div>
                <strong>{bug.title}</strong>
                <p className="muted">{bug.description}</p>
              </div>

              <label className="qa-switch">
                <input
                  type="checkbox"
                  aria-label={bug.title}
                  checked={bugs?.[bug.name] ?? false}
                  disabled={running || bugLoading || !bugs}
                  onChange={event =>
                    void toggleBug(
                      bug.name,
                      event.target.checked
                    )
                  }
                />
                <span className="qa-switch-slider" />
              </label>

            </div>
          ))}

          <div className="qa-fault-actions">
            <button
              className="btn btn-primary"
              onClick={() => void resetBugs()}
              disabled={running || bugLoading}
            >
              Reset All Bugs
            </button>

            <button
              className="btn"
              onClick={() => void loadBugs()}
              disabled={running || bugLoading}
            >
              Refresh Switches
            </button>
          </div>

        </section>

        {/* Report status */}

        {loading && (
          <p className="muted">Loading QA results...</p>
        )}

        {error && (
          <div className="panel incident-error">
            {error}
          </div>
        )}

        {report && !loading && (
          <>
            <div className="qa-project panel">
              <div>
                <span className="muted">Project</span>
                <h3>{report.project}</h3>
              </div>

              <div>
                <span className="muted">Latest report</span>
                <p>
                  {new Date(report.generatedAt).toLocaleString()}
                </p>
              </div>
            </div>

            {/* Summary cards */}

            <section className="qa-stats">

              <div className="panel qa-stat">
                <span className="muted">Total Scenarios</span>
                <strong>{report.summary.totalScenarios}</strong>
              </div>

              <div className="panel qa-stat">
                <span className="muted">Tests Passed</span>
                <strong className="incident-notice">
                  {report.summary.passed}
                </strong>
              </div>

              <div className="panel qa-stat">
                <span className="muted">Bugs Detected</span>
                <strong className="incident-error">
                  {report.summary.detectedBugs}
                </strong>
              </div>

              <div className="panel qa-stat">
                <span className="muted">Healthy Workflows</span>
                <strong className="incident-notice">
                  {report.summary.healthyWorkflows}
                </strong>
              </div>

              <div className="panel qa-stat">
                <span className="muted">Tests Failed</span>
                <strong className="incident-error">
                  {report.summary.failed}
                </strong>
              </div>

              <div className="panel qa-stat">
                <span className="muted">Inconclusive</span>
                <strong className="qa-inconclusive">
                  {report.summary.inconclusive}
                </strong>
              </div>

            </section>

            {/* Scenario results */}

            <section className="panel qa-results">

              <div className="panel-title">
                <h2>Scenario Results</h2>
                <span className="pill">
                  {report.results.length} scenarios
                </span>
              </div>

              <div className="qa-table-wrapper">
                <table className="qa-table">

                  <thead>
                    <tr>
                      <th>Scenario</th>
                      <th>Test Status</th>
                      <th>Result</th>
                      <th>Expected Behavior</th>
                      <th>Actual Behavior</th>
                      <th>Duration</th>
                    </tr>
                  </thead>

                  <tbody>
                    {report.results.map(result => (
                      <tr key={result.scenario}>

                        <td>
                          <strong>
                            {formatScenario(result.scenario)}
                          </strong>
                        </td>

                        <td>
                          <span className={`qa-status ${
                            result.testStatus === "PASSED"
                              ? "qa-passed"
                              : "qa-failed"
                          }`}>
                            {result.testStatus}
                          </span>
                        </td>

                        <td>
                          {result.classification === "BUG_DETECTED" ? (
                            <span className="qa-status qa-bug">
                              Bug Detected
                            </span>
                          ) : result.classification === "HEALTHY" ? (
                            <span className="qa-status qa-healthy">
                              Healthy
                            </span>
                          ) : (
                            <span className="qa-status qa-inconclusive">
                              Inconclusive
                            </span>
                          )}
                        </td>

                        <td>{result.expected}</td>
                        <td>{result.actual}</td>

                        <td>
                          {(result.durationMs / 1000).toFixed(2)}s
                        </td>

                      </tr>
                    ))}
                  </tbody>

                </table>
              </div>
            </section>

            {/* Defect evidence */}

            <section className="panel qa-details">

              <h2>Defect Analysis</h2>

              {report.summary.detectedBugs === 0 && (
                <p className="muted">
                  No confirmed defects detected in this execution.
                </p>
              )}

              {report.results
                .filter(
                  result => result.classification === "BUG_DETECTED"
                )
                .map(result => (
                  <div className="qa-defect" key={result.scenario}>

                    <div className="panel-title">
                      <strong>
                        {formatScenario(result.scenario)}
                      </strong>

                      <span className="qa-status qa-bug">
                        Defect
                      </span>
                    </div>

                    <p>
                      <span className="muted">Expected: </span>
                      {result.expected}
                    </p>

                    <p>
                      <span className="muted">Actual: </span>
                      <span className="incident-error">
                        {result.actual}
                      </span>
                    </p>

                    <p className="muted">
                      Test started: {
                        new Date(result.timestamp).toLocaleString()
                      }
                    </p>

                  </div>
                ))}

            </section>

<section className="panel qa-ai-panel">

  <div className="panel-title">
    <h2>AI Defect Analysis</h2>

    <button
      className="qa-ai-button"
      onClick={() => void analyzeWithAI()}
      disabled={analyzing || running || loading}
    >
      {analyzing
        ? "Analyzing Evidence..."
        : "Analyze with AI"}
    </button>
  </div>

  <p className="muted">
    Gemini analyzes test evidence to identify probable
    causes, severity, operational impact, recommended
    fixes and regression tests.
  </p>

  {analyzing && (
    <div className="qa-ai-loading">
      Gemini is analyzing the latest QA execution.
      Please wait...
    </div>
  )}

  {aiError && (
    <p className="incident-error">{aiError}</p>
  )}

  {aiAnalysis &&
    aiAnalysis.sourceReportGeneratedAt === report.generatedAt && (
    <>
      <div className="qa-ai-meta">
        <span>Model: {aiAnalysis.model}</span>

        <span>
          Generated: {
            new Date(aiAnalysis.generatedAt).toLocaleString()
          }
        </span>
      </div>

      <div className="qa-ai-warning">
        AI-generated diagnoses are hypotheses.
        Confirm root causes before applying fixes.
      </div>

      <div className="qa-ai-output">
        {aiAnalysis.analysis}
      </div>
    </>
  )}

</section>

          </>
        )}

      </main>
    </div>
  );
}
