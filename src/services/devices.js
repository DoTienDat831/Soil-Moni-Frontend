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

export async function getConnectedDevices() {
  const result = await request("/api/devices");
  return Array.isArray(result) ? result : result?.devices || [];
}

export async function purchaseSoilSense() {
  return request("/api/devices/purchase", { method: "POST" });
}

// Backend contract: resolve a pre-registered device by its printed code and link it to this workspace.
export async function connectDevice(deviceCode) {
  return request("/api/devices/connect", {
    method: "POST",
    body: JSON.stringify({ deviceCode }),
  });
}

// Backend contract: POST /api/plots/{plotId}/devices with { deviceId }.
export async function assignDeviceToPlot(plotId, deviceId) {
  return request(`/api/plots/${encodeURIComponent(plotId)}/devices`, {
    method: "POST",
    body: JSON.stringify({ deviceId }),
  });
}

export async function unassignDeviceFromPlot(plotId, deviceId) {
  return request(`/api/plots/${encodeURIComponent(plotId)}/devices/${encodeURIComponent(deviceId)}`, {
    method: "DELETE",
  });
}
