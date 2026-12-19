import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router";
import {
  AlertCircle,
  CheckCircle2,
  FlaskConical,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Intro } from "../components/Shared";
import { getGarden } from "../services/gardens";
import {
  createLabMethod,
  createLabSample,
  deleteLabMethod,
  deleteLabSample,
  getLabComparison,
  getLabMethods,
  getLabOverview,
  getLabSamples,
  upsertLabResult,
} from "../services/laboratory";
import { useLanguage } from "../i18n/LanguageContext";
import "../styles/laboratory-data.css";

const UUID_PATTERN = /^[\da-f-]{36}$/i;

const EMPTY_RESULT_FORM = {
  methodId: "",
  ph: "",
  ecMsCm: "",
  moisturePct: "",
  organicCarbonPct: "",
  nitrogenMgKg: "",
  phosphorusMgKg: "",
  potassiumMgKg: "",
  analystName: "",
  labName: "",
};

const EMPTY_METHOD_FORM = {
  methodCode: "",
  name: "",
  parameterCode: "SOIL_PH",
  unit: "pH",
  toleranceAbs: "0.5",
  standardRef: "",
};

function StatusBadge({ status, tx }) {
  const key = String(status || "PROCESSING").toLowerCase();
  const labelMap = {
    matched: tx("Khớp", "Matched"),
    review: tx("Xem xét", "Review"),
    processing: tx("Đang xử lý", "Processing"),
    pending: tx("Chờ KQ", "Pending"),
    no_sensor: tx("Không có sensor", "No sensor"),
  };
  return <span className={`lab-badge lab-badge-${key}`}>{labelMap[key] || status}</span>;
}

function paramLabel(code, tx) {
  return {
    SOIL_PH: "pH",
    SOIL_MOISTURE: tx("Độ ẩm", "Moisture"),
    SOIL_EC: "EC",
    ORGANIC_CARBON: tx("Carbon hữu cơ", "Organic C"),
    SOIL_N: tx("Đạm (N)", "Nitrogen (N)"),
    SOIL_P: tx("Lân (P)", "Phosphorus (P)"),
    SOIL_K: tx("Kali (K)", "Potassium (K)"),
  }[code] || code;
}

export default function LaboratoryData() {
  const { gardenId } = useParams();
  const { t, tx } = useLanguage();

  const [activeTab, setActiveTab] = useState("samples");
  const [plots, setPlots] = useState([]);
  const [overview, setOverview] = useState(null);
  const [samples, setSamples] = useState([]);
  const [methods, setMethods] = useState([]);
  const [selectedSampleId, setSelectedSampleId] = useState("");
  const [comparison, setComparison] = useState(null);

  const [statusFilter, setStatusFilter] = useState("ALL");
  const [query, setQuery] = useState("");

  const [showSampleModal, setShowSampleModal] = useState(false);
  const [sampleForm, setSampleForm] = useState(() => ({
    plotId: "",
    sampleType: "SOIL",
    depthCm: "0–15 cm",
    collectedDate: new Date().toISOString().slice(0, 10),
    collectedBy: "",
    notes: "",
  }));

  const [editingResult, setEditingResult] = useState(false);
  const [resultForm, setResultForm] = useState(EMPTY_RESULT_FORM);
  const [methodForm, setMethodForm] = useState(EMPTY_METHOD_FORM);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const cachedGarden = useMemo(() => {
    try {
      const v = JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null");
      return v && (!gardenId || v.id === gardenId) ? v : null;
    } catch {
      return null;
    }
  }, [gardenId]);

  const siteId =
    gardenId && UUID_PATTERN.test(gardenId)
      ? gardenId
      : cachedGarden?.id && UUID_PATTERN.test(cachedGarden.id)
        ? cachedGarden.id
        : null;

  const flashNotice = useCallback((msg) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((c) => (c === msg ? "" : c)), 3500);
  }, []);

  const loadAll = useCallback(async () => {
    if (!siteId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [ov, sampleList, methodList, gardenData] = await Promise.all([
        getLabOverview(siteId),
        getLabSamples(siteId),
        getLabMethods(siteId),
        getGarden(siteId).catch(() => cachedGarden),
      ]);
      const list = Array.isArray(sampleList) ? sampleList : [];
      setOverview(ov);
      setSamples(list);
      setMethods(Array.isArray(methodList) ? methodList : []);
      setPlots(gardenData?.beds || []);
      setSelectedSampleId((prev) => (prev && list.some((s) => s.sampleId === prev) ? prev : list[0]?.sampleId || ""));
    } catch (err) {
      setError(err.message || tx("Không thể tải dữ liệu Lab.", "Could not load lab data."));
    } finally {
      setLoading(false);
    }
  }, [siteId, cachedGarden, tx]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const selectedSample = useMemo(
    () => samples.find((s) => s.sampleId === selectedSampleId) || null,
    [samples, selectedSampleId]
  );

  useEffect(() => {
    if (!selectedSampleId) {
      setComparison(null);
      return undefined;
    }
    let active = true;
    getLabComparison(selectedSampleId)
      .then((data) => { if (active) setComparison(data); })
      .catch(() => { if (active) setComparison(null); });
    return () => { active = false; };
  }, [selectedSampleId, samples]);

  function openResultEditor() {
    if (!selectedSample) return;
    setResultForm({
      methodId: selectedSample.methodId || "",
      ph: selectedSample.ph != null ? String(selectedSample.ph) : "",
      ecMsCm: selectedSample.ecMsCm != null ? String(selectedSample.ecMsCm) : "",
      moisturePct: selectedSample.moisturePct != null ? String(selectedSample.moisturePct) : "",
      organicCarbonPct: selectedSample.organicCarbonPct != null ? String(selectedSample.organicCarbonPct) : "",
      nitrogenMgKg: selectedSample.nitrogenMgKg != null ? String(selectedSample.nitrogenMgKg) : "",
      phosphorusMgKg: selectedSample.phosphorusMgKg != null ? String(selectedSample.phosphorusMgKg) : "",
      potassiumMgKg: selectedSample.potassiumMgKg != null ? String(selectedSample.potassiumMgKg) : "",
      analystName: selectedSample.analystName || "",
      labName: selectedSample.labName || "",
    });
    setEditingResult(true);
  }

  async function handleCreateSample(event) {
    event.preventDefault();
    if (!siteId) return;
    setBusy(true);
    setError("");
    try {
      const collectedAt = sampleForm.collectedDate
        ? new Date(`${sampleForm.collectedDate}T08:00:00Z`).toISOString()
        : new Date().toISOString();
      const created = await createLabSample(siteId, {
        plotId: sampleForm.plotId || null,
        sampleType: sampleForm.sampleType,
        depthCm: sampleForm.depthCm,
        collectedAt,
        collectedBy: sampleForm.collectedBy || null,
        notes: sampleForm.notes || null,
      });
      setShowSampleModal(false);
      await loadAll();
      setSelectedSampleId(created.sampleId);
      flashNotice(tx(`Đã thêm mẫu ${created.sampleCode}.`, `Added sample ${created.sampleCode}.`));
    } catch (err) {
      setError(err.message || tx("Không thể thêm mẫu.", "Could not create sample."));
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveResult(event) {
    event.preventDefault();
    if (!selectedSample) return;
    setBusy(true);
    setError("");
    try {
      await upsertLabResult(selectedSample.sampleId, {
        methodId: resultForm.methodId || null,
        ph: resultForm.ph === "" ? null : Number(resultForm.ph),
        ecMsCm: resultForm.ecMsCm === "" ? null : Number(resultForm.ecMsCm),
        moisturePct: resultForm.moisturePct === "" ? null : Number(resultForm.moisturePct),
        organicCarbonPct: resultForm.organicCarbonPct === "" ? null : Number(resultForm.organicCarbonPct),
        nitrogenMgKg: resultForm.nitrogenMgKg === "" ? null : Number(resultForm.nitrogenMgKg),
        phosphorusMgKg: resultForm.phosphorusMgKg === "" ? null : Number(resultForm.phosphorusMgKg),
        potassiumMgKg: resultForm.potassiumMgKg === "" ? null : Number(resultForm.potassiumMgKg),
        analystName: resultForm.analystName || null,
        labName: resultForm.labName || null,
      });
      setEditingResult(false);
      await loadAll();
      flashNotice(tx("Đã lưu kết quả Lab & cập nhật đối chiếu.", "Lab results saved."));
    } catch (err) {
      setError(err.message || tx("Không thể lưu kết quả.", "Could not save result."));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSample(sampleId) {
    setBusy(true);
    setError("");
    try {
      await deleteLabSample(sampleId);
      await loadAll();
      flashNotice(tx("Đã xóa mẫu.", "Sample deleted."));
    } catch (err) {
      setError(err.message || tx("Không thể xóa mẫu.", "Delete failed."));
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateMethod(event) {
    event.preventDefault();
    if (!siteId) return;
    setBusy(true);
    setError("");
    try {
      await createLabMethod(siteId, {
        methodCode: methodForm.methodCode,
        name: methodForm.name,
        parameterCode: methodForm.parameterCode,
        unit: methodForm.unit || null,
        toleranceAbs: methodForm.toleranceAbs === "" ? null : Number(methodForm.toleranceAbs),
        standardRef: methodForm.standardRef || null,
      });
      setMethodForm(EMPTY_METHOD_FORM);
      await loadAll();
      flashNotice(tx("Đã thêm phương pháp phân tích.", "Method added."));
    } catch (err) {
      setError(err.message || tx("Không thể thêm phương pháp.", "Could not add method."));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteMethod(methodId) {
    setBusy(true);
    setError("");
    try {
      await deleteLabMethod(methodId);
      await loadAll();
      flashNotice(tx("Đã xóa phương pháp.", "Method deleted."));
    } catch (err) {
      setError(err.message || tx("Không thể xóa.", "Delete failed."));
    } finally {
      setBusy(false);
    }
  }

  const visibleSamples = useMemo(() => {
    const q = query.trim().toLowerCase();
    return samples.filter((s) => {
      if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
      if (!q) return true;
      return `${s.sampleCode} ${s.plotName || ""} ${s.treatmentLabel || ""}`.toLowerCase().includes(q);
    });
  }, [samples, statusFilter, query]);

  return (
    <div className="lab-page">
      <Intro right={overview ? `${overview.totalSamples}` : null} />

      <div className="lab-top-bar">
        <div className="lab-tabs" role="tablist">
          <button type="button" className={`lab-tab ${activeTab === "samples" ? "is-active" : ""}`} onClick={() => setActiveTab("samples")}>
            {tx("Mẫu & Kết quả", "Samples & Results")} ({samples.length})
          </button>
          <button type="button" className={`lab-tab ${activeTab === "methods" ? "is-active" : ""}`} onClick={() => setActiveTab("methods")}>
            {tx("Phương pháp", "Methods")} ({methods.length})
          </button>
        </div>

        <div className="lab-actions">
          <button type="button" className="lab-btn lab-btn-icon" onClick={loadAll} disabled={loading} aria-label={t("common.refresh")}>
            <RefreshCw size={14} />
          </button>
          {activeTab === "samples" && (
            <button type="button" className="lab-btn lab-btn-primary" onClick={() => setShowSampleModal(true)} disabled={!siteId}>
              <Plus size={15} /> {tx("Thêm mẫu", "Add sample")}
            </button>
          )}
        </div>
      </div>

      {notice && <div className="lab-banner lab-banner-ok" role="status"><CheckCircle2 size={15} />{notice}</div>}
      {error && <div className="lab-banner lab-banner-err" role="alert"><AlertCircle size={15} />{error}</div>}

      <div className="lab-kpi-grid">
        <article className="panel lab-kpi">
          <span>{tx("Tổng mẫu", "Total samples")}</span>
          <strong>{overview?.totalSamples ?? 0}</strong>
        </article>
        <article className="panel lab-kpi">
          <span>{tx("Đã có kết quả", "Completed")}</span>
          <strong>{overview?.completedSamples ?? 0}</strong>
        </article>
        <article className="panel lab-kpi">
          <span>{tx("Khớp cảm biến", "Matched")}</span>
          <strong>{overview?.matchedSamples ?? 0}</strong>
        </article>
        <article className="panel lab-kpi">
          <span>{tx("Cần xem xét", "Review")}</span>
          <strong>{overview?.reviewSamples ?? 0}</strong>
        </article>
      </div>

      {activeTab === "samples" ? (
        <div className="lab-main-grid">
          <section className="panel lab-card">
            <div className="lab-toolbar">
              <div className="lab-tabs">
                {[
                  ["ALL", t("common.all")],
                  ["MATCHED", tx("Khớp", "Matched")],
                  ["REVIEW", tx("Xem xét", "Review")],
                  ["PROCESSING", tx("Đang xử lý", "Processing")],
                ].map(([id, label]) => (
                  <button key={id} type="button" className={`lab-tab ${statusFilter === id ? "is-active" : ""}`} onClick={() => setStatusFilter(id)}>
                    {label}
                  </button>
                ))}
              </div>
              <label className="lab-search">
                <Search size={14} />
                <input className="lab-input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("common.search")} />
              </label>
            </div>

            <div className="lab-table-wrap">
              <table className="lab-table">
                <thead>
                  <tr>
                    <th>{tx("Mã mẫu", "Sample")}</th>
                    <th>{tx("Ô đất", "Plot")}</th>
                    <th>pH</th>
                    <th>EC</th>
                    <th>OC</th>
                    <th>N · P · K</th>
                    <th>{tx("Trạng thái", "Status")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {visibleSamples.map((s) => (
                    <tr
                      key={s.sampleId}
                      className={selectedSampleId === s.sampleId ? "is-selected" : ""}
                      onClick={() => { setSelectedSampleId(s.sampleId); setEditingResult(false); }}
                    >
                      <td><strong>{s.sampleCode}</strong></td>
                      <td>{s.plotName || "—"}</td>
                      <td>{s.ph ?? "—"}</td>
                      <td>{s.ecMsCm ?? "—"}</td>
                      <td>{s.organicCarbonPct != null ? `${s.organicCarbonPct}%` : "—"}</td>
                      <td>{s.nitrogenMgKg ?? "—"} · {s.phosphorusMgKg ?? "—"} · {s.potassiumMgKg ?? "—"}</td>
                      <td><StatusBadge status={s.status} tx={tx} /></td>
                      <td>
                        <button
                          type="button"
                          className="lab-btn lab-btn-icon lab-btn-danger"
                          onClick={(e) => { e.stopPropagation(); handleDeleteSample(s.sampleId); }}
                          disabled={busy}
                          aria-label={t("common.delete")}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {visibleSamples.length === 0 && (
                <div className="lab-empty">{loading ? t("common.loading") : t("common.noData")}</div>
              )}
            </div>
          </section>

          <aside className="panel lab-card">
            <div className="lab-card-head">
              <h3>{selectedSample ? selectedSample.sampleCode : tx("Chi tiết mẫu", "Sample detail")}</h3>
              {selectedSample && (
                <div className="lab-actions">
                  <StatusBadge status={selectedSample.status} tx={tx} />
                  <button type="button" className="lab-btn" onClick={() => (editingResult ? setEditingResult(false) : openResultEditor())}>
                    <Pencil size={13} /> {editingResult ? t("common.close") : tx("Nhập KQ", "Edit result")}
                  </button>
                </div>
              )}
            </div>

            {selectedSample ? (
              <>
                <div className="lab-meta-grid">
                  <div className="lab-meta-box">
                    <span>{tx("Ô đất", "Plot")}</span>
                    <strong>{selectedSample.plotName || "—"}</strong>
                  </div>
                  <div className="lab-meta-box">
                    <span>{tx("Loại / Độ sâu", "Type / Depth")}</span>
                    <strong>
                      {selectedSample.sampleType === "SOLUTION" ? tx("Dung dịch", "Solution") : tx("Đất", "Soil")} · {selectedSample.depthCm}
                    </strong>
                  </div>
                </div>

                {editingResult && (
                  <form className="lab-form-grid" onSubmit={handleSaveResult}>
                    <label className="lab-field">
                      pH
                      <input className="lab-input" type="number" step="0.01" min="0" max="14" value={resultForm.ph} onChange={(e) => setResultForm({ ...resultForm, ph: e.target.value })} />
                    </label>
                    <label className="lab-field">
                      EC (mS/cm)
                      <input className="lab-input" type="number" step="0.01" min="0" value={resultForm.ecMsCm} onChange={(e) => setResultForm({ ...resultForm, ecMsCm: e.target.value })} />
                    </label>
                    <label className="lab-field">
                      {tx("Độ ẩm (%)", "Moisture (%)")}
                      <input className="lab-input" type="number" step="0.1" min="0" max="100" value={resultForm.moisturePct} onChange={(e) => setResultForm({ ...resultForm, moisturePct: e.target.value })} />
                    </label>
                    <label className="lab-field">
                      {tx("Carbon hữu cơ (%)", "Organic C (%)")}
                      <input className="lab-input" type="number" step="0.01" min="0" max="100" value={resultForm.organicCarbonPct} onChange={(e) => setResultForm({ ...resultForm, organicCarbonPct: e.target.value })} />
                    </label>
                    <label className="lab-field">
                      N (mg/kg)
                      <input className="lab-input" type="number" step="0.1" min="0" value={resultForm.nitrogenMgKg} onChange={(e) => setResultForm({ ...resultForm, nitrogenMgKg: e.target.value })} />
                    </label>
                    <label className="lab-field">
                      P (mg/kg)
                      <input className="lab-input" type="number" step="0.1" min="0" value={resultForm.phosphorusMgKg} onChange={(e) => setResultForm({ ...resultForm, phosphorusMgKg: e.target.value })} />
                    </label>
                    <label className="lab-field">
                      K (mg/kg)
                      <input className="lab-input" type="number" step="0.1" min="0" value={resultForm.potassiumMgKg} onChange={(e) => setResultForm({ ...resultForm, potassiumMgKg: e.target.value })} />
                    </label>
                    <label className="lab-field">
                      {tx("Phương pháp", "Method")}
                      <select className="lab-select" value={resultForm.methodId} onChange={(e) => setResultForm({ ...resultForm, methodId: e.target.value })}>
                        <option value="">—</option>
                        {methods.map((m) => (
                          <option key={m.methodId} value={m.methodId}>{m.methodCode} · {m.name}</option>
                        ))}
                      </select>
                    </label>
                    <div className="lab-form-actions">
                      <button type="button" className="lab-btn" onClick={() => setEditingResult(false)}>{t("common.cancel")}</button>
                      <button type="submit" className="lab-btn lab-btn-primary" disabled={busy}>{busy ? t("common.saving") : t("common.save")}</button>
                    </div>
                  </form>
                )}

                <div className="lab-card-head" style={{ marginTop: 4 }}>
                  <h3>{tx("Đối chiếu Sensor vs. Lab", "Sensor vs. Lab")}</h3>
                </div>
                <div className="lab-table-wrap">
                  <table className="lab-table" style={{ minWidth: 0 }}>
                    <thead>
                      <tr>
                        <th>{tx("Chỉ tiêu", "Metric")}</th>
                        <th>Sensor</th>
                        <th>Lab</th>
                        <th>{tx("Lệch", "Diff")}</th>
                        <th>{tx("Đánh giá", "Status")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(comparison?.items || []).map((item) => (
                        <tr key={item.parameterCode} style={{ cursor: "default" }}>
                          <td><strong>{paramLabel(item.parameterCode, tx)}</strong></td>
                          <td>{item.sensorValue ?? "—"}</td>
                          <td>{item.labValue ?? "—"}</td>
                          <td>{item.difference != null ? (Number(item.difference) > 0 ? `+${item.difference}` : item.difference) : "—"}</td>
                          <td><StatusBadge status={item.status} tx={tx} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="lab-empty">
                <FlaskConical size={22} />
                <div>{t("common.noData")}</div>
              </div>
            )}
          </aside>
        </div>
      ) : (
        <section className="panel lab-card">
          <div className="lab-card-head">
            <h3>{tx("Danh mục phương pháp Lab", "Lab Methods")}</h3>
          </div>
          <form className="lab-form-grid" onSubmit={handleCreateMethod}>
            <label className="lab-field">
              {tx("Mã phương pháp", "Method code")}
              <input className="lab-input" required placeholder="PH-H2O-1-5" value={methodForm.methodCode} onChange={(e) => setMethodForm({ ...methodForm, methodCode: e.target.value })} />
            </label>
            <label className="lab-field">
              {tx("Tên phương pháp", "Method name")}
              <input className="lab-input" required value={methodForm.name} onChange={(e) => setMethodForm({ ...methodForm, name: e.target.value })} />
            </label>
            <label className="lab-field">
              {tx("Chỉ tiêu", "Parameter")}
              <select className="lab-select" value={methodForm.parameterCode} onChange={(e) => setMethodForm({ ...methodForm, parameterCode: e.target.value })}>
                <option value="SOIL_PH">SOIL_PH</option>
                <option value="SOIL_EC">SOIL_EC</option>
                <option value="SOIL_MOISTURE">SOIL_MOISTURE</option>
                <option value="ORGANIC_CARBON">ORGANIC_CARBON</option>
                <option value="SOIL_N">SOIL_N</option>
                <option value="SOIL_P">SOIL_P</option>
                <option value="SOIL_K">SOIL_K</option>
              </select>
            </label>
            <label className="lab-field">
              {tx("Sai số cho phép", "Tolerance")}
              <input className="lab-input" type="number" step="0.01" min="0" value={methodForm.toleranceAbs} onChange={(e) => setMethodForm({ ...methodForm, toleranceAbs: e.target.value })} />
            </label>
            <label className="lab-field">
              {tx("Đơn vị", "Unit")}
              <input className="lab-input" value={methodForm.unit} onChange={(e) => setMethodForm({ ...methodForm, unit: e.target.value })} />
            </label>
            <label className="lab-field">
              {tx("Tiêu chuẩn", "Standard")}
              <input className="lab-input" placeholder="TCVN / ISO" value={methodForm.standardRef} onChange={(e) => setMethodForm({ ...methodForm, standardRef: e.target.value })} />
            </label>
            <div className="lab-form-actions">
              <button type="submit" className="lab-btn lab-btn-primary" disabled={busy || !siteId}>
                <Plus size={14} /> {t("common.add")}
              </button>
            </div>
          </form>

          <div className="lab-table-wrap">
            <table className="lab-table">
              <thead>
                <tr>
                  <th>{tx("Mã", "Code")}</th>
                  <th>{tx("Tên", "Name")}</th>
                  <th>{tx("Chỉ tiêu", "Parameter")}</th>
                  <th>{tx("Sai số", "Tolerance")}</th>
                  <th>{tx("Tiêu chuẩn", "Standard")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {methods.map((m) => (
                  <tr key={m.methodId} style={{ cursor: "default" }}>
                    <td><strong>{m.methodCode}</strong></td>
                    <td>{m.name}</td>
                    <td>{paramLabel(m.parameterCode, tx)}</td>
                    <td>±{m.toleranceAbs ?? "—"} {m.unit || ""}</td>
                    <td>{m.standardRef || "—"}</td>
                    <td>
                      <button type="button" className="lab-btn lab-btn-icon lab-btn-danger" onClick={() => handleDeleteMethod(m.methodId)} disabled={busy}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {showSampleModal && (
        <div className="lab-modal-backdrop" role="presentation">
          <form className="lab-modal" onSubmit={handleCreateSample}>
            <button type="button" className="lab-modal-close" onClick={() => setShowSampleModal(false)}><X size={16} /></button>
            <h3>{tx("Thêm mẫu Lab", "Add lab sample")}</h3>
            <label className="lab-field">
              {tx("Ô đất", "Plot")}
              <select className="lab-select" value={sampleForm.plotId} onChange={(e) => setSampleForm({ ...sampleForm, plotId: e.target.value })}>
                <option value="">{tx("Không chọn ô cụ thể", "Garden-wide")}</option>
                {plots.map((p) => (
                  <option key={p.id || p.plotId} value={p.id || p.plotId}>{p.name}</option>
                ))}
              </select>
            </label>
            <label className="lab-field">
              {tx("Loại mẫu", "Sample type")}
              <select className="lab-select" value={sampleForm.sampleType} onChange={(e) => setSampleForm({ ...sampleForm, sampleType: e.target.value })}>
                <option value="SOIL">{tx("Mẫu đất", "Soil")}</option>
                <option value="SOLUTION">{tx("Dung dịch", "Solution")}</option>
              </select>
            </label>
            <label className="lab-field">
              {tx("Độ sâu", "Depth")}
              <select className="lab-select" value={sampleForm.depthCm} onChange={(e) => setSampleForm({ ...sampleForm, depthCm: e.target.value })}>
                <option value="0–15 cm">0–15 cm</option>
                <option value="15–30 cm">15–30 cm</option>
                <option value="Composite">Composite</option>
              </select>
            </label>
            <label className="lab-field">
              {tx("Ngày lấy mẫu", "Collection date")}
              <input className="lab-input" type="date" required value={sampleForm.collectedDate} onChange={(e) => setSampleForm({ ...sampleForm, collectedDate: e.target.value })} />
            </label>
            <label className="lab-field">
              {tx("Người lấy mẫu", "Collected by")}
              <input className="lab-input" value={sampleForm.collectedBy} onChange={(e) => setSampleForm({ ...sampleForm, collectedBy: e.target.value })} />
            </label>
            <div className="lab-form-actions">
              <button type="button" className="lab-btn" onClick={() => setShowSampleModal(false)}>{t("common.cancel")}</button>
              <button type="submit" className="lab-btn lab-btn-primary" disabled={busy}>{busy ? t("common.saving") : t("common.add")}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
