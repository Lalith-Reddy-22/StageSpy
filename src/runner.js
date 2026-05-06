const path = require("path");
const { Capturer } = require("./capturer");
const { compareImages } = require("./differ");
const { BaselineManager } = require("./baseline-manager");
const { generateReport } = require("./reporter");
const fs = require("fs-extra");

class Runner {
  constructor(config = {}) {
    this.config = {
      baselineDir: config.baselineDir || "./baselines",
      snapshotDir: config.snapshotDir || "./snapshots",
      diffDir: config.diffDir || "./diffs",
      reportDir: config.reportDir || "./reports",
      threshold: config.threshold ?? 0.1,
      failThreshold: config.failThreshold ?? 0.01,
      viewports: config.viewports || [
        { name: "desktop", width: 1280, height: 720 },
        { name: "mobile", width: 390, height: 844 },
      ],
      tests: config.tests || [],
    };

    this.capturer = new Capturer({
      outputDir: this.config.snapshotDir,
      viewports: this.config.viewports,
    });

    this.baseline = new BaselineManager(this.config.baselineDir);
  }

  async run({ updateBaselines = false } = {}) {
    const startTime = Date.now();
    const results = [];

    await fs.ensureDir(this.config.snapshotDir);
    await fs.ensureDir(this.config.diffDir);

    let useBrowser = true;
    try {
      await this.capturer.init();
    } catch {
      useBrowser = false;
    }

    for (const test of this.config.tests) {
      const vpFilter = test.viewports || null;
      const activeViewports = vpFilter
        ? this.config.viewports.filter((v) => vpFilter.includes(v.name))
        : this.config.viewports;

      for (const vp of activeViewports) {
        const snapshotPath = path.join(this.config.snapshotDir, `${test.name}_${vp.name}.png`);
        const diffPath = path.join(this.config.diffDir, `${test.name}_${vp.name}_diff.png`);

        if (useBrowser) {
          try {
            await this.capturer.capture(test.name, test.url, {
              viewports: [vp.name],
              selector: test.selector,
              waitMs: test.waitMs,
            });
          } catch (err) {
            results.push({ name: test.name, viewport: vp.name, error: err.message, passed: false });
            continue;
          }
        }

        if (updateBaselines) {
          await this.baseline.save(test.name, vp.name, snapshotPath);
          results.push({ name: test.name, viewport: vp.name, passed: true, baselineUpdated: true });
          continue;
        }

        if (!this.baseline.exists(test.name, vp.name)) {
          await this.baseline.save(test.name, vp.name, snapshotPath);
          results.push({ name: test.name, viewport: vp.name, passed: true, newBaseline: true,
            snapshotPath, baselinePath: this.baseline.baselinePath(test.name, vp.name) });
          continue;
        }

        try {
          const result = await compareImages(
            this.baseline.baselinePath(test.name, vp.name),
            snapshotPath,
            diffPath,
            { threshold: this.config.threshold, failThreshold: this.config.failThreshold }
          );
          results.push({ ...result, name: test.name, viewport: vp.name, url: test.url });
        } catch (err) {
          results.push({ name: test.name, viewport: vp.name, error: err.message, passed: false });
        }
      }
    }

    if (useBrowser) await this.capturer.close();

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    const reportPath = await generateReport(results, this.config.reportDir, { duration });

    return {
      duration,
      passed: results.filter((r) => r.passed).length,
      failed: results.filter((r) => !r.passed).length,
      results,
      reportPath,
    };
  }
}

module.exports = { Runner };
