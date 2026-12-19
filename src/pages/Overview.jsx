import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  DollarSign,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  Leaf,
  Printer,
  Radio,
  RefreshCw,
  Sprout,
  TrendingUp,
} from "lucide-react";
import { Intro } from "../components/Shared";
import { getExperiments } from "../services/experiments";
import {
  downloadReportFile,
  generateReport,
  getEconomicResults,
  getReportingSummary,
  getReports,
} from "../services/reporting";
import { useLanguage } from "../i18n/LanguageContext";
import "../styles/dashboard.css";

const UUID_PATTERN = /^[\da-f-]{36}$/i;

function localizeKpiLabel(kpi, tx) {
  const map = {
    MEAN_SQI: tx("SQI trung bình", "Mean SQI"),
    SOIL_PH: tx("Độ pH đất", "Soil pH"),
    CROP_YIELD: tx("Năng suất", "Crop yield"),
    COST_PER_HA: tx("Chi phí / ha", "Cost per ha"),
    BIOCHAR_COST: tx("Chi phí Biochar", "Biochar cost"),
    NET_RETURN: tx("Lợi nhuận ròng", "Net return"),
    CARBON_STORED: tx("Carbon lưu trữ", "Carbon stored"),
    RESIDUE_REUSED: tx("Phụ phẩm tái dùng", "Residue reused"),
    SOIL_MOISTURE_AVG: tx("Độ ẩm TB", "Mean moisture"),
  };
  return map[kpi.kpiCode] || kpi.label;
}

function findKpi(list, code) {
  if (!Array.isArray(list)) return null;
  return list.find((item) => item.kpiCode === code) || null;
}

function getSqiTier(score, tx) {
  if (score == null || Number.isNaN(Number(score))) {
    return { key: "none", label: tx("Chưa có dữ liệu", "No data"), pillClass: "dash-pill", color: "#9db0a4" };
  }
  const n = Number(score);
  if (n >= 85) return { key: "excellent", label: tx("Rất tốt", "Excellent"), pillClass: "dash-pill dash-pill-green", color: "#247750" };
  if (n >= 70) return { key: "good", label: tx("Tốt", "Good"), pillClass: "dash-pill dash-pill-green", color: "#3f8d5f" };
  if (n >= 50) return { key: "fair", label: tx("Trung bình", "Fair"), pillClass: "dash-pill dash-pill-amber", color: "#c58a2d" };
  return { key: "attention", label: tx("Cần chú ý", "Low"), pillClass: "dash-pill dash-pill-danger", color: "#b53f3a" };
}

function formatMoney(value, currency = "USD") {
  if (value == null || Number.isNaN(Number(value))) return "—";
  const num = Number(value);
  if (currency === "VND") return `${num.toLocaleString("vi-VN")} ₫`;
  return `$${num.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function reportTone(category) {
  if (category === "ECONOMIC") return { cls: "is-blue", Icon: DollarSign };
  if (category === "ENVIRONMENTAL") return { cls: "is-teal", Icon: Leaf };
  if (category === "FULL_SEASON") return { cls: "is-amber", Icon: Layers };
  return { cls: "", Icon: BarChart3 };
}

export default function Overview() {
  const { gardenId } = useParams();
  const { t, tx } = useLanguage();

  const [experiments, setExperiments] = useState([]);
  const [selectedExpId, setSelectedExpId] = useState("");
  const [selectedTreatmentId, setSelectedTreatmentId] = useState("");
  const [summary, setSummary] = useState(null);
  const [economicRows, setEconomicRows] = useState([]);
  const [reports, setReports] = useState([]);
  const [activePillar, setActivePillar] = useState("technical");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const pillarTabs = useMemo(() => [
    { id: "technical", label: tx("Kỹ thuật", "Technical"), category: "TECHNICAL" },
    { id: "economic", label: tx("Kinh tế", "Economic"), category: "ECONOMIC" },
    { id: "environmental", label: tx("Môi trường", "Environmental"), category: "ENVIRONMENTAL" },
  ], [tx]);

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

  const selectedExperiment = useMemo(
    () => experiments.find((exp) => exp.experimentId === selectedExpId) || null,
    [experiments, selectedExpId]
  );

  const loadDashboard = useCallback(async (expId, treatmentId) => {
    if (!siteId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [summaryData, reportRows, econData] = await Promise.all([
        getReportingSummary(siteId, expId || null, treatmentId || null),
        getReports(siteId),
        expId ? getEconomicResults(expId).catch(() => []) : Promise.resolve([]),
      ]);
      setSummary(summaryData);
      setReports(Array.isArray(reportRows) ? reportRows : []);
      setEconomicRows(Array.isArray(econData) ? econData : []);
    } catch (err) {
      setError(err.message || tx("Không thể tải dữ liệu.", "Could not load dashboard data."));
    } finally {
      setLoading(false);
    }
  }, [siteId, tx]);

  useEffect(() => {
    if (!siteId) {
      setLoading(false);
      return undefined;
    }
    let active = true;
    getExperiments(siteId)
      .then((rows) => {
        if (!active) return;
        const list = Array.isArray(rows) ? rows : [];
        setExperiments(list);
        const defaultExp = list.find((e) => e.status === "ACTIVE") || list[0];
        setSelectedExpId(defaultExp?.experimentId || "");
      })
      .catch(() => { if (active) setExperiments([]); });
    return () => { active = false; };
  }, [siteId]);

  useEffect(() => {
    void loadDashboard(selectedExpId, selectedTreatmentId);
  }, [loadDashboard, selectedExpId, selectedTreatmentId]);

  async function handleQuickExport(category, format) {
    if (!siteId) return;
    setBusy(true);
    setError("");
    try {
      const created = await generateReport(siteId, {
        experimentId: selectedExpId || null,
        treatmentId: selectedTreatmentId || null,
        category,
        format,
      });
      setReports((prev) => [created, ...prev]);
      setNotice(tx(`Đã tạo "${created.title}".`, `Generated "${created.title}".`));
      window.setTimeout(() => setNotice(""), 4000);
      await downloadReportFile(created);
    } catch (err) {
      setError(err.message || tx("Không thể xuất báo cáo.", "Could not export report."));
    } finally {
      setBusy(false);
    }
  }

  async function handleDownload(report) {
    setError("");
    try {
      await downloadReportFile(report);
    } catch (err) {
      setError(err.message || tx("Không thể tải báo cáo.", "Could not download report."));
    }
  }

  const sqiKpi = findKpi(summary?.technical, "MEAN_SQI");
  const yieldKpi = findKpi(summary?.technical, "CROP_YIELD");
  const netReturnKpi = findKpi(summary?.economic, "NET_RETURN");
  const carbonKpi = findKpi(summary?.environmental, "CARBON_STORED");

  const sqiScore = sqiKpi?.metricValue != null ? Math.max(0, Math.min(100, Number(sqiKpi.metricValue))) : null;
  const sqiTier = getSqiTier(sqiScore, tx);
  const sqiDeg = sqiScore == null ? 0 : Math.round((sqiScore / 100) * 360);

  const plotCount = summary?.plotCount ?? garden?.slots ?? 0;
  const activePlots = summary?.activeSensorPlots ?? 0;
  const sensorCoveragePct = plotCount > 0 ? Math.round((activePlots / plotCount) * 100) : 0;

  const activeKpis = summary?.[activePillar] || [];
  const activePillarMeta = pillarTabs.find((tab) => tab.id === activePillar) || pillarTabs[0];

  const maxAbsReturn = useMemo(() => {
    const vals = economicRows.map((r) => Math.abs(Number(r.netReturnPerHa || 0))).filter((n) => !Number.isNaN(n));
    return Math.max(1, ...vals);
  }, [economicRows]);

  const recentReports = reports.slice(0, 5);
  const gardenBase = `/garden/${siteId || gardenId || ""}`;

  return (
    <div className="dash-page">
      <Intro right={summary ? `${activePlots}/${plotCount}` : null} />

      <section className="dash-card dash-toolbar">
        <div className="dash-toolbar-top">
          <div className="dash-hero">
            <h2>{summary?.siteName || garden?.name || ""}</h2>
          </div>
          <div className="dash-toolbar-actions">
            <button
              type="button"
              className="dash-btn dash-btn-soft"
              onClick={() => handleQuickExport("FULL_SEASON", "PDF")}
              disabled={busy || !siteId}
            >
              <Printer size={14} /> {tx("Xuất PDF", "Export PDF")}
            </button>
            <Link className="dash-btn dash-btn-primary" to={`${gardenBase}/reports`}>
              {t("nav.reports")} <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        <div className="dash-scope-row">
          <label className="dash-field">
            <span>{tx("Thí nghiệm", "Experiment")}</span>
            <select
              className="dash-select"
              value={selectedExpId}
              onChange={(e) => { setSelectedExpId(e.target.value); setSelectedTreatmentId(""); }}
            >
              <option value="">{tx("Tất cả mùa vụ", "All seasons")}</option>
              {experiments.map((exp) => (
                <option key={exp.experimentId} value={exp.experimentId}>
                  {exp.name} · {exp.cropSeason}
                </option>
              ))}
            </select>
          </label>

          <label className="dash-field">
            <span>{tx("Nghiệm thức", "Treatment")}</span>
            <select
              className="dash-select"
              value={selectedTreatmentId}
              onChange={(e) => setSelectedTreatmentId(e.target.value)}
              disabled={!selectedExperiment}
            >
              <option value="">{tx("Tất cả", "All")}</option>
              {(selectedExperiment?.treatments || []).map((tr) => (
                <option key={tr.treatmentId} value={tr.treatmentId}>
                  {tr.code} · {tr.name}
                </option>
              ))}
            </select>
          </label>

          <div className="dash-scope-meta">
            <button
              type="button"
              className="dash-btn dash-btn-icon"
              onClick={() => loadDashboard(selectedExpId, selectedTreatmentId)}
              disabled={loading || !siteId}
              aria-label={t("common.refresh")}
            >
              <RefreshCw size={14} className={loading ? "dash-spin" : ""} />
            </button>
          </div>
        </div>
      </section>

      {notice && <div className="dash-banner dash-banner-success" role="status"><CheckCircle2 size={15} /><span>{notice}</span></div>}
      {error && <div className="dash-banner dash-banner-error" role="alert"><AlertCircle size={15} /><span>{error}</span></div>}

      <section className="dash-kpi-strip">
        <article className="dash-kpi">
          <div className="dash-kpi-top">
            <span className="dash-kpi-label">SQI</span>
            <span className="dash-kpi-icon is-green"><Sprout size={15} /></span>
          </div>
          <strong className="dash-kpi-val">{sqiKpi?.displayValue || "—"}</strong>
          <div className="dash-bar"><span style={{ width: `${sqiScore ?? 0}%` }} /></div>
        </article>

        <article className="dash-kpi">
          <div className="dash-kpi-top">
            <span className="dash-kpi-label">{tx("Cảm biến", "Sensors")}</span>
            <span className="dash-kpi-icon is-amber"><Radio size={15} /></span>
          </div>
          <strong className="dash-kpi-val">{activePlots}/{plotCount}</strong>
          <div className="dash-bar is-amber"><span style={{ width: `${sensorCoveragePct}%` }} /></div>
        </article>

        <article className="dash-kpi">
          <div className="dash-kpi-top">
            <span className="dash-kpi-label">{tx("Năng suất", "Yield")}</span>
            <span className="dash-kpi-icon is-green"><TrendingUp size={15} /></span>
          </div>
          <strong className="dash-kpi-val">{yieldKpi?.displayValue || "—"}</strong>
        </article>

        <article className="dash-kpi">
          <div className="dash-kpi-top">
            <span className="dash-kpi-label">{tx("Lợi nhuận", "Net Return")}</span>
            <span className="dash-kpi-icon is-blue"><DollarSign size={15} /></span>
          </div>
          <strong className="dash-kpi-val">{netReturnKpi?.displayValue || "—"}</strong>
        </article>

        <article className="dash-kpi">
          <div className="dash-kpi-top">
            <span className="dash-kpi-label">Carbon</span>
            <span className="dash-kpi-icon is-teal"><Leaf size={15} /></span>
          </div>
          <strong className="dash-kpi-val">{carbonKpi?.displayValue || "—"}</strong>
        </article>
      </section>

      <section className="dash-primary-grid">
        <article className="dash-card">
          <div className="dash-card-head">
            <h3>{tx("Sức khỏe đất", "Soil Health")}</h3>
            <Link className="dash-link" to={`${gardenBase}/health`}>{tx("Chi tiết", "Details")} <ArrowRight size={13} /></Link>
          </div>

          <div className="dash-sqi-body">
            <div
              className="dash-sqi-ring"
              style={{ background: `conic-gradient(${sqiTier.color} 0deg ${sqiDeg}deg, #eaf0ea ${sqiDeg}deg 360deg)` }}
            >
              <div className="dash-sqi-ring-inner">
                <strong>{sqiScore != null ? Math.round(sqiScore) : "—"}</strong>
                <span>/ 100</span>
              </div>
            </div>
            <div className="dash-sqi-copy">
              <span className={sqiTier.pillClass}>{sqiTier.label}</span>
            </div>
          </div>

          <div className="dash-sqi-scale">
            <div className={`dash-sqi-tier ${sqiTier.key === "attention" ? "is-current" : ""}`}><span>{tx("Thấp", "Low")}</span><b>0–49</b></div>
            <div className={`dash-sqi-tier ${sqiTier.key === "fair" ? "is-current" : ""}`}><span>{tx("TB", "Fair")}</span><b>50–69</b></div>
            <div className={`dash-sqi-tier ${sqiTier.key === "good" ? "is-current" : ""}`}><span>{tx("Tốt", "Good")}</span><b>70–84</b></div>
            <div className={`dash-sqi-tier ${sqiTier.key === "excellent" ? "is-current" : ""}`}><span>{tx("Rất tốt", "Best")}</span><b>85–100</b></div>
          </div>
        </article>

        <article className="dash-card">
          <div className="dash-card-head">
            <h3>{tx("Chỉ số KPI", "KPI Breakdown")}</h3>
            <div className="dash-matrix-tabs" role="tablist">
              {pillarTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activePillar === tab.id}
                  className={`dash-matrix-tab ${activePillar === tab.id ? "is-active" : ""}`}
                  onClick={() => setActivePillar(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="dash-matrix-grid">
            {activeKpis.length > 0 ? activeKpis.map((kpi) => (
              <div className="dash-matrix-item" key={kpi.kpiCode}>
                <span>{localizeKpiLabel(kpi, tx)}</span>
                <strong>{kpi.displayValue}</strong>
              </div>
            )) : (
              <div className="dash-matrix-item" style={{ gridColumn: "1 / -1" }}>
                <strong>{loading ? t("common.loading") : "—"}</strong>
              </div>
            )}
          </div>

          <div className="dash-matrix-foot">
            <div className="dash-toolbar-actions">
              <button type="button" className="dash-btn" onClick={() => handleQuickExport(activePillarMeta.category, "PDF")} disabled={busy || !siteId}>
                <Printer size={13} /> PDF
              </button>
              <button type="button" className="dash-btn" onClick={() => handleQuickExport(activePillarMeta.category, "EXCEL")} disabled={busy || !siteId}>
                <FileSpreadsheet size={13} /> Excel
              </button>
            </div>
          </div>
        </article>
      </section>

      <section className="dash-secondary-grid">
        <article className="dash-card">
          <div className="dash-card-head">
            <h3>{tx("Hiệu quả kinh tế", "Economic Results")}</h3>
            <Link className="dash-link" to={`${gardenBase}/reports`}>{tx("Nhập liệu", "Edit")} <ArrowRight size={13} /></Link>
          </div>

          {economicRows.length > 0 ? (
            <div className="dash-econ-bars">
              {economicRows.map((row) => {
                const net = Number(row.netReturnPerHa || 0);
                const pct = Math.min(100, Math.round((Math.abs(net) / maxAbsReturn) * 100));
                const label = row.treatmentCode ? `${row.treatmentCode} · ${row.treatmentName || ""}` : tx("Toàn thí nghiệm", "Whole experiment");
                return (
                  <div className="dash-econ-row" key={row.resultId}>
                    <div className="dash-econ-row-top">
                      <strong>{label}</strong>
                      <span className={net < 0 ? "is-neg" : ""}>{formatMoney(row.netReturnPerHa, row.currency)}/ha</span>
                    </div>
                    <div className={`dash-bar ${net < 0 ? "is-amber" : "is-blue"}`}><span style={{ width: `${pct}%` }} /></div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="dash-empty">
              <strong>{t("common.noData")}</strong>
              <Link className="dash-btn dash-btn-soft" to={`${gardenBase}/reports`}>{tx("Nhập dữ liệu kinh tế", "Add economic data")}</Link>
            </div>
          )}
        </article>

        <article className="dash-card">
          <div className="dash-card-head">
            <h3>{tx("Báo cáo gần đây", "Recent Reports")}</h3>
            <Link className="dash-link" to={`${gardenBase}/reports`}>{t("common.all")} <ArrowRight size={13} /></Link>
          </div>

          {recentReports.length > 0 ? (
            <div className="dash-report-list">
              {recentReports.map((report) => {
                const { cls, Icon: DocIcon } = reportTone(report.category);
                return (
                  <div className="dash-report-row" key={report.reportId}>
                    <span className={`dash-report-icon ${cls}`}><DocIcon size={15} /></span>
                    <div className="dash-report-info">
                      <strong>{report.title}</strong>
                    </div>
                    <span className="dash-format-tag">{report.format}</span>
                    <button type="button" className="dash-btn dash-btn-icon" onClick={() => handleDownload(report)} aria-label={report.title}>
                      <Download size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="dash-empty">
              <strong>{t("common.noData")}</strong>
              <button type="button" className="dash-btn dash-btn-primary" onClick={() => handleQuickExport("FULL_SEASON", "PDF")} disabled={busy || !siteId}>
                <Printer size={13} /> {tx("Tạo báo cáo", "Generate report")}
              </button>
            </div>
          )}
        </article>
      </section>
    </div>
  );
}
