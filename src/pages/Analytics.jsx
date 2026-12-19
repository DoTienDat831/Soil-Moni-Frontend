import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router";
import Icon from "../components/Icon";
import SoilChart from "../components/SoilChart";
import { FilterChip } from "../components/Shared";
import { analyticsCharts, analyticsSummaries } from "../data/analytics";
import useAnalytics from "../hooks/useAnalytics";
import { getPlotReadingHistory, getSiteLatestReadings } from "../services/readings";
import { useLanguage } from "../i18n/LanguageContext";

const UUID_PATTERN = /^[\da-f-]{36}$/i;
const PERIOD_TO_HOURS = { "24 Hours": 24, "7 Days": 168, "30 Days": 720 };
const CHART_DOMAINS = { ph: [5.5, 7.5], moisture: [20, 85], temp: [12, 36], npk: [0, 240] };

function buildAxisLabels(domain, decimals) {
  const [min, max] = domain;
  return [0, 1, 2, 3, 4].map((step) => (max - ((max - min) * step) / 4).toFixed(decimals));
}

function summarizeSeries(points, decimals) {
  if (!points?.length) return null;
  const values = points.map((p) => Number(p.value)).filter((n) => !Number.isNaN(n));
  if (!values.length) return null;
  return {
    current: values[values.length - 1].toFixed(decimals),
    avg: (values.reduce((a, b) => a + b, 0) / values.length).toFixed(decimals),
    min: Math.min(...values).toFixed(decimals),
    max: Math.max(...values).toFixed(decimals),
  };
}

function AnalyticsChart({ title, value, unit, variant, points, secondaryPoints, tertiaryPoints }) {
  const domain = CHART_DOMAINS[variant] || [0, 100];
  const axis = variant === "ph" ? buildAxisLabels(domain, 2) : buildAxisLabels(domain, 0);
  return (
    <section className="panel analytics-chart-card">
      <div className="analytics-card-head">
        <div>
          <Icon name={variant === "ph" ? "flask" : variant === "moisture" ? "droplet" : variant === "temp" ? "thermometer" : "sprout"} size={18} />
          <strong>{title}</strong>
        </div>
        <b>{value}{unit}</b>
      </div>
      <div className="analytics-plot">
        <div className="axis-labels">{axis.map((a) => <span key={a}>{a}</span>)}</div>
        <SoilChart variant={variant} points={points} secondaryPoints={secondaryPoints} tertiaryPoints={tertiaryPoints} domain={domain} />
      </div>
    </section>
  );
}

function SummaryCard({ title, values }) {
  return (
    <section className="panel summary-card">
      <h4>{title}</h4>
      <div className="summary-values">
        {values.slice(0, 3).map((v) => <div key={v[0]}><small>{v[0]}</small><strong>{v[1]}</strong></div>)}
      </div>
      <div className="summary-bottom"><span>N / P / K</span><strong>{values[3]?.[1] || "—"}</strong></div>
    </section>
  );
}

export default function Analytics() {
  const { gardenId } = useParams();
  const { tx } = useLanguage();
  const { period, setPeriod, visible, toggleParameter } = useAnalytics();

  const activeGarden = useMemo(() => {
    try { return JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null"); } catch { return null; }
  }, []);

  const siteId = (gardenId && UUID_PATTERN.test(gardenId))
    ? gardenId
    : (activeGarden?.id && UUID_PATTERN.test(activeGarden.id) ? activeGarden.id : null);

  const [sitePlots, setSitePlots] = useState([]);
  const [selectedPlotId, setSelectedPlotId] = useState("");
  const [historyByType, setHistoryByType] = useState(null);

  useEffect(() => {
    if (!siteId) { setSitePlots([]); setSelectedPlotId(""); return undefined; }
    let active = true;
    getSiteLatestReadings(siteId)
      .then((list) => {
        if (!active) return;
        const rows = Array.isArray(list) ? list : [];
        setSitePlots(rows);
        setSelectedPlotId((prev) => {
          if (prev && rows.some((p) => p.plotId === prev)) return prev;
          const activePlot = rows.find((p) => p.deviceStatus === "ACTIVE" || Object.keys(p.readings || {}).length > 0);
          return activePlot?.plotId || rows[0]?.plotId || "";
        });
      })
      .catch(() => { if (active) setSitePlots([]); });
    return () => { active = false; };
  }, [siteId]);

  useEffect(() => {
    if (!selectedPlotId || !UUID_PATTERN.test(selectedPlotId)) { setHistoryByType(null); return undefined; }
    let active = true;
    const hours = PERIOD_TO_HOURS[period] || 24;
    const types = ["SOIL_PH", "SOIL_MOISTURE", "SOIL_TEMPERATURE", "SOIL_N", "SOIL_P", "SOIL_K"];
    const loadHistory = async () => {
      try {
        const responses = await Promise.all(types.map((type) => getPlotReadingHistory(selectedPlotId, type, hours, 200)));
        if (!active) return;
        const next = {};
        for (const res of responses) next[res.sensorType] = res.points || [];
        setHistoryByType(next);
      } catch { if (active) setHistoryByType(null); }
    };
    void loadHistory();
    const timer = setInterval(() => { void loadHistory(); }, 12000);
    return () => { active = false; clearInterval(timer); };
  }, [selectedPlotId, period]);

  const phStats = summarizeSeries(historyByType?.SOIL_PH, 2);
  const moistureStats = summarizeSeries(historyByType?.SOIL_MOISTURE, 1);
  const tempStats = summarizeSeries(historyByType?.SOIL_TEMPERATURE, 1);
  const nStats = summarizeSeries(historyByType?.SOIL_N, 0);
  const pStats = summarizeSeries(historyByType?.SOIL_P, 0);
  const kStats = summarizeSeries(historyByType?.SOIL_K, 0);
  const hasLiveHistory = Boolean(phStats || moistureStats || tempStats || nStats);

  const periodLabels = {
    "24 Hours": tx("24 giờ", "24 Hours"),
    "7 Days": tx("7 ngày", "7 Days"),
    "30 Days": tx("30 ngày", "30 Days"),
  };

  const charts = hasLiveHistory
    ? [
        { key: "pH", title: "pH", value: phStats?.current ?? "—", unit: "", variant: "ph", points: historyByType?.SOIL_PH },
        { key: "Moisture", title: tx("Độ ẩm", "Moisture"), value: moistureStats?.current ?? "—", unit: "%", variant: "moisture", points: historyByType?.SOIL_MOISTURE },
        { key: "Temp", title: tx("Nhiệt độ", "Temp"), value: tempStats?.current ?? "—", unit: "°C", variant: "temp", points: historyByType?.SOIL_TEMPERATURE },
        {
          key: "NPK",
          title: "NPK",
          value: nStats ? `${nStats.current}/${pStats?.current ?? "—"}/${kStats?.current ?? "—"}` : "—",
          unit: " mg/kg",
          variant: "npk",
          points: historyByType?.SOIL_K,
          secondaryPoints: historyByType?.SOIL_N,
          tertiaryPoints: historyByType?.SOIL_P,
        },
      ]
    : analyticsCharts.map((c) => ({ ...c, key: c.title }));

  const summaries = hasLiveHistory
    ? [
        { title: tx("Hiện tại", "Current"), values: [["pH", phStats ? phStats.current : "—"], [tx("Độ ẩm", "Moisture"), moistureStats ? `${moistureStats.current}%` : "—"], [tx("Nhiệt độ", "Temp"), tempStats ? `${tempStats.current}°C` : "—"], ["NPK", nStats ? `${nStats.current}/${pStats?.current ?? "—"}/${kStats?.current ?? "—"}` : "—"]] },
        { title: tx("Trung bình", "Average"), values: [["pH", phStats ? phStats.avg : "—"], [tx("Độ ẩm", "Moisture"), moistureStats ? `${moistureStats.avg}%` : "—"], [tx("Nhiệt độ", "Temp"), tempStats ? `${tempStats.avg}°C` : "—"], ["NPK", nStats ? `${nStats.avg}/${pStats?.avg ?? "—"}/${kStats?.avg ?? "—"}` : "—"]] },
        { title: tx("Thấp nhất", "Min"), values: [["pH", phStats ? phStats.min : "—"], [tx("Độ ẩm", "Moisture"), moistureStats ? `${moistureStats.min}%` : "—"], [tx("Nhiệt độ", "Temp"), tempStats ? `${tempStats.min}°C` : "—"], ["NPK", nStats ? `${nStats.min}/${pStats?.min ?? "—"}/${kStats?.min ?? "—"}` : "—"]] },
        { title: tx("Cao nhất", "Max"), values: [["pH", phStats ? phStats.max : "—"], [tx("Độ ẩm", "Moisture"), moistureStats ? `${moistureStats.max}%` : "—"], [tx("Nhiệt độ", "Temp"), tempStats ? `${tempStats.max}°C` : "—"], ["NPK", nStats ? `${nStats.max}/${pStats?.max ?? "—"}/${kStats?.max ?? "—"}` : "—"]] },
      ]
    : analyticsSummaries;

  return (
    <>
      <div className="analytics-toolbar">
        <div className="period-filters">
          {["24 Hours", "7 Days", "30 Days"].map((p) => (
            <FilterChip key={p} active={period === p} onClick={() => setPeriod(p)}>
              {periodLabels[p]}
            </FilterChip>
          ))}
          {sitePlots.length > 0 && (
            <select
              className="garden-device-select"
              value={selectedPlotId}
              onChange={(event) => setSelectedPlotId(event.target.value)}
            >
              {sitePlots.map((plot) => (
                <option key={plot.plotId} value={plot.plotId}>{plot.plotName}</option>
              ))}
            </select>
          )}
        </div>
        <div className="parameter-filters">
          {analyticsCharts.map((c) => (
            <FilterChip key={c.title} active={visible.includes(c.title)} onClick={() => toggleParameter(c.title)}>
              {c.title}
            </FilterChip>
          ))}
        </div>
      </div>
      <div className="analytics-grid">
        {charts.filter((c) => visible.includes(c.key)).map((c) => <AnalyticsChart key={c.key} {...c} />)}
      </div>
      <div className="summary-heading">
        <h3>{tx("Tổng hợp", "Summary")}</h3>
      </div>
      <div className="summary-grid">
        {summaries.map((summary) => <SummaryCard key={summary.title} {...summary} />)}
      </div>
    </>
  );
}
