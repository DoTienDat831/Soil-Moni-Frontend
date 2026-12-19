import { apiRequest } from "./apiClient";

const request = (path, options) => apiRequest(`/api${path}`, options);

export async function getAlertOverview(siteId, { status = "", source = "" } = {}) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (source) params.set("source", source);
  const qs = params.toString() ? `?${params.toString()}` : "";
  return request(`/sites/${encodeURIComponent(siteId)}/alerts/overview${qs}`, { method: "GET" });
}

export async function evaluateSiteAlerts(siteId) {
  return request(`/sites/${encodeURIComponent(siteId)}/alerts/evaluate`, { method: "POST" });
}

export async function updateAlertStatus(alertId, status, resolutionNote = "") {
  return request(`/alerts/${encodeURIComponent(alertId)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status, resolutionNote }),
  });
}

export async function updateRecommendationStatus(recommendationId, status) {
  return request(`/recommendations/${encodeURIComponent(recommendationId)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function createAlertRule(siteId, payload) {
  return request(`/sites/${encodeURIComponent(siteId)}/alert-rules`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function toggleAlertRule(ruleId, enabled) {
  return request(`/alert-rules/${encodeURIComponent(ruleId)}/toggle?enabled=${enabled}`, {
    method: "PATCH",
  });
}

export async function deleteAlertRule(ruleId) {
  await request(`/alert-rules/${encodeURIComponent(ruleId)}`, { method: "DELETE" });
}
