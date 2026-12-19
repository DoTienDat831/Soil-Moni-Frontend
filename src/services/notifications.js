import { apiRequest } from "./apiClient";

const request = (path, options) => apiRequest(`/api/notifications${path}`, options);

export async function getNotifications(limit = 50) {
  return request(`?limit=${encodeURIComponent(limit)}`, { method: "GET", silentAuth: true });
}

export async function getUnreadNotificationCount() {
  const res = await request("/unread-count", { method: "GET", silentAuth: true });
  return Number(res?.unreadCount || 0);
}

export async function markNotificationRead(notificationId) {
  return request(`/${encodeURIComponent(notificationId)}/read`, { method: "PATCH" });
}

export async function markAllNotificationsRead() {
  await request("/read-all", { method: "POST" });
}

export function notifyNotificationsUpdated() {
  window.dispatchEvent(new Event("soil-monitor:notifications-updated"));
}
