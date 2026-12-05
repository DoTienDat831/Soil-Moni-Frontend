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

export async function getDataAuditLogs(siteId, q = "", filter = "") {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (filter && filter !== "All events") params.set("filter", filter);
  const qs = params.toString() ? `?${params.toString()}` : "";
  return request(`/api/sites/${encodeURIComponent(siteId)}/data-audit${qs}`);
}

export async function exportAuditLogCsv(siteId) {
  const token = getAccessToken();
  const response = await fetch(`/api/sites/${encodeURIComponent(siteId)}/data-audit/export`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) throw new Error(`Export failed (${response.status})`);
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
