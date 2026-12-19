import { apiRequest } from "./apiClient";

const request = apiRequest;

export async function getConnectedDevices() {
  const result = await request("/api/devices");
  return Array.isArray(result) ? result : result?.devices || [];
}

export async function provisionVirtualDevice(payload = {}) {
  return request("/api/devices/provision", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// Backend contract: resolve a pre-registered device by its printed code and optional PIN and link it to this workspace.
export async function connectDevice(deviceCode, pin = "") {
  return request("/api/devices/connect", {
    method: "POST",
    body: JSON.stringify({ deviceCode, pin: pin || null }),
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
