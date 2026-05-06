/**
 * visual.config.js
 * ─────────────────────────────────────────────────────────
 * Configuration for the Visual Regression Test Runner.
 * Copy and adapt this file for your project.
 */

module.exports = {
  // ── Directories ────────────────────────────────────────
  baselineDir: "./baselines",   // Golden/reference images
  snapshotDir: "./snapshots",   // Fresh captures each run
  diffDir: "./diffs",       // Pixel diff output
  reportDir: "./reports",     // HTML report output

  // ── Comparison Sensitivity ─────────────────────────────
  // Per-pixel colour tolerance: 0 = exact, 1 = ignore all colour
  threshold: 0.1,

  // Maximum % of pixels allowed to differ before failing the test
  // 0.01 = 1%
  failThreshold: 0.01,

  // ── Viewports ──────────────────────────────────────────
  viewports: [
    { name: "desktop", width: 1280, height: 720 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "mobile", width: 390, height: 844 },
  ],

  // ── Tests ──────────────────────────────────────────────
  tests: [
    {
      name: "home",
      url: "http://localhost:3000/",
      // Optionally restrict to a subset of viewports:
      // viewports: ["desktop", "mobile"],
    },
  ],
};
