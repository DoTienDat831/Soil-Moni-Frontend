import { apiRequest } from "./apiClient";

const request = apiRequest;

export async function getSiteLatestReadings(siteId) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/readings/latest`);
}

export async function getPlotLatestReadings(plotId) {
  return request(`/api/plots/${encodeURIComponent(plotId)}/readings/latest`);
}

export async function getPlotReadingHistory(plotId, sensorType, hours = 24, limit = 200) {
  const params = new URLSearchParams({
    sensorType,
    hours: String(hours),
    limit: String(limit),
  });
  return request(`/api/plots/${encodeURIComponent(plotId)}/readings?${params.toString()}`);
}
