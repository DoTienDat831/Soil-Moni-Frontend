import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router";
import Icon from "../components/Icon";
import { Intro } from "../components/Shared";
import { useLanguage } from "../i18n/LanguageContext";
import {
  addEnrichmentResult,
  createBiocharBatch,
  createEnrichmentBatch,
  createFeedstockBatch,
  deleteBiocharBatch,
  deleteEnrichmentBatch,
  deleteFeedstockBatch,
  getBiocharBatches,
  getEnrichmentBatches,
  getEnrichmentResults,
  getFeedstockBatches,
  updateBiocharBatch,
  updateEnrichmentStatus,
} from "../services/biochar";
import "../styles/biochar.css";
import "../styles/experiments.css";

const UUID_PATTERN = /^[\da-f-]{36}$/i;

function QualityBadge({ value }) {
  const pass = value === "PASS" || value === "COMPLIANT";
  return <span className={`biochar-quality ${pass ? "quality-pass" : "quality-pending"}`}><i />{value || "PENDING"}</span>;
}

export default function Biochar() {
  const { gardenId } = useParams();
  const { t, tx } = useLanguage();
  const [stageTab, setStageTab] = useState("feedstock"); // feedstock | pyrolysis | enrichment
  const [feedstocks, setFeedstocks] = useState([]);
  const [biochars, setBiochars] = useState([]);
  const [enrichments, setEnrichments] = useState([]);
  const [selectedEnrichmentId, setSelectedEnrichmentId] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Forms
  const [fsForm, setFsForm] = useState({ feedstockType: "", sourceLocation: "", collectedKg: "", moisturePct: "" });
  const [bcForm, setBcForm] = useState({ feedstockId: "", inputKg: "", pyrolysisTempC: "480", pyrolysisDurationMin: "90" });
  const [bcOutputDrafts, setBcOutputDrafts] = useState({});
  const [enForm, setEnForm] = useState({ biocharId: "", biocharUsedKg: "", enrichmentMethod: "Compost tea", additiveDetails: "", durationHours: "48" });
  const [qcForm, setQcForm] = useState({ ph: "", ec: "", carbonPct: "", moisturePct: "", pahStatus: "COMPLIANT", heavyMetalsStatus: "PASS", reviewedBy: "", notes: "" });

  const garden = useMemo(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null");
      return saved && (!gardenId || saved.id === gardenId) ? saved : null;
    } catch {
      return null;
    }
  }, [gardenId]);

  const siteId = (gardenId && UUID_PATTERN.test(gardenId))
    ? gardenId
    : (garden?.id && UUID_PATTERN.test(garden.id) ? garden.id : null);

  const loadAll = useCallback(async () => {
    if (!siteId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [fsRows, bcRows, enRows] = await Promise.all([
        getFeedstockBatches(siteId),
        getBiocharBatches(siteId),
        getEnrichmentBatches(siteId),
      ]);
      const fsList = Array.isArray(fsRows) ? fsRows : [];
      const bcList = Array.isArray(bcRows) ? bcRows : [];
      const enList = Array.isArray(enRows) ? enRows : [];
      setFeedstocks(fsList);
      setBiochars(bcList);
      setEnrichments(enList);
      setSelectedEnrichmentId((prev) => (prev && enList.some((e) => e.enrichmentId === prev) ? prev : (enList[0]?.enrichmentId || "")));
    } catch (err) {
      setError(err.message || "Could not load biochar workflow data.");
    } finally {
      setLoading(false);
    }
  }, [siteId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!selectedEnrichmentId) {
      setResults([]);
      return undefined;
    }
    let active = true;
    getEnrichmentResults(selectedEnrichmentId)
      .then((rows) => { if (active) setResults(Array.isArray(rows) ? rows : []); })
      .catch(() => { if (active) setResults([]); });
    return () => { active = false; };
  }, [selectedEnrichmentId]);

  const selectedEnrichment = enrichments.find((e) => e.enrichmentId === selectedEnrichmentId) || null;
  const completedBiochars = biochars.filter((b) => b.status === "COMPLETED");

  const totalCollectedKg = feedstocks.reduce((s, f) => s + Number(f.collectedKg || 0), 0);
  const totalRemainingKg = feedstocks.reduce((s, f) => s + Number(f.remainingKg || 0), 0);
  const totalOutputKg = biochars.reduce((s, b) => s + Number(b.outputKg || 0), 0);
  const totalPyroInputKg = biochars.filter((b) => b.outputKg != null).reduce((s, b) => s + Number(b.inputKg || 0), 0);
  const avgYieldPct = totalPyroInputKg > 0 ? ((totalOutputKg / totalPyroInputKg) * 100).toFixed(1) : "—";
  const enrichingCount = enrichments.filter((e) => e.status === "ENRICHING" || e.status === "QC_REVIEW").length;
  const releasedCount = enrichments.filter((e) => e.status === "RELEASED").length;

  function flashNotice(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3500);
  }

  async function handleCreateFeedstock(event) {
    event.preventDefault();
    if (!siteId) return;
    setSaving(true);
    setError("");
    try {
      const created = await createFeedstockBatch(siteId, {
        feedstockType: fsForm.feedstockType.trim(),
        sourceLocation: fsForm.sourceLocation.trim() || null,
        collectedKg: Number(fsForm.collectedKg),
        moisturePct: fsForm.moisturePct === "" ? null : Number(fsForm.moisturePct),
      });
      setFsForm({ feedstockType: "", sourceLocation: "", collectedKg: "", moisturePct: "" });
      await loadAll();
      flashNotice(`Feedstock batch ${created.batchCode} recorded.`);
    } catch (err) {
      setError(err.message || "Could not create feedstock batch.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteFeedstock(id) {
    setSaving(true);
    setError("");
    try {
      await deleteFeedstockBatch(id);
      await loadAll();
      flashNotice("Feedstock batch deleted.");
    } catch (err) {
      setError(err.message || "Could not delete feedstock batch.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateBiochar(event) {
    event.preventDefault();
    if (!siteId) return;
    setSaving(true);
    setError("");
    try {
      const created = await createBiocharBatch(siteId, {
        feedstockId: bcForm.feedstockId,
        inputKg: Number(bcForm.inputKg),
        pyrolysisTempC: Number(bcForm.pyrolysisTempC),
        pyrolysisDurationMin: Number(bcForm.pyrolysisDurationMin),
      });
      setBcForm({ feedstockId: "", inputKg: "", pyrolysisTempC: "480", pyrolysisDurationMin: "90" });
      await loadAll();
      flashNotice(`Pyrolysis batch ${created.batchCode} started.`);
    } catch (err) {
      setError(err.message || "Could not start pyrolysis batch.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCompleteBiochar(biochar) {
    const draft = bcOutputDrafts[biochar.biocharId] || {};
    setSaving(true);
    setError("");
    try {
      await updateBiocharBatch(biochar.biocharId, {
        outputKg: draft.outputKg === "" || draft.outputKg == null ? biochar.outputKg : Number(draft.outputKg),
        rawPh: draft.rawPh === "" || draft.rawPh == null ? biochar.rawPh : Number(draft.rawPh),
        rawCarbonPct: draft.rawCarbonPct === "" || draft.rawCarbonPct == null ? biochar.rawCarbonPct : Number(draft.rawCarbonPct),
        status: "COMPLETED",
      });
      await loadAll();
      flashNotice(`${biochar.batchCode} marked COMPLETED.`);
    } catch (err) {
      setError(err.message || "Could not complete pyrolysis batch.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteBiochar(id) {
    setSaving(true);
    setError("");
    try {
      await deleteBiocharBatch(id);
      await loadAll();
      flashNotice("Biochar batch deleted and feedstock weight restored.");
    } catch (err) {
      setError(err.message || "Could not delete biochar batch.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateEnrichment(event) {
    event.preventDefault();
    if (!siteId) return;
    setSaving(true);
    setError("");
    try {
      const created = await createEnrichmentBatch(siteId, {
        biocharId: enForm.biocharId,
        biocharUsedKg: Number(enForm.biocharUsedKg),
        enrichmentMethod: enForm.enrichmentMethod.trim(),
        additiveDetails: enForm.additiveDetails.trim() || null,
        durationHours: Number(enForm.durationHours),
      });
      setEnForm({ biocharId: "", biocharUsedKg: "", enrichmentMethod: "Compost tea", additiveDetails: "", durationHours: "48" });
      await loadAll();
      setSelectedEnrichmentId(created.enrichmentId);
      flashNotice(`Enrichment batch ${created.batchCode} started.`);
    } catch (err) {
      setError(err.message || "Could not start enrichment batch.");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddResult(event) {
    event.preventDefault();
    if (!selectedEnrichment) return;
    setSaving(true);
    setError("");
    try {
      const created = await addEnrichmentResult(selectedEnrichment.enrichmentId, {
        ph: qcForm.ph === "" ? null : Number(qcForm.ph),
        ec: qcForm.ec === "" ? null : Number(qcForm.ec),
        carbonPct: qcForm.carbonPct === "" ? null : Number(qcForm.carbonPct),
        moisturePct: qcForm.moisturePct === "" ? null : Number(qcForm.moisturePct),
        pahStatus: qcForm.pahStatus,
        heavyMetalsStatus: qcForm.heavyMetalsStatus,
        reviewedBy: qcForm.reviewedBy.trim() || null,
        notes: qcForm.notes.trim() || null,
      });
      setQcForm({ ph: "", ec: "", carbonPct: "", moisturePct: "", pahStatus: "COMPLIANT", heavyMetalsStatus: "PASS", reviewedBy: "", notes: "" });
      await loadAll();
      const updatedResults = await getEnrichmentResults(selectedEnrichment.enrichmentId);
      setResults(Array.isArray(updatedResults) ? updatedResults : []);
      flashNotice(created.passed ? "QC result passed! Batch is eligible for release." : "QC result recorded (not yet passing).");
    } catch (err) {
      setError(err.message || "Could not record QC result.");
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdateEnrichmentStatus(enrichmentId, status) {
    setSaving(true);
    setError("");
    try {
      const updated = await updateEnrichmentStatus(enrichmentId, status);
      await loadAll();
      flashNotice(`${updated.batchCode} status set to ${updated.status}.`);
    } catch (err) {
      setError(err.message || "Could not update enrichment status.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteEnrichment(id) {
    setSaving(true);
    setError("");
    try {
      await deleteEnrichmentBatch(id);
      await loadAll();
      flashNotice("Enrichment batch deleted.");
    } catch (err) {
      setError(err.message || "Could not delete enrichment batch.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="exp-page">
      <Intro right={`${releasedCount} ${tx("đã xuất", "released")}`} />

      <div className="biochar-kpi-grid">
        <article className="panel biochar-kpi">
          <span className="biochar-kpi-icon icon-feedstock"><Icon name="leaf" size={18} /></span>
          <span className="biochar-kpi-label">{tx("Nguyên liệu", "Feedstock")}</span>
          <strong>{Math.round(totalRemainingKg)} <small>/ {Math.round(totalCollectedKg)} kg</small></strong>
        </article>
        <article className="panel biochar-kpi">
          <span className="biochar-kpi-icon icon-char"><Icon name="sprout" size={18} /></span>
          <span className="biochar-kpi-label">Biochar</span>
          <strong>{Math.round(totalOutputKg)} <small>kg</small></strong>
        </article>
        <article className="panel biochar-kpi">
          <span className="biochar-kpi-icon icon-enrich"><Icon name="droplet" size={18} /></span>
          <span className="biochar-kpi-label">{tx("Đang ủ / QC", "Enriching")}</span>
          <strong>{enrichingCount}</strong>
        </article>
        <article className="panel biochar-kpi">
          <span className="biochar-kpi-icon icon-safety"><Icon name="shield" size={18} /></span>
          <span className="biochar-kpi-label">{tx("Đạt chuẩn", "Released")}</span>
          <strong>{releasedCount}</strong>
        </article>
      </div>

      {notice && <div className="exp-notice" role="status"><Icon name="checkCircle" size={16} />{notice}</div>}
      {error && <div className="garden-api-error" role="alert">{error}</div>}

      <div className="exp-row">
        <button type="button" className={`exp-btn ${stageTab === "feedstock" ? "exp-btn-primary" : ""}`} onClick={() => setStageTab("feedstock")}>
          1. {tx("Nguyên liệu", "Feedstock")} ({feedstocks.length})
        </button>
        <button type="button" className={`exp-btn ${stageTab === "pyrolysis" ? "exp-btn-primary" : ""}`} onClick={() => setStageTab("pyrolysis")}>
          2. {tx("Nhiệt phân", "Pyrolysis")} ({biochars.length})
        </button>
        <button type="button" className={`exp-btn ${stageTab === "enrichment" ? "exp-btn-primary" : ""}`} onClick={() => setStageTab("enrichment")}>
          3. {tx("Ủ phối & QC", "Enrichment & QC")} ({enrichments.length})
        </button>
      </div>

      {loading && <div className="panel exp-section"><div className="exp-empty">{t("common.loading")}</div></div>}

      {!loading && stageTab === "feedstock" && (
        <section className="panel exp-section">
          <div className="exp-section-head">
            <h3>{tx("Thu gom nguyên liệu", "Collect feedstock")}</h3>
          </div>
          <form className="exp-form-grid" onSubmit={handleCreateFeedstock}>
            <label className="exp-field">
              {tx("Loại nguyên liệu", "Feedstock type")}
              <input className="exp-input" required placeholder={tx("Vỏ trấu", "Rice husk")} value={fsForm.feedstockType} onChange={(e) => setFsForm({ ...fsForm, feedstockType: e.target.value })} />
            </label>
            <label className="exp-field">
              {tx("Vị trí thu gom", "Source location")}
              <input className="exp-input" value={fsForm.sourceLocation} onChange={(e) => setFsForm({ ...fsForm, sourceLocation: e.target.value })} />
            </label>
            <label className="exp-field">
              {tx("Khối lượng (kg)", "Weight (kg)")}
              <input className="exp-input" required type="number" step="0.1" min="0.1" value={fsForm.collectedKg} onChange={(e) => setFsForm({ ...fsForm, collectedKg: e.target.value })} />
            </label>
            <label className="exp-field">
              {tx("Độ ẩm (%)", "Moisture (%)")}
              <input className="exp-input" type="number" step="0.1" min="0" max="100" value={fsForm.moisturePct} onChange={(e) => setFsForm({ ...fsForm, moisturePct: e.target.value })} />
            </label>
            <div className="exp-row">
              <button type="submit" className="exp-btn exp-btn-primary" disabled={saving || !siteId}>{t("common.add")}</button>
            </div>
          </form>

          <div className="exp-card-list">
            {feedstocks.map((f) => (
              <div className="exp-item-card" key={f.feedstockId}>
                <div className="exp-item-main">
                  <strong>{f.batchCode} · {f.feedstockType}</strong>
                  <span>{f.remainingKg} / {f.collectedKg} kg · {f.collectedDate}</span>
                </div>
                <div className="exp-row">
                  <button
                    type="button"
                    className="exp-btn"
                    onClick={() => { setBcForm((prev) => ({ ...prev, feedstockId: f.feedstockId, inputKg: String(f.remainingKg) })); setStageTab("pyrolysis"); }}
                    disabled={Number(f.remainingKg) <= 0}
                  >
                    {tx("Nhiệt phân", "Pyrolysis")} →
                  </button>
                  <button type="button" className="exp-btn exp-btn-danger" onClick={() => handleDeleteFeedstock(f.feedstockId)} disabled={saving}>{t("common.delete")}</button>
                </div>
              </div>
            ))}
            {feedstocks.length === 0 && <div className="exp-empty">{t("common.noData")}</div>}
          </div>
        </section>
      )}

      {!loading && stageTab === "pyrolysis" && (
        <section className="panel exp-section">
          <div className="exp-section-head">
            <h3>{tx("Nhiệt phân Biochar", "Pyrolysis")}</h3>
          </div>
          <form className="exp-form-grid" onSubmit={handleCreateBiochar}>
            <label className="exp-field">
              {tx("Lô nguyên liệu", "Feedstock lot")}
              <select className="exp-select" required value={bcForm.feedstockId} onChange={(e) => setBcForm({ ...bcForm, feedstockId: e.target.value })}>
                <option value="">{tx("Chọn lô...", "Select...")}</option>
                {feedstocks.filter((f) => Number(f.remainingKg) > 0).map((f) => (
                  <option key={f.feedstockId} value={f.feedstockId}>{f.batchCode} · {f.feedstockType} ({f.remainingKg} kg)</option>
                ))}
              </select>
            </label>
            <label className="exp-field">
              {tx("Đầu vào (kg)", "Input (kg)")}
              <input className="exp-input" required type="number" step="0.1" min="0.1" value={bcForm.inputKg} onChange={(e) => setBcForm({ ...bcForm, inputKg: e.target.value })} />
            </label>
            <label className="exp-field">
              {tx("Nhiệt độ (°C)", "Temp (°C)")}
              <input className="exp-input" required type="number" min="200" max="1000" value={bcForm.pyrolysisTempC} onChange={(e) => setBcForm({ ...bcForm, pyrolysisTempC: e.target.value })} />
            </label>
            <label className="exp-field">
              {tx("Thời gian (phút)", "Duration (min)")}
              <input className="exp-input" required type="number" min="1" value={bcForm.pyrolysisDurationMin} onChange={(e) => setBcForm({ ...bcForm, pyrolysisDurationMin: e.target.value })} />
            </label>
            <div className="exp-row">
              <button type="submit" className="exp-btn exp-btn-primary" disabled={saving || !siteId}>{tx("Bắt đầu", "Start")}</button>
            </div>
          </form>

          <div className="exp-card-list">
            {biochars.map((b) => {
              const draft = bcOutputDrafts[b.biocharId] || { outputKg: b.outputKg ?? "", rawPh: b.rawPh ?? "", rawCarbonPct: b.rawCarbonPct ?? "" };
              return (
                <div className="exp-item-card" key={b.biocharId}>
                  <div className="exp-item-main">
                    <strong>{b.batchCode} · {b.feedstockType}</strong>
                    <span>{b.inputKg} kg → {b.outputKg != null ? `${b.outputKg} kg (${b.yieldPct}%)` : "—"} · {b.pyrolysisTempC}°C</span>
                  </div>
                  <div className="exp-row">
                    <span className="exp-pill">{b.status}</span>
                    {b.status === "PYROLYSIS" && (
                      <>
                        <input className="exp-input" style={{ width: "100px" }} type="number" step="0.1" min="0" placeholder="kg" value={draft.outputKg} onChange={(e) => setBcOutputDrafts((prev) => ({ ...prev, [b.biocharId]: { ...draft, outputKg: e.target.value } }))} />
                        <button type="button" className="exp-btn exp-btn-primary" onClick={() => handleCompleteBiochar(b)} disabled={saving}>{tx("Hoàn tất", "Complete")}</button>
                      </>
                    )}
                    {b.status === "COMPLETED" && (
                      <button type="button" className="exp-btn" onClick={() => { setEnForm((prev) => ({ ...prev, biocharId: b.biocharId, biocharUsedKg: String(b.outputKg || b.inputKg) })); setStageTab("enrichment"); }}>
                        {tx("Ủ phối", "Enrich")} →
                      </button>
                    )}
                    <button type="button" className="exp-btn exp-btn-danger" onClick={() => handleDeleteBiochar(b.biocharId)} disabled={saving}>{t("common.delete")}</button>
                  </div>
                </div>
              );
            })}
            {biochars.length === 0 && <div className="exp-empty">{t("common.noData")}</div>}
          </div>
        </section>
      )}

      {!loading && stageTab === "enrichment" && (
        <>
          <section className="panel exp-section">
            <div className="exp-section-head">
              <h3>{tx("Ủ phối dinh dưỡng", "Enrichment")}</h3>
            </div>
            <form className="exp-form-grid" onSubmit={handleCreateEnrichment}>
              <label className="exp-field">
                {tx("Lô Biochar", "Biochar batch")}
                <select className="exp-select" required value={enForm.biocharId} onChange={(e) => setEnForm({ ...enForm, biocharId: e.target.value })}>
                  <option value="">{tx("Chọn lô...", "Select...")}</option>
                  {completedBiochars.map((b) => (
                    <option key={b.biocharId} value={b.biocharId}>{b.batchCode} · {b.feedstockType} ({b.outputKg ?? b.inputKg} kg)</option>
                  ))}
                </select>
              </label>
              <label className="exp-field">
                {tx("Lượng dùng (kg)", "Used (kg)")}
                <input className="exp-input" required type="number" step="0.1" min="0.1" value={enForm.biocharUsedKg} onChange={(e) => setEnForm({ ...enForm, biocharUsedKg: e.target.value })} />
              </label>
              <label className="exp-field">
                {tx("Phương pháp", "Method")}
                <input className="exp-input" required value={enForm.enrichmentMethod} onChange={(e) => setEnForm({ ...enForm, enrichmentMethod: e.target.value })} />
              </label>
              <label className="exp-field">
                {tx("Thời gian (giờ)", "Hours")}
                <input className="exp-input" required type="number" min="1" value={enForm.durationHours} onChange={(e) => setEnForm({ ...enForm, durationHours: e.target.value })} />
              </label>
              <div className="exp-row">
                <button type="submit" className="exp-btn exp-btn-primary" disabled={saving || !siteId}>{tx("Bắt đầu ủ", "Start")}</button>
              </div>
            </form>

            <div className="exp-card-list">
              {enrichments.map((en) => (
                <div className="exp-item-card" key={en.enrichmentId} style={selectedEnrichmentId === en.enrichmentId ? { borderColor: "#4c9365", background: "#f4faf5" } : undefined}>
                  <div className="exp-item-main" style={{ cursor: "pointer" }} onClick={() => setSelectedEnrichmentId(en.enrichmentId)}>
                    <strong>{en.batchCode} · {en.feedstockType}</strong>
                    <span>{en.enrichmentMethod} · {en.durationHours}h · {en.biocharUsedKg} kg</span>
                  </div>
                  <div className="exp-row">
                    <span className="exp-pill">{en.status}</span>
                    {en.latestResult && <QualityBadge value={en.latestResult.passed ? "PASS" : "PENDING"} />}
                    <button type="button" className="exp-btn" onClick={() => setSelectedEnrichmentId(en.enrichmentId)}>QC</button>
                    {en.status !== "RELEASED" && (
                      <button type="button" className="exp-btn exp-btn-primary" onClick={() => handleUpdateEnrichmentStatus(en.enrichmentId, "RELEASED")} disabled={saving}>
                        {tx("Xuất lô", "Release")}
                      </button>
                    )}
                    <button type="button" className="exp-btn exp-btn-danger" onClick={() => handleDeleteEnrichment(en.enrichmentId)} disabled={saving}>{t("common.delete")}</button>
                  </div>
                </div>
              ))}
              {enrichments.length === 0 && <div className="exp-empty">{t("common.noData")}</div>}
            </div>
          </section>

          {selectedEnrichment && (
            <section className="panel exp-section">
              <div className="exp-section-head">
                <h3>QC · {selectedEnrichment.batchCode}</h3>
                <span className="exp-pill">{selectedEnrichment.status}</span>
              </div>

              <form className="exp-form-grid" onSubmit={handleAddResult}>
                <label className="exp-field">pH <input className="exp-input" type="number" step="0.01" min="0" max="14" value={qcForm.ph} onChange={(e) => setQcForm({ ...qcForm, ph: e.target.value })} /></label>
                <label className="exp-field">EC <input className="exp-input" type="number" step="0.01" min="0" value={qcForm.ec} onChange={(e) => setQcForm({ ...qcForm, ec: e.target.value })} /></label>
                <label className="exp-field">Carbon (%) <input className="exp-input" type="number" step="0.1" min="0" max="100" value={qcForm.carbonPct} onChange={(e) => setQcForm({ ...qcForm, carbonPct: e.target.value })} /></label>
                <label className="exp-field">{tx("Độ ẩm (%)", "Moisture (%)")} <input className="exp-input" type="number" step="0.1" min="0" max="100" value={qcForm.moisturePct} onChange={(e) => setQcForm({ ...qcForm, moisturePct: e.target.value })} /></label>
                <label className="exp-field">
                  PAH
                  <select className="exp-select" value={qcForm.pahStatus} onChange={(e) => setQcForm({ ...qcForm, pahStatus: e.target.value })}>
                    <option value="PENDING">{tx("Chờ", "Pending")}</option>
                    <option value="COMPLIANT">{tx("Đạt", "Compliant")}</option>
                    <option value="FAIL">{tx("Không đạt", "Fail")}</option>
                  </select>
                </label>
                <label className="exp-field">
                  {tx("Kim loại nặng", "Heavy metals")}
                  <select className="exp-select" value={qcForm.heavyMetalsStatus} onChange={(e) => setQcForm({ ...qcForm, heavyMetalsStatus: e.target.value })}>
                    <option value="PENDING">{tx("Chờ", "Pending")}</option>
                    <option value="PASS">{tx("Đạt", "Pass")}</option>
                    <option value="FAIL">{tx("Không đạt", "Fail")}</option>
                  </select>
                </label>
                <label className="exp-field">
                  {tx("Người kiểm tra", "Reviewer")}
                  <input className="exp-input" value={qcForm.reviewedBy} onChange={(e) => setQcForm({ ...qcForm, reviewedBy: e.target.value })} />
                </label>
                <div className="exp-row">
                  <button type="submit" className="exp-btn exp-btn-primary" disabled={saving}>{t("common.save")}</button>
                </div>
              </form>

              <div className="exp-card-list">
                {results.map((r) => (
                  <div className="exp-item-card" key={r.resultId}>
                    <div className="exp-item-main">
                      <strong>pH {r.ph ?? "—"} · EC {r.ec ?? "—"} · C {r.carbonPct ?? "—"}%</strong>
                      <span>{new Date(r.testedAt).toLocaleString()}</span>
                    </div>
                    <div className="exp-row">
                      <QualityBadge value={r.pahStatus} />
                      <QualityBadge value={r.heavyMetalsStatus} />
                      <span className="exp-pill">{r.passed ? tx("Đạt", "PASSED") : tx("Chưa đạt", "NOT PASSED")}</span>
                    </div>
                  </div>
                ))}
                {results.length === 0 && <div className="exp-empty">{t("common.noData")}</div>}
              </div>
            </section>
          )}
        </>
      )}

    </div>
  );
}
