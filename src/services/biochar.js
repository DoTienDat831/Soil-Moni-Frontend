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
