import { apiRequest } from "./apiClient";

const request = (path, options) => apiRequest(`/api/sites${path}`, options);

export async function getGardens() {
  return (await request("")).map(toGarden);
}

export async function getGarden(siteId) {
  return toGarden(await request(`/${encodeURIComponent(siteId)}`));
}

export async function createGarden(payload) {
  return toGarden(await request("", { method: "POST", body: JSON.stringify(payload) }));
}

export async function deleteGarden(siteId) {
  await request(`/${encodeURIComponent(siteId)}`, { method: "DELETE" });
}

export async function createPlot(siteId, plot) {
  const result = await request(`/${encodeURIComponent(siteId)}/plots`, { method: "POST", body: JSON.stringify(plot) });
  return { ...result, id: result.plotId, crop: result.cropName || "" };
}

export async function getGardenMembers(siteId) {
  return request(`/${encodeURIComponent(siteId)}/members`, { method: "GET" });
}

export async function addGardenMember(siteId, { userId, role }) {
  return request(`/${encodeURIComponent(siteId)}/members`, {
    method: "POST",
    body: JSON.stringify({ userId, role }),
  });
}

export async function updateGardenMemberRole(siteId, userId, role) {
  return request(`/${encodeURIComponent(siteId)}/members/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
}

export async function removeGardenMember(siteId, userId) {
  await request(`/${encodeURIComponent(siteId)}/members/${encodeURIComponent(userId)}`, {
    method: "DELETE",
  });
}

export function toGarden(site) {
  const beds = (site.plots || []).map((plot) => ({
    ...plot,
    id: plot.plotId,
    crop: plot.cropName || "",
  }));
  const rows = beds.length ? Math.max(...beds.map((bed) => (bed.rowIndex ?? 0) + 1)) : 0;
  const columns = beds.length ? Math.max(...beds.map((bed) => (bed.columnIndex ?? 0) + 1)) : 0;
  return {
    ...site,
    id: site.siteId,
    area: site.areaM2,
    slots: beds.length,
    plantCount: site.plantCount ?? 0,
    myRole: site.myRole || "OWNER",
    ownerUsername: site.ownerUsername || "",
    rows,
    columns,
    beds,
  };
}
