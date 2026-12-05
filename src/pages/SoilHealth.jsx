import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import Icon from "../components/Icon";
import { Intro, PageFooter } from "../components/Shared";
import { getExperiments } from "../services/experiments";
import { getPlotReadingHistory, getSiteLatestReadings } from "../services/readings";
import {
  SQI_SCALES,
  aggregateGardenSqi,
  buildSqiHistoryFromReadings,
  computeExperimentTreatmentComparison,
  evaluatePlotSqi,
} from "../utils/sqi";
import "../styles/soil-health.css";

const UUID_PATTERN = /^[\da-f-]{36}$/i;

const PERIOD_OPTIONS = [
  { key: "24 hours", hours: 24 },
  { key: "7 days", hours: 168 },
  { key: "30 days", hours: 720 },
];

const DEMO_HISTORY = {
  "24 hours": { score: 72, change: "+3", labels: ["00:00", "06:00", "12:00", "18:00", "Now"], points: "0,82 82,78 164,74 246,66 328,62 410,54 492,48 574,41", endY: 41 },
  "7 days": { score: 72, change: "+6", labels: ["6d ago", "4d ago", "3d ago", "Yesterday", "Today"], points: "0,87 82,80 164,84 246,58 328,65 410,39 492,45 574,41", endY: 41 },
  "30 days": { score: 72, change: "+11", labels: ["30d ago", "22d ago", "15d ago", "7d ago", "Today"], points: "0,103 82,92 164,98 246,71 328,78 410,52 492,45 574,41", endY: 41 },
};

const DEMO_TREATMENTS = [
  { id: "control", name: "Control", subtitle: "No amendment", score: 64, plots: 2, activePlots: 2, delta: "Baseline", tone: "gray" },
  { id: "compost", name: "Compost", subtitle: "5 t/ha", score: 69, plots: 2, activePlots: 2, delta: "+5", tone: "blue" },
  { id: "biochar-5", name: "Biochar · 5%", subtitle: "5 t/ha", score: 76, plots: 2, activePlots: 2, delta: "+12", tone: "green" },
  { id: "biochar-10", name: "Biochar · 10%", subtitle: "10 t/ha", score: 72, plots: 2, activePlots: 2, delta: "+8", tone: "amber" },
];

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function formatAxisLabel(timestamp, periodKey) {
  const date = new Date(timestamp);
  if (periodKey === "24 hours") {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function buildSvgHistory(series, periodKey) {
  if (!series || series.length < 2) return null;
  const toY = (score) => {
    const clamped = Math.max(0, Math.min(100, score));
    return Number((116 - (clamped / 100) * 104).toFixed(1));
  };
  const stepX = 574 / (series.length - 1);
  const coords = series.map((pt, idx) => ({
    x: Number((idx * stepX).toFixed(1)),
    y: toY(pt.score),
  }));
  const points = coords.map((c) => `${c.x},${c.y}`).join(" ");
  const firstScore = series[0].score;
  const currentScore = series[series.length - 1].score;
  const diff = currentScore - firstScore;
  const labelIndices = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.min(series.length - 1, Math.round(r * (series.length - 1))));
  const labels = labelIndices.map((idx) => formatAxisLabel(series[idx].timestamp, periodKey));
  return {
    score: currentScore,
    change: diff >= 0 ? `+${diff}` : `${diff}`,
    points,
    endY: coords[coords.length - 1].y,
    labels,
  };
}

function ScoreRing({ score, tone = "good", size = "large" }) {
  const displayScore = score ?? "—";
  const angle = score != null ? `${Math.max(0, Math.min(100, score)) * 3.6}deg` : "0deg";
  return (
    <div
      className={`sqi-score-ring sqi-ring-${size} ring-${tone}`}
      style={{ "--sqi-score": angle }}
      aria-label={score != null ? `Soil Quality Index ${score} out of 100` : "Soil Quality Index awaiting data"}
    >
      <div>
        <strong>{displayScore}</strong>
        <span>/ 100</span>
      </div>
    </div>
  );
}

function ScoreHistory({ period, onPeriodChange, liveSeries }) {
  const liveSvg = buildSvgHistory(liveSeries, period);
  const data = liveSvg || DEMO_HISTORY[period];
  const isLive = Boolean(liveSvg);

  return (
    <section className="panel sqi-history-panel">
      <div className="sqi-panel-heading">
        <div>
          <span className="sqi-eyebrow">SOIL HEALTH TREND</span>
          <h3>Score history</h3>
        </div>
        <div className="sqi-period-filters">
          {PERIOD_OPTIONS.map((item) => (
            <button
              type="button"
              key={item.key}
              className={period === item.key ? "active" : ""}
              onClick={() => onPeriodChange(item.key)}
            >
              {item.key}
            </button>
          ))}
        </div>
      </div>
      <div className="sqi-history-summary">
        <strong>{data.score}</strong>
        <span>{isLive ? "Live SQI" : "Sample SQI"}</span>
        <b>
          <Icon name="chart" size={14} />
          {data.change} <small>over {period}</small>
        </b>
      </div>
      <div className="sqi-chart-wrap">
        <div className="sqi-chart-axis">
          <span>100</span>
          <span>75</span>
          <span>50</span>
          <span>25</span>
          <span>0</span>
        </div>
        <svg viewBox="0 0 574 130" preserveAspectRatio="none" role="img" aria-label={`${period} soil quality index history`}>
          <defs>
            <linearGradient id="soil-health-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#4f9265" stopOpacity=".2" />
              <stop offset="100%" stopColor="#4f9265" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[12, 38, 64, 90, 116].map((y) => (
            <line key={y} x1="0" x2="574" y1={y} y2={y} className="sqi-chart-grid" />
          ))}
          <line x1="0" x2="574" y1="43" y2="43" className="sqi-target-line" />
          <polyline points={`${data.points} 574,116 0,116`} className="sqi-chart-area" />
          <polyline points={data.points} className="sqi-chart-line" />
          <circle cx="574" cy={data.endY} r="4" className="sqi-chart-point" />
        </svg>
      </div>
      <div className="sqi-chart-labels">
        {data.labels.map((label, idx) => <span key={`${label}-${idx}`}>{label}</span>)}
      </div>
      <div className="sqi-history-legend">
        <span><i />SQI score</span>
        <span><i />Target score ≥ 70</span>
      </div>
    </section>
  );
}

export default function SoilHealth() {
  const { gardenId } = useParams();
  const [period, setPeriod] = useState("24 hours");
  const [selectedPlotId, setSelectedPlotId] = useState("ALL");
  const [siteReadings, setSiteReadings] = useState([]);
  const [historySeries, setHistorySeries] = useState([]);
  const [experiments, setExperiments] = useState([]);
  const [selectedExpId, setSelectedExpId] = useState("");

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
  const gardenName = garden?.name || "Selected garden";

  const labCarbonStorageKey = siteId ? `soilMonitorLabCarbon:${siteId}` : null;
  const [labCarbonByPlot, setLabCarbonByPlot] = useState(() =>
    labCarbonStorageKey ? loadJson(labCarbonStorageKey, {}) : {}
  );

  useEffect(() => {
    if (labCarbonStorageKey) setLabCarbonByPlot(loadJson(labCarbonStorageKey, {}));
  }, [labCarbonStorageKey]);

  useEffect(() => {
    if (!siteId) {
      setExperiments([]);
      setSelectedExpId("");
      return undefined;
    }
    let active = true;
    getExperiments(siteId)
      .then((rows) => {
        if (!active) return;
        const list = Array.isArray(rows) ? rows : [];
        setExperiments(list);
        setSelectedExpId((prev) => {
          if (prev && list.some((e) => e.experimentId === prev)) return prev;
          const activeExp = list.find((e) => e.status === "ACTIVE");
          return activeExp?.experimentId || list[0]?.experimentId || "";
        });
      })
      .catch(() => {
        if (active) setExperiments([]);
      });
    return () => { active = false; };
  }, [siteId]);

  const loadLatest = useCallback(async () => {
    if (!siteId) return;
    try {
      const rows = await getSiteLatestReadings(siteId);
      setSiteReadings(Array.isArray(rows) ? rows : []);
    } catch {
      // Preserve last fetched state on transient error.
    }
  }, [siteId]);

  useEffect(() => {
    void loadLatest();
    if (!siteId) return undefined;
    const timer = setInterval(() => { void loadLatest(); }, 12000);
    return () => clearInterval(timer);
  }, [siteId, loadLatest]);

  const plotEvaluations = useMemo(() => {
    return siteReadings.map((plot) => ({
      ...plot,
      evaluation: evaluatePlotSqi(plot.readings, labCarbonByPlot[plot.plotId]),
    }));
  }, [siteReadings, labCarbonByPlot]);

  const hasAnyLivePlot = plotEvaluations.some((p) => p.evaluation.score != null);
  const selectedPlotEntry = selectedPlotId === "ALL"
    ? null
    : plotEvaluations.find((p) => p.plotId === selectedPlotId) || null;

  // Determine which plot(s) to fetch history for.
  const historyTargetPlotId = useMemo(() => {
    if (selectedPlotEntry?.plotId) return selectedPlotEntry.plotId;
    const firstActive = plotEvaluations.find((p) => p.evaluation.score != null);
    return firstActive?.plotId || null;
  }, [selectedPlotEntry, plotEvaluations]);

  useEffect(() => {
    if (!historyTargetPlotId || !UUID_PATTERN.test(historyTargetPlotId)) {
      setHistorySeries([]);
      return undefined;
    }
    let active = true;
    const hours = PERIOD_OPTIONS.find((p) => p.key === period)?.hours || 24;
    const sensorTypes = ["SOIL_PH", "SOIL_MOISTURE", "SOIL_EC", "SOIL_N", "SOIL_P", "SOIL_K"];

    Promise.all(sensorTypes.map((type) => getPlotReadingHistory(historyTargetPlotId, type, hours, 200)))
      .then((responses) => {
        if (!active) return;
        const map = {};
        for (const res of responses) {
          map[res.sensorType] = res.points || [];
        }
        setHistorySeries(buildSqiHistoryFromReadings(map, labCarbonByPlot[historyTargetPlotId]));
      })
      .catch(() => {
        if (active) setHistorySeries([]);
      });

    return () => { active = false; };
  }, [historyTargetPlotId, period, labCarbonByPlot]);

  const activeEvaluation = useMemo(() => {
    if (selectedPlotEntry) return selectedPlotEntry.evaluation;
    if (hasAnyLivePlot) return aggregateGardenSqi(plotEvaluations);
    // Fallback sample evaluation when no live sensor data exists yet.
    return evaluatePlotSqi(
      {
        SOIL_PH: { value: 6.4, source: "SAMPLE", quality: "VALID" },
        SOIL_MOISTURE: { value: 58, source: "SAMPLE", quality: "VALID" },
        SOIL_N: { value: 112, source: "SAMPLE", quality: "VALID" },
        SOIL_P: { value: 44, source: "SAMPLE", quality: "VALID" },
        SOIL_K: { value: 162, source: "SAMPLE", quality: "VALID" },
        SOIL_EC: { value: 1.2, source: "SAMPLE", quality: "VALID" },
      },
      2.1
    );
  }, [selectedPlotEntry, hasAnyLivePlot, plotEvaluations]);

  const selectedExperiment = useMemo(
    () => experiments.find((e) => e.experimentId === selectedExpId) || null,
    [experiments, selectedExpId]
  );

  const currentGrowthStage = selectedExperiment?.growthStages?.length
    ? selectedExperiment.growthStages[selectedExperiment.growthStages.length - 1]
    : null;

  const isLiveView = selectedPlotEntry ? selectedPlotEntry.evaluation.score != null : hasAnyLivePlot;

  const hasLiveExperimentTreatments = Boolean(selectedExperiment?.treatments?.length);
  const treatmentResults = useMemo(() => {
    if (!hasLiveExperimentTreatments) return DEMO_TREATMENTS;
    return computeExperimentTreatmentComparison(plotEvaluations, selectedExperiment);
  }, [hasLiveExperimentTreatments, plotEvaluations, selectedExperiment]);

  const bestTreatment = useMemo(() => {
    const scored = treatmentResults.filter((t) => t.score != null);
    if (!scored.length) return null;
    return [...scored].sort((a, b) => b.score - a.score)[0];
  }, [treatmentResults]);

  function updatePlotLabCarbon(plotId, value) {
    const next = { ...labCarbonByPlot, [plotId]: value };
    setLabCarbonByPlot(next);
    if (labCarbonStorageKey) {
      localStorage.setItem(labCarbonStorageKey, JSON.stringify(next));
    }
  }

  const liveSvgHistory = buildSvgHistory(historySeries, period);
  const scoreDelta = liveSvgHistory ? liveSvgHistory.change : "+6";

  return (
    <div className="soil-health-page">
      <Intro
        title="Soil health"
        subtitle={`SQI overview and soil indicators for ${selectedPlotEntry ? `${gardenName} · ${selectedPlotEntry.plotName}` : gardenName}.`}
        right={isLiveView ? `Live SQI · ${activeEvaluation.availableCount}/${activeEvaluation.totalCount} indicators` : "Sample preview · Connect an active sensor"}
      />

      <div className="sqi-page-heading">
        <div>
          <span className="sqi-eyebrow">SOIL QUALITY INDEX</span>
          <h2>Soil health</h2>
          <p>
            {selectedPlotEntry
              ? `Viewing plot ${selectedPlotEntry.plotName}${selectedPlotEntry.deviceCode ? ` (${selectedPlotEntry.deviceCode})` : " · No active device"}.`
              : "A weighted view of soil condition across your garden, with per-plot drill-down."}
          </p>
        </div>
        <div className="sqi-heading-controls">
          {plotEvaluations.length > 0 && (
            <select
              className="sqi-plot-select"
              aria-label="Filter SQI by plot"
              value={selectedPlotId}
              onChange={(event) => setSelectedPlotId(event.target.value)}
            >
              <option value="ALL">All plots (Garden avg)</option>
              {plotEvaluations.map((plot) => (
                <option key={plot.plotId} value={plot.plotId}>
                  {plot.plotName} {plot.evaluation.score != null ? `· SQI ${plot.evaluation.score}` : "(No active sensor)"}
                </option>
              ))}
            </select>
          )}
          <Link className="sqi-back-link" to={siteId ? `/garden/${siteId}/dashboard` : "/overview"}>
            <Icon name="grid" size={15} /> Garden dashboard
          </Link>
        </div>
      </div>

      {selectedPlotId === "ALL" && plotEvaluations.length > 0 && (
        <section className="sqi-plot-strip" aria-label="Per-plot SQI overview">
          {plotEvaluations.map((plot) => {
            const app = (selectedExperiment?.applications || []).find((a) => a.plotId === plot.plotId);
            const treatmentLabel = app ? `${app.treatmentCode} · ${app.treatmentName}` : "Unassigned";
            return (
              <button
                type="button"
                key={plot.plotId}
                className={`panel sqi-plot-card tone-${plot.evaluation.classification.tone}`}
                onClick={() => setSelectedPlotId(plot.plotId)}
              >
                <div className="sqi-plot-card-top">
                  <strong>{plot.plotName}</strong>
                  <span className="sqi-plot-pill">{treatmentLabel}</span>
                </div>
                <div className="sqi-plot-card-score">
                  <b>{plot.evaluation.score ?? "—"}</b>
                  <small>/ 100 · {plot.evaluation.classification.label}</small>
                </div>
                <div className="sqi-plot-card-meta">
                  <span>{plot.deviceCode ? `${plot.deviceCode} · ${plot.deviceStatus}` : "No device assigned"}</span>
                  <em>Inspect →</em>
                </div>
              </button>
            );
          })}
        </section>
      )}

      <div className="sqi-overview-grid">
        <section className="panel sqi-score-panel">
          <div className="sqi-panel-heading">
            <div>
              <span className="sqi-eyebrow">OVERALL SCORE</span>
              <h3>{selectedPlotEntry ? `${selectedPlotEntry.plotName} soil health` : "Garden soil health"}</h3>
            </div>
            <span className={isLiveView ? "sqi-live-tag" : "sqi-demo-tag"}>
              {isLiveView ? `LIVE · ${activeEvaluation.availableCount}/${activeEvaluation.totalCount}` : "DEMO DATA"}
            </span>
          </div>
          <div className="sqi-score-content">
            <ScoreRing score={activeEvaluation.score} tone={activeEvaluation.classification.tone} />
            <div className="sqi-score-description">
              <span className={`sqi-classification tone-${activeEvaluation.classification.tone}`}>
                <i />{activeEvaluation.classification.label}
              </span>
              <h4>{activeEvaluation.classification.headline}</h4>
              <p>{activeEvaluation.summaryText}</p>
              {activeEvaluation.score != null && (
                <div className="sqi-score-delta">
                  <span><Icon name="chart" size={15} /> {scoreDelta} points</span>
                  <small>compared with start of {period}</small>
                </div>
              )}
            </div>
          </div>
          <div className="sqi-score-scale">
            {SQI_SCALES.map((scale) => {
              const selected = activeEvaluation.classification.key === scale.key;
              return (
                <span key={scale.key} className={selected ? "selected" : ""}>
                  {selected && <i />}
                  {scale.label} <b>{scale.range}</b>
                </span>
              );
            })}
          </div>
        </section>

        <section className="panel sqi-method-panel">
          <div className="sqi-panel-heading">
            <div>
              <span className="sqi-eyebrow">HOW TO READ THE SCORE</span>
              <h3>Weighted soil indicators</h3>
            </div>
            <span className="sqi-method-icon"><Icon name="info" size={17} /></span>
          </div>
          <p className="sqi-method-intro">
            Each indicator is normalized to a 0–100 score, then combined by weight. Missing lab indicators are excluded and remaining weights are renormalized to 100%.
          </p>
          <div className="sqi-equation">
            <span>Indicator score</span><b>×</b><span>Weight</span><b>=</b><strong>Contribution</strong>
          </div>
          {activeEvaluation.indicators.map((item) => (
            <div className="sqi-contribution-row" key={item.code}>
              <span>{item.label}</span>
              <b>{item.score ?? "—"}</b>
              <span>× {item.score != null ? `${item.effectiveWeight}%` : `${item.weight}% (n/a)`}</span>
              <strong>{item.score != null ? item.contribution.toFixed(1) : "—"}</strong>
            </div>
          ))}
          <div className="sqi-contribution-total">
            <span>Weighted SQI</span>
            <strong>
              {activeEvaluation.exactScore != null ? activeEvaluation.exactScore.toFixed(1) : "—"}{" "}
              {activeEvaluation.score != null && <small>→ {activeEvaluation.score}</small>}
            </strong>
          </div>
        </section>
      </div>

      <div className="sqi-content-grid">
        <section className="panel sqi-indicators-panel">
          <div className="sqi-panel-heading">
            <div>
              <span className="sqi-eyebrow">INDICATOR BREAKDOWN</span>
              <h3>What contributes to your score</h3>
            </div>
            <span className="sqi-indicator-count">
              {activeEvaluation.availableCount}/{activeEvaluation.totalCount} active
            </span>
          </div>
          <div className="sqi-indicator-list">
            {activeEvaluation.indicators.map((item) => (
              <article className="sqi-indicator-row" key={item.code}>
                <span className={`sqi-indicator-icon tone-${item.tone}`}>
                  <Icon name={item.icon} size={17} />
                </span>
                <div className="sqi-indicator-main">
                  <div className="sqi-indicator-title">
                    <strong>{item.label}</strong>
                    <span>
                      Weight <b>{item.score != null ? `${item.effectiveWeight}%` : `${item.weight}%`}</b>
                      {" · "}
                      {item.source === "LAB" ? "Lab" : item.source === "MISSING" ? "No data" : "IoT"}
                    </span>
                  </div>
                  <div className="sqi-indicator-track">
                    <i className={`tone-${item.tone}`} style={{ width: `${item.score ?? 0}%` }} />
                  </div>
                  <div className="sqi-indicator-foot">
                    <span>{item.quality === "SUSPECT" ? "Suspect reading · check sensor" : item.range}</span>
                    <span>Contribution {item.score != null ? `${item.contribution.toFixed(1)} pts` : "—"}</span>
                  </div>
                </div>
                <div className="sqi-indicator-value">
                  <strong>{item.value}</strong>
                  <small>{item.unit}</small>
                  <span className="sqi-indicator-score">
                    {item.score ?? "—"}<small>/100</small>
                  </span>
                </div>
              </article>
            ))}
          </div>

          {selectedPlotEntry && (
            <div className="sqi-lab-inline">
              <label htmlFor="sqi-lab-carbon">
                <strong>Lab Organic Carbon (%)</strong>
                <span>Optional lab sample for {selectedPlotEntry.plotName} to complete 5/5 indicators</span>
              </label>
              <input
                id="sqi-lab-carbon"
                type="number"
                step="0.1"
                min="0"
                max="15"
                placeholder="e.g. 2.4"
                value={labCarbonByPlot[selectedPlotEntry.plotId] ?? ""}
                onChange={(event) => updatePlotLabCarbon(selectedPlotEntry.plotId, event.target.value)}
              />
            </div>
          )}

          <p className="sqi-note">
            <Icon name="info" size={14} /> Scores are normalized from optimal and warning thresholds (pH 25%, Moisture 20%, Organic Carbon 20%, NPK 20%, EC 15%).
          </p>
        </section>

        <ScoreHistory period={period} onPeriodChange={setPeriod} liveSeries={historySeries} />
      </div>

      <section className="panel sqi-treatment-panel">
        <div className="sqi-panel-heading">
          <div>
            <span className="sqi-eyebrow">EXPERIMENT COMPARISON</span>
            <h3>SQI by treatment</h3>
            <p>
              {selectedExperiment
                ? `${selectedExperiment.name} · ${selectedExperiment.cropSeason}${currentGrowthStage ? ` · Stage: ${currentGrowthStage.stageName}` : ""}`
                : "Compare the average soil health score across treatment groups assigned to your plots."}
            </p>
          </div>
          <div className="sqi-treatment-actions">
            {siteId && (
              <Link className="sqi-assign-toggle" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }} to={`/garden/${siteId}/experiments`}>
                Manage experiment →
              </Link>
            )}
            {experiments.length > 0 && (
              <select aria-label="Select experiment" value={selectedExpId} onChange={(event) => setSelectedExpId(event.target.value)}>
                {experiments.map((exp) => (
                  <option key={exp.experimentId} value={exp.experimentId}>
                    {exp.name} · {exp.cropSeason}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="sqi-treatment-chart">
          {treatmentResults.map((item) => (
            <article className={`sqi-treatment-item treatment-${item.tone}`} key={item.id}>
              <div className="sqi-treatment-top">
                <div>
                  <strong>{item.name}</strong>
                  <span>{item.subtitle} · {item.plots} {item.plots === 1 ? "plot" : "plots"}</span>
                </div>
                <b>{item.score ?? "—"}<small>/100</small></b>
              </div>
              <div className="sqi-treatment-track">
                <i style={{ width: `${item.score ?? 0}%` }} />
              </div>
              <div className="sqi-treatment-foot">
                <span>
                  {item.score != null
                    ? `${item.activePlots} active · ${item.score >= 85 ? "Excellent" : item.score >= 70 ? "Good" : item.score >= 50 ? "Fair" : "Needs attention"}`
                    : "No active plots"}
                </span>
                <strong>{item.delta}</strong>
              </div>
            </article>
          ))}
        </div>

        <div className="sqi-treatment-insight">
          <span><Icon name="sprout" size={17} /></span>
          <p>
            {bestTreatment ? (
              <>
                <strong>{bestTreatment.name} has the highest average SQI ({bestTreatment.score}/100).</strong>{" "}
                {bestTreatment.isControl
                  ? "Assign plots to Compost or Biochar treatments in Experiments to compare improvement against Control."
                  : `Currently ${bestTreatment.delta === "—" ? "leading" : `${bestTreatment.delta} points vs Control`}${selectedExperiment ? ` in ${selectedExperiment.cropSeason}` : ""}.`}
              </>
            ) : (
              <>Create an experiment, add treatments and assign plots with active sensors to compare soil health outcomes.</>
            )}
          </p>
          <small>{hasLiveExperimentTreatments ? "Live comparison" : "Illustrative comparison"}</small>
        </div>
      </section>

      {!isLiveView && (
        <div className="sqi-demo-notice">
          <Icon name="info" size={15} />
          <span>
            <strong>Preview mode:</strong> no active IoT sensor readings were found for this garden yet. Activate a device in Sensor Monitoring and assign it to a plot in Garden Map to switch to live SQI.
          </span>
        </div>
      )}
      <PageFooter />
    </div>
  );
}
