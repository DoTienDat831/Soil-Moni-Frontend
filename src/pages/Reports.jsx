import { useState } from "react";
import { useParams } from "react-router";
import Icon from "../components/Icon";
import { Intro, PageFooter } from "../components/Shared";
import "../styles/reports.css";

const reportGroups = [
  { id:"technical", title:"Technical performance", eyebrow:"FIELD & SOIL", icon:"chart", color:"green", description:"Soil condition, crop response and treatment performance across experimental plots.", metrics:[["Mean SQI","72 / 100","+6 pts vs. baseline"],["Soil pH","6.4","Within target range"],["Crop yield","3.8 t/ha","+12% vs. control"]], includes:["SQI score & indicator breakdown","Sensor coverage and data completeness","Treatment and plot comparison"] },
  { id:"economic", title:"Economic assessment", eyebrow:"COST & VALUE", icon:"info", color:"blue", description:"Input costs, biochar production economics and estimated value of crop outcomes.", metrics:[["Cost per hectare","$428","−8% vs. baseline"],["Biochar production","$86 / t","Current batch average"],["Estimated net return","$1,240 / ha","+14% vs. control"]], includes:["Input and amendment costs","Biochar yield and production cost","Estimated return by treatment"] },
  { id:"environmental", title:"Environmental impact", eyebrow:"CARBON & RESOURCES", icon:"leaf", color:"teal", description:"Carbon storage, residue reuse and soil resource indicators for the selected season.", metrics:[["Carbon stored","1.8 t CO₂e","Across this season"],["Residue reused","855 kg","4 feedstock types"],["Water efficiency","+11%","vs. control plots"]], includes:["Estimated carbon sequestration","Crop residue diversion","Water and nutrient efficiency"] },
];

const savedReports = [
  { name:"Seasonal soil health & crop performance", category:"Technical", period:"Autumn 2026", created:"Nov 24, 2026", format:"PDF", size:"2.4 MB", icon:"sprout", tone:"green" },
  { name:"Biochar production & cost summary", category:"Economic", period:"Autumn 2026", created:"Nov 22, 2026", format:"Excel", size:"184 KB", icon:"leaf", tone:"blue" },
  { name:"Carbon and residue impact brief", category:"Environmental", period:"Autumn 2026", created:"Nov 18, 2026", format:"PDF", size:"1.1 MB", icon:"chart", tone:"teal" },
];

export default function Reports() {
  const { gardenId } = useParams();
  const [season, setSeason] = useState("Autumn 2026");
  const [model, setModel] = useState("All models");
  const [selectedCategory, setSelectedCategory] = useState("All reports");
  const [notice, setNotice] = useState("");
  const garden = (() => { try { const value = JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null"); return value?.id === gardenId ? value : null; } catch { return null; } })();
  const visibleReports = savedReports.filter((report) => selectedCategory === "All reports" || report.category === selectedCategory);

  function showPreview(action, name) {
    setNotice(`${action} preview: ${name}. Report files are sample items in this frontend demo.`);
    window.setTimeout(() => setNotice(""), 4000);
  }

  return <div className="reports-page">
    <Intro title="Reports" subtitle={`Technical, economic and environmental summaries${garden?.name ? ` · ${garden.name}` : ""}.`} right="Demo workspace"/>
    <div className="reports-heading-row"><div><span className="reports-eyebrow">FIELD INSIGHTS &amp; OUTCOMES</span><h2>Turn this season’s data into a clear story.</h2><p>Review performance across soil health, production costs and environmental impact.</p></div><button type="button" className="reports-generate-button" onClick={() => showPreview("Generate report","Season summary")}><Icon name="plus" size={15}/> Generate report</button></div>
    <div className="reports-filter-bar"><div className="reports-filter-context"><Icon name="sprout" size={16}/><span>Reporting period</span></div><label>Crop season<select value={season} onChange={(e)=>setSeason(e.target.value)}><option>Autumn 2026</option><option>Spring 2026</option><option>Autumn 2025</option></select></label><label>Model / treatment<select value={model} onChange={(e)=>setModel(e.target.value)}><option>All models</option><option>Control</option><option>Biochar · 5%</option><option>Biochar · 10%</option><option>Compost</option></select></label><span className="reports-updated"><i/>Data through Nov 24, 2026</span></div>
    {notice && <div className="reports-notice" role="status"><Icon name="info" size={15}/>{notice}</div>}
    <div className="reports-season-summary"><div><span className="reports-eyebrow">SEASON SNAPSHOT</span><h3>{season} <small>· {model}</small></h3><p>Summary across 8 experimental plots · Last refreshed today at 10:42 AM</p></div><span className="reports-season-status"><i/>Reporting period complete</span></div>
    <div className="reports-category-grid">{reportGroups.map((group) => <article className={`panel report-category-card report-${group.color}`} key={group.id}><div className="report-card-top"><span className="report-icon"><Icon name={group.icon} size={19}/></span><span className="reports-eyebrow">{group.eyebrow}</span><button type="button" className="report-more" aria-label={`View ${group.title}`} onClick={()=>showPreview("Open report",group.title)}><Icon name="chevron" size={17}/></button></div><h3>{group.title}</h3><p className="report-description">{group.description}</p><div className="report-metrics">{group.metrics.map(([label,value,trend])=><div key={label}><span>{label}</span><strong>{value}</strong><small>{trend}</small></div>)}</div><div className="report-includes"><strong>Included in this report</strong>{group.includes.map((item)=><span key={item}><Icon name="check" size={13}/>{item}</span>)}</div><div className="report-card-actions"><button type="button" className="report-view-button" onClick={()=>showPreview("View report",group.title)}>View report <Icon name="arrow" size={14}/></button><button type="button" className="report-export-button" onClick={()=>showPreview("Export PDF",group.title)}><Icon name="arrow" size={14}/> PDF</button><button type="button" className="report-export-button" onClick={()=>showPreview("Export Excel",group.title)}><Icon name="arrow" size={14}/> Excel</button></div></article>)}</div>
    <section className="panel reports-saved-panel"><div className="reports-panel-heading"><div><span className="reports-eyebrow">REPORT LIBRARY</span><h3>Recently generated</h3><p>Saved reports for this garden and season.</p></div><label className="reports-category-filter">Category<select value={selectedCategory} onChange={(e)=>setSelectedCategory(e.target.value)}><option>All reports</option><option>Technical</option><option>Economic</option><option>Environmental</option></select></label></div><div className="reports-list">{visibleReports.map((report)=><article className="report-file-row" key={report.name}><span className={`report-file-icon file-${report.tone}`}><Icon name={report.icon} size={17}/></span><div className="report-file-name"><strong>{report.name}</strong><span>{report.category} · {report.period} · Created {report.created}</span></div><span className="report-format">{report.format}</span><small>{report.size}</small><button type="button" className="report-download-button" onClick={()=>showPreview("Download",report.name)} aria-label={`Download ${report.name}`}><Icon name="arrow" size={15}/></button></article>)}{visibleReports.length===0 && <div className="reports-empty">No saved reports in this category.</div>}</div><div className="reports-library-foot"><span>{visibleReports.length} reports</span><button type="button" onClick={()=>setSelectedCategory("All reports")}>View report library <Icon name="arrow" size={13}/></button></div></section>
    <div className="reports-demo-note"><Icon name="info" size={14}/><span><strong>Frontend preview:</strong> report metrics, season summaries and saved files are illustrative sample data. Export actions show a preview notice only.</span></div><PageFooter/>
  </div>;
}
