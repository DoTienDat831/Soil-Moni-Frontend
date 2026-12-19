import { useState } from "react";
import { useNavigate } from "react-router";
import Icon from "./Icon";
import { Avatar, StatusPill } from "./Shared";
import { clearAuth } from "../services/auth";
import { useLanguage } from "../i18n/LanguageContext";

export default function Header({ title }) {
  const [accountOpen, setAccountOpen] = useState(false);
  const navigate = useNavigate();
  const { t } = useLanguage();
  let user = null;
  try { user = JSON.parse(sessionStorage.getItem("soilMonitorUser") || "null"); } catch { /* ignore */ }
  const name = user?.fullName || user?.username || t("common.account");
  const initials = name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

  function signOut() {
    clearAuth();
    navigate("/login", { replace: true });
  }

  return (
    <header className="topbar">
      <div>
        <h1>{title}</h1>
      </div>

      <div className="topbar-actions">
        <StatusPill />
        <span className="topbar-divider" />
        <button
          type="button"
          className="icon-button"
          aria-label={t("common.notifications")}
          onClick={() => navigate("/notifications")}
        >
          <Icon name="bell" size={20} />
        </button>
        <div className="account-menu-wrap">
          <button
            className="account-avatar-button"
            type="button"
            aria-label={t("common.account")}
            aria-expanded={accountOpen}
            onClick={() => setAccountOpen((open) => !open)}
          >
            <Avatar initials={initials} />
          </button>
          {accountOpen && (
            <div className="account-menu" role="menu">
              <div className="account-menu-name">{name}</div>
              <button type="button" role="menuitem" onClick={signOut}>
                <Icon name="logout" size={16} />{t("common.signOut")}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
