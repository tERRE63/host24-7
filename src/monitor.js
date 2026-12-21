import { randomUUID } from "node:crypto";

export function validateMonitorInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Request body must be a JSON object.");
  }

  const name = typeof input.name === "string" ? input.name.trim() : "";
  const rawUrl = typeof input.url === "string" ? input.url.trim() : "";

  if (!name || name.length > 80) {
    throw new Error("Name is required and must be 80 characters or fewer.");
  }

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("A valid URL is required.");
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Only HTTP and HTTPS URLs are supported.");
  }

  if (!parsed.hostname) {
    throw new Error("URL must include a hostname.");
  }

  return { name, url: parsed.toString() };
}

export function createMonitor(input, now = new Date()) {
  const validated = validateMonitorInput(input);
  return {
    id: randomUUID(),
    ...validated,
    createdAt: now.toISOString(),
    lastCheckedAt: null,
    status: "pending",
    responseTimeMs: null,
    statusCode: null,
    uptimePercentage: null,
    history: []
  };
}

export function calculateUptime(history) {
  if (!Array.isArray(history) || history.length === 0) return null;
  const successful = history.filter((item) => item.status === "up").length;
  return Number(((successful / history.length) * 100).toFixed(2));
}

export async function checkMonitor(monitor, timeoutMs = 10000, fetchImpl = fetch) {
  const started = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(monitor.url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": "Host24-7/1.0 (+https://github.com)" }
    });

    return {
      id: randomUUID(),
      checkedAt: new Date().toISOString(),
      status: response.ok ? "up" : "down",
      statusCode: response.status,
      responseTimeMs: Date.now() - started,
      error: response.ok ? null : `HTTP ${response.status}`
    };
  } catch (error) {
    return {
      id: randomUUID(),
      checkedAt: new Date().toISOString(),
      status: "down",
      statusCode: null,
      responseTimeMs: Date.now() - started,
      error: error.name === "AbortError" ? "Request timed out" : error.message
    };
  } finally {
    clearTimeout(timeout);
  }
}
