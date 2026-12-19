import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Globe, LogOut, Trash2, UserPlus, Users } from "lucide-react";
import Icon from "../components/Icon";
import { Avatar } from "../components/Shared";
import {
  addGardenMember,
  deleteGarden as deleteGardenRequest,
  getGarden,
  getGardenMembers,
  removeGardenMember,
  updateGardenMemberRole,
} from "../services/gardens";
import { getOrgContacts } from "../services/messages";
import { useLanguage } from "../i18n/LanguageContext";
import "../styles/collab.css";

function roleBadgeClass(role) {
  if (role === "OWNER") return "collab-role-badge collab-role-owner";
  if (role === "COLLAB") return "collab-role-badge collab-role-collab";
  return "collab-role-badge collab-role-viewer";
}

export default function GardenSettings() {
  const { gardenId } = useParams();
  const navigate = useNavigate();
  const { lang, setLang, t, tx } = useLanguage();
  const [garden, setGarden] = useState(null);
  const [members, setMembers] = useState([]);
  const [collaborators, setCollaborators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState(false);

  // Add member controls (Owner only)
  const [selectedCollabId, setSelectedCollabId] = useState("");
  const [newRole, setNewRole] = useState("VIEWER");
  const [addingMember, setAddingMember] = useState(false);

  let currentUser = null;
  try { currentUser = JSON.parse(sessionStorage.getItem("soilMonitorUser") || "null"); } catch { /* ignore */ }
  const userRoles = Array.isArray(currentUser?.roles) ? currentUser.roles : [];
  const canDeleteGarden = userRoles.includes("ADMIN") || userRoles.includes("MANAGER");

  const loadAll = useCallback(async () => {
    if (!gardenId) return;
    setLoading(true);
    setError("");
    try {
      const [item, memberList, orgMembers] = await Promise.all([
        getGarden(gardenId),
        getGardenMembers(gardenId),
        getOrgContacts().catch(() => []),
      ]);
      const normalized = orgMembers.map((u) => ({
        id: u.userId,
        username: u.username,
        fullName: u.fullName,
        email: u.email,
      }));
      setGarden(item);
      setMembers(memberList);
      setCollaborators(normalized);
      if (normalized.length > 0) {
        setSelectedCollabId((prev) => (prev && normalized.some((u) => String(u.id) === String(prev)) ? prev : String(normalized[0].id)));
      }
    } catch (err) {
      setError(err.message || tx("Không thể tải thông tin vườn.", "Could not load garden."));
    } finally {
      setLoading(false);
    }
  }, [gardenId, tx]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const isOwner = garden?.myRole === "OWNER" || canDeleteGarden;

  async function handleAddMember(userId, role = newRole) {
    if (!userId) return;
    setAddingMember(true);
    setError("");
    setNotice("");
    try {
      const saved = await addGardenMember(gardenId, { userId: Number(userId), role });
      setNotice(
        tx(
          `Đã thêm @${saved.username} vào vườn với quyền ${saved.role}.`,
          `Added @${saved.username} to the garden as ${saved.role}.`
        )
      );
      await loadAll();
    } catch (err) {
      setError(err.message || tx("Không thể thêm thành viên.", "Could not add member."));
    } finally {
      setAddingMember(false);
    }
  }

  async function handleChangeRole(member, nextRole) {
    setError("");
    setNotice("");
    try {
      await updateGardenMemberRole(gardenId, member.userId, nextRole);
      setNotice(
        tx(
          `Đã cập nhật quyền của @${member.username} thành ${nextRole}.`,
          `Updated @${member.username}'s role to ${nextRole}.`
        )
      );
      await loadAll();
    } catch (err) {
      setError(err.message || tx("Không thể cập nhật quyền.", "Could not update role."));
    }
  }

  async function handleRemoveMember(member) {
    const isSelf = currentUser?.username === member.username;
    const msg = isSelf
      ? tx("Rời khỏi khu vườn này?", "Leave this garden?")
      : tx(`Xóa @${member.username} khỏi khu vườn?`, `Remove @${member.username} from this garden?`);
    if (!window.confirm(msg)) return;
    setError("");
    setNotice("");
    try {
      await removeGardenMember(gardenId, member.userId);
      if (isSelf) {
        sessionStorage.removeItem("soilMonitorActiveGarden");
        window.dispatchEvent(new Event("soil-monitor:gardens-updated"));
        navigate("/overview", { replace: true });
        return;
      }
      setNotice(tx(`Đã xóa @${member.username} khỏi khu vườn.`, `Removed @${member.username} from the garden.`));
      await loadAll();
    } catch (err) {
      setError(err.message || tx("Không thể xóa thành viên.", "Could not remove member."));
    }
  }

  async function deleteGarden() {
    if (!garden || !window.confirm(tx(`Xóa khu vườn “${garden.name}”? Thao tác này không thể hoàn tác.`, `Delete “${garden.name}”? This cannot be undone.`))) return;
    setError("");
    setDeleting(true);
    try {
      await deleteGardenRequest(gardenId);
      let activeGarden = null;
      try { activeGarden = JSON.parse(sessionStorage.getItem("soilMonitorActiveGarden") || "null"); } catch { /* ignore */ }
      if (activeGarden?.id === gardenId) sessionStorage.removeItem("soilMonitorActiveGarden");
      window.dispatchEvent(new Event("soil-monitor:gardens-updated"));
      navigate("/overview", { replace: true });
    } catch (err) {
      setError(err.message || tx("Không thể xóa khu vườn.", "Could not delete garden."));
    } finally {
      setDeleting(false);
    }
  }

  const selfMember = members.find((m) => m.username === currentUser?.username && m.role !== "OWNER");

  return (
    <>
      {notice && <div className="collab-notice">{notice}</div>}
      {error && <p className="garden-api-error" role="alert">{error}</p>}

      <section className="panel garden-settings-card" style={{ marginBottom: 14 }}>
        <div className="unit-row" style={{ marginTop: 0, paddingTop: 0, borderTop: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Globe size={18} />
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
        </div>
      </section>

      {!loading && garden && (
        <>
          {/* Garden Members & Access Control */}
          <section className="panel garden-settings-card" style={{ marginBottom: 14 }}>
            <div className="collab-head">
              <div>
                <h3 style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Users size={17} /> {tx("Thành viên & Phân quyền khu vườn", "Garden Members & Permissions")}
                </h3>
                <p>
                  {tx(
                    "Viewer chỉ có quyền xem dữ liệu; Collab có thể xem và điều chỉnh ô đất, thí nghiệm, biochar, lab, ML và mô phỏng.",
                    "Viewer has read-only access; Collab can view and modify plots, experiments, biochar, lab, ML, and simulation."
                  )}
                </p>
              </div>
              <span className={roleBadgeClass(garden.myRole)}>
                {tx("Quyền của bạn:", "Your role:")} {garden.myRole}
              </span>
            </div>

            {isOwner && collaborators.length > 0 && (
              <div className="collab-add-bar">
                <select
                  className="collab-select"
                  value={selectedCollabId}
                  onChange={(e) => setSelectedCollabId(e.target.value)}
                >
                  {collaborators.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName || c.username} (@{c.username})
                    </option>
                  ))}
                </select>
                <select
                  className="collab-select"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                >
                  <option value="VIEWER">{tx("Viewer (Chỉ xem)", "Viewer (Read-only)")}</option>
                  <option value="COLLAB">{tx("Collab (Xem & Điều chỉnh)", "Collab (View & Edit)")}</option>
                </select>
                <button
                  type="button"
                  className="collab-btn collab-btn-primary"
                  disabled={addingMember || !selectedCollabId}
                  onClick={() => handleAddMember(selectedCollabId, newRole)}
                >
                  <UserPlus size={13} /> {tx("Thêm nhân viên vào vườn", "Add Staff to garden")}
                </button>
              </div>
            )}

            <div className="directory-table-wrap">
              <table className="directory-table">
                <thead>
                  <tr>
                    <th>{tx("Thành viên", "Member")}</th>
                    <th>{tx("Tên đăng nhập", "Username")}</th>
                    <th>{tx("Quyền", "Role")}</th>
                    {isOwner && <th>{tx("Thao tác", "Actions")}</th>}
                  </tr>
                </thead>
                <tbody>
                  {members.map((member) => (
                    <tr key={`${member.role}-${member.userId}`}>
                      <td>
                        <div className="directory-person">
                          <Avatar initials={(member.fullName || member.username || "?").slice(0, 2).toUpperCase()} />
                          <strong>{member.fullName || member.username}</strong>
                        </div>
                      </td>
                      <td>@{member.username}</td>
                      <td>
                        {isOwner && member.role !== "OWNER" ? (
                          <select
                            className="collab-select"
                            value={member.role}
                            onChange={(e) => handleChangeRole(member, e.target.value)}
                          >
                            <option value="VIEWER">VIEWER</option>
                            <option value="COLLAB">COLLAB</option>
                          </select>
                        ) : (
                          <span className={roleBadgeClass(member.role)}>{member.role}</span>
                        )}
                      </td>
                      {isOwner && (
                        <td>
                          {member.role !== "OWNER" && (
                            <button
                              type="button"
                              className="collab-btn collab-btn-danger"
                              onClick={() => handleRemoveMember(member)}
                            >
                              <Trash2 size={13} /> {tx("Xóa", "Remove")}
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Garden Info + Danger Zone (Owner deletes; Member leaves) */}
          <section className="panel garden-settings-card">
            <div className="garden-settings-section">
              <span className="garden-settings-icon"><Icon name="sprout" size={20} /></span>
              <div>
                <strong>{garden.name}</strong>
                <p>
                  {garden.area} m² · {garden.slots} {tx("ô đất", "slots")} · {garden.address}
                  {garden.ownerUsername ? ` · Owner: @${garden.ownerUsername}` : ""}
                </p>
              </div>
            </div>
            {isOwner && canDeleteGarden ? (
              <div className="garden-danger-zone">
                <div>
                  <strong>{tx("Xóa khu vườn", "Delete garden")}</strong>
                </div>
                <button type="button" className="garden-delete-button" disabled={deleting} onClick={deleteGarden}>
                  <Icon name="x" size={16} /> {deleting ? t("common.deleting") : tx("Xóa khu vườn", "Delete garden")}
                </button>
              </div>
            ) : selfMember ? (
              <div className="garden-danger-zone">
                <div>
                  <strong>{tx("Rời khỏi khu vườn", "Leave garden")}</strong>
                </div>
                <button type="button" className="garden-delete-button" onClick={() => handleRemoveMember(selfMember)}>
                  <LogOut size={16} /> {tx("Rời khỏi khu vườn", "Leave garden")}
                </button>
              </div>
            ) : null}
          </section>
        </>
      )}
    </>
  );
}
