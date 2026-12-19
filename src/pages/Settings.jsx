import { useState } from "react";
import { useNavigate } from "react-router";
import { Globe, Trash2 } from "lucide-react";
import Icon from "../components/Icon";
import { Avatar, Toggle } from "../components/Shared";
import useSettings from "../hooks/useSettings";
import { useLanguage } from "../i18n/LanguageContext";
import { clearAuth } from "../services/auth";
import { deleteCurrentUserAccount } from "../services/users";

export default function Settings() {
  const {
    user,
    push, setPush,
    email, setEmail,
    unit, setUnit,
    frequency, setFrequency,
    editing, startEdit, cancelEdit,
    name, setName,
    saving, notice, error, saveName,
  } = useSettings();
  const { lang, setLang, t, tx } = useLanguage();
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const userEmail = user?.email || "—";
  const displayName = editing ? name : (user?.fullName || user?.username || t("common.account"));
  const initials = displayName.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase() || "U";
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const canDeleteSelf = !roles.includes("ADMIN") && (roles.includes("STAFF") || roles.includes("MANAGER") || roles.length === 0);

  async function handleDeleteAccount() {
    setDeletingAccount(true);
    setDeleteError("");
    try {
      await deleteCurrentUserAccount();
      clearAuth();
      navigate("/login", { replace: true });
    } catch (err) {
      setDeleteError(err.message || tx("Không thể xóa tài khoản.", "Could not delete account."));
      setDeletingAccount(false);
    }
  }

  return (
    <>
      <div className="settings-grid">
        <section className="panel settings-card language-card">
          <div className="settings-card-head">
            <div><h3>{t("common.language")}</h3></div>
            <Globe size={20} />
          </div>
          <div className="unit-row">
            <div><strong>{tx("Ngôn ngữ hiển thị", "Display language")}</strong></div>
            <div className="segmented" role="group" aria-label={t("common.language")}>
              <button
                type="button"
                className={lang === "vi" ? "selected" : ""}
                onClick={() => setLang("vi")}
              >
                Tiếng Việt
              </button>
              <button
                type="button"
                className={lang === "en" ? "selected" : ""}
                onClick={() => setLang("en")}
              >
                English
              </button>
            </div>
          </div>
        </section>

        <section className="panel settings-card profile-card">
          <div className="settings-card-head">
            <div><h3>{tx("Tài khoản", "Account")}</h3></div>
            <Icon name="user" size={20} />
          </div>
          <div className="profile-main">
            <Avatar initials={initials} size="large" />
            <div className="profile-copy">
              {editing ? (
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-label={tx("Tên hiển thị", "Display name")}
                  disabled={saving}
                />
              ) : (
                <strong>{displayName}</strong>
              )}
              <span>{userEmail}</span>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              {editing && (
                <button type="button" className="outline-button" onClick={cancelEdit} disabled={saving}>
                  {t("common.cancel")}
                </button>
              )}
              <button
                type="button"
                className="outline-button"
                disabled={saving}
                onClick={() => (editing ? void saveName() : startEdit())}
              >
                {editing ? (saving ? t("common.saving") : t("common.save")) : t("common.edit")}
              </button>
            </div>
          </div>
          {notice && <p className="inline-notice">{notice}</p>}
          {error && <p className="garden-api-error" role="alert" style={{ marginTop: 10 }}>{error}</p>}
        </section>

        <section className="panel settings-card notifications-card">
          <div className="settings-card-head">
            <div><h3>{t("common.notifications")}</h3></div>
            <Icon name="bell" size={20} />
          </div>
          <div className="setting-row">
            <div><strong>{tx("Thông báo đẩy", "Push Notifications")}</strong></div>
            <Toggle checked={push} onChange={setPush} label={tx("Thông báo đẩy", "Push Notifications")} />
          </div>
          <div className="setting-row">
            <div><strong>{tx("Cảnh báo qua Email", "Email Alerts")}</strong></div>
            <Toggle checked={email} onChange={setEmail} label={tx("Cảnh báo qua Email", "Email Alerts")} />
          </div>
        </section>

        <section className="panel settings-card units-card">
          <div className="settings-card-head">
            <div><h3>{tx("Đơn vị & đồng bộ", "Units & Sync")}</h3></div>
            <Icon name="ruler" size={20} />
          </div>
          <div className="unit-row">
            <div><strong>{tx("Nhiệt độ", "Temperature")}</strong></div>
            <div className="segmented">
              {["°C", "°F"].map((u) => (
                <button key={u} type="button" className={unit === u ? "selected" : ""} onClick={() => setUnit(u)}>
                  {u}
                </button>
              ))}
            </div>
          </div>
          <div className="sync-row">
            <div><strong>{tx("Tần suất đồng bộ", "Sync Frequency")}</strong></div>
            <select value={frequency} onChange={(e) => setFrequency(e.target.value)}>
              <option value="2 mins">{tx("2 phút", "2 mins")}</option>
              <option value="5 mins">{tx("5 phút", "5 mins")}</option>
              <option value="15 mins">{tx("15 phút", "15 mins")}</option>
              <option value="1 hour">{tx("1 giờ", "1 hour")}</option>
            </select>
          </div>
        </section>

        {canDeleteSelf && (
          <section className="panel settings-card" style={{ borderColor: "#f0c7c7" }}>
            <div className="settings-card-head">
              <div><h3 style={{ color: "#a63232" }}>{tx("Xóa tài khoản", "Delete account")}</h3></div>
              <Trash2 size={20} color="#a63232" />
            </div>
            <p style={{ margin: "0 0 14px", fontSize: 12, color: "#6e7f74", lineHeight: 1.6 }}>
              {tx(
                "Hành động này sẽ xóa vĩnh viễn tài khoản của bạn cùng các dữ liệu liên quan khỏi hệ thống và không thể hoàn tác.",
                "This action permanently deletes your account and associated data from the system and cannot be undone."
              )}
            </p>
            {deleteError && <p className="garden-api-error" role="alert" style={{ marginBottom: 10 }}>{deleteError}</p>}
            {!confirmDelete ? (
              <button
                type="button"
                className="garden-delete-button"
                onClick={() => setConfirmDelete(true)}
                disabled={deletingAccount}
              >
                <Trash2 size={15} /> {tx("Xóa tài khoản", "Delete account")}
              </button>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                <button
                  type="button"
                  className="garden-delete-button"
                  onClick={() => void handleDeleteAccount()}
                  disabled={deletingAccount}
                >
                  <Trash2 size={15} /> {deletingAccount ? t("common.deleting") : tx("Xác nhận xóa vĩnh viễn", "Confirm permanent delete")}
                </button>
                <button
                  type="button"
                  className="outline-button"
                  onClick={() => { setConfirmDelete(false); setDeleteError(""); }}
                  disabled={deletingAccount}
                >
                  {t("common.cancel")}
                </button>
              </div>
            )}
          </section>
        )}
      </div>
    </>
  );
}
