import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import Icon from "../components/Icon";
import SoilChart from "../components/SoilChart";
import { Intro, PageFooter } from "../components/Shared";
import { getPlotReadingHistory, getSiteLatestReadings } from "../services/readings";
import {
  advanceSimulation,
  applySimulationAction,
  getSimulationState,
  resetSimulation,
} from "../services/simulation";
import { buildSqiHistoryFromReadings, evaluatePlotSqi } from "../utils/sqi";
import "../styles/experiments.css";
import "../styles/soil-health.css";

const UUID_PATTERN = /^[\da-f-]{36}$/i;

const JUMP_OPTIONS = [
  { label: "+6 hours", hours: 6, stepHours: 1 },
  { label: "+1 day", hours: 24, stepHours: 2 },
  { label: "+3 days", hours: 72, stepHours: 4 },
  { label: "+7 days", hours: 168, stepHours: 6 },
  { label: "+14 days", hours: 336, stepHours: 12 },
];

export default function Simulation() {
  const { gardenId } = useParams();
  const [simState, setSimState] = useState(null);
  const [plotReadings, setPlotReadings] = useState([]);
  const [selectedPlotId, setSelectedPlotId] = useState("");
  const [historyByType, setHistoryByType] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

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

  const loadSnapshot = useCallback(async () => {
    if (!siteId) return;
    setError("");
    try {
      const [state, latest] = await Promise.all([
        getSimulationState(siteId),
        getSiteLatestReadings(siteId),
      ]);
      setSimState(state);
      const list = Array.isArray(latest) ? latest : [];
      setPlotReadings(list);
      setSelectedPlotId((prev) => {
        if (prev && list.some((p) => p.plotId === prev)) return prev;
        const active = list.find((p) => p.deviceStatus === "ACTIVE" || Object.keys(p.readings || {}).length > 0);
        return active?.plotId || list[0]?.plotId || "";
      });
    } catch (err) {
      setError(err.message || "Could not load simulation state.");
    }
  }, [siteId]);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  const loadHistory = useCallback(async (plotId) => {
    if (!plotId || !UUID_PATTERN.test(plotId)) {
      setHistoryByType(null);
      return;
    }
    try {
      const types = ["SOIL_PH", "SOIL_MOISTURE", "SOIL_EC", "SOIL_N", "SOIL_P", "SOIL_K"];
      const responses = await Promise.all(
        types.map((type) => getPlotReadingHistory(plotId, type, 720, 200))
      );
      const map = {};
      for (const res of responses) {
        map[res.sensorType] = res.points || [];
      }
      setHistoryByType(map);
    } catch {
      setHistoryByType(null);
    }
  }, []);

  useEffect(() => {
    void loadHistory(selectedPlotId);
  }, [selectedPlotId, simState?.virtualNow, loadHistory]);

  function flashNotice(message) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 4000);
  }

  async function handleAdvance(hours, stepHours, label) {
    if (!siteId) return;
    setBusy(true);
    setError("");
    try {
      const next = await advanceSimulation(siteId, hours, stepHours);
      setSimState(next);
      await loadSnapshot();
      await loadHistory(selectedPlotId);
      flashNotice(`Fast-forwarded ${label} (${next.generatedSnapshots} simulated snapshots recorded).`);
    } catch (err) {
      setError(err.message || "Could not advance simulation.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAction(action, label) {
    if (!siteId) return;
    setBusy(true);
    setError("");
    try {
      const next = await applySimulationAction(siteId, action);
      setSimState(next);
      await loadSnapshot();
      await loadHistory(selectedPlotId);
      flashNotice(`Applied ${label} at virtual time ${new Date(next.virtualNow).toLocaleString()}.`);
    } catch (err) {
      setError(err.message || "Could not apply action.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReset() {
    if (!siteId) return;
    setBusy(true);
    setError("");
    try {
      const next = await resetSimulation(siteId);
      setSimState(next);
      await loadSnapshot();
      await loadHistory(selectedPlotId);
      flashNotice("Simulation clock reset to real time.");
    } catch (err) {
      setError(err.message || "Could not reset simulation.");
    } finally {
      setBusy(false);
    }
  }

  const plotCards = useMemo(() => {
    return plotReadings.map((plot) => {
      const evaluation = evaluatePlotSqi(plot.readings, null);
      const suspectCount = Object.values(plot.readings || {}).filter((r) => r.quality === "SUSPECT").length;
      return { ...plot, evaluation, suspectCount };
    });
  }, [plotReadings]);

  const sqiHistoryPoints = useMemo(() => {
    return buildSqiHistoryFromReadings(historyByType, null).map((pt) => ({
      measuredAt: new Date(pt.timestamp).toISOString(),
      value: pt.score,
    }));
  }, [historyByType]);

  const moisturePoints = historyByType?.SOIL_MOISTURE || [];
  const selectedPlot = plotCards.find((p) => p.plotId === selectedPlotId);

  return (
    <div className="exp-page">
      <Intro
        title="Time-Travel Simulation"
        subtitle={`Fast-forward simulated sensor data to inspect how soil quality degrades without intervention${garden?.name ? ` · ${garden.name}` : ""}.`}
        right={simState ? `+${simState.offsetHours}h simulated` : "Real time"}
      />

      <div className="exp-heading">
        <div>
          <span className="exp-eyebrow">SIMULATION ENGINE</span>
          <h2>Test soil degradation &amp; recovery over time.</h2>
          <p>Advance the virtual clock to generate real simulated readings across all active IoT nodes in this garden.</p>
        </div>
        <div className="exp-row">
          {siteId && (
            <>
              <Link className="exp-btn" to={`/garden/${siteId}/health`}>View Soil Health · SQI</Link>
              <Link className="exp-btn" to={`/garden/${siteId}/quality`}>View Data Quality</Link>
            </>
          )}
        </div>
      </div>

      {notice && <div className="exp-notice" role="status"><Icon name="checkCircle" size={16} />{notice}</div>}
      {error && <div className="garden-api-error" role="alert">{error}</div>}

      <section className="panel exp-section">
        <div className="exp-section-head">
          <div>
            <span className="exp-eyebrow">VIRTUAL CLOCK &amp; CONTROLS</span>
            <h3>{simState?.virtualNow ? new Date(simState.virtualNow).toLocaleString() : "Loading clock…"}</h3>
          </div>
          <div className="exp-row">
            <span className="exp-pill">{simState?.activeNodeCount ?? 0} active IoT nodes</span>
            <button type="button" className="exp-btn exp-btn-danger" onClick={handleReset} disabled={busy || !siteId}>
              Reset to Now
            </button>
          </div>
        </div>

        <div className="sqi-plot-strip" style={{ marginBottom: 0 }}>
          <div className="panel sqi-plot-card">
            <div className="sqi-plot-card-top"><strong>Simulated offset</strong><span className="sqi-plot-pill">Clock</span></div>
            <div className="sqi-plot-card-score"><b>+{simState?.offsetHours ?? 0}h</b><small>({((simState?.offsetHours ?? 0) / 24).toFixed(1)} days)</small></div>
          </div>
          <div className="panel sqi-plot-card">
            <div className="sqi-plot-card-top"><strong>No irrigation</strong><span className="sqi-plot-pill">Moisture −3.2%/day</span></div>
            <div className="sqi-plot-card-score"><b>{simState?.daysSinceWater ?? 0}</b><small>days</small></div>
          </div>
          <div className="panel sqi-plot-card">
            <div className="sqi-plot-card-top"><strong>No fertilization</strong><span className="sqi-plot-pill">NPK depletion</span></div>
            <div className="sqi-plot-card-score"><b>{simState?.daysSinceFertilizer ?? 0}</b><small>days</small></div>
          </div>
          <div className="panel sqi-plot-card">
            <div className="sqi-plot-card-top"><strong>No pH amendment</strong><span className="sqi-plot-pill">pH −0.04/day</span></div>
            <div className="sqi-plot-card-score"><b>{simState?.daysSinceAmendment ?? 0}</b><small>days</small></div>
          </div>
        </div>

        <div>
          <strong style={{ display: "block", marginBottom: "8px", color: "#3b5746" }}>Fast-forward time (No action taken):</strong>
          <div className="exp-row">
            {JUMP_OPTIONS.map((opt) => (
              <button
                key={opt.label}
                type="button"
                className="exp-btn exp-btn-primary"
                disabled={busy || !siteId}
                onClick={() => handleAdvance(opt.hours, opt.stepHours, opt.label)}
              >
                <Icon name="fastForward" size={14} /> {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <strong style={{ display: "block", marginBottom: "8px", color: "#3b5746" }}>Simulate field intervention (Compare recovery):</strong>
          <div className="exp-row">
            <button type="button" className="exp-btn" disabled={busy || !siteId} onClick={() => handleAction("IRRIGATE", "Irrigation")}>
              <Icon name="droplet" size={14} /> Irrigate plots
            </button>
            <button type="button" className="exp-btn" disabled={busy || !siteId} onClick={() => handleAction("FERTILIZE", "NPK Fertilization")}>
              <Icon name="sprout" size={14} /> Apply NPK fertilizer
            </button>
            <button type="button" className="exp-btn" disabled={busy || !siteId} onClick={() => handleAction("LIME_BIOCHAR", "Biochar / Lime Amendment")}>
              <Icon name="layers" size={14} /> Apply Biochar / Lime
            </button>
          </div>
        </div>
      </section>

      <section className="panel exp-section">
        <div className="exp-section-head">
          <div>
            <span className="exp-eyebrow">PER-PLOT IMPACT</span>
            <h3>Live soil state across plots</h3>
          </div>
        </div>

        {plotCards.length === 0 ? (
          <div className="exp-empty">No plots found. Connect and activate an IoT device on a plot to run time-travel simulation.</div>
        ) : (
          <div className="sqi-plot-strip" style={{ marginBottom: 0 }}>
            {plotCards.map((plot) => {
              const r = plot.readings || {};
              return (
                <button
                  type="button"
                  key={plot.plotId}
                  className={`panel sqi-plot-card tone-${plot.evaluation.classification.tone}`}
                  style={selectedPlotId === plot.plotId ? { borderColor: "#3f8358", background: "#f4faf5" } : undefined}
                  onClick={() => setSelectedPlotId(plot.plotId)}
                >
                  <div className="sqi-plot-card-top">
                    <strong>{plot.plotName}</strong>
                    <span className="sqi-plot-pill">{plot.evaluation.classification.label}</span>
                  </div>
                  <div className="sqi-plot-card-score">
                    <b>{plot.evaluation.score ?? "—"}</b>
                    <small>/ 100 SQI {plot.suspectCount > 0 ? `· ${plot.suspectCount} suspect` : ""}</small>
                  </div>
                  <div style={{ fontSize: "10px", color: "#4e6758", lineHeight: 1.5 }}>
                    pH: <strong>{r.SOIL_PH?.value ?? "—"}</strong> · Moisture: <strong>{r.SOIL_MOISTURE?.value != null ? `${r.SOIL_MOISTURE.value}%` : "—"}</strong> · EC: <strong>{r.SOIL_EC?.value ?? "—"}</strong><br />
                    N/P/K: <strong>{r.SOIL_N?.value ?? "—"} / {r.SOIL_P?.value ?? "—"} / {r.SOIL_K?.value ?? "—"}</strong>
                  </div>
                  <div className="sqi-plot-card-meta">
                    <span>{plot.deviceCode ? `${plot.deviceCode} · ${plot.deviceStatus}` : "No active device"}</span>
                    <em>Plot chart →</em>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {selectedPlot && (
        <section className="panel exp-section">
          <div className="exp-section-head">
            <div>
              <span className="exp-eyebrow">DEGRADATION CURVE</span>
              <h3>Simulated trend · {selectedPlot.plotName}</h3>
            </div>
            <span className="exp-pill">{sqiHistoryPoints.length} SQI points · {moisturePoints.length} moisture points</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div>
              <strong style={{ display: "block", marginBottom: "6px", color: "#29473a" }}>SQI Score Trajectory (0 – 100)</strong>
              <SoilChart variant="overview" points={sqiHistoryPoints} domain={[0, 100]} />
            </div>
            <div>
              <strong style={{ display: "block", marginBottom: "6px", color: "#29473a" }}>Soil Moisture Trajectory (10% – 85%)</strong>
              <SoilChart variant="moisture" points={moisturePoints} domain={[10, 85]} />
            </div>
          </div>
        </section>
      )}

      <PageFooter />
    </div>
  );
}
