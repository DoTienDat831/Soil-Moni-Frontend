import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router";
import { Activity, Cpu, Play, RefreshCw, ShieldCheck, Sparkles, Zap } from "lucide-react";
import {
  getEmbeddedMlOverview,
  runCustomOnnxInference,
  runSiteInference,
  updateModelVersionStatus,
} from "../services/ml";
import { useLanguage } from "../i18n/LanguageContext";
import "../styles/embedded-ml.css";

const PRESETS = {
  healthy: {
    viLabel: "Biochar 10% · Khỏe mạnh",
    enLabel: "Biochar 10% · Healthy",
    soilPh: 6.45,
    soilMoisture: 58.2,
    soilEc: 1.22,
    soilN: 118,
    soilP: 46,
    soilK: 168,
    soilTemperature: 24.5,
    biocharDoseKgM2: 1.0,
    growthStageOrder: 2,
    deltaPh: 0.01,
    deltaMoisture: -0.3,
    deltaEc: 0.02,
    deltaN: -0.4,
    deltaP: 0.0,
    deltaK: -0.8,
    deltaTemperature: 0.2,
    daysSinceWater: 2.5,
    daysSinceFert: 4.0,
  },
  drought: {
    viLabel: "Đối chứng · Khô hạn",
    enLabel: "Control · Drought Stress",
    soilPh: 5.15,
    soilMoisture: 23.5,
    soilEc: 2.05,
    soilN: 42,
    soilP: 16,
    soilK: 68,
    soilTemperature: 29.8,
    biocharDoseKgM2: 0.0,
    growthStageOrder: 3,
    deltaPh: -0.02,
    deltaMoisture: -1.1,
    deltaEc: 0.05,
    deltaN: -1.2,
    deltaP: -0.4,
    deltaK: -1.5,
    deltaTemperature: 0.6,
    daysSinceWater: 15.0,
    daysSinceFert: 20.0,
  },
  fault: {
    viLabel: "Giả lập lỗi cảm biến",
    enLabel: "Inject Sensor Fault",
    soilPh: 4.35,
    soilMoisture: 19.0,
    soilEc: 2.65,
    soilN: 185,
    soilP: 78,
    soilK: 265,
    soilTemperature: 36.2,
    biocharDoseKgM2: 0.5,
    growthStageOrder: 2,
    deltaPh: -1.35,
    deltaMoisture: -22.4,
    deltaEc: 1.25,
    deltaN: 68.0,
    deltaP: 31.0,
    deltaK: 82.0,
    deltaTemperature: 10.5,
    daysSinceWater: 3.0,
    daysSinceFert: 5.0,
  },
};

function formatTime(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function classBadgeTone(label) {
  if (label === "EXCELLENT" || label === "GOOD" || label === "NORMAL") return "ml-badge-pass";
  if (label === "FAIR") return "ml-badge-warn";
  if (label === "NEEDS_ATTENTION" || label === "ANOMALY") return "ml-badge-danger";
  return "ml-badge-neutral";
}

function formatMetricValue(m) {
  const num = Number(m.metricValue);
  if (m.unit === "%") return `${num.toFixed(2)}%`;
  if (m.unit === "ms") return `${num.toFixed(3)} ms`;
  if (m.unit === "SQI") return `${num.toFixed(2)} SQI`;
  return num.toFixed(4);
}

export default function EmbeddedMl() {
  const { gardenId } = useParams();
  const { t, tx } = useLanguage();
  const [overview, setOverview] = useState(null);
  const [taskFilter, setTaskFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [runningBatch, setRunningBatch] = useState(false);
  const [runningCustom, setRunningCustom] = useState(false);
  const [notice, setNotice] = useState(null);
  const [error, setError] = useState(null);

  const [form, setForm] = useState(PRESETS.healthy);
  const [customResult, setCustomResult] = useState(null);

  const loadOverview = useCallback(async () => {
    if (!gardenId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getEmbeddedMlOverview(gardenId, taskFilter, 60);
      setOverview(data);
    } catch (err) {
      setError(err.message || tx("Không thể tải dữ liệu Embedded ML", "Could not load Embedded ML data"));
    } finally {
      setLoading(false);
    }
  }, [gardenId, taskFilter, tx]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleRunSiteInference = async () => {
    if (!gardenId) return;
    setRunningBatch(true);
    setNotice(null);
    setError(null);
    try {
      const created = await runSiteInference(gardenId, {});
      setNotice(
        tx(
          `Đã chạy suy luận ONNX thành công: tạo ${created.length} bản ghi dự đoán cho các ô đất.`,
          `ONNX inference completed: created ${created.length} predictions across plots.`
        )
      );
      await loadOverview();
    } catch (err) {
      setError(err.message || tx("Lỗi khi chạy suy luận ONNX trên các ô đất", "Failed to run ONNX inference on plots"));
    } finally {
      setRunningBatch(false);
    }
  };

  const handleToggleStatus = async (model) => {
    const nextStatus = model.status === "ACTIVE" ? "STAGING" : "ACTIVE";
    try {
      await updateModelVersionStatus(gardenId, model.modelVersionId, nextStatus);
      setNotice(
        tx(
          `Đã chuyển ${model.name} (v${model.version}) sang trạng thái ${nextStatus}.`,
          `Switched ${model.name} (v${model.version}) to ${nextStatus}.`
        )
      );
      await loadOverview();
    } catch (err) {
      setError(err.message || tx("Không thể cập nhật trạng thái mô hình", "Could not update model status"));
    }
  };

  const handleRunCustom = async (e) => {
    e.preventDefault();
    if (!gardenId) return;
    setRunningCustom(true);
    setError(null);
    try {
      const payload = {
        soilPh: Number(form.soilPh),
        soilMoisture: Number(form.soilMoisture),
        soilEc: Number(form.soilEc),
        soilN: Number(form.soilN),
        soilP: Number(form.soilP),
        soilK: Number(form.soilK),
        soilTemperature: Number(form.soilTemperature),
        biocharDoseKgM2: Number(form.biocharDoseKgM2),
        growthStageOrder: Number(form.growthStageOrder),
        deltaPh: Number(form.deltaPh),
        deltaMoisture: Number(form.deltaMoisture),
        deltaEc: Number(form.deltaEc),
        deltaN: Number(form.deltaN),
        deltaP: Number(form.deltaP),
        deltaK: Number(form.deltaK),
        deltaTemperature: Number(form.deltaTemperature),
        daysSinceWater: Number(form.daysSinceWater),
        daysSinceFert: Number(form.daysSinceFert),
      };
      const res = await runCustomOnnxInference(gardenId, payload);
      setCustomResult(res);
    } catch (err) {
      setError(err.message || tx("Lỗi khi chạy suy luận trực tiếp ONNX", "Failed to run live ONNX inference"));
    } finally {
      setRunningCustom(false);
    }
  };

  const setField = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  return (
    <div className="ml-page">
      <div className="ml-header-row">
        <div />
        <div className="ml-header-actions">
          <button type="button" className="ml-btn" onClick={() => void loadOverview()} disabled={loading}>
            <RefreshCw size={14} /> {t("common.refresh")}
          </button>
          <button
            type="button"
            className="ml-btn ml-btn-primary"
            onClick={handleRunSiteInference}
            disabled={runningBatch || !overview?.onnxEngineReady}
          >
            <Play size={14} /> {runningBatch ? tx("Đang chạy ONNX...", "Running ONNX...") : tx("Chạy suy luận trên các ô đất", "Run Inference on Plots")}
          </button>
        </div>
      </div>

      {notice && <div className="ml-notice">{notice}</div>}
      {error && <div className="ml-notice ml-notice-error">{error}</div>}

      {/* Top KPI Cards */}
      <section className="ml-kpi-grid">
        <div className="ml-kpi-card">
          <span className="ml-kpi-icon"><Cpu size={16} /></span>
          <span className="ml-kpi-label">{tx("ONNX Runtime", "ONNX Runtime")}</span>
          <strong className="ml-kpi-value">
            {overview ? `${overview.activeModelsCount} / ${overview.totalModelsCount}` : "—"}
          </strong>
        </div>

        <div className="ml-kpi-card">
          <span className="ml-kpi-icon"><ShieldCheck size={16} /></span>
          <span className="ml-kpi-label">{tx("Kiểm định KPI", "KPI Gate")}</span>
          <strong className="ml-kpi-value">{overview ? (overview.allKpisPassed ? "ALL PASS" : "CHECK") : "—"}</strong>
        </div>

        <div className="ml-kpi-card">
          <span className="ml-kpi-icon"><Activity size={16} /></span>
          <span className="ml-kpi-label">{tx("Lượt suy luận", "Inferences")}</span>
          <strong className="ml-kpi-value">{overview ? overview.totalInferencesCount : "—"}</strong>
        </div>

        <div className="ml-kpi-card">
          <span className="ml-kpi-icon"><Zap size={16} /></span>
          <span className="ml-kpi-label">{tx("Độ trễ TB", "Avg Latency")}</span>
          <strong className="ml-kpi-value">
            {overview ? `${Number(overview.avgLatencyMs).toFixed(2)} ms` : "—"}
          </strong>
        </div>
      </section>

      {/* Model Registry */}
      <section className="ml-section-card">
        <div className="ml-section-head">
          <h3>{tx("Danh sách mô hình (Model Registry)", "Model Registry")}</h3>
        </div>

        <div className="ml-registry-grid">
          {(overview?.models || []).map((m) => (
            <article key={m.modelVersionId} className="ml-model-card">
              <div className="ml-model-top">
                <div>
                  <span className={`ml-badge ${m.kpiPassed ? "ml-badge-pass" : "ml-badge-warn"}`}>
                    {m.taskType}
                  </span>
                  <h4>{m.name}</h4>
                </div>
                <button type="button" className="ml-btn" onClick={() => handleToggleStatus(m)}>
                  {m.status}
                </button>
              </div>

              <div className="ml-meta-list">
                <div>
                  <span>{tx("Thuật toán", "Algorithm")}</span>
                  <strong>{m.algorithm}</strong>
                </div>
                <div>
                  <span>{tx("Phiên bản / Dung lượng", "Version / Size")}</span>
                  <strong>v{m.version} · {m.sizeKb} KB</strong>
                </div>
              </div>

              <div className="ml-metrics-list">
                {(m.metrics || []).map((mt) => (
                  <div key={mt.metricId} className="ml-metric-row">
                    <span>{mt.metricName}</span>
                    <strong>
                      {formatMetricValue(mt)}{" "}
                      <em className={`ml-badge ${mt.passed ? "ml-badge-pass" : "ml-badge-danger"}`}>
                        {mt.passed ? "PASS" : "FAIL"}
                      </em>
                    </strong>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Interactive Live ONNX Inference Tester */}
      <section className="ml-section-card">
        <div className="ml-section-head">
          <h3>{tx("Chạy thử suy luận ONNX trực tiếp", "Live ONNX Inference Playground")}</h3>
          <div className="ml-presets">
            {Object.entries(PRESETS).map(([key, preset]) => (
              <button
                key={key}
                type="button"
                className="ml-btn"
                onClick={() => setForm(preset)}
              >
                <Sparkles size={13} /> {tx(preset.viLabel, preset.enLabel)}
              </button>
            ))}
          </div>
        </div>

        <form className="ml-playground-grid" onSubmit={handleRunCustom}>
          <div>
            <div className="ml-input-grid">
              <div className="ml-field">
                <label>{tx("Độ pH đất", "Soil pH")}</label>
                <input type="number" step="0.01" value={form.soilPh} onChange={setField("soilPh")} />
              </div>
              <div className="ml-field">
                <label>{tx("Độ ẩm (%)", "Moisture (%)")}</label>
                <input type="number" step="0.1" value={form.soilMoisture} onChange={setField("soilMoisture")} />
              </div>
              <div className="ml-field">
                <label>{tx("EC (mS/cm)", "EC (mS/cm)")}</label>
                <input type="number" step="0.01" value={form.soilEc} onChange={setField("soilEc")} />
              </div>
              <div className="ml-field">
                <label>{tx("Đạm N (mg/kg)", "Nitrogen N (mg/kg)")}</label>
                <input type="number" step="1" value={form.soilN} onChange={setField("soilN")} />
              </div>
              <div className="ml-field">
                <label>{tx("Lân P (mg/kg)", "Phosphorus P (mg/kg)")}</label>
                <input type="number" step="1" value={form.soilP} onChange={setField("soilP")} />
              </div>
              <div className="ml-field">
                <label>{tx("Kali K (mg/kg)", "Potassium K (mg/kg)")}</label>
                <input type="number" step="1" value={form.soilK} onChange={setField("soilK")} />
              </div>
              <div className="ml-field">
                <label>{tx("Nhiệt độ (°C)", "Temperature (°C)")}</label>
                <input type="number" step="0.1" value={form.soilTemperature} onChange={setField("soilTemperature")} />
              </div>
              <div className="ml-field">
                <label>{tx("Biochar (kg/m²)", "Biochar (kg/m²)")}</label>
                <input type="number" step="0.1" value={form.biocharDoseKgM2} onChange={setField("biocharDoseKgM2")} />
              </div>
              <div className="ml-field">
                <label>{tx("Biến thiên ẩm (1h)", "Delta Moisture (1h)")}</label>
                <input type="number" step="0.1" value={form.deltaMoisture} onChange={setField("deltaMoisture")} />
              </div>
            </div>

            <div style={{ marginTop: 12 }}>
              <button type="submit" className="ml-btn ml-btn-primary" disabled={runningCustom}>
                <Play size={14} /> {runningCustom ? tx("Đang suy luận...", "Running...") : tx("Chạy suy luận 3 mô hình ONNX", "Run All 3 ONNX Models")}
              </button>
            </div>
          </div>

          <div className="ml-live-output">
            {!customResult ? (
              <p style={{ margin: "auto", color: "#768a7d", fontSize: 13 }}>
                {tx(
                  "Nhấn Chạy suy luận 3 mô hình ONNX để xem kết quả phân loại, phát hiện bất thường và dự báo SQI 24h.",
                  "Click Run All 3 ONNX Models to view classification, anomaly detection, and 24h SQI forecast."
                )}
              </p>
            ) : (
              <>
                <div className="ml-output-block">
                  <h5>{tx("1. Phân loại", "1. Classification")} · {customResult.classification.latencyMs} ms</h5>
                  <span className={`ml-badge ${classBadgeTone(customResult.classification.healthClass)}`}>
                    {customResult.classification.healthClass} ({(customResult.classification.confidence * 100).toFixed(1)}%)
                  </span>
                  <div className="ml-prob-bars">
                    {Object.entries(customResult.classification.probabilities || {}).map(([cls, prob]) => (
                      <div key={cls} className="ml-prob-row">
                        <span>{cls}</span>
                        <div className="ml-prob-track">
                          <i style={{ width: `${Math.round(prob * 100)}%` }} />
                        </div>
                        <strong>{(prob * 100).toFixed(1)}%</strong>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="ml-output-block">
                  <h5>{tx("2. Phát hiện bất thường", "2. Anomaly Detection")} · {customResult.anomalyDetection.latencyMs} ms</h5>
                  <span className={`ml-badge ${classBadgeTone(customResult.anomalyDetection.status)}`}>
                    {customResult.anomalyDetection.status}
                  </span>{" "}
                  <span style={{ fontSize: 13, color: "#4d6758", marginLeft: 8 }}>
                    {tx("Điểm:", "Score:")} <b>{customResult.anomalyDetection.decisionScore}</b> · {tx("Rủi ro:", "Risk:")}{" "}
                    <b>{(customResult.anomalyDetection.anomalyRisk * 100).toFixed(1)}%</b>
                  </span>
                </div>

                <div className="ml-output-block">
                  <h5>{tx("3. Dự báo SQI 24 giờ", "3. 24h SQI Forecast")} · {customResult.forecast24h.latencyMs} ms</h5>
                  <span style={{ fontSize: 13, color: "#224234" }}>
                    {tx("Hiện tại:", "Current:")} <b>{customResult.forecast24h.currentSqi}</b> → {tx("Sau 24h:", "In 24h:")}{" "}
                    <b>{customResult.forecast24h.predictedSqi24h}</b> ({customResult.forecast24h.deltaSqi >= 0 ? "+" : ""}
                    {customResult.forecast24h.deltaSqi}) ·{" "}
                    <span className={`ml-badge ${classBadgeTone(customResult.forecast24h.predictedClass)}`}>
                      {customResult.forecast24h.trend}
                    </span>
                  </span>
                </div>

                <div style={{ fontSize: 12, color: "#6d8376", textAlign: "right" }}>
                  {tx("Tổng độ trễ 3 mô hình:", "Total 3-model latency:")} <strong>{customResult.totalLatencyMs} ms</strong>
                </div>
              </>
            )}
          </div>
        </form>
      </section>

      {/* Inference History Table */}
      <section className="ml-section-card">
        <div className="ml-section-head">
          <h3>{tx("Lịch sử suy luận", "Inference History")}</h3>
          <div className="ml-filter-tabs">
            {[
              ["", tx("Tất cả", "All")],
              ["CLASSIFICATION", tx("Phân loại", "Classification")],
              ["ANOMALY_DETECTION", tx("Bất thường", "Anomaly")],
              ["FORECAST", tx("Dự báo 24h", "Forecast 24h")],
            ].map(([val, label]) => (
              <button
                key={val || "ALL"}
                type="button"
                className={`ml-tab ${taskFilter === val ? "active" : ""}`}
                onClick={() => setTaskFilter(val)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="ml-table-wrap">
          <table className="ml-table">
            <thead>
              <tr>
                <th>{tx("Thời điểm", "Timestamp")}</th>
                <th>{tx("Ô đất", "Plot")}</th>
                <th>{tx("Tác vụ", "Task")}</th>
                <th>{tx("Mô hình", "Model")}</th>
                <th>{tx("Kết quả suy luận", "Prediction")}</th>
                <th>{tx("Độ trễ", "Latency")}</th>
                <th>Gateway</th>
              </tr>
            </thead>
            <tbody>
              {!(overview?.recentInferences?.length) ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: 24, color: "#809487" }}>
                    {tx(
                      "Chưa có bản ghi suy luận nào. Nhấn Chạy suy luận trên các ô đất để bắt đầu.",
                      "No inference records yet. Click Run Inference on Plots to begin."
                    )}
                  </td>
                </tr>
              ) : (
                overview.recentInferences.map((row) => (
                  <tr key={row.inferenceId}>
                    <td>{formatTime(row.timestamp)}</td>
                    <td><strong>{row.plotName}</strong></td>
                    <td><span className="ml-badge ml-badge-neutral">{row.taskType}</span></td>
                    <td>{row.modelKey}</td>
                    <td>
                      <span className={`ml-badge ${classBadgeTone(row.summaryLabel)}`}>
                        {row.summaryLabel}
                      </span>
                    </td>
                    <td><strong>{Number(row.latencyMs).toFixed(3)} ms</strong></td>
                    <td>{row.gatewayCode}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
