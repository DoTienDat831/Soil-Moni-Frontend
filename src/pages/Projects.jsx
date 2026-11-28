import { useEffect } from "react";
import Icon from "../components/Icon";
import CreateGardenDialog from "../components/projects/CreateGardenDialog";
import GardenGrid from "../components/projects/GardenGrid";
import useProjects from "../hooks/useProjects";

import {
    Plus,
} from "lucide-react";

export default function Projects() {
  const {
    gardens,
    loading,
    error,
    setError,
    saving,
    dialogOpen,
    setDialogOpen,
    form,
    updateField,
    createGarden,
    openGarden,
    gardenLimit,
    atGardenLimit,
  } = useProjects();

  useEffect(() => {
    const openDialog = () => {
      if (atGardenLimit) setError(`Your plan allows up to ${gardenLimit} gardens. Upgrade your plan to create more.`);
      else setDialogOpen(true);
    };
    window.addEventListener("soil-monitor:create-garden", openDialog);
    return () => window.removeEventListener("soil-monitor:create-garden", openDialog);
  }, [atGardenLimit, gardenLimit, setDialogOpen, setError]);

  return (
    <>
      <section className="projects-page">
        <div className="projects-content">
          <div className="projects-title">
            <div>
              <span className="directory-eyebrow">YOUR WORKSPACE</span>
              <h1>All gardens</h1>
              <p>Choose a garden to open its monitoring dashboard.</p>
            </div>

            <button className="login-submit projects-add" disabled={atGardenLimit} onClick={() => setDialogOpen(true)} title={atGardenLimit ? "Garden limit reached for your plan" : undefined}>
              <Plus size={18} /> Add garden 
            </button>

          </div>
          {!loading && <p className="garden-plan-usage">{gardens.length} / {gardenLimit} gardens used on your plan</p>}
          {error && <p className="garden-api-error" role="alert">{error}</p>}
          {loading ? <div className="projects-empty">Loading gardens…</div> : <GardenGrid gardens={gardens} onOpen={openGarden} />}
        </div>
      </section>

      {dialogOpen && (
        <CreateGardenDialog
          form={form}
          onChange={updateField}
          onSubmit={createGarden}
          onClose={() => setDialogOpen(false)}
          error={error}
          saving={saving}
          onClearError={() => setError("")}
        />
      )}
    </>
  );
}
