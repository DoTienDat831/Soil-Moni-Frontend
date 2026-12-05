import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router";
import {
  AlertCircle,
  BarChart3,
  Calculator,
  CheckCircle2,
  DollarSign,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  Leaf,
  Printer,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Intro, PageFooter } from "../components/Shared";
import { getExperiments } from "../services/experiments";
import {
  deleteReport,
  downloadReportFile,
  generateReport,
  getEconomicResults,
  getReportingSummary,
  getReports,
  upsertEconomicResult,
} from "../services/reporting";
import "../styles/reports.css";

const UUID_PATTERN = /^[\da-f-]{36}$/i;

const PILLARS = [
  {
    id: "TECHNICAL",
    key: "technical",
    eyebrow: "Field & Soil",
    title: "Technical Performance",
    description: "SQI score, active sensor coverage, and treatment plot telemetry.",
    tone: "green",
    IconComp: BarChart3,
  },
  {
    id: "ECONOMIC",
    key: "economic",
    eyebrow: "Cost & Return",
    title: "Economic Assessment",
    description: "Crop yield, input costs, biochar production cost, and net margin.",
    tone: "blue",
    IconComp: DollarSign,
  },
  {
    id: "ENVIRONMENTAL",
    key: "environmental",
    eyebrow: "Carbon & Resources",
    title: "Environmental Impact",
    description: "Estimated carbon sequestration, residue reuse, and soil efficiency.",
    tone: "teal",
    IconComp: Leaf,
  },
];

const CATEGORY_TABS = [
  { id: "ALL", label: "All" },
  { id: "FULL_SEASON", label: "Full Season" },
  { id: "TECHNICAL", label: "Technical" },
  { id: "ECONOMIC", label: "Economic" },
  { id: "ENVIRONMENTAL", label: "Environmental" },
];

const CATEGORY_BADGE = {
  FULL_SEASON: { label: "Full Season", tone: "amber", IconComp: Layers },
  TECHNICAL: { label: "Technical", tone: "green", IconComp: BarChart3 },
  ECONOMIC: { label: "Economic", tone: "blue", IconComp: DollarSign },
  ENVIRONMENTAL: { label: "Environmental", tone: "teal", IconComp: Leaf },
};

const EMPTY_ECON_FORM = {
  cropYieldTHa: "",
  inputCostPerHa: "",
  biocharCostPerTon: "",
  revenuePerHa: "",
  currency: "USD",
  notes: "",
};

function formatBytes(bytes) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatMoney(value, currency = "USD") {
  if (value == null || Number.isNaN(Number(value))) return "—";
  const num = Number(value);
  if (currency === "VND") {
    return `${num.toLocaleString("vi-VN")} ₫`;
  }
  return `$${num.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export default function Reports() {
  const { gardenId } = useParams();

  const [experiments, setExperiments] = useState([]);
  const [selectedExpId, setSelectedExpId] = useState("");
  const [selectedTreatmentId, setSelectedTreatmentId] = useState("");

  const [summary, setSummary] = useState(null);
  const [savedReports, setSavedReports] = useState([]);
  const [economicRows, setEconomicRows] = useState([]);

  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const [showEconPanel, setShowEconPanel] = useState(false);
  const [econForm, setEconForm] = useState(EMPTY_ECON_FORM);

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState("");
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

  const loadData = useCallback(
    async (expId, treatmentId) => {
      if (!siteId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError("");
      try {
        const [summaryData, reportRows] = await Promise.all([
          getReportingSummary(siteId, expId || null, treatmentId || null),
          getReports(siteId),
        ]);
        setSummary(summaryData);
        setSavedReports(Array.isArray(reportRows) ? reportRows : []);
      } catch (err) {
        setError(err.message || "Không thể tải dữ liệu báo cáo.");
      } finally {
        setLoading(false);
      }
    },
    [siteId]
  );

  const loadEconomicRows = useCallback(async (expId) => {
    if (!expId) {
      setEconomicRows([]);
      return;
    }
    try {
      const rows = await getEconomicResults(expId);
      setEconomicRows(Array.isArray(rows) ? rows : []);
    } catch {
      setEconomicRows([]);
    }
  }, []);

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
    void loadData(selectedExpId, selectedTreatmentId);
  }, [loadData, selectedExpId, selectedTreatmentId]);

  useEffect(() => {
    if (!showEconPanel || !selectedExpId) return;
    void loadEconomicRows(selectedExpId);
  }, [showEconPanel, selectedExpId, loadEconomicRows]);

  useEffect(() => {
    if (!showEconPanel) return;
    const match = selectedTreatmentId
      ? economicRows.find((r) => r.treatmentId === selectedTreatmentId)
      : economicRows.find((r) => r.treatmentId == null);

    if (match) {
      setEconForm({
        cropYieldTHa: match.cropYieldTHa != null ? String(match.cropYieldTHa) : "",
        inputCostPerHa: match.inputCostPerHa != null ? String(match.inputCostPerHa) : "",
        biocharCostPerTon: match.biocharCostPerTon != null ? String(match.biocharCostPerTon) : "",
        revenuePerHa: match.revenuePerHa != null ? String(match.revenuePerHa) : "",
        currency: match.currency || "USD",
        notes: match.notes || "",
      });
    } else {
      setEconForm(EMPTY_ECON_FORM);
    }
  }, [showEconPanel, economicRows, selectedTreatmentId]);

  function flashNotice(message) {
    setNotice(message);
    window.setTimeout(() => {
      setNotice((current) => (current === message ? "" : current));
    }, 4500);
  }

  async function handleSaveEconomic(event) {
    event.preventDefault();
    if (!selectedExpId) return;
    setBusyAction("save-econ");
    setError("");
    try {
      await upsertEconomicResult(selectedExpId, {
        treatmentId: selectedTreatmentId || null,
        cropYieldTHa: econForm.cropYieldTHa === "" ? null : Number(econForm.cropYieldTHa),
        inputCostPerHa: econForm.inputCostPerHa === "" ? null : Number(econForm.inputCostPerHa),
        biocharCostPerTon: econForm.biocharCostPerTon === "" ? null : Number(econForm.biocharCostPerTon),
        revenuePerHa: econForm.revenuePerHa === "" ? null : Number(econForm.revenuePerHa),
        currency: econForm.currency,
        notes: econForm.notes.trim() || null,
      });
      await Promise.all([
        loadData(selectedExpId, selectedTreatmentId),
        loadEconomicRows(selectedExpId),
      ]);
      flashNotice("Đã lưu dữ liệu kinh tế & năng suất.");
    } catch (err) {
      setError(err.message || "Không thể lưu dữ liệu kinh tế.");
    } finally {
      setBusyAction("");
    }
  }

  async function handleGenerate(category, format) {
    if (!siteId) return;
    const key = `${category}-${format}`;
    setBusyAction(key);
    setError("");
    try {
      const created = await generateReport(siteId, {
        experimentId: selectedExpId || null,
        treatmentId: selectedTreatmentId || null,
        category,
        format,
      });
      setSavedReports((prev) => [created, ...prev]);
      flashNotice(`Đã tạo báo cáo "${created.title}" (${created.format}).`);
      await downloadReportFile(created);
    } catch (err) {
      setError(err.message || "Không thể tạo báo cáo.");
    } finally {
      setBusyAction("");
    }
  }

  async function handleDownload(report) {
    setBusyAction(`dl-${report.reportId}`);
    setError("");
    try {
      await downloadReportFile(report);
    } catch (err) {
      setError(err.message || "Không thể tải báo cáo.");
    } finally {
      setBusyAction("");
    }
  }

  async function handleDelete(reportId) {
    setBusyAction(`del-${reportId}`);
    setError("");
    try {
      await deleteReport(reportId);
      setSavedReports((prev) => prev.filter((item) => item.reportId !== reportId));
      flashNotice("Đã xóa báo cáo khỏi thư viện.");
    } catch (err) {
      setError(err.message || "Không thể xóa báo cáo.");
    } finally {
      setBusyAction("");
    }
  }

  const previewNetReturn = useMemo(() => {
    const rev = econForm.revenuePerHa === "" ? null : Number(econForm.revenuePerHa);
    const cost = econForm.inputCostPerHa === "" ? null : Number(econForm.inputCostPerHa);
    if (rev == null || cost == null || Number.isNaN(rev) || Number.isNaN(cost)) return null;
    return rev - cost;
  }, [econForm.revenuePerHa, econForm.inputCostPerHa]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return savedReports.filter((report) => {
      if (categoryFilter !== "ALL" && report.category !== categoryFilter) return false;
      if (!q) return true;
      const haystack = `${report.title || ""} ${report.cropSeason || ""} ${report.modelLabel || ""} ${report.format || ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [savedReports, categoryFilter, searchQuery]);

  const isBusy = Boolean(busyAction);

  return (
    <div className="rpt-page">
      <Intro
        title="Reports"
        subtitle={`Tổng hợp kỹ thuật, kinh tế và môi trường${garden?.name ? ` · ${garden.name}` : ""}.`}
        right={
          summary
            ? `${summary.activeSensorPlots}/${summary.plotCount} ô đất có cảm biến`
            : "Reporting"
        }
      />

      {/* 1. Scope & Actions Toolbar */}
      <section className="rpt-toolbar">
        <div className="rpt-toolbar-top">
          <div className="rpt-hero-copy">
            <span className="rpt-eyebrow">
              <Sparkles size={12} /> Season Reporting Studio
            </span>
            <h2>{summary?.cropSeason || "All Seasons"} · {summary?.modelLabel || "All Models"}</h2>
            <p>
              Xuất báo cáo tổng hợp hoặc theo từng trụ cột (Kỹ thuật, Kinh tế, Môi trường) ở định dạng PDF in ấn và Excel (CSV).
            </p>
          </div>

          <div className="rpt-action-group">
            {selectedExpId && (
              <button
                type="button"
                className={`rpt-btn ${showEconPanel ? "rpt-btn-soft" : ""}`}
                onClick={() => setShowEconPanel((prev) => !prev)}
              >
                <Calculator size={14} />
                {showEconPanel ? "Đóng nhập kinh tế" : "Nhập dữ liệu kinh tế"}
              </button>
            )}
            <button
              type="button"
              className="rpt-btn"
              onClick={() => handleGenerate("FULL_SEASON", "EXCEL")}
              disabled={isBusy || !siteId}
            >
              <FileSpreadsheet size={14} />
              Xuất Full Excel
            </button>
            <button
              type="button"
              className="rpt-btn rpt-btn-primary"
              onClick={() => handleGenerate("FULL_SEASON", "PDF")}
              disabled={isBusy || !siteId}
            >
              <Printer size={14} />
              {busyAction === "FULL_SEASON-PDF" ? "Đang tạo..." : "Tạo Full Report (PDF)"}
            </button>
          </div>
        </div>

        <div className="rpt-scope-row">
          <label className="rpt-field">
            <span>Thí nghiệm / Mùa vụ</span>
            <select
              className="rpt-select"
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

          <label className="rpt-field">
            <span>Nghiệm thức / Mô hình</span>
            <select
              className="rpt-select"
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

          <div className="rpt-scope-meta">
            <span className="rpt-pill rpt-pill-live">
              <span className="rpt-live-dot" />
              {loading
                ? "Đang đồng bộ..."
                : summary?.computedAt
                  ? `Cập nhật ${new Date(summary.computedAt).toLocaleTimeString()}`
                  : "Dữ liệu trực tiếp"}
            </span>
            <button
              type="button"
              className="rpt-btn rpt-btn-icon"
              onClick={() => loadData(selectedExpId, selectedTreatmentId)}
              disabled={loading || !siteId}
              title="Làm mới KPI"
              aria-label="Làm mới KPI"
            >
              <RefreshCw size={14} className={loading ? "rpt-spin" : ""} />
            </button>
          </div>
        </div>
      </section>

      {notice && (
        <div className="rpt-banner rpt-banner-success" role="status">
          <CheckCircle2 size={15} />
          <span>{notice}</span>
          <button type="button" className="rpt-banner-close" onClick={() => setNotice("")} aria-label="Đóng thông báo">
            <X size={14} />
          </button>
        </div>
      )}

      {error && (
        <div className="rpt-banner rpt-banner-error" role="alert">
          <AlertCircle size={15} />
          <span>{error}</span>
          <button type="button" className="rpt-banner-close" onClick={() => setError("")} aria-label="Đóng lỗi">
            <X size={14} />
          </button>
        </div>
      )}

      {/* 2. Collapsible Economic & Yield Data Panel */}
      {showEconPanel && selectedExpId && (
        <section className="rpt-econ-panel">
          <div className="rpt-section-head">
            <div>
              <span className="rpt-eyebrow">
                <DollarSign size={12} /> Economic Input
              </span>
              <h3>Dữ liệu kinh tế &amp; năng suất · {summary?.modelLabel || "Toàn thí nghiệm"}</h3>
              <p>Cập nhật năng suất, chi phí đầu vào và doanh thu để tự động tính lợi nhuận ròng trên báo cáo.</p>
            </div>
            <button
              type="button"
              className="rpt-btn rpt-btn-icon"
              onClick={() => setShowEconPanel(false)}
              aria-label="Đóng bảng nhập kinh tế"
            >
              <X size={14} />
            </button>
          </div>

          <div className="rpt-econ-layout">
            <form className="rpt-econ-form" onSubmit={handleSaveEconomic}>
              <div className="rpt-econ-grid">
                <label className="rpt-field">
                  <span>Năng suất (tấn/ha)</span>
                  <input
                    className="rpt-input"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="3.80"
                    value={econForm.cropYieldTHa}
                    onChange={(e) => setEconForm({ ...econForm, cropYieldTHa: e.target.value })}
                  />
                </label>

                <label className="rpt-field">
                  <span>Chi phí đầu vào / ha</span>
                  <input
                    className="rpt-input"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="428"
                    value={econForm.inputCostPerHa}
                    onChange={(e) => setEconForm({ ...econForm, inputCostPerHa: e.target.value })}
                  />
                </label>

                <label className="rpt-field">
                  <span>Chi phí Biochar / tấn</span>
                  <input
                    className="rpt-input"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="86"
                    value={econForm.biocharCostPerTon}
                    onChange={(e) => setEconForm({ ...econForm, biocharCostPerTon: e.target.value })}
                  />
                </label>

                <label className="rpt-field">
                  <span>Doanh thu / ha</span>
                  <input
                    className="rpt-input"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="1668"
                    value={econForm.revenuePerHa}
                    onChange={(e) => setEconForm({ ...econForm, revenuePerHa: e.target.value })}
                  />
                </label>

                <label className="rpt-field">
                  <span>Đơn vị tiền tệ</span>
                  <select
                    className="rpt-select"
                    value={econForm.currency}
                    onChange={(e) => setEconForm({ ...econForm, currency: e.target.value })}
                  >
                    <option value="USD">USD ($)</option>
                    <option value="VND">VND (₫)</option>
                  </select>
                </label>

                <label className="rpt-field">
                  <span>Ghi chú</span>
                  <input
                    className="rpt-input"
                    type="text"
                    placeholder="VD: Thu hoạch vụ Đông Xuân"
                    value={econForm.notes}
                    onChange={(e) => setEconForm({ ...econForm, notes: e.target.value })}
                  />
                </label>
              </div>

              <div className="rpt-econ-preview">
                <span>Lợi nhuận ròng ước tính / ha</span>
                <strong
                  className={
                    previewNetReturn == null
                      ? ""
                      : previewNetReturn >= 0
                        ? "is-pos"
                        : "is-neg"
                  }
                >
                  {previewNetReturn == null ? "—" : formatMoney(previewNetReturn, econForm.currency)}
                </strong>
              </div>

              <div className="rpt-econ-actions">
                <button
                  type="button"
                  className="rpt-btn"
                  onClick={() => setEconForm(EMPTY_ECON_FORM)}
                  disabled={isBusy}
                >
                  Xóa trắng
                </button>
                <button type="submit" className="rpt-btn rpt-btn-primary" disabled={isBusy}>
                  {busyAction === "save-econ" ? "Đang lưu..." : "Lưu dữ liệu kinh tế"}
                </button>
              </div>
            </form>

            <div className="rpt-econ-table-wrap">
              <div className="rpt-econ-table-head">
                <strong>Bản ghi đã lưu theo nghiệm thức</strong>
                <span>{economicRows.length} bản ghi</span>
              </div>
              {economicRows.length > 0 ? (
                <table className="rpt-mini-table">
                  <thead>
                    <tr>
                      <th>Nghiệm thức</th>
                      <th>Năng suất</th>
                      <th>Lợi nhuận ròng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {economicRows.map((row) => {
                      const isActive = (row.treatmentId || "") === selectedTreatmentId;
                      return (
                        <tr
                          key={row.resultId}
                          className={isActive ? "is-active" : ""}
                          onClick={() => setSelectedTreatmentId(row.treatmentId || "")}
                          title="Nhấp để chọn nghiệm thức này"
                        >
                          <td>
                            {row.treatmentCode
                              ? `${row.treatmentCode} · ${row.treatmentName || ""}`
                              : "Toàn thí nghiệm"}
                          </td>
                          <td>{row.cropYieldTHa != null ? `${row.cropYieldTHa} t/ha` : "—"}</td>
                          <td>{formatMoney(row.netReturnPerHa, row.currency)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className="rpt-mini-empty">
                  Chưa có bản ghi kinh tế nào cho thí nghiệm này. Nhập ở biểu mẫu bên cạnh để lưu.
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 3. Three-Pillar Performance Cards */}
      <section className="rpt-pillars" aria-label="Báo cáo theo trụ cột">
        {PILLARS.map((pillar) => {
          const PillarIcon = pillar.IconComp;
          const metrics = summary?.[pillar.key] || [];
          return (
            <article className={`rpt-pillar-card rpt-tone-${pillar.tone}`} key={pillar.id}>
              <div className="rpt-pillar-head">
                <span className="rpt-pillar-icon">
                  <PillarIcon size={18} />
                </span>
                <div className="rpt-pillar-title">
                  <span>{pillar.eyebrow}</span>
                  <h3>{pillar.title}</h3>
                </div>
              </div>

              <p className="rpt-pillar-desc">{pillar.description}</p>

              <div className="rpt-kpi-list">
                {metrics.length > 0 ? (
                  metrics.map((kpi) => (
                    <div className="rpt-kpi-item" key={kpi.kpiCode}>
                      <div className="rpt-kpi-left">
                        <span className="rpt-kpi-label">{kpi.label}</span>
                        {kpi.deltaText && <span className="rpt-kpi-delta">{kpi.deltaText}</span>}
                      </div>
                      <strong className="rpt-kpi-value">{kpi.displayValue}</strong>
                    </div>
                  ))
                ) : (
                  <div className="rpt-kpi-item">
                    <div className="rpt-kpi-left">
                      <span className="rpt-kpi-label">
                        {loading ? "Đang tính toán chỉ số..." : "Chưa có dữ liệu KPI"}
                      </span>
                    </div>
                    <strong className="rpt-kpi-value">—</strong>
                  </div>
                )}
              </div>

              <div className="rpt-pillar-foot">
                <button
                  type="button"
                  className="rpt-btn rpt-btn-soft"
                  onClick={() => handleGenerate(pillar.id, "PDF")}
                  disabled={isBusy || !siteId}
                >
                  <Printer size={13} />
                  {busyAction === `${pillar.id}-PDF` ? "Đang tạo..." : "In / PDF"}
                </button>
                <button
                  type="button"
                  className="rpt-btn"
                  onClick={() => handleGenerate(pillar.id, "EXCEL")}
                  disabled={isBusy || !siteId}
                >
                  <FileSpreadsheet size={13} />
                  {busyAction === `${pillar.id}-EXCEL` ? "Đang xuất..." : "Excel (CSV)"}
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {/* 4. Saved Report Library */}
      <section className="rpt-library">
        <div className="rpt-section-head">
          <div>
            <span className="rpt-eyebrow">
              <FileText size={12} /> Report Library
            </span>
            <h3>Thư viện báo cáo đã lưu</h3>
          </div>
          <span className="rpt-pill">{savedReports.length} bản ghi</span>
        </div>

        <div className="rpt-library-controls">
          <div className="rpt-tabs" role="tablist" aria-label="Lọc danh mục báo cáo">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={categoryFilter === tab.id}
                className={`rpt-tab ${categoryFilter === tab.id ? "is-active" : ""}`}
                onClick={() => setCategoryFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="rpt-search-box">
            <Search size={14} />
            <input
              type="search"
              className="rpt-input"
              placeholder="Tìm theo tiêu đề, mùa vụ, mô hình..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {filteredReports.length > 0 ? (
          <div className="rpt-table-wrap">
            <table className="rpt-table">
              <thead>
                <tr>
                  <th>Báo cáo</th>
                  <th>Danh mục</th>
                  <th>Định dạng</th>
                  <th>Dung lượng &amp; Thời gian</th>
                  <th style={{ textAlign: "right" }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredReports.map((report) => {
                  const meta = CATEGORY_BADGE[report.category] || CATEGORY_BADGE.TECHNICAL;
                  const DocIcon = meta.IconComp;
                  return (
                    <tr key={report.reportId}>
                      <td>
                        <div className="rpt-doc-cell">
                          <span className={`rpt-doc-icon is-${meta.tone}`}>
                            <DocIcon size={15} />
                          </span>
                          <div className="rpt-doc-info">
                            <strong>{report.title}</strong>
                            <span>
                              {report.cropSeason || "All seasons"} · {report.modelLabel || "All models"}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`rpt-badge rpt-badge-cat-${meta.tone}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td>
                        <span className="rpt-badge rpt-badge-fmt">
                          {report.format === "EXCEL" ? (
                            <FileSpreadsheet size={11} />
                          ) : (
                            <FileText size={11} />
                          )}
                          {report.format}
                        </span>
                      </td>
                      <td>
                        <div className="rpt-meta-cell">
                          <strong>{formatBytes(report.fileSizeBytes)}</strong>
                          <span>
                            {report.createdAt
                              ? new Date(report.createdAt).toLocaleString()
                              : "—"}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="rpt-row-actions">
                          <button
                            type="button"
                            className="rpt-btn"
                            onClick={() => handleDownload(report)}
                            disabled={isBusy}
                            title={report.format === "PDF" ? "Mở bản in PDF" : "Tải tệp CSV"}
                          >
                            <Download size={13} />
                            {report.format === "PDF" ? "In / Tải" : "Tải CSV"}
                          </button>
                          <button
                            type="button"
                            className="rpt-btn rpt-btn-icon rpt-btn-danger"
                            onClick={() => handleDelete(report.reportId)}
                            disabled={isBusy}
                            title="Xóa báo cáo"
                            aria-label={`Xóa ${report.title}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rpt-empty-state">
            <span className="rpt-empty-icon">
              <FileText size={20} />
            </span>
            <strong>Chưa có báo cáo nào phù hợp</strong>
            <p>
              {savedReports.length === 0
                ? "Nhấn “Tạo Full Report (PDF)” hoặc xuất từ các thẻ trụ cột phía trên để lưu bản chụp báo cáo đầu tiên."
                : "Thử đổi danh mục hoặc từ khóa tìm kiếm để xem các báo cáo đã lưu."}
            </p>
            {savedReports.length === 0 && siteId && (
              <button
                type="button"
                className="rpt-btn rpt-btn-primary"
                onClick={() => handleGenerate("FULL_SEASON", "PDF")}
                disabled={isBusy}
              >
                <Printer size={14} /> Tạo Full Report đầu tiên
              </button>
            )}
          </div>
        )}

        <div className="rpt-library-foot">
          <span>
            Hiển thị {filteredReports.length} / {savedReports.length} báo cáo
          </span>
          {(categoryFilter !== "ALL" || searchQuery) && (
            <button
              type="button"
              className="rpt-btn"
              onClick={() => {
                setCategoryFilter("ALL");
                setSearchQuery("");
              }}
            >
              Đặt lại bộ lọc
            </button>
          )}
        </div>
      </section>

      <PageFooter />
    </div>
  );
}
