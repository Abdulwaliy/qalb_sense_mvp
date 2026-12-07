import { auth } from "./firebase.js";
import { getUserPreferences } from "../utils/preferences.js";

const REMOTE_API_URL = "https://qalb-sense-mvp.onrender.com";

async function getAuthHeaders() {
  const headers = { "Content-Type": "application/json" };
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Let backend return 401 cleanly if token retrieval fails.
  }
  return headers;
}

async function postReflection(baseUrl, payload, timeoutMs = 45000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers = await getAuthHeaders();
    const res = await fetch(`${baseUrl}/api/reflection`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      const error = await res.json().catch(() => ({}));
      const err = new Error(error?.error || error?.details || `Server returned ${res.status}`);
      err.status = res.status;
      err.code = error?.code || "";
      throw err;
    }

    const data = await res.json();
    if (!data?.reflection && !data?.outOfScope) {
      throw new Error("Empty reflection received from server");
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function getTimeOfDay() {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 7) return "early morning (Fajr)";
  if (hour >= 7 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}

export const generateReflection = async ({ mood, intensity, journal, userId }) => {
  const { countryCode } = getUserPreferences(userId || auth.currentUser?.uid);
  const payload = { mood, intensity, journal, userId, timeOfDay: getTimeOfDay(), countryCode };
  const configuredUrl = import.meta.env.VITE_API_URL;

  if (configuredUrl) {
    return await postReflection(configuredUrl, payload);
  }

  const isLocalhost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  if (isLocalhost) {
    try {
      return await postReflection("http://localhost:5000", payload, 30000);
    } catch (localErr) {
      console.warn("Local reflection server unavailable or failed, falling back to remote:", localErr.message);
    }
  }

  try {
    return await postReflection(REMOTE_API_URL, payload, 45000);
  } catch (err) {
    // Retry once for Render cold-start 502/503/504 or transient network hiccup
    if (!err.status || err.status >= 502) {
      await new Promise((r) => setTimeout(r, 2500));
      return await postReflection(REMOTE_API_URL, payload, 45000);
    }
    throw err;
  }
};

export const fetchMoodAyah = async (mood = "neutral") => {
  const configuredUrl = import.meta.env.VITE_API_URL;
  const query = `mood=${encodeURIComponent(mood || "neutral")}`;
  const isLocalhost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  const urls = configuredUrl
    ? [`${configuredUrl}/api/ayah?${query}`]
    : isLocalhost
    ? [`http://localhost:5000/api/ayah?${query}`, `${REMOTE_API_URL}/api/ayah?${query}`]
    : [`${REMOTE_API_URL}/api/ayah?${query}`];

  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {
      // Try next URL
    }
  }
  return null;
};

export const fetchTafsir = async (verseKey) => {
  if (!verseKey) return null;
  const configuredUrl = import.meta.env.VITE_API_URL;
  const query = `key=${encodeURIComponent(verseKey)}`;
  const isLocalhost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  const urls = configuredUrl
    ? [`${configuredUrl}/api/tafsir?${query}`]
    : isLocalhost
    ? [`http://localhost:5000/api/tafsir?${query}`, `${REMOTE_API_URL}/api/tafsir?${query}`]
    : [`${REMOTE_API_URL}/api/tafsir?${query}`];

  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {
      // Try next URL
    }
  }
  return null;
};

async function fetchSunnahEndpoint(pathAndQuery) {
  const configuredUrl = import.meta.env.VITE_API_URL;
  const isLocalhost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  const urls = configuredUrl
    ? [`${configuredUrl}${pathAndQuery}`]
    : isLocalhost
    ? [`http://localhost:5000${pathAndQuery}`, `${REMOTE_API_URL}${pathAndQuery}`]
    : [`${REMOTE_API_URL}${pathAndQuery}`];

  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {
      // Try next URL
    }
  }
  return null;
}

export const fetchSunnahBrowse = async (book = "hisn", page = 1, limit = 10) => {
  const q = `book=${encodeURIComponent(book)}&page=${encodeURIComponent(page)}&limit=${encodeURIComponent(limit)}`;
  return fetchSunnahEndpoint(`/api/sunnah/browse?${q}`);
};

export const fetchSunnahHadith = async (book = "bukhari", number) => {
  if (!number) return null;
  const q = `book=${encodeURIComponent(book)}&number=${encodeURIComponent(number)}`;
  return fetchSunnahEndpoint(`/api/sunnah/hadith?${q}`);
};

export const askSunnahQA = async (question, context = {}) => {
  const configuredUrl = import.meta.env.VITE_API_URL;
  const isLocalhost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  const urls = configuredUrl
    ? [`${configuredUrl}/api/sunnah-qa`]
    : isLocalhost
    ? ["http://localhost:5000/api/sunnah-qa", `${REMOTE_API_URL}/api/sunnah-qa`]
    : [`${REMOTE_API_URL}/api/sunnah-qa`];

  const { countryCode } = getUserPreferences(auth.currentUser?.uid);
  const payload = {
    question,
    moodContext: context.moodContext || "",
    journalThemes: context.journalThemes || "",
    countryCode,
  };

  let lastErr = null;
  const headers = await getAuthHeaders();
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) return data;
      const err = new Error(data?.error || data?.details || `Server returned ${res.status}`);
      err.status = res.status;
      err.code = data?.code || "";
      if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 413 || res.status === 429) {
        throw err;
      }
      lastErr = err;
    } catch (err) {
      if (err?.status === 400 || err?.status === 401 || err?.status === 403 || err?.status === 413 || err?.status === 429) {
        throw err;
      }
      lastErr = err;
    }
  }
  throw lastErr || new Error("Could not reach Ask QalbSense server");
};

export const fetchSunnahSuggestions = async ({ recentMoods = [], journalThemes = "", refreshSeed = 0 } = {}) => {
  const configuredUrl = import.meta.env.VITE_API_URL;
  const isLocalhost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  const urls = configuredUrl
    ? [`${configuredUrl}/api/sunnah-qa/suggestions`]
    : isLocalhost
    ? ["http://localhost:5000/api/sunnah-qa/suggestions", `${REMOTE_API_URL}/api/sunnah-qa/suggestions`]
    : [`${REMOTE_API_URL}/api/sunnah-qa/suggestions`];

  const headers = await getAuthHeaders();
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({ recentMoods, journalThemes, refreshSeed }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.suggestions) && data.suggestions.length > 0) {
          return data.suggestions;
        }
      }
    } catch {
      // Try next URL
    }
  }
  return null;
};

export const submitSunnahQAFeedback = async ({ question, rating, ayahKey = "", sourceRefs = [] }) => {
  const configuredUrl = import.meta.env.VITE_API_URL;
  const isLocalhost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  const urls = configuredUrl
    ? [`${configuredUrl}/api/sunnah-qa/feedback`]
    : isLocalhost
    ? ["http://localhost:5000/api/sunnah-qa/feedback", `${REMOTE_API_URL}/api/sunnah-qa/feedback`]
    : [`${REMOTE_API_URL}/api/sunnah-qa/feedback`];

  const headers = await getAuthHeaders();
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({ question, rating, ayahKey, sourceRefs }),
      });
      if (res.ok) return true;
    } catch {
      // Try next URL
    }
  }
  return false;
};
