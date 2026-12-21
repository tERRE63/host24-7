import test from "node:test";
import assert from "node:assert/strict";
import { validateMonitorInput, createMonitor, calculateUptime, checkMonitor } from "./src/monitor.js";

test("validates and normalizes a valid HTTPS monitor", () => {
  const result = validateMonitorInput({ name: " Example ", url: "https://example.com" });
  assert.equal(result.name, "Example");
  assert.equal(result.url, "https://example.com/");
});

test("rejects unsupported protocols", () => {
  assert.throws(() => validateMonitorInput({ name: "Local", url: "ftp://example.com" }), /Only HTTP and HTTPS/);
});

test("rejects an empty or oversized name", () => {
  assert.throws(() => validateMonitorInput({ name: " ", url: "https://example.com" }), /Name is required/);
  assert.throws(() => validateMonitorInput({ name: "x".repeat(81), url: "https://example.com" }), /80 characters/);
});

test("creates a monitor with pending status and empty history", () => {
  const monitor = createMonitor({ name: "Demo", url: "https://example.com" }, new Date("2026-01-01T00:00:00.000Z"));
  assert.equal(monitor.name, "Demo");
  assert.equal(monitor.status, "pending");
  assert.deepEqual(monitor.history, []);
  assert.equal(monitor.createdAt, "2026-01-01T00:00:00.000Z");
  assert.ok(monitor.id);
});

test("calculates uptime percentage and handles empty history", () => {
  assert.equal(calculateUptime([]), null);
  assert.equal(calculateUptime([{ status: "up" }, { status: "down" }, { status: "up" }]), 66.67);
});

test("checkMonitor records a successful response", async () => {
  const monitor = { url: "https://example.com" };
  const fakeFetch = async () => ({ ok: true, status: 200 });
  const result = await checkMonitor(monitor, 1000, fakeFetch);
  assert.equal(result.status, "up");
  assert.equal(result.statusCode, 200);
  assert.equal(typeof result.responseTimeMs, "number");
});

test("checkMonitor records an HTTP failure", async () => {
  const result = await checkMonitor({ url: "https://example.com" }, 1000, async () => ({ ok: false, status: 503 }));
  assert.equal(result.status, "down");
  assert.equal(result.statusCode, 503);
  assert.equal(result.error, "HTTP 503");
});

test("checkMonitor records a network error", async () => {
  const result = await checkMonitor({ url: "https://example.com" }, 1000, async () => { throw new Error("Network unavailable"); });
  assert.equal(result.status, "down");
  assert.equal(result.error, "Network unavailable");
});
