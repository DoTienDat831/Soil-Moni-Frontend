export const DEFAULT_SQI_INDICATORS = [
  {
    code: "PH",
    label: "Soil pH",
    unit: "pH",
    weight: 25,
    range: "Target 5.8–7.0",
    icon: "flask",
    tone: "green",
    optimalMin: 5.8,
    optimalMax: 7.0,
    warningMin: 5.0,
    warningMax: 7.8,
  },
  {
    code: "MOISTURE",
    label: "Soil moisture",
    unit: "%",
    weight: 20,
    range: "Target 40–70%",
    icon: "droplet",
    tone: "blue",
    optimalMin: 40,
    optimalMax: 70,
    warningMin: 25,
    warningMax: 85,
  },
  {
    code: "ORGANIC_CARBON",
    label: "Organic carbon",
    unit: "%",
    weight: 20,
    range: "Target 2.0–3.5%",
    icon: "leaf",
    tone: "teal",
    optimalMin: 2.0,
    optimalMax: 3.5,
    warningMin: 1.0,
    warningMax: 5.0,
  },
  {
    code: "NPK",
    label: "Available N · P · K",
    unit: "mg/kg",
    weight: 20,
    range: "N 70–150 · P 25–65 · K 100–210",
    icon: "sprout",
    tone: "amber",
  },
  {
    code: "EC",
    label: "Electrical conductivity",
    unit: "mS/cm",
    weight: 15,
    range: "Target 0.8–1.8 mS/cm",
    icon: "signal",
    tone: "violet",
    optimalMin: 0.8,
    optimalMax: 1.8,
    warningMin: 0.4,
    warningMax: 2.5,
  },
];

export const DEFAULT_TREATMENTS = [
  { id: "control", name: "Control", subtitle: "No amendment", isControl: true, tone: "gray" },
  { id: "compost", name: "Compost", subtitle: "5 t/ha", isControl: false, tone: "blue" },
  { id: "biochar-5", name: "Biochar · 5%", subtitle: "5 t/ha", isControl: false, tone: "green" },
  { id: "biochar-10", name: "Biochar · 10%", subtitle: "10 t/ha", isControl: false, tone: "amber" },
];

export const SQI_SCALES = [
  { key: "NEEDS_ATTENTION", label: "Needs attention", range: "0–49", min: 0, max: 49 },
  { key: "FAIR", label: "Fair", range: "50–69", min: 50, max: 69 },
  { key: "GOOD", label: "Good", range: "70–84", min: 70, max: 84 },
  { key: "EXCELLENT", label: "Excellent", range: "85–100", min: 85, max: 100 },
];

/**
 * Normalizes a numeric indicator value to 0–100:
 * - Inside [optMin, optMax]: 85..100 (peak 100 at midpoint)
 * - Between optimal and warning bounds: linear 85..50
 * - Outside warning bounds: linear 50..0
 */
export function normalizeRange(value, optMin, optMax, warnMin, warnMax) {
  if (value == null || Number.isNaN(Number(value))) return null;
  const v = Number(value);
  if (v >= optMin && v <= optMax) {
    const mid = (optMin + optMax) / 2;
    const half = (optMax - optMin) / 2 || 1;
    const dist = Math.abs(v - mid) / half;
    return Math.round(100 - dist * 15);
  }
  if (v < optMin) {
    if (v >= warnMin) {
      const ratio = (optMin - v) / ((optMin - warnMin) || 1);
      return Math.round(85 - ratio * 35);
    }
    const overSpan = (optMin - warnMin) || 1;
    const ratio = Math.min(1, (warnMin - v) / overSpan);
    return Math.max(0, Math.round(50 - ratio * 50));
  }
  if (v <= warnMax) {
    const ratio = (v - optMax) / ((warnMax - optMax) || 1);
    return Math.round(85 - ratio * 35);
  }
  const overSpan = (warnMax - optMax) || 1;
  const ratio = Math.min(1, (v - warnMax) / overSpan);
  return Math.max(0, Math.round(50 - ratio * 50));
}

export function classifySqi(score) {
  if (score == null) {
    return {
      key: "NONE",
      label: "Awaiting data",
      headline: "Connect an active IoT sensor to compute SQI",
      tone: "muted",
    };
  }
  if (score >= 85) {
    return {
      key: "EXCELLENT",
      label: "Excellent condition",
      headline: "Optimal soil health across measured indicators",
      tone: "excellent",
    };
  }
  if (score >= 70) {
    return {
      key: "GOOD",
      label: "Good condition",
      headline: "Healthy foundation, room to improve",
      tone: "good",
    };
  }
  if (score >= 50) {
    return {
      key: "FAIR",
      label: "Fair condition",
      headline: "Moderate balance, monitor closely",
      tone: "fair",
    };
  }
  return {
    key: "NEEDS_ATTENTION",
    label: "Needs attention",
    headline: "Corrective action recommended",
    tone: "attention",
  };
}

function readNum(readings, type) {
  const raw = readings?.[type]?.value;
  if (raw == null || Number.isNaN(Number(raw))) return null;
  return Number(raw);
}

/**
 * Evaluates SQI for a single plot from its latest sensor readings map
 * and optional lab organic carbon (%).
 */
export function evaluatePlotSqi(readings = {}, labCarbon = null, weightsMap = null) {
  const ph = readNum(readings, "SOIL_PH");
  const moisture = readNum(readings, "SOIL_MOISTURE");
  const ec = readNum(readings, "SOIL_EC");
  const n = readNum(readings, "SOIL_N");
  const p = readNum(readings, "SOIL_P");
  const k = readNum(readings, "SOIL_K");
  const carbon = labCarbon != null && labCarbon !== "" && !Number.isNaN(Number(labCarbon))
    ? Number(labCarbon)
    : null;

  const npkScores = [
    n != null ? normalizeRange(n, 70, 150, 40, 200) : null,
    p != null ? normalizeRange(p, 25, 65, 15, 90) : null,
    k != null ? normalizeRange(k, 100, 210, 60, 280) : null,
  ].filter((v) => v != null);
  const npkScore = npkScores.length ? Math.round(npkScores.reduce((a, b) => a + b, 0) / npkScores.length) : null;

  const rawIndicators = DEFAULT_SQI_INDICATORS.map((def) => {
    const customWeight = weightsMap && weightsMap[def.code] != null ? Number(weightsMap[def.code]) : def.weight;
    const baseDef = { ...def, weight: customWeight };
    if (baseDef.code === "PH") {
      return {
        ...baseDef,
        value: ph != null ? ph.toFixed(2) : "—",
        rawNumber: ph,
        score: normalizeRange(ph, baseDef.optimalMin, baseDef.optimalMax, baseDef.warningMin, baseDef.warningMax),
        source: ph != null ? (readings.SOIL_PH?.source || "SIMULATED") : "MISSING",
        quality: readings.SOIL_PH?.quality || null,
      };
    }
    if (baseDef.code === "MOISTURE") {
      return {
        ...baseDef,
        value: moisture != null ? moisture.toFixed(1) : "—",
        rawNumber: moisture,
        score: normalizeRange(moisture, baseDef.optimalMin, baseDef.optimalMax, baseDef.warningMin, baseDef.warningMax),
        source: moisture != null ? (readings.SOIL_MOISTURE?.source || "SIMULATED") : "MISSING",
        quality: readings.SOIL_MOISTURE?.quality || null,
      };
    }
    if (baseDef.code === "ORGANIC_CARBON") {
      return {
        ...baseDef,
        value: carbon != null ? carbon.toFixed(2) : "—",
        rawNumber: carbon,
        score: normalizeRange(carbon, baseDef.optimalMin, baseDef.optimalMax, baseDef.warningMin, baseDef.warningMax),
        source: carbon != null ? "LAB" : "MISSING",
        quality: carbon != null ? "VALID" : null,
      };
    }
    if (baseDef.code === "NPK") {
      const hasAny = n != null || p != null || k != null;
      return {
        ...baseDef,
        value: hasAny
          ? `${n != null ? Math.round(n) : "—"} · ${p != null ? Math.round(p) : "—"} · ${k != null ? Math.round(k) : "—"}`
          : "—",
        rawNumber: hasAny ? { n, p, k } : null,
        score: npkScore,
        source: hasAny ? (readings.SOIL_N?.source || "SIMULATED") : "MISSING",
        quality: [readings.SOIL_N?.quality, readings.SOIL_P?.quality, readings.SOIL_K?.quality].includes("SUSPECT")
          ? "SUSPECT"
          : (hasAny ? "VALID" : null),
      };
    }
    return {
      ...baseDef,
      value: ec != null ? ec.toFixed(2) : "—",
      rawNumber: ec,
      score: normalizeRange(ec, baseDef.optimalMin, baseDef.optimalMax, baseDef.warningMin, baseDef.warningMax),
      source: ec != null ? (readings.SOIL_EC?.source || "SIMULATED") : "MISSING",
      quality: readings.SOIL_EC?.quality || null,
    };
  });

  const available = rawIndicators.filter((item) => item.score != null);
  const totalAvailableWeight = available.reduce((sum, item) => sum + item.weight, 0);

  const indicators = rawIndicators.map((item) => {
    const effectiveWeight = item.score != null && totalAvailableWeight > 0
      ? (item.weight / totalAvailableWeight) * 100
      : 0;
    const contribution = item.score != null ? (item.score * effectiveWeight) / 100 : 0;
    return {
      ...item,
      effectiveWeight: Number(effectiveWeight.toFixed(1)),
      contribution: Number(contribution.toFixed(1)),
    };
  });

  if (available.length === 0) {
    return {
      score: null,
      exactScore: null,
      classification: classifySqi(null),
      indicators,
      availableCount: 0,
      totalCount: DEFAULT_SQI_INDICATORS.length,
      summaryText: "Assign and activate an IoT sensor on a plot to calculate live Soil Quality Index.",
    };
  }

  const exactScore = indicators.reduce((sum, item) => sum + item.contribution, 0);
  const score = Math.round(exactScore);
  const classification = classifySqi(score);
  const weakest = [...available].sort((a, b) => a.score - b.score).slice(0, 2);
  const summaryText = weakest.length
    ? `${weakest.map((w) => w.label).join(" and ")} ${weakest.length === 1 ? "is" : "are"} currently the main ${weakest.length === 1 ? "opportunity" : "opportunities"} to raise the score.`
    : "All measured indicators are within their target ranges.";

  return {
    score,
    exactScore: Number(exactScore.toFixed(1)),
    classification,
    indicators,
    availableCount: available.length,
    totalCount: DEFAULT_SQI_INDICATORS.length,
    summaryText,
  };
}

/**
 * Aggregates individual plot evaluations into a garden-level SQI evaluation.
 */
export function aggregateGardenSqi(plotItems) {
  const scoredPlots = plotItems.filter((p) => p.evaluation.score != null);
  if (scoredPlots.length === 0) {
    return evaluatePlotSqi({}, null);
  }

  const indicators = DEFAULT_SQI_INDICATORS.map((def) => {
    const plotEntries = scoredPlots
      .map((p) => p.evaluation.indicators.find((i) => i.code === def.code))
      .filter((i) => i && i.score != null);
    const configuredWeight = scoredPlots[0]?.evaluation?.indicators?.find((i) => i.code === def.code)?.weight ?? def.weight;

    if (!plotEntries.length) {
      return {
        ...def,
        weight: configuredWeight,
        value: "—",
        score: null,
        source: "MISSING",
        quality: null,
        effectiveWeight: 0,
        contribution: 0,
      };
    }

    const avgScore = Math.round(plotEntries.reduce((s, i) => s + i.score, 0) / plotEntries.length);
    let displayValue = "—";
    if (def.code === "NPK") {
      const avgN = avgNullable(plotEntries.map((i) => i.rawNumber?.n));
      const avgP = avgNullable(plotEntries.map((i) => i.rawNumber?.p));
      const avgK = avgNullable(plotEntries.map((i) => i.rawNumber?.k));
      displayValue = `${avgN != null ? Math.round(avgN) : "—"} · ${avgP != null ? Math.round(avgP) : "—"} · ${avgK != null ? Math.round(avgK) : "—"}`;
    } else {
      const avgRaw = avgNullable(plotEntries.map((i) => i.rawNumber));
      displayValue = avgRaw != null ? avgRaw.toFixed(def.code === "MOISTURE" ? 1 : 2) : "—";
    }

    return {
      ...def,
      weight: configuredWeight,
      value: displayValue,
      score: avgScore,
      source: def.code === "ORGANIC_CARBON" ? "LAB" : "SIMULATED",
      quality: plotEntries.some((i) => i.quality === "SUSPECT") ? "SUSPECT" : "VALID",
    };
  });

  const available = indicators.filter((i) => i.score != null);
  const totalWeight = available.reduce((s, i) => s + i.weight, 0);
  const weightedIndicators = indicators.map((i) => {
    const effectiveWeight = i.score != null && totalWeight > 0 ? (i.weight / totalWeight) * 100 : 0;
    const contribution = i.score != null ? (i.score * effectiveWeight) / 100 : 0;
    return {
      ...i,
      effectiveWeight: Number(effectiveWeight.toFixed(1)),
      contribution: Number(contribution.toFixed(1)),
    };
  });

  // Match SqiService.computeMeanSqiForPlots: average per-plot exact SQI scores
  const exactScore = scoredPlots.reduce((sum, p) => sum + Number(p.evaluation.exactScore ?? p.evaluation.score ?? 0), 0) / scoredPlots.length;
  const score = Math.round(exactScore);
  const weakest = [...available].sort((a, b) => a.score - b.score).slice(0, 2);
  const summaryText = `Averaged across ${scoredPlots.length} active ${scoredPlots.length === 1 ? "plot" : "plots"}. ${weakest.map((w) => w.label).join(" and ")} offer the largest room to improve.`;

  return {
    score,
    exactScore: Number(exactScore.toFixed(1)),
    classification: classifySqi(score),
    indicators: weightedIndicators,
    availableCount: available.length,
    totalCount: DEFAULT_SQI_INDICATORS.length,
    summaryText,
  };
}

function avgNullable(nums) {
  const valid = nums.filter((n) => n != null && !Number.isNaN(Number(n)));
  if (!valid.length) return null;
  return valid.reduce((a, b) => a + Number(b), 0) / valid.length;
}

/**
 * Builds an SQI trend array from raw sensor history points of a plot.
 */
export function buildSqiHistoryFromReadings(historyByType, labCarbon = null, weightsMap = null) {
  if (!historyByType) return [];
  const bucketMap = new Map();

  for (const [sensorType, points] of Object.entries(historyByType)) {
    for (const pt of points || []) {
      const ts = new Date(pt.measuredAt).getTime();
      if (Number.isNaN(ts)) continue;
      // Group readings within the same minute so all 6 channels align into one SQI point.
      const minuteKey = Math.floor(ts / 60000) * 60000;
      if (!bucketMap.has(minuteKey)) {
        bucketMap.set(minuteKey, { timestamp: minuteKey, readings: {} });
      }
      bucketMap.get(minuteKey).readings[sensorType] = pt;
    }
  }

  const sorted = [...bucketMap.values()].sort((a, b) => a.timestamp - b.timestamp);
  const sampled = sorted.length > 24
    ? sorted.filter((_, idx) => idx % Math.ceil(sorted.length / 24) === 0 || idx === sorted.length - 1)
    : sorted;

  return sampled
    .map((bucket) => {
      const evalResult = evaluatePlotSqi(bucket.readings, labCarbon, weightsMap);
      if (evalResult.score == null) return null;
      return {
        timestamp: bucket.timestamp,
        score: evalResult.score,
      };
    })
    .filter(Boolean);
}

/**
 * Computes average SQI and delta vs Control for each treatment in a backend Experiment.
 */
export function computeExperimentTreatmentComparison(plotItems, experiment) {
  if (!experiment?.treatments?.length) return [];
  const evalByPlot = new Map(plotItems.map((p) => [p.plotId, p.evaluation]));
  const apps = experiment.applications || [];

  const toneFor = (t) => {
    if (t.control) return "gray";
    if (t.amendmentType === "COMPOST") return "blue";
    if (t.amendmentType === "MIXED") return "amber";
    return "green";
  };

  const groups = experiment.treatments.map((t) => {
    const matchedApps = apps.filter((a) => a.treatmentId === t.treatmentId);
    const scored = matchedApps
      .map((a) => evalByPlot.get(a.plotId)?.score)
      .filter((s) => s != null);
    const avgScore = scored.length
      ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length)
      : null;
    const subtitle = t.biocharDoseValue != null
      ? `${t.biocharDoseValue} ${t.biocharDoseUnit || ""}`.trim()
      : (t.control ? "No amendment" : t.amendmentType);
    return {
      id: t.treatmentId,
      name: `${t.code} · ${t.name}`,
      subtitle,
      isControl: Boolean(t.control),
      tone: toneFor(t),
      plots: matchedApps.length,
      activePlots: scored.length,
      score: avgScore,
    };
  });

  const controlScore = groups.find((g) => g.isControl)?.score ?? null;
  return groups.map((g) => {
    let delta = "—";
    if (g.isControl) {
      delta = "Baseline";
    } else if (g.score != null && controlScore != null) {
      const diff = g.score - controlScore;
      delta = diff >= 0 ? `+${diff}` : `${diff}`;
    }
    return { ...g, delta };
  });
}
