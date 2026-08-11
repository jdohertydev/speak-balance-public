import { useEffect, useRef, useState } from "react";

import { sampleReport } from "./app/sampleReportData.js";
import { setupZoomActiveSpeakerListener } from "./zoom/zoomActiveSpeakerListener.js";

const INITIAL_ZOOM_SDK_DIAGNOSTICS = {
  requestedCapabilities: [],
  onActiveSpeakerChangeRegistered: false,
  registrationErrorMessage: "",
};
const INFERENCE_MODEL_DEFINITIONS = [
  {
    id: "model-a",
    name: "Model A: Last-known active speaker",
    timeoutMs: null,
    type: "timeout",
  },
  {
    id: "model-b",
    name: "Model B: 3-second timeout",
    timeoutMs: 3000,
    type: "timeout",
  },
  {
    id: "model-c",
    name: "Model C: 10-second timeout",
    timeoutMs: 10000,
    type: "timeout",
  },
  {
    id: "model-d",
    name: "Model D: 15-second timeout",
    timeoutMs: 15000,
    type: "timeout",
  },
  {
    id: "model-e",
    name: "Model E: Segment model with 15-second final cap",
    finalCapMs: 15000,
    type: "final-cap",
  },
];
const QUALITY_MODEL_IDS = ["model-a", "model-c", "model-d", "model-e"];
const ROLE_OPTIONS = ["teacher", "student", "unknown"];

function App() {
  const [zoomEvents, setZoomEvents] = useState([]);
  const [roleMap, setRoleMap] = useState({});
  const [zoomSdkDiagnostics, setZoomSdkDiagnostics] = useState(
    INITIAL_ZOOM_SDK_DIAGNOSTICS,
  );
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  const [captureStatus, setCaptureStatus] = useState("idle");
  const [captureStartTime, setCaptureStartTime] = useState(null);
  const [captureEndTime, setCaptureEndTime] = useState(null);
  const [elapsedCaptureMs, setElapsedCaptureMs] = useState(0);
  const [zoomStatus, setZoomStatus] = useState({
    state: "idle",
    message: "Ready",
  });
  const captureStatusRef = useRef("idle");
  const zoomListenerRegisteredRef = useRef(false);
  const diagnosticRows = createActiveSpeakerDiagnosticRows(zoomEvents);
  const detectedParticipants = createDetectedParticipants(diagnosticRows);
  const activeSpeakerSummary = summariseActiveSpeakerDiagnostics(diagnosticRows);
  const captureWindowDurationMs = getCaptureWindowDurationMs({
    captureEndTime,
    captureStartTime,
    elapsedCaptureMs,
  });
  const effectiveCaptureEndTime = getEffectiveCaptureEndTime({
    captureEndTime,
    captureStartTime,
    elapsedCaptureMs,
  });
  const inferenceModelComparisons = createInferenceModelComparisons({
    captureEndTime: effectiveCaptureEndTime,
    rows: diagnosticRows,
  });
  const estimateQualityDiagnostics = createEstimateQualityDiagnostics({
    captureEndTime: effectiveCaptureEndTime,
    captureWindowDurationMs,
    modelComparisons: inferenceModelComparisons,
    rows: diagnosticRows,
  });
  const modelEComparison = inferenceModelComparisons.find(
    (model) => model.id === "model-e",
  );
  useEffect(() => {
    if (captureStatus !== "active" || captureStartTime === null) {
      return undefined;
    }

    setElapsedCaptureMs(Date.now() - captureStartTime);

    const intervalId = window.setInterval(() => {
      setElapsedCaptureMs(Date.now() - captureStartTime);
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [captureStartTime, captureStatus]);

  async function handleStartZoomListener() {
    const startTime = Date.now();

    captureStatusRef.current = "active";
    setCaptureStatus("active");
    setCaptureStartTime(startTime);
    setCaptureEndTime(null);
    setElapsedCaptureMs(0);
    setZoomEvents([]);
    setZoomStatus({
      state: "starting",
      message: "Starting capture...",
    });

    if (zoomListenerRegisteredRef.current) {
      setZoomStatus({
        state: "ready",
        message: "Capturing lesson",
      });
      return;
    }

    setZoomSdkDiagnostics(INITIAL_ZOOM_SDK_DIAGNOSTICS);

    const result = await setupZoomActiveSpeakerListener({
      onEvent(event) {
        if (captureStatusRef.current !== "active") {
          return;
        }

        setZoomEvents((currentEvents) => [
          {
            ...event,
            browser_received_at: Date.now(),
          },
          ...currentEvents,
        ]);
      },
    });

    if (result.sdkDiagnostics) {
      setZoomSdkDiagnostics(result.sdkDiagnostics);
    }

    if (result.configured) {
      zoomListenerRegisteredRef.current = true;
      if (captureStatusRef.current === "active") {
        setZoomStatus({
          state: "ready",
          message: "Capturing lesson",
        });
      }
      return;
    }

    if (captureStatusRef.current === "active") {
      captureStatusRef.current = "idle";
      setCaptureStatus("idle");
      setCaptureStartTime(null);
      setElapsedCaptureMs(0);
    }
    setZoomStatus({
      state: "error",
      message: `Zoom SDK testing must be done inside the Zoom client. ${result.reason}`,
    });
  }

  function handleStopZoomCapture() {
    const endTime = Date.now();

    captureStatusRef.current = "stopped";
    setCaptureStatus("stopped");
    setCaptureEndTime(endTime);
    setElapsedCaptureMs(
      captureStartTime === null ? 0 : endTime - captureStartTime,
    );
    setZoomStatus({
      state: "ready",
      message: "Capture stopped",
    });
  }

  function handleClearZoomSession() {
    captureStatusRef.current = "idle";
    setZoomEvents([]);
    setRoleMap({});
    setCaptureStatus("idle");
    setCaptureStartTime(null);
    setCaptureEndTime(null);
    setElapsedCaptureMs(0);
    setZoomStatus({
      state: "idle",
      message: "Ready",
    });
  }

  function handleParticipantRoleChange(speakerKey, role) {
    if (!ROLE_OPTIONS.includes(role)) {
      return;
    }

    setRoleMap((currentRoleMap) => ({
      ...currentRoleMap,
      [speakerKey]: role,
    }));
  }

  return (
    <main className="app-shell">
      <header className="page-header">
        <div>
          <p className="eyebrow">SpeakBalance prototype</p>
          <h1>Participation analytics for online language classes</h1>
          <p className="intro">
            This demo uses sample speaker-event data from
            {" "}
            <code>sample-data/sample-speaker-events.csv</code>
            {" "}
            to show the shape of a future post-lesson report.
          </p>
        </div>
        <div className="status-panel" aria-label="Current project status">
          <span className="status-dot" />
          <span>Sample data mode</span>
        </div>
      </header>

      <section className="section-grid" aria-labelledby="project-status">
        <article className="panel project-status">
          <h2 id="project-status">Project status</h2>
          <p>
            SpeakBalance is currently a local frontend and analytics prototype.
            The report below uses sample data; the Zoom SDK panel is a temporary
            manual spike. The app does not use authentication, a database,
            payments, or a backend service.
          </p>
          <dl className="status-list">
            <div>
              <dt>Data source</dt>
              <dd>Sample speaker events</dd>
            </div>
            <div>
              <dt>Lesson duration</dt>
              <dd>{sampleReport.totalDurationLabel}</dd>
            </div>
            <div>
              <dt>Generated</dt>
              <dd>{sampleReport.generatedLabel}</dd>
            </div>
          </dl>
        </article>

        <article className="panel privacy-note">
          <h2>Privacy note</h2>
          <p>
            This report is based on speaking-duration metadata only. It does not
            use audio recordings, video recordings, transcripts, chat messages,
            or analysis of lesson content.
          </p>
        </article>
      </section>

      <section className="report-section" aria-labelledby="whole-lesson-breakdown">
        <div className="section-heading">
          <h2 id="whole-lesson-breakdown">Whole lesson breakdown</h2>
          <p>Percentages are calculated against the full sample lesson.</p>
        </div>
        <div className="metric-grid">
          {sampleReport.wholeLesson.map((metric) => (
            <MetricCard key={metric.label} metric={metric} />
          ))}
        </div>
      </section>

      <section className="report-section" aria-labelledby="individual-participation">
        <div className="section-heading">
          <h2 id="individual-participation">Individual participation</h2>
          <p>Student speaking time is shown both as seconds and lesson share.</p>
        </div>
        <div className="participant-list">
          {sampleReport.students.map((student) => (
            <ParticipationRow key={student.name} participant={student} />
          ))}
        </div>
      </section>

      <section className="report-section" aria-labelledby="detected-speaking">
        <div className="section-heading">
          <h2 id="detected-speaking">Detected-speaking-time-only breakdown</h2>
          <p>
            This excludes non-speaking / unclear time and compares only detected
            teacher and student speaking time.
          </p>
        </div>
        <div className="bar-stack" aria-label="Detected speaking time breakdown">
          {sampleReport.detectedSpeaking.map((item) => (
            <div
              className={`bar-segment ${item.kind}`}
              key={item.label}
              style={{ width: `${item.percentage}%` }}
              title={`${item.label}: ${item.percentageLabel}`}
            >
              <span>{item.label}</span>
              <strong>{item.percentageLabel}</strong>
            </div>
          ))}
        </div>
      </section>

      <section className="report-section" aria-labelledby="zoom-sdk-spike">
        <div className="section-heading">
          <h2 id="zoom-sdk-spike">Live lesson balance</h2>
          <p>
            A lightweight lesson view powered by Zoom onActiveSpeakerChange
            events.
          </p>
        </div>
        <div className="panel zoom-spike-panel">
          <div className="zoom-spike-controls">
            <div>
              <p className="eyebrow">Live capture</p>
              <p>
                No audio, video, transcript, or lesson content is recorded.
                This uses Zoom active-speaker events only.
              </p>
              <p className="developer-note">
                Developer note: the live signal comes from Zoom
                onActiveSpeakerChange metadata.
              </p>
            </div>
            <div className="zoom-spike-actions">
              <button
                className="primary-button"
                type="button"
                onClick={handleStartZoomListener}
                disabled={zoomStatus.state === "starting" || captureStatus !== "idle"}
              >
                {getStartCaptureButtonLabel(zoomStatus.state, captureStatus)}
              </button>
              <button
                className="secondary-button"
                type="button"
                onClick={handleStopZoomCapture}
                disabled={captureStatus !== "active"}
              >
                Stop capture
              </button>
              <button
                className="secondary-button"
                type="button"
                onClick={handleClearZoomSession}
                disabled={
                  zoomEvents.length === 0 &&
                  captureStatus === "idle"
                }
              >
                Clear session
              </button>
            </div>
          </div>

          <p className={`zoom-status ${zoomStatus.state}`} role="status">
            {zoomStatus.message}
          </p>

          <p className="empty-events">
            Captured Zoom events this session: {zoomEvents.length}
          </p>

          {detectedParticipants.length > 0 ? (
            <ParticipantRoleMapping
              participants={detectedParticipants}
              roleMap={roleMap}
              onRoleChange={handleParticipantRoleChange}
            />
          ) : null}

          {captureStatus === "stopped" ? (
            <CandidateMvpResult
              estimateQuality={estimateQualityDiagnostics}
              model={modelEComparison}
              roleMap={roleMap}
            />
          ) : null}

          <button
            className="secondary-button"
            type="button"
            onClick={() =>
              setShowTechnicalDetails((currentValue) => !currentValue)
            }
          >
            {showTechnicalDetails
              ? "Hide reset diagnostics"
              : "Show reset diagnostics"}
          </button>

          {showTechnicalDetails ? (
            <div className="technical-details">
              <CaptureWindowSummary
                captureEndTime={captureEndTime}
                captureStartTime={captureStartTime}
                captureStatus={captureStatus}
                captureWindowDurationMs={captureWindowDurationMs}
              />

              <ActiveSpeakerSummary summary={activeSpeakerSummary} />

              <EstimateQualityDiagnostics
                diagnostics={estimateQualityDiagnostics}
              />

              {zoomEvents.length > 0 ? (
                <div className="event-table-wrap">
                  <table className="event-table">
                    <thead>
                      <tr>
                        <th scope="col">Event #</th>
                        <th scope="col">Browser received time</th>
                        <th scope="col">Gap since previous event</th>
                        <th scope="col">Speaker name</th>
                        <th scope="col">Same speaker as previous event</th>
                      </tr>
                    </thead>
                    <tbody>
                      {diagnosticRows.map((row) => (
                        <tr
                          key={`${row.event.browser_received_at}-${row.eventNumber}`}
                        >
                          <td>{row.eventNumber}</td>
                          <td>{formatBrowserReceivedTime(row.event.browser_received_at)}</td>
                          <td>{formatGapMs(row.gapMs)}</td>
                          <td>{row.event.screen_name}</td>
                          <td>{formatYesNo(row.sameSpeakerAsPrevious)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="empty-events">
                  No active-speaker events captured in this browser session yet.
                </p>
              )}

              <ExperimentalInferenceModels
                modelComparisons={inferenceModelComparisons}
              />

              <div className="live-analytics-preview">
                <div className="section-heading">
                  <h3>SDK registration diagnostics</h3>
                  <p>
                    Developer-only status for Zoom App SDK capability setup and
                    event handler registration.
                  </p>
                </div>

                <div className="event-table-wrap">
                  <table className="event-table">
                    <tbody>
                      <tr>
                        <th scope="row">Requested capabilities</th>
                        <td>
                          {zoomSdkDiagnostics.requestedCapabilities.length > 0
                            ? zoomSdkDiagnostics.requestedCapabilities.join(", ")
                            : "Not requested yet"}
                        </td>
                      </tr>
                      <tr>
                        <th scope="row">onActiveSpeakerChange registered</th>
                        <td>
                          {formatYesNo(
                            zoomSdkDiagnostics.onActiveSpeakerChangeRegistered,
                          )}
                        </td>
                      </tr>
                      <tr>
                        <th scope="row">Registration error message</th>
                        <td>
                          {zoomSdkDiagnostics.registrationErrorMessage ||
                            "No registration error reported"}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </main>
  );
}

function MetricCard({ metric }) {
  return (
    <article className={`metric-card whole-lesson-card ${metric.kind}`}>
      <p>{metric.label}</p>
      <strong>{formatWholePercentage(metric.percentage)}</strong>
      <span>{metric.durationLabel}</span>
    </article>
  );
}

function ParticipationRow({ participant }) {
  return (
    <article className="participant-row">
      <div>
        <h3>{participant.name}</h3>
        <p>{participant.durationLabel}</p>
      </div>
      <div className="progress-track" aria-hidden="true">
        <span style={{ width: participant.percentageLabel }} />
      </div>
      <strong>{participant.percentageLabel}</strong>
    </article>
  );
}

function CaptureWindowSummary({
  captureEndTime,
  captureStartTime,
  captureStatus,
  captureWindowDurationMs,
}) {
  return (
    <div className="live-analytics-preview">
      <div className="section-heading">
        <h3>Capture window</h3>
        <p>
          Events are accepted only while capture status is active. Stopping
          capture freezes this window and the event summary below.
        </p>
      </div>

      <div className="event-table-wrap">
        <table className="event-table">
          <tbody>
            <tr>
              <th scope="row">Capture status</th>
              <td>{formatCaptureStatus(captureStatus)}</td>
            </tr>
            <tr>
              <th scope="row">Capture start time</th>
              <td>{formatDateTime(captureStartTime)}</td>
            </tr>
            <tr>
              <th scope="row">Capture end time</th>
              <td>{formatDateTime(captureEndTime)}</td>
            </tr>
            <tr>
              <th scope="row">Total capture window duration</th>
              <td>{formatGapMs(captureWindowDurationMs)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ActiveSpeakerSummary({ summary }) {
  return (
    <div className="live-analytics-preview">
      <div className="section-heading">
        <h3>Active-speaker event summary</h3>
        <p>
          These values describe event timing only. They do not infer silence or
          produce final participation totals.
        </p>
      </div>

      <div className="event-table-wrap">
        <table className="event-table">
          <tbody>
            <tr>
              <th scope="row">Total accepted active-speaker events</th>
              <td>{summary.totalEvents}</td>
            </tr>
            <tr>
              <th scope="row">Average gap between active-speaker events</th>
              <td>{formatGapMs(summary.averageGapMs)}</td>
            </tr>
            <tr>
              <th scope="row">Longest gap between active-speaker events</th>
              <td>{formatGapMs(summary.longestGapMs)}</td>
            </tr>
            <tr>
              <th scope="row">Same-speaker repeat events</th>
              <td>{summary.sameSpeakerRepeatEvents}</td>
            </tr>
            <tr>
              <th scope="row">Speaker-change events</th>
              <td>{summary.speakerChangeEvents}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ParticipantRoleMapping({ onRoleChange, participants, roleMap }) {
  return (
    <div className="live-analytics-preview">
      <div className="section-heading">
        <h3>Participant roles</h3>
        <p>
          Assign simple roles for the estimated active-speaker balance view.
        </p>
      </div>

      <div className="event-table-wrap">
        <table className="event-table">
          <thead>
            <tr>
              <th scope="col">Participant name</th>
              <th scope="col">Role</th>
            </tr>
          </thead>
          <tbody>
            {participants.map((participant) => (
              <tr key={participant.speakerKey}>
                <td>{participant.screenName}</td>
                <td>
                  <select
                    aria-label={`Role for ${participant.screenName}`}
                    value={getParticipantRole(participant, roleMap)}
                    onChange={(event) =>
                      onRoleChange(participant.speakerKey, event.target.value)
                    }
                  >
                    <option value="teacher">Teacher</option>
                    <option value="student">Student</option>
                    <option value="unknown">Unknown</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CandidateMvpResult({ estimateQuality, model, roleMap }) {
  const speakers = (model?.speakerSummaries || []).map((speaker) => ({
    ...speaker,
    role: getSpeakerRole(speaker, roleMap),
  }));
  const roleTotals = summariseRoleBalance(speakers, model?.totalAttributedMs || 0);

  return (
    <div className="live-analytics-preview">
      <div className="section-heading">
        <h3>Estimated active-speaker balance</h3>
        <p>
          This estimate is based on Zoom active-speaker events. It is designed
          to show broad participation patterns, not exact second-by-second talk
          time.
        </p>
        <p>Use this as a reflective guide, not an exact talk-time record.</p>
      </div>

      <div className="estimate-quality-summary">
        <strong>{estimateQuality.label}</strong>
        <span>{estimateQuality.reason}</span>
      </div>

      {roleTotals.length > 0 ? (
        <RoleBalanceChart roleTotals={roleTotals} />
      ) : null}

      {speakers.length > 0 ? (
        <div className="event-table-wrap">
          <table className="event-table">
            <thead>
              <tr>
                <th scope="col">Role</th>
                <th scope="col">Participant name</th>
                <th scope="col">Estimated active-speaker share</th>
                <th scope="col">Estimated active-speaker time</th>
                <th scope="col">Visual share</th>
              </tr>
            </thead>
            <tbody>
              {speakers.map((speaker) => (
                <tr key={speaker.speakerKey}>
                  <td>{formatRoleLabel(speaker.role)}</td>
                  <td>{speaker.screenName}</td>
                  <td>{formatPercentage(speaker.share)}</td>
                  <td>{formatGapMs(speaker.durationMs)}</td>
                  <td>
                    <div
                      className="progress-track"
                      aria-label={`${speaker.screenName} estimated active-speaker share`}
                    >
                      <span style={{ width: `${Math.min(speaker.share, 100)}%` }} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty-events">
          No participant active-speaker balance can be estimated because no
          active-speaker events were captured.
        </p>
      )}
    </div>
  );
}

function RoleBalanceChart({ roleTotals }) {
  const segments = createRoleChartSegments(roleTotals);

  return (
    <div className="role-balance-chart">
      <svg
        aria-label="Estimated active-speaker balance by role"
        className="role-doughnut"
        role="img"
        viewBox="0 0 120 120"
      >
        <circle
          cx="60"
          cy="60"
          fill="none"
          r="42"
          stroke="#edf1ee"
          strokeWidth="18"
        />
        {segments.map((segment) => (
          <circle
            cx="60"
            cy="60"
            fill="none"
            key={segment.role}
            r="42"
            stroke={getRoleColor(segment.role)}
            strokeDasharray={`${segment.length} ${segment.remaining}`}
            strokeDashoffset={segment.offset}
            strokeLinecap={segment.share >= 99.9 ? "round" : "butt"}
            strokeWidth="18"
            transform="rotate(-90 60 60)"
          />
        ))}
        <text className="role-doughnut-label" x="60" y="56">
          {roleTotals.length === 1 ? "100%" : "Roles"}
        </text>
        <text className="role-doughnut-sub-label" x="60" y="72">
          balance
        </text>
      </svg>

      <div className="role-chart-legend">
        {roleTotals.map((roleTotal) => (
          <div className="role-chart-legend-row" key={roleTotal.role}>
            <span
              aria-hidden="true"
              className="role-chart-swatch"
              style={{ background: getRoleColor(roleTotal.role) }}
            />
            <span>{formatRoleLabel(roleTotal.role)}</span>
            <strong>{formatPercentage(roleTotal.share)}</strong>
            <span>{formatGapMs(roleTotal.durationMs)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function EstimateQualityDiagnostics({ diagnostics }) {
  return (
    <div className="live-analytics-preview">
      <div className="section-heading">
        <h3>Estimate quality</h3>
        <p>
          This is a diagnostic reliability score, not a formal statistical
          confidence interval.
        </p>
      </div>

      <p className="empty-events">{diagnostics.reason}</p>

      <div className="event-table-wrap">
        <table className="event-table">
          <tbody>
            <tr>
              <th scope="row">Estimate quality label</th>
              <td>{diagnostics.label}</td>
            </tr>
            <tr>
              <th scope="row">Event density</th>
              <td>{formatEventsPerMinute(diagnostics.eventDensityPerMinute)}</td>
            </tr>
            <tr>
              <th scope="row">Longest global event gap</th>
              <td>{formatGapMs(diagnostics.longestGlobalGapMs)}</td>
            </tr>
            <tr>
              <th scope="row">Longest same-speaker gap</th>
              <td>{formatGapMs(diagnostics.longestSameSpeakerGapMs)}</td>
            </tr>
            <tr>
              <th scope="row">Speaker-change count</th>
              <td>{diagnostics.speakerChangeCount}</td>
            </tr>
            <tr>
              <th scope="row">Final open-tail gap</th>
              <td>{formatGapMs(diagnostics.finalOpenTailGapMs)}</td>
            </tr>
            <tr>
              <th scope="row">Top-speaker model disagreement</th>
              <td>
                {formatModelDisagreement(
                  diagnostics.topSpeakerModelDisagreement,
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ExperimentalInferenceModels({ modelComparisons }) {
  return (
    <div className="live-analytics-preview">
      <div className="section-heading">
        <h3>Experimental inference models</h3>
        <p>
          Zoom does not directly confirm continuous speech between events. These
          models infer active-speaker time from event timing.
        </p>
      </div>

      {modelComparisons.map((model) => (
        <details className="raw-event-details" key={model.id} open>
          <summary>{model.name}</summary>

          <p className="empty-events">
            Total attributed active-speaker time:{" "}
            {formatGapMs(model.totalAttributedMs)}
          </p>

          {model.speakerSummaries.length > 0 ? (
            <div className="event-table-wrap">
              <table className="event-table">
                <thead>
                  <tr>
                    <th scope="col">Speaker</th>
                    <th scope="col">Attributed active-speaker time</th>
                    <th scope="col">Share of attributed active-speaker time</th>
                  </tr>
                </thead>
                <tbody>
                  {model.speakerSummaries.map((speaker) => (
                    <tr key={speaker.speakerKey}>
                      <td>{speaker.screenName}</td>
                      <td>{formatGapMs(speaker.durationMs)}</td>
                      <td>{formatPercentage(speaker.share)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty-events">
              No attributed active-speaker time yet.
            </p>
          )}

          {model.segments.length > 0 ? (
            <div className="event-table-wrap">
              <table className="event-table">
                <thead>
                  <tr>
                    <th scope="col">Speaker</th>
                    <th scope="col">Start time</th>
                    <th scope="col">End time</th>
                    <th scope="col">Duration</th>
                    <th scope="col">Close reason</th>
                  </tr>
                </thead>
                <tbody>
                  {model.segments.map((segment, index) => (
                    <tr
                      key={`${model.id}-${segment.startTime}-${segment.speakerKey}-${index}`}
                    >
                      <td>{segment.screenName}</td>
                      <td>{formatDateTime(segment.startTime)}</td>
                      <td>{formatDateTime(segment.endTime)}</td>
                      <td>{formatGapMs(segment.durationMs)}</td>
                      <td>{segment.closeReason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </details>
      ))}
    </div>
  );
}

function getStartCaptureButtonLabel(zoomState, captureStatus) {
  if (zoomState === "starting") {
    return "Starting...";
  }

  if (captureStatus === "active") {
    return "Capturing lesson";
  }

  if (captureStatus === "stopped") {
    return "Capture stopped";
  }

  return "Start live capture";
}

function formatWholePercentage(value) {
  return `${Math.round(Number(value))}%`;
}

function formatYesNo(value) {
  return value ? "yes" : "no";
}

function formatPercentage(value) {
  if (!Number.isFinite(Number(value))) {
    return "N/A";
  }

  return `${Number(value).toFixed(1)}%`;
}

function formatEventsPerMinute(value) {
  if (!Number.isFinite(Number(value))) {
    return "N/A";
  }

  return `${Number(value).toFixed(1)} events/min`;
}

function formatModelDisagreement(disagreement) {
  if (!disagreement || !Number.isFinite(Number(disagreement.spread))) {
    return "N/A";
  }

  return `${disagreement.screenName}: ${disagreement.spread.toFixed(1)} percentage points`;
}

function formatRoleLabel(role) {
  if (role === "teacher") {
    return "Teacher";
  }

  if (role === "student") {
    return "Student";
  }

  return "Unknown";
}

function formatCaptureStatus(status) {
  if (status === "active") {
    return "Capturing lesson";
  }

  if (status === "stopped") {
    return "Capture stopped";
  }

  return "Ready";
}

function getRoleColor(role) {
  if (role === "teacher") {
    return "#5f9f73";
  }

  if (role === "student") {
    return "#2f6f8f";
  }

  return "#a6734a";
}

function getCaptureWindowDurationMs({
  captureEndTime,
  captureStartTime,
  elapsedCaptureMs,
}) {
  if (captureStartTime === null) {
    return null;
  }

  if (captureEndTime !== null) {
    return captureEndTime - captureStartTime;
  }

  return elapsedCaptureMs;
}

function getEffectiveCaptureEndTime({
  captureEndTime,
  captureStartTime,
  elapsedCaptureMs,
}) {
  if (captureEndTime !== null) {
    return captureEndTime;
  }

  if (captureStartTime === null) {
    return null;
  }

  return captureStartTime + elapsedCaptureMs;
}

function createActiveSpeakerDiagnosticRows(events) {
  return [...events].reverse().map((event, index, chronologicalEvents) => {
    const previousEvent = chronologicalEvents[index - 1] || null;
    const currentSpeakerKey = getActiveSpeakerKey(event);
    const previousSpeakerKey = previousEvent
      ? getActiveSpeakerKey(previousEvent)
      : "";
    const gapMs = previousEvent
      ? event.browser_received_at - previousEvent.browser_received_at
      : null;

    return {
      event,
      eventNumber: index + 1,
      gapMs,
      sameSpeakerAsPrevious:
        Boolean(previousEvent) && currentSpeakerKey === previousSpeakerKey,
    };
  });
}

function summariseActiveSpeakerDiagnostics(rows) {
  const gaps = rows
    .map((row) => row.gapMs)
    .filter((gapMs) => Number.isFinite(gapMs) && gapMs >= 0);
  const sameSpeakerRepeatEvents = rows.filter(
    (row) => row.sameSpeakerAsPrevious,
  ).length;
  const speakerChangeEvents = rows.filter(
    (row) => row.eventNumber > 1 && !row.sameSpeakerAsPrevious,
  ).length;
  const totalGapMs = gaps.reduce((total, gapMs) => total + gapMs, 0);

  return {
    totalEvents: rows.length,
    averageGapMs: gaps.length === 0 ? null : totalGapMs / gaps.length,
    longestGapMs: gaps.length === 0 ? null : Math.max(...gaps),
    sameSpeakerRepeatEvents,
    speakerChangeEvents,
  };
}

function createDetectedParticipants(rows) {
  const participantsByKey = new Map();

  rows.forEach((row) => {
    const speakerKey = getActiveSpeakerKey(row.event);

    if (!speakerKey || participantsByKey.has(speakerKey)) {
      return;
    }

    participantsByKey.set(speakerKey, {
      speakerKey,
      screenName: row.event.screen_name || "Unknown participant",
    });
  });

  return Array.from(participantsByKey.values());
}

function createInferenceModelComparisons({ captureEndTime, rows }) {
  return INFERENCE_MODEL_DEFINITIONS.map((modelDefinition) => {
    const segments = createInferredSegments({
      captureEndTime,
      modelDefinition,
      rows,
    });
    const speakerSummaries = summariseInferredSegments(segments);
    const totalAttributedMs = segments.reduce(
      (total, segment) => total + segment.durationMs,
      0,
    );

    return {
      ...modelDefinition,
      segments,
      speakerSummaries,
      totalAttributedMs,
    };
  });
}

function createInferredSegments({ captureEndTime, modelDefinition, rows }) {
  if (modelDefinition.type === "final-cap") {
    return createFinalCapSegments({
      captureEndTime,
      finalCapMs: modelDefinition.finalCapMs,
      rows,
    });
  }

  return createTimeoutInferredSegments({
    captureEndTime,
    rows,
    timeoutMs: modelDefinition.timeoutMs,
  });
}

function createTimeoutInferredSegments({ captureEndTime, rows, timeoutMs }) {
  if (!Array.isArray(rows) || rows.length === 0 || captureEndTime === null) {
    return [];
  }

  const segments = [];
  let activeSegment = null;

  rows.forEach((row) => {
    const eventTime = row.event.browser_received_at;

    if (!Number.isFinite(Number(eventTime))) {
      return;
    }

    if (!activeSegment) {
      activeSegment = createOpenInferredSegment(row);
      return;
    }

    const sameSpeaker =
      getActiveSpeakerKey(row.event) === activeSegment.speakerKey;
    const timeoutTime =
      timeoutMs === null ? null : activeSegment.lastSeenTime + timeoutMs;

    if (sameSpeaker) {
      if (timeoutTime !== null && eventTime > timeoutTime) {
        segments.push(
          closeInferredSegment(activeSegment, timeoutTime, "timeout"),
        );
        activeSegment = createOpenInferredSegment(row);
        return;
      }

      activeSegment.lastSeenTime = eventTime;
      return;
    }

    if (timeoutTime !== null && eventTime > timeoutTime) {
      segments.push(closeInferredSegment(activeSegment, timeoutTime, "timeout"));
    } else {
      segments.push(
        closeInferredSegment(activeSegment, eventTime, "speaker changed"),
      );
    }

    activeSegment = createOpenInferredSegment(row);
  });

  if (activeSegment) {
    const timeoutTime =
      timeoutMs === null ? null : activeSegment.lastSeenTime + timeoutMs;

    if (timeoutTime !== null && captureEndTime > timeoutTime) {
      segments.push(closeInferredSegment(activeSegment, timeoutTime, "timeout"));
    } else {
      segments.push(
        closeInferredSegment(activeSegment, captureEndTime, "capture ended"),
      );
    }
  }

  return segments;
}

function createFinalCapSegments({ captureEndTime, finalCapMs, rows }) {
  if (!Array.isArray(rows) || rows.length === 0 || captureEndTime === null) {
    return [];
  }

  const segments = [];
  let activeSegment = null;

  rows.forEach((row) => {
    const eventTime = row.event.browser_received_at;

    if (!Number.isFinite(Number(eventTime))) {
      return;
    }

    if (!activeSegment) {
      activeSegment = createOpenInferredSegment(row);
      return;
    }

    if (getActiveSpeakerKey(row.event) === activeSegment.speakerKey) {
      activeSegment.lastSeenTime = eventTime;
      return;
    }

    segments.push(
      closeInferredSegment(activeSegment, eventTime, "speaker changed"),
    );
    activeSegment = createOpenInferredSegment(row);
  });

  if (activeSegment) {
    const cappedEndTime = Math.min(
      captureEndTime,
      activeSegment.lastSeenTime + finalCapMs,
    );
    const closeReason =
      cappedEndTime < captureEndTime ? "timeout" : "capture ended";

    segments.push(closeInferredSegment(activeSegment, cappedEndTime, closeReason));
  }

  return segments;
}

function createOpenInferredSegment(row) {
  return {
    speakerKey: getActiveSpeakerKey(row.event),
    screenName: row.event.screen_name || "Unknown participant",
    startTime: row.event.browser_received_at,
    lastSeenTime: row.event.browser_received_at,
  };
}

function closeInferredSegment(segment, endTime, closeReason) {
  const safeEndTime = Math.max(segment.startTime, endTime);

  return {
    speakerKey: segment.speakerKey,
    screenName: segment.screenName,
    startTime: segment.startTime,
    endTime: safeEndTime,
    durationMs: safeEndTime - segment.startTime,
    closeReason,
  };
}

function summariseInferredSegments(segments) {
  const totalsBySpeaker = new Map();
  const totalAttributedMs = segments.reduce(
    (total, segment) => total + segment.durationMs,
    0,
  );

  segments.forEach((segment) => {
    if (!totalsBySpeaker.has(segment.speakerKey)) {
      totalsBySpeaker.set(segment.speakerKey, {
        speakerKey: segment.speakerKey,
        screenName: segment.screenName,
        durationMs: 0,
      });
    }

    const summary = totalsBySpeaker.get(segment.speakerKey);
    summary.durationMs += segment.durationMs;
  });

  return Array.from(totalsBySpeaker.values())
    .map((summary) => ({
      ...summary,
      share:
        totalAttributedMs === 0
          ? 0
          : (summary.durationMs / totalAttributedMs) * 100,
    }))
    .sort(
      (firstSpeaker, secondSpeaker) =>
        secondSpeaker.durationMs - firstSpeaker.durationMs,
    );
}

function getParticipantRole(participant, roleMap) {
  return roleMap[participant.speakerKey] || getDefaultParticipantRole(participant);
}

function getSpeakerRole(speaker, roleMap) {
  return roleMap[speaker.speakerKey] || getDefaultParticipantRole(speaker);
}

function getDefaultParticipantRole(participant) {
  const screenName = String(participant.screenName || "").trim().toLowerCase();

  if (!screenName || screenName === "unknown participant") {
    return "unknown";
  }

  if (screenName === "demo teacher" || screenName === "teacher") {
    return "teacher";
  }

  return "student";
}

function summariseRoleBalance(speakers, totalAttributedMs) {
  const totalsByRole = new Map();

  speakers.forEach((speaker) => {
    totalsByRole.set(
      speaker.role,
      (totalsByRole.get(speaker.role) || 0) + speaker.durationMs,
    );
  });

  return Array.from(totalsByRole.entries())
    .filter(([, durationMs]) => durationMs > 0)
    .map(([role, durationMs]) => ({
      role,
      durationMs,
      share:
        totalAttributedMs === 0 ? 0 : (durationMs / totalAttributedMs) * 100,
    }))
    .sort(compareRoleTotals);
}

function createRoleChartSegments(roleTotals) {
  const circumference = 2 * Math.PI * 42;
  let offset = 0;

  return roleTotals.map((roleTotal) => {
    const length = (roleTotal.share / 100) * circumference;
    const segment = {
      length,
      offset: -offset,
      remaining: circumference - length,
      role: roleTotal.role,
      share: roleTotal.share,
    };

    offset += length;
    return segment;
  });
}

function compareRoleTotals(firstRoleTotal, secondRoleTotal) {
  return (
    getRoleSortIndex(firstRoleTotal.role) -
    getRoleSortIndex(secondRoleTotal.role)
  );
}

function getRoleSortIndex(role) {
  return ROLE_OPTIONS.indexOf(role) === -1
    ? ROLE_OPTIONS.length
    : ROLE_OPTIONS.indexOf(role);
}

function createEstimateQualityDiagnostics({
  captureEndTime,
  captureWindowDurationMs,
  modelComparisons,
  rows,
}) {
  const globalGaps = rows
    .map((row) => row.gapMs)
    .filter((gapMs) => Number.isFinite(gapMs) && gapMs >= 0);
  const sameSpeakerGaps = rows
    .filter((row) => row.sameSpeakerAsPrevious)
    .map((row) => row.gapMs)
    .filter((gapMs) => Number.isFinite(gapMs) && gapMs >= 0);
  const speakerChangeCount = rows.filter(
    (row) => row.eventNumber > 1 && !row.sameSpeakerAsPrevious,
  ).length;
  const finalOpenTailGapMs = getFinalOpenTailGapMs({
    captureEndTime,
    rows,
  });
  const topSpeakerModelDisagreement =
    calculateTopSpeakerModelDisagreement(modelComparisons);
  const eventDensityPerMinute =
    Number.isFinite(Number(captureWindowDurationMs)) && captureWindowDurationMs > 0
      ? rows.length / (captureWindowDurationMs / 60000)
      : null;
  const longestGlobalGapMs =
    globalGaps.length === 0 ? null : Math.max(...globalGaps);
  const longestSameSpeakerGapMs =
    sameSpeakerGaps.length === 0 ? null : Math.max(...sameSpeakerGaps);
  const quality = getEstimateQualityLabel({
    eventCount: rows.length,
    finalOpenTailGapMs,
    longestSameSpeakerGapMs,
    modelDisagreementPercentagePoints: topSpeakerModelDisagreement?.spread,
    speakerChangeCount,
  });

  return {
    eventDensityPerMinute,
    finalOpenTailGapMs,
    label: quality.label,
    longestGlobalGapMs,
    longestSameSpeakerGapMs,
    reason: quality.reason,
    speakerChangeCount,
    topSpeakerModelDisagreement,
  };
}

function getFinalOpenTailGapMs({ captureEndTime, rows }) {
  if (
    rows.length === 0 ||
    !Number.isFinite(Number(captureEndTime))
  ) {
    return null;
  }

  const finalEventTime = rows[rows.length - 1].event.browser_received_at;

  if (!Number.isFinite(Number(finalEventTime))) {
    return null;
  }

  return Math.max(0, captureEndTime - finalEventTime);
}

function calculateTopSpeakerModelDisagreement(modelComparisons) {
  const comparisonModels = modelComparisons.filter((model) =>
    QUALITY_MODEL_IDS.includes(model.id),
  );
  const speakerSharesByKey = new Map();
  const speakerNamesByKey = new Map();

  comparisonModels.forEach((model) => {
    model.speakerSummaries.forEach((speaker) => {
      if (!speakerSharesByKey.has(speaker.speakerKey)) {
        speakerSharesByKey.set(speaker.speakerKey, new Map());
      }

      speakerNamesByKey.set(speaker.speakerKey, speaker.screenName);
      speakerSharesByKey.get(speaker.speakerKey).set(model.id, speaker.share);
    });
  });

  if (speakerSharesByKey.size === 0) {
    return null;
  }

  let topSpeaker = null;

  speakerSharesByKey.forEach((shareByModel, speakerKey) => {
    const shares = QUALITY_MODEL_IDS.map((modelId) => shareByModel.get(modelId) || 0);
    const averageShare =
      shares.reduce((total, share) => total + share, 0) / QUALITY_MODEL_IDS.length;

    if (!topSpeaker || averageShare > topSpeaker.averageShare) {
      topSpeaker = {
        averageShare,
        shares,
        speakerKey,
      };
    }
  });

  if (!topSpeaker) {
    return null;
  }

  return {
    screenName: speakerNamesByKey.get(topSpeaker.speakerKey) || "Unknown participant",
    speakerKey: topSpeaker.speakerKey,
    spread: Math.max(...topSpeaker.shares) - Math.min(...topSpeaker.shares),
  };
}

function getEstimateQualityLabel({
  eventCount,
  finalOpenTailGapMs,
  longestSameSpeakerGapMs,
  modelDisagreementPercentagePoints,
  speakerChangeCount,
}) {
  const hasHighDisagreement =
    Number.isFinite(Number(modelDisagreementPercentagePoints)) &&
    modelDisagreementPercentagePoints > 25;
  const hasLowOpenTail =
    Number.isFinite(Number(finalOpenTailGapMs)) &&
    finalOpenTailGapMs > 15000 &&
    speakerChangeCount === 0;
  const hasLongSameSpeakerGap =
    Number.isFinite(Number(longestSameSpeakerGapMs)) &&
    longestSameSpeakerGapMs > 10000;
  const hasHighQualityPattern =
    speakerChangeCount > 0 &&
    Number.isFinite(Number(modelDisagreementPercentagePoints)) &&
    modelDisagreementPercentagePoints < 10 &&
    Number.isFinite(Number(finalOpenTailGapMs)) &&
    finalOpenTailGapMs < 10000;

  if (eventCount === 0) {
    return {
      label: "Low",
      reason: "Low: no active-speaker events were captured.",
    };
  }

  if (hasHighDisagreement) {
    return {
      label: "Low",
      reason:
        "Low: model disagreement is greater than 25 percentage points.",
    };
  }

  if (hasLowOpenTail) {
    return {
      label: "Low",
      reason:
        "Low: the final open-tail gap is longer than 15 seconds and no speaker changes were detected.",
    };
  }

  if (hasLongSameSpeakerGap) {
    return {
      label: "Medium",
      reason:
        "Medium: events were captured, but same-speaker event gaps were long.",
    };
  }

  if (hasHighQualityPattern) {
    return {
      label: "High",
      reason:
        "High: speaker changes were detected, model disagreement was low, and the final open-tail gap was short.",
    };
  }

  return {
    label: "Medium",
    reason:
      "Medium: active-speaker events were captured, but the evidence is not strong enough for a high estimate-quality label.",
  };
}

function getActiveSpeakerKey(event) {
  return event.participant_uuid || event.participant_id || event.screen_name;
}

function formatBrowserReceivedTime(timestamp) {
  return formatDateTime(timestamp);
}

function formatDateTime(timestamp) {
  if (!Number.isFinite(Number(timestamp))) {
    return "N/A";
  }

  return new Date(timestamp).toLocaleTimeString();
}

function formatGapMs(gapMs) {
  if (!Number.isFinite(Number(gapMs))) {
    return "N/A";
  }

  return `${(Number(gapMs) / 1000).toFixed(1)}s`;
}

export default App;
