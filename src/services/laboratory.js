import { apiRequest } from "./apiClient";

const request = apiRequest;

export async function getLabOverview(siteId) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/lab/overview`);
}

export async function getLabMethods(siteId) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/lab/methods`);
}

export async function createLabMethod(siteId, payload) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/lab/methods`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteLabMethod(methodId) {
  return request(`/api/lab/methods/${encodeURIComponent(methodId)}`, {
    method: "DELETE",
  });
}

export async function getLabSamples(siteId, { status = null, plotId = null } = {}) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (plotId) params.set("plotId", plotId);
  const qs = params.toString() ? `?${params.toString()}` : "";
  return request(`/api/sites/${encodeURIComponent(siteId)}/lab/samples${qs}`);
}

export async function createLabSample(siteId, payload) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/lab/samples`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteLabSample(sampleId) {
  return request(`/api/lab/samples/${encodeURIComponent(sampleId)}`, {
    method: "DELETE",
  });
}

export async function upsertLabResult(sampleId, payload) {
  return request(`/api/lab/samples/${encodeURIComponent(sampleId)}/result`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function getLabComparison(sampleId) {
  return request(`/api/lab/samples/${encodeURIComponent(sampleId)}/comparison`);
}
