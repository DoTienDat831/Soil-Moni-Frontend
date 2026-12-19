import { apiRequest } from "./apiClient";

const request = (path, options) => apiRequest(`/api/admin/users${path}`, options);

export async function getAdminUsers({ email = "", status = "PENDING", signal } = {}) {
  const params = new URLSearchParams();
  if (email.trim()) params.set("email", email.trim());
  if (status) params.set("status", status);
  const body = await request(`?${params.toString()}`, { method: "GET", signal });
  return Array.isArray(body) ? body : [];
}

export async function approveUserAccount(userId, role = "STAFF") {
  return request(`/${encodeURIComponent(userId)}/approve`, {
    method: "POST",
    body: JSON.stringify({ role }),
  });
}

export async function updateAdminUserRole(userId, role) {
  return request(`/${encodeURIComponent(userId)}/role`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
}

export async function rejectUserAccount(userId) {
  await request(`/${encodeURIComponent(userId)}`, { method: "DELETE" });
}
