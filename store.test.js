import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { JsonStore } from "./src/store.js";

test("initializes and persists monitor data", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "host24-7-"));
  try {
    const store = new JsonStore(directory);
    await store.init();
    assert.deepEqual(await store.getAll(), []);
    const data = [{ id: "one", name: "Example" }];
    await store.saveAll(data);
    assert.deepEqual(await store.getAll(), data);
    const raw = await readFile(path.join(directory, "monitors.json"), "utf8");
    assert.match(raw, /Example/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
