import { useState } from "react";
import { gardenPlots } from "../data/gardenMap";

export default function useGardenMap() {
  let garden = null;
  try { garden = JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null"); } catch { /* Use the sample garden if stored data is invalid. */ }
  const [plots, setPlots] = useState(() => garden?.beds?.length ? garden.beds.map((bed, index) => ({
    ...bed,
    // Keep the backend UUID for API calls; use displayId only for the map label.
    id: bed.plotId || bed.id || String(index + 1).padStart(2, "0"),
    displayId: String(index + 1).padStart(2, "0"),
    crop: bed.crop || bed.cropName || "Unassigned",
  })) : gardenPlots.map((plot, index) => ({ ...plot, displayId: String(index + 1).padStart(2, "0") })));
  const [selectedId, setSelectedId] = useState(plots[0]?.id);
  const selected = plots.find((plot) => plot.id === selectedId) || plots[0];
  function updatePlot(plotId, changes) {
    setPlots((current) => current.map((plot) => plot.id === plotId ? { ...plot, ...changes } : plot));
    try {
      const activeGarden = JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null");
      if (activeGarden?.beds) {
        activeGarden.beds = activeGarden.beds.map((bed) => (bed.plotId || bed.id) === plotId ? { ...bed, ...changes } : bed);
        sessionStorage.setItem("soilMonitorActiveGarden", JSON.stringify(activeGarden));
      }
    } catch { /* The backend remains the source of truth if session storage is unavailable. */ }
  }
  return { garden, plots, selected, setSelected: (plot) => setSelectedId(plot.id), updatePlot };
}
