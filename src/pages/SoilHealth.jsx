import { useState } from "react";
import { Link, useParams } from "react-router";
import Icon from "../components/Icon";
import { Intro, PageFooter } from "../components/Shared";
import "../styles/soil-health.css";

const indicators = [
  { label: "Soil pH", value: "6.4", unit: "pH", score: 72, weight: 25, range: "Target 5.8–7.0", icon: "flask", tone: "green" },
  { label: "Soil moisture", value: "58", unit: "%", score: 72, weight: 20, range: "Target 40–70%", icon: "droplet", tone: "blue" },
  { label: "Organic carbon", value: "2.1", unit: "%", score: 68, weight: 20, range: "Target 2.0–3.5%", icon: "leaf", tone: "teal" },
  { label: "Available N · P · K", value: "42 · 18 · 96", unit: "mg/kg", score: 74, weight: 20, range: "Within target range", icon: "sprout", tone: "amber" },
  { label: "Electrical conductivity", value: "1.2", unit: "mS/cm", score: 72, weight: 15, range: "Target 0.8–1.8 mS/cm", icon: "signal", tone: "violet" },
];

const history = {
  "30 days": { score: 72, change: "+6", labels: ["Oct 26", "Nov 02", "Nov 09", "Nov 16", "Nov 24"], points: "0,87 82,80 164,84 246,58 328,65 410,39 492,45 574,24" },
  "90 days": { score: 72, change: "+11", labels: ["Aug 26", "Sep 15", "Oct 05", "Oct 25", "Nov 24"], points: "0,103 82,92 164,98 246,71 328,78 410,52 492,45 574,24" },
  "This season": { score: 72, change: "+8", labels: ["Week 1", "Week 3", "Week 5", "Week 7", "Today"], points: "0,95 82,76 164,82 246,62 328,69 410,41 492,47 574,24" },
};

const treatments = [
  { name: "Control", subtitle: "No amendment", score: 64, plots: 2, delta: "Baseline", tone: "gray" },
  { name: "Compost", subtitle: "5 t/ha · 2 plots", score: 69, plots: 2, delta: "+5", tone: "blue" },
  { name: "Biochar · 5%", subtitle: "5 t/ha · 2 plots", score: 76, plots: 2, delta: "+12", tone: "green" },
  { name: "Biochar · 10%", subtitle: "10 t/ha · 2 plots", score: 72, plots: 2, delta: "+8", tone: "amber" },
];

function ScoreRing({ score, size = "large" }) {
  return <div className={`sqi-score-ring sqi-ring-${size}`} style={{ "--sqi-score": `${score * 3.6}deg` }} aria-label={`Soil Quality Index ${score} out of 100`}><div><strong>{score}</strong><span>/ 100</span></div></div>;
}

function ScoreHistory({ period, onPeriodChange }) {
  const data = history[period];
  return <section className="panel sqi-history-panel">
    <div className="sqi-panel-heading"><div><span className="sqi-eyebrow">SOIL HEALTH TREND</span><h3>Score history</h3></div><div className="sqi-period-filters">{Object.keys(history).map((item) => <button type="button" key={item} className={period === item ? "active" : ""} onClick={() => onPeriodChange(item)}>{item}</button>)}</div></div>
    <div className="sqi-history-summary"><strong>{data.score}</strong><span>Current SQI</span><b><Icon name="chart" size={14}/>{data.change} <small>over this period</small></b></div>
    <div className="sqi-chart-wrap"><div className="sqi-chart-axis"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div><svg viewBox="0 0 574 130" preserveAspectRatio="none" role="img" aria-label={`${period} soil quality index history`}><defs><linearGradient id="soil-health-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#4f9265" stopOpacity=".2"/><stop offset="1" stopColor="#4f9265" stopOpacity="0"/></linearGradient></defs>{[12,38,64,90,116].map((y) => <line key={y} x1="0" x2="574" y1={y} y2={y} className="sqi-chart-grid"/>)}<line x1="0" x2="574" y1="43" y2="43" className="sqi-target-line"/><polyline points={`${data.points} 574,116 0,116`} className="sqi-chart-area"/><polyline points={data.points} className="sqi-chart-line"/><circle cx="574" cy="24" r="4" className="sqi-chart-point"/></svg></div>
    <div className="sqi-chart-labels">{data.labels.map((label) => <span key={label}>{label}</span>)}</div>
    <div className="sqi-history-legend"><span><i/>SQI score</span><span><i/>Target score ≥ 70</span></div>
  </section>;
}

export default function SoilHealth() {
  const { gardenId } = useParams();
  const [period, setPeriod] = useState("30 days");
  let garden = null;
  try { garden = JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null"); if (garden?.id !== gardenId) garden = null; } catch { garden = null; }
  const gardenName = garden?.name || "Selected garden";

  return <div className="soil-health-page">
    <Intro title="Soil health" subtitle={`SQI overview and soil indicators for ${gardenName}.`} right="Sample analysis · Updated today"/>
    <div className="sqi-page-heading"><div><span className="sqi-eyebrow">SOIL QUALITY INDEX</span><h2>Understand the health of your soil.</h2><p>A weighted view of soil condition across the selected garden.</p></div><Link className="sqi-back-link" to={`/garden/${gardenId}/dashboard`}><Icon name="grid" size={15}/> Garden dashboard</Link></div>

    <div className="sqi-overview-grid">
      <section className="panel sqi-score-panel"><div className="sqi-panel-heading"><div><span className="sqi-eyebrow">OVERALL SCORE</span><h3>Garden soil health</h3></div><span className="sqi-demo-tag">DEMO DATA</span></div><div className="sqi-score-content"><ScoreRing score={72}/><div className="sqi-score-description"><span className="sqi-classification"><i/>Good condition</span><h4>Healthy foundation, room to improve</h4><p>Most indicators are within their preferred ranges. Organic carbon and moisture are the main opportunities to improve the score.</p><div className="sqi-score-delta"><span><Icon name="chart" size={15}/> +6 points</span><small>compared with 30 days ago</small></div></div></div><div className="sqi-score-scale"><span>Needs attention <b>0–49</b></span><span>Fair <b>50–69</b></span><span className="selected"><i/>Good <b>70–84</b></span><span>Excellent <b>85–100</b></span></div></section>
      <section className="panel sqi-method-panel"><div className="sqi-panel-heading"><div><span className="sqi-eyebrow">HOW TO READ THE SCORE</span><h3>Weighted soil indicators</h3></div><span className="sqi-method-icon"><Icon name="info" size={17}/></span></div><p className="sqi-method-intro">Each indicator is normalized to a 0–100 score, then combined using its assigned weight.</p><div className="sqi-equation"><span>Indicator score</span><b>×</b><span>Weight</span><b>=</b><strong>Contribution</strong></div>{indicators.map((item) => <div className="sqi-contribution-row" key={item.label}><span>{item.label}</span><b>{item.score}</b><span>× {item.weight}%</span><strong>{(item.score * item.weight / 100).toFixed(1)}</strong></div>)}<div className="sqi-contribution-total"><span>Weighted SQI</span><strong>71.6 <small>→ 72</small></strong></div></section>
    </div>

    <div className="sqi-content-grid"><section className="panel sqi-indicators-panel"><div className="sqi-panel-heading"><div><span className="sqi-eyebrow">INDICATOR BREAKDOWN</span><h3>What contributes to your score</h3></div><span className="sqi-indicator-count">5 indicators</span></div><div className="sqi-indicator-list">{indicators.map((item) => <article className="sqi-indicator-row" key={item.label}><span className={`sqi-indicator-icon tone-${item.tone}`}><Icon name={item.icon} size={17}/></span><div className="sqi-indicator-main"><div className="sqi-indicator-title"><strong>{item.label}</strong><span>Weight <b>{item.weight}%</b></span></div><div className="sqi-indicator-track"><i className={`tone-${item.tone}`} style={{width:`${item.score}%`}}/></div><div className="sqi-indicator-foot"><span>{item.range}</span><span>Contribution {(item.score * item.weight / 100).toFixed(1)} pts</span></div></div><div className="sqi-indicator-value"><strong>{item.value}</strong><small>{item.unit}</small><span className="sqi-indicator-score">{item.score}<small>/100</small></span></div></article>)}</div><p className="sqi-note"><Icon name="info" size={14}/> Scores and target ranges are illustrative and can be configured for your study.</p></section>
      <ScoreHistory period={period} onPeriodChange={setPeriod}/></div>

    <section className="panel sqi-treatment-panel"><div className="sqi-panel-heading"><div><span className="sqi-eyebrow">EXPERIMENT COMPARISON</span><h3>SQI by treatment</h3><p>Compare the average soil health score across treatment groups.</p></div><select aria-label="Select crop season" defaultValue="Autumn 2026"><option>Autumn 2026</option><option>Spring 2026</option></select></div><div className="sqi-treatment-chart">{treatments.map((item) => <article className={`sqi-treatment-item treatment-${item.tone}`} key={item.name}><div className="sqi-treatment-top"><div><strong>{item.name}</strong><span>{item.subtitle}</span></div><b>{item.score}<small>/100</small></b></div><div className="sqi-treatment-track"><i style={{width:`${item.score}%`}}/></div><div className="sqi-treatment-foot"><span>{item.plots} plots · {item.score >= 70 ? "Good" : "Fair"}</span><strong>{item.delta}</strong></div></article>)}</div><div className="sqi-treatment-insight"><span><Icon name="sprout" size={17}/></span><p><strong>Biochar · 5% has the highest average SQI.</strong> This sample group scores 12 points above the control treatment.</p><small>Illustrative comparison</small></div></section>
    <div className="sqi-demo-notice"><Icon name="info" size={15}/><span><strong>Frontend preview:</strong> all SQI values, indicator weights, history and treatment comparisons shown here are sample data.</span></div>
    <PageFooter/>
  </div>;
}
