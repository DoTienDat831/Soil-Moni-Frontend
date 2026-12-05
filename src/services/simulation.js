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

export async function getSimulationState(siteId) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/simulation/state`);
}

export async function advanceSimulation(siteId, hours, stepHours = null) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/simulation/advance`, {
    method: "POST",
    body: JSON.stringify({ hours, stepHours }),
  });
}

export async function applySimulationAction(siteId, action) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/simulation/action`, {
    method: "POST",
    body: JSON.stringify({ action }),
  });
}

export async function resetSimulation(siteId) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/simulation/reset`, {
    method: "POST",
  });
}
