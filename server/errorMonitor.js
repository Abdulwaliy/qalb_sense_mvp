// server/errorMonitor.js
// Lightweight, privacy-safe operational error reporter.
// Never logs user journal text, prompts, or secrets — only sanitized route/error metadata.

export function reportServerError({ route = "unknown", code = "INTERNAL_ERROR", message = "", status = 500 } = {}) {
  const payload = {
    level: status >= 500 ? "error" : "warn",
    event: "server_error",
    timestamp: new Date().toISOString(),
    route,
    status,
    code,
    message: String(message || "").slice(0, 240),
  };

  console.error("[MONITOR]", JSON.stringify(payload));

  const webhookUrl = String(process.env.ERROR_WEBHOOK_URL || "").trim();
  if (webhookUrl && status >= 500) {
    fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: `[QalbSense ${status}] ${route} (${code}): ${payload.message}`,
        ...payload,
      }),
    }).catch(() => {
      // Never let alerting failure impact API availability
    });
  }
}
