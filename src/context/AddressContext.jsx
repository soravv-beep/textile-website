/**
 * AddressContext — WovenHaat
 * Connects user's saved addresses to /api/addresses when authenticated,
 * with localStorage fallback when logged out.
 * API: { addresses, loading, addAddress, updateAddress, removeAddress, setDefault, defaultAddress }
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext.jsx";
import apiClient from "../services/apiClient.js";

const AddressContext = createContext(null);
const STORAGE_KEY = "wovenhaat_addresses";

function normalizeAddress(raw) {
  if (!raw) return null;
  return {
    ...raw,
    id: raw._id || raw.id,
  };
}

function loadLocalAddresses() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeAddress).filter(Boolean) : [];
  } catch {
    return [];
  }
}

export function AddressProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [addresses, setAddresses] = useState(() =>
    isAuthenticated ? [] : loadLocalAddresses()
  );
  const [loading, setLoading] = useState(false);

  const fetchAddresses = useCallback(async () => {
    if (!isAuthenticated) {
      setAddresses(loadLocalAddresses());
      return;
    }

    setLoading(true);
    try {
      const data = await apiClient.get("/addresses");
      if (Array.isArray(data?.addresses)) {
        setAddresses(data.addresses.map(normalizeAddress).filter(Boolean));
      }
    } catch {
      /* keep current addresses on transient failure */
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchAddresses();
  }, [fetchAddresses]);

  useEffect(() => {
    if (!isAuthenticated) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(addresses));
      } catch {
        /* storage unavailable */
      }
    }
  }, [addresses, isAuthenticated]);

  const addAddress = useCallback(
    async (addr) => {
      if (isAuthenticated) {
        const data = await apiClient.post("/addresses", addr);
        const created = normalizeAddress(data?.address);
        if (created) {
          setAddresses((prev) => {
            const updated = created.isDefault
              ? prev.map((a) => ({ ...a, isDefault: false }))
              : prev;
            return [created, ...updated];
          });
        }
        return created;
      }

      const newAddr = {
        ...addr,
        id: `addr_${Date.now()}`,
        isDefault: addresses.length === 0 ? true : !!addr.isDefault,
      };
      setAddresses((prev) => {
        const updated = newAddr.isDefault
          ? prev.map((a) => ({ ...a, isDefault: false }))
          : prev;
        return [...updated, newAddr];
      });
      return newAddr;
    },
    [addresses.length, isAuthenticated]
  );

  const updateAddress = useCallback(
    async (id, updates) => {
      if (isAuthenticated) {
        const data = await apiClient.put(`/addresses/${id}`, updates);
        const updatedAddr = normalizeAddress(data?.address);
        if (updatedAddr) {
          setAddresses((prev) => {
            let list = prev.map((a) => (a.id === id ? updatedAddr : a));
            if (updatedAddr.isDefault) {
              list = list.map((a) => ({ ...a, isDefault: a.id === updatedAddr.id }));
            }
            return list;
          });
        }
        return updatedAddr;
      }

      setAddresses((prev) => {
        let list = prev.map((a) => (a.id === id ? { ...a, ...updates } : a));
        if (updates.isDefault) {
          list = list.map((a) => ({ ...a, isDefault: a.id === id }));
        }
        return list;
      });
      return null;
    },
    [isAuthenticated]
  );

  const removeAddress = useCallback(
    async (id) => {
      if (isAuthenticated) {
        await apiClient.delete(`/addresses/${id}`);
        await fetchAddresses();
        return;
      }

      setAddresses((prev) => {
        const filtered = prev.filter((a) => a.id !== id);
        if (filtered.length > 0 && !filtered.some((a) => a.isDefault)) {
          filtered[0] = { ...filtered[0], isDefault: true };
        }
        return filtered;
      });
    },
    [isAuthenticated, fetchAddresses]
  );

  const setDefault = useCallback(
    async (id) => {
      if (isAuthenticated) {
        const data = await apiClient.patch(`/addresses/${id}/default`);
        const updatedAddr = normalizeAddress(data?.address);
        setAddresses((prev) =>
          prev.map((a) =>
            a.id === id
              ? { ...(updatedAddr || a), isDefault: true }
              : { ...a, isDefault: false }
          )
        );
        return;
      }

      setAddresses((prev) => prev.map((a) => ({ ...a, isDefault: a.id === id })));
    },
    [isAuthenticated]
  );

  const defaultAddress = useMemo(
    () => addresses.find((a) => a.isDefault) || addresses[0] || null,
    [addresses]
  );

  const value = useMemo(
    () => ({
      addresses,
      loading,
      addAddress,
      updateAddress,
      removeAddress,
      setDefault,
      defaultAddress,
    }),
    [addresses, loading, addAddress, updateAddress, removeAddress, setDefault, defaultAddress]
  );

  return <AddressContext.Provider value={value}>{children}</AddressContext.Provider>;
}

export function useAddress() {
  const ctx = useContext(AddressContext);
  return (
    ctx ?? {
      addresses: [],
      loading: false,
      addAddress: async () => {},
      updateAddress: async () => {},
      removeAddress: async () => {},
      setDefault: async () => {},
      defaultAddress: null,
    }
  );
}

export default AddressContext;
