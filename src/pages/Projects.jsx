import { useEffect } from "react";
import { Plus } from "lucide-react";
import CreateGardenDialog from "../components/projects/CreateGardenDialog";
import GardenGrid from "../components/projects/GardenGrid";
import useProjects from "../hooks/useProjects";
import { useLanguage } from "../i18n/LanguageContext";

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
  } = useProjects();
  const { tx } = useLanguage();
  let currentUser = null;
  try { currentUser = JSON.parse(sessionStorage.getItem("soilMonitorUser") || "null"); } catch { /* ignore */ }
  const userRoles = Array.isArray(currentUser?.roles) ? currentUser.roles : [];
  const canCreateGarden = userRoles.includes("ADMIN") || userRoles.includes("MANAGER");

  useEffect(() => {
    if (!canCreateGarden) return undefined;
    const openDialog = () => setDialogOpen(true);
    window.addEventListener("soil-monitor:create-garden", openDialog);
    return () => window.removeEventListener("soil-monitor:create-garden", openDialog);
  }, [canCreateGarden, setDialogOpen]);

  return (
    <>
      <section className="projects-page">
        <div className="projects-content">
          {/* User's own gardens */}
          {canCreateGarden && (
            <div className="projects-title">
              <div />
              <button
                type="button"
                className="login-submit projects-add"
                onClick={() => setDialogOpen(true)}
              >
                <Plus size={18} /> {tx("Thêm vườn", "Add garden")}
              </button>
            </div>
          )}
          {error && <p className="garden-api-error" role="alert">{error}</p>}
          {loading ? (
            <div className="projects-empty">{tx("Đang tải...", "Loading...")}</div>
          ) : (
            <GardenGrid gardens={gardens} onOpen={openGarden} />
          )}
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
