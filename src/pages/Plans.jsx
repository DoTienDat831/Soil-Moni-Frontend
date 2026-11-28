import { useState } from "react";
import { Check, Leaf, Sprout, Building2, UserRound } from "lucide-react";
import { Intro, PageFooter } from "../components/Shared";
import "../styles/plans.css";

const plans = [
  {
    id: "free",
    name: "Free",
    description: "Bắt đầu theo dõi khu vườn mà không mất phí.",
    icon: Leaf,
    highlight: "Bắt đầu miễn phí",
    gardenLimit: 2,
    features: ["1 người dùng", "Theo dõi cảm biến cơ bản", "Báo cáo tiêu chuẩn"],
  },
  {
    id: "individual",
    name: "Individual",
    description: "Theo dõi khu vườn cá nhân của bạn.",
    icon: UserRound,
    highlight: "Dành cho cá nhân",
    gardenLimit: 5,
    features: ["1 người dùng", "Theo dõi cảm biến", "Lịch sử dữ liệu 30 ngày", "Báo cáo tiêu chuẩn"],
  },
  {
    id: "small",
    name: "Small",
    description: "Cộng tác và quản lý nhiều khu vườn.",
    icon: Sprout,
    highlight: "Phổ biến",
    gardenLimit: 10,
    features: ["Tối đa 5 người dùng", "Theo dõi nhiều cảm biến", "Lịch sử dữ liệu 1 năm", "Báo cáo và xuất dữ liệu"],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    description: "Cho tổ chức cần quy mô và kiểm soát cao hơn.",
    icon: Building2,
    highlight: "Tùy chỉnh theo tổ chức",
    gardenLimit: 100,
    features: ["Không giới hạn người dùng", "Quản lý quyền truy cập", "Lưu trữ và báo cáo tùy chỉnh", "Hỗ trợ ưu tiên"],
  },
];

function readUserPlan() {
  try {
    const user = JSON.parse(sessionStorage.getItem("soilMonitorUser") || "null");
    const aliases = { FREE: "free", INDIVIDUAL: "individual", SMALL: "small", ENTERPRISE: "enterprise" };
    return aliases[String(user?.plan || "FREE").toUpperCase()] || "free";
  } catch {
    return "free";
  }
}

export default function Plans() {
  const currentPlan = readUserPlan();
  const [notice, setNotice] = useState("");

  function choosePlan(plan) {
    setNotice(`Để chuyển sang gói ${plan.name}, vui lòng liên hệ quản trị viên. Chức năng nâng cấp chưa được kết nối với backend.`);
  }

  return (
    <>
      <Intro title="Chọn gói phù hợp" subtitle="Các lựa chọn để theo dõi đất và quản lý khu vườn theo quy mô của bạn." right="Gói dịch vụ" />
      <div className="plans-current-plan"><span>GÓI CỦA BẠN</span><strong>{plans.find((plan) => plan.id === currentPlan)?.name || "Free"}</strong></div>
      {notice && <div className="plans-notice" role="status"><Check size={15} />{notice}</div>}
      <div className="plans-grid">
        {plans.map((plan) => {
          const PlanIcon = plan.icon;
          const isCurrent = currentPlan === plan.id;
          return (
            <article className={`panel plan-card ${plan.id === "small" ? "plan-card-featured" : ""} ${isCurrent ? "plan-card-selected" : ""}`} key={plan.id}>
              <div className="plan-card-topline"><span className="plan-icon"><PlanIcon size={19} /></span><span className="plan-highlight">{isCurrent ? "Gói hiện tại" : plan.highlight}</span></div>
              <h3>{plan.name}</h3>
              <p className="plan-description">{plan.description}</p>
              <div className="plan-price"><strong>{plan.id === "free" ? "Miễn phí" : plan.id === "enterprise" ? "Tùy chỉnh" : plan.name}</strong><span>{plan.id === "enterprise" ? "Liên hệ để trao đổi" : "Gói frontend"}</span></div>
              <div className="plan-divider" />
              <span className="plan-includes">Gói bao gồm</span>
              <ul>
                <li key={`garden-limit-${plan.id}`}><Check size={15} />Tối đa {plan.gardenLimit} khu vườn</li>
                {plan.features.map((feature) => <li key={feature}><Check size={15} />{feature}</li>)}
              </ul>
              <button type="button" className={`plan-button ${isCurrent ? "plan-button-selected" : ""}`} onClick={() => !isCurrent && choosePlan(plan)} disabled={isCurrent}>
                {isCurrent ? "Đang sử dụng" : `Nâng cấp lên ${plan.name}`}
              </button>
            </article>
          );
        })}
      </div>
      <p className="plans-demo-note">Các gói và tính năng trên là nội dung minh họa cho frontend. Chưa có thanh toán hoặc thay đổi quyền sử dụng thực tế.</p>
      <PageFooter />
    </>
  );
}
