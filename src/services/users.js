import { apiRequest } from "./apiClient";

const request = (path, options) => apiRequest(`/api/users${path}`, options);

export async function getCurrentUserProfile() {
  return request("/me", { method: "GET", silentAuth: true });
}

export async function updateCurrentUserProfile(fullName) {
  return request("/me", {
    method: "PATCH",
    body: JSON.stringify({ fullName }),
  });
}

export async function deleteCurrentUserAccount() {
  await request("/me", { method: "DELETE" });
}

export async function getCollaborators() {
  const body = await request("/collaborators", { method: "GET", silentAuth: true });
  return Array.isArray(body) ? body : [];
}

export async function getPendingCollaboratorRequests() {
  const body = await request("/collaborators/pending", { method: "GET", silentAuth: true });
  return Array.isArray(body) ? body : [];
}

export async function addCollaborator(userId) {
  return request("/collaborators", {
    method: "POST",
    body: JSON.stringify({ userId }),
  });
}

export async function acceptCollaboratorRequest(requestId) {
  return request(`/collaborators/requests/${encodeURIComponent(requestId)}/accept`, {
    method: "POST",
  });
}

export async function declineCollaboratorRequest(requestId) {
  return request(`/collaborators/requests/${encodeURIComponent(requestId)}/decline`, {
    method: "POST",
  });
}

export async function removeCollaborator(userId) {
  await request(`/collaborators/${encodeURIComponent(userId)}`, { method: "DELETE" });
}
