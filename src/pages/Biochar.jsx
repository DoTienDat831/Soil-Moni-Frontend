import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router";
import Icon from "../components/Icon";
import { Intro, PageFooter } from "../components/Shared";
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
      <Intro
        title="Biochar & enrichment"
        subtitle={`4-stage traceability: Feedstock → Pyrolysis → Enrichment → QC & Release${garden?.name ? ` · ${garden.name}` : ""}.`}
        right={`${releasedCount} released`}
      />

      <div className="biochar-kpi-grid">
        <article className="panel biochar-kpi">
          <span className="biochar-kpi-icon icon-feedstock"><Icon name="leaf" size={18} /></span>
          <span className="biochar-kpi-label">Feedstock inventory</span>
          <strong>{Math.round(totalRemainingKg)} <small>/ {Math.round(totalCollectedKg)} kg</small></strong>
          <span className="biochar-kpi-foot">{feedstocks.length} feedstock lots</span>
        </article>
        <article className="panel biochar-kpi">
          <span className="biochar-kpi-icon icon-char"><Icon name="sprout" size={18} /></span>
          <span className="biochar-kpi-label">Raw biochar produced</span>
          <strong>{Math.round(totalOutputKg)} <small>kg</small></strong>
          <span className="biochar-kpi-foot">Avg yield: {avgYieldPct}%</span>
        </article>
        <article className="panel biochar-kpi">
          <span className="biochar-kpi-icon icon-enrich"><Icon name="droplet" size={18} /></span>
          <span className="biochar-kpi-label">Enriching / QC review</span>
          <strong>{enrichingCount} <small>batches</small></strong>
          <span className="biochar-kpi-foot">{enrichments.length} total enrichment lots</span>
        </article>
        <article className="panel biochar-kpi">
          <span className="biochar-kpi-icon icon-safety"><Icon name="shield" size={18} /></span>
          <span className="biochar-kpi-label">Released for experiments</span>
          <strong>{releasedCount} <small>batches</small></strong>
          <span className="biochar-kpi-foot">Safety verified</span>
        </article>
      </div>

      {notice && <div className="exp-notice" role="status"><Icon name="checkCircle" size={16} />{notice}</div>}
      {error && <div className="garden-api-error" role="alert">{error}</div>}

      <div className="exp-row">
        <button type="button" className={`exp-btn ${stageTab === "feedstock" ? "exp-btn-primary" : ""}`} onClick={() => setStageTab("feedstock")}>
          1. Feedstock ({feedstocks.length})
        </button>
        <button type="button" className={`exp-btn ${stageTab === "pyrolysis" ? "exp-btn-primary" : ""}`} onClick={() => setStageTab("pyrolysis")}>
          2. Pyrolysis · Biochar ({biochars.length})
        </button>
        <button type="button" className={`exp-btn ${stageTab === "enrichment" ? "exp-btn-primary" : ""}`} onClick={() => setStageTab("enrichment")}>
          3. Enrichment &amp; QC ({enrichments.length})
        </button>
      </div>

      {loading && <div className="panel exp-section"><div className="exp-empty">Loading biochar pipeline…</div></div>}

      {!loading && stageTab === "feedstock" && (
        <section className="panel exp-section">
          <div className="exp-section-head">
            <div><span className="exp-eyebrow">STAGE 1 · FEEDSTOCK_BATCHES</span><h3>Collect crop residue feedstock</h3></div>
          </div>
          <form className="exp-form-grid" onSubmit={handleCreateFeedstock}>
            <label className="exp-field">
              Feedstock type
              <input className="exp-input" required placeholder="e.g. Rice husk" value={fsForm.feedstockType} onChange={(e) => setFsForm({ ...fsForm, feedstockType: e.target.value })} />
            </label>
            <label className="exp-field">
              Source location
              <input className="exp-input" placeholder="e.g. North field" value={fsForm.sourceLocation} onChange={(e) => setFsForm({ ...fsForm, sourceLocation: e.target.value })} />
            </label>
            <label className="exp-field">
              Collected weight (kg)
              <input className="exp-input" required type="number" step="0.1" min="0.1" placeholder="240" value={fsForm.collectedKg} onChange={(e) => setFsForm({ ...fsForm, collectedKg: e.target.value })} />
            </label>
            <label className="exp-field">
              Moisture (%)
              <input className="exp-input" type="number" step="0.1" min="0" max="100" placeholder="12.5" value={fsForm.moisturePct} onChange={(e) => setFsForm({ ...fsForm, moisturePct: e.target.value })} />
            </label>
            <div className="exp-row">
              <button type="submit" className="exp-btn exp-btn-primary" disabled={saving || !siteId}>Add feedstock</button>
            </div>
          </form>

          <div className="exp-card-list">
            {feedstocks.map((f) => (
              <div className="exp-item-card" key={f.feedstockId}>
                <div className="exp-item-main">
                  <strong>{f.batchCode} · {f.feedstockType}</strong>
                  <span>
                    Remaining: {f.remainingKg} / {f.collectedKg} kg
                    {f.moisturePct != null ? ` · Moisture ${f.moisturePct}%` : ""}
                    {f.sourceLocation ? ` · ${f.sourceLocation}` : ""}
                    {" · "}{f.collectedDate}
                  </span>
                </div>
                <div className="exp-row">
                  <button
                    type="button"
                    className="exp-btn"
                    onClick={() => {
                      setBcForm((prev) => ({ ...prev, feedstockId: f.feedstockId, inputKg: String(f.remainingKg) }));
                      setStageTab("pyrolysis");
                    }}
                    disabled={Number(f.remainingKg) <= 0}
                  >
                    Start pyrolysis →
                  </button>
                  <button type="button" className="exp-btn exp-btn-danger" onClick={() => handleDeleteFeedstock(f.feedstockId)} disabled={saving}>Delete</button>
                </div>
              </div>
            ))}
            {feedstocks.length === 0 && <div className="exp-empty">No feedstock batches yet.</div>}
          </div>
        </section>
      )}

      {!loading && stageTab === "pyrolysis" && (
        <section className="panel exp-section">
          <div className="exp-section-head">
            <div><span className="exp-eyebrow">STAGE 2 · BIOCHAR_BATCHES</span><h3>Pyrolysis conversion</h3></div>
          </div>
          <form className="exp-form-grid" onSubmit={handleCreateBiochar}>
            <label className="exp-field">
              Feedstock lot
              <select className="exp-select" required value={bcForm.feedstockId} onChange={(e) => setBcForm({ ...bcForm, feedstockId: e.target.value })}>
                <option value="">Select feedstock…</option>
                {feedstocks.filter((f) => Number(f.remainingKg) > 0).map((f) => (
                  <option key={f.feedstockId} value={f.feedstockId}>{f.batchCode} · {f.feedstockType} ({f.remainingKg} kg left)</option>
                ))}
              </select>
            </label>
            <label className="exp-field">
              Input weight (kg)
              <input className="exp-input" required type="number" step="0.1" min="0.1" value={bcForm.inputKg} onChange={(e) => setBcForm({ ...bcForm, inputKg: e.target.value })} />
            </label>
            <label className="exp-field">
              Temperature (°C)
              <input className="exp-input" required type="number" min="200" max="1000" value={bcForm.pyrolysisTempC} onChange={(e) => setBcForm({ ...bcForm, pyrolysisTempC: e.target.value })} />
            </label>
            <label className="exp-field">
              Duration (min)
              <input className="exp-input" required type="number" min="1" value={bcForm.pyrolysisDurationMin} onChange={(e) => setBcForm({ ...bcForm, pyrolysisDurationMin: e.target.value })} />
            </label>
            <div className="exp-row">
              <button type="submit" className="exp-btn exp-btn-primary" disabled={saving || !siteId}>Start pyrolysis</button>
            </div>
          </form>

          <div className="exp-card-list">
            {biochars.map((b) => {
              const draft = bcOutputDrafts[b.biocharId] || { outputKg: b.outputKg ?? "", rawPh: b.rawPh ?? "", rawCarbonPct: b.rawCarbonPct ?? "" };
              return (
                <div className="exp-item-card" key={b.biocharId}>
                  <div className="exp-item-main">
                    <strong>{b.batchCode} · {b.feedstockType} ({b.feedstockCode})</strong>
                    <span>
                      Input {b.inputKg} kg · Output {b.outputKg != null ? `${b.outputKg} kg (${b.yieldPct}% yield)` : "pending"} · {b.pyrolysisTempC}°C · {b.pyrolysisDurationMin} min
                    </span>
                  </div>
                  <div className="exp-row">
                    <span className="exp-pill">{b.status}</span>
                    {b.status === "PYROLYSIS" && (
                      <>
                        <input
                          className="exp-input"
                          style={{ width: "110px" }}
                          type="number"
                          step="0.1"
                          min="0"
                          placeholder="Output kg"
                          value={draft.outputKg}
                          onChange={(e) => setBcOutputDrafts((prev) => ({ ...prev, [b.biocharId]: { ...draft, outputKg: e.target.value } }))}
                        />
                        <button type="button" className="exp-btn exp-btn-primary" onClick={() => handleCompleteBiochar(b)} disabled={saving}>Complete</button>
                      </>
                    )}
                    {b.status === "COMPLETED" && (
                      <button
                        type="button"
                        className="exp-btn"
                        onClick={() => {
                          setEnForm((prev) => ({ ...prev, biocharId: b.biocharId, biocharUsedKg: String(b.outputKg || b.inputKg) }));
                          setStageTab("enrichment");
                        }}
                      >
                        Enrich →
                      </button>
                    )}
                    <button type="button" className="exp-btn exp-btn-danger" onClick={() => handleDeleteBiochar(b.biocharId)} disabled={saving}>Delete</button>
                  </div>
                </div>
              );
            })}
            {biochars.length === 0 && <div className="exp-empty">No pyrolysis batches yet.</div>}
          </div>
        </section>
      )}

      {!loading && stageTab === "enrichment" && (
        <>
          <section className="panel exp-section">
            <div className="exp-section-head">
              <div><span className="exp-eyebrow">STAGE 3 · ENRICHMENT_BATCHES</span><h3>Nutrient &amp; microbial enrichment</h3></div>
            </div>
            <form className="exp-form-grid" onSubmit={handleCreateEnrichment}>
              <label className="exp-field">
                Completed biochar batch
                <select className="exp-select" required value={enForm.biocharId} onChange={(e) => setEnForm({ ...enForm, biocharId: e.target.value })}>
                  <option value="">Select completed biochar…</option>
                  {completedBiochars.map((b) => (
                    <option key={b.biocharId} value={b.biocharId}>{b.batchCode} · {b.feedstockType} ({b.outputKg ?? b.inputKg} kg)</option>
                  ))}
                </select>
              </label>
              <label className="exp-field">
                Biochar used (kg)
                <input className="exp-input" required type="number" step="0.1" min="0.1" value={enForm.biocharUsedKg} onChange={(e) => setEnForm({ ...enForm, biocharUsedKg: e.target.value })} />
              </label>
              <label className="exp-field">
                Enrichment method
                <input className="exp-input" required placeholder="e.g. Compost tea" value={enForm.enrichmentMethod} onChange={(e) => setEnForm({ ...enForm, enrichmentMethod: e.target.value })} />
              </label>
              <label className="exp-field">
                Duration (hours)
                <input className="exp-input" required type="number" min="1" value={enForm.durationHours} onChange={(e) => setEnForm({ ...enForm, durationHours: e.target.value })} />
              </label>
              <div className="exp-row">
                <button type="submit" className="exp-btn exp-btn-primary" disabled={saving || !siteId}>Start enrichment</button>
              </div>
            </form>

            <div className="exp-card-list">
              {enrichments.map((en) => (
                <div
                  className="exp-item-card"
                  key={en.enrichmentId}
                  style={selectedEnrichmentId === en.enrichmentId ? { borderColor: "#4c9365", background: "#f4faf5" } : undefined}
                >
                  <div className="exp-item-main" style={{ cursor: "pointer" }} onClick={() => setSelectedEnrichmentId(en.enrichmentId)}>
                    <strong>{en.batchCode} · {en.feedstockType} ({en.biocharCode})</strong>
                    <span>
                      {en.enrichmentMethod} · {en.durationHours}h · {en.biocharUsedKg} kg
                      {en.latestResult ? ` · QC: pH ${en.latestResult.ph ?? "—"}, C ${en.latestResult.carbonPct ?? "—"}%` : " · No QC yet"}
                    </span>
                  </div>
                  <div className="exp-row">
                    <span className="exp-pill">{en.status}</span>
                    {en.latestResult && <QualityBadge value={en.latestResult.passed ? "PASS" : "PENDING"} />}
                    <button type="button" className="exp-btn" onClick={() => setSelectedEnrichmentId(en.enrichmentId)}>QC &amp; Results</button>
                    {en.status !== "RELEASED" && (
                      <button type="button" className="exp-btn exp-btn-primary" onClick={() => handleUpdateEnrichmentStatus(en.enrichmentId, "RELEASED")} disabled={saving}>
                        Release
                      </button>
                    )}
                    <button type="button" className="exp-btn exp-btn-danger" onClick={() => handleDeleteEnrichment(en.enrichmentId)} disabled={saving}>Delete</button>
                  </div>
                </div>
              ))}
              {enrichments.length === 0 && <div className="exp-empty">No enrichment batches yet. Complete a pyrolysis batch first.</div>}
            </div>
          </section>

          {selectedEnrichment && (
            <section className="panel exp-section">
              <div className="exp-section-head">
                <div>
                  <span className="exp-eyebrow">STAGE 4 · ENRICHMENT_RESULTS (QC &amp; SAFETY)</span>
                  <h3>QC results for {selectedEnrichment.batchCode}</h3>
                </div>
                <span className="exp-pill">{selectedEnrichment.status}</span>
              </div>

              <form className="exp-form-grid" onSubmit={handleAddResult}>
                <label className="exp-field">
                  pH <input className="exp-input" type="number" step="0.01" min="0" max="14" placeholder="8.2" value={qcForm.ph} onChange={(e) => setQcForm({ ...qcForm, ph: e.target.value })} />
                </label>
                <label className="exp-field">
                  EC (mS/cm) <input className="exp-input" type="number" step="0.01" min="0" placeholder="1.15" value={qcForm.ec} onChange={(e) => setQcForm({ ...qcForm, ec: e.target.value })} />
                </label>
                <label className="exp-field">
                  Carbon (%) <input className="exp-input" type="number" step="0.1" min="0" max="100" placeholder="68.5" value={qcForm.carbonPct} onChange={(e) => setQcForm({ ...qcForm, carbonPct: e.target.value })} />
                </label>
                <label className="exp-field">
                  Moisture (%) <input className="exp-input" type="number" step="0.1" min="0" max="100" placeholder="6.0" value={qcForm.moisturePct} onChange={(e) => setQcForm({ ...qcForm, moisturePct: e.target.value })} />
                </label>
                <label className="exp-field">
                  PAH check
                  <select className="exp-select" value={qcForm.pahStatus} onChange={(e) => setQcForm({ ...qcForm, pahStatus: e.target.value })}>
                    <option value="PENDING">Pending</option>
                    <option value="COMPLIANT">Compliant</option>
                    <option value="FAIL">Fail</option>
                  </select>
                </label>
                <label className="exp-field">
                  Heavy metals
                  <select className="exp-select" value={qcForm.heavyMetalsStatus} onChange={(e) => setQcForm({ ...qcForm, heavyMetalsStatus: e.target.value })}>
                    <option value="PENDING">Pending</option>
                    <option value="PASS">Pass</option>
                    <option value="FAIL">Fail</option>
                  </select>
                </label>
                <label className="exp-field">
                  Reviewed by
                  <input className="exp-input" placeholder="Lab analyst" value={qcForm.reviewedBy} onChange={(e) => setQcForm({ ...qcForm, reviewedBy: e.target.value })} />
                </label>
                <div className="exp-row">
                  <button type="submit" className="exp-btn exp-btn-primary" disabled={saving}>Record QC result</button>
                </div>
              </form>

              <div className="exp-card-list">
                {results.map((r) => (
                  <div className="exp-item-card" key={r.resultId}>
                    <div className="exp-item-main">
                      <strong>pH {r.ph ?? "—"} · EC {r.ec ?? "—"} · Carbon {r.carbonPct ?? "—"}% · Moisture {r.moisturePct ?? "—"}%</strong>
                      <span>
                        Tested {new Date(r.testedAt).toLocaleString()}
                        {r.reviewedBy ? ` · Reviewed by ${r.reviewedBy}` : ""}
                      </span>
                    </div>
                    <div className="exp-row">
                      <QualityBadge value={r.pahStatus} />
                      <QualityBadge value={r.heavyMetalsStatus} />
                      <span className="exp-pill">{r.passed ? "PASSED" : "NOT PASSED"}</span>
                    </div>
                  </div>
                ))}
                {results.length === 0 && <div className="exp-empty">No QC results recorded for this enrichment batch yet.</div>}
              </div>
            </section>
          )}
        </>
      )}

      <PageFooter />
    </div>
  );
}
