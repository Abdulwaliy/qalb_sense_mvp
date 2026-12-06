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

async function postWaitlistApi(endpointPath, payload, timeoutMs = 15000) {
  const urls = getApiUrls(endpointPath);
  let lastError = null;

  for (const url of urls) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timer);

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = new Error(data?.error || `Server returned ${res.status}`);
        err.status = res.status;
        // Client validation (400), auth (403), or rate limit (429): do not fall back to another host.
        if (res.status >= 400 && res.status < 500) {
          throw err;
        }
        lastError = err;
        continue;
      }
      return data;
    } catch (err) {
      if (err?.status >= 400 && err?.status < 500) {
        throw err;
      }
      lastError = err;
    }
  }

  throw lastError || new Error("Unable to reach the waitlist service. Please try again.");
}

export async function joinWaitlist(email) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const data = await postWaitlistApi("/api/waitlist", { email: normalizedEmail });

  return {
    duplicate: Boolean(data.duplicate),
    waitlistId: data.waitlistId || "",
    feedbackToken: data.feedbackToken || "",
  };
}

export async function submitWaitlistFeedback(waitlistId, interests, feedbackToken) {
  if (!waitlistId || !feedbackToken || !Array.isArray(interests) || interests.length === 0) {
    throw new Error("Waitlist feedback is incomplete.");
  }

  await postWaitlistApi("/api/waitlist/feedback", {
    waitlistId,
    feedbackToken,
    interests,
  });

  return { success: true };
}
