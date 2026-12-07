import { auth } from "./firebase.js";

const REMOTE_API_URL = "https://qalb-sense-mvp.onrender.com";

function getApiUrls(endpointPath) {
  const configuredUrl = import.meta.env.VITE_API_URL;
  const isLocalhost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  return configuredUrl
    ? [`${configuredUrl}${endpointPath}`]
    : isLocalhost
    ? [`http://localhost:5000${endpointPath}`, `${REMOTE_API_URL}${endpointPath}`]
    : [`${REMOTE_API_URL}${endpointPath}`];
}

async function getAuthHeaders(forceRefresh = false) {
  const headers = { "Content-Type": "application/json" };
  const token = await auth.currentUser?.getIdToken(forceRefresh);
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export async function getAiConsentStatus() {
  const headers = await getAuthHeaders();
  const urls = getApiUrls("/api/consent");
  let lastError = null;

  for (const url of urls) {
    try {
      const res = await fetch(url, { method: "GET", headers });
      const data = await res.json().catch(() => ({}));
      if (res.ok) return data;
      const err = new Error(data?.error || `Server returned ${res.status}`);
      err.status = res.status;
      if (res.status === 401 || res.status === 403) throw err;
      lastError = err;
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) throw err;
      lastError = err;
    }
  }
  throw lastError || new Error("Unable to load AI consent status.");
}

export async function setAiConsent(granted) {
  const headers = await getAuthHeaders(true);
  const urls = getApiUrls("/api/consent");
  let lastError = null;

  for (const url of urls) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({ granted: Boolean(granted) }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) return data;
      const err = new Error(data?.error || `Server returned ${res.status}`);
      err.status = res.status;
      if (res.status === 400 || res.status === 401 || res.status === 403) throw err;
      lastError = err;
    } catch (err) {
      if (err?.status === 400 || err?.status === 401 || err?.status === 403) throw err;
      lastError = err;
    }
  }
  throw lastError || new Error("Unable to update AI consent.");
}
