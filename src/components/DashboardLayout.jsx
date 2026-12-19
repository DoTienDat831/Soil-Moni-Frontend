import { Suspense, lazy, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import ErrorBoundary from "./ErrorBoundary";
import Header from "./Header";
import Sidebar from "./Sidebar";
import { useLanguage } from "../i18n/LanguageContext";

const Analytics = lazy(() => import("../pages/Analytics"));
const SensorMonitoring = lazy(() => import("../pages/SensorMonitoring"));
const Settings = lazy(() => import("../pages/Settings"));
const GardenMap = lazy(() => import("../pages/GardenMap"));
const Actions = lazy(() => import("../pages/Actions"));
const Messages = lazy(() => import("../pages/Messages"));
const Manager = lazy(() => import("../pages/Manager"));
const Notifications = lazy(() => import("../pages/Notifications"));
const Projects = lazy(() => import("../pages/Projects"));
const Overview = lazy(() => import("../pages/Overview"));
const GardenSettings = lazy(() => import("../pages/GardenSettings"));
const SoilHealth = lazy(() => import("../pages/SoilHealth"));
const Biochar = lazy(() => import("../pages/Biochar"));
const Experiments = lazy(() => import("../pages/Experiments"));
const Simulation = lazy(() => import("../pages/Simulation"));
const LaboratoryData = lazy(() => import("../pages/LaboratoryData"));
const DataQuality = lazy(() => import("../pages/DataQuality"));
const EmbeddedMl = lazy(() => import("../pages/EmbeddedMl"));
const Reports = lazy(() => import("../pages/Reports"));
const GardenLogs = lazy(() => import("../pages/GardenLogs"));
const Profile = lazy(() => import("../pages/Profile"));

export default function DashboardLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const location = useLocation();
  const { t } = useLanguage();

  const pageTitles = {
    "/overview": t("title.overview"),
    "/garden": t("title.garden"),
    "/actions": t("title.actions"),
    "/analytics": t("title.analytics"),
    "/sensors": t("title.sensors"),
    "/messages": t("title.messages"),
    "/manager": t("title.manager"),
    "/notifications": t("title.notifications"),
    "/profile": t("title.profile"),
    "/settings": t("title.settings"),
  };

  const p = location.pathname;
  const title =
    pageTitles[p] ||
    (p.endsWith("/dashboard")
      ? t("title.dashboard")
      : p.endsWith("/health")
        ? t("title.health")
        : p.endsWith("/experiments")
          ? t("title.experiments")
          : p.endsWith("/simulation")
            ? t("title.simulation")
            : p.endsWith("/biochar")
              ? t("title.biochar")
              : p.endsWith("/lab")
                ? t("title.lab")
                : p.endsWith("/quality")
                  ? t("title.quality")
                  : p.endsWith("/ml")
                    ? t("title.ml")
                    : p.endsWith("/reports")
                    ? t("title.reports")
                    : p.endsWith("/actions")
                      ? t("title.actions")
                      : p.endsWith("/analytics")
                        ? t("title.analytics")
                        : p.endsWith("/notifications")
                          ? t("title.notifications")
                          : p.endsWith("/logs")
                            ? t("title.logs")
                            : p.endsWith("/settings") && p.includes("/garden/")
                          ? t("title.gardenSettings")
                          : p.includes("/garden/")
                            ? t("title.garden")
                            : t("title.overview"));

  return (
    <div className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((c) => !c)} />
      <div className="main-column">
        <Header title={title} />
        <main className="page-content">
          <ErrorBoundary key={location.pathname}>
            <Suspense fallback={<div className="panel" style={{ padding: 24, textAlign: "center", color: "#6a7e72" }}>{t("common.loading")}</div>}>
              <Routes>
                <Route path="/" element={<Navigate to="/overview" replace />} />
                <Route path="/overview" element={<Projects />} />
                <Route path="/projects" element={<Projects />} />
                <Route path="/garden/:gardenId/dashboard" element={<Overview />} />
                <Route path="/garden/:gardenId/health" element={<SoilHealth />} />
                <Route path="/garden/:gardenId/experiments" element={<Experiments />} />
                <Route path="/garden/:gardenId/simulation" element={<Simulation />} />
                <Route path="/garden/:gardenId/biochar" element={<Biochar />} />
                <Route path="/garden/:gardenId/lab" element={<LaboratoryData />} />
                <Route path="/garden/:gardenId/quality" element={<DataQuality />} />
                <Route path="/garden/:gardenId/ml" element={<EmbeddedMl />} />
                <Route path="/garden/:gardenId/reports" element={<Reports />} />
                <Route path="/garden" element={<GardenMap />} />
                <Route path="/garden/:gardenId/map" element={<GardenMap />} />
                <Route path="/garden/:gardenId/actions" element={<Actions />} />
                <Route path="/garden/:gardenId/analytics" element={<Analytics />} />
                <Route path="/garden/:gardenId/logs" element={<GardenLogs />} />
                <Route path="/garden/:gardenId/notifications" element={<Notifications />} />
                <Route path="/garden/:gardenId/settings" element={<GardenSettings />} />
                <Route path="/actions" element={<Actions />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route path="/sensors" element={<SensorMonitoring />} />
                <Route path="/messages" element={<Messages />} />
                <Route path="/manager" element={<Manager />} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="*" element={<Navigate to="/overview" replace />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
