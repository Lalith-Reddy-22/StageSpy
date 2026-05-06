const path = require("path");
const fs = require("fs-extra");

/**
 * Captures screenshots using Playwright.
 *
 * Usage:
 *   const capturer = new Capturer({ outputDir: "./snapshots" });
 *   await capturer.init();
 *   await capturer.capture("home", "https://example.com");
 *   await capturer.close();
 */
class Capturer {
  constructor(options = {}) {
    this.outputDir = options.outputDir || "./snapshots";
    this.viewports = options.viewports || [
      { name: "desktop", width: 1280, height: 720 },
      { name: "tablet", width: 768, height: 1024 },
      { name: "mobile", width: 390, height: 844 },
    ];
    this.browser = null;
    this.context = null;
  }

  async init() {
    // Playwright is loaded lazily so the module works even if browser install
    // failed (useful for demo / report-only mode).
    const { chromium } = require("playwright");
    this.browser = await chromium.launch({ headless: true });
    this.context = await this.browser.newContext();
    await fs.ensureDir(this.outputDir);
  }

  /**
   * Capture one or more viewport screenshots of a URL.
   * @param {string} name   - Logical test name, used in filename
   * @param {string} url    - URL to visit
   * @param {object} opts
   * @param {string[]} opts.viewports - Subset of viewport names to capture
   * @param {string}   opts.selector  - CSS selector to screenshot instead of full page
   * @param {number}   opts.waitMs    - Extra wait after load (ms)
   * @returns {Promise<string[]>} Paths of the written PNG files
   */
  async capture(name, url, opts = {}) {
    const viewports = opts.viewports
      ? this.viewports.filter((v) => opts.viewports.includes(v.name))
      : this.viewports;

    const results = [];

    for (const vp of viewports) {
      const page = await this.context.newPage();
      await page.setViewportSize({ width: vp.width, height: vp.height });

      await page.goto(url, { waitUntil: "networkidle" });

      if (opts.waitMs) await page.waitForTimeout(opts.waitMs);

      const outPath = path.join(this.outputDir, `${name}_${vp.name}.png`);
      const target = opts.selector ? page.locator(opts.selector) : page;
      await target.screenshot({ path: outPath, fullPage: !opts.selector });

      await page.close();
      results.push(outPath);
    }

    return results.length === 1 ? results[0] : results;
  }

  async close() {
    if (this.browser) await this.browser.close();
  }
}

module.exports = { Capturer };
