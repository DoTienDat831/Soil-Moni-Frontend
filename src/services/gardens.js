import { clearAuth, getAccessToken } from "./auth";

async function request(path, options = {}) {
  const token = getAccessToken();
  const response = await fetch(`/api/sites${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const body = response.status === 204 ? null : await response.json().catch(() => null);
  if (response.status === 401) {
    clearAuth();
    if (window.location.pathname !== "/login") window.location.replace("/login");
    throw new Error("Your session has expired. Please sign in again.");
  }
  if (!response.ok) throw new Error(body?.message || body?.detail || `Request failed (${response.status})`);
  return body;
}

export async function getGardens() {
  return (await request("")).map(toGarden);
}

export async function getGarden(siteId) {
  return toGarden(await request(`/${encodeURIComponent(siteId)}`));
}

export async function createGarden(payload) {
  return toGarden(await request("", { method: "POST", body: JSON.stringify(payload) }));
}

export async function deleteGarden(siteId) {
  await request(`/${encodeURIComponent(siteId)}`, { method: "DELETE" });
}

export async function createPlot(siteId, plot) {
  const result = await request(`/${encodeURIComponent(siteId)}/plots`, { method: "POST", body: JSON.stringify(plot) });
  return { ...result, id: result.plotId, crop: result.cropName || "" };
}

export function toGarden(site) {
  const beds = (site.plots || []).map((plot) => ({
    ...plot,
    id: plot.plotId,
    crop: plot.cropName || "",
  }));
  const rows = beds.length ? Math.max(...beds.map((bed) => (bed.rowIndex ?? 0) + 1)) : 0;
  const columns = beds.length ? Math.max(...beds.map((bed) => (bed.columnIndex ?? 0) + 1)) : 0;
  return {
    ...site,
    id: site.siteId,
    area: site.areaM2,
    slots: beds.length,
    plantCount: site.plantCount ?? 0,
    rows,
    columns,
    beds,
  };
}
