import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import Icon from "../components/Icon";
import { Intro, PageFooter } from "../components/Shared";
import { getEnrichmentBatches } from "../services/biochar";
import {
  assignTreatmentApplication,
  createExperiment,
  createGrowthStage,
  createTreatment,
  deleteExperiment,
  deleteGrowthStage,
  deleteTreatment,
  getExperiments,
  removeTreatmentApplication,
  updateExperiment,
} from "../services/experiments";
import { getGarden } from "../services/gardens";
import "../styles/experiments.css";

const UUID_PATTERN = /^[\da-f-]{36}$/i;

const BLANK_EXP = { name: "", cropSeason: "Autumn 2026", cropName: "", startDate: "", endDate: "", status: "ACTIVE", notes: "" };
const BLANK_TREATMENT = { code: "", name: "", control: false, amendmentType: "BIOCHAR", biocharDoseValue: "", biocharDoseUnit: "t/ha", formulaNotes: "" };
const BLANK_STAGE = { stageName: "", stageOrder: "1", startedAt: "", endedAt: "", notes: "" };

export default function Experiments() {
  const { gardenId } = useParams();
  const [garden, setGarden] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null");
      return saved && (!gardenId || saved.id === gardenId) ? saved : null;
    } catch {
      return null;
    }
  });

  const siteId = (gardenId && UUID_PATTERN.test(gardenId))
    ? gardenId
    : (garden?.id && UUID_PATTERN.test(garden.id) ? garden.id : null);

  const [experiments, setExperiments] = useState([]);
  const [selectedExpId, setSelectedExpId] = useState("");
  const [releasedBatches, setReleasedBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const [showExpForm, setShowExpForm] = useState(false);
  const [expForm, setExpForm] = useState(BLANK_EXP);
  const [showTreatmentForm, setShowTreatmentForm] = useState(false);
  const [treatmentForm, setTreatmentForm] = useState(BLANK_TREATMENT);
  const [showStageForm, setShowStageForm] = useState(false);
  const [stageForm, setStageForm] = useState(BLANK_STAGE);
  const [appDrafts, setAppDrafts] = useState({});

  const loadAll = useCallback(async () => {
    if (!siteId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [expRows, batchRows, gardenData] = await Promise.all([
        getExperiments(siteId),
        getEnrichmentBatches(siteId, "RELEASED"),
        getGarden(siteId),
      ]);
      const list = Array.isArray(expRows) ? expRows : [];
      setExperiments(list);
      setReleasedBatches(Array.isArray(batchRows) ? batchRows : []);
      if (gardenData) setGarden(gardenData);
      setSelectedExpId((prev) => (prev && list.some((e) => e.experimentId === prev) ? prev : (list[0]?.experimentId || "")));
    } catch (err) {
      setError(err.message || "Could not load experiments.");
    } finally {
      setLoading(false);
    }
  }, [siteId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const selectedExp = useMemo(
    () => experiments.find((e) => e.experimentId === selectedExpId) || null,
    [experiments, selectedExpId]
  );

  const plots = garden?.beds || [];

  useEffect(() => {
    if (!selectedExp) {
      setAppDrafts({});
      return;
    }
    const next = {};
    for (const plot of plots) {
      const pid = plot.plotId || plot.id;
      const app = (selectedExp.applications || []).find((a) => a.plotId === pid);
      next[pid] = {
        treatmentId: app?.treatmentId || "",
        enrichmentBatchId: app?.enrichmentBatchId || "",
        actualDoseValue: app?.actualDoseValue != null ? String(app.actualDoseValue) : "",
        doseUnit: app?.doseUnit || "t/ha",
      };
    }
    setAppDrafts(next);
  }, [selectedExp, plots]);

  function flashNotice(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3500);
  }

  async function handleCreateExperiment(event) {
    event.preventDefault();
    if (!siteId) return;
    setSaving(true);
    setError("");
    try {
      const created = await createExperiment(siteId, {
        name: expForm.name.trim(),
        cropSeason: expForm.cropSeason.trim(),
        cropName: expForm.cropName.trim() || null,
        startDate: expForm.startDate || null,
        endDate: expForm.endDate || null,
        status: expForm.status,
        notes: expForm.notes.trim() || null,
      });
      setExperiments((prev) => [created, ...prev]);
      setSelectedExpId(created.experimentId);
      setExpForm(BLANK_EXP);
      setShowExpForm(false);
      flashNotice(`Created experiment "${created.name}".`);
    } catch (err) {
      setError(err.message || "Could not create experiment.");
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(nextStatus) {
    if (!selectedExp) return;
    setSaving(true);
    setError("");
    try {
      const updated = await updateExperiment(selectedExp.experimentId, {
        name: selectedExp.name,
        cropSeason: selectedExp.cropSeason,
        cropName: selectedExp.cropName,
        startDate: selectedExp.startDate,
        endDate: selectedExp.endDate,
        status: nextStatus,
        notes: selectedExp.notes,
      });
      setExperiments((prev) => prev.map((e) => (e.experimentId === updated.experimentId ? updated : e)));
      flashNotice(`Experiment status updated to ${nextStatus}.`);
    } catch (err) {
      setError(err.message || "Could not update status.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteExperiment() {
    if (!selectedExp) return;
    setSaving(true);
    setError("");
    try {
      await deleteExperiment(selectedExp.experimentId);
      const remaining = experiments.filter((e) => e.experimentId !== selectedExp.experimentId);
      setExperiments(remaining);
      setSelectedExpId(remaining[0]?.experimentId || "");
      flashNotice(`Deleted experiment "${selectedExp.name}".`);
    } catch (err) {
      setError(err.message || "Could not delete experiment.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateTreatment(event) {
    event.preventDefault();
    if (!selectedExp) return;
    setSaving(true);
    setError("");
    try {
      await createTreatment(selectedExp.experimentId, {
        code: treatmentForm.code.trim(),
        name: treatmentForm.name.trim(),
        control: treatmentForm.control,
        amendmentType: treatmentForm.amendmentType,
        biocharDoseValue: treatmentForm.biocharDoseValue === "" ? null : Number(treatmentForm.biocharDoseValue),
        biocharDoseUnit: treatmentForm.biocharDoseUnit.trim() || null,
        formulaNotes: treatmentForm.formulaNotes.trim() || null,
      });
      setTreatmentForm(BLANK_TREATMENT);
      setShowTreatmentForm(false);
      await loadAll();
      flashNotice("Treatment added.");
    } catch (err) {
      setError(err.message || "Could not add treatment.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTreatment(treatmentId) {
    setSaving(true);
    setError("");
    try {
      await deleteTreatment(treatmentId);
      await loadAll();
      flashNotice("Treatment removed.");
    } catch (err) {
      setError(err.message || "Could not remove treatment.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveApplication(plotId) {
    if (!selectedExp) return;
    const draft = appDrafts[plotId];
    setSaving(true);
    setError("");
    try {
      if (!draft?.treatmentId) {
        await removeTreatmentApplication(selectedExp.experimentId, plotId);
        await loadAll();
        flashNotice("Plot unassigned from experiment.");
        return;
      }
      await assignTreatmentApplication(selectedExp.experimentId, {
        plotId,
        treatmentId: draft.treatmentId,
        enrichmentBatchId: draft.enrichmentBatchId || null,
        actualDoseValue: draft.actualDoseValue === "" ? null : Number(draft.actualDoseValue),
        doseUnit: draft.doseUnit || "t/ha",
      });
      await loadAll();
      flashNotice("Plot assignment saved.");
    } catch (err) {
      setError(err.message || "Could not save plot assignment.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateStage(event) {
    event.preventDefault();
    if (!selectedExp) return;
    setSaving(true);
    setError("");
    try {
      await createGrowthStage(selectedExp.experimentId, {
        stageName: stageForm.stageName.trim(),
        stageOrder: Number(stageForm.stageOrder) || 1,
        startedAt: stageForm.startedAt,
        endedAt: stageForm.endedAt || null,
        notes: stageForm.notes.trim() || null,
      });
      setStageForm({ ...BLANK_STAGE, stageOrder: String((selectedExp.growthStages?.length || 0) + 2) });
      setShowStageForm(false);
      await loadAll();
      flashNotice("Growth stage added.");
    } catch (err) {
      setError(err.message || "Could not add growth stage.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteStage(stageId) {
    setSaving(true);
    setError("");
    try {
      await deleteGrowthStage(stageId);
      await loadAll();
      flashNotice("Growth stage removed.");
    } catch (err) {
      setError(err.message || "Could not remove growth stage.");
    } finally {
      setSaving(false);
    }
  }

  const hasControl = Boolean(selectedExp?.treatments?.some((t) => t.control));

  return (
    <div className="exp-page">
      <div className="exp-heading">
        <div>
          <span className="exp-eyebrow">TRIAL DESIGN</span>
          <h2>Manage experiments and treatments.</h2>
          <p>Assign released biochar batches to plots and track growth stages alongside SQI.</p>
        </div>
        <div className="exp-row">
          {siteId && (
            <Link className="exp-btn" to={`/garden/${siteId}/health`}>
              <Icon name="leaf" size={16} /> View SQI comparison
            </Link>
          )}
          <button type="button" className="exp-btn exp-btn-primary" onClick={() => setShowExpForm((v) => !v)} disabled={!siteId}>
            <Icon name="plus" size={16} /> {showExpForm ? "Close form" : "New experiment"}
          </button>
        </div>
      </div>

      {notice && <div className="exp-notice" role="status"><Icon name="checkCircle" size={16} />{notice}</div>}
      {error && <div className="garden-api-error" role="alert">{error}</div>}

      {showExpForm && (
        <form className="panel exp-section" onSubmit={handleCreateExperiment}>
          <div className="exp-section-head"><h3>Create experiment</h3></div>
          <div className="exp-form-grid">
            <label className="exp-field">
              Experiment name
              <input className="exp-input" required placeholder="e.g. Biochar Dosage Trial" value={expForm.name} onChange={(e) => setExpForm({ ...expForm, name: e.target.value })} />
            </label>
            <label className="exp-field">
              Crop season
              <input className="exp-input" required placeholder="e.g. Autumn 2026" value={expForm.cropSeason} onChange={(e) => setExpForm({ ...expForm, cropSeason: e.target.value })} />
            </label>
            <label className="exp-field">
              Crop name
              <input className="exp-input" placeholder="e.g. Tomatoes" value={expForm.cropName} onChange={(e) => setExpForm({ ...expForm, cropName: e.target.value })} />
            </label>
            <label className="exp-field">
              Start date
              <input className="exp-input" type="date" value={expForm.startDate} onChange={(e) => setExpForm({ ...expForm, startDate: e.target.value })} />
            </label>
            <label className="exp-field">
              End date
              <input className="exp-input" type="date" value={expForm.endDate} onChange={(e) => setExpForm({ ...expForm, endDate: e.target.value })} />
            </label>
            <label className="exp-field">
              Status
              <select className="exp-select" value={expForm.status} onChange={(e) => setExpForm({ ...expForm, status: e.target.value })}>
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </label>
          </div>
          <div className="exp-row">
            <button type="submit" className="exp-btn exp-btn-primary" disabled={saving}>{saving ? "Creating…" : "Create experiment"}</button>
            <button type="button" className="exp-btn" onClick={() => setShowExpForm(false)}>Cancel</button>
          </div>
        </form>
      )}

      <section className="panel exp-section">
        <div className="exp-section-head">
          <div>
            <span className="exp-eyebrow">ACTIVE TRIAL</span>
            <h3>Selected experiment</h3>
          </div>
          {experiments.length > 0 && (
            <div className="exp-row">
              <select className="exp-select" aria-label="Select experiment" value={selectedExpId} onChange={(e) => setSelectedExpId(e.target.value)}>
                {experiments.map((exp) => (
                  <option key={exp.experimentId} value={exp.experimentId}>
                    {exp.name} · {exp.cropSeason} ({exp.status})
                  </option>
                ))}
              </select>
              {selectedExp && (
                <>
                  <select className="exp-select" aria-label="Experiment status" value={selectedExp.status} onChange={(e) => handleStatusChange(e.target.value)} disabled={saving}>
                    <option value="DRAFT">Draft</option>
                    <option value="ACTIVE">Active</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                  <button type="button" className="exp-btn exp-btn-danger" onClick={handleDeleteExperiment} disabled={saving}>Delete</button>
                </>
              )}
            </div>
          )}
        </div>

        {loading && <div className="exp-empty">Loading experiments…</div>}
        {!loading && !selectedExp && (
          <div className="exp-empty">No experiments yet. Click "New experiment" to start designing your first trial.</div>
        )}
        {selectedExp && (
          <div className="exp-item-card">
            <div className="exp-item-main">
              <strong>{selectedExp.name}</strong>
              <span>
                Season: {selectedExp.cropSeason}
                {selectedExp.cropName ? ` · Crop: ${selectedExp.cropName}` : ""}
                {selectedExp.startDate ? ` · ${selectedExp.startDate}${selectedExp.endDate ? ` → ${selectedExp.endDate}` : ""}` : ""}
              </span>
            </div>
            <span className={`exp-pill status-${selectedExp.status}`}>{selectedExp.status}</span>
          </div>
        )}
      </section>

      {selectedExp && (
        <>
          <section className="panel exp-section">
            <div className="exp-section-head">
              <div>
                <span className="exp-eyebrow">TREATMENTS &amp; BIOCHAR DOSAGE</span>
                <h3>Treatments ({selectedExp.treatments?.length || 0})</h3>
              </div>
              <button type="button" className="exp-btn" onClick={() => setShowTreatmentForm((v) => !v)}>
                <Icon name="plus" size={16} /> {showTreatmentForm ? "Close" : "Add treatment"}
              </button>
            </div>

            {showTreatmentForm && (
              <form className="exp-form-grid" onSubmit={handleCreateTreatment}>
                <label className="exp-field">
                  Code
                  <input className="exp-input" required placeholder="e.g. T0, T1" value={treatmentForm.code} onChange={(e) => setTreatmentForm({ ...treatmentForm, code: e.target.value })} />
                </label>
                <label className="exp-field">
                  Name
                  <input className="exp-input" required placeholder="e.g. Biochar · 5%" value={treatmentForm.name} onChange={(e) => setTreatmentForm({ ...treatmentForm, name: e.target.value })} />
                </label>
                <label className="exp-field">
                  Amendment type
                  <select className="exp-select" value={treatmentForm.amendmentType} onChange={(e) => setTreatmentForm({ ...treatmentForm, amendmentType: e.target.value })}>
                    <option value="NONE">None (Control)</option>
                    <option value="COMPOST">Compost</option>
                    <option value="BIOCHAR">Biochar</option>
                    <option value="MIXED">Mixed</option>
                  </select>
                </label>
                <label className="exp-field">
                  Dose value
                  <input className="exp-input" type="number" step="0.1" min="0" placeholder="5" value={treatmentForm.biocharDoseValue} onChange={(e) => setTreatmentForm({ ...treatmentForm, biocharDoseValue: e.target.value })} />
                </label>
                <label className="exp-field">
                  Unit
                  <input className="exp-input" placeholder="t/ha or %" value={treatmentForm.biocharDoseUnit} onChange={(e) => setTreatmentForm({ ...treatmentForm, biocharDoseUnit: e.target.value })} />
                </label>
                <label className="exp-field-check">
                  <input type="checkbox" checked={treatmentForm.control} disabled={hasControl && !treatmentForm.control} onChange={(e) => setTreatmentForm({ ...treatmentForm, control: e.target.checked })} />
                  Control baseline {hasControl ? "(already set)" : ""}
                </label>
                <div className="exp-row">
                  <button type="submit" className="exp-btn exp-btn-primary" disabled={saving}>Save treatment</button>
                </div>
              </form>
            )}

            <div className="exp-card-list">
              {(selectedExp.treatments || []).map((t) => {
                const plotCount = (selectedExp.applications || []).filter((a) => a.treatmentId === t.treatmentId).length;
                return (
                  <div className="exp-item-card" key={t.treatmentId}>
                    <div className="exp-item-main">
                      <strong>{t.code} · {t.name}</strong>
                      <span>
                        {t.amendmentType}
                        {t.biocharDoseValue != null ? ` · ${t.biocharDoseValue} ${t.biocharDoseUnit || ""}` : ""}
                        {" · "}{plotCount} {plotCount === 1 ? "plot" : "plots"} assigned
                      </span>
                    </div>
                    <div className="exp-row">
                      {t.control && <span className="exp-pill is-control">Control</span>}
                      <button type="button" className="exp-btn exp-btn-danger" onClick={() => handleDeleteTreatment(t.treatmentId)} disabled={saving}>Remove</button>
                    </div>
                  </div>
                );
              })}
              {(!selectedExp.treatments || selectedExp.treatments.length === 0) && (
                <div className="exp-empty">Add at least a Control treatment and one Biochar/Compost treatment to compare SQI.</div>
              )}
            </div>
          </section>

          <section className="panel exp-section">
            <div className="exp-section-head">
              <div>
                <span className="exp-eyebrow">PLOT ASSIGNMENTS</span>
                <h3>Assign treatments &amp; released biochar to plots</h3>
              </div>
              <span className="exp-pill">{releasedBatches.length} released biochar batches</span>
            </div>

            {plots.length === 0 ? (
              <div className="exp-empty">No plots found in this garden.</div>
            ) : (
              <div className="exp-card-list">
                {plots.map((plot) => {
                  const pid = plot.plotId || plot.id;
                  const draft = appDrafts[pid] || { treatmentId: "", enrichmentBatchId: "", actualDoseValue: "", doseUnit: "t/ha" };
                  return (
                    <div className="exp-app-row" key={pid}>
                      <div className="exp-app-plot">
                        <strong>{plot.name}</strong>
                        <small>{plot.cropName || plot.crop || "No crop set"}</small>
                      </div>
                      <select
                        className="exp-select"
                        aria-label={`Treatment for ${plot.name}`}
                        value={draft.treatmentId}
                        onChange={(e) => setAppDrafts((prev) => ({ ...prev, [pid]: { ...draft, treatmentId: e.target.value } }))}
                      >
                        <option value="">Not assigned</option>
                        {(selectedExp.treatments || []).map((t) => (
                          <option key={t.treatmentId} value={t.treatmentId}>{t.code} · {t.name}</option>
                        ))}
                      </select>
                      <select
                        className="exp-select"
                        aria-label={`Biochar batch for ${plot.name}`}
                        value={draft.enrichmentBatchId}
                        onChange={(e) => setAppDrafts((prev) => ({ ...prev, [pid]: { ...draft, enrichmentBatchId: e.target.value } }))}
                      >
                        <option value="">No enrichment batch</option>
                        {releasedBatches.map((b) => (
                          <option key={b.enrichmentId} value={b.enrichmentId}>{b.batchCode} · {b.feedstockType} ({b.enrichmentMethod})</option>
                        ))}
                      </select>
                      <input
                        className="exp-input"
                        type="number"
                        step="0.1"
                        min="0"
                        placeholder="Dose"
                        value={draft.actualDoseValue}
                        onChange={(e) => setAppDrafts((prev) => ({ ...prev, [pid]: { ...draft, actualDoseValue: e.target.value } }))}
                      />
                      <button type="button" className="exp-btn exp-btn-primary" onClick={() => handleSaveApplication(pid)} disabled={saving}>
                        Save
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="panel exp-section">
            <div className="exp-section-head">
              <div>
                <span className="exp-eyebrow">CROP TIMELINE</span>
                <h3>Growth stages ({selectedExp.growthStages?.length || 0})</h3>
              </div>
              <button type="button" className="exp-btn" onClick={() => setShowStageForm((v) => !v)}>
                <Icon name="plus" size={16} /> {showStageForm ? "Close" : "Add stage"}
              </button>
            </div>

            {showStageForm && (
              <form className="exp-form-grid" onSubmit={handleCreateStage}>
                <label className="exp-field">
                  Stage name
                  <input className="exp-input" required placeholder="e.g. Vegetative" value={stageForm.stageName} onChange={(e) => setStageForm({ ...stageForm, stageName: e.target.value })} />
                </label>
                <label className="exp-field">
                  Order
                  <input className="exp-input" type="number" min="1" required value={stageForm.stageOrder} onChange={(e) => setStageForm({ ...stageForm, stageOrder: e.target.value })} />
                </label>
                <label className="exp-field">
                  Start date
                  <input className="exp-input" type="date" required value={stageForm.startedAt} onChange={(e) => setStageForm({ ...stageForm, startedAt: e.target.value })} />
                </label>
                <label className="exp-field">
                  End date
                  <input className="exp-input" type="date" value={stageForm.endedAt} onChange={(e) => setStageForm({ ...stageForm, endedAt: e.target.value })} />
                </label>
                <label className="exp-field">
                  Notes
                  <input className="exp-input" placeholder="Observations" value={stageForm.notes} onChange={(e) => setStageForm({ ...stageForm, notes: e.target.value })} />
                </label>
                <div className="exp-row">
                  <button type="submit" className="exp-btn exp-btn-primary" disabled={saving}>Save stage</button>
                </div>
              </form>
            )}

            <div className="exp-card-list">
              {(selectedExp.growthStages || []).map((stage) => (
                <div className="exp-item-card" key={stage.stageId}>
                  <div className="exp-item-main">
                    <strong>{stage.stageOrder}. {stage.stageName}</strong>
                    <span>
                      {stage.startedAt}{stage.endedAt ? ` → ${stage.endedAt}` : " → Ongoing"}
                      {stage.notes ? ` · ${stage.notes}` : ""}
                    </span>
                  </div>
                  <button type="button" className="exp-btn exp-btn-danger" onClick={() => handleDeleteStage(stage.stageId)} disabled={saving}>Remove</button>
                </div>
              ))}
              {(!selectedExp.growthStages || selectedExp.growthStages.length === 0) && (
                <div className="exp-empty">No growth stages recorded yet.</div>
              )}
            </div>
          </section>
        </>
      )}

      <PageFooter />
    </div>
  );
}
