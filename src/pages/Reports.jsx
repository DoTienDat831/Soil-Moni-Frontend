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
  Trash2,
  X,
} from "lucide-react";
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
import { useLanguage } from "../i18n/LanguageContext";
import "../styles/reports.css";

const UUID_PATTERN = /^[\da-f-]{36}$/i;

const EMPTY_ECON_FORM = {
  cropYieldTHa: "",
  inputCostPerHa: "",
  biocharCostPerTon: "",
  revenuePerHa: "",
  currency: "USD",
  notes: "",
};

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

function formatBytes(bytes) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatMoney(value, currency = "USD") {
  if (value == null || Number.isNaN(Number(value))) return "—";
  const num = Number(value);
  if (currency === "VND") return `${num.toLocaleString("vi-VN")} ₫`;
  return `$${num.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export default function Reports() {
  const { gardenId } = useParams();
  const { t, tx } = useLanguage();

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

  const pillars = useMemo(() => [
    { id: "TECHNICAL", key: "technical", title: tx("Kỹ thuật", "Technical"), tone: "green", IconComp: BarChart3 },
    { id: "ECONOMIC", key: "economic", title: tx("Kinh tế", "Economic"), tone: "blue", IconComp: DollarSign },
    { id: "ENVIRONMENTAL", key: "environmental", title: tx("Môi trường", "Environmental"), tone: "teal", IconComp: Leaf },
  ], [tx]);

  const categoryTabs = useMemo(() => [
    { id: "ALL", label: t("common.all") },
    { id: "FULL_SEASON", label: tx("Cả mùa vụ", "Full Season") },
    { id: "TECHNICAL", label: tx("Kỹ thuật", "Technical") },
    { id: "ECONOMIC", label: tx("Kinh tế", "Economic") },
    { id: "ENVIRONMENTAL", label: tx("Môi trường", "Environmental") },
  ], [t, tx]);

  const categoryBadge = useMemo(() => ({
    FULL_SEASON: { label: tx("Cả mùa vụ", "Full Season"), tone: "amber", IconComp: Layers },
    TECHNICAL: { label: tx("Kỹ thuật", "Technical"), tone: "green", IconComp: BarChart3 },
    ECONOMIC: { label: tx("Kinh tế", "Economic"), tone: "blue", IconComp: DollarSign },
    ENVIRONMENTAL: { label: tx("Môi trường", "Environmental"), tone: "teal", IconComp: Leaf },
  }), [tx]);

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

  const loadData = useCallback(async (expId, treatmentId) => {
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
      setError(err.message || tx("Không thể tải báo cáo.", "Could not load reports."));
    } finally {
      setLoading(false);
    }
  }, [siteId, tx]);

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
      .catch(() => { if (active) setExperiments([]); });
    return () => { active = false; };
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
    window.setTimeout(() => setNotice((c) => (c === message ? "" : c)), 4000);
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
      await Promise.all([loadData(selectedExpId, selectedTreatmentId), loadEconomicRows(selectedExpId)]);
      flashNotice(tx("Đã lưu dữ liệu kinh tế.", "Economic data saved."));
    } catch (err) {
      setError(err.message || tx("Không thể lưu.", "Could not save."));
    } finally {
      setBusyAction("");
    }
  }

  async function handleGenerate(category, format) {
    if (!siteId) return;
    setBusyAction(`${category}-${format}`);
    setError("");
    try {
      const created = await generateReport(siteId, {
        experimentId: selectedExpId || null,
        treatmentId: selectedTreatmentId || null,
        category,
        format,
      });
      setSavedReports((prev) => [created, ...prev]);
      flashNotice(tx(`Đã tạo "${created.title}".`, `Generated "${created.title}".`));
      await downloadReportFile(created);
    } catch (err) {
      setError(err.message || tx("Không thể tạo báo cáo.", "Could not generate report."));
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
      setError(err.message || tx("Không thể tải.", "Download failed."));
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
      flashNotice(tx("Đã xóa báo cáo.", "Report deleted."));
    } catch (err) {
      setError(err.message || tx("Không thể xóa.", "Delete failed."));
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
      return `${report.title || ""} ${report.cropSeason || ""} ${report.modelLabel || ""}`.toLowerCase().includes(q);
    });
  }, [savedReports, categoryFilter, searchQuery]);

  const isBusy = Boolean(busyAction);

  return (
    <div className="rpt-page">
      <section className="rpt-toolbar">
        <div className="rpt-toolbar-top">
          <div className="rpt-hero-copy">
            <h2>{summary?.cropSeason || tx("Tất cả mùa vụ", "All Seasons")} · {summary?.modelLabel || tx("Tất cả", "All")}</h2>
          </div>

          <div className="rpt-action-group">
            {selectedExpId && (
              <button type="button" className={`rpt-btn ${showEconPanel ? "rpt-btn-soft" : ""}`} onClick={() => setShowEconPanel((p) => !p)}>
                <Calculator size={14} /> {tx("Kinh tế", "Economic")}
              </button>
            )}
            <button type="button" className="rpt-btn" onClick={() => handleGenerate("FULL_SEASON", "EXCEL")} disabled={isBusy || !siteId}>
              <FileSpreadsheet size={14} /> Excel
            </button>
            <button type="button" className="rpt-btn rpt-btn-primary" onClick={() => handleGenerate("FULL_SEASON", "PDF")} disabled={isBusy || !siteId}>
              <Printer size={14} /> {tx("Tạo PDF", "Generate PDF")}
            </button>
          </div>
        </div>

        <div className="rpt-scope-row">
          <label className="rpt-field">
            <span>{tx("Thí nghiệm", "Experiment")}</span>
            <select className="rpt-select" value={selectedExpId} onChange={(e) => { setSelectedExpId(e.target.value); setSelectedTreatmentId(""); }}>
              <option value="">{tx("Tất cả mùa vụ", "All seasons")}</option>
              {experiments.map((exp) => (
                <option key={exp.experimentId} value={exp.experimentId}>{exp.name} · {exp.cropSeason}</option>
              ))}
            </select>
          </label>

          <label className="rpt-field">
            <span>{tx("Nghiệm thức", "Treatment")}</span>
            <select className="rpt-select" value={selectedTreatmentId} onChange={(e) => setSelectedTreatmentId(e.target.value)} disabled={!selectedExperiment}>
              <option value="">{tx("Tất cả", "All")}</option>
              {(selectedExperiment?.treatments || []).map((tr) => (
                <option key={tr.treatmentId} value={tr.treatmentId}>{tr.code} · {tr.name}</option>
              ))}
            </select>
          </label>

          <div className="rpt-scope-meta">
            <button type="button" className="rpt-btn rpt-btn-icon" onClick={() => loadData(selectedExpId, selectedTreatmentId)} disabled={loading || !siteId} aria-label={t("common.refresh")}>
              <RefreshCw size={14} className={loading ? "rpt-spin" : ""} />
            </button>
          </div>
        </div>
      </section>

      {notice && (
        <div className="rpt-banner rpt-banner-success" role="status">
          <CheckCircle2 size={15} /><span>{notice}</span>
          <button type="button" className="rpt-banner-close" onClick={() => setNotice("")}><X size={14} /></button>
        </div>
      )}
      {error && (
        <div className="rpt-banner rpt-banner-error" role="alert">
          <AlertCircle size={15} /><span>{error}</span>
          <button type="button" className="rpt-banner-close" onClick={() => setError("")}><X size={14} /></button>
        </div>
      )}

      {showEconPanel && selectedExpId && (
        <section className="rpt-econ-panel">
          <div className="rpt-section-head">
            <h3>{tx("Dữ liệu kinh tế", "Economic Data")}</h3>
            <button type="button" className="rpt-btn rpt-btn-icon" onClick={() => setShowEconPanel(false)}><X size={14} /></button>
          </div>

          <div className="rpt-econ-layout">
            <form className="rpt-econ-form" onSubmit={handleSaveEconomic}>
              <div className="rpt-econ-grid">
                <label className="rpt-field">
                  <span>{tx("Năng suất (t/ha)", "Yield (t/ha)")}</span>
                  <input className="rpt-input" type="number" step="0.01" min="0" value={econForm.cropYieldTHa} onChange={(e) => setEconForm({ ...econForm, cropYieldTHa: e.target.value })} />
                </label>
                <label className="rpt-field">
                  <span>{tx("Chi phí / ha", "Cost / ha")}</span>
                  <input className="rpt-input" type="number" step="0.01" min="0" value={econForm.inputCostPerHa} onChange={(e) => setEconForm({ ...econForm, inputCostPerHa: e.target.value })} />
                </label>
                <label className="rpt-field">
                  <span>{tx("Biochar / tấn", "Biochar / t")}</span>
                  <input className="rpt-input" type="number" step="0.01" min="0" value={econForm.biocharCostPerTon} onChange={(e) => setEconForm({ ...econForm, biocharCostPerTon: e.target.value })} />
                </label>
                <label className="rpt-field">
                  <span>{tx("Doanh thu / ha", "Revenue / ha")}</span>
                  <input className="rpt-input" type="number" step="0.01" min="0" value={econForm.revenuePerHa} onChange={(e) => setEconForm({ ...econForm, revenuePerHa: e.target.value })} />
                </label>
                <label className="rpt-field">
                  <span>{tx("Tiền tệ", "Currency")}</span>
                  <select className="rpt-select" value={econForm.currency} onChange={(e) => setEconForm({ ...econForm, currency: e.target.value })}>
                    <option value="USD">USD ($)</option>
                    <option value="VND">VND (₫)</option>
                  </select>
                </label>
                <label className="rpt-field">
                  <span>{tx("Ghi chú", "Notes")}</span>
                  <input className="rpt-input" type="text" value={econForm.notes} onChange={(e) => setEconForm({ ...econForm, notes: e.target.value })} />
                </label>
              </div>

              <div className="rpt-econ-preview">
                <span>{tx("Lợi nhuận ròng / ha", "Net return / ha")}</span>
                <strong className={previewNetReturn == null ? "" : previewNetReturn >= 0 ? "is-pos" : "is-neg"}>
                  {previewNetReturn == null ? "—" : formatMoney(previewNetReturn, econForm.currency)}
                </strong>
              </div>

              <div className="rpt-econ-actions">
                <button type="submit" className="rpt-btn rpt-btn-primary" disabled={isBusy}>
                  {busyAction === "save-econ" ? t("common.saving") : t("common.save")}
                </button>
              </div>
            </form>

            <div className="rpt-econ-table-wrap">
              <div className="rpt-econ-table-head">
                <strong>{tx("Đã lưu", "Saved")}</strong>
                <span>{economicRows.length}</span>
              </div>
              {economicRows.length > 0 ? (
                <table className="rpt-mini-table">
                  <thead>
                    <tr>
                      <th>{tx("Nghiệm thức", "Treatment")}</th>
                      <th>{tx("Năng suất", "Yield")}</th>
                      <th>{tx("Lợi nhuận", "Net")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {economicRows.map((row) => (
                      <tr
                        key={row.resultId}
                        className={(row.treatmentId || "") === selectedTreatmentId ? "is-active" : ""}
                        onClick={() => setSelectedTreatmentId(row.treatmentId || "")}
                      >
                        <td>{row.treatmentCode || tx("Chung", "All")}</td>
                        <td>{row.cropYieldTHa != null ? `${row.cropYieldTHa}` : "—"}</td>
                        <td>{formatMoney(row.netReturnPerHa, row.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="rpt-mini-empty">{t("common.noData")}</div>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="rpt-pillars">
        {pillars.map((pillar) => {
          const PillarIcon = pillar.IconComp;
          const metrics = summary?.[pillar.key] || [];
          return (
            <article className={`rpt-pillar-card rpt-tone-${pillar.tone}`} key={pillar.id}>
              <div className="rpt-pillar-head">
                <span className="rpt-pillar-icon"><PillarIcon size={18} /></span>
                <div className="rpt-pillar-title"><h3>{pillar.title}</h3></div>
              </div>

              <div className="rpt-kpi-list">
                {metrics.length > 0 ? metrics.map((kpi) => (
                  <div className="rpt-kpi-item" key={kpi.kpiCode}>
                    <span className="rpt-kpi-label">{localizeKpiLabel(kpi, tx)}</span>
                    <strong className="rpt-kpi-value">{kpi.displayValue}</strong>
                  </div>
                )) : (
                  <div className="rpt-kpi-item">
                    <span className="rpt-kpi-label">{loading ? t("common.loading") : t("common.noData")}</span>
                    <strong className="rpt-kpi-value">—</strong>
                  </div>
                )}
              </div>

              <div className="rpt-pillar-foot">
                <button type="button" className="rpt-btn rpt-btn-soft" onClick={() => handleGenerate(pillar.id, "PDF")} disabled={isBusy || !siteId}>
                  <Printer size={13} /> PDF
                </button>
                <button type="button" className="rpt-btn" onClick={() => handleGenerate(pillar.id, "EXCEL")} disabled={isBusy || !siteId}>
                  <FileSpreadsheet size={13} /> Excel
                </button>
              </div>
            </article>
          );
        })}
      </section>

      <section className="rpt-library">
        <div className="rpt-section-head">
          <h3>{tx("Thư viện báo cáo", "Report Library")} ({savedReports.length})</h3>
        </div>

        <div className="rpt-library-controls">
          <div className="rpt-tabs" role="tablist">
            {categoryTabs.map((tab) => (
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
              placeholder={t("common.search")}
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
                  <th>{tx("Báo cáo", "Report")}</th>
                  <th>{tx("Danh mục", "Category")}</th>
                  <th>{tx("Định dạng", "Format")}</th>
                  <th>{tx("Dung lượng", "Size")}</th>
                  <th style={{ textAlign: "right" }}>{tx("Thao tác", "Actions")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredReports.map((report) => {
                  const meta = categoryBadge[report.category] || categoryBadge.TECHNICAL;
                  const DocIcon = meta.IconComp;
                  return (
                    <tr key={report.reportId}>
                      <td>
                        <div className="rpt-doc-cell">
                          <span className={`rpt-doc-icon is-${meta.tone}`}><DocIcon size={15} /></span>
                          <div className="rpt-doc-info"><strong>{report.title}</strong></div>
                        </div>
                      </td>
                      <td><span className={`rpt-badge rpt-badge-cat-${meta.tone}`}>{meta.label}</span></td>
                      <td>
                        <span className="rpt-badge rpt-badge-fmt">
                          {report.format === "EXCEL" ? <FileSpreadsheet size={11} /> : <FileText size={11} />}
                          {report.format}
                        </span>
                      </td>
                      <td>{formatBytes(report.fileSizeBytes)}</td>
                      <td>
                        <div className="rpt-row-actions">
                          <button type="button" className="rpt-btn" onClick={() => handleDownload(report)} disabled={isBusy}>
                            <Download size={13} /> {tx("Tải", "Download")}
                          </button>
                          <button type="button" className="rpt-btn rpt-btn-icon rpt-btn-danger" onClick={() => handleDelete(report.reportId)} disabled={isBusy} aria-label={t("common.delete")}>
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
            <strong>{t("common.noData")}</strong>
          </div>
        )}
      </section>
    </div>
  );
}
