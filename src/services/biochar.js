import { apiRequest } from "./apiClient";

const request = apiRequest;

// 1. Feedstock
export async function getFeedstockBatches(siteId) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/feedstock-batches`);
}

export async function createFeedstockBatch(siteId, payload) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/feedstock-batches`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteFeedstockBatch(feedstockId) {
  return request(`/api/feedstock-batches/${encodeURIComponent(feedstockId)}`, {
    method: "DELETE",
  });
}

// 2. Biochar (Pyrolysis)
export async function getBiocharBatches(siteId, status = null) {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return request(`/api/sites/${encodeURIComponent(siteId)}/biochar-batches${query}`);
}

export async function createBiocharBatch(siteId, payload) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/biochar-batches`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateBiocharBatch(biocharId, payload) {
  return request(`/api/biochar-batches/${encodeURIComponent(biocharId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteBiocharBatch(biocharId) {
  return request(`/api/biochar-batches/${encodeURIComponent(biocharId)}`, {
    method: "DELETE",
  });
}

// 3. Enrichment
export async function getEnrichmentBatches(siteId, status = null) {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return request(`/api/sites/${encodeURIComponent(siteId)}/enrichment-batches${query}`);
}

export async function createEnrichmentBatch(siteId, payload) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/enrichment-batches`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateEnrichmentStatus(enrichmentId, status) {
  return request(`/api/enrichment-batches/${encodeURIComponent(enrichmentId)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function deleteEnrichmentBatch(enrichmentId) {
  return request(`/api/enrichment-batches/${encodeURIComponent(enrichmentId)}`, {
    method: "DELETE",
  });
}

// 4. Enrichment Results (QC)
export async function getEnrichmentResults(enrichmentId) {
  return request(`/api/enrichment-batches/${encodeURIComponent(enrichmentId)}/results`);
}

export async function addEnrichmentResult(enrichmentId, payload) {
  return request(`/api/enrichment-batches/${encodeURIComponent(enrichmentId)}/results`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
