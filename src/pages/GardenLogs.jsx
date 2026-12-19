import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router";
import { RefreshCw, Search } from "lucide-react";
import { Avatar, Intro } from "../components/Shared";
import { getGardenActivityLogs } from "../services/activityLogs";
import { useLanguage } from "../i18n/LanguageContext";
import "../styles/data-quality.css";
import "../styles/experiments.css";

const UUID_PATTERN = /^[\da-f-]{36}$/i;

function getInitials(name, username) {
  const base = (name || username || "U").trim();
  return base.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase() || "U";
}

function formatDateTime(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
}

export default function GardenLogs() {
  const { gardenId } = useParams();
  const { t, tx } = useLanguage();

  const [logs, setLogs] = useState([]);
  const [moduleFilter, setModuleFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const garden = useMemo(() => {
    try {
      const value = JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null");
      return value && (!gardenId || value.id === gardenId) ? value : null;
    } catch {
      return null;
    }
  }, [gardenId]);

  const siteId =
    gardenId && UUID_PATTERN.test(gardenId)
      ? gardenId
      : garden?.id && UUID_PATTERN.test(garden.id)
        ? garden.id
        : null;

  const moduleOptions = useMemo(() => [
    { id: "ALL", label: t("common.all") },
    { id: "EXPERIMENTS", label: tx("Thí nghiệm", "Experiments") },
    { id: "SIMULATION", label: tx("Mô phỏng", "Simulation") },
    { id: "FARM", label: tx("Khu vườn", "Garden") },
    { id: "SQI", label: "SQI" },
    { id: "BIOCHAR", label: "Biochar" },
    { id: "LAB", label: "Lab" },
    { id: "DATA_QUALITY", label: tx("Chất lượng DL", "Data Quality") },
    { id: "ML", label: "Embedded ML" },
    { id: "ALERTS", label: tx("Cảnh báo", "Alerts") },
    { id: "REPORTS", label: tx("Báo cáo", "Reports") },
  ], [t, tx]);

  const moduleLabelMap = useMemo(() => {
    const map = {};
    for (const opt of moduleOptions) map[opt.id] = opt.label;
    return map;
  }, [moduleOptions]);

  const loadLogs = useCallback(async () => {
    if (!siteId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const rows = await getGardenActivityLogs(siteId, { module: moduleFilter, q: query, limit: 200 });
      setLogs(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(err.message || tx("Không thể tải nhật ký hoạt động.", "Could not load activity logs."));
    } finally {
      setLoading(false);
    }
  }, [siteId, moduleFilter, query, tx]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const visibleLogs = showAll ? logs : logs.slice(0, 20);

  return (
    <div className="data-quality-page">
      <Intro right={`${logs.length} ${tx("hoạt động", "events")}`} />

      {error && <div className="garden-api-error" role="alert">{error}</div>}

      <section className="panel dq-audit-panel">
        <div className="dq-panel-heading" style={{ flexWrap: "wrap", gap: 12 }}>
          <div className="exp-row" style={{ flexWrap: "wrap", gap: 6 }}>
            {moduleOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`exp-btn ${moduleFilter === opt.id ? "exp-btn-primary" : ""}`}
                style={{ height: 30, padding: "0 10px", fontSize: 12 }}
                onClick={() => setModuleFilter(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="dq-audit-controls">
            <label className="dq-audit-search">
              <Search size={14} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tx("Tìm theo tài khoản, hành động...", "Search account, action...")}
              />
            </label>
            <button
              type="button"
              className="exp-btn"
              onClick={() => void loadLogs()}
              disabled={loading || !siteId}
              aria-label={t("common.refresh")}
            >
              <RefreshCw size={14} /> {t("common.refresh")}
            </button>
          </div>
        </div>

        <div className="dq-audit-table-wrap">
          <table className="dq-audit-table">
            <thead>
              <tr>
                <th>{tx("Thời gian", "Time")}</th>
                <th>{tx("Tài khoản", "Account")}</th>
                <th>{tx("Phân hệ", "Module")}</th>
                <th>{tx("Hành động", "Action")}</th>
                <th>{tx("Chi tiết", "Details")}</th>
              </tr>
            </thead>
            <tbody>
              {visibleLogs.map((row) => (
                <tr key={row.logId}>
                  <td style={{ whiteSpace: "nowrap", fontSize: 12, color: "#6a7e72" }}>
                    {formatDateTime(row.occurredAt)}
                  </td>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Avatar initials={getInitials(row.actorName, row.actorUsername)} size="small" />
                      <div>
                        <strong style={{ display: "block", fontSize: 13 }}>{row.actorName}</strong>
                        <small style={{ color: "#768a7d" }}>@{row.actorUsername}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="exp-pill">{moduleLabelMap[row.module] || row.module}</span>
                  </td>
                  <td style={{ fontSize: 12, fontWeight: 600, color: "#284839", whiteSpace: "nowrap" }}>
                    {row.action}
                  </td>
                  <td style={{ fontSize: 13, color: "#2c4639" }}>{row.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {!loading && logs.length === 0 && (
            <div className="dq-empty">
              {tx(
                "Chưa có hoạt động nào được ghi nhận. Thử tạo thí nghiệm, chạy mô phỏng hoặc cập nhật khu vườn.",
                "No activity recorded yet. Try creating an experiment, running a simulation, or updating garden settings."
              )}
            </div>
          )}
          {loading && <div className="dq-empty">{t("common.loading")}</div>}
        </div>

        {logs.length > 20 && (
          <div className="dq-audit-footer">
            <span>{visibleLogs.length} / {logs.length}</span>
            <button type="button" onClick={() => setShowAll((v) => !v)}>
              {showAll ? tx("Thu gọn", "Less") : tx("Xem tất cả", "All")}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
