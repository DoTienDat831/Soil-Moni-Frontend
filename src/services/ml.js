import { apiRequest } from "./apiClient";

const request = apiRequest;

export async function getEmbeddedMlOverview(siteId, taskType = "", limit = 50) {
  const params = new URLSearchParams();
  if (taskType) params.set("taskType", taskType);
  params.set("limit", String(limit));
  return request(`/api/sites/${encodeURIComponent(siteId)}/ml/overview?${params.toString()}`);
}

export async function runSiteInference(siteId, payload = {}) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/ml/infer`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function runCustomOnnxInference(siteId, payload) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/ml/infer/custom`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateModelVersionStatus(siteId, versionId, status) {
  return request(
    `/api/sites/${encodeURIComponent(siteId)}/ml/versions/${encodeURIComponent(versionId)}/status?status=${encodeURIComponent(status)}`,
    { method: "PATCH" }
  );
}
