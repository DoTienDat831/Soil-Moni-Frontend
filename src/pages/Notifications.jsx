import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Bell, Check, CheckCheck, Clock, ShieldCheck, UserCheck, UserPlus, UserX, Sprout } from "lucide-react";
import { Intro } from "../components/Shared";
import { useLanguage } from "../i18n/LanguageContext";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notifyNotificationsUpdated,
} from "../services/notifications";
import { acceptCollaboratorRequest, declineCollaboratorRequest } from "../services/users";
import "../styles/collab.css";

function formatTime(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function renderIcon(type) {
  if (type === "COLLAB_INVITE" || type === "COLLAB_INVITE_SENT") return <UserPlus size={17} />;
  if (type === "COLLAB_ACCEPTED") return <UserCheck size={17} />;
  if (type === "COLLAB_DECLINED") return <UserX size={17} />;
  if (type === "GARDEN_MEMBER_ADDED") return <Sprout size={17} />;
  if (type === "ACCOUNT_APPROVAL_REQUEST") return <ShieldCheck size={17} />;
  return <Bell size={17} />;
}

export default function Notifications() {
  const { tx } = useLanguage();
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getNotifications(80);
      setItems(data?.items || []);
      setUnreadCount(Number(data?.unreadCount || 0));
    } catch (err) {
      setError(err.message || tx("Không thể tải thông báo.", "Could not load notifications."));
    } finally {
      setLoading(false);
    }
  }, [tx]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  async function handleMarkRead(item) {
    if (item.read) return;
    try {
      await markNotificationRead(item.notificationId);
      notifyNotificationsUpdated();
      await loadNotifications();
    } catch {
      /* ignore */
    }
  }

  async function handleMarkAllRead() {
    setError("");
    try {
      await markAllNotificationsRead();
      notifyNotificationsUpdated();
      await loadNotifications();
    } catch (err) {
      setError(err.message || tx("Không thể đánh dấu đã đọc.", "Could not mark all as read."));
    }
  }

  async function handleRespond(item, accept) {
    if (!item.referenceId) return;
    setBusyId(item.notificationId);
    setNotice("");
    setError("");
    try {
      if (accept) {
        await acceptCollaboratorRequest(item.referenceId);
        setNotice(tx("Đã chấp nhận lời mời cộng tác. Hai bên đã nhận được thông báo xác nhận.", "Collaborator request accepted. Both sides have been notified."));
      } else {
        await declineCollaboratorRequest(item.referenceId);
        setNotice(tx("Đã từ chối lời mời cộng tác.", "Collaborator request declined."));
      }
      notifyNotificationsUpdated();
      await loadNotifications();
    } catch (err) {
      setError(err.message || tx("Không thể xử lý lời mời.", "Could not process request."));
    } finally {
      setBusyId("");
    }
  }

  const filtered = items.filter((item) => {
    if (filter === "UNREAD") return !item.read;
    if (filter === "INVITES") return item.type === "COLLAB_INVITE" || item.type === "COLLAB_INVITE_SENT";
    return true;
  });

  return (
    <>
      <Intro
        right={
          unreadCount > 0 ? (
            <button type="button" className="collab-btn" onClick={handleMarkAllRead}>
              <CheckCheck size={15} /> {tx("Đánh dấu tất cả đã đọc", "Mark all as read")}
            </button>
          ) : null
        }
      />

      {notice && <div className="collab-notice">{notice}</div>}
      {error && <div className="collab-notice collab-notice-error">{error}</div>}

      <section className="panel" style={{ padding: 18 }}>
        <div className="collab-head">
          <div className="collab-actions-cell">
            {[
              ["ALL", tx(`Tất cả (${items.length})`, `All (${items.length})`)],
              ["UNREAD", tx(`Chưa đọc (${unreadCount})`, `Unread (${unreadCount})`)],
              ["INVITES", tx("Lời mời Collab", "Collab Invites")],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`collab-btn ${filter === key ? "collab-btn-primary" : ""}`}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="directory-empty">
            <strong>{tx("Đang tải thông báo...", "Loading notifications...")}</strong>
          </div>
        ) : filtered.length === 0 ? (
          <div className="directory-empty">
            <strong>{tx("Chưa có thông báo nào", "No notifications yet")}</strong>
          </div>
        ) : (
          <div className="notif-list">
            {filtered.map((item) => {
              const isActionableInvite = item.type === "COLLAB_INVITE" && item.actionStatus === "PENDING" && item.referenceId;
              return (
                <article
                  key={item.notificationId}
                  className={`notif-card ${item.read ? "" : "notif-unread"}`}
                  onClick={() => void handleMarkRead(item)}
                >
                  <div className="notif-icon">{renderIcon(item.type)}</div>
                  <div className="notif-body">
                    <div className="notif-top">
                      <strong>{item.title}</strong>
                      <span className="notif-time">
                        <Clock size={12} /> {formatTime(item.createdAt)}
                      </span>
                    </div>
                    <p>{item.message}</p>

                    {isActionableInvite && (
                      <div className="collab-actions-cell" style={{ marginTop: 10 }} onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="collab-btn collab-btn-primary"
                          disabled={busyId === item.notificationId}
                          onClick={() => handleRespond(item, true)}
                        >
                          <Check size={14} /> {tx("Chấp nhận", "Accept")}
                        </button>
                        <button
                          type="button"
                          className="collab-btn collab-btn-danger"
                          disabled={busyId === item.notificationId}
                          onClick={() => handleRespond(item, false)}
                        >
                          <UserX size={14} /> {tx("Từ chối", "Decline")}
                        </button>
                      </div>
                    )}

                    {item.type === "ACCOUNT_APPROVAL_REQUEST" && (
                      <div className="collab-actions-cell" style={{ marginTop: 10 }} onClick={(e) => e.stopPropagation()}>
                        {item.actionStatus === "APPROVED" ? (
                          <span className="collab-role-badge collab-role-owner">
                            <Check size={12} /> {tx("Đã duyệt", "Approved")}
                          </span>
                        ) : (
                          <Link className="collab-btn collab-btn-primary" to="/manager" style={{ textDecoration: "none" }}>
                            <ShieldCheck size={14} /> {tx("Mở tab Manager để duyệt", "Open Manager tab")}
                          </Link>
                        )}
                      </div>
                    )}

                    {item.type === "COLLAB_INVITE" && item.actionStatus !== "PENDING" && (
                      <span
                        className={`collab-role-badge ${
                          item.actionStatus === "ACCEPTED" ? "collab-role-owner" : "collab-role-viewer"
                        }`}
                        style={{ marginTop: 8 }}
                      >
                        {item.actionStatus === "ACCEPTED"
                          ? tx("Đã chấp nhận", "Accepted")
                          : tx("Đã từ chối", "Declined")}
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
