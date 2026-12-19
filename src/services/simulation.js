import { apiRequest } from "./apiClient";

const request = apiRequest;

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
