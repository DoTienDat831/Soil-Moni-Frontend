import Icon from "../components/Icon";
import { Avatar } from "../components/Shared";
import { useLanguage } from "../i18n/LanguageContext";
import "../styles/profile.css";

function readUser() {
  try {
    return JSON.parse(sessionStorage.getItem("soilMonitorUser") || "null");
  } catch {
    return null;
  }
}

export default function Profile() {
  const { t, tx } = useLanguage();
  const user = readUser();
  const name = user?.fullName?.trim() || user?.username?.trim() || t("common.account");
  const initials = name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const rolesLabel = Array.isArray(user?.roles) && user.roles.length > 0 ? user.roles.join(", ") : "STAFF";
  const details = [
    { label: tx("Họ và tên", "Full name"), value: user?.fullName || "—", icon: "user" },
    { label: tx("Tên đăng nhập", "Username"), value: user?.username || "—", icon: "user" },
    { label: "Email", value: user?.email || "—", icon: "mail" },
    { label: tx("Vai trò", "Role"), value: rolesLabel, icon: "sprout" },
  ];

  return (
    <div className="profile-page-grid">
        <section className="panel profile-summary-card">
          <div className="profile-summary-avatar"><Avatar initials={initials} size="large" /></div>
          <div className="profile-summary-copy">
            <h2>{name}</h2>
            <p>{user?.email || "—"}</p>
          </div>
          <span className="profile-account-status"><i />{rolesLabel}</span>
        </section>

        <section className="panel profile-details-card">
          <div className="profile-section-heading">
            <h3>{tx("Thông tin tài khoản", "Account details")}</h3>
            <Icon name="user" size={20} />
          </div>
          <div className="profile-details-list">
            {details.map((detail) => (
              <div className="profile-detail-row" key={detail.label}>
                <span className="profile-detail-icon"><Icon name={detail.icon} size={17} /></span>
                <div><span>{detail.label}</span><strong>{detail.value}</strong></div>
              </div>
            ))}
          </div>
        </section>
      </div>
  );
}
