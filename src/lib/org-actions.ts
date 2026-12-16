import { localDb } from "@/lib/local-db";
import { useAppStore } from "@/store/app-store";

/**
 * Leaves an organization as the current user, purges its local Dexie cache,
 * and removes it from the global Zustand store.
 */
export async function leaveOrganizationAction(
  orgId: string,
  userId: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`/api/v1/orgs/${orgId}/members/${userId}`, {
      method: "DELETE",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, error: data.error || "Failed to leave business" };
    }

    // Purge local Dexie cache for this org
    await Promise.all([
      localDb.expenses.where("orgId").equals(orgId).delete(),
      localDb.dailyLogs.where("orgId").equals(orgId).delete(),
      localDb.categories.where("orgId").equals(orgId).delete(),
      localDb.syncQueue.where("orgId").equals(orgId).delete(),
    ]);

    useAppStore.getState().removeOrgFromStore(orgId);
    return { ok: true };
  } catch {
    return { ok: false, error: "Network error while leaving business" };
  }
}
