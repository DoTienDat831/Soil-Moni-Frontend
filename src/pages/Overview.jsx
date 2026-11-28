import { Link, useParams } from "react-router";
import Icon from "../components/Icon";
import { Intro, PageFooter } from "../components/Shared";
import "../styles/dashboard.css";

const alerts = [
  { level: "High", title: "Moisture below target", detail: "Plot 04 · Raised bed D", value: "28%", action: "Review irrigation", icon: "droplet" },
  { level: "Medium", title: "pH trending upward", detail: "Plot 02 · Raised bed B", value: "7.2 pH", action: "View trend", icon: "flask" },
  { level: "Low", title: "Node battery is low", detail: "Sensor Node 03 · Plot 06", value: "18%", action: "Check device", icon: "radio" },
];

const nodes = [
  { name: "Sensor Node 01", plot: "Plots 01–02", status: "Online", battery: "92%", signal: "Strong" },
  { name: "Sensor Node 02", plot: "Plots 03–04", status: "Online", battery: "76%", signal: "Strong" },
  { name: "Sensor Node 03", plot: "Plots 05–06", status: "Warning", battery: "18%", signal: "Fair" },
];

const parameters = [
  { name: "pH", value: "6.4", unit: "", range: "5.8–7.0", fill: 68, tone: "green" },
  { name: "Electrical conductivity", value: "1.2", unit: "mS/cm", range: "0.8–1.8", fill: 55, tone: "blue" },
  { name: "Soil moisture", value: "58", unit: "%", range: "40–70%", fill: 58, tone: "teal" },
  { name: "N · P · K", value: "42 · 18 · 96", unit: "mg/kg", range: "Within target", fill: 74, tone: "amber" },
];

function Sparkline() {
  return <svg className="dashboard-sparkline" viewBox="0 0 520 130" preserveAspectRatio="none" role="img" aria-label="Soil quality index trend over seven days">
    <defs><linearGradient id="sqi-area" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#73a77d" stopOpacity=".22"/><stop offset="1" stopColor="#73a77d" stopOpacity="0"/></linearGradient></defs>
    {[24, 54, 84, 114].map((y) => <line key={y} x1="0" x2="520" y1={y} y2={y} className="dashboard-chart-grid" />)}
    <path d="M0 82 C35 79 43 62 76 68 S115 76 148 57 S195 61 224 51 S265 67 299 45 S346 56 372 39 S424 50 449 30 S489 40 520 22 L520 130 L0 130Z" className="dashboard-chart-area" />
    <path d="M0 82 C35 79 43 62 76 68 S115 76 148 57 S195 61 224 51 S265 67 299 45 S346 56 372 39 S424 50 449 30 S489 40 520 22" className="dashboard-chart-line" />
    <circle cx="520" cy="22" r="4" className="dashboard-chart-dot" />
  </svg>;
}

function HealthScore({ gardenId }) {
  return <section className="panel dashboard-sqi-card">
    <div className="dashboard-panel-heading"><div><span className="dashboard-eyebrow">SOIL QUALITY INDEX</span><h3>Overall soil health</h3></div><Link className="dashboard-text-link" to={`/garden/${gardenId}/health`}>Details <Icon name="arrow" size={14}/></Link></div>
    <div className="dashboard-sqi-main">
      <div className="dashboard-sqi-ring" aria-label="Soil quality index 72 out of 100"><div><strong>72</strong><span>/ 100</span></div></div>
      <div className="dashboard-sqi-copy"><span className="dashboard-state-pill"><i/>Good condition</span><p>Soil is supporting healthy growth. A few plots may need attention.</p><span className="dashboard-sqi-change"><Icon name="chart" size={14}/> +4 points <small>vs. previous 7 days</small></span></div>
    </div>
    <div className="dashboard-sqi-foot"><span>Needs attention <b>0–49</b></span><span>Fair <b>50–69</b></span><span className="current"><i/>Good <b>70–84</b></span><span>Excellent <b>85–100</b></span></div>
  </section>;
}

function TrendPanel() {
  return <section className="panel dashboard-trend-card">
    <div className="dashboard-panel-heading"><div><span className="dashboard-eyebrow">FIELD TREND</span><h3>SQI over time</h3></div><select aria-label="Select trend period" defaultValue="7 days"><option>7 days</option><option>30 days</option><option>This season</option></select></div>
    <div className="dashboard-trend-summary"><strong>72</strong><span>Current score</span><span className="dashboard-trend-positive">↗ 5.9%</span></div>
    <div className="dashboard-chart-wrap"><div className="dashboard-y-axis"><span>100</span><span>75</span><span>50</span><span>25</span></div><Sparkline/></div>
    <div className="dashboard-x-axis"><span>Nov 18</span><span>Nov 20</span><span>Nov 22</span><span>Nov 24</span></div>
  </section>;
}

function SensorPanel() {
  return <section className="panel dashboard-sensor-card">
    <div className="dashboard-panel-heading"><div><span className="dashboard-eyebrow">HARDWARE</span><h3>Sensor network</h3></div><Link className="dashboard-text-link" to="/sensors">View monitoring <Icon name="arrow" size={14}/></Link></div>
    <div className="dashboard-network-summary"><div><span className="network-gateway-icon"><Icon name="wifi" size={19}/></span><div><strong>Gateway GW-01</strong><small>Last seen 12 seconds ago</small></div></div><span className="dashboard-status status-online"><i/>Online</span></div>
    <div className="dashboard-node-list">{nodes.map((node) => <div className="dashboard-node-row" key={node.name}><span className="dashboard-node-icon"><Icon name="radio" size={17}/></span><div className="dashboard-node-name"><strong>{node.name}</strong><small>{node.plot} · {node.signal} signal</small></div><span className={`dashboard-status ${node.status === "Online" ? "status-online" : "status-warning"}`}><i/>{node.status}</span><span className="dashboard-battery">{node.battery}</span></div>)}</div>
    <div className="dashboard-network-foot"><span><i/> 2 of 3 nodes online</span><span>Last sync 10:42 AM</span></div>
  </section>;
}

function DataModelPanel() {
  return <section className="panel dashboard-data-card">
    <div className="dashboard-panel-heading"><div><span className="dashboard-eyebrow">PIPELINE HEALTH</span><h3>Data &amp; model status</h3></div><span className="dashboard-updated"><i/>Live demo</span></div>
    <div className="dashboard-validity"><div className="dashboard-validity-top"><div><span>Valid data received</span><strong>96.8<small>%</small></strong></div><span className="dashboard-quality-chip">Good quality</span></div><div className="dashboard-progress"><i/></div><div className="dashboard-validity-foot"><span>1,452 valid readings</span><span>48 flagged for review</span></div></div>
    <div className="dashboard-model"><span className="dashboard-model-icon"><Icon name="chart" size={18}/></span><div><small>ACTIVE SOIL HEALTH MODEL</small><strong>SoilSense Classifier <span>v1.4.2</span></strong><p>Classification · Updated Nov 21, 2026</p></div><span className="dashboard-model-status"><i/>Active</span></div>
  </section>;
}

function AlertsPanel() {
  return <section className="panel dashboard-alerts-card">
    <div className="dashboard-panel-heading"><div><span className="dashboard-eyebrow">REQUIRES ATTENTION</span><h3>Active alerts <span className="dashboard-alert-count">3</span></h3></div><button className="dashboard-text-link dashboard-clear-button" type="button">View all alerts <Icon name="arrow" size={14}/></button></div>
    <div className="dashboard-alert-list">{alerts.map((alert) => <article className={`dashboard-alert-row alert-${alert.level.toLowerCase()}`} key={alert.title}><span className="dashboard-alert-icon"><Icon name={alert.icon} size={17}/></span><div className="dashboard-alert-copy"><div><strong>{alert.title}</strong><span className={`dashboard-severity severity-${alert.level.toLowerCase()}`}>{alert.level}</span></div><p>{alert.detail}</p><small>Recommended: {alert.action.toLowerCase()}</small></div><b className="dashboard-alert-value">{alert.value}</b></article>)}</div>
    <div className="dashboard-alert-footer"><Icon name="clock" size={14}/> Updated just now <span>·</span> Sample alerts for layout preview</div>
  </section>;
}

function ParameterPanel() {
  return <section className="panel dashboard-parameters-card">
    <div className="dashboard-panel-heading"><div><span className="dashboard-eyebrow">LATEST FIELD AVERAGES</span><h3>Soil indicators</h3></div><Link className="dashboard-text-link" to="/analytics">Explore analytics <Icon name="arrow" size={14}/></Link></div>
    <div className="dashboard-parameter-list">{parameters.map((parameter) => <div className="dashboard-parameter" key={parameter.name}><div className="dashboard-parameter-top"><span>{parameter.name}</span><strong>{parameter.value}<small> {parameter.unit}</small></strong></div><div className="dashboard-parameter-track"><i className={`tone-${parameter.tone}`} style={{width: `${parameter.fill}%`}}/></div><div className="dashboard-parameter-foot"><span>Target {parameter.range}</span><span className="parameter-good"><i/>In range</span></div></div>)}</div>
    <p className="dashboard-footnote"><Icon name="info" size={13}/> Aggregated across 8 plots · Last 24 hours</p>
  </section>;
}

export default function Overview() {
  const { gardenId } = useParams();
  let garden = null;
  try {
    garden = JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null");
    if (garden?.id !== gardenId) garden = null;
  } catch { garden = null; }
  const gardenName = garden?.name || "Greenhouse North";
  const plotCount = garden?.slots || 8;
  return <div className="dashboard-overview">
    <Intro title="Field overview" subtitle="Soil health, sensor connectivity and data pipeline at a glance." right="Updated just now"/>
    <div className="dashboard-welcome-row"><div><span className="dashboard-eyebrow">TUESDAY, NOVEMBER 24, 2026</span><h2>Your field is looking healthy.</h2><p>Here’s what’s happening across {gardenName} · {plotCount} plots.</p></div><Link className="dashboard-outline-button" to="/overview"><Icon name="grid" size={16}/> All gardens</Link></div>
    <div className="dashboard-kpi-grid">
      <div className="panel dashboard-kpi dashboard-kpi-sqi"><span className="dashboard-kpi-icon"><Icon name="sprout" size={18}/></span><div className="dashboard-kpi-label">Soil Quality Index</div><strong>72<span>/100</span></strong><div className="dashboard-kpi-meta"><span className="dashboard-kpi-positive">↗ 4 pts</span><span>Good condition</span></div><div className="dashboard-kpi-bar"><i/></div></div>
      <div className="panel dashboard-kpi"><span className="dashboard-kpi-icon"><Icon name="radio" size={18}/></span><div className="dashboard-kpi-label">Sensor Nodes</div><strong>2<span className="dashboard-kpi-suffix">/3 online</span></strong><div className="dashboard-kpi-meta"><span className="dashboard-kpi-warning">1 needs attention</span></div><div className="dashboard-kpi-bar bar-orange"><i/></div></div>
      <div className="panel dashboard-kpi"><span className="dashboard-kpi-icon"><Icon name="wifi" size={18}/></span><div className="dashboard-kpi-label">Gateway</div><strong className="dashboard-kpi-word">Online</strong><div className="dashboard-kpi-meta"><span>GW-01 · 12s ago</span></div><div className="dashboard-kpi-connection"><i/> Stable connection</div></div>
      <div className="panel dashboard-kpi"><span className="dashboard-kpi-icon"><Icon name="checkCircle" size={18}/></span><div className="dashboard-kpi-label">Valid readings</div><strong>96.8<span>%</span></strong><div className="dashboard-kpi-meta"><span>1,452 valid · 48 flagged</span></div><div className="dashboard-kpi-bar bar-blue"><i/></div></div>
      <div className="panel dashboard-kpi"><span className="dashboard-kpi-icon"><Icon name="chart" size={18}/></span><div className="dashboard-kpi-label">Health model</div><strong className="dashboard-kpi-word">Active</strong><div className="dashboard-kpi-meta"><span>SoilSense v1.4.2</span></div><div className="dashboard-kpi-connection"><i/> Last inference 10:42 AM</div></div>
    </div>
    <div className="dashboard-primary-grid"><HealthScore gardenId={gardenId}/><TrendPanel/></div>
    <div className="dashboard-secondary-grid"><SensorPanel/><AlertsPanel/></div>
    <div className="dashboard-tertiary-grid"><ParameterPanel/><DataModelPanel/></div>
    <div className="dashboard-demo-note"><Icon name="info" size={15}/><span><strong>Demo dashboard</strong> — All readings, device states, model details and alerts are sample data for frontend design.</span></div>
    <PageFooter/>
  </div>;
}
