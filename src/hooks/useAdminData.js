/**
 * React bindings for the admin data cache (src/services/adminStore.js).
 * Components subscribe once; the store keeps a single in-memory snapshot so
 * localStorage is never parsed on every render.
 */
import { useSyncExternalStore } from "react";
import { getSnapshot, subscribe } from "../services/adminStore.js";

export function useAdminSnapshot() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useStorefrontData() {
  return useAdminSnapshot().storefront;
}

export function useAdminData(resource) {
  const snap = useAdminSnapshot();
  return snap.admin[resource] || [];
}
