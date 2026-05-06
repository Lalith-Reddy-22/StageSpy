const path = require("path");
const fs = require("fs-extra");

/**
 * Manages baseline (golden) images.
 *
 * Directory layout:
 *   <baselineDir>/
 *     <testName>_<viewport>.png   ← current baseline
 *     .history/
 *       <testName>_<viewport>_<timestamp>.png  ← previous baselines
 */
class BaselineManager {
  constructor(baselineDir = "./baselines") {
    this.baselineDir = baselineDir;
    this.historyDir = path.join(baselineDir, ".history");
  }

  baselinePath(name, viewport = "desktop") {
    return path.join(this.baselineDir, `${name}_${viewport}.png`);
  }

  exists(name, viewport = "desktop") {
    return fs.existsSync(this.baselinePath(name, viewport));
  }

  /**
   * Save a new file as the baseline.
   * If a baseline already exists it is archived to .history/ first.
   */
  async save(name, viewport = "desktop", sourcePath) {
    const dest = this.baselinePath(name, viewport);
    await fs.ensureDir(this.baselineDir);

    if (fs.existsSync(dest)) {
      await fs.ensureDir(this.historyDir);
      const ts = Date.now();
      const archiveName = `${name}_${viewport}_${ts}.png`;
      await fs.copy(dest, path.join(this.historyDir, archiveName));
    }

    await fs.copy(sourcePath, dest);
    return dest;
  }

  /** Approve a snapshot as the new baseline (alias for save). */
  async approve(name, viewport = "desktop", snapshotPath) {
    return this.save(name, viewport, snapshotPath);
  }

  /** List all baseline entries. */
  async list() {
    await fs.ensureDir(this.baselineDir);
    const files = await fs.readdir(this.baselineDir);
    return files
      .filter((f) => f.endsWith(".png"))
      .map((f) => {
        const parts = f.replace(".png", "").split("_");
        const viewport = parts.pop();
        const name = parts.join("_");
        return { name, viewport, file: f, path: path.join(this.baselineDir, f) };
      });
  }
}

module.exports = { BaselineManager };
