import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import Icon from "../components/Icon";
import { Intro } from "../components/Shared";
import { deleteGarden as deleteGardenRequest, getGarden } from "../services/gardens";

export default function GardenSettings() {
  const { gardenId } = useParams();
  const navigate = useNavigate();
  const [garden, setGarden] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    getGarden(gardenId)
      .then((item) => { if (active) setGarden(item); })
      .catch((err) => { if (active) setError(err.message || "Could not load garden."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [gardenId]);

  async function deleteGarden() {
    if (!garden || !window.confirm(`Delete “${garden.name}”? This will permanently remove the garden and its bed setup.`)) return;
    setError("");
    setDeleting(true);
    try {
      await deleteGardenRequest(gardenId);
      let activeGarden = null;
      try { activeGarden = JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null"); } catch { /* Ignore an invalid active-garden cache. */ }
      if (activeGarden?.id === gardenId) sessionStorage.removeItem("soilMonitorActiveGarden");
      window.dispatchEvent(new Event("soil-monitor:gardens-updated"));
      navigate("/overview", { replace: true });
    } catch (err) {
      setError(err.message || "Could not delete garden.");
    } finally {
      setDeleting(false);
    }
  }

  return <>
    <Intro title="Garden settings" subtitle={loading ? "Loading garden settings…" : garden ? `Manage ${garden.name} and its workspace.` : "This garden is no longer available."} />
    {error && <p className="garden-api-error" role="alert">{error}</p>}
    {garden && <section className="panel garden-settings-card">
      <div className="garden-settings-section"><span className="garden-settings-icon"><Icon name="sprout" size={20} /></span><div><strong>{garden.name}</strong><p>{garden.area} m² · {garden.slots} slots · {garden.plantCount} plants</p><small>{garden.address}</small></div></div>
      <div className="garden-danger-zone"><div><strong>Delete this garden</strong><p>Remove this garden, its bed layout and its saved settings from this workspace.</p></div><button type="button" className="garden-delete-button" disabled={deleting} onClick={deleteGarden}><Icon name="x" size={16} /> {deleting ? "Deleting…" : "Delete garden"}</button></div>
    </section>}
  </>;
}
