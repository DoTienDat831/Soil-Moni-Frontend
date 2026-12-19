import { clearAuth, getAccessToken } from "./auth";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export function resolveApiUrl(path) {
  if (!path) return API_BASE || "/api";
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${normalized}`;
}

export async function apiRequest(path, options = {}) {
  const { silentAuth = false, rawResponse = false, headers: customHeaders, ...fetchOptions } = options;
  const token = getAccessToken();
  const isFormData = typeof FormData !== "undefined" && fetchOptions.body instanceof FormData;

  const response = await fetch(resolveApiUrl(path), {
    ...fetchOptions,
    headers: {
      ...(!isFormData ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...customHeaders,
    },
  });

  if (response.status === 401) {
    if (!silentAuth) {
      clearAuth();
      if (window.location.pathname !== "/login") {
        window.location.replace("/login");
      }
    }
    throw new Error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  }

  if (rawResponse) {
    if (!response.ok) {
      throw new Error(`Yêu cầu thất bại (${response.status})`);
    }
    return response;
  }

  const body = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(body?.message || body?.detail || `Yêu cầu thất bại (${response.status})`);
  }
  return body;
}
