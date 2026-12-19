import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { User, Cpu, Bell, MessageSquare, ShieldCheck, ScrollText } from "lucide-react";
import Icon from "./Icon";
import { Avatar, Brand } from "./Shared";
import { getGardens } from "../services/gardens";
import { getUnreadNotificationCount } from "../services/notifications";
import { getUnreadMessageCount } from "../services/messages";
import { useLanguage } from "../i18n/LanguageContext";

export default function Sidebar({ collapsed, onToggle }) {
  const location = useLocation();
  const { t } = useLanguage();
  let storedGarden = null;
  let user = null;
  const [gardens, setGardens] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  try { storedGarden = JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null"); } catch { /* ignore */ }
  try { user = JSON.parse(sessionStorage.getItem("soilMonitorUser") || "null"); } catch { /* ignore */ }

  const gardenPathMatch = location.pathname.match(/^\/garden\/([^/]+)/);
  const routeGardenId = gardenPathMatch ? decodeURIComponent(gardenPathMatch[1]) : null;
  const matchedFromList = routeGardenId ? gardens.find((g) => g.id === routeGardenId) || null : null;
  const activeGarden = routeGardenId
    ? (matchedFromList || (storedGarden?.id === routeGardenId ? storedGarden : { id: routeGardenId, name: t("common.gardens") }))
    : storedGarden;

  useEffect(() => {
    if (matchedFromList && storedGarden?.id !== matchedFromList.id) {
      sessionStorage.setItem("soilMonitorActiveGarden", JSON.stringify(matchedFromList));
    }
  }, [matchedFromList, storedGarden?.id]);

  const displayName = user?.fullName?.trim() || user?.username?.trim() || t("common.account");
  const initials = displayName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const userRoles = Array.isArray(user?.roles) ? user.roles : [];
  const isAdmin = userRoles.includes("ADMIN");
  const canCreateGarden = isAdmin || userRoles.includes("MANAGER");

  useEffect(() => {
    let active = true;
    const refreshGardens = async () => {
      try {
        const items = await getGardens();
        if (active) setGardens(items);
      } catch {
        if (active) setGardens([]);
      }
    };
    const refreshUnread = async () => {
      try {
        const count = await getUnreadNotificationCount();
        if (active) setUnreadCount(count);
      } catch {
        /* ignore */
      }
    };
    const refreshUnreadMessages = async () => {
      try {
        const count = await getUnreadMessageCount();
        if (active) setUnreadMessages(count);
      } catch {
        /* ignore */
      }
    };
    void refreshGardens();
    void refreshUnread();
    void refreshUnreadMessages();
    window.addEventListener("soil-monitor:gardens-updated", refreshGardens);
    window.addEventListener("soil-monitor:notifications-updated", refreshUnread);
    window.addEventListener("soil-monitor:messages-updated", refreshUnreadMessages);
    const poll = setInterval(() => {
      if (document.visibilityState === "hidden") return;
      void refreshUnread();
      void refreshUnreadMessages();
    }, 30000);
    return () => {
      active = false;
      clearInterval(poll);
      window.removeEventListener("soil-monitor:gardens-updated", refreshGardens);
      window.removeEventListener("soil-monitor:notifications-updated", refreshUnread);
      window.removeEventListener("soil-monitor:messages-updated", refreshUnreadMessages);
    };
  }, []);

  const gardenView = location.pathname.startsWith("/garden/") && Boolean(activeGarden);
  const navItems = gardenView ? [
    { to: `/garden/${activeGarden.id}/dashboard`, label: t("nav.dashboard"), icon: "grid" },
    { to: `/garden/${activeGarden.id}/health`, label: t("nav.health"), icon: "leaf" },
    { to: `/garden/${activeGarden.id}/experiments`, label: t("nav.experiments"), icon: "flask" },
    { to: `/garden/${activeGarden.id}/biochar`, label: t("nav.biochar"), icon: "sprout" },
    { to: `/garden/${activeGarden.id}/lab`, label: t("nav.lab"), icon: "flask" },
    { to: `/garden/${activeGarden.id}/quality`, label: t("nav.quality"), icon: "checkCircle" },
    { to: `/garden/${activeGarden.id}/ml`, label: t("nav.ml"), icon: Cpu },
    { to: `/garden/${activeGarden.id}/reports`, label: t("nav.reports"), icon: "chart" },
    { to: `/garden/${activeGarden.id}/map`, label: t("nav.map"), icon: "sprout" },
    { to: `/garden/${activeGarden.id}/actions`, label: t("nav.actions"), icon: "clock" },
    { to: `/garden/${activeGarden.id}/analytics`, label: t("nav.analytics"), icon: "chart" },
    { to: `/garden/${activeGarden.id}/simulation`, label: t("nav.simulation"), icon: "clock" },
    { to: `/garden/${activeGarden.id}/logs`, label: t("nav.logs"), icon: ScrollText },
    { to: `/garden/${activeGarden.id}/notifications`, label: t("nav.notifications"), icon: Bell, badge: unreadCount },
    { to: `/garden/${activeGarden.id}/settings`, label: t("nav.settings"), icon: "settings" },
  ] : [
    { to: "/overview", label: t("nav.overview"), icon: "grid" },
    { to: "/sensors", label: t("nav.sensors"), icon: "radio" },
    { to: "/messages", label: t("nav.messages"), icon: MessageSquare, badge: unreadMessages },
    { to: "/notifications", label: t("nav.notifications"), icon: Bell, badge: unreadCount },
    ...(isAdmin ? [{ to: "/manager", label: t("nav.manager"), icon: ShieldCheck }] : []),
    { to: "/profile", label: t("nav.profile"), icon: User },
    { to: "/settings", label: t("nav.settings"), icon: "settings" },
  ];

  return (
    <aside className={`sidebar ${collapsed ? "is-collapsed" : ""}`}>
      <div className="sidebar-brand-row">
        <Brand />
        <button
          className="sidebar-toggle"
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
        >
          {collapsed ? ">" : "<"}
        </button>
      </div>

      {gardenView && (
        <Link className={`GardenName ${collapsed ? "garden-home-collapsed" : ""}`} to="/overview" aria-label={t("common.backToGardens")}>
          {collapsed ? <Icon name="home" size={18} /> : <>{activeGarden.name}</>}
        </Link>
      )}

      <nav className="side-nav" style={{ marginTop: 18 }}>
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            aria-label={item.label}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
          >
            {typeof item.icon === "string" ? (
              <Icon name={item.icon} size={18} />
            ) : (
              <item.icon size={18} aria-hidden="true" />
            )}
            <span>{item.label}</span>
            {!collapsed && item.badge > 0 && (
              <span className="nav-unread-badge">{item.badge > 99 ? "99+" : item.badge}</span>
            )}
            <span className="active-dot" />
          </NavLink>
        ))}
      </nav>

      {!gardenView && (
        <section className="sidebar-gardens">
          <div className="sidebar-gardens-heading">
            <span>{t("common.gardens")}</span>
            {canCreateGarden && (
              <button type="button" title={t("common.add")} onClick={() => window.dispatchEvent(new Event("soil-monitor:create-garden"))}>+</button>
            )}
          </div>
          {gardens.map((garden) => (
            <Link
              key={garden.id}
              className="sidebar-garden-link"
              to={`/garden/${garden.id}/map`}
              onClick={() => sessionStorage.setItem("soilMonitorActiveGarden", JSON.stringify(garden))}
            >
              <Icon name="sprout" size={16} />
              {!collapsed && garden.name}
            </Link>
          ))}
        </section>
      )}

      <div className="sidebar-bottom">
        <div className="sidebar-user">
          <Avatar initials={initials} />
          <div>
            <strong>{displayName}</strong>
          </div>
        </div>
      </div>
    </aside>
  );
}
