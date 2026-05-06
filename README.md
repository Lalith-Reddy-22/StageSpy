# visual-regress

Lightweight visual regression testing tool. Captures screenshots with Playwright, diffs them with pixelmatch, and generates a self-contained HTML report.

## Install

```bash
npm install
npx playwright install chromium
```

## Usage

### Standard regression (baseline vs snapshot)

Configure `visual.config.js`, then:

```bash
# First run — capture baselines
npm run test:update

# Subsequent runs — compare against baselines
npm test

# List all recorded baselines
npm run test:list

# Approve a failed snapshot as the new baseline
node cli.js approve <name> --viewport <viewport>
```

### Cross-URL comparison (e.g. production vs staging)

Configure `cross.config.js`, then:

```bash
npm run cross
# or with overrides
node cross.js --env-a https://prod.example.com --env-b https://staging.example.com
```

## Configuration

### `visual.config.js`

| Key             | Default         | Description                                      |
|-----------------|-----------------|--------------------------------------------------|
| `baselineDir`   | `./baselines`   | Golden/reference images                          |
| `snapshotDir`   | `./snapshots`   | Fresh captures each run                          |
| `diffDir`       | `./diffs`       | Pixel diff output                                |
| `reportDir`     | `./reports`     | HTML report output                               |
| `threshold`     | `0.1`           | Per-pixel colour tolerance (0 = exact)           |
| `failThreshold` | `0.01`          | Max % of differing pixels before failing         |
| `viewports`     | desktop/tablet/mobile | Viewport sizes to test                   |
| `tests`         | `[]`            | Array of `{ name, url, viewports?, selector?, waitMs? }` |

### `cross.config.js`

| Key          | Description                              |
|--------------|------------------------------------------|
| `envA`       | Baseline URL (e.g. production)           |
| `envB`       | Candidate URL (e.g. staging)             |
| `envALabel`  | Human-readable label for envA            |
| `envBLabel`  | Human-readable label for envB            |
| `tests`      | Array of `{ name, path, viewports? }`    |

Other keys (`threshold`, `failThreshold`, `viewports`, `reportDir`) work the same as `visual.config.js`.

## Project Structure

```
src/
  capturer.js        # Playwright screenshot capture
  differ.js          # pixelmatch image comparison
  reporter.js        # HTML report generation
  baseline-manager.js# Baseline save / approve / list
  runner.js          # Standard test runner (uploads to SaaS backend)
  cross-compare.js   # Cross-URL comparison runner
  api.js             # SaaS backend API client
cli.js               # CLI entry point (run / update / approve / list)
cross.js             # Cross-URL CLI entry point
visual.config.js     # Standard test configuration
cross.config.js      # Cross-URL test configuration
```

## Report

After each run an HTML report is written to `./reports/`. It includes baseline, snapshot, and diff images inline (no server needed) with pass/fail filtering.

## Dependencies

- [playwright](https://playwright.dev/) — browser automation
- [pixelmatch](https://github.com/mapbox/pixelmatch) — pixel-level image diffing
- [sharp](https://sharp.pixelplumbing.com/) — image resizing/normalisation
- [pngjs](https://github.com/pngjs/pngjs) — PNG read/write
- [chalk](https://github.com/chalk/chalk) — terminal colours
- [commander](https://github.com/tj/commander.js) — CLI argument parsing
- [fs-extra](https://github.com/jprichardson/node-fs-extra) — enhanced file system utilities
