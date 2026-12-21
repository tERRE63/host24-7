import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";

export class JsonStore {
  constructor(directory) {
    this.directory = directory;
    this.file = path.join(directory, "monitors.json");
    this.queue = Promise.resolve();
  }

  async init() {
    await mkdir(this.directory, { recursive: true });
    try {
      await readFile(this.file, "utf8");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      await this.#write([]);
    }
  }

  async getAll() {
    try {
      const raw = await readFile(this.file, "utf8");
      const data = JSON.parse(raw);
      return Array.isArray(data) ? data : [];
    } catch (error) {
      if (error.code === "ENOENT") return [];
      throw error;
    }
  }

  async saveAll(monitors) {
    this.queue = this.queue.then(() => this.#write(monitors));
    return this.queue;
  }

  async #write(monitors) {
    await mkdir(this.directory, { recursive: true });
    const temporary = `${this.file}.tmp`;
    await writeFile(temporary, JSON.stringify(monitors, null, 2), "utf8");
    await rename(temporary, this.file);
  }
}
