import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router";
import Icon from "../components/Icon";
import SoilChart from "../components/SoilChart";
import { FilterChip, Intro, PageFooter } from "../components/Shared";
import { analyticsCharts, analyticsSummaries } from "../data/analytics";
import useAnalytics from "../hooks/useAnalytics";
import { getPlotReadingHistory, getSiteLatestReadings } from "../services/readings";

const UUID_PATTERN = /^[\da-f-]{36}$/i;

const PERIOD_TO_HOURS = {
  "24 Hours": 24,
  "7 Days": 168,
  "30 Days": 720,
};

const CHART_DOMAINS = {
  ph: [5.5, 7.5],
  moisture: [20, 85],
  temp: [12, 36],
  npk: [0, 240],
};

function buildAxisLabels(domain, decimals) {
  const [min, max] = domain;
  return [0, 1, 2, 3, 4].map((step) => (max - ((max - min) * step) / 4).toFixed(decimals));
}

function summarizeSeries(points, decimals) {
  if (!points?.length) return null;
  const values = points.map((p) => Number(p.value)).filter((n) => !Number.isNaN(n));
  if (!values.length) return null;
  const current = values[values.length - 1];
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const hasSuspect = points.some((p) => p.quality === "SUSPECT");
  return {
    current: current.toFixed(decimals),
    avg: avg.toFixed(decimals),
    min: min.toFixed(decimals),
    max: max.toFixed(decimals),
    hasSuspect,
  };
}

function AnalyticsChart({ title, value, unit, variant, selectedPeriod, points, secondaryPoints, tertiaryPoints, statusText }) {
  const domain = CHART_DOMAINS[variant] || [0, 100];
  const axis = variant === "ph"
    ? buildAxisLabels(domain, 2)
    : buildAxisLabels(domain, 0);

  return (
    <section className="panel analytics-chart-card">
      <div className="analytics-card-head">
        <div><Icon name={variant === "ph" ? "flask" : variant === "moisture" ? "droplet" : variant === "temp" ? "thermometer" : "sprout"} size={19} /><strong>{title}</strong></div>
        <b>{value}{unit}</b>
      </div>
      <div className="chart-unit">{variant === "ph" ? "pH" : variant === "moisture" ? "%" : variant === "temp" ? "°C" : "mg/kg"}</div>
      <div className="analytics-plot">
        <div className="axis-labels">{axis.map((a) => <span key={a}>{a}</span>)}</div>
        <SoilChart
          variant={variant}
          points={points}
          secondaryPoints={secondaryPoints}
          tertiaryPoints={tertiaryPoints}
          domain={domain}
        />
      </div>
      <div className="analytics-chart-foot">
        <span>{selectedPeriod}</span>
        <strong>{statusText || "Within ideal range"}</strong>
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
  const { period, setPeriod, visible, toggleParameter } = useAnalytics();

  const activeGarden = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null");
    } catch {
      return null;
    }
  }, []);

  const siteId = (gardenId && UUID_PATTERN.test(gardenId))
    ? gardenId
    : (activeGarden?.id && UUID_PATTERN.test(activeGarden.id) ? activeGarden.id : null);

  const [sitePlots, setSitePlots] = useState([]);
  const [selectedPlotId, setSelectedPlotId] = useState("");
  const [historyByType, setHistoryByType] = useState(null);

  useEffect(() => {
    if (!siteId) {
      setSitePlots([]);
      setSelectedPlotId("");
      return undefined;
    }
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
      .catch(() => {
        if (active) setSitePlots([]);
      });
    return () => { active = false; };
  }, [siteId]);

  useEffect(() => {
    if (!selectedPlotId || !UUID_PATTERN.test(selectedPlotId)) {
      setHistoryByType(null);
      return undefined;
    }
    let active = true;
    const hours = PERIOD_TO_HOURS[period] || 24;
    const types = ["SOIL_PH", "SOIL_MOISTURE", "SOIL_TEMPERATURE", "SOIL_N", "SOIL_P", "SOIL_K"];

    const loadHistory = async () => {
      try {
        const responses = await Promise.all(
          types.map((type) => getPlotReadingHistory(selectedPlotId, type, hours, 200))
        );
        if (!active) return;
        const next = {};
        for (const res of responses) {
          next[res.sensorType] = res.points || [];
        }
        setHistoryByType(next);
      } catch {
        if (active) setHistoryByType(null);
      }
    };

    void loadHistory();
    const timer = setInterval(() => { void loadHistory(); }, 12000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [selectedPlotId, period]);

  const selectedPlot = sitePlots.find((p) => p.plotId === selectedPlotId);
  const phStats = summarizeSeries(historyByType?.SOIL_PH, 2);
  const moistureStats = summarizeSeries(historyByType?.SOIL_MOISTURE, 1);
  const tempStats = summarizeSeries(historyByType?.SOIL_TEMPERATURE, 1);
  const nStats = summarizeSeries(historyByType?.SOIL_N, 0);
  const pStats = summarizeSeries(historyByType?.SOIL_P, 0);
  const kStats = summarizeSeries(historyByType?.SOIL_K, 0);
  const hasLiveHistory = Boolean(phStats || moistureStats || tempStats || nStats);

  const charts = hasLiveHistory
    ? [
        {
          title: "pH",
          value: phStats?.current ?? "—",
          unit: " pH",
          variant: "ph",
          points: historyByType?.SOIL_PH,
          statusText: phStats?.hasSuspect ? "Suspect reading detected" : "Within ideal range",
        },
        {
          title: "Moisture",
          value: moistureStats?.current ?? "—",
          unit: "%",
          variant: "moisture",
          points: historyByType?.SOIL_MOISTURE,
          statusText: moistureStats?.hasSuspect ? "Suspect reading detected" : "Within ideal range",
        },
        {
          title: "Temp",
          value: tempStats?.current ?? "—",
          unit: "°C",
          variant: "temp",
          points: historyByType?.SOIL_TEMPERATURE,
          statusText: tempStats?.hasSuspect ? "Suspect reading detected" : "Within ideal range",
        },
        {
          title: "NPK",
          value: nStats ? `${nStats.current}/${pStats?.current ?? "—"}/${kStats?.current ?? "—"}` : "—",
          unit: " mg/kg",
          variant: "npk",
          points: historyByType?.SOIL_K,
          secondaryPoints: historyByType?.SOIL_N,
          tertiaryPoints: historyByType?.SOIL_P,
          statusText: (nStats?.hasSuspect || pStats?.hasSuspect || kStats?.hasSuspect) ? "Suspect reading detected" : "Within ideal range",
        },
      ]
    : analyticsCharts;

  const summaries = hasLiveHistory
    ? [
        {
          title: "Current",
          values: [
            ["pH", phStats ? `${phStats.current} pH` : "—"],
            ["Moisture", moistureStats ? `${moistureStats.current}%` : "—"],
            ["Temp", tempStats ? `${tempStats.current}°C` : "—"],
            ["NPK", nStats ? `${nStats.current} / ${pStats?.current ?? "—"} / ${kStats?.current ?? "—"} mg/kg` : "—"],
          ],
        },
        {
          title: "Average",
          values: [
            ["pH", phStats ? `${phStats.avg} pH` : "—"],
            ["Moisture", moistureStats ? `${moistureStats.avg}%` : "—"],
            ["Temp", tempStats ? `${tempStats.avg}°C` : "—"],
            ["NPK", nStats ? `${nStats.avg} / ${pStats?.avg ?? "—"} / ${kStats?.avg ?? "—"} mg/kg` : "—"],
          ],
        },
        {
          title: "Minimum",
          values: [
            ["pH", phStats ? `${phStats.min} pH` : "—"],
            ["Moisture", moistureStats ? `${moistureStats.min}%` : "—"],
            ["Temp", tempStats ? `${tempStats.min}°C` : "—"],
            ["NPK", nStats ? `${nStats.min} / ${pStats?.min ?? "—"} / ${kStats?.min ?? "—"} mg/kg` : "—"],
          ],
        },
        {
          title: "Maximum",
          values: [
            ["pH", phStats ? `${phStats.max} pH` : "—"],
            ["Moisture", moistureStats ? `${moistureStats.max}%` : "—"],
            ["Temp", tempStats ? `${tempStats.max}°C` : "—"],
            ["NPK", nStats ? `${nStats.max} / ${pStats?.max ?? "—"} / ${kStats?.max ?? "—"} mg/kg` : "—"],
          ],
        },
      ]
    : analyticsSummaries;

  return (
    <>
      <Intro
        title="A closer look at your soil."
        subtitle={selectedPlot
          ? `${activeGarden?.name || "Garden"} · ${selectedPlot.plotName}${selectedPlot.deviceCode ? ` (${selectedPlot.deviceCode})` : " · No active device"}`
          : "Sample analytics preview · Connect a device to a plot to view live history"}
      />
      <div className="analytics-toolbar">
        <div className="period-filters">
          {["24 Hours", "7 Days", "30 Days"].map((p) => <FilterChip key={p} active={period === p} onClick={() => setPeriod(p)}>{p}</FilterChip>)}
          {sitePlots.length > 0 && (
            <select
              className="garden-device-select"
              aria-label="Select plot for analytics"
              value={selectedPlotId}
              onChange={(event) => setSelectedPlotId(event.target.value)}
            >
              {sitePlots.map((plot) => (
                <option key={plot.plotId} value={plot.plotId}>
                  {plot.plotName}{plot.deviceCode ? ` · ${plot.deviceCode}` : " (No device)"}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="parameter-filters">
          <span>Parameters</span>
          {analyticsCharts.map((c) => <FilterChip key={c.title} active={visible.includes(c.title)} onClick={() => toggleParameter(c.title)}>{c.title}</FilterChip>)}
        </div>
      </div>
      <div className="analytics-grid">
        {charts.filter((c) => visible.includes(c.title)).map((c) => <AnalyticsChart key={c.title} {...c} selectedPeriod={period} />)}
      </div>
      <div className="summary-heading">
        <h3>Data Summary</h3>
        <span>{hasLiveHistory ? `Live simulated data · ${period}` : "Sample preview · Connect an active device for live stats"}</span>
      </div>
      <div className="summary-grid">
        {summaries.map((summary) => <SummaryCard key={summary.title} {...summary} />)}
      </div>
      <PageFooter />
    </>
  );
}
