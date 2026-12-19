import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router";
import Icon from "../components/Icon";
import { Intro } from "../components/Shared";
import { useLanguage } from "../i18n/LanguageContext";
import {
  createQualityRule,
  deleteQualityRule,
  exportAuditLogCsv,
  getDataAuditLogs,
  getDataIssues,
  getDataQualityOverview,
  getQualityRules,
  resolveAllDataIssues,
  resolveDataIssue,
  runDataQualityCheck,
  updateQualityRule,
} from "../services/dataQuality";
import "../styles/data-quality.css";
import "../styles/experiments.css";

const UUID_PATTERN = /^[\da-f-]{36}$/i;

function formatCleanNumbers(text) {
  if (!text) return "";
  return String(text).replace(/(\d+)\.(\d+)/g, (_, intPart, decPart) => {
    const trimmed = decPart.slice(0, 2).replace(/0+$/, "");
    return trimmed ? `${intPart}.${trimmed}` : intPart;
  });
}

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

function QualityTrend({ trend, days, onDaysChange, tx }) {
  const svg = buildTrendSvg(trend);
  const points = svg?.points || "0,73 130,62 260,57 390,47 520,34";
  const endY = svg?.endY ?? 34;

  return (
    <section className="panel dq-trend-panel">
      <div className="dq-panel-heading">
        <h3>{tx("Tỷ lệ hợp lệ theo thời gian", "Valid readings over time")}</h3>
        <select value={days} onChange={(e) => onDaysChange(Number(e.target.value))}>
          <option value={7}>{tx("7 ngày", "7 days")}</option>
          <option value={30}>{tx("30 ngày", "30 days")}</option>
          <option value={90}>{tx("90 ngày", "90 days")}</option>
        </select>
      </div>
      <div className="dq-trend-summary">
        <strong>{svg?.latestPct ?? "100.0"}%</strong>
        <span>{tx("hợp lệ", "valid")}</span>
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
  const { t, tx } = useLanguage();
  const [days, setDays] = useState(7);
  const [overview, setOverview] = useState(null);
  const [rules, setRules] = useState([]);
  const [issues, setIssues] = useState([]);
  const [auditRows, setAuditRows] = useState([]);
  const [query, setQuery] = useState("");
  const [auditFilter, setAuditFilter] = useState("All events");
  const [showAll, setShowAll] = useState(false);
  const [showAllIssues, setShowAllIssues] = useState(false);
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

  async function handleResolveAllIssues(status) {
    if (!siteId || issues.length === 0) return;
    setBusy(true);
    setError("");
    try {
      const res = await resolveAllDataIssues(siteId, {
        status,
        resolutionNote: status === "RESOLVED" ? "Bulk verified by operator" : "Bulk ignored by operator",
      });
      await loadAll();
      const count = res?.updatedCount ?? issues.length;
      flashNotice(
        status === "RESOLVED"
          ? tx(`Đã xử lý ${count} lỗi dữ liệu.`, `Resolved ${count} open issues.`)
          : tx(`Đã bỏ qua ${count} lỗi dữ liệu.`, `Ignored ${count} open issues.`)
      );
    } catch (err) {
      setError(err.message || "Could not update issues.");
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
  const missingCount = latest?.missingCount ?? 0;
  const dupPct = total > 0 ? ((latest.duplicateCount * 100) / total).toFixed(1) : "0.0";
  const outlierPct = total > 0 ? ((latest.outlierCount * 100) / total).toFixed(1) : "0.0";

  return (
    <div className="data-quality-page">
      <Intro right={overview ? `${overview.openIssueCount}` : null} />

      <div className="dq-heading-row">
        <div />
        <div className="exp-row">
          <button type="button" className="exp-btn exp-btn-primary" onClick={handleRunCheck} disabled={busy || !siteId}>
            <Icon name="refresh" size={15} /> {busy ? tx("Đang chạy...", "Running...") : tx("Chạy QC", "Run QC")}
          </button>
          <button type="button" className="dq-export-button" onClick={handleExportAudit} disabled={!siteId}>
            <Icon name="arrow" size={15} /> {tx("Xuất Audit CSV", "Export CSV")}
          </button>
        </div>
      </div>

      {notice && <div className="dq-inline-notice" role="status"><Icon name="checkCircle" size={14} /> {notice}</div>}
      {error && <div className="garden-api-error" role="alert">{error}</div>}

      <div className="dq-kpi-grid">
        <article className="panel dq-kpi dq-kpi-valid">
          <span className="dq-kpi-icon"><Icon name="checkCircle" size={18} /></span>
          <span>{tx("Hợp lệ", "Valid")}</span>
          <strong>{validPct.toFixed(1)}<small>%</small></strong>
          <div className="dq-kpi-bar"><i style={{ width: `${Math.min(100, validPct)}%` }} /></div>
        </article>
        <article className="panel dq-kpi dq-kpi-missing">
          <span className="dq-kpi-icon"><Icon name="radio" size={18} /></span>
          <span>{tx("Thiếu dữ liệu", "Missing")}</span>
          <strong>{missingCount}<small> {tx("thiết bị", "nodes")}</small></strong>
          <div className="dq-kpi-bar"><i style={{ width: `${Math.min(100, missingCount * 25)}%` }} /></div>
        </article>
        <article className="panel dq-kpi dq-kpi-duplicate">
          <span className="dq-kpi-icon"><Icon name="refresh" size={18} /></span>
          <span>{tx("Trùng lặp", "Duplicates")}</span>
          <strong>{dupPct}<small>%</small></strong>
          <div className="dq-kpi-bar"><i style={{ width: `${Math.min(100, Number(dupPct))}%` }} /></div>
        </article>
        <article className="panel dq-kpi dq-kpi-outlier">
          <span className="dq-kpi-icon"><Icon name="info" size={18} /></span>
          <span>{tx("Ngoại lệ", "Outliers")}</span>
          <strong>{outlierPct}<small>%</small></strong>
          <div className="dq-kpi-bar"><i style={{ width: `${Math.min(100, Number(outlierPct))}%` }} /></div>
        </article>
      </div>

      <div className="dq-top-grid">
        <QualityTrend trend={overview?.trend} days={days} onDaysChange={setDays} tx={tx} />
        <section className="panel dq-quality-summary">
          <div className="dq-panel-heading">
            <h3>{tx("Lần kiểm tra gần nhất", "Latest QC batch")}</h3>
          </div>
          <div className="dq-summary-ring-wrap">
            <div className="dq-summary-ring"><div><strong>{Math.round(validPct)}</strong><small>/100</small></div></div>
            <div>
              <span className="dq-score-pill"><i />{validPct >= 95 ? tx("Tốt", "Good") : tx("Cần xem xét", "Review")}</span>
            </div>
          </div>
          <div className="dq-validation-counts">
            <div><span>{tx("Đạt", "Passed")}</span><strong>{latest?.passedCount ?? 0}</strong><i /></div>
            <div><span>{tx("Cảnh báo", "Flagged")}</span><strong>{latest?.flaggedCount ?? 0}</strong><i /></div>
            <div><span>{tx("Loại bỏ", "Rejected")}</span><strong>{latest?.rejectedCount ?? 0}</strong><i /></div>
          </div>
          <div className="dq-validation-foot">
            <span>{tx("Quy tắc đang bật", "Active rules")}</span>
            <strong>{overview?.activeRuleCount ?? 0} / {overview?.totalRuleCount ?? rules.length}</strong>
          </div>
        </section>
      </div>

      <section className="panel dq-rules-panel">
        <div className="dq-panel-heading">
          <h3>{tx("Quy tắc QC", "QC rules")}</h3>
          <button type="button" className="dq-add-rule" onClick={() => setShowRuleForm((v) => !v)} disabled={!siteId}>
            <Icon name="plus" size={14} /> {showRuleForm ? t("common.close") : tx("Thêm quy tắc", "Add rule")}
          </button>
        </div>

        {showRuleForm && (
          <form className="exp-form-grid" style={{ marginTop: "12px" }} onSubmit={handleCreateRule}>
            <label className="exp-field">
              {tx("Tên quy tắc", "Rule name")}
              <input className="exp-input" required value={ruleForm.name} onChange={(e) => setRuleForm({ ...ruleForm, name: e.target.value })} />
            </label>
            <label className="exp-field">
              {tx("Loại quy tắc", "Rule type")}
              <select className="exp-select" value={ruleForm.ruleType} onChange={(e) => setRuleForm({ ...ruleForm, ruleType: e.target.value })}>
                <option value="RANGE">{tx("Ngưỡng min/max", "Range")}</option>
                <option value="RATE_OF_CHANGE">{tx("Tốc độ biến thiên", "Rate of change")}</option>
                <option value="DRIFT">{tx("Trôi cảm biến", "Drift")}</option>
                <option value="DUPLICATE">{tx("Trùng lặp", "Duplicate")}</option>
                <option value="MISSING_GAP">{tx("Mất tín hiệu", "Missing gap")}</option>
              </select>
            </label>
            <label className="exp-field">
              {tx("Cảm biến", "Sensor")}
              <select className="exp-select" value={ruleForm.sensorType} onChange={(e) => setRuleForm({ ...ruleForm, sensorType: e.target.value })}>
                <option value="">{t("common.all")}</option>
                <option value="SOIL_PH">SOIL_PH</option>
                <option value="SOIL_MOISTURE">SOIL_MOISTURE</option>
                <option value="SOIL_EC">SOIL_EC</option>
                <option value="SOIL_N">SOIL_N</option>
                <option value="SOIL_P">SOIL_P</option>
                <option value="SOIL_K">SOIL_K</option>
                <option value="SOIL_TEMPERATURE">SOIL_TEMPERATURE</option>
              </select>
            </label>
            <label className="exp-field">Min <input className="exp-input" type="number" step="0.01" value={ruleForm.minValue} onChange={(e) => setRuleForm({ ...ruleForm, minValue: e.target.value })} /></label>
            <label className="exp-field">Max <input className="exp-input" type="number" step="0.01" value={ruleForm.maxValue} onChange={(e) => setRuleForm({ ...ruleForm, maxValue: e.target.value })} /></label>
            <label className="exp-field">Max delta <input className="exp-input" type="number" step="0.01" value={ruleForm.maxDelta} onChange={(e) => setRuleForm({ ...ruleForm, maxDelta: e.target.value })} /></label>
            <label className="exp-field">
              {tx("Cửa sổ (phút)", "Window (min)")}
              <input className="exp-input" type="number" min="1" step="1" placeholder="15" value={ruleForm.windowMinutes} onChange={(e) => setRuleForm({ ...ruleForm, windowMinutes: e.target.value })} />
            </label>
            <label className="exp-field">
              {tx("Xử lý khi lỗi", "Action")}
              <select className="exp-select" value={ruleForm.actionOnFail} onChange={(e) => setRuleForm({ ...ruleForm, actionOnFail: e.target.value })}>
                <option value="FLAG">{tx("Gắn cờ nghi ngờ", "Flag")}</option>
                <option value="REJECT">{tx("Loại bỏ", "Reject")}</option>
              </select>
            </label>
            <div className="exp-row">
              <button type="submit" className="exp-btn exp-btn-primary" disabled={busy}>{t("common.save")}</button>
            </div>
          </form>
        )}

        <div className="dq-rules-list">
          {rules.map((rule) => (
            <article className="dq-rule-row" key={rule.ruleId}>
              <span className="dq-rule-icon"><Icon name="settings" size={16} /></span>
              <div className="dq-rule-main">
                <div><strong>{rule.name}</strong><span>{rule.ruleCode}</span></div>
              </div>
              <button type="button" className={`dq-toggle ${rule.enabled ? "active" : ""}`} role="switch" aria-checked={rule.enabled} onClick={() => handleToggleRule(rule)} disabled={busy}><i /></button>
              <span className={`dq-rule-status ${rule.enabled ? "rule-active" : "rule-paused"}`}>{rule.enabled ? tx("Bật", "Active") : tx("Tắt", "Paused")}</span>
              <button type="button" className="exp-btn exp-btn-danger dq-rule-delete" aria-label={tx("Xóa quy tắc", "Delete rule")} onClick={() => handleDeleteRule(rule.ruleId)} disabled={busy}>×</button>
            </article>
          ))}
        </div>
      </section>

      <section className="panel exp-section" style={{ marginTop: "14px" }}>
        <div className="exp-section-head">
          <h3>{tx("Lỗi dữ liệu đang mở", "Open issues")} ({issues.length})</h3>
          {issues.length > 0 && (
            <div className="exp-row">
              <button
                type="button"
                className="exp-btn exp-btn-primary"
                onClick={() => handleResolveAllIssues("RESOLVED")}
                disabled={busy}
              >
                {tx("Xử lý tất cả", "Resolve all")}
              </button>
              <button
                type="button"
                className="exp-btn"
                onClick={() => handleResolveAllIssues("IGNORED")}
                disabled={busy}
              >
                {tx("Bỏ qua tất cả", "Ignore all")}
              </button>
            </div>
          )}
        </div>
        <div className="exp-card-list">
          {issues.slice(0, showAllIssues ? undefined : 6).map((issue) => (
            <div className="exp-item-card" key={issue.issueId}>
              <div className="exp-item-main">
                <strong>[{issue.issueType}] {formatCleanNumbers(issue.summary)}</strong>
                <span>{formatCleanNumbers(issue.observedValue) || "—"} ({formatCleanNumbers(issue.expectedRange) || "—"})</span>
              </div>
              <div className="exp-row">
                <span className="exp-pill">{issue.severity}</span>
                <button type="button" className="exp-btn exp-btn-primary" onClick={() => handleResolveIssue(issue.issueId, "RESOLVED")} disabled={busy}>{tx("Xử lý", "Resolve")}</button>
                <button type="button" className="exp-btn" onClick={() => handleResolveIssue(issue.issueId, "IGNORED")} disabled={busy}>{tx("Bỏ qua", "Ignore")}</button>
              </div>
            </div>
          ))}
          {issues.length === 0 && <div className="exp-empty">{t("common.noData")}</div>}
        </div>
        {issues.length > 6 && (
          <div className="dq-audit-footer" style={{ marginTop: "6px" }}>
            <span>{Math.min(showAllIssues ? issues.length : 6, issues.length)} / {issues.length}</span>
            <button type="button" onClick={() => setShowAllIssues((v) => !v)}>
              {showAllIssues ? tx("Thu gọn", "Less") : tx("Xem tất cả", "All")} <Icon name="arrow" size={13} />
            </button>
          </div>
        )}
      </section>

      <section className="panel dq-audit-panel">
        <div className="dq-panel-heading">
          <h3>{tx("Nhật ký kiểm toán", "Audit trail")}</h3>
          <div className="dq-audit-controls">
            <label className="dq-audit-search">
              <Icon name="search" size={14} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("common.search")} />
            </label>
            <select value={auditFilter} onChange={(e) => setAuditFilter(e.target.value)}>
              <option value="All events">{t("common.all")}</option>
              <option value="Issues only">{tx("Chỉ lỗi", "Issues")}</option>
              <option value="QC engine">QC</option>
            </select>
          </div>
        </div>
        <div className="dq-audit-table-wrap">
          <table className="dq-audit-table">
            <thead>
              <tr>
                <th>{tx("Sự kiện", "Event")}</th>
                <th>{tx("Người thực hiện", "Actor")}</th>
                <th>{tx("Đối tượng", "Target")}</th>
                <th>{tx("Kết quả", "Result")}</th>
              </tr>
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
                  <td>{row.targetSummary}</td>
                  <td>
                    <span className={`dq-event-result result-${String(row.resultLabel || "logged").toLowerCase()}`}>
                      <i />{row.resultLabel}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {auditRows.length === 0 && <div className="dq-empty">{t("common.noData")}</div>}
        </div>
        <div className="dq-audit-footer">
          <span>{Math.min(showAll ? auditRows.length : 8, auditRows.length)} / {auditRows.length}</span>
          <button type="button" onClick={() => setShowAll((value) => !value)}>
            {showAll ? tx("Thu gọn", "Less") : tx("Xem tất cả", "All")} <Icon name="arrow" size={13} />
          </button>
        </div>
      </section>
    </div>
  );
}
