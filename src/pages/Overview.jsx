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
import { Intro, PageFooter } from "../components/Shared";
import { getExperiments } from "../services/experiments";
import {
  downloadReportFile,
  generateReport,
  getEconomicResults,
  getReportingSummary,
  getReports,
} from "../services/reporting";
import "../styles/dashboard.css";

const UUID_PATTERN = /^[\da-f-]{36}$/i;

const PILLAR_TABS = [
  { id: "technical", label: "Technical", category: "TECHNICAL" },
  { id: "economic", label: "Economic", category: "ECONOMIC" },
  { id: "environmental", label: "Environmental", category: "ENVIRONMENTAL" },
];

function findKpi(list, code) {
  if (!Array.isArray(list)) return null;
  return list.find((item) => item.kpiCode === code) || null;
}

function getSqiTier(score) {
  if (score == null || Number.isNaN(Number(score))) {
    return {
      key: "none",
      label: "Chưa có dữ liệu",
      pillClass: "dash-pill",
      description: "Chưa có bản ghi cảm biến hợp lệ trong phạm vi đang chọn.",
      color: "#9db0a4",
    };
  }
  const n = Number(score);
  if (n >= 85) {
    return {
      key: "excellent",
      label: "Rất tốt (Excellent)",
      pillClass: "dash-pill dash-pill-green",
      description: "Chất lượng đất đạt mức tối ưu, các chỉ số pH, ẩm độ và dữ liệu cảm biến ổn định.",
      color: "#247750",
    };
  }
  if (n >= 70) {
    return {
      key: "good",
      label: "Tốt (Good)",
      pillClass: "dash-pill dash-pill-green",
      description: "Đất đang hỗ trợ cây trồng phát triển tốt; tiếp tục duy trì lịch tưới và theo dõi.",
      color: "#3f8d5f",
    };
  }
  if (n >= 50) {
    return {
      key: "fair",
      label: "Trung bình (Fair)",
      pillClass: "dash-pill dash-pill-amber",
      description: "Một số chỉ số đất đang lệch ngưỡng tối ưu, nên kiểm tra thêm ở tab Soil Health.",
      color: "#c58a2d",
    };
  }
  return {
    key: "attention",
    label: "Cần chú ý (Low)",
    pillClass: "dash-pill dash-pill-danger",
    description: "Chất lượng đất thấp, cần rà soát tưới tiêu, độ pH hoặc bổ sung biochar.",
    color: "#b53f3a",
  };
}

function formatMoney(value, currency = "USD") {
  if (value == null || Number.isNaN(Number(value))) return "—";
  const num = Number(value);
  if (currency === "VND") return `${num.toLocaleString("vi-VN")} ₫`;
  return `$${num.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function formatBytes(bytes) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function reportTone(category) {
  if (category === "ECONOMIC") return { cls: "is-blue", Icon: DollarSign };
  if (category === "ENVIRONMENTAL") return { cls: "is-teal", Icon: Leaf };
  if (category === "FULL_SEASON") return { cls: "is-amber", Icon: Layers };
  return { cls: "", Icon: BarChart3 };
}

export default function Overview() {
  const { gardenId } = useParams();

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

  const loadDashboard = useCallback(
    async (expId, treatmentId) => {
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
        setError(err.message || "Không thể tải dữ liệu Dashboard từ schema reporting.");
      } finally {
        setLoading(false);
      }
    },
    [siteId]
  );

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
      .catch(() => {
        if (active) setExperiments([]);
      });
    return () => {
      active = false;
    };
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
      setNotice(`Đã tạo nhanh báo cáo "${created.title}" (${created.format}).`);
      window.setTimeout(() => setNotice(""), 4000);
      await downloadReportFile(created);
    } catch (err) {
      setError(err.message || "Không thể xuất báo cáo.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDownload(report) {
    setError("");
    try {
      await downloadReportFile(report);
    } catch (err) {
      setError(err.message || "Không thể tải tệp báo cáo.");
    }
  }

  const sqiKpi = findKpi(summary?.technical, "MEAN_SQI");
  const yieldKpi = findKpi(summary?.technical, "CROP_YIELD");
  const netReturnKpi = findKpi(summary?.economic, "NET_RETURN");
  const carbonKpi = findKpi(summary?.environmental, "CARBON_STORED");

  const sqiScore = sqiKpi?.metricValue != null ? Math.max(0, Math.min(100, Number(sqiKpi.metricValue))) : null;
  const sqiTier = getSqiTier(sqiScore);
  const sqiDeg = sqiScore == null ? 0 : Math.round((sqiScore / 100) * 360);

  const plotCount = summary?.plotCount ?? garden?.slots ?? 0;
  const activePlots = summary?.activeSensorPlots ?? 0;
  const sensorCoveragePct = plotCount > 0 ? Math.round((activePlots / plotCount) * 100) : 0;

  const activeKpis = summary?.[activePillar] || [];
  const activePillarMeta = PILLAR_TABS.find((t) => t.id === activePillar) || PILLAR_TABS[0];

  const maxAbsReturn = useMemo(() => {
    const vals = economicRows
      .map((r) => Math.abs(Number(r.netReturnPerHa || 0)))
      .filter((n) => !Number.isNaN(n));
    return Math.max(1, ...vals);
  }, [economicRows]);

  const recentReports = reports.slice(0, 5);
  const gardenBase = `/garden/${siteId || gardenId || ""}`;

  return (
    <div className="dash-page">
      <Intro
        title="Dashboard"
        right={summary ? `${activePlots}/${plotCount} ô đất đang đo` : "Reporting Overview"}
      />

      {/* 1. Scope & Quick Export Toolbar */}
      <section className="dash-card dash-toolbar">
        <div className="dash-toolbar-top">
          <div className="dash-hero">
            <span className="dash-eyebrow">
              <BarChart3 size={12} /> Reporting Dashboard
            </span>
            <h2>
              {summary?.siteName || garden?.name || "Garden Overview"} · {summary?.cropSeason || "All seasons"}
            </h2>
            <p>
              Phạm vi đang hiển thị: <strong>{summary?.modelLabel || "All models"}</strong> ({plotCount} ô đất, {activePlots} cảm biến hoạt động).
            </p>
          </div>

          <div className="dash-toolbar-actions">
            <Link className="dash-btn" to="/overview">
              Tất cả khu vườn
            </Link>
            <button
              type="button"
              className="dash-btn dash-btn-soft"
              onClick={() => handleQuickExport("FULL_SEASON", "PDF")}
              disabled={busy || !siteId}
            >
              <Printer size={13} />
              Xuất nhanh PDF
            </button>
            <Link className="dash-btn dash-btn-primary" to={`${gardenBase}/reports`}>
              Mở Reports Studio <ArrowRight size={13} />
            </Link>
          </div>
        </div>

        <div className="dash-scope-row">
          <label className="dash-field">
            <span>Thí nghiệm / Mùa vụ</span>
            <select
              className="dash-select"
              value={selectedExpId}
              onChange={(e) => {
                setSelectedExpId(e.target.value);
                setSelectedTreatmentId("");
              }}
            >
              <option value="">Toàn bộ mùa vụ (Garden-wide)</option>
              {experiments.map((exp) => (
                <option key={exp.experimentId} value={exp.experimentId}>
                  {exp.name} · {exp.cropSeason}
                </option>
              ))}
            </select>
          </label>

          <label className="dash-field">
            <span>Nghiệm thức / Mô hình</span>
            <select
              className="dash-select"
              value={selectedTreatmentId}
              onChange={(e) => setSelectedTreatmentId(e.target.value)}
              disabled={!selectedExperiment}
            >
              <option value="">Tất cả nghiệm thức</option>
              {(selectedExperiment?.treatments || []).map((t) => (
                <option key={t.treatmentId} value={t.treatmentId}>
                  {t.code} · {t.name}
                </option>
              ))}
            </select>
          </label>

          <div className="dash-scope-meta">
            <span className="dash-pill dash-pill-green">
              <span className="dash-live-dot" />
              {loading
                ? "Đang tổng hợp..."
                : summary?.computedAt
                  ? `Cập nhật ${new Date(summary.computedAt).toLocaleTimeString()}`
                  : "Live reporting"}
            </span>
            <button
              type="button"
              className="dash-btn dash-btn-icon"
              onClick={() => loadDashboard(selectedExpId, selectedTreatmentId)}
              disabled={loading || !siteId}
              title="Làm mới dữ liệu"
              aria-label="Làm mới dữ liệu"
            >
              <RefreshCw size={14} className={loading ? "dash-spin" : ""} />
            </button>
          </div>
        </div>
      </section>

      {notice && (
        <div className="dash-banner dash-banner-success" role="status">
          <CheckCircle2 size={15} />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="dash-banner dash-banner-error" role="alert">
          <AlertCircle size={15} />
          <span>{error}</span>
        </div>
      )}

      {/* 2. Executive KPI Strip (5 cards from reporting.kpis) */}
      <section className="dash-kpi-strip" aria-label="Chỉ số tổng quan">
        <article className="dash-kpi">
          <div className="dash-kpi-top">
            <span className="dash-kpi-label">Mean SQI</span>
            <span className="dash-kpi-icon is-green">
              <Sprout size={15} />
            </span>
          </div>
          <strong className="dash-kpi-val">{sqiKpi?.displayValue || "—"}</strong>
          <span className="dash-kpi-sub">{sqiKpi?.deltaText || "Chưa có dữ liệu"}</span>
          <div className="dash-bar">
            <span style={{ width: `${sqiScore ?? 0}%` }} />
          </div>
        </article>

        <article className="dash-kpi">
          <div className="dash-kpi-top">
            <span className="dash-kpi-label">Phủ sóng cảm biến</span>
            <span className="dash-kpi-icon is-amber">
              <Radio size={15} />
            </span>
          </div>
          <strong className="dash-kpi-val">
            {activePlots}/{plotCount}
          </strong>
          <span className="dash-kpi-sub">{sensorCoveragePct}% ô đất có node ACTIVE</span>
          <div className="dash-bar is-amber">
            <span style={{ width: `${sensorCoveragePct}%` }} />
          </div>
        </article>

        <article className="dash-kpi">
          <div className="dash-kpi-top">
            <span className="dash-kpi-label">Năng suất (Yield)</span>
            <span className="dash-kpi-icon is-green">
              <TrendingUp size={15} />
            </span>
          </div>
          <strong className="dash-kpi-val">{yieldKpi?.displayValue || "—"}</strong>
          <span className="dash-kpi-sub">{yieldKpi?.deltaText || "Chưa nhập năng suất"}</span>
          <div className="dash-bar">
            <span style={{ width: yieldKpi?.metricValue ? "100%" : "0%" }} />
          </div>
        </article>

        <article className="dash-kpi">
          <div className="dash-kpi-top">
            <span className="dash-kpi-label">Lợi nhuận ròng</span>
            <span className="dash-kpi-icon is-blue">
              <DollarSign size={15} />
            </span>
          </div>
          <strong className="dash-kpi-val">{netReturnKpi?.displayValue || "—"}</strong>
          <span className="dash-kpi-sub">{netReturnKpi?.deltaText || "Nhập ở mục Kinh tế"}</span>
          <div className="dash-bar is-blue">
            <span style={{ width: netReturnKpi?.metricValue != null ? "100%" : "0%" }} />
          </div>
        </article>

        <article className="dash-kpi">
          <div className="dash-kpi-top">
            <span className="dash-kpi-label">Carbon lưu trữ</span>
            <span className="dash-kpi-icon is-teal">
              <Leaf size={15} />
            </span>
          </div>
          <strong className="dash-kpi-val">{carbonKpi?.displayValue || "—"}</strong>
          <span className="dash-kpi-sub">{carbonKpi?.deltaText || "0 lô biochar"}</span>
          <div className="dash-bar is-teal">
            <span style={{ width: Number(carbonKpi?.metricValue || 0) > 0 ? "100%" : "0%" }} />
          </div>
        </article>
      </section>

      {/* 3. Primary Grid: SQI Ring + 3-Pillar KPI Matrix */}
      <section className="dash-primary-grid">
        <article className="dash-card">
          <div className="dash-card-head">
            <div>
              <span className="dash-eyebrow">Soil Quality Index</span>
              <h3>Sức khỏe đất tổng thể</h3>
            </div>
            <Link className="dash-link" to={`${gardenBase}/health`}>
              Chi tiết SQI <ArrowRight size={13} />
            </Link>
          </div>

          <div className="dash-sqi-body">
            <div
              className="dash-sqi-ring"
              style={{
                background: `conic-gradient(${sqiTier.color} 0deg ${sqiDeg}deg, #eaf0ea ${sqiDeg}deg 360deg)`,
              }}
              aria-label={sqiScore != null ? `Mean SQI ${sqiScore} trên 100` : "Chưa có điểm SQI"}
            >
              <div className="dash-sqi-ring-inner">
                <strong>{sqiScore != null ? Math.round(sqiScore) : "—"}</strong>
                <span>/ 100</span>
              </div>
            </div>

            <div className="dash-sqi-copy">
              <span className={sqiTier.pillClass}>{sqiTier.label}</span>
              <p>{sqiTier.description}</p>
              <span className="dash-kpi-sub">{sqiKpi?.deltaText || "Đang chờ dữ liệu cảm biến"}</span>
            </div>
          </div>

          <div className="dash-sqi-scale">
            <div className={`dash-sqi-tier ${sqiTier.key === "attention" ? "is-current" : ""}`}>
              <span>Cần chú ý</span>
              <b>0–49</b>
            </div>
            <div className={`dash-sqi-tier ${sqiTier.key === "fair" ? "is-current" : ""}`}>
              <span>Trung bình</span>
              <b>50–69</b>
            </div>
            <div className={`dash-sqi-tier ${sqiTier.key === "good" ? "is-current" : ""}`}>
              <span>Tốt</span>
              <b>70–84</b>
            </div>
            <div className={`dash-sqi-tier ${sqiTier.key === "excellent" ? "is-current" : ""}`}>
              <span>Rất tốt</span>
              <b>85–100</b>
            </div>
          </div>
        </article>

        <article className="dash-card">
          <div className="dash-card-head">
            <div>
              <span className="dash-eyebrow">Reporting KPIs</span>
              <h3>Chi tiết 3 trụ cột đánh giá</h3>
              <p>Tổng hợp trực tiếp từ bảng cảm biến, biochar và kết quả kinh tế.</p>
            </div>

            <div className="dash-matrix-tabs" role="tablist" aria-label="Chọn trụ cột KPI">
              {PILLAR_TABS.map((tab) => (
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
            {activeKpis.length > 0 ? (
              activeKpis.map((kpi) => (
                <div className="dash-matrix-item" key={kpi.kpiCode}>
                  <span>{kpi.label}</span>
                  <strong>{kpi.displayValue}</strong>
                  <small>{kpi.deltaText || kpi.unit || "—"}</small>
                </div>
              ))
            ) : (
              <div className="dash-matrix-item" style={{ gridColumn: "1 / -1" }}>
                <span>Trạng thái</span>
                <strong>{loading ? "Đang tải..." : "—"}</strong>
                <small>Chưa có dữ liệu KPI cho nhóm này.</small>
              </div>
            )}
          </div>

          <div className="dash-matrix-foot">
            <span>
              Xuất nhanh trụ cột <strong>{activePillarMeta.label}</strong> cho phạm vi hiện tại:
            </span>
            <div className="dash-toolbar-actions">
              <button
                type="button"
                className="dash-btn"
                onClick={() => handleQuickExport(activePillarMeta.category, "PDF")}
                disabled={busy || !siteId}
              >
                <Printer size={12} /> In / PDF
              </button>
              <button
                type="button"
                className="dash-btn"
                onClick={() => handleQuickExport(activePillarMeta.category, "EXCEL")}
                disabled={busy || !siteId}
              >
                <FileSpreadsheet size={12} /> Excel (CSV)
              </button>
            </div>
          </div>
        </article>
      </section>

      {/* 4. Secondary Grid: Economic Results Comparison + Recent Saved Reports */}
      <section className="dash-secondary-grid">
        <article className="dash-card">
          <div className="dash-card-head">
            <div>
              <span className="dash-eyebrow">
                <DollarSign size={12} /> Economic Results
              </span>
              <h3>So sánh hiệu quả kinh tế theo nghiệm thức</h3>
              <p>
                {selectedExperiment
                  ? `${selectedExperiment.name} · ${selectedExperiment.cropSeason}`
                  : "Chọn một thí nghiệm ở thanh trên để xem so sánh kinh tế."}
              </p>
            </div>
            <Link className="dash-link" to={`${gardenBase}/reports`}>
              Nhập / sửa dữ liệu <ArrowRight size={13} />
            </Link>
          </div>

          {economicRows.length > 0 ? (
            <div className="dash-econ-bars">
              {economicRows.map((row) => {
                const net = Number(row.netReturnPerHa || 0);
                const pct = Math.min(100, Math.round((Math.abs(net) / maxAbsReturn) * 100));
                const label = row.treatmentCode
                  ? `${row.treatmentCode} · ${row.treatmentName || ""}`
                  : "Toàn thí nghiệm";
                return (
                  <div className="dash-econ-row" key={row.resultId}>
                    <div className="dash-econ-row-top">
                      <strong>{label}</strong>
                      <span className={net < 0 ? "is-neg" : ""}>
                        {formatMoney(row.netReturnPerHa, row.currency)} / ha
                      </span>
                    </div>
                    <div className={`dash-bar ${net < 0 ? "is-amber" : "is-blue"}`}>
                      <span style={{ width: `${pct}%` }} />
                    </div>
                    <div className="dash-econ-row-meta">
                      <span>Năng suất: {row.cropYieldTHa != null ? `${row.cropYieldTHa} t/ha` : "—"}</span>
                      <span>Chi phí: {formatMoney(row.inputCostPerHa, row.currency)}</span>
                      <span>Doanh thu: {formatMoney(row.revenuePerHa, row.currency)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="dash-empty">
              <strong>Chưa có dữ liệu kinh tế</strong>
              <p>
                {selectedExperiment
                  ? "Thí nghiệm này chưa có bản ghi năng suất & chi phí. Bạn có thể nhập nhanh trong trang Reports."
                  : "Chưa chọn thí nghiệm nào để tổng hợp bảng economic_results."}
              </p>
              <Link className="dash-btn dash-btn-soft" to={`${gardenBase}/reports`}>
                Đi tới Reports để nhập dữ liệu
              </Link>
            </div>
          )}
        </article>

        <article className="dash-card">
          <div className="dash-card-head">
            <div>
              <span className="dash-eyebrow">
                <FileText size={12} /> Saved Reports
              </span>
              <h3>Báo cáo xuất gần đây</h3>
              <p>{reports.length} bản chụp đã lưu trong `reporting.reports`.</p>
            </div>
            <Link className="dash-link" to={`${gardenBase}/reports`}>
              Xem tất cả <ArrowRight size={13} />
            </Link>
          </div>

          {recentReports.length > 0 ? (
            <div className="dash-report-list">
              {recentReports.map((report) => {
                const { cls, Icon: DocIcon } = reportTone(report.category);
                return (
                  <div className="dash-report-row" key={report.reportId}>
                    <span className={`dash-report-icon ${cls}`}>
                      <DocIcon size={15} />
                    </span>
                    <div className="dash-report-info">
                      <strong>{report.title}</strong>
                      <span>
                        {report.cropSeason || "All seasons"} · {report.modelLabel || "All models"} ·{" "}
                        {formatBytes(report.fileSizeBytes)}
                      </span>
                    </div>
                    <span className="dash-format-tag">{report.format}</span>
                    <button
                      type="button"
                      className="dash-btn dash-btn-icon"
                      onClick={() => handleDownload(report)}
                      title="Tải / In báo cáo"
                      aria-label={`Tải ${report.title}`}
                    >
                      <Download size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="dash-empty">
              <strong>Chưa có báo cáo nào được lưu</strong>
              <p>Tạo bản chụp Full Season PDF đầu tiên ngay tại đây hoặc từ trang Reports.</p>
              <button
                type="button"
                className="dash-btn dash-btn-primary"
                onClick={() => handleQuickExport("FULL_SEASON", "PDF")}
                disabled={busy || !siteId}
              >
                <Printer size={13} /> Tạo Full Report đầu tiên
              </button>
            </div>
          )}
        </article>
      </section>

      <PageFooter />
    </div>
  );
}
