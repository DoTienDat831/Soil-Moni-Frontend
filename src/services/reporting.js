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

export async function getReportingSummary(siteId, experimentId = null, treatmentId = null) {
  const params = new URLSearchParams();
  if (experimentId) params.set("experimentId", experimentId);
  if (treatmentId) params.set("treatmentId", treatmentId);
  const qs = params.toString() ? `?${params.toString()}` : "";
  return request(`/api/sites/${encodeURIComponent(siteId)}/reporting/summary${qs}`);
}

export async function getEconomicResults(experimentId) {
  return request(`/api/experiments/${encodeURIComponent(experimentId)}/economic-results`);
}

export async function upsertEconomicResult(experimentId, payload) {
  return request(`/api/experiments/${encodeURIComponent(experimentId)}/economic-results`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function getReports(siteId, category = null) {
  const qs = category ? `?category=${encodeURIComponent(category)}` : "";
  return request(`/api/sites/${encodeURIComponent(siteId)}/reports${qs}`);
}

export async function generateReport(siteId, payload) {
  return request(`/api/sites/${encodeURIComponent(siteId)}/reports`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteReport(reportId) {
  return request(`/api/reports/${encodeURIComponent(reportId)}`, {
    method: "DELETE",
  });
}

export async function downloadReportFile(report) {
  const token = getAccessToken();
  const response = await fetch(`/api/reports/${encodeURIComponent(report.reportId)}/download`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (response.status === 401) {
    clearAuth();
    if (window.location.pathname !== "/login") window.location.replace("/login");
    throw new Error("Phiên đăng nhập đã hết hạn.");
  }
  if (!response.ok) throw new Error(`Download failed (${response.status})`);

  if (report.format === "PDF") {
    const html = await response.text();
    const win = window.open("", "_blank");
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      win.setTimeout(() => win.print(), 250);
      return;
    }
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${report.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.${report.format === "EXCEL" ? "csv" : "html"}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
