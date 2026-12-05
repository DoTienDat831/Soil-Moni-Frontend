import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import Icon from "./Icon";
import { Avatar, Brand } from "./Shared";
import { getGardens } from "../services/gardens";

import {
    Home,
    User,
    Settings,
    Search,
    Menu,
    Pencil,
    SquareChartGantt,
    ShoppingBag,
    Trash2
} from "lucide-react";

export default function Sidebar({ collapsed, onToggle }) {
  const location = useLocation();
  let activeGarden = null;
  let user = null;
  const [gardens, setGardens] = useState([]);
  try { activeGarden = JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null"); } catch { /* Ignore invalid cached garden data. */ }
  try { user = JSON.parse(sessionStorage.getItem("soilMonitorUser") || "null"); } catch { /* Show the fallback account label if stored user data is invalid. */ }
  const displayName = user?.fullName?.trim() || user?.username?.trim() || "Người dùng";
  const planName = ({ FREE: "Free Plan", INDIVIDUAL: "Individual", SMALL: "Small", ENTERPRISE: "Enterprise" })[String(user?.plan || "FREE").toUpperCase()] || "Free Plan";
  const initials = displayName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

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
    void refreshGardens();
    window.addEventListener("soil-monitor:gardens-updated", refreshGardens);
    return () => { active = false; window.removeEventListener("soil-monitor:gardens-updated", refreshGardens); };
  }, []);
  const gardenView = location.pathname.startsWith("/garden/") && activeGarden;
  const navItems = gardenView ? [
    { to: `/garden/${activeGarden.id}/dashboard`, label: "Dashboard", icon: "grid" },
    { to: `/garden/${activeGarden.id}/health`, label: "Soil Health · SQI", icon: "leaf" },
    { to: `/garden/${activeGarden.id}/experiments`, label: "Experiments", icon: "flask" },
    { to: `/garden/${activeGarden.id}/biochar`, label: "Biochar & Enrichment", icon: "sprout" },
    { to: `/garden/${activeGarden.id}/lab`, label: "Lab Data", icon: "flask" },
    { to: `/garden/${activeGarden.id}/quality`, label: "Data Quality & Audit", icon: "checkCircle" },
    { to: `/garden/${activeGarden.id}/reports`, label: "Reports", icon: "chart" },
    { to: `/garden/${activeGarden.id}/map`, label: "Garden Map", icon: "sprout" },
    { to: `/garden/${activeGarden.id}/actions`, label: "Actions", icon: "clock" },
    { to: `/garden/${activeGarden.id}/analytics`, label: "Analytics", icon: "chart" },
    { to: `/garden/${activeGarden.id}/simulation`, label: "Simulation", icon: "clock" },
    { to: `/garden/${activeGarden.id}/settings`, label: "Settings", icon: "settings" },
  ] : [
    { to: "/overview", label: "Overview", icon: "grid" },
    { to: "/sensors", label: "Sensor Monitoring", icon: "radio" },
    { to: "/search", label: "Search", icon: "search" },
    { to: "/profile", label: "Profile", icon: User},
    { to: "/plans", label: "Plans", icon: SquareChartGantt},
    { to: "/market", label: "Market", icon: ShoppingBag},
    { to: "/settings", label: "Settings", icon: "settings" },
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
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >{collapsed ? ">" : "<"}</button>
      </div>

      {gardenView && <Link className={`GardenName ${collapsed ? "garden-home-collapsed" : ""}`} to="/overview" aria-label="Back to gardens" title="Back to gardens">
        {collapsed ? <Icon name="home" size={18} /> : <>{activeGarden.name}<small>Back to gardens</small></>}
      </Link>}

      <div className="nav-section-label">Workspace</div>
      <nav className="side-nav">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
          aria-label={item.label}
          title={collapsed ? item.label : undefined}
            className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
          >
            {typeof item.icon === "string" ? (
              <Icon name={item.icon} size={19} />
            ) : (
              <item.icon size={19} aria-hidden="true" />
            )}
            <span>{item.label}</span>
            <span className="active-dot" />
          </NavLink>
        ))}
      </nav>
      {!gardenView && <section className="sidebar-gardens">
        <div className="sidebar-gardens-heading">
          <span>Gardens</span>
          <button type="button" title="Create garden" onClick={() => window.dispatchEvent(new Event("soil-monitor:create-garden"))}>+</button>
        </div>
        {gardens.map((garden) => <Link key={garden.id} className="sidebar-garden-link" to={`/garden/${garden.id}/map`} onClick={() => sessionStorage.setItem("soilMonitorActiveGarden", JSON.stringify(garden))}><Icon name="sprout" size={16} />{!collapsed && garden.name}</Link>)}
      </section>}

      <div className="sidebar-bottom">

        <div className="sidebar-user">
          <Avatar initials={initials} />
          <div>
            <strong>{displayName}</strong>
            <span>{user?.email || "Personal workspace"}</span>
            <span className="sidebar-plan-label">{planName}</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
