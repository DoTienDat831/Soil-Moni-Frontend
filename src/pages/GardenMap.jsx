import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import Icon from "../components/Icon";
import { Intro } from "../components/Shared";
import { gardenMetrics } from "../data/gardenMap";
import useGardenMap from "../hooks/useGardenMap";
import { assignDeviceToPlot, getConnectedDevices, unassignDeviceFromPlot } from "../services/devices";
import { getSiteLatestReadings } from "../services/readings";
import { getSqiOverview } from "../services/sqi";
import { evaluatePlotSqi } from "../utils/sqi";
import { useLanguage } from "../i18n/LanguageContext";

const UUID_PATTERN = /^[\da-f-]{36}$/i;

const METRIC_TO_SENSOR_TYPE = {
  ph: "SOIL_PH",
  moisture: "SOIL_MOISTURE",
  ec: "SOIL_EC",
  nitrogen: "SOIL_N",
  phosphorus: "SOIL_P",
  potassium: "SOIL_K",
};

function formatMetricValue(key, value) {
  if (value == null || Number.isNaN(Number(value))) return "—";
  const num = Number(value);
  if (key === "ph" || key === "ec") return num.toFixed(2);
  if (key === "moisture") return num.toFixed(1);
  return String(Math.round(num));
}

function formatUpdatedTime(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export default function GardenMap() {
  const { tx } = useLanguage();
  const { garden, plots, selected, setSelected, updatePlot } = useGardenMap();
  const columns = garden?.columns || Math.max(1, ...plots.map((plot) => (plot.columnIndex ?? 0) + 1));
  const rows = garden?.rows || Math.max(1, ...plots.map((plot) => (plot.rowIndex ?? 0) + 1));
  const [spaceDown, setSpaceDown] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [deviceSaving, setDeviceSaving] = useState(false);
  const [connectedDevices, setConnectedDevices] = useState([]);
  const [devicesLoading, setDevicesLoading] = useState(true);
  const [deviceError, setDeviceError] = useState("");
  const [readingsByPlot, setReadingsByPlot] = useState({});
  const [sqiConfig, setSqiConfig] = useState({ weightsMap: null, labOcByPlot: {} });
  const spaceRef = useRef(false);
  const dragRef = useRef(null);
  const didDragRef = useRef(false);

  const loadSiteReadings = useCallback(async () => {
    if (!garden?.id || !UUID_PATTERN.test(garden.id)) return;
    try {
      const [list, sqiOv] = await Promise.all([
        getSiteLatestReadings(garden.id),
        getSqiOverview(garden.id, { hours: 24 }).catch(() => null),
      ]);
      const next = {};
      for (const item of list || []) next[item.plotId] = item;
      setReadingsByPlot(next);
      if (sqiOv) {
        const wMap = {};
        for (const ind of sqiOv.indicators || []) wMap[ind.code] = ind.weightPct;
        setSqiConfig({
          weightsMap: Object.keys(wMap).length ? wMap : null,
          labOcByPlot: sqiOv.labOrganicCarbonByPlot || {},
        });
      }
    } catch { /* ignore */ }
  }, [garden?.id]);

  useEffect(() => {
    void loadSiteReadings();
    if (!garden?.id || !UUID_PATTERN.test(garden.id)) return undefined;
    const timer = setInterval(() => { void loadSiteReadings(); }, 120000);
    return () => clearInterval(timer);
  }, [garden?.id, loadSiteReadings]);

  useEffect(() => {
    let active = true;
    getConnectedDevices()
      .then((devices) => { if (active) setConnectedDevices(devices); })
      .catch((error) => { if (active) setDeviceError(error.message || tx("Không thể tải thiết bị.", "Could not load devices.")); })
      .finally(() => { if (active) setDevicesLoading(false); });
    return () => { active = false; };
  }, [tx]);

  useEffect(() => {
    const keyDown = (event) => {
      if (event.code === "Space" && !["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName)) {
        event.preventDefault();
        spaceRef.current = true;
        setSpaceDown(true);
      }
    };
    const keyUp = (event) => { if (event.code === "Space") { spaceRef.current = false; setSpaceDown(false); } };
    const blur = () => { spaceRef.current = false; setSpaceDown(false); setDragging(false); dragRef.current = null; };
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", blur);
    return () => { window.removeEventListener("keydown", keyDown); window.removeEventListener("keyup", keyUp); window.removeEventListener("blur", blur); };
  }, []);

  function startPan(event) {
    if (!spaceRef.current || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
    didDragRef.current = false;
    setDragging(true);
  }

  function movePan(event) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) didDragRef.current = true;
    setPan({ x: drag.panX + dx, y: drag.panY + dy });
  }

  function endPan(event) {
    if (!dragRef.current) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    dragRef.current = null;
    setDragging(false);
  }

  async function changeAssignedDevice(event) {
    const deviceId = event.target.value;
    const previousDeviceId = selected.deviceId || selected.device?.deviceId || selected.device?.id;
    setDeviceSaving(true);
    setDeviceError("");
    try {
      if (!deviceId) {
        if (previousDeviceId) await unassignDeviceFromPlot(selected.id, previousDeviceId);
        updatePlot(selected.id, { device: null, deviceId: null, deviceCode: null, deviceName: null, deviceStatus: null });
        setConnectedDevices(await getConnectedDevices());
        await loadSiteReadings();
        return;
      }
      const connectedDevice = connectedDevices.find((item) => String(item.deviceId || item.id) === deviceId);
      const result = await assignDeviceToPlot(selected.id, deviceId);
      const device = result?.device || result || connectedDevice;
      updatePlot(selected.id, {
        device,
        deviceId: device?.deviceId || device?.id || deviceId,
        deviceCode: device?.deviceCode || connectedDevice?.deviceCode || connectedDevice?.code,
        deviceName: device?.name || device?.deviceName || connectedDevice?.name || connectedDevice?.deviceCode || deviceId,
        deviceStatus: device?.status || connectedDevice?.status || null,
      });
      setConnectedDevices(await getConnectedDevices());
      await loadSiteReadings();
    } catch (error) {
      setDeviceError(error.message || tx("Không thể gán thiết bị.", "Could not assign device."));
    } finally {
      setDeviceSaving(false);
    }
  }

  const selectedReading = readingsByPlot[selected.id];
  const selectedDeviceId = selected.deviceId || selected.device?.deviceId || selected.device?.id || "";
  const selectedDeviceCode = selected.deviceCode || selected.device?.deviceCode || selectedReading?.deviceCode || "";
  const selectedDeviceName = selected.deviceName || selected.device?.name || "";
  const formatDeviceLabel = (name, code, fallback = "—") => {
    if (name && code && name !== code) return `${name} (${code})`;
    return code || name || fallback;
  };
  const selectedDeviceDisplay = formatDeviceLabel(selectedDeviceName, selectedDeviceCode, "—");
  const currentDeviceInList = connectedDevices.some((device) => String(device.deviceId || device.id) === String(selectedDeviceId));
  const selectedSensorMap = selectedReading?.readings || {};
  const hasSelectedReadings = Object.keys(selectedSensorMap).length > 0;
  const allPlotReadings = Object.values(readingsByPlot);
  const anyLivePlot = allPlotReadings.some((item) => Object.keys(item.readings || {}).length > 0);
  const latestGardenTimestamp = allPlotReadings.map((item) => item.lastMeasuredAt).filter(Boolean).sort().at(-1);

  return (
    <>
      <Intro
        title={garden?.name || null}
        right={anyLivePlot ? formatUpdatedTime(latestGardenTimestamp) : null}
      />
      <section className="panel garden-panel garden-page-panel" aria-labelledby="garden-map-title">
        <div className="garden-header">
          <h3 id="garden-map-title">{tx("Bản đồ ô đất", "Garden map")} ({plots.length})</h3>
          <span className={`garden-live ${anyLivePlot ? "" : "garden-offline"}`}>
            <i /> {anyLivePlot ? tx("Đang đo", "Live") : tx("Chưa có dữ liệu", "Offline")}
          </span>
        </div>

        <div className="garden-content">
          <div
            className={`garden-scene ${spaceDown ? "pan-ready" : ""} ${dragging ? "is-panning" : ""}`}
            onPointerDown={startPan}
            onPointerMove={movePan}
            onPointerUp={endPan}
            onPointerCancel={endPan}
          >
            <div className="garden-compass"><span>N</span><b>↑</b></div>
            <div className="garden-ground" style={{
              width: `calc(var(--plot-w) * ${columns} + ${11 * (columns - 1)}px)`,
              height: `calc(var(--plot-h) * ${rows} + ${14 * (rows - 1)}px)`,
              "--pan-x": `${pan.x}px`, "--pan-y": `${pan.y}px`,
            }}>
              {plots.map((plot, index) => {
                const plotEval = evaluatePlotSqi(
                  readingsByPlot[plot.id]?.readings,
                  sqiConfig.labOcByPlot[plot.id] ?? null,
                  sqiConfig.weightsMap
                );
                const plotScore = plotEval.score;
                return (
                  <button
                    type="button"
                    key={plot.id}
                    aria-label={plot.name}
                    aria-pressed={selected.id === plot.id}
                    className={`garden-plot tone-healthy ${selected.id === plot.id ? "plot-selected" : ""}`}
                    style={{ left: `calc(var(--plot-w) * ${plot.columnIndex ?? index % columns} + ${11 * (plot.columnIndex ?? index % columns)}px)`, top: `calc(var(--plot-h) * ${plot.rowIndex ?? Math.floor(index / columns)} + ${14 * (plot.rowIndex ?? Math.floor(index / columns))}px)` }}
                    onClick={() => { if (didDragRef.current) { didDragRef.current = false; return; } setSelected(plot); }}
                  >
                    <span className="plot-face plot-face-top">
                      <span className="plot-number">{plot.displayId || plot.id}</span>
                      <span className="plot-sprout"><Icon name="sprout" size={21} /></span>
                      <span className="plot-score">{plotScore ?? "—"}</span>
                    </span>
                    <span className="plot-face plot-face-front" />
                    <span className="plot-face plot-face-side" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="garden-details garden-reading-details">
            <div className="selected-bed-heading">
              <div>
                <h4>{selected.name}</h4>
                <p>{selected.crop} · {selected.soilType || "—"}</p>
              </div>
              <span className="selected-bed-mark"><Icon name="sprout" size={19} /></span>
            </div>
            <div className="soil-metric-grid">
              {gardenMetrics.map((metric) => {
                const sensorType = METRIC_TO_SENSOR_TYPE[metric.key];
                const sensorValue = selectedSensorMap[sensorType];
                const labelMap = {
                  ph: "pH",
                  moisture: tx("Độ ẩm đất", "Soil moisture"),
                  ec: "EC",
                  nitrogen: tx("Đạm (N)", "Nitrogen"),
                  phosphorus: tx("Lân (P)", "Phosphorus"),
                  potassium: tx("Kali (K)", "Potassium (K)"),
                };
                return (
                  <article className="soil-metric-card" key={metric.key}>
                    <div><span className="soil-metric-icon"><Icon name={metric.icon} size={16} /></span><span>{labelMap[metric.key] || metric.label}</span></div>
                    <strong>{formatMetricValue(metric.key, sensorValue?.value)}<small>{sensorValue?.unit || metric.unit}</small></strong>
                  </article>
                );
              })}
            </div>
            {!hasSelectedReadings && (
              <div className="reading-status"><i /> {tx("Chưa có dữ liệu cảm biến", "No sensor readings")}</div>
            )}
          </div>
        </div>

        <section className="garden-plot-info">
          <div className="garden-plot-info-heading">
            <h4>{selected.name}</h4>
            <div className="garden-device-actions">
              <label className="garden-device-select-label" htmlFor="plot-device-select">{tx("Thiết bị", "Device")}</label>
              <select
                id="plot-device-select"
                className="garden-device-select"
                value={selectedDeviceId}
                onChange={changeAssignedDevice}
                disabled={devicesLoading || deviceSaving || !garden?.id || !/^[\da-f-]{36}$/i.test(selected.id)}
              >
                <option value="">{devicesLoading ? tx("Đang tải...", "Loading...") : tx("Chưa gán", "None")}</option>
                {selectedDeviceId && !currentDeviceInList && (
                  <option value={selectedDeviceId}>
                    {formatDeviceLabel(selectedDeviceName, selectedDeviceCode, selectedDeviceId)}
                  </option>
                )}
                {connectedDevices.map((device, index) => {
                  const id = device.deviceId || device.id;
                  if (!id) return null;
                  const assignedPlotId = device.plotId || device.assignedPlotId || device.plot?.plotId;
                  const assignedElsewhere = assignedPlotId && String(assignedPlotId) !== String(selected.id);
                  return (
                    <option value={id} key={id} disabled={Boolean(assignedElsewhere)}>
                      {formatDeviceLabel(device.name, device.deviceCode, `Device ${index + 1}`)}
                    </option>
                  );
                })}
              </select>
              <Link className="garden-device-manage-link" to="/sensors">{tx("Quản lý", "Manage")}</Link>
            </div>
          </div>
          <div className="garden-plot-info-grid">
            <article className="garden-plot-info-item"><span><Icon name="sprout" size={16} />{tx("Cây trồng", "Crop")}</span><strong>{selected.cropName || selected.crop || "—"}</strong></article>
            <article className="garden-plot-info-item"><span><Icon name="radio" size={16} />{tx("Thiết bị", "Device")}</span><strong>{selectedDeviceDisplay}</strong></article>
            <article className="garden-plot-info-item"><span><Icon name="leaf" size={16} />{tx("Loại đất", "Soil")}</span><strong>{selected.soilType || "—"}</strong></article>
          </div>
          {deviceError && <p className="garden-api-error" role="alert">{deviceError}</p>}
        </section>
      </section>
    </>
  );
}
