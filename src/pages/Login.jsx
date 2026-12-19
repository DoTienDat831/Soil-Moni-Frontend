import Icon from "../components/Icon";
import { Brand } from "../components/Shared";
import useAuthForm from "../hooks/useAuthForm";
import { useLanguage } from "../i18n/LanguageContext";
import "../styles/Login.css";

function PlantIllustration() {
  return (
    <div className="plant-illustration" aria-hidden="true">
      <div className="plant-orbit" />
      <div className="plant-ground" />
      <svg viewBox="0 0 430 390" className="plant-svg">
        <ellipse cx="214" cy="344" rx="116" ry="13" fill="#c7ddc9" />
        <path d="M151 238h128l-20 104q-2 10-13 10h-61q-11 0-14-10Z" fill="#dce9c9" />
        <path d="M151 238h128l-4 25H155Z" fill="#f4f7e8" />
        <ellipse cx="215" cy="240" rx="53" ry="6" fill="#a99579" />
        <path d="M215 240V102" stroke="#277750" strokeWidth="9" strokeLinecap="round" />
        <path d="M214 177C159 175 126 139 132 92c48-2 78 25 82 85Z" fill="#247a54" />
        <path d="M216 145c-2-58 31-103 91-98 2 54-30 95-91 98Z" fill="#5b9b67" />
        <path d="M214 176c-20-31-41-48-67-61" stroke="#247a54" strokeWidth="2" fill="none" opacity=".5" />
      </svg>
    </div>
  );
}

export default function Login() {
  const { registering, form, message, busy, update, toggleMode, submit } = useAuthForm();
  const { lang, setLang, tx } = useLanguage();

  return (
    <div className="login-page">
      <section className="login-visual">
        <Brand />
        <div className="visual-text-content">
          <h1>
            {tx("Healthy soil.", "Healthy soil.")}
            <br />
            AIoT Soil Monitor
          </h1>
        </div>
        <div className="visual-content">
          <PlantIllustration />
        </div>
      </section>

      <section className="login-form-side">
        <div style={{ display: "flex", justifyContent: "flex-end", width: "100%", marginBottom: 12 }}>
          <div className="segmented" role="group" aria-label={tx("Ngôn ngữ", "Language")}>
            <button type="button" className={lang === "vi" ? "selected" : ""} onClick={() => setLang("vi")}>
              VI
            </button>
            <button type="button" className={lang === "en" ? "selected" : ""} onClick={() => setLang("en")}>
              EN
            </button>
          </div>
        </div>

        <div className="login-form-wrap">
          <div className="login-icon">
            <Icon name="sprout" size={25} />
          </div>

          <h2>{registering ? tx("Tạo tài khoản", "Create account") : tx("Đăng nhập", "Sign in")}</h2>

          <form onSubmit={submit}>
            {registering && (
              <>
                <label htmlFor="username">{tx("Tên đăng nhập", "Username")}</label>
                <div className="input-wrap">
                  <Icon name="user" size={19} />
                  <input
                    id="username"
                    name="username"
                    autoComplete="username"
                    maxLength={100}
                    required
                    value={form.username}
                    onChange={update}
                    placeholder={tx("Nhập tên đăng nhập", "Enter username")}
                  />
                </div>

                <label htmlFor="fullName">{tx("Họ và tên", "Full name")}</label>
                <div className="input-wrap">
                  <Icon name="user" size={19} />
                  <input
                    id="fullName"
                    name="fullName"
                    autoComplete="name"
                    maxLength={200}
                    value={form.fullName}
                    onChange={update}
                    placeholder={tx("Nhập họ và tên", "Your name")}
                  />
                </div>
              </>
            )}

            <label htmlFor="email">Email</label>
            <div className="input-wrap">
              <Icon name="mail" size={19} />
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={update}
                placeholder="you@example.com"
              />
            </div>

            <label htmlFor="password">{tx("Mật khẩu", "Password")}</label>
            <div className="input-wrap">
              <Icon name="lock" size={19} />
              <input
                id="password"
                name="password"
                type="password"
                autoComplete={registering ? "new-password" : "current-password"}
                minLength={registering ? 8 : undefined}
                maxLength={100}
                required
                value={form.password}
                onChange={update}
                placeholder={registering ? tx("Tối thiểu 8 ký tự", "At least 8 characters") : tx("Nhập mật khẩu", "Your password")}
              />
            </div>

            {registering && (
              <>
                <label htmlFor="confirmPassword">{tx("Xác nhận mật khẩu", "Confirm password")}</label>
                <div className="input-wrap">
                  <Icon name="lock" size={19} />
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={form.confirmPassword}
                    onChange={update}
                    placeholder={tx("Nhập lại mật khẩu", "Re-enter password")}
                  />
                </div>
              </>
            )}

            {message && (
              <p className="form-message" role="status">
                {message}
              </p>
            )}

            <button className="login-submit" type="submit" disabled={busy}>
              {busy
                ? tx("Đang xử lý...", "Processing...")
                : registering
                  ? tx("Đăng ký", "Create account")
                  : tx("Đăng nhập", "Sign in")}
              <Icon name="arrow" size={19} />
            </button>
          </form>

          <p className="auth-switch">
            {registering ? tx("Đã có tài khoản?", "Already have an account?") : tx("Chưa có tài khoản?", "Don't have an account?")}{" "}
            <button type="button" className="text-button" onClick={toggleMode}>
              {registering ? tx("Đăng nhập", "Sign in") : tx("Đăng ký", "Register")}
            </button>
          </p>
        </div>
      </section>
    </div>
  );
}
