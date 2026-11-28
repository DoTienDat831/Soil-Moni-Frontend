import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { clearAuth } from "../services/auth";
import { createGarden as createGardenRequest, getGardens } from "../services/gardens";

const emptyForm = { name: "", area: "", address: "", slots: "", plantCount: "" };
const gardenLimits = { FREE: 2, INDIVIDUAL: 5, SMALL: 10, ENTERPRISE: 100 };
function readUser() {
  try {
    return JSON.parse(sessionStorage.getItem("soilMonitorUser") || "null");
  } catch {
    return null;
  }
}

export default function useProjects() {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [gardens, setGardens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const user = readUser();
  const gardenLimit = gardenLimits[String(user?.plan || "FREE").toUpperCase()] || gardenLimits.FREE;
  const atGardenLimit = gardens.length >= gardenLimit;
  const displayName = user?.fullName || user?.username || "Guest user";
  const initials = displayName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

  useEffect(() => {
    let active = true;
    getGardens()
      .then((items) => { if (active) setGardens(items); })
      .catch((err) => { if (active) setError(err.message || "Không thể tải danh sách garden."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function createGarden(event, layout) {
    event.preventDefault();
    setError("");
    if (gardens.length >= gardenLimit) {
      setError(`Your ${user?.plan || "FREE"} plan allows up to ${gardenLimit} gardens. Upgrade your plan to create more.`);
      return;
    }
    setSaving(true);
    try {
      const totalArea = Number(form.area);
      const created = await createGardenRequest({
        name: form.name.trim(),
        address: form.address.trim(),
        areaM2: totalArea,
        plantCount: Number(form.plantCount),
        status: "ACTIVE",
        plots: layout.beds.map((bed) => ({
          name: bed.name.trim(),
          areaM2: Number((totalArea / layout.beds.length).toFixed(2)),
          rowIndex: bed.rowIndex,
          columnIndex: bed.columnIndex,
          cropName: bed.crop.trim(),
          soilType: bed.soilType.trim(),
          status: "ACTIVE",
        })),
      });
      setGardens((current) => [...current, created]);
      window.dispatchEvent(new Event("soil-monitor:gardens-updated"));
      setForm(emptyForm);
      setDialogOpen(false);
    } catch (err) {
      setError(err.message || "Không thể tạo garden.");
    } finally {
      setSaving(false);
    }
  }

  function openGarden(garden) {
    sessionStorage.setItem("soilMonitorActiveGarden", JSON.stringify(garden));
    navigate(`/garden/${garden.id}/map`);
  }

  function signOut() {
    clearAuth();
    navigate("/login");
  }

  function openSettings() {
    navigate("/workspace/settings");
  }

  function openMessages() {
    navigate("/messages");
  }

  return {
    collapsed, setCollapsed, gardens, loading, error, setError, saving, dialogOpen, setDialogOpen,
    form, updateField, createGarden, openGarden, displayName, initials, gardenLimit, atGardenLimit,
    signOut, openSettings, openMessages,
  };
}
