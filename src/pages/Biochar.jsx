import { useMemo, useState } from "react";
import { useParams } from "react-router";
import Icon from "../components/Icon";
import { Intro, PageFooter } from "../components/Shared";
import "../styles/biochar.css";

const initialLots = [
  { id: "BC-26-014", feedstock: "Rice husk", source: "North field · Crop residue", input: "240 kg", date: "Nov 21, 2026", pyrolysis: "480°C · 90 min", enrichment: "Compost tea · 48h", ph: "8.4", ec: "1.12", carbon: "68.2%", moisture: "6.1%", pah: "Compliant", metals: "Pass", status: "Released", stage: 4 },
  { id: "BC-26-013", feedstock: "Corn cob", source: "West plot · Crop residue", input: "180 kg", date: "Nov 19, 2026", pyrolysis: "520°C · 75 min", enrichment: "Nutrient solution · 24h", ph: "8.8", ec: "1.48", carbon: "72.5%", moisture: "5.4%", pah: "Compliant", metals: "Pass", status: "QC review", stage: 3 },
  { id: "BC-26-012", feedstock: "Rice straw", source: "South field · Crop residue", input: "310 kg", date: "Nov 17, 2026", pyrolysis: "460°C · 120 min", enrichment: "In progress · 18h left", ph: "—", ec: "—", carbon: "—", moisture: "—", pah: "Pending", metals: "Pending", status: "Enriching", stage: 2 },
  { id: "BC-26-011", feedstock: "Coffee husk", source: "Local cooperative", input: "125 kg", date: "Nov 15, 2026", pyrolysis: "—", enrichment: "—", ph: "—", ec: "—", carbon: "—", moisture: "—", pah: "Pending", metals: "Pending", status: "Pyrolysis", stage: 1 },
];

const processStages = [
  { title: "Feedstock intake", detail: "Sourcing, weighing & moisture check", count: "2 batches", icon: "leaf", state: "complete" },
  { title: "Pyrolysis", detail: "Controlled temperature conversion", count: "1 batch", icon: "thermometer", state: "active" },
  { title: "Enrichment", detail: "Charge with nutrients & microbes", count: "1 batch", icon: "droplet", state: "active" },
  { title: "Quality & safety", detail: "Lab tests and release approval", count: "1 batch", icon: "checkCircle", state: "review" },
];

const blankForm = { feedstock: "", source: "", amount: "", temperature: "", duration: "" };

function statusClass(status) {
  return status.toLowerCase().replaceAll(" ", "-");
}

function BatchDialog({ onClose, onCreate }) {
  const [form, setForm] = useState(blankForm);
  function submit(event) {
    event.preventDefault();
    onCreate(form);
  }
  return <div className="biochar-modal-backdrop" role="presentation"><form className="biochar-modal" onSubmit={submit} aria-labelledby="biochar-modal-title">
    <button className="biochar-modal-close" type="button" onClick={onClose} aria-label="Close dialog">×</button>
    <span className="biochar-eyebrow">NEW PRODUCTION BATCH</span><h2 id="biochar-modal-title">Add a biochar batch</h2><p>Record incoming feedstock and planned pyrolysis settings.</p>
    <label>Feedstock type<input required value={form.feedstock} placeholder="e.g. Rice husk" onChange={(e) => setForm({ ...form, feedstock: e.target.value })}/></label>
    <label>Source / collection site<input required value={form.source} placeholder="e.g. North field" onChange={(e) => setForm({ ...form, source: e.target.value })}/></label>
    <div className="biochar-form-row"><label>Feedstock amount<input required type="number" min="1" value={form.amount} placeholder="240" onChange={(e) => setForm({ ...form, amount: e.target.value })}/></label><label>Unit<select defaultValue="kg"><option>kg</option><option>tonnes</option></select></label></div>
    <div className="biochar-form-row"><label>Target temperature<input required type="number" min="250" max="900" value={form.temperature} placeholder="480" onChange={(e) => setForm({ ...form, temperature: e.target.value })}/></label><label>Duration (minutes)<input required type="number" min="1" value={form.duration} placeholder="90" onChange={(e) => setForm({ ...form, duration: e.target.value })}/></label></div>
    <div className="biochar-modal-actions"><button type="button" className="biochar-cancel-button" onClick={onClose}>Cancel</button><button className="biochar-create-button" type="submit"><Icon name="plus" size={15}/> Create batch</button></div>
  </form></div>;
}

function QualityBadge({ value }) {
  const pass = value === "Pass" || value === "Compliant";
  return <span className={`biochar-quality ${pass ? "quality-pass" : "quality-pending"}`}><i/>{value}</span>;
}

export default function Biochar() {
  const { gardenId } = useParams();
  const [lots, setLots] = useState(initialLots);
  const [activeTab, setActiveTab] = useState("All batches");
  const [query, setQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedLot, setSelectedLot] = useState(initialLots[0]);
  const [notice, setNotice] = useState("");
  let garden = null;
  try { garden = JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null"); if (garden?.id !== gardenId) garden = null; } catch { garden = null; }
  const filteredLots = useMemo(() => lots.filter((lot) => {
    const matchesTab = activeTab === "All batches" || (activeTab === "In progress" ? lot.status !== "Released" : lot.status === "Released");
    const matchesQuery = `${lot.id} ${lot.feedstock} ${lot.source}`.toLowerCase().includes(query.toLowerCase());
    return matchesTab && matchesQuery;
  }), [lots, activeTab, query]);

  function createBatch(form) {
    const batch = { id: `BC-26-${String(15 + lots.length - initialLots.length).padStart(3, "0")}`, feedstock: form.feedstock, source: form.source, input: `${form.amount} kg`, date: "Today", pyrolysis: `${form.temperature}°C · ${form.duration} min`, enrichment: "Not started", ph: "—", ec: "—", carbon: "—", moisture: "—", pah: "Pending", metals: "Pending", status: "Feedstock", stage: 0 };
    setLots((current) => [batch, ...current]);
    setSelectedLot(batch);
    setActiveTab("All batches");
    setDialogOpen(false);
    setNotice(`${batch.id} added to the feedstock queue.`);
    window.setTimeout(() => setNotice(""), 3500);
  }

  return <div className="biochar-page">
    <Intro title="Biochar & enrichment" subtitle={`Follow residue feedstock through production, enrichment and safety checks${garden?.name ? ` · ${garden.name}` : ""}.`} right="Demo workspace"/>
    <div className="biochar-heading-row"><div><span className="biochar-eyebrow">CIRCULAR SOIL AMENDMENTS</span><h2>From crop residue to field-ready biochar.</h2><p>Track every batch, process step and quality result in one place.</p></div><button type="button" className="biochar-primary-button" onClick={() => setDialogOpen(true)}><Icon name="plus" size={16}/> New batch</button></div>
    {notice && <div className="biochar-notice" role="status"><Icon name="checkCircle" size={16}/>{notice}</div>}
    <div className="biochar-kpi-grid">
      <article className="panel biochar-kpi"><span className="biochar-kpi-icon icon-feedstock"><Icon name="leaf" size={18}/></span><span className="biochar-kpi-label">Feedstock collected</span><strong>855 <small>kg</small></strong><span className="biochar-kpi-foot">Across 4 source materials</span></article>
      <article className="panel biochar-kpi"><span className="biochar-kpi-icon icon-char"><Icon name="sprout" size={18}/></span><span className="biochar-kpi-label">Biochar produced</span><strong>312 <small>kg</small></strong><span className="biochar-kpi-foot">36.5% average yield</span></article>
      <article className="panel biochar-kpi"><span className="biochar-kpi-icon icon-enrich"><Icon name="droplet" size={18}/></span><span className="biochar-kpi-label">Enrichment in progress</span><strong>1 <small>batch</small></strong><span className="biochar-kpi-foot">Estimated ready in 18 hours</span></article>
      <article className="panel biochar-kpi"><span className="biochar-kpi-icon icon-safety"><Icon name="shield" size={18}/></span><span className="biochar-kpi-label">Released for field use</span><strong>3 <small>batches</small></strong><span className="biochar-kpi-foot">All safety checks passed</span></article>
    </div>

    <section className="panel biochar-process-panel"><div className="biochar-section-heading"><div><span className="biochar-eyebrow">PRODUCTION PIPELINE</span><h3>Batch progress</h3></div><span className="biochar-pipeline-total">4 active batches</span></div><div className="biochar-process-flow">{processStages.map((stage, index) => <div className="biochar-process-step" key={stage.title}><div className={`biochar-stage-icon stage-${stage.state}`}><Icon name={stage.icon} size={18}/></div>{index < processStages.length - 1 && <span className={`biochar-stage-connector ${index < 2 ? "connector-done" : ""}`}/>}<div className="biochar-stage-copy"><div><strong>{stage.title}</strong><span className={`biochar-stage-state stage-label-${stage.state}`}>{stage.state === "complete" ? "Complete" : stage.state === "review" ? "Review" : "In progress"}</span></div><p>{stage.detail}</p><small>{stage.count}</small></div></div>)}</div></section>

    <div className="biochar-main-grid"><section className="panel biochar-batches-panel"><div className="biochar-section-heading"><div><span className="biochar-eyebrow">TRACEABILITY</span><h3>Biochar batches</h3></div><span className="biochar-batch-count">{filteredLots.length} batches</span></div><div className="biochar-toolbar"><div className="biochar-tabs">{["All batches", "In progress", "Released"].map((tab) => <button type="button" key={tab} className={activeTab === tab ? "active" : ""} onClick={() => setActiveTab(tab)}>{tab}{tab === "All batches" && <span>{lots.length}</span>}</button>)}</div><label className="biochar-search"><Icon name="search" size={15}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search batches" aria-label="Search batches"/></label></div>
      <div className="biochar-table-wrap"><table className="biochar-table"><thead><tr><th>Batch / feedstock</th><th>Input</th><th>Pyrolysis</th><th>Enrichment</th><th>Quality &amp; safety</th><th>Status</th></tr></thead><tbody>{filteredLots.map((lot) => <tr key={lot.id} className={selectedLot?.id === lot.id ? "selected" : ""} onClick={() => setSelectedLot(lot)} tabIndex="0" onKeyDown={(e) => { if (e.key === "Enter") setSelectedLot(lot); }}><td><strong>{lot.id}</strong><span>{lot.feedstock}</span><small>{lot.source}</small></td><td>{lot.input}<small>{lot.date}</small></td><td>{lot.pyrolysis}</td><td>{lot.enrichment}</td><td><QualityBadge value={lot.pah === "Pending" ? "Pending" : lot.pah}/><QualityBadge value={lot.metals}/></td><td><span className={`biochar-status status-${statusClass(lot.status)}`}><i/>{lot.status}</span></td></tr>)}</tbody></table>{filteredLots.length === 0 && <div className="biochar-empty">No batches match this filter.</div>}</div>
      <div className="biochar-table-foot"><span><Icon name="info" size={13}/> Select a batch to view its quality profile.</span><button type="button" onClick={() => setActiveTab("All batches")}>View all batches <Icon name="arrow" size={13}/></button></div>
    </section>

    <aside className="panel biochar-detail-panel"><div className="biochar-detail-heading"><div><span className="biochar-eyebrow">BATCH PROFILE</span><h3>{selectedLot?.id || "Select a batch"}</h3></div><span className={`biochar-status status-${statusClass(selectedLot?.status || "Pending")}`}><i/>{selectedLot?.status || "Pending"}</span></div>{selectedLot && <><div className="biochar-detail-feedstock"><span className="biochar-detail-icon"><Icon name="leaf" size={18}/></span><div><strong>{selectedLot.feedstock}</strong><span>{selectedLot.source}</span></div></div><div className="biochar-detail-stats"><div><small>Feedstock input</small><strong>{selectedLot.input}</strong></div><div><small>Pyrolysis profile</small><strong>{selectedLot.pyrolysis}</strong></div><div><small>Enrichment</small><strong>{selectedLot.enrichment}</strong></div></div><div className="biochar-quality-heading"><strong>Quality characteristics</strong><span>Lab results</span></div><div className="biochar-quality-grid"><div><span>pH</span><strong>{selectedLot.ph}</strong></div><div><span>EC · mS/cm</span><strong>{selectedLot.ec}</strong></div><div><span>Carbon</span><strong>{selectedLot.carbon}</strong></div><div><span>Moisture</span><strong>{selectedLot.moisture}</strong></div></div><div className="biochar-safety-box"><div className="biochar-safety-title"><Icon name="shield" size={16}/><strong>Safety screening</strong></div><div><span>PAH limit</span><QualityBadge value={selectedLot.pah}/></div><div><span>Heavy metals</span><QualityBadge value={selectedLot.metals}/></div><p><Icon name="info" size={12}/> Release only after all safety results are reviewed.</p></div><button type="button" className="biochar-detail-action" onClick={() => setNotice(`Showing details for ${selectedLot.id}.`)}>Open batch record <Icon name="arrow" size={14}/></button></>}</aside></div>

    <section className="panel biochar-safety-overview"><div className="biochar-section-heading"><div><span className="biochar-eyebrow">QUALITY ASSURANCE</span><h3>Release criteria &amp; safety</h3></div><span className="biochar-safety-summary"><i/> 3 of 4 batches cleared</span></div><div className="biochar-check-grid"><article><span className="check-icon"><Icon name="flask" size={17}/></span><div><strong>Core soil amendment quality</strong><p>pH, electrical conductivity, carbon content and moisture.</p></div><span>Lab analysis</span></article><article><span className="check-icon"><Icon name="shield" size={17}/></span><div><strong>Contaminant screening</strong><p>PAHs and heavy metals checked against safety thresholds.</p></div><span>Safety review</span></article><article><span className="check-icon"><Icon name="checkCircle" size={17}/></span><div><strong>Batch release approval</strong><p>Quality results reviewed before field application.</p></div><span>Approval step</span></article></div></section>
    <div className="biochar-demo-note"><Icon name="info" size={14}/><span><strong>Frontend preview:</strong> all batch records, production metrics and test results are sample data stored only in this page session.</span></div><PageFooter/>
    {dialogOpen && <BatchDialog onClose={() => setDialogOpen(false)} onCreate={createBatch}/>}
  </div>;
}
