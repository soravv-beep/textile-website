import { useCallback, useEffect, useRef, useState } from "react";

/** Small toast state for admin screens with auto-dismiss. */
export function useAdminToast() {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    []
  );

  const showToast = useCallback((message, tone = "success") => {
    setToast({ message, tone, id: Date.now() });
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setToast(null), 4500);
  }, []);

  const clearToast = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setToast(null);
  }, []);

  return { toast, showToast, clearToast };
}

/** Focus a page heading after save/delete so keyboard users land in context. */
export function focusPageHeading(id = "ad-page-title") {
  window.requestAnimationFrame(() => {
    const el = document.getElementById(id);
    if (el) el.focus({ preventScroll: false });
  });
}
