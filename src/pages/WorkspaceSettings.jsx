import { useNavigate } from "react-router";
import { Globe } from "lucide-react";
import Icon from "../components/Icon";
import { Brand } from "../components/Shared";
import useWorkspaceProfile from "../hooks/useWorkspaceProfile";
import { clearAuth } from "../services/auth";
import { useLanguage } from "../i18n/LanguageContext";

export default function WorkspaceSettings() {
  const navigate = useNavigate();
  const { name, initials } = useWorkspaceProfile();
  const { lang, setLang, t } = useLanguage();

  return (
    <main className="projects-page">
      <aside className="projects-sidebar">
        <Brand />
        <div className="projects-nav-label">{t("common.workspace")}</div>
        <button type="button" className="projects-nav active">
          <Icon name="settings" />
          {t("nav.settings")}
        </button>

        <div className="projects-sidebar-bottom">
          <div className="projects-profile">
            <span>{initials}</span>
            <strong>{name}</strong>
          </div>
          <button
            type="button"
            className="projects-nav signout"
            onClick={() => {
              clearAuth();
              navigate("/login");
            }}
          >
            <Icon name="x" />
            {t("common.signOut")}
          </button>
        </div>
      </aside>

      <section className="projects-main">
        <header className="projects-top">
          <span>{t("title.settings")}</span>
          <button type="button" className="projects-top-link" onClick={() => navigate("/overview")}>
            <Icon name="grid" size={17} />
            {t("nav.overview")}
          </button>
        </header>

        <div className="projects-content">
          <section className="panel workspace-settings-card" style={{ justifyContent: "space-between", marginBottom: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div className="workspace-settings-icon"><Globe size={20} /></div>
              <strong>{t("common.language")}</strong>
            </div>
            <div className="segmented" role="group" aria-label={t("common.language")}>
              <button type="button" className={lang === "vi" ? "selected" : ""} onClick={() => setLang("vi")}>
                Tiếng Việt
              </button>
              <button type="button" className={lang === "en" ? "selected" : ""} onClick={() => setLang("en")}>
                English
              </button>
            </div>
          </section>

          <section className="panel workspace-settings-card">
            <div className="workspace-settings-icon">
              <Icon name="user" size={22} />
            </div>
            <div>
              <strong>{t("common.account")}</strong>
              <p>{name}</p>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
