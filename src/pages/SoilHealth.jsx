import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import Icon from "../components/Icon";
import { Intro } from "../components/Shared";
import { useLanguage } from "../i18n/LanguageContext";
import { getExperiments } from "../services/experiments";
import { getPlotReadingHistory, getSiteLatestReadings } from "../services/readings";
import { evaluateAndSaveSqi, getSqiOverview, updateSqiWeights } from "../services/sqi";
import {
  SQI_SCALES,
  aggregateGardenSqi,
  buildSqiHistoryFromReadings,
  computeExperimentTreatmentComparison,
  evaluatePlotSqi,
} from "../utils/sqi";
import "../styles/collab.css";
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

function ScoreHistory({ period, onPeriodChange, liveSeries, tx }) {
  const liveSvg = buildSvgHistory(liveSeries, period);
  const data = liveSvg || DEMO_HISTORY[period];
  const isLive = Boolean(liveSvg);

  return (
    <section className="panel sqi-history-panel">
      <div className="sqi-panel-heading">
        <h3>{tx("Lịch sử điểm SQI", "Score history")}</h3>
        <div className="sqi-period-filters">
          {PERIOD_OPTIONS.map((item) => (
            <button
              type="button"
              key={item.key}
              className={period === item.key ? "active" : ""}
              onClick={() => onPeriodChange(item.key)}
            >
              {item.key === "24 hours" ? tx("24 giờ", "24h") : item.key === "7 days" ? tx("7 ngày", "7d") : tx("30 ngày", "30d")}
            </button>
          ))}
        </div>
      </div>
      <div className="sqi-history-summary">
        <strong>{data.score}</strong>
        <span>{isLive ? tx("Trực tiếp", "Live") : tx("Mẫu", "Sample")}</span>
        <b>
          <Icon name="chart" size={14} />
          {data.change}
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
        <span><i />{tx("Điểm SQI", "SQI score")}</span>
        <span><i />{tx("Mục tiêu ≥ 70", "Target score ≥ 70")}</span>
      </div>
    </section>
  );
}

export default function SoilHealth() {
  const { gardenId } = useParams();
  const { t, tx } = useLanguage();
  const [period, setPeriod] = useState("24 hours");
  const [selectedPlotId, setSelectedPlotId] = useState("ALL");
  const [siteReadings, setSiteReadings] = useState([]);
  const [historySeries, setHistorySeries] = useState([]);
  const [sqiOverview, setSqiOverview] = useState(null);
  const [weightsDraft, setWeightsDraft] = useState(null);
  const [editingWeights, setEditingWeights] = useState(false);
  const [savingSqi, setSavingSqi] = useState(false);
  const [sqiNotice, setSqiNotice] = useState("");
  const [sqiError, setSqiError] = useState("");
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

  const loadSqiBackend = useCallback(async () => {
    if (!siteId) return;
    const hours = PERIOD_OPTIONS.find((p) => p.key === period)?.hours || 24;
    try {
      const ov = await getSqiOverview(siteId, { plotId: selectedPlotId, hours });
      setSqiOverview(ov);
      if (ov?.indicators?.length) {
        const w = {};
        for (const ind of ov.indicators) w[ind.code] = ind.weightPct;
        setWeightsDraft((prev) => (editingWeights ? prev : w));
      }
    } catch {
      /* fallback to live readings if sqi endpoint unavailable */
    }
  }, [siteId, selectedPlotId, period, editingWeights]);

  useEffect(() => {
    void loadSqiBackend();
  }, [loadSqiBackend]);

  const weightsMap = useMemo(() => {
    if (!sqiOverview?.indicators?.length) return null;
    const map = {};
    for (const ind of sqiOverview.indicators) map[ind.code] = ind.weightPct;
    return map;
  }, [sqiOverview]);

  const mergedLabCarbonByPlot = useMemo(() => {
    return { ...(sqiOverview?.labOrganicCarbonByPlot || {}), ...labCarbonByPlot };
  }, [sqiOverview, labCarbonByPlot]);

  const plotEvaluations = useMemo(() => {
    return siteReadings.map((plot) => ({
      ...plot,
      evaluation: evaluatePlotSqi(plot.readings, mergedLabCarbonByPlot[plot.plotId], weightsMap),
    }));
  }, [siteReadings, mergedLabCarbonByPlot, weightsMap]);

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
        setHistorySeries(buildSqiHistoryFromReadings(map, mergedLabCarbonByPlot[historyTargetPlotId], weightsMap));
      })
      .catch(() => {
        if (active) setHistorySeries([]);
      });

    return () => { active = false; };
  }, [historyTargetPlotId, period, mergedLabCarbonByPlot, weightsMap]);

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

  async function handleSaveSqiSnapshot() {
    if (!siteId) return;
    setSavingSqi(true);
    setSqiNotice("");
    setSqiError("");
    try {
      const saved = await evaluateAndSaveSqi(siteId);
      setSqiNotice(
        tx(
          `Đã tính và lưu điểm SQI cho ${saved.length} ô đất vào cơ sở dữ liệu.`,
          `Computed and saved SQI snapshots for ${saved.length} plots.`
        )
      );
      await loadSqiBackend();
    } catch (err) {
      setSqiError(err.message || tx("Không thể lưu điểm SQI.", "Could not save SQI snapshot."));
    } finally {
      setSavingSqi(false);
    }
  }

  async function handleSaveWeights() {
    if (!siteId || !weightsDraft) return;
    setSavingSqi(true);
    setSqiNotice("");
    setSqiError("");
    try {
      await updateSqiWeights(siteId, weightsDraft);
      setEditingWeights(false);
      setSqiNotice(tx("Đã lưu cấu hình trọng số SQI.", "SQI weights saved."));
      await loadSqiBackend();
    } catch (err) {
      setSqiError(err.message || tx("Tổng trọng số phải bằng 100%.", "Total weights must equal 100%."));
    } finally {
      setSavingSqi(false);
    }
  }

  const persistedHistorySeries = useMemo(() => {
    const rows = sqiOverview?.scoreHistory || [];
    if (rows.length < 2) return null;
    return rows.map((r) => ({ timestamp: r.timestamp, score: Number(r.sqiValue) }));
  }, [sqiOverview]);

  const effectiveHistorySeries = persistedHistorySeries || historySeries;
  const liveSvgHistory = buildSvgHistory(effectiveHistorySeries, period);
  const scoreDelta = liveSvgHistory ? liveSvgHistory.change : "+6";

  const scaleLabel = (key, fallback) => ({
    NEEDS_ATTENTION: tx("Cần chú ý", "Needs attention"),
    FAIR: tx("Trung bình", "Fair"),
    GOOD: tx("Tốt", "Good"),
    EXCELLENT: tx("Rất tốt", "Excellent"),
    NONE: tx("Chưa có dữ liệu", "Awaiting data"),
  }[key] || fallback);

  const indicatorLabel = (code, fallback) => ({
    PH: tx("Độ pH đất", "Soil pH"),
    MOISTURE: tx("Độ ẩm đất", "Soil moisture"),
    ORGANIC_CARBON: tx("Carbon hữu cơ", "Organic carbon"),
    NPK: tx("N · P · K dễ tiêu", "Available N · P · K"),
    EC: tx("Độ dẫn điện (EC)", "Electrical conductivity"),
  }[code] || fallback);

  return (
    <div className="soil-health-page">
      <Intro right={isLiveView ? `${activeEvaluation.availableCount}/${activeEvaluation.totalCount}` : null} />

      <div className="sqi-page-heading">
        <h2>{selectedPlotEntry ? selectedPlotEntry.plotName : gardenName}</h2>
        <div className="sqi-heading-controls">
          {plotEvaluations.length > 0 && (
            <select
              className="sqi-plot-select"
              value={selectedPlotId}
              onChange={(event) => setSelectedPlotId(event.target.value)}
            >
              <option value="ALL">{tx("Tất cả ô đất", "All plots")}</option>
              {plotEvaluations.map((plot) => (
                <option key={plot.plotId} value={plot.plotId}>
                  {plot.plotName} {plot.evaluation.score != null ? `· ${plot.evaluation.score}` : ""}
                </option>
              ))}
            </select>
          )}
          {siteId && (
            <button
              type="button"
              className="collab-btn collab-btn-primary"
              disabled={savingSqi}
              onClick={handleSaveSqiSnapshot}
            >
              {savingSqi ? tx("Đang lưu...", "Saving...") : tx("Tính & Lưu SQI", "Compute & Save SQI")}
            </button>
          )}
          <Link className="sqi-back-link" to={siteId ? `/garden/${siteId}/dashboard` : "/overview"}>
            <Icon name="grid" size={15} /> {t("nav.dashboard")}
          </Link>
        </div>
      </div>

      {sqiNotice && <div className="collab-notice">{sqiNotice}</div>}
      {sqiError && <div className="collab-notice collab-notice-error">{sqiError}</div>}

      {selectedPlotId === "ALL" && plotEvaluations.length > 0 && (
        <section className="sqi-plot-strip">
          {plotEvaluations.map((plot) => {
            const app = (selectedExperiment?.applications || []).find((a) => a.plotId === plot.plotId);
            return (
              <button
                type="button"
                key={plot.plotId}
                className={`panel sqi-plot-card tone-${plot.evaluation.classification.tone}`}
                onClick={() => setSelectedPlotId(plot.plotId)}
              >
                <div className="sqi-plot-card-top">
                  <strong>{plot.plotName}</strong>
                  {app && <span className="sqi-plot-pill">{app.treatmentCode}</span>}
                </div>
                <div className="sqi-plot-card-score">
                  <b>{plot.evaluation.score ?? "—"}</b>
                  <small>/ 100</small>
                </div>
              </button>
            );
          })}
        </section>
      )}

      <div className="sqi-overview-grid">
        <section className="panel sqi-score-panel">
          <div className="sqi-panel-heading">
            <h3>{tx("Điểm SQI tổng thể", "Overall SQI")}</h3>
          </div>
          <div className="sqi-score-content">
            <ScoreRing score={activeEvaluation.score} tone={activeEvaluation.classification.tone} />
            <div className="sqi-score-description">
              <span className={`sqi-classification tone-${activeEvaluation.classification.tone}`}>
                <i />{scaleLabel(activeEvaluation.classification.key, activeEvaluation.classification.label)}
              </span>
              {activeEvaluation.score != null && (
                <div className="sqi-score-delta">
                  <span><Icon name="chart" size={15} /> {scoreDelta}</span>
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
                  {scaleLabel(scale.key, scale.label)} <b>{scale.range}</b>
                </span>
              );
            })}
          </div>
        </section>

        <section className="panel sqi-method-panel">
          <div className="sqi-panel-heading">
            <h3>{tx("Trọng số chỉ tiêu", "Indicator weights")}</h3>
            {siteId && weightsDraft && (
              <button
                type="button"
                className="collab-btn"
                onClick={() => setEditingWeights((v) => !v)}
              >
                {editingWeights ? tx("Hủy", "Cancel") : tx("Chỉnh trọng số", "Edit weights")}
              </button>
            )}
          </div>
          {editingWeights && weightsDraft ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
              {activeEvaluation.indicators.map((item) => (
                <div className="sqi-contribution-row" key={item.code} style={{ alignItems: "center" }}>
                  <span>{indicatorLabel(item.code, item.label)}</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={weightsDraft[item.code] ?? item.weight}
                    onChange={(e) =>
                      setWeightsDraft((prev) => ({ ...prev, [item.code]: Number(e.target.value) || 0 }))
                    }
                    style={{ width: 68, height: 30, padding: "0 8px", border: "1px solid #d7e4da", borderRadius: 6 }}
                  />
                  <span>%</span>
                  <strong />
                </div>
              ))}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 6 }}>
                <strong style={{ fontSize: 13, color: Object.values(weightsDraft).reduce((a, b) => a + b, 0) === 100 ? "#2f6c49" : "#b5322b" }}>
                  {tx("Tổng:", "Total:")} {Object.values(weightsDraft).reduce((a, b) => a + b, 0)}%
                </strong>
                <button
                  type="button"
                  className="collab-btn collab-btn-primary"
                  disabled={savingSqi || Object.values(weightsDraft).reduce((a, b) => a + b, 0) !== 100}
                  onClick={handleSaveWeights}
                >
                  {tx("Lưu trọng số", "Save weights")}
                </button>
              </div>
            </div>
          ) : (
            <>
              {activeEvaluation.indicators.map((item) => (
                <div className="sqi-contribution-row" key={item.code}>
                  <span>{indicatorLabel(item.code, item.label)}</span>
                  <b>{item.score ?? "—"}</b>
                  <span>× {item.score != null ? `${item.effectiveWeight}%` : `${item.weight}%`}</span>
                  <strong>{item.score != null ? item.contribution.toFixed(1) : "—"}</strong>
                </div>
              ))}
              <div className="sqi-contribution-total">
                <span>SQI</span>
                <strong>{activeEvaluation.score ?? "—"}</strong>
              </div>
            </>
          )}
        </section>
      </div>

      <div className="sqi-content-grid">
        <section className="panel sqi-indicators-panel">
          <div className="sqi-panel-heading">
            <h3>{tx("Chi tiết chỉ tiêu", "Indicators")}</h3>
            <span className="sqi-indicator-count">{activeEvaluation.availableCount}/{activeEvaluation.totalCount}</span>
          </div>
          <div className="sqi-indicator-list">
            {activeEvaluation.indicators.map((item) => (
              <article className="sqi-indicator-row" key={item.code}>
                <span className={`sqi-indicator-icon tone-${item.tone}`}>
                  <Icon name={item.icon} size={17} />
                </span>
                <div className="sqi-indicator-main">
                  <div className="sqi-indicator-title">
                    <strong>{indicatorLabel(item.code, item.label)}</strong>
                    <span>{item.score != null ? `${item.effectiveWeight}%` : `${item.weight}%`}</span>
                  </div>
                  <div className="sqi-indicator-track">
                    <i className={`tone-${item.tone}`} style={{ width: `${item.score ?? 0}%` }} />
                  </div>
                </div>
                <div className="sqi-indicator-value">
                  <strong>{item.value}</strong>
                  <small>{item.unit}</small>
                </div>
              </article>
            ))}
          </div>

          {selectedPlotEntry && (
            <div className="sqi-lab-inline">
              <label htmlFor="sqi-lab-carbon">
                <strong>{tx("Carbon hữu cơ Lab (%)", "Lab Organic Carbon (%)")}</strong>
              </label>
              <input
                id="sqi-lab-carbon"
                type="number"
                step="0.1"
                min="0"
                max="15"
                placeholder="2.4"
                value={labCarbonByPlot[selectedPlotEntry.plotId] ?? ""}
                onChange={(event) => updatePlotLabCarbon(selectedPlotEntry.plotId, event.target.value)}
              />
            </div>
          )}
        </section>

        <ScoreHistory period={period} onPeriodChange={setPeriod} liveSeries={effectiveHistorySeries} tx={tx} />
      </div>

      <section className="panel sqi-treatment-panel">
        <div className="sqi-panel-heading">
          <h3>{tx("SQI theo nghiệm thức", "SQI by treatment")}</h3>
          <div className="sqi-treatment-actions">
            {siteId && (
              <Link className="sqi-assign-toggle" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }} to={`/garden/${siteId}/experiments`}>
                {t("nav.experiments")} →
              </Link>
            )}
            {experiments.length > 0 && (
              <select value={selectedExpId} onChange={(event) => setSelectedExpId(event.target.value)}>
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
                <div><strong>{item.name}</strong></div>
                <b>{item.score ?? "—"}<small>/100</small></b>
              </div>
              <div className="sqi-treatment-track">
                <i style={{ width: `${item.score ?? 0}%` }} />
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
