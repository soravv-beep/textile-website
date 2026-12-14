/**
 * Bulk enquiry transport.
 *
 * The real endpoint is `POST /api/bulk-enquiry` on the same origin, so the page
 * needs no CORS setup and Dev 1 can mount a handler (Express, Vite middleware,
 * serverless function) at that path without touching the UI.
 *
 * Contract sent to the endpoint — multipart/form-data:
 *   payload  JSON string of every field in the RFQ form
 *   file     the reference image or design file, when one was attached
 *
 * Until that route exists (the current Vite build is static) the function
 * falls back to a demo mode: it waits briefly, returns a reference number and
 * keeps a local copy in localStorage. Any real server error is surfaced to the
 * form instead of being swallowed.
 */

import { API_BASE_URL } from "./apiClient.js";

const ENDPOINT = `${API_BASE_URL}/bulk-enquiry`;
const STORAGE_KEY = "wovenhaat.bulkEnquiries";

/** Reference shown on the success screen, e.g. WH-2611-7K4Q. */
export function createReference() {
  const now = new Date();
  const stamp = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `WH-${stamp}-${suffix}`;
}

function delay(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/** Demo fallback only — never a substitute for the backend. */
function saveLocally(payload, reference) {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    list.push({ reference, payload, savedAt: new Date().toISOString() });
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(-20)));
  } catch {
    /* private mode / quota — the success screen still works */
  }
}

/**
 * @param {object} fields every RFQ field
 * @param {File|null} [fields.file] optional attachment
 * @returns {Promise<{reference: string, mocked: boolean}>}
 */
export async function submitBulkEnquiry({ file, ...fields }) {
  const reference = createReference();
  const payload = { ...fields, reference, source: "bulk-orders-page" };

  const body = new FormData();
  body.append("payload", JSON.stringify(payload));
  if (file) body.append("file", file, file.name);

  let response;
  try {
    response = await fetch(ENDPOINT, { method: "POST", body });
  } catch {
    // Offline, or a static host without the route: fall through to demo mode.
    response = undefined;
  }

  if (response?.ok) {
    const data = await response.json().catch(() => ({}));
    return { reference: data.reference || reference, mocked: false };
  }

  // 404/405/501 mean the route is not mounted yet. Anything else is a real
  // failure the studio should see, so let the caller show an error.
  const routeMissing =
    !response || [404, 405, 501].includes(response.status);
  if (!routeMissing) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData?.message || "We couldn't send that just now. Please email the studio directly.");
  }

  await delay(700);
  saveLocally(payload, reference);
  return { reference, mocked: true };
}
