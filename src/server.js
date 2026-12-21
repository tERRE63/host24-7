import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { createMonitor, validateMonitorInput, checkMonitor, calculateUptime } from "./monitor.js";
import { JsonStore } from "./store.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const PORT = Number(process.env.PORT || 3000);
const INTERVAL = Math.max(5000, Number(process.env.CHECK_INTERVAL_MS || 60000));
const TIMEOUT = Math.max(1000, Number(process.env.REQUEST_TIMEOUT_MS || 10000));
const API_KEY = process.env.API_KEY || "";
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, "data"));
const store = new JsonStore(DATA_DIR);
let monitors = [];
let checking = false;

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(JSON.stringify(data));
}

async function readJson(req) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 16_384) throw new Error("Request body is too large.");
  }
  try {
    return JSON.parse(body || "{}");
  } catch {
    throw new Error("Invalid JSON body.");
  }
}

function authorized(req) {
  return !API_KEY || req.headers["x-api-key"] === API_KEY;
}

async function runChecks() {
  if (checking) return;
  checking = true;
  try {
    for (const monitor of monitors) {
      const result = await checkMonitor(monitor, TIMEOUT);
      monitor.lastCheckedAt = result.checkedAt;
      monitor.status = result.status;
      monitor.responseTimeMs = result.responseTimeMs;
      monitor.statusCode = result.statusCode;
      monitor.lastError = result.error;
      monitor.history = [...(monitor.history || []), result].slice(-100);
      monitor.uptimePercentage = calculateUptime(monitor.history);
      await store.saveAll(monitors);
    }
  } finally {
    checking = false;
  }
}

function publicMonitor(monitor) {
  const { history, ...summary } = monitor;
  return { ...summary, historyCount: history?.length || 0 };
}

async function serveStatic(req, res) {
  const pathname = new URL(req.url, "http://localhost").pathname;
  const requested = pathname === "/" ? "index.html" : pathname.slice(1);
  const normalized = path.normalize(requested).replace(/^(\.\.(\/|\\|$))+/, "");
  const file = path.join(PUBLIC_DIR, normalized);
  if (!file.startsWith(PUBLIC_DIR)) return sendJson(res, 403, { error: "Forbidden" });

  const types = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml" };
  try {
    const content = await readFile(file);
    res.writeHead(200, {
      "Content-Type": types[path.extname(file)] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff"
    });
    res.end(content);
  } catch {
    sendJson(res, 404, { error: "Not found" });
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const parts = url.pathname.split("/").filter(Boolean);

    if (req.method === "GET" && url.pathname === "/api/health") {
      return sendJson(res, 200, { ok: true, service: "Host24-7", monitors: monitors.length, checking });
    }

    if (req.method === "GET" && url.pathname === "/api/monitors") {
      return sendJson(res, 200, monitors.map(publicMonitor));
    }

    if (req.method === "POST" && url.pathname === "/api/monitors") {
      if (!authorized(req)) return sendJson(res, 401, { error: "Invalid or missing API key." });
      const input = validateMonitorInput(await readJson(req));
      const monitor = createMonitor(input);
      monitors.push(monitor);
      await store.saveAll(monitors);
      void checkSingle(monitor);
      return sendJson(res, 201, publicMonitor(monitor));
    }

    if (parts[0] === "api" && parts[1] === "monitors" && parts[2] && parts[3] === "history" && req.method === "GET") {
      const monitor = monitors.find((item) => item.id === parts[2]);
      if (!monitor) return sendJson(res, 404, { error: "Monitor not found." });
      return sendJson(res, 200, monitor.history || []);
    }

    if (parts[0] === "api" && parts[1] === "monitors" && parts[2] && parts.length === 3 && req.method === "DELETE") {
      if (!authorized(req)) return sendJson(res, 401, { error: "Invalid or missing API key." });
      const index = monitors.findIndex((item) => item.id === parts[2]);
      if (index === -1) return sendJson(res, 404, { error: "Monitor not found." });
      monitors.splice(index, 1);
      await store.saveAll(monitors);
      return sendJson(res, 200, { ok: true });
    }

    if (url.pathname.startsWith("/api/")) return sendJson(res, 404, { error: "API route not found." });
    return serveStatic(req, res);
  } catch (error) {
    return sendJson(res, 400, { error: error.message || "Bad request." });
  }
});

async function checkSingle(monitor) {
  const result = await checkMonitor(monitor, TIMEOUT);
  const current = monitors.find((item) => item.id === monitor.id);
  if (!current) return;
  current.lastCheckedAt = result.checkedAt;
  current.status = result.status;
  current.responseTimeMs = result.responseTimeMs;
  current.statusCode = result.statusCode;
  current.lastError = result.error;
  current.history = [...(current.history || []), result].slice(-100);
  current.uptimePercentage = calculateUptime(current.history);
  await store.saveAll(monitors);
}

await store.init();
monitors = await store.getAll();
server.listen(PORT, () => {
  console.log(`Host24-7 is running at http://localhost:${PORT}`);
  console.log(`Loaded ${monitors.length} monitor(s). Check interval: ${INTERVAL}ms`);
});
void runChecks();
setInterval(() => void runChecks(), INTERVAL).unref();

function shutdown() {
  server.close(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
