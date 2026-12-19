import { apiRequest } from "./apiClient";

const request = (path, options) => apiRequest(`/api/messages${path}`, options);

export async function getOrgContacts() {
  const body = await request("/contacts", { method: "GET" });
  return Array.isArray(body) ? body : [];
}

export async function getConversation(peerUserId) {
  const body = await request(`/conversations/${encodeURIComponent(peerUserId)}`, { method: "GET" });
  return Array.isArray(body) ? body : [];
}

export async function sendDirectMessage(recipientId, content) {
  return request("", {
    method: "POST",
    body: JSON.stringify({ recipientId, content }),
  });
}

export async function getUnreadMessageCount() {
  const body = await request("/unread-count", { method: "GET", silentAuth: true });
  return Number(body?.count || 0);
}

export function notifyMessagesUpdated() {
  window.dispatchEvent(new Event("soil-monitor:messages-updated"));
}
