import { apiRequest } from "./apiClient";

export async function getGardenActivityLogs(siteId, { module = "ALL", q = "", limit = 200 } = {}) {
  const params = new URLSearchParams();
  if (module && module !== "ALL") params.set("module", module);
  if (q && q.trim()) params.set("q", q.trim());
  if (limit) params.set("limit", String(limit));
  const qs = params.toString() ? `?${params.toString()}` : "";
  return apiRequest(`/api/sites/${encodeURIComponent(siteId)}/activity-logs${qs}`);
}
