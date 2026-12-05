import { useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import Header from "./Header";
import Sidebar from "./Sidebar";
import Analytics from "../pages/Analytics";
import SensorMonitoring from "../pages/SensorMonitoring";
import Settings from "../pages/Settings";
import GardenMap from "../pages/GardenMap";
import Actions from "../pages/Actions";
import Search from "../pages/Search";
import Projects from "../pages/Projects";
import Overview from "../pages/Overview";
import GardenSettings from "../pages/GardenSettings";
import SoilHealth from "../pages/SoilHealth";
import Biochar from "../pages/Biochar";
import Experiments from "../pages/Experiments";
import Simulation from "../pages/Simulation";
import LaboratoryData from "../pages/LaboratoryData";
import DataQuality from "../pages/DataQuality";
import Reports from "../pages/Reports";
import Profile from "../pages/Profile";
import Plans from "../pages/Plans";
import Market from "../pages/Market";

const pageTitles = {
  "/overview": "Overview · Your gardens",
  "/garden": "Garden Map & Soil Readings",
  "/actions": "Garden Actions Log",
  "/analytics": "Soil Data Analytics",
  "/sensors": "Connected IoT Devices",
  "/search": "Organization User Search",
  "/profile": "User Profile",
  "/plans": "Plans & Pricing",
  "/market": "Market · Thiết bị IoT",
  "/settings": "System Settings",
};

export default function DashboardLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const location = useLocation();
  const title = pageTitles[location.pathname] || (location.pathname.endsWith("/dashboard") ? "Garden Dashboard" : location.pathname.endsWith("/health") ? "Soil Health · SQI" : location.pathname.endsWith("/experiments") ? "Experiments & Treatments" : location.pathname.endsWith("/simulation") ? "Time-Travel Simulation" : location.pathname.endsWith("/biochar") ? "Biochar & Enrichment" : location.pathname.endsWith("/lab") ? "Laboratory Data" : location.pathname.endsWith("/quality") ? "Data Quality & Audit" : location.pathname.endsWith("/reports") ? "Reports" : location.pathname.endsWith("/actions") ? pageTitles["/actions"] : location.pathname.endsWith("/analytics") ? pageTitles["/analytics"] : location.pathname.endsWith("/settings") && location.pathname.includes("/garden/") ? "Garden Settings" : location.pathname.includes("/garden/") ? pageTitles["/garden"] : pageTitles["/overview"]);

  return (
    <div className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed((collapsed) => !collapsed)} />
      <div className="main-column">
        <Header title={title} />
        <main className="page-content">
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
            <Route path="/garden/:gardenId/reports" element={<Reports />} />
            <Route path="/garden" element={<GardenMap />} />
            <Route path="/garden/:gardenId/map" element={<GardenMap />} />
            <Route path="/garden/:gardenId/actions" element={<Actions />} />
            <Route path="/garden/:gardenId/analytics" element={<Analytics />} />
            <Route path="/garden/:gardenId/settings" element={<GardenSettings />} />
            <Route path="/actions" element={<Actions />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/sensors" element={<SensorMonitoring />} />
            <Route path="/search" element={<Search />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/plans" element={<Plans />} />
            <Route path="/market" element={<Market />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/overview" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
