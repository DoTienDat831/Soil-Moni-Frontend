import { apiRequest } from "./apiClient";

const request = (path, options) => apiRequest(`/api${path}`, options);

export async function getSqiOverview(siteId, { plotId = "", hours = 168 } = {}) {
  const params = new URLSearchParams({ hours: String(hours) });
  if (plotId && plotId !== "ALL") params.set("plotId", plotId);
  return request(`/sites/${encodeURIComponent(siteId)}/sqi/overview?${params.toString()}`, { method: "GET" });
}

export async function evaluateAndSaveSqi(siteId) {
  return request(`/sites/${encodeURIComponent(siteId)}/sqi/evaluate`, { method: "POST" });
}

export async function updateSqiWeights(siteId, weights) {
  return request(`/sites/${encodeURIComponent(siteId)}/sqi/weights`, {
    method: "PUT",
    body: JSON.stringify({ weights }),
  });
}
