import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import Icon from "../components/Icon";
import { useLanguage } from "../i18n/LanguageContext";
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
  const { t, tx } = useLanguage();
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

  const plots = useMemo(() => garden?.beds || [], [garden?.beds]);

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
        <div />
        <div className="exp-row">
          {siteId && (
            <Link className="exp-btn" to={`/garden/${siteId}/health`}>
              <Icon name="leaf" size={16} /> SQI
            </Link>
          )}
          <button type="button" className="exp-btn exp-btn-primary" onClick={() => setShowExpForm((v) => !v)} disabled={!siteId}>
            <Icon name="plus" size={16} /> {showExpForm ? t("common.close") : tx("Tạo thí nghiệm", "New experiment")}
          </button>
        </div>
      </div>

      {notice && <div className="exp-notice" role="status"><Icon name="checkCircle" size={16} />{notice}</div>}
      {error && <div className="garden-api-error" role="alert">{error}</div>}

      {showExpForm && (
        <form className="panel exp-section" onSubmit={handleCreateExperiment}>
          <div className="exp-section-head"><h3>{tx("Tạo thí nghiệm", "Create experiment")}</h3></div>
          <div className="exp-form-grid">
            <label className="exp-field">
              {tx("Tên thí nghiệm", "Experiment name")}
              <input className="exp-input" required value={expForm.name} onChange={(e) => setExpForm({ ...expForm, name: e.target.value })} />
            </label>
            <label className="exp-field">
              {tx("Mùa vụ", "Crop season")}
              <input className="exp-input" required value={expForm.cropSeason} onChange={(e) => setExpForm({ ...expForm, cropSeason: e.target.value })} />
            </label>
            <label className="exp-field">
              {tx("Cây trồng", "Crop name")}
              <input className="exp-input" value={expForm.cropName} onChange={(e) => setExpForm({ ...expForm, cropName: e.target.value })} />
            </label>
            <label className="exp-field">
              {tx("Ngày bắt đầu", "Start date")}
              <input className="exp-input" type="date" value={expForm.startDate} onChange={(e) => setExpForm({ ...expForm, startDate: e.target.value })} />
            </label>
            <label className="exp-field">
              {tx("Ngày kết thúc", "End date")}
              <input className="exp-input" type="date" value={expForm.endDate} onChange={(e) => setExpForm({ ...expForm, endDate: e.target.value })} />
            </label>
            <label className="exp-field">
              {tx("Trạng thái", "Status")}
              <select className="exp-select" value={expForm.status} onChange={(e) => setExpForm({ ...expForm, status: e.target.value })}>
                <option value="DRAFT">{tx("Nháp", "Draft")}</option>
                <option value="ACTIVE">{tx("Đang chạy", "Active")}</option>
                <option value="COMPLETED">{tx("Hoàn thành", "Completed")}</option>
              </select>
            </label>
          </div>
          <div className="exp-row">
            <button type="submit" className="exp-btn exp-btn-primary" disabled={saving}>{saving ? t("common.saving") : t("common.create")}</button>
            <button type="button" className="exp-btn" onClick={() => setShowExpForm(false)}>{t("common.cancel")}</button>
          </div>
        </form>
      )}

      <section className="panel exp-section">
        <div className="exp-section-head">
          <h3>{tx("Thí nghiệm đang chọn", "Selected experiment")}</h3>
          {experiments.length > 0 && (
            <div className="exp-row">
              <select className="exp-select" value={selectedExpId} onChange={(e) => setSelectedExpId(e.target.value)}>
                {experiments.map((exp) => (
                  <option key={exp.experimentId} value={exp.experimentId}>
                    {exp.name} · {exp.cropSeason}
                  </option>
                ))}
              </select>
              {selectedExp && (
                <>
                  <select className="exp-select" value={selectedExp.status} onChange={(e) => handleStatusChange(e.target.value)} disabled={saving}>
                    <option value="DRAFT">{tx("Nháp", "Draft")}</option>
                    <option value="ACTIVE">{tx("Đang chạy", "Active")}</option>
                    <option value="COMPLETED">{tx("Hoàn thành", "Completed")}</option>
                  </select>
                  <button type="button" className="exp-btn exp-btn-danger" onClick={handleDeleteExperiment} disabled={saving}>{t("common.delete")}</button>
                </>
              )}
            </div>
          )}
        </div>

        {loading && <div className="exp-empty">{t("common.loading")}</div>}
        {!loading && !selectedExp && <div className="exp-empty">{t("common.noData")}</div>}
        {selectedExp && (
          <div className="exp-item-card">
            <div className="exp-item-main">
              <strong>{selectedExp.name}</strong>
              <span>
                {selectedExp.cropSeason}
                {selectedExp.cropName ? ` · ${selectedExp.cropName}` : ""}
                {selectedExp.startDate ? ` · ${selectedExp.startDate}${selectedExp.endDate ? ` → ${selectedExp.endDate}` : ""}` : ""}
              </span>
            </div>
            <span className={`exp-pill status-${selectedExp.status}`}>
              {selectedExp.status === "ACTIVE" ? tx("Đang chạy", "Active") : selectedExp.status === "COMPLETED" ? tx("Hoàn thành", "Completed") : tx("Nháp", "Draft")}
            </span>
          </div>
        )}
      </section>

      {selectedExp && (
        <>
          <section className="panel exp-section">
            <div className="exp-section-head">
              <h3>{tx("Nghiệm thức", "Treatments")} ({selectedExp.treatments?.length || 0})</h3>
              <button type="button" className="exp-btn" onClick={() => setShowTreatmentForm((v) => !v)}>
                <Icon name="plus" size={16} /> {showTreatmentForm ? t("common.close") : tx("Thêm nghiệm thức", "Add treatment")}
              </button>
            </div>

            {showTreatmentForm && (
              <form className="exp-form-grid" onSubmit={handleCreateTreatment}>
                <label className="exp-field">
                  {tx("Mã", "Code")}
                  <input className="exp-input" required placeholder="T0, T1" value={treatmentForm.code} onChange={(e) => setTreatmentForm({ ...treatmentForm, code: e.target.value })} />
                </label>
                <label className="exp-field">
                  {tx("Tên", "Name")}
                  <input className="exp-input" required placeholder="Biochar 5%" value={treatmentForm.name} onChange={(e) => setTreatmentForm({ ...treatmentForm, name: e.target.value })} />
                </label>
                <label className="exp-field">
                  {tx("Loại cải tạo", "Amendment")}
                  <select className="exp-select" value={treatmentForm.amendmentType} onChange={(e) => setTreatmentForm({ ...treatmentForm, amendmentType: e.target.value })}>
                    <option value="NONE">{tx("Đối chứng", "Control")}</option>
                    <option value="COMPOST">{tx("Phân hữu cơ", "Compost")}</option>
                    <option value="BIOCHAR">Biochar</option>
                    <option value="MIXED">{tx("Hỗn hợp", "Mixed")}</option>
                  </select>
                </label>
                <label className="exp-field">
                  {tx("Liều lượng", "Dose")}
                  <input className="exp-input" type="number" step="0.1" min="0" value={treatmentForm.biocharDoseValue} onChange={(e) => setTreatmentForm({ ...treatmentForm, biocharDoseValue: e.target.value })} />
                </label>
                <label className="exp-field">
                  {tx("Đơn vị", "Unit")}
                  <input className="exp-input" placeholder="t/ha" value={treatmentForm.biocharDoseUnit} onChange={(e) => setTreatmentForm({ ...treatmentForm, biocharDoseUnit: e.target.value })} />
                </label>
                <label className="exp-field-check">
                  <input type="checkbox" checked={treatmentForm.control} disabled={hasControl && !treatmentForm.control} onChange={(e) => setTreatmentForm({ ...treatmentForm, control: e.target.checked })} />
                  {tx("Lô đối chứng", "Control baseline")}
                </label>
                <div className="exp-row">
                  <button type="submit" className="exp-btn exp-btn-primary" disabled={saving}>{t("common.save")}</button>
                </div>
              </form>
            )}

            <div className="exp-card-list">
              {(selectedExp.treatments || []).map((tr) => {
                const plotCount = (selectedExp.applications || []).filter((a) => a.treatmentId === tr.treatmentId).length;
                return (
                  <div className="exp-item-card" key={tr.treatmentId}>
                    <div className="exp-item-main">
                      <strong>{tr.code} · {tr.name}</strong>
                      <span>
                        {tr.amendmentType}
                        {tr.biocharDoseValue != null ? ` · ${tr.biocharDoseValue} ${tr.biocharDoseUnit || ""}` : ""}
                        {" · "}{plotCount} {tx("ô đất", "plots")}
                      </span>
                    </div>
                    <div className="exp-row">
                      {tr.control && <span className="exp-pill is-control">{tx("Đối chứng", "Control")}</span>}
                      <button type="button" className="exp-btn exp-btn-danger" onClick={() => handleDeleteTreatment(tr.treatmentId)} disabled={saving}>{t("common.delete")}</button>
                    </div>
                  </div>
                );
              })}
              {(!selectedExp.treatments || selectedExp.treatments.length === 0) && (
                <div className="exp-empty">{t("common.noData")}</div>
              )}
            </div>
          </section>

          <section className="panel exp-section">
            <div className="exp-section-head">
              <h3>{tx("Gán nghiệm thức cho ô đất", "Plot assignments")}</h3>
              <span className="exp-pill">{releasedBatches.length} {tx("lô biochar", "batches")}</span>
            </div>

            {plots.length === 0 ? (
              <div className="exp-empty">{t("common.noData")}</div>
            ) : (
              <div className="exp-card-list">
                {plots.map((plot) => {
                  const pid = plot.plotId || plot.id;
                  const draft = appDrafts[pid] || { treatmentId: "", enrichmentBatchId: "", actualDoseValue: "", doseUnit: "t/ha" };
                  return (
                    <div className="exp-app-row" key={pid}>
                      <div className="exp-app-plot">
                        <strong>{plot.name}</strong>
                        <small>{plot.cropName || plot.crop || "—"}</small>
                      </div>
                      <select className="exp-select" value={draft.treatmentId} onChange={(e) => setAppDrafts((prev) => ({ ...prev, [pid]: { ...draft, treatmentId: e.target.value } }))}>
                        <option value="">{tx("Chưa gán", "Unassigned")}</option>
                        {(selectedExp.treatments || []).map((tr) => (
                          <option key={tr.treatmentId} value={tr.treatmentId}>{tr.code} · {tr.name}</option>
                        ))}
                      </select>
                      <select className="exp-select" value={draft.enrichmentBatchId} onChange={(e) => setAppDrafts((prev) => ({ ...prev, [pid]: { ...draft, enrichmentBatchId: e.target.value } }))}>
                        <option value="">{tx("Không dùng lô", "No batch")}</option>
                        {releasedBatches.map((b) => (
                          <option key={b.enrichmentId} value={b.enrichmentId}>{b.batchCode} · {b.feedstockType}</option>
                        ))}
                      </select>
                      <input className="exp-input" type="number" step="0.1" min="0" placeholder={tx("Liều", "Dose")} value={draft.actualDoseValue} onChange={(e) => setAppDrafts((prev) => ({ ...prev, [pid]: { ...draft, actualDoseValue: e.target.value } }))} />
                      <button type="button" className="exp-btn exp-btn-primary" onClick={() => handleSaveApplication(pid)} disabled={saving}>{t("common.save")}</button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="panel exp-section">
            <div className="exp-section-head">
              <h3>{tx("Giai đoạn sinh trưởng", "Growth stages")} ({selectedExp.growthStages?.length || 0})</h3>
              <button type="button" className="exp-btn" onClick={() => setShowStageForm((v) => !v)}>
                <Icon name="plus" size={16} /> {showStageForm ? t("common.close") : tx("Thêm giai đoạn", "Add stage")}
              </button>
            </div>

            {showStageForm && (
              <form className="exp-form-grid" onSubmit={handleCreateStage}>
                <label className="exp-field">
                  {tx("Tên giai đoạn", "Stage name")}
                  <input className="exp-input" required value={stageForm.stageName} onChange={(e) => setStageForm({ ...stageForm, stageName: e.target.value })} />
                </label>
                <label className="exp-field">
                  {tx("Thứ tự", "Order")}
                  <input className="exp-input" type="number" min="1" required value={stageForm.stageOrder} onChange={(e) => setStageForm({ ...stageForm, stageOrder: e.target.value })} />
                </label>
                <label className="exp-field">
                  {tx("Bắt đầu", "Start")}
                  <input className="exp-input" type="date" required value={stageForm.startedAt} onChange={(e) => setStageForm({ ...stageForm, startedAt: e.target.value })} />
                </label>
                <label className="exp-field">
                  {tx("Kết thúc", "End")}
                  <input className="exp-input" type="date" value={stageForm.endedAt} onChange={(e) => setStageForm({ ...stageForm, endedAt: e.target.value })} />
                </label>
                <label className="exp-field">
                  {tx("Ghi chú", "Notes")}
                  <input className="exp-input" value={stageForm.notes} onChange={(e) => setStageForm({ ...stageForm, notes: e.target.value })} />
                </label>
                <div className="exp-row">
                  <button type="submit" className="exp-btn exp-btn-primary" disabled={saving}>{t("common.save")}</button>
                </div>
              </form>
            )}

            <div className="exp-card-list">
              {(selectedExp.growthStages || []).map((stage) => (
                <div className="exp-item-card" key={stage.stageId}>
                  <div className="exp-item-main">
                    <strong>{stage.stageOrder}. {stage.stageName}</strong>
                    <span>{stage.startedAt}{stage.endedAt ? ` → ${stage.endedAt}` : ""}</span>
                  </div>
                  <button type="button" className="exp-btn exp-btn-danger" onClick={() => handleDeleteStage(stage.stageId)} disabled={saving}>{t("common.delete")}</button>
                </div>
              ))}
              {(!selectedExp.growthStages || selectedExp.growthStages.length === 0) && (
                <div className="exp-empty">{t("common.noData")}</div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
