import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router";
import Icon from "../components/Icon";
import SoilChart from "../components/SoilChart";
import { Intro } from "../components/Shared";
import { useLanguage } from "../i18n/LanguageContext";
import { getPlotReadingHistory, getSiteLatestReadings } from "../services/readings";
import { getSqiOverview } from "../services/sqi";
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
  const { t, tx } = useLanguage();
  const [simState, setSimState] = useState(null);
  const [plotReadings, setPlotReadings] = useState([]);
  const [sqiConfig, setSqiConfig] = useState({ weightsMap: null, labOcByPlot: {} });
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
      const [state, latest, sqiOv] = await Promise.all([
        getSimulationState(siteId),
        getSiteLatestReadings(siteId),
        getSqiOverview(siteId, { hours: 24 }).catch(() => null),
      ]);
      setSimState(state);
      if (sqiOv) {
        const wMap = {};
        for (const ind of sqiOv.indicators || []) wMap[ind.code] = ind.weightPct;
        setSqiConfig({
          weightsMap: Object.keys(wMap).length ? wMap : null,
          labOcByPlot: sqiOv.labOrganicCarbonByPlot || {},
        });
      }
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
      const evaluation = evaluatePlotSqi(
        plot.readings,
        sqiConfig.labOcByPlot[plot.plotId] ?? null,
        sqiConfig.weightsMap
      );
      const suspectCount = Object.values(plot.readings || {}).filter((r) => r.quality === "SUSPECT").length;
      return { ...plot, evaluation, suspectCount };
    });
  }, [plotReadings, sqiConfig]);

  const sqiHistoryPoints = useMemo(() => {
    return buildSqiHistoryFromReadings(
      historyByType,
      sqiConfig.labOcByPlot[selectedPlotId] ?? null,
      sqiConfig.weightsMap
    ).map((pt) => ({
      measuredAt: new Date(pt.timestamp).toISOString(),
      value: pt.score,
    }));
  }, [historyByType, sqiConfig, selectedPlotId]);

  const moisturePoints = historyByType?.SOIL_MOISTURE || [];
  const selectedPlot = plotCards.find((p) => p.plotId === selectedPlotId);

  return (
    <div className="exp-page">
      <Intro right={simState ? `+${simState.offsetHours}h` : null} />

      {notice && <div className="exp-notice" role="status"><Icon name="checkCircle" size={16} />{notice}</div>}
      {error && <div className="garden-api-error" role="alert">{error}</div>}

      <section className="panel exp-section">
        <div className="exp-section-head">
          <h3>{simState?.virtualNow ? new Date(simState.virtualNow).toLocaleString() : t("common.loading")}</h3>
          <div className="exp-row">
            <span className="exp-pill">{simState?.activeNodeCount ?? 0} {tx("thiết bị", "nodes")}</span>
            <button type="button" className="exp-btn exp-btn-danger" onClick={handleReset} disabled={busy || !siteId}>
              {tx("Đặt lại", "Reset")}
            </button>
          </div>
        </div>

        <div className="sqi-plot-strip" style={{ marginBottom: 0 }}>
          <div className="panel sqi-plot-card">
            <div className="sqi-plot-card-top"><strong>{tx("Tua thời gian", "Offset")}</strong></div>
            <div className="sqi-plot-card-score"><b>+{simState?.offsetHours ?? 0}h</b></div>
          </div>
          <div className="panel sqi-plot-card">
            <div className="sqi-plot-card-top"><strong>{tx("Chưa tưới", "No water")}</strong></div>
            <div className="sqi-plot-card-score"><b>{simState?.daysSinceWater ?? 0}</b><small>{tx("ngày", "d")}</small></div>
          </div>
          <div className="panel sqi-plot-card">
            <div className="sqi-plot-card-top"><strong>{tx("Chưa bón phân", "No NPK")}</strong></div>
            <div className="sqi-plot-card-score"><b>{simState?.daysSinceFertilizer ?? 0}</b><small>{tx("ngày", "d")}</small></div>
          </div>
          <div className="panel sqi-plot-card">
            <div className="sqi-plot-card-top"><strong>{tx("Chưa cải tạo pH", "No pH fix")}</strong></div>
            <div className="sqi-plot-card-score"><b>{simState?.daysSinceAmendment ?? 0}</b><small>{tx("ngày", "d")}</small></div>
          </div>
        </div>

        <div>
          <strong style={{ display: "block", marginBottom: "8px", color: "#3b5746" }}>{tx("Tua nhanh thời gian", "Fast-forward")}</strong>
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
          <strong style={{ display: "block", marginBottom: "8px", color: "#3b5746" }}>{tx("Can thiệp", "Interventions")}</strong>
          <div className="exp-row">
            <button type="button" className="exp-btn" disabled={busy || !siteId} onClick={() => handleAction("IRRIGATE", "Irrigation")}>
              <Icon name="droplet" size={14} /> {tx("Tưới nước", "Irrigate")}
            </button>
            <button type="button" className="exp-btn" disabled={busy || !siteId} onClick={() => handleAction("FERTILIZE_N", "Nitrogen (N)")}>
              <Icon name="sprout" size={14} /> {tx("Bón Đạm (N)", "Add N")}
            </button>
            <button type="button" className="exp-btn" disabled={busy || !siteId} onClick={() => handleAction("FERTILIZE_P", "Phosphorus (P)")}>
              <Icon name="sprout" size={14} /> {tx("Bón Lân (P)", "Add P")}
            </button>
            <button type="button" className="exp-btn" disabled={busy || !siteId} onClick={() => handleAction("FERTILIZE_K", "Potassium (K)")}>
              <Icon name="sprout" size={14} /> {tx("Bón Kali (K)", "Add K")}
            </button>
            <button type="button" className="exp-btn" disabled={busy || !siteId} onClick={() => handleAction("LIME_BIOCHAR", "Biochar / Lime Amendment")}>
              <Icon name="layers" size={14} /> {tx("Bón Biochar / Vôi", "Biochar / Lime")}
            </button>
          </div>
        </div>
      </section>

      <section className="panel exp-section">
        <div className="exp-section-head">
          <h3>{tx("Trạng thái theo ô đất", "Plot status")}</h3>
        </div>

        {plotCards.length === 0 ? (
          <div className="exp-empty">{t("common.noData")}</div>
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
                    <small>/ 100</small>
                  </div>
                  <div style={{ fontSize: "12px", color: "#4e6758", lineHeight: 1.5 }}>
                    pH {r.SOIL_PH?.value ?? "—"} · {r.SOIL_MOISTURE?.value != null ? `${r.SOIL_MOISTURE.value}%` : "—"} · EC {r.SOIL_EC?.value ?? "—"}
                  </div>
                  <div style={{ fontSize: "12px", color: "#4e6758", lineHeight: 1.5 }}>
                    N {r.SOIL_N?.value != null ? Math.round(r.SOIL_N.value) : "—"} · P {r.SOIL_P?.value != null ? Math.round(r.SOIL_P.value) : "—"} · K {r.SOIL_K?.value != null ? Math.round(r.SOIL_K.value) : "—"} <small style={{ color: "#768a7d" }}>mg/kg</small>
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
            <h3>{selectedPlot.plotName}</h3>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div>
              <strong style={{ display: "block", marginBottom: "6px", color: "#29473a" }}>SQI (0 – 100)</strong>
              <SoilChart variant="overview" points={sqiHistoryPoints} domain={[0, 100]} />
            </div>
            <div>
              <strong style={{ display: "block", marginBottom: "6px", color: "#29473a" }}>{tx("Độ ẩm (%)", "Moisture (%)")}</strong>
              <SoilChart variant="moisture" points={moisturePoints} domain={[10, 85]} />
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
