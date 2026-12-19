import { apiRequest } from "./apiClient";

const request = apiRequest;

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

function sanitizeReportHtml(rawHtml) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, "text/html");
  doc.querySelectorAll("script, iframe, object, embed, base, form").forEach((el) => el.remove());
  doc.querySelectorAll("*").forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim().toLowerCase();
      if (name.startsWith("on") || val.startsWith("javascript:") || val.startsWith("data:text/html")) {
        el.removeAttribute(attr.name);
      }
    }
  });
  return `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`;
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadReportFile(report) {
  const response = await apiRequest(`/api/reports/${encodeURIComponent(report.reportId)}/download`, {
    rawResponse: true,
  });

  const safeTitle = (report.title || "report").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "report";

  if (report.format === "PDF") {
    const rawHtml = await response.text();
    const safeHtml = sanitizeReportHtml(rawHtml);
    const htmlBlob = new Blob([safeHtml], { type: "text/html;charset=utf-8" });

    // Print via a sandboxed hidden iframe (no allow-scripts => XSS-safe, immune to popup blockers)
    const iframe = document.createElement("iframe");
    iframe.setAttribute("sandbox", "allow-same-origin allow-modals");
    iframe.style.position = "fixed";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.style.visibility = "hidden";
    const blobUrl = URL.createObjectURL(htmlBlob);

    const cleanup = () => {
      iframe.remove();
      URL.revokeObjectURL(blobUrl);
    };

    iframe.onload = () => {
      try {
        const win = iframe.contentWindow;
        if (!win) {
          cleanup();
          triggerBlobDownload(htmlBlob, `${safeTitle}.html`);
          return;
        }
        win.onafterprint = cleanup;
        win.focus();
        win.print();
        window.setTimeout(cleanup, 60000);
      } catch {
        cleanup();
        triggerBlobDownload(htmlBlob, `${safeTitle}.html`);
      }
    };
    iframe.onerror = () => {
      cleanup();
      triggerBlobDownload(htmlBlob, `${safeTitle}.html`);
    };
    iframe.src = blobUrl;
    document.body.appendChild(iframe);
    return;
  }

  const blob = await response.blob();
  triggerBlobDownload(blob, `${safeTitle}.${report.format === "EXCEL" ? "csv" : "html"}`);
}
