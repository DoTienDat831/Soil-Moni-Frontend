import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router";
import { AlertTriangle, Check, CheckCircle2, Cpu, Plus, RefreshCw, ShieldAlert, Sliders, Sparkles, Trash2 } from "lucide-react";
import { Intro } from "../components/Shared";
import { useLanguage } from "../i18n/LanguageContext";
import {
  createAlertRule,
  deleteAlertRule,
  evaluateSiteAlerts,
  getAlertOverview,
  toggleAlertRule,
  updateAlertStatus,
  updateRecommendationStatus,
} from "../services/alerts";
import "../styles/collab.css";
import "../styles/alerts.css";

function resolveActiveGardenId(paramId) {
  if (paramId) return paramId;
  try {
    const active = JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null");
    return active?.id || "";
  } catch {
    return "";
  }
}

function severityClass(sev) {
  if (sev === "CRITICAL") return "al-badge al-sev-critical";
  if (sev === "HIGH") return "al-badge al-sev-high";
  if (sev === "MEDIUM") return "al-badge al-sev-medium";
  return "al-badge al-sev-low";
}

function sourceClass(src) {
  if (src === "ML") return "al-badge al-src-ml";
  if (src === "SQI") return "al-badge al-src-sqi";
  return "al-badge al-src-sensor";
}

function formatTime(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function Actions() {
  const { gardenId } = useParams();
  const siteId = resolveActiveGardenId(gardenId);
  const { tx } = useLanguage();

  const [tab, setTab] = useState("ALERTS");
  const [statusFilter, setStatusFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const [ruleForm, setRuleForm] = useState({
    name: "",
    source: "SENSOR",
    metricCode: "SOIL_MOISTURE",
    minThreshold: "35",
    maxThreshold: "",
    severity: "HIGH",
    actionType: "IRRIGATE",
    recommendationTemplate: "",
  });

  const loadOverview = useCallback(async () => {
    if (!siteId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await getAlertOverview(siteId, { status: statusFilter, source: sourceFilter });
      setOverview(data);
    } catch (err) {
      setError(err.message || tx("Không thể tải dữ liệu cảnh báo.", "Could not load alerts."));
    } finally {
      setLoading(false);
    }
  }, [siteId, statusFilter, sourceFilter, tx]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  async function handleEvaluate() {
    if (!siteId) return;
    setEvaluating(true);
    setNotice("");
    setError("");
    try {
      const created = await evaluateSiteAlerts(siteId);
      setNotice(
        created.length > 0
          ? tx(`Đã phát hiện và tạo ${created.length} cảnh báo mới từ Cảm biến, SQI và Embedded ML.`, `Detected and created ${created.length} new alerts from Sensors, SQI, and Embedded ML.`)
          : tx("Đã quét toàn bộ ô đất — không có cảnh báo mới phát sinh.", "Scanned all plots — no new alerts triggered.")
      );
      await loadOverview();
    } catch (err) {
      setError(err.message || tx("Không thể quét cảnh báo.", "Could not evaluate alerts."));
    } finally {
      setEvaluating(false);
    }
  }

  async function handleAlertStatus(alertId, nextStatus) {
    setBusyId(alertId);
    setError("");
    setNotice("");
    try {
      await updateAlertStatus(alertId, nextStatus);
      await loadOverview();
    } catch (err) {
      setError(err.message || tx("Không thể cập nhật trạng thái cảnh báo.", "Could not update alert status."));
    } finally {
      setBusyId("");
    }
  }

  async function handleRecommendation(recId, nextStatus) {
    setBusyId(recId);
    setError("");
    setNotice("");
    try {
      await updateRecommendationStatus(recId, nextStatus);
      setNotice(tx("Đã cập nhật trạng thái khuyến nghị.", "Recommendation updated."));
      await loadOverview();
    } catch (err) {
      setError(err.message || tx("Không thể cập nhật khuyến nghị.", "Could not update recommendation."));
    } finally {
      setBusyId("");
    }
  }

  async function handleCreateRule(e) {
    e.preventDefault();
    if (!siteId || !ruleForm.name.trim()) return;
    setError("");
    setNotice("");
    try {
      await createAlertRule(siteId, {
        name: ruleForm.name.trim(),
        source: ruleForm.source,
        metricCode: ruleForm.metricCode,
        minThreshold: ruleForm.minThreshold === "" ? null : Number(ruleForm.minThreshold),
        maxThreshold: ruleForm.maxThreshold === "" ? null : Number(ruleForm.maxThreshold),
        severity: ruleForm.severity,
        actionType: ruleForm.actionType,
        recommendationTemplate: ruleForm.recommendationTemplate.trim() || tx("Kiểm tra và xử lý kịp thời cho ô đất.", "Inspect plot and take corrective action."),
      });
      setRuleForm((prev) => ({ ...prev, name: "", recommendationTemplate: "" }));
      setNotice(tx("Đã thêm luật cảnh báo mới.", "Alert rule created."));
      await loadOverview();
    } catch (err) {
      setError(err.message || tx("Không thể tạo luật cảnh báo.", "Could not create alert rule."));
    }
  }

  async function handleToggleRule(rule) {
    try {
      await toggleAlertRule(rule.ruleId, !rule.enabled);
      await loadOverview();
    } catch (err) {
      setError(err.message || tx("Không thể thay đổi trạng thái luật.", "Could not toggle rule."));
    }
  }

  async function handleDeleteRule(ruleId) {
    if (!window.confirm(tx("Xóa luật cảnh báo này?", "Delete this alert rule?"))) return;
    try {
      await deleteAlertRule(ruleId);
      await loadOverview();
    } catch (err) {
      setError(err.message || tx("Không thể xóa luật cảnh báo.", "Could not delete rule."));
    }
  }

  if (!siteId) {
    return (
      <div className="panel" style={{ padding: 24 }}>
        {tx("Vui lòng chọn một khu vườn trước khi xem cảnh báo & khuyến nghị.", "Please select a garden first.")}
      </div>
    );
  }

  return (
    <div className="al-page">
      <Intro
        right={
          <div className="collab-actions-cell">
            <button type="button" className="collab-btn" onClick={() => void loadOverview()} disabled={loading}>
              <RefreshCw size={14} /> {tx("Làm mới", "Refresh")}
            </button>
            <button
              type="button"
              className="collab-btn collab-btn-primary"
              onClick={handleEvaluate}
              disabled={evaluating}
            >
              <Sparkles size={14} /> {evaluating ? tx("Đang quét...", "Scanning...") : tx("Quét Sensor / SQI / ML", "Scan Sensor / SQI / ML")}
            </button>
          </div>
        }
      />

      {notice && <div className="collab-notice">{notice}</div>}
      {error && <div className="collab-notice collab-notice-error">{error}</div>}

      {/* KPI Cards */}
      <section className="al-kpi-grid">
        <div className="al-kpi-card">
          <span className="al-kpi-icon"><AlertTriangle size={17} /></span>
          <span className="al-kpi-label">{tx("Cảnh báo đang mở", "Open Alerts")}</span>
          <strong>{overview ? overview.openCount : "—"}</strong>
        </div>
        <div className="al-kpi-card">
          <span className="al-kpi-icon"><ShieldAlert size={17} /></span>
          <span className="al-kpi-label">{tx("Mức High / Critical", "High / Critical")}</span>
          <strong>{overview ? overview.highOrCriticalCount : "—"}</strong>
        </div>
        <div className="al-kpi-card">
          <span className="al-kpi-icon"><Cpu size={17} /></span>
          <span className="al-kpi-label">{tx("Cảnh báo từ Embedded ML", "Embedded ML Alerts")}</span>
          <strong>{overview ? overview.mlAlertCount : "—"}</strong>
        </div>
        <div className="al-kpi-card">
          <span className="al-kpi-icon"><CheckCircle2 size={17} /></span>
          <span className="al-kpi-label">{tx("Khuyến nghị chờ xử lý", "Pending Recommendations")}</span>
          <strong>{overview ? overview.pendingRecommendationsCount : "—"}</strong>
        </div>
      </section>

      {/* Main Panel */}
      <section className="al-card">
        <div className="al-toolbar">
          <div className="collab-actions-cell">
            <button
              type="button"
              className={`collab-btn ${tab === "ALERTS" ? "collab-btn-primary" : ""}`}
              onClick={() => setTab("ALERTS")}
            >
              <AlertTriangle size={14} /> {tx("Trung tâm cảnh báo", "Alert Center")} ({overview?.alerts?.length || 0})
            </button>
            <button
              type="button"
              className={`collab-btn ${tab === "RULES" ? "collab-btn-primary" : ""}`}
              onClick={() => setTab("RULES")}
            >
              <Sliders size={14} /> {tx("Luật cảnh báo", "Alert Rules")} ({overview?.rules?.length || 0})
            </button>
          </div>

          {tab === "ALERTS" && (
            <div className="collab-actions-cell">
              <select className="collab-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">{tx("Tất cả trạng thái", "All statuses")}</option>
                <option value="OPEN">OPEN</option>
                <option value="ACK">ACK</option>
                <option value="RESOLVED">RESOLVED</option>
              </select>
              <select className="collab-select" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
                <option value="">{tx("Tất cả nguồn", "All sources")}</option>
                <option value="SENSOR">SENSOR</option>
                <option value="SQI">SQI</option>
                <option value="ML">ML</option>
              </select>
            </div>
          )}
        </div>

        {tab === "ALERTS" ? (
          <div className="al-list">
            {loading ? (
              <div className="directory-empty"><strong>{tx("Đang tải...", "Loading...")}</strong></div>
            ) : !(overview?.alerts?.length) ? (
              <div className="directory-empty">
                <strong>{tx("Chưa có cảnh báo nào. Nhấn Quét Sensor / SQI / ML để kiểm tra ngay.", "No alerts yet. Click Scan Sensor / SQI / ML to evaluate.")}</strong>
              </div>
            ) : (
              overview.alerts.map((alert) => {
                const itemCls =
                  alert.status === "OPEN" ? "al-item-open" : alert.status === "ACK" ? "al-item-ack" : "al-item-resolved";
                const rec = alert.recommendation;
                return (
                  <article key={alert.alertId} className={`al-item ${itemCls}`}>
                    <div className="al-item-top">
                      <div className="al-badges">
                        <span className={severityClass(alert.severity)}>{alert.severity}</span>
                        <span className={sourceClass(alert.source)}>{alert.source}</span>
                        <span className="collab-role-badge collab-role-viewer">{alert.plotName}</span>
                        <span className="collab-role-badge collab-role-owner">{alert.status}</span>
                      </div>
                      <span style={{ fontSize: 12, color: "#768a7e" }}>{formatTime(alert.createdAt)}</span>
                    </div>

                    <h4>{alert.title}</h4>
                    <p>{alert.message}</p>

                    {rec && (
                      <div className="al-rec-box">
                        <div>
                          <strong>{tx("Khuyến nghị:", "Recommendation:")} {rec.title} ({rec.actionType})</strong>
                          <span>{rec.description}</span>
                        </div>
                        <div className="collab-actions-cell">
                          {rec.status === "PENDING" ? (
                            <button
                              type="button"
                              className="collab-btn collab-btn-primary"
                              disabled={busyId === rec.recommendationId}
                              onClick={() => handleRecommendation(rec.recommendationId, "APPLIED")}
                            >
                              <Check size={14} /> {tx("Áp dụng khuyến nghị", "Apply Recommendation")}
                            </button>
                          ) : (
                            <span className="collab-role-badge collab-role-owner">{rec.status}</span>
                          )}
                        </div>
                      </div>
                    )}

                    {alert.status !== "RESOLVED" && (
                      <div className="collab-actions-cell">
                        {alert.status === "OPEN" && (
                          <button
                            type="button"
                            className="collab-btn"
                            disabled={busyId === alert.alertId}
                            onClick={() => handleAlertStatus(alert.alertId, "ACK")}
                          >
                            {tx("Xác nhận (ACK)", "Acknowledge")}
                          </button>
                        )}
                        <button
                          type="button"
                          className="collab-btn collab-btn-primary"
                          disabled={busyId === alert.alertId}
                          onClick={() => handleAlertStatus(alert.alertId, "RESOLVED")}
                        >
                          <CheckCircle2 size={14} /> {tx("Đánh dấu đã xử lý", "Resolve")}
                        </button>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        ) : (
          <div style={{ marginTop: 14 }}>
            <form className="al-rule-form" onSubmit={handleCreateRule}>
              <input
                placeholder={tx("Tên luật cảnh báo...", "Rule name...")}
                value={ruleForm.name}
                onChange={(e) => setRuleForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
              <select
                value={ruleForm.source}
                onChange={(e) => setRuleForm((p) => ({ ...p, source: e.target.value }))}
              >
                <option value="SENSOR">SENSOR</option>
                <option value="SQI">SQI</option>
                <option value="ML">ML</option>
              </select>
              <select
                value={ruleForm.metricCode}
                onChange={(e) => setRuleForm((p) => ({ ...p, metricCode: e.target.value }))}
              >
                <option value="SOIL_MOISTURE">SOIL_MOISTURE</option>
                <option value="SOIL_PH">SOIL_PH</option>
                <option value="SOIL_EC">SOIL_EC</option>
                <option value="SOIL_N">SOIL_N</option>
                <option value="SQI">SQI</option>
                <option value="ML_ANOMALY">ML_ANOMALY</option>
                <option value="ML_CLASSIFICATION">ML_CLASSIFICATION</option>
                <option value="ML_FORECAST_SQI">ML_FORECAST_SQI</option>
              </select>
              <select
                value={ruleForm.severity}
                onChange={(e) => setRuleForm((p) => ({ ...p, severity: e.target.value }))}
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
              <input
                type="number"
                step="0.1"
                placeholder={tx("Ngưỡng dưới (Min)", "Min threshold")}
                value={ruleForm.minThreshold}
                onChange={(e) => setRuleForm((p) => ({ ...p, minThreshold: e.target.value }))}
              />
              <input
                type="number"
                step="0.1"
                placeholder={tx("Ngưỡng trên (Max)", "Max threshold")}
                value={ruleForm.maxThreshold}
                onChange={(e) => setRuleForm((p) => ({ ...p, maxThreshold: e.target.value }))}
              />
              <input
                placeholder={tx("Nội dung khuyến nghị...", "Recommendation text...")}
                value={ruleForm.recommendationTemplate}
                onChange={(e) => setRuleForm((p) => ({ ...p, recommendationTemplate: e.target.value }))}
              />
              <button type="submit" className="collab-btn collab-btn-primary">
                <Plus size={14} /> {tx("Thêm luật", "Add Rule")}
              </button>
            </form>

            <div className="directory-table-wrap">
              <table className="directory-table">
                <thead>
                  <tr>
                    <th>{tx("Tên luật", "Rule")}</th>
                    <th>{tx("Nguồn", "Source")}</th>
                    <th>{tx("Chỉ tiêu", "Metric")}</th>
                    <th>{tx("Ngưỡng", "Threshold")}</th>
                    <th>{tx("Mức độ", "Severity")}</th>
                    <th>{tx("Trạng thái", "Status")}</th>
                    <th>{tx("Thao tác", "Actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(overview?.rules || []).map((rule) => (
                    <tr key={rule.ruleId}>
                      <td><strong>{rule.name}</strong></td>
                      <td><span className={sourceClass(rule.source)}>{rule.source}</span></td>
                      <td>{rule.metricCode}</td>
                      <td>
                        {rule.minThreshold != null ? `Min ${rule.minThreshold}` : ""}
                        {rule.minThreshold != null && rule.maxThreshold != null ? " · " : ""}
                        {rule.maxThreshold != null ? `Max ${rule.maxThreshold}` : ""}
                        {rule.minThreshold == null && rule.maxThreshold == null ? "AI Trigger" : ""}
                      </td>
                      <td><span className={severityClass(rule.severity)}>{rule.severity}</span></td>
                      <td>
                        <button type="button" className="collab-btn" onClick={() => handleToggleRule(rule)}>
                          {rule.enabled ? "ON" : "OFF"}
                        </button>
                      </td>
                      <td>
                        <button type="button" className="collab-btn collab-btn-danger" onClick={() => handleDeleteRule(rule.ruleId)}>
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
