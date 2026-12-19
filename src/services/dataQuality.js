import { apiRequest } from "./apiClient";

const request = apiRequest;

export async function getDataQualityOverview(siteId, days = 7) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/data-quality/overview?days=${days}`);
}

export async function runDataQualityCheck(siteId) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/data-quality/run`, {
    method: "POST",
  });
}

export async function getQualityRules(siteId) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/quality-rules`);
}

export async function createQualityRule(siteId, payload) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/quality-rules`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateQualityRule(ruleId, payload) {
  return request(`/api/quality-rules/${encodeURIComponent(ruleId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteQualityRule(ruleId) {
  return request(`/api/quality-rules/${encodeURIComponent(ruleId)}`, {
    method: "DELETE",
  });
}

export async function getDataIssues(siteId, status = null) {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  return request(`/api/sites/${encodeURIComponent(siteId)}/data-issues${qs}`);
}

export async function resolveDataIssue(issueId, payload) {
  return request(`/api/data-issues/${encodeURIComponent(issueId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function resolveAllDataIssues(siteId, payload) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/data-issues/resolve-all`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getDataAuditLogs(siteId, q = "", filter = "") {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (filter && filter !== "All events") params.set("filter", filter);
  const qs = params.toString() ? `?${params.toString()}` : "";
  return request(`/api/sites/${encodeURIComponent(siteId)}/data-audit${qs}`);
}

export async function exportAuditLogCsv(siteId) {
  const response = await apiRequest(`/api/sites/${encodeURIComponent(siteId)}/data-audit/export`, {
    rawResponse: true,
  });
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "data-audit-log.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
