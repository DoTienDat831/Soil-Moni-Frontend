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

export async function getExperiments(siteId) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/experiments`);
}

export async function createExperiment(siteId, payload) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/experiments`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateExperiment(experimentId, payload) {
  return request(`/api/experiments/${encodeURIComponent(experimentId)}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteExperiment(experimentId) {
  return request(`/api/experiments/${encodeURIComponent(experimentId)}`, {
    method: "DELETE",
  });
}

export async function createTreatment(experimentId, payload) {
  return request(`/api/experiments/${encodeURIComponent(experimentId)}/treatments`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateTreatment(treatmentId, payload) {
  return request(`/api/experiments/treatments/${encodeURIComponent(treatmentId)}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteTreatment(treatmentId) {
  return request(`/api/experiments/treatments/${encodeURIComponent(treatmentId)}`, {
    method: "DELETE",
  });
}

export async function assignTreatmentApplication(experimentId, payload) {
  return request(`/api/experiments/${encodeURIComponent(experimentId)}/applications`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function removeTreatmentApplication(experimentId, plotId) {
  return request(
    `/api/experiments/${encodeURIComponent(experimentId)}/applications/${encodeURIComponent(plotId)}`,
    { method: "DELETE" }
  );
}

export async function createGrowthStage(experimentId, payload) {
  return request(`/api/experiments/${encodeURIComponent(experimentId)}/growth-stages`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateGrowthStage(stageId, payload) {
  return request(`/api/experiments/growth-stages/${encodeURIComponent(stageId)}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function deleteGrowthStage(stageId) {
  return request(`/api/experiments/growth-stages/${encodeURIComponent(stageId)}`, {
    method: "DELETE",
  });
}
