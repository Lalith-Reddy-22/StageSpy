const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs-extra");
const { Runner } = require("./src/runner");
const { BaselineManager } = require("./src/baseline-manager");
const { crossCompare } = require("./src/cross-compare");

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// In-memory store for runs
const runs = new Map();

// ── POST /runs ─────────────────────────────────────────────────────────────
// Run visual regression tests
app.post("/runs", async (req, res) => {
  try {
    const config = req.body;
    const runId = `run_${Date.now()}`;
    
    runs.set(runId, { status: "running", startTime: Date.now() });

    const runner = new Runner(config);
    const result = await runner.run({ updateBaselines: false });

    runs.set(runId, {
      status: "completed",
      ...result,
      config,
    });

    res.json({ runId, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /runs/update ──────────────────────────────────────────────────────
// Update all baselines
app.post("/runs/update", async (req, res) => {
  try {
    const config = req.body;
    const runId = `run_${Date.now()}`;

    const runner = new Runner(config);
    const result = await runner.run({ updateBaselines: true });

    runs.set(runId, {
      status: "completed",
      ...result,
      config,
    });

    res.json({ runId, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /runs/cross ───────────────────────────────────────────────────────
// Cross-URL comparison
app.post("/runs/cross", async (req, res) => {
  try {
    const config = req.body;
    const runId = `run_${Date.now()}`;

    runs.set(runId, { status: "running", startTime: Date.now() });

    const reportPath = await crossCompare(config);
    const reportContent = await fs.readFile(reportPath, "utf8");

    runs.set(runId, {
      status: "completed",
      reportPath,
      reportContent,
      config,
    });

    res.json({ runId, reportPath });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /runs/:id ──────────────────────────────────────────────────────────
// Get run results
app.get("/runs/:id", (req, res) => {
  const run = runs.get(req.params.id);
  if (!run) return res.status(404).json({ error: "Run not found" });
  res.json(run);
});

// ── GET /baselines ─────────────────────────────────────────────────────────
// List all baselines
app.get("/baselines", async (req, res) => {
  try {
    const baselineDir = req.query.baselineDir || "./baselines";
    const manager = new BaselineManager(baselineDir);
    const baselines = await manager.list();
    res.json(baselines);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /baselines/:name/approve ──────────────────────────────────────────
// Approve a snapshot as the new baseline
app.post("/baselines/:name/approve", async (req, res) => {
  try {
    const { name } = req.params;
    const { viewport = "desktop", snapshotPath, baselineDir = "./baselines" } = req.body;

    if (!snapshotPath) {
      return res.status(400).json({ error: "snapshotPath is required" });
    }

    const manager = new BaselineManager(baselineDir);
    const dest = await manager.approve(name, viewport, snapshotPath);
    res.json({ success: true, baselinePath: dest });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /images/:type/:file ────────────────────────────────────────────────
// Serve image files (baselines, snapshots, diffs)
app.get("/images/:type/:file", (req, res) => {
  const { type, file } = req.params;
  const baseDir = type === "baseline" ? "./baselines" : type === "snapshot" ? "./snapshots" : "./diffs";
  const filePath = path.join(baseDir, file);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: "Image not found" });
  }

  res.sendFile(path.resolve(filePath));
});

// ── GET /reports/:file ─────────────────────────────────────────────────────
// Serve HTML reports
app.get("/reports/:file", (req, res) => {
  const filePath = path.join("./reports", req.params.file);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: "Report not found" });
  }
  res.sendFile(path.resolve(filePath));
});

app.listen(PORT, () => {
  console.log(`🚀 Visual Regress Backend running on http://localhost:${PORT}`);
});
