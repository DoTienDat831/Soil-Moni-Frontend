import { useCallback, useEffect, useState } from "react";
import { Check, Clock, Mail, RefreshCw, Search, ShieldCheck, UserX } from "lucide-react";
import { Avatar, Intro } from "../components/Shared";
import { useLanguage } from "../i18n/LanguageContext";
import {
  approveUserAccount,
  getAdminUsers,
  rejectUserAccount,
  updateAdminUserRole,
} from "../services/adminUsers";
import { notifyNotificationsUpdated } from "../services/notifications";
import "../styles/collab.css";

function initialsOf(name) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function Manager() {
  const { t, tx } = useLanguage();
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [emailQuery, setEmailQuery] = useState("");
  const [users, setUsers] = useState([]);
  const [roleDrafts, setRoleDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  let currentUser = null;
  try {
    currentUser = JSON.parse(sessionStorage.getItem("soilMonitorUser") || "null");
  } catch {
    /* ignore */
  }
  const isAdmin = Array.isArray(currentUser?.roles) && currentUser.roles.includes("ADMIN");

  const loadUsers = useCallback(async (signal) => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const list = await getAdminUsers({ email: emailQuery, status: statusFilter, signal });
      setUsers(list);
      setRoleDrafts((prev) => {
        const next = { ...prev };
        for (const u of list) {
          next[u.id] = prev[u.id] || u.roles?.[0] || "STAFF";
        }
        return next;
      });
    } catch (err) {
      if (err?.name !== "AbortError") {
        setError(err.message || tx("Không thể tải danh sách tài khoản.", "Could not load accounts."));
      }
    } finally {
      setLoading(false);
    }
  }, [emailQuery, isAdmin, statusFilter, tx]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void loadUsers(controller.signal);
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadUsers]);

  async function handleApprove(user) {
    const chosenRole = roleDrafts[user.id] || user.roles?.[0] || "STAFF";
    setBusyKey(`approve-${user.id}`);
    setNotice("");
    setError("");
    try {
      await approveUserAccount(user.id, chosenRole);
      setNotice(
        tx(
          `Đã duyệt tài khoản ${user.email} với vai trò ${chosenRole}.`,
          `Approved ${user.email} as ${chosenRole}.`
        )
      );
      notifyNotificationsUpdated();
      await loadUsers();
    } catch (err) {
      setError(err.message || tx("Không thể duyệt tài khoản.", "Could not approve account."));
    } finally {
      setBusyKey("");
    }
  }

  async function handleReject(user) {
    setBusyKey(`reject-${user.id}`);
    setNotice("");
    setError("");
    try {
      await rejectUserAccount(user.id);
      setNotice(tx(`Đã từ chối và xóa vĩnh viễn tài khoản ${user.email} khỏi hệ thống.`, `Rejected and permanently deleted ${user.email} from the system.`));
      notifyNotificationsUpdated();
      await loadUsers();
    } catch (err) {
      setError(err.message || tx("Không thể từ chối tài khoản.", "Could not reject account."));
    } finally {
      setBusyKey("");
    }
  }

  async function handleChangeRole(user, nextRole) {
    setBusyKey(`role-${user.id}`);
    setNotice("");
    setError("");
    try {
      await updateAdminUserRole(user.id, nextRole);
      setRoleDrafts((prev) => ({ ...prev, [user.id]: nextRole }));
      setNotice(tx(`Đã cập nhật vai trò của ${user.email} thành ${nextRole}.`, `Updated ${user.email} role to ${nextRole}.`));
      await loadUsers();
    } catch (err) {
      setError(err.message || tx("Không thể đổi vai trò.", "Could not update role."));
    } finally {
      setBusyKey("");
    }
  }

  if (!isAdmin) {
    return (
      <section className="panel" style={{ padding: 24 }}>
        <div className="directory-empty">
          <strong>{tx("Chỉ tài khoản ADMIN mới có quyền truy cập trang này.", "Only ADMIN accounts can access this page.")}</strong>
        </div>
      </section>
    );
  }

  return (
    <>
      <Intro
        right={`${users.length} ${tx("tài khoản", "accounts")}`}
      />

      {notice && <div className="collab-notice">{notice}</div>}
      {error && <div className="collab-notice collab-notice-error">{error}</div>}

      <section className="panel directory-panel">
        <div className="directory-toolbar" style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "space-between", alignItems: "center" }}>
          <div className="collab-actions-cell">
            {[
              ["PENDING", tx("Chờ duyệt", "Pending")],
              ["APPROVED", tx("Đã duyệt", "Approved")],
              ["ALL", t("common.all")],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`collab-btn ${statusFilter === id ? "collab-btn-primary" : ""}`}
                onClick={() => setStatusFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="collab-actions-cell" style={{ flex: "1 1 280px", maxWidth: 420 }}>
            <label className="directory-search" htmlFor="manager-email-search" style={{ width: "100%" }}>
              <Search size={16} />
              <input
                id="manager-email-search"
                type="search"
                placeholder={tx("Tìm kiếm theo Email...", "Search by Email...")}
                value={emailQuery}
                onChange={(e) => setEmailQuery(e.target.value)}
              />
            </label>
            <button type="button" className="collab-btn" onClick={() => void loadUsers()} disabled={loading} title={t("common.refresh")}>
              <RefreshCw size={14} />
            </button>
          </div>
        </div>

        <div className="directory-table-wrap">
          <table className="directory-table">
            <thead>
              <tr>
                <th>{tx("Người dùng", "User")}</th>
                <th>Email</th>
                <th>{tx("Trạng thái", "Status")}</th>
                <th>{tx("Vai trò", "Role")}</th>
                <th>{tx("Thao tác", "Actions")}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5">
                    <div className="directory-empty"><strong>{t("common.loading")}</strong></div>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="5">
                    <div className="directory-empty">
                      <strong>
                        {emailQuery.trim()
                          ? tx("Không tìm thấy tài khoản nào khớp với email này.", "No accounts match this email.")
                          : statusFilter === "PENDING"
                            ? tx("Không có tài khoản nào đang chờ duyệt.", "No accounts waiting for approval.")
                            : t("common.noData")}
                      </strong>
                    </div>
                  </td>
                </tr>
              ) : (
                users.map((user) => {
                  const isSelf = currentUser?.id === user.id || currentUser?.email === user.email;
                  const currentRole = roleDrafts[user.id] || user.roles?.[0] || "STAFF";
                  return (
                    <tr key={user.id}>
                      <td>
                        <div className="directory-person">
                          <Avatar initials={initialsOf(user.fullName || user.username)} />
                          <div>
                            <strong>{user.fullName || user.username}</strong>
                            <div style={{ fontSize: 11, color: "#768a7d" }}>@{user.username}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          <Mail size={13} color="#6b8073" />
                          {user.email}
                        </span>
                      </td>
                      <td>
                        {user.approved ? (
                          <span className="collab-role-badge collab-role-owner">
                            <ShieldCheck size={12} /> {tx("Đã duyệt", "Approved")}
                          </span>
                        ) : (
                          <span className="collab-role-badge collab-role-collab">
                            <Clock size={12} /> {tx("Chờ duyệt", "Pending")}
                          </span>
                        )}
                      </td>
                      <td>
                        {isSelf ? (
                          <span className="collab-role-badge collab-role-owner">{user.roles?.join(", ") || "ADMIN"}</span>
                        ) : (
                          <select
                            className="collab-select"
                            value={currentRole}
                            disabled={busyKey === `role-${user.id}` || busyKey === `approve-${user.id}`}
                            onChange={(e) => {
                              const nextRole = e.target.value;
                              setRoleDrafts((prev) => ({ ...prev, [user.id]: nextRole }));
                              if (user.approved) {
                                void handleChangeRole(user, nextRole);
                              }
                            }}
                          >
                            <option value="STAFF">STAFF</option>
                            <option value="MANAGER">MANAGER</option>
                            <option value="ADMIN">ADMIN</option>
                          </select>
                        )}
                      </td>
                      <td>
                        {isSelf ? (
                          <span className="collab-role-badge collab-role-viewer">{tx("Bạn", "You")}</span>
                        ) : !user.approved ? (
                          <div className="collab-actions-cell">
                            <button
                              type="button"
                              className="collab-btn collab-btn-primary"
                              disabled={busyKey === `approve-${user.id}` || busyKey === `reject-${user.id}`}
                              onClick={() => void handleApprove(user)}
                            >
                              <Check size={13} /> {tx("Duyệt", "Approve")}
                            </button>
                            <button
                              type="button"
                              className="collab-btn collab-btn-danger"
                              disabled={busyKey === `approve-${user.id}` || busyKey === `reject-${user.id}`}
                              onClick={() => void handleReject(user)}
                            >
                              <UserX size={13} /> {tx("Từ chối", "Reject")}
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: 12, color: "#768a7d" }}>
                            {tx("Đang hoạt động", "Active")}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
