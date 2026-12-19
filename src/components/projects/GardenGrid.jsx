import Icon from "../Icon";
import { useLanguage } from "../../i18n/LanguageContext";
import "../../styles/collab.css";

export default function GardenGrid({ gardens, onOpen, emptyText }) {
  const { tx } = useLanguage();

  if (!gardens.length) {
    return (
      <div className="projects-empty">
        <Icon name="sprout" size={32} />
        <strong>{emptyText || tx("Chưa có khu vườn nào", "No gardens yet")}</strong>
      </div>
    );
  }

  return (
    <div className="project-grid">
      {gardens.map((garden) => (
        <button type="button" className="project-card" key={garden.id} onClick={() => onOpen(garden)}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
            <span className="project-card-icon"><Icon name="sprout" size={24} /></span>
            {garden.myRole && garden.myRole !== "OWNER" && (
              <span className={`collab-role-badge ${garden.myRole === "COLLAB" ? "collab-role-collab" : "collab-role-viewer"}`}>
                {garden.myRole}
              </span>
            )}
          </div>
          <strong>{garden.name}</strong>
          <span>
            {garden.area} m² · {garden.slots} {tx("ô đất", "slots")}
            {garden.myRole !== "OWNER" && garden.ownerUsername ? ` · @${garden.ownerUsername}` : ""}
          </span>
          <b>{tx("Mở", "Open")} <Icon name="arrow" size={16} /></b>
        </button>
      ))}
    </div>
  );
}
