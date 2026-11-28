import Icon from "../components/Icon";
import { Avatar, Intro, PageFooter } from "../components/Shared";
import "../styles/profile.css";

function readUser() {
  try {
    return JSON.parse(sessionStorage.getItem("soilMonitorUser") || "null");
  } catch {
    return null;
  }
}

export default function Profile() {
  const user = readUser();
  const name = user?.fullName?.trim() || user?.username?.trim() || "Người dùng";
  const initials = name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const planNames = { FREE: "Free Plan", INDIVIDUAL: "Individual", SMALL: "Small", ENTERPRISE: "Enterprise" };
  const planName = planNames[String(user?.plan || "FREE").toUpperCase()] || "Free Plan";
  const details = [
    { label: "Họ và tên", value: user?.fullName || "Chưa cập nhật", icon: "user" },
    { label: "Tên đăng nhập", value: user?.username || "Chưa cập nhật", icon: "user" },
    { label: "Email", value: user?.email || "Chưa cập nhật", icon: "mail" },
    { label: "Gói hiện tại", value: planName, icon: "sprout" },
  ];

  return (
    <>
      <Intro title="Thông tin hồ sơ" subtitle="Thông tin tài khoản đang đăng nhập vào Soil Monitor." right={<><Icon name="shield" size={16} />Tài khoản cá nhân</>} />
      <div className="profile-page-grid">
        <section className="panel profile-summary-card">
          <div className="profile-summary-avatar"><Avatar initials={initials} size="large" /></div>
          <div className="profile-summary-copy">
            <span className="profile-eyebrow">HỒ SƠ NGƯỜI DÙNG</span>
            <h2>{name}</h2>
            <p>{user?.email || "Chưa cập nhật email"}</p>
          </div>
          <span className="profile-account-status"><i />{planName}</span>
        </section>

        <section className="panel profile-details-card">
          <div className="profile-section-heading">
            <div><span className="profile-eyebrow">TÀI KHOẢN</span><h3>Chi tiết người dùng</h3></div>
            <Icon name="user" size={21} />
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

        <section className="panel profile-session-card">
          <span className="profile-session-icon"><Icon name="lock" size={18} /></span>
          <div><strong>Thông tin lấy từ phiên đăng nhập</strong><p>Hồ sơ này hiển thị dữ liệu tài khoản frontend nhận được khi bạn đăng nhập.</p></div>
        </section>
      </div>
      <PageFooter />
    </>
  );
}
