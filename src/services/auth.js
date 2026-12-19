const TOKEN_KEY = "soilMonitorAccessToken";
const USER_KEY = "soilMonitorUser";
const API_ORIGIN = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");
const API_BASE = `${API_ORIGIN}/api`;

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const body = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.message || body?.detail || `Request failed (${response.status})`);
  return body;
}

export function getAccessToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function hasValidSession() {
  const token = getAccessToken();
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded));
    if (typeof payload?.exp === "number" && payload.exp * 1000 <= Date.now()) {
      clearAuth();
      return false;
    }
    return true;
  } catch {
    clearAuth();
    return false;
  }
}

export function saveAuth(accessToken, user) {
  sessionStorage.setItem(TOKEN_KEY, accessToken);
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuth() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
  sessionStorage.removeItem("soilMonitorActiveGarden");
}

export function saveUser(user) {
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

export async function login(credentials) {
  const result = await request("/auth/login", { method: "POST", body: JSON.stringify(credentials) });
  saveAuth(result.accessToken, result.user);
  return result.user;
}

export async function registerAccount(details) {
  return request("/auth/register", { method: "POST", body: JSON.stringify(details) });
}
