/**
 * cross.config.js
 * ─────────────────────────────────────────────────────────
 * Configuration for cross-URL visual comparison.
 * Captures the same pages from two base URLs and diffs them.
 *
 * Typical use: compare production vs staging before a deploy.
 */

module.exports = {
  // ── Environments ───────────────────────────────────────
  envA: "https://myapp.com",          // "baseline" environment (e.g. production)
  envB: "https://staging.myapp.com",  // "candidate" environment (e.g. staging)

  // Human-readable labels used in the report
  envALabel: "Production",
  envBLabel: "Staging",

  // ── Comparison Sensitivity ─────────────────────────────
  threshold: 0.1,   // per-pixel colour tolerance (0 = exact, 1 = ignore all colour)
  failThreshold: 0.01,  // fail if more than 1% of pixels differ

  // ── Viewports ──────────────────────────────────────────
  viewports: [
    { name: "desktop", width: 1280, height: 720 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "mobile", width: 390, height: 844 },
  ],

  // ── Output Directories ─────────────────────────────────
  snapshotRoot: "./snapshots",   // envA → ./snapshots/envA, envB → ./snapshots/envB
  diffDir: "./diffs/cross",
  reportDir: "./reports",

  // ── Pages to test ──────────────────────────────────────
  // Each entry defines a path appended to envA and envB.
  tests: [
    {
      name: "home",
      path: "",
    },
  ],
};
