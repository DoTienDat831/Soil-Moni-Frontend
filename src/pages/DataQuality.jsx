import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router";
import Icon from "../components/Icon";
import { Intro, PageFooter } from "../components/Shared";
import {
  createQualityRule,
  deleteQualityRule,
  exportAuditLogCsv,
  getDataAuditLogs,
  getDataIssues,
  getDataQualityOverview,
  getQualityRules,
  resolveDataIssue,
  runDataQualityCheck,
  updateQualityRule,
} from "../services/dataQuality";
import "../styles/data-quality.css";
import "../styles/experiments.css";

const UUID_PATTERN = /^[\da-f-]{36}$/i;

const BLANK_RULE = {
  name: "",
  description: "",
  ruleType: "RANGE",
  sensorType: "",
  minValue: "",
  maxValue: "",
  maxDelta: "",
  windowMinutes: "",
  actionOnFail: "FLAG",
};

function buildTrendSvg(trend) {
  if (!Array.isArray(trend) || trend.length === 0) return null;
  const toY = (pct) => {
    const clamped = Math.max(85, Math.min(100, Number(pct)));
    const ratio = (clamped - 85) / 15;
    return Number((101 - ratio * 93).toFixed(1));
  };
  if (trend.length === 1) {
    const y = toY(trend[0].validPct);
    return {
      points: `0,${y} 520,${y}`,
      endY: y,
      latestPct: Number(trend[0].validPct).toFixed(1),
      delta: "0.0",
      labels: [new Date(trend[0].checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })],
    };
  }
  const stepX = 520 / (trend.length - 1);
  const coords = trend.map((c, idx) => ({
    x: Number((idx * stepX).toFixed(1)),
    y: toY(c.validPct),
  }));
  const first = Number(trend[0].validPct);
  const last = Number(trend[trend.length - 1].validPct);
  const diff = (last - first).toFixed(1);
  const labelIndices = [0, 0.33, 0.66, 1].map((r) => Math.min(trend.length - 1, Math.round(r * (trend.length - 1))));
  const labels = labelIndices.map((idx) => new Date(trend[idx].checkedAt).toLocaleDateString([], { month: "short", day: "numeric" }));
  return {
    points: coords.map((c) => `${c.x},${c.y}`).join(" "),
    endY: coords[coords.length - 1].y,
    latestPct: last.toFixed(1),
    delta: Number(diff) >= 0 ? `+${diff}` : diff,
    labels,
  };
}

function QualityTrend({ trend, days, onDaysChange }) {
  const svg = buildTrendSvg(trend);
  const points = svg?.points || "0,73 130,62 260,57 390,47 520,34";
  const endY = svg?.endY ?? 34;

  return (
    <section className="panel dq-trend-panel">
      <div className="dq-panel-heading">
        <div>
          <span className="dq-eyebrow">DATA HEALTH TREND</span>
          <h3>Valid readings over time</h3>
        </div>
        <select aria-label="Select data quality period" value={days} onChange={(e) => onDaysChange(Number(e.target.value))}>
          <option value={7}>7 days</option>
          <option value={30}>30 days</option>
          <option value={90}>90 days</option>
        </select>
      </div>
      <div className="dq-trend-summary">
        <strong>{svg?.latestPct ?? "100.0"}%</strong>
        <span>valid data</span>
        <b>{svg ? `${svg.delta}%` : "—"}</b>
      </div>
      <div className="dq-chart-wrap">
        <div className="dq-chart-axis"><span>100%</span><span>95%</span><span>90%</span><span>85%</span></div>
        <svg viewBox="0 0 520 112" preserveAspectRatio="none" role="img" aria-label="Valid data percentage trend">
          <defs>
            <linearGradient id="dq-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#5c9a70" stopOpacity=".2" />
              <stop offset="100%" stopColor="#5c9a70" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[8, 39, 70, 101].map((y) => <line key={y} x1="0" x2="520" y1={y} y2={y} className="dq-chart-grid" />)}
          <polyline points={`${points} 520,101 0,101`} className="dq-chart-area" />
          <polyline points={points} className="dq-chart-line" />
          <circle cx="520" cy={endY} r="4" className="dq-chart-point" />
        </svg>
      </div>
      <div className="dq-chart-labels">
        {(svg?.labels || ["No checks yet"]).map((label, idx) => <span key={`${label}-${idx}`}>{label}</span>)}
      </div>
      <div className="dq-trend-legend">
        <span><i />Valid</span>
        <span><i />Target ≥ 95%</span>
      </div>
    </section>
  );
}

export default function DataQuality() {
  const { gardenId } = useParams();
  const [days, setDays] = useState(7);
  const [overview, setOverview] = useState(null);
  const [rules, setRules] = useState([]);
  const [issues, setIssues] = useState([]);
  const [auditRows, setAuditRows] = useState([]);
  const [query, setQuery] = useState("");
  const [auditFilter, setAuditFilter] = useState("All events");
  const [showAll, setShowAll] = useState(false);
  const [showRuleForm, setShowRuleForm] = useState(false);
  const [ruleForm, setRuleForm] = useState(BLANK_RULE);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const garden = useMemo(() => {
    try {
      const value = JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null");
      return value && (!gardenId || value.id === gardenId) ? value : null;
    } catch {
      return null;
    }
  }, [gardenId]);

  const siteId = (gardenId && UUID_PATTERN.test(gardenId))
    ? gardenId
    : (garden?.id && UUID_PATTERN.test(garden.id) ? garden.id : null);

  const loadAll = useCallback(async () => {
    if (!siteId) return;
    setError("");
    try {
      const [ov, ruleRows, issueRows, auditList] = await Promise.all([
        getDataQualityOverview(siteId, days),
        getQualityRules(siteId),
        getDataIssues(siteId, "OPEN"),
        getDataAuditLogs(siteId, query, auditFilter),
      ]);
      setOverview(ov);
      setRules(Array.isArray(ruleRows) ? ruleRows : []);
      setIssues(Array.isArray(issueRows) ? issueRows : []);
      setAuditRows(Array.isArray(auditList) ? auditList : []);
    } catch (err) {
      setError(err.message || "Could not load data quality metrics.");
    }
  }, [siteId, days, query, auditFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function flashNotice(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3500);
  }

  async function handleRunCheck() {
    if (!siteId) return;
    setBusy(true);
    setError("");
    try {
      const check = await runDataQualityCheck(siteId);
      await loadAll();
      flashNotice(`QC check complete: ${check.totalReadings} readings · ${check.validPct}% valid.`);
    } catch (err) {
      setError(err.message || "Could not run QC check.");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleRule(rule) {
    setBusy(true);
    setError("");
    try {
      await updateQualityRule(rule.ruleId, { enabled: !rule.enabled });
      await loadAll();
      flashNotice(`${rule.ruleCode} ${!rule.enabled ? "activated" : "paused"}.`);
    } catch (err) {
      setError(err.message || "Could not update rule.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateRule(event) {
    event.preventDefault();
    if (!siteId) return;
    setBusy(true);
    setError("");
    try {
      await createQualityRule(siteId, {
        name: ruleForm.name.trim(),
        description: ruleForm.description.trim() || null,
        ruleType: ruleForm.ruleType,
        sensorType: ruleForm.sensorType || null,
        minValue: ruleForm.minValue === "" ? null : Number(ruleForm.minValue),
        maxValue: ruleForm.maxValue === "" ? null : Number(ruleForm.maxValue),
        maxDelta: ruleForm.maxDelta === "" ? null : Number(ruleForm.maxDelta),
        windowMinutes: ruleForm.windowMinutes === "" ? null : Number(ruleForm.windowMinutes),
        actionOnFail: ruleForm.actionOnFail,
        enabled: true,
      });
      setRuleForm(BLANK_RULE);
      setShowRuleForm(false);
      await loadAll();
      flashNotice("QC rule created.");
    } catch (err) {
      setError(err.message || "Could not create QC rule.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteRule(ruleId) {
    setBusy(true);
    setError("");
    try {
      await deleteQualityRule(ruleId);
      await loadAll();
      flashNotice("QC rule deleted.");
    } catch (err) {
      setError(err.message || "Could not delete rule.");
    } finally {
      setBusy(false);
    }
  }

  async function handleResolveIssue(issueId, status) {
    setBusy(true);
    setError("");
    try {
      await resolveDataIssue(issueId, { status, resolutionNote: status === "RESOLVED" ? "Verified by operator" : "Ignored by operator" });
      await loadAll();
      flashNotice(`Issue marked ${status.toLowerCase()}.`);
    } catch (err) {
      setError(err.message || "Could not update issue.");
    } finally {
      setBusy(false);
    }
  }

  async function handleExportAudit() {
    if (!siteId) return;
    setError("");
    try {
      await exportAuditLogCsv(siteId);
      flashNotice("Audit log exported as CSV.");
    } catch (err) {
      setError(err.message || "Could not export audit log.");
    }
  }

  const latest = overview?.latestCheck;
  const total = latest?.totalReadings || 0;
  const validPct = latest ? Number(latest.validPct) : 100;
  const missingPct = total > 0 ? ((latest.missingCount * 100) / total).toFixed(1) : "0.0";
  const dupPct = total > 0 ? ((latest.duplicateCount * 100) / total).toFixed(1) : "0.0";
  const outlierPct = total > 0 ? ((latest.outlierCount * 100) / total).toFixed(1) : "0.0";

  return (
    <div className="data-quality-page">
      <Intro
        title="Data Quality & Audit"
        subtitle={`Data validation, QC rules and traceable activity${garden?.name ? ` · ${garden.name}` : ""}.`}
        right={overview ? `${overview.openIssueCount} open issues` : "Monitoring active"}
      />

      <div className="dq-heading-row">
        <div>
          <span className="dq-eyebrow">TRUSTED FIELD DATA</span>
          <h2>Know what’s reliable. Track every change.</h2>
          <p>Review incoming data quality, validation rules, open issues and the audit history.</p>
        </div>
        <div className="exp-row">
          <button type="button" className="exp-btn exp-btn-primary" onClick={handleRunCheck} disabled={busy || !siteId}>
            <Icon name="refresh" size={15} /> {busy ? "Running…" : "Run QC check"}
          </button>
          <button type="button" className="dq-export-button" onClick={handleExportAudit} disabled={!siteId}>
            <Icon name="arrow" size={15} /> Export audit log
          </button>
        </div>
      </div>

      {notice && <div className="dq-inline-notice" role="status"><Icon name="checkCircle" size={14} /> {notice}</div>}
      {error && <div className="garden-api-error" role="alert">{error}</div>}

      <div className="dq-kpi-grid">
        <article className="panel dq-kpi dq-kpi-valid">
          <span className="dq-kpi-icon"><Icon name="checkCircle" size={18} /></span>
          <span>Valid readings</span>
          <strong>{validPct.toFixed(1)}<small>%</small></strong>
          <small className="dq-kpi-foot">{latest?.passedCount ?? 0} of {total} readings</small>
          <div className="dq-kpi-bar"><i style={{ width: `${Math.min(100, validPct)}%` }} /></div>
        </article>
        <article className="panel dq-kpi dq-kpi-missing">
          <span className="dq-kpi-icon"><Icon name="radio" size={18} /></span>
          <span>Missing / silent nodes</span>
          <strong>{missingPct}<small>%</small></strong>
          <small className="dq-kpi-foot">{latest?.missingCount ?? 0} silent active nodes</small>
          <div className="dq-kpi-bar"><i /></div>
        </article>
        <article className="panel dq-kpi dq-kpi-duplicate">
          <span className="dq-kpi-icon"><Icon name="refresh" size={18} /></span>
          <span>Duplicates</span>
          <strong>{dupPct}<small>%</small></strong>
          <small className="dq-kpi-foot">{latest?.duplicateCount ?? 0} duplicate timestamps</small>
          <div className="dq-kpi-bar"><i /></div>
        </article>
        <article className="panel dq-kpi dq-kpi-outlier">
          <span className="dq-kpi-icon"><Icon name="info" size={18} /></span>
          <span>Outliers flagged</span>
          <strong>{outlierPct}<small>%</small></strong>
          <small className="dq-kpi-foot">{latest?.outlierCount ?? 0} readings · {overview?.openIssueCount ?? 0} open issues</small>
          <div className="dq-kpi-bar"><i /></div>
        </article>
      </div>

      <div className="dq-top-grid">
        <QualityTrend trend={overview?.trend} days={days} onDaysChange={setDays} />
        <section className="panel dq-quality-summary">
          <div className="dq-panel-heading">
            <div><span className="dq-eyebrow">VALIDATION SUMMARY</span><h3>Latest QC batch</h3></div>
            <span className="dq-live-tag"><i /> Live</span>
          </div>
          <div className="dq-summary-ring-wrap">
            <div className="dq-summary-ring"><div><strong>{Math.round(validPct)}</strong><small>/100</small></div></div>
            <div>
              <span className="dq-score-pill"><i />{validPct >= 95 ? "Good quality" : "Review recommended"}</span>
              <p>{validPct >= 95 ? "Data is above the 95% quality target." : "Some readings were flagged or rejected."}</p>
              <small>{latest?.checkedAt ? `Validated ${new Date(latest.checkedAt).toLocaleTimeString()}` : "Not run yet"}</small>
            </div>
          </div>
          <div className="dq-validation-counts">
            <div><span>Passed</span><strong>{latest?.passedCount ?? 0}</strong><i /></div>
            <div><span>Flagged</span><strong>{latest?.flaggedCount ?? 0}</strong><i /></div>
            <div><span>Rejected</span><strong>{latest?.rejectedCount ?? 0}</strong><i /></div>
          </div>
          <div className="dq-validation-foot">
            <span>Active rules</span>
            <strong>{overview?.activeRuleCount ?? 0} of {overview?.totalRuleCount ?? rules.length}</strong>
          </div>
        </section>
      </div>

      <section className="panel dq-rules-panel">
        <div className="dq-panel-heading">
          <div>
            <span className="dq-eyebrow">AUTOMATED VALIDATION</span>
            <h3>QC rules</h3>
            <p>Rules applied to incoming sensor readings during validation checks.</p>
          </div>
          <button type="button" className="dq-add-rule" onClick={() => setShowRuleForm((v) => !v)} disabled={!siteId}>
            <Icon name="plus" size={14} /> {showRuleForm ? "Close" : "Add rule"}
          </button>
        </div>

        {showRuleForm && (
          <form className="exp-form-grid" style={{ marginTop: "12px" }} onSubmit={handleCreateRule}>
            <label className="exp-field">
              Rule name
              <input className="exp-input" required placeholder="e.g. EC ceiling check" value={ruleForm.name} onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })} />
            </label>
            <label className="exp-field">
              Rule type
              <select className="exp-select" value={ruleForm.ruleType} onChange={(e) => setRuleForm({ ...ruleForm, ruleType: e.target.value })}>
                <option value="RANGE">Range (min/max)</option>
                <option value="RATE_OF_CHANGE">Rate of change</option>
                <option value="DRIFT">Drift</option>
                <option value="DUPLICATE">Duplicate</option>
                <option value="MISSING_GAP">Missing gap</option>
              </select>
            </label>
            <label className="exp-field">
              Sensor type
              <select className="exp-select" value={ruleForm.sensorType} onChange={(e) => setRuleForm({ ...ruleForm, sensorType: e.target.value })}>
                <option value="">All sensors</option>
                <option value="SOIL_PH">SOIL_PH</option>
                <option value="SOIL_MOISTURE">SOIL_MOISTURE</option>
                <option value="SOIL_EC">SOIL_EC</option>
                <option value="SOIL_N">SOIL_N</option>
                <option value="SOIL_P">SOIL_P</option>
                <option value="SOIL_K">SOIL_K</option>
                <option value="SOIL_TEMPERATURE">SOIL_TEMPERATURE</option>
              </select>
            </label>
            <label className="exp-field">
              Min value
              <input className="exp-input" type="number" step="0.01" value={ruleForm.minValue} onChange={(e) => setRuleForm({ ...ruleForm, minValue: e.target.value })} />
            </label>
            <label className="exp-field">
              Max value
              <input className="exp-input" type="number" step="0.01" value={ruleForm.maxValue} onChange={(e) => setRuleForm({ ...ruleForm, maxValue: e.target.value })} />
            </label>
            <label className="exp-field">
              Max delta
              <input className="exp-input" type="number" step="0.01" value={ruleForm.maxDelta} onChange={(e) => setRuleForm({ ...ruleForm, maxDelta: e.target.value })} />
            </label>
            <label className="exp-field">
              Action on fail
              <select className="exp-select" value={ruleForm.actionOnFail} onChange={(e) => setRuleForm({ ...ruleForm, actionOnFail: e.target.value })}>
                <option value="FLAG">Flag as suspect</option>
                <option value="REJECT">Reject reading</option>
              </select>
            </label>
            <div className="exp-row">
              <button type="submit" className="exp-btn exp-btn-primary" disabled={busy}>Save rule</button>
            </div>
          </form>
        )}

        <div className="dq-rules-list">
          {rules.map((rule) => (
            <article className="dq-rule-row" key={rule.ruleId}>
              <span className="dq-rule-icon"><Icon name="settings" size={16} /></span>
              <div className="dq-rule-main">
                <div><strong>{rule.name}</strong><span>{rule.ruleCode}</span></div>
                <p>{rule.description || `${rule.ruleType} rule`}</p>
                <small>
                  {rule.sensorType || "All sensors"} · {rule.actionOnFail} · Updated {new Date(rule.updatedAt).toLocaleDateString()}
                </small>
              </div>
              <button
                type="button"
                className={`dq-toggle ${rule.enabled ? "active" : ""}`}
                role="switch"
                aria-checked={rule.enabled}
                aria-label={`${rule.enabled ? "Pause" : "Activate"} ${rule.name}`}
                onClick={() => handleToggleRule(rule)}
                disabled={busy}
              >
                <i />
              </button>
              <span className={`dq-rule-status ${rule.enabled ? "rule-active" : "rule-paused"}`}>
                {rule.enabled ? "Active" : "Paused"}
              </span>
              <button type="button" className="exp-btn exp-btn-danger" style={{ height: "30px", padding: "0 8px" }} onClick={() => handleDeleteRule(rule.ruleId)} disabled={busy}>
                ×
              </button>
            </article>
          ))}
        </div>
      </section>

      <section className="panel exp-section" style={{ marginTop: "14px" }}>
        <div className="exp-section-head">
          <div>
            <span className="exp-eyebrow">OPEN ANOMALIES</span>
            <h3>Open data issues ({issues.length})</h3>
          </div>
        </div>
        <div className="exp-card-list">
          {issues.map((issue) => (
            <div className="exp-item-card" key={issue.issueId}>
              <div className="exp-item-main">
                <strong>[{issue.issueType}] {issue.summary}</strong>
                <span>
                  {issue.ruleCode ? `${issue.ruleCode} · ` : ""}
                  Observed: {issue.observedValue || "—"} · Expected: {issue.expectedRange || "—"} · {new Date(issue.detectedAt).toLocaleString()}
                </span>
              </div>
              <div className="exp-row">
                <span className="exp-pill">{issue.severity}</span>
                <button type="button" className="exp-btn exp-btn-primary" onClick={() => handleResolveIssue(issue.issueId, "RESOLVED")} disabled={busy}>Resolve</button>
                <button type="button" className="exp-btn" onClick={() => handleResolveIssue(issue.issueId, "IGNORED")} disabled={busy}>Ignore</button>
              </div>
            </div>
          ))}
          {issues.length === 0 && (
            <div className="exp-empty">No open data issues. Click "Run QC check" to scan recent readings.</div>
          )}
        </div>
      </section>

      <section className="panel dq-audit-panel">
        <div className="dq-panel-heading">
          <div>
            <span className="dq-eyebrow">TRACEABLE ACTIVITY</span>
            <h3>Audit trail</h3>
            <p>System events, quality flags, rule edits and issue resolutions.</p>
          </div>
          <div className="dq-audit-controls">
            <label className="dq-audit-search">
              <Icon name="search" size={14} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search audit trail" aria-label="Search audit trail" />
            </label>
            <select aria-label="Filter audit events" value={auditFilter} onChange={(e) => setAuditFilter(e.target.value)}>
              <option>All events</option>
              <option>Issues only</option>
              <option>QC engine</option>
            </select>
          </div>
        </div>
        <div className="dq-audit-table-wrap">
          <table className="dq-audit-table">
            <thead>
              <tr><th>Event</th><th>Actor</th><th>Target / lineage</th><th>Result</th></tr>
            </thead>
            <tbody>
              {auditRows.slice(0, showAll ? undefined : 8).map((row, index) => (
                <tr key={row.auditId}>
                  <td>
                    <span className={`dq-audit-event-icon audit-tone-${index % 4}`}>
                      <Icon name={row.actorType === "USER" ? "settings" : "info"} size={14} />
                    </span>
                    <div>
                      <strong>{row.action}</strong>
                      <small>{new Date(row.occurredAt).toLocaleString()}</small>
                    </div>
                  </td>
                  <td>{row.actorName}</td>
                  <td>
                    {row.targetSummary}
                    {(row.beforeValue || row.afterValue) && (
                      <small style={{ display: "block", color: "#6c7d73" }}>
                        {row.beforeValue || "—"} → {row.afterValue || "—"}
                      </small>
                    )}
                  </td>
                  <td>
                    <span className={`dq-event-result result-${String(row.resultLabel || "logged").toLowerCase()}`}>
                      <i />{row.resultLabel}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {auditRows.length === 0 && <div className="dq-empty">No audit events match this search.</div>}
        </div>
        <div className="dq-audit-footer">
          <span>Showing {Math.min(showAll ? auditRows.length : 8, auditRows.length)} of {auditRows.length} events</span>
          <button type="button" onClick={() => setShowAll((value) => !value)}>
            {showAll ? "Show less" : "View all events"} <Icon name="arrow" size={13} />
          </button>
        </div>
      </section>
      <PageFooter />
    </div>
  );
}
