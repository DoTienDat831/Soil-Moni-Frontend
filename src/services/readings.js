import { clearAuth, getAccessToken } from "./auth";

async function request(path, options = {}) {
  const token = getAccessToken();
  const response = await fetch(path, {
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
    throw new Error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  }
  if (!response.ok) throw new Error(body?.message || body?.detail || `Yêu cầu thất bại (${response.status})`);
  return body;
}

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
