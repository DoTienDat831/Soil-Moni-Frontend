import { useMemo, useState } from "react";
import { useParams } from "react-router";
import Icon from "../components/Icon";
import { Intro, PageFooter } from "../components/Shared";
import "../styles/laboratory-data.css";

const seedSamples = [
  { id: "LAB-0261", plot: "Plot 01 · Bed A", treatment: "Biochar 5%", collected: "Nov 22, 2026", received: "Nov 23, 2026", depth: "0–15 cm", ph: "6.42", n: "42.1", p: "18.4", k: "96.3", ec: "1.18", carbon: "2.14", status: "Matched", sensorPh: "6.38", sensorMoisture: "57.8%", labMoisture: "56.9%" },
  { id: "LAB-0260", plot: "Plot 02 · Bed B", treatment: "Control", collected: "Nov 22, 2026", received: "Nov 23, 2026", depth: "0–15 cm", ph: "7.08", n: "31.8", p: "14.2", k: "78.5", ec: "1.42", carbon: "1.72", status: "Matched", sensorPh: "7.12", sensorMoisture: "49.4%", labMoisture: "51.1%" },
  { id: "LAB-0259", plot: "Plot 04 · Bed D", treatment: "Biochar 10%", collected: "Nov 20, 2026", received: "Nov 22, 2026", depth: "0–15 cm", ph: "6.81", n: "48.6", p: "22.1", k: "112.0", ec: "1.67", carbon: "2.88", status: "Review", sensorPh: "7.34", sensorMoisture: "31.0%", labMoisture: "34.8%" },
  { id: "LAB-0258", plot: "Plot 06 · Bed F", treatment: "Compost", collected: "Nov 19, 2026", received: "Pending", depth: "0–15 cm", ph: "—", n: "—", p: "—", k: "—", ec: "—", carbon: "—", status: "Processing", sensorPh: "6.25", sensorMoisture: "62.4%", labMoisture: "—" },
];

function LabBadge({ status }) { return <span className={`lab-status lab-status-${status.toLowerCase()}`}><i/>{status}</span>; }

function NewSampleDialog({ onClose, onCreate }) {
  const [sample, setSample] = useState({ plot: "", treatment: "", collected: "", depth: "0–15 cm" });
  return <div className="lab-modal-backdrop" role="presentation"><form className="lab-modal" onSubmit={(e) => { e.preventDefault(); onCreate(sample); }}>
    <button className="lab-modal-close" type="button" onClick={onClose} aria-label="Close">×</button><span className="lab-eyebrow">LAB SAMPLE REGISTER</span><h2>Add a soil sample</h2><p>Register a sample before entering or importing lab results.</p>
    <label>Plot<input required placeholder="e.g. Plot 03 · Bed C" value={sample.plot} onChange={(e) => setSample({...sample, plot:e.target.value})}/></label>
    <label>Treatment<input required placeholder="e.g. Biochar 5%" value={sample.treatment} onChange={(e) => setSample({...sample, treatment:e.target.value})}/></label>
    <div className="lab-modal-row"><label>Collection date<input required type="date" value={sample.collected} onChange={(e) => setSample({...sample, collected:e.target.value})}/></label><label>Sample depth<select value={sample.depth} onChange={(e) => setSample({...sample, depth:e.target.value})}><option>0–15 cm</option><option>15–30 cm</option><option>Composite</option></select></label></div>
    <div className="lab-modal-actions"><button type="button" className="lab-secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="lab-primary-button"><Icon name="plus" size={14}/> Add sample</button></div>
  </form></div>;
}

export default function LaboratoryData() {
  const { gardenId } = useParams();
  const [samples, setSamples] = useState(seedSamples);
  const [filter, setFilter] = useState("All samples");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(seedSamples[0]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notice, setNotice] = useState("");
  let garden = null;
  try { garden = JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null"); if (garden?.id !== gardenId) garden = null; } catch { garden = null; }
  const visible = useMemo(() => samples.filter((sample) => {
    const filterMatch = filter === "All samples" || (filter === "Matched" ? sample.status === "Matched" : sample.status !== "Matched");
    return filterMatch && `${sample.id} ${sample.plot} ${sample.treatment}`.toLowerCase().includes(query.toLowerCase());
  }), [samples, filter, query]);

  function addSample(form) {
    const item = { id: `LAB-${String(262 + samples.length - seedSamples.length).padStart(4,"0")}`, plot: form.plot, treatment: form.treatment, collected: form.collected || "Today", received: "Pending", depth: form.depth, ph:"—", n:"—", p:"—", k:"—", ec:"—", carbon:"—", status:"Processing", sensorPh:"—", sensorMoisture:"—", labMoisture:"—" };
    setSamples((current) => [item, ...current]); setSelected(item); setFilter("All samples"); setDialogOpen(false); setNotice(`${item.id} added to the sample register.`); window.setTimeout(() => setNotice(""), 3500);
  }

  return <div className="lab-page"><Intro title="Laboratory data" subtitle={`Soil sample register and lab-to-sensor comparison${garden?.name ? ` · ${garden.name}` : ""}.`} right="Demo workspace"/>
    <div className="lab-heading-row"><div><span className="lab-eyebrow">GROUND TRUTH &amp; VALIDATION</span><h2>Lab results, connected to the field.</h2><p>Manage soil samples and compare laboratory measurements with sensor readings.</p></div><button className="lab-primary-button" type="button" onClick={() => setDialogOpen(true)}><Icon name="plus" size={15}/> Add lab sample</button></div>
    {notice && <div className="lab-notice" role="status"><Icon name="checkCircle" size={15}/>{notice}</div>}
    <div className="lab-kpi-grid"><article className="panel lab-kpi"><span className="lab-kpi-icon"><Icon name="flask" size={18}/></span><span>Samples this season</span><strong>24</strong><small>Across 8 plots</small></article><article className="panel lab-kpi"><span className="lab-kpi-icon icon-aqua"><Icon name="checkCircle" size={18}/></span><span>Results received</span><strong>18 <small>/ 24</small></strong><small>6 samples processing</small></article><article className="panel lab-kpi"><span className="lab-kpi-icon icon-blue"><Icon name="chart" size={18}/></span><span>Sensor matches</span><strong>16</strong><small>Within tolerance · 89%</small></article><article className="panel lab-kpi"><span className="lab-kpi-icon icon-amber"><Icon name="info" size={18}/></span><span>Needs review</span><strong>2</strong><small>Outside comparison tolerance</small></article></div>
    <div className="lab-main-grid"><section className="panel lab-sample-panel"><div className="lab-panel-heading"><div><span className="lab-eyebrow">SAMPLE REGISTER</span><h3>Soil samples &amp; results</h3></div><span className="lab-result-count">{visible.length} shown</span></div><div className="lab-toolbar"><div className="lab-filter-tabs">{["All samples","Matched","Pending / review"].map((item) => <button key={item} type="button" className={filter === item ? "active" : ""} onClick={() => setFilter(item)}>{item}</button>)}</div><label className="lab-search"><Icon name="search" size={15}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search sample or plot" aria-label="Search samples"/></label></div><div className="lab-table-wrap"><table className="lab-table"><thead><tr><th>Sample / plot</th><th>Collected</th><th>pH</th><th>N · P · K <small>mg/kg</small></th><th>EC <small>mS/cm</small></th><th>Organic C</th><th>Lab status</th></tr></thead><tbody>{visible.map((sample) => <tr key={sample.id} className={selected?.id === sample.id ? "selected" : ""} onClick={() => setSelected(sample)} tabIndex="0" onKeyDown={(e) => {if(e.key === "Enter") setSelected(sample);}}><td><strong>{sample.id}</strong><span>{sample.plot}</span><small>{sample.treatment}</small></td><td>{sample.collected}<small>{sample.depth}</small></td><td>{sample.ph}</td><td>{sample.n} · {sample.p} · {sample.k}</td><td>{sample.ec}</td><td>{sample.carbon}{sample.carbon !== "—" ? "%" : ""}</td><td><LabBadge status={sample.status}/></td></tr>)}</tbody></table>{visible.length === 0 && <div className="lab-empty">No samples match this filter.</div>}</div><div className="lab-table-foot"><span><Icon name="info" size={13}/> Select a sample to compare its lab and sensor readings.</span><button type="button" onClick={() => setFilter("All samples")}>View all samples <Icon name="arrow" size={13}/></button></div></section>
      <aside className="panel lab-detail-panel"><div className="lab-panel-heading"><div><span className="lab-eyebrow">SAMPLE PROFILE</span><h3>{selected?.id || "Select a sample"}</h3></div>{selected && <LabBadge status={selected.status}/>}</div>{selected && <><div className="lab-sample-meta"><div><span>Plot / treatment</span><strong>{selected.plot}</strong><small>{selected.treatment}</small></div><div><span>Collection details</span><strong>{selected.collected}</strong><small>{selected.depth} soil depth</small></div></div><div className="lab-detail-subhead"><strong>Sensor vs. laboratory</strong><span>Same plot · nearest reading</span></div><div className="lab-comparison-head"><span>Parameter</span><span>Sensor</span><span>Lab</span><span>Difference</span></div><div className="lab-comparison-row"><span>pH</span><b>{selected.sensorPh}</b><b>{selected.ph}</b><em>{selected.status === "Review" ? "+0.53 ⚠" : selected.status === "Matched" ? "0.04" : "—"}</em></div><div className="lab-comparison-row"><span>Moisture</span><b>{selected.sensorMoisture}</b><b>{selected.labMoisture}</b><em>{selected.status === "Review" ? "3.8%" : selected.status === "Matched" ? "0.9%" : "—"}</em></div><div className={`lab-match-callout ${selected.status === "Review" ? "match-review" : ""}`}><Icon name={selected.status === "Review" ? "info" : "checkCircle"} size={15}/><span><strong>{selected.status === "Review" ? "Review recommended" : selected.status === "Processing" ? "Lab results pending" : "Within comparison tolerance"}</strong><small>{selected.status === "Review" ? "The pH readings differ by more than 0.5." : selected.status === "Processing" ? "Comparison will be available when results arrive." : "Sensor and laboratory values are within configured limits."}</small></span></div><div className="lab-detail-footer"><span>Lab received</span><strong>{selected.received}</strong></div></>}</aside></div>
    <section className="panel lab-method-panel"><div className="lab-panel-heading"><div><span className="lab-eyebrow">ANALYSIS SCOPE</span><h3>Laboratory measurements</h3></div><span className="lab-method-tag"><i/> Standard panel</span></div><div className="lab-method-grid">{[{icon:"flask",title:"Soil chemistry",detail:"pH · EC · organic carbon"},{icon:"sprout",title:"Macronutrients",detail:"Available nitrogen · phosphorus · potassium"},{icon:"droplet",title:"Physical properties",detail:"Moisture · texture · sample depth"},{icon:"checkCircle",title:"Sensor validation",detail:"Matched within collection time window"}].map((item) => <article key={item.title}><span><Icon name={item.icon} size={17}/></span><div><strong>{item.title}</strong><small>{item.detail}</small></div></article>)}</div></section>
    <div className="lab-demo-note"><Icon name="info" size={14}/><span><strong>Frontend preview:</strong> sample records and comparison readings are illustrative and remain in this page session.</span></div><PageFooter/>
    {dialogOpen && <NewSampleDialog onClose={() => setDialogOpen(false)} onCreate={addSample}/>}
  </div>;
}
