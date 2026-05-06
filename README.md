# visual-regress

Lightweight visual regression testing backend. Captures screenshots with Playwright, diffs them with pixelmatch, and returns structured JSON results.

## Install

```bash
npm install
npx playwright install chromium
```

## Start

```bash
npm start
# → http://localhost:4000
```

## API

### Run tests

```
POST /runs
```
Body: config object

```json
{
  "baselineDir": "./baselines",
  "snapshotDir": "./snapshots",
  "diffDir": "./diffs",
  "reportDir": "./reports",
  "threshold": 0.1,
  "failThreshold": 0.01,
  "viewports": [
    { "name": "desktop", "width": 1280, "height": 720 },
    { "name": "mobile",  "width": 390,  "height": 844 }
  ],
  "tests": [
    { "name": "home", "url": "http://localhost:3000/" }
  ]
}
```

### Update baselines

```
POST /runs/update
```
Same body as `/runs` — re-captures and saves all baselines.

### Cross-URL comparison

```
POST /runs/cross
```

```json
{
  "envA": "https://prod.example.com",
  "envB": "https://staging.example.com",
  "envALabel": "Production",
  "envBLabel": "Staging",
  "threshold": 0.1,
  "failThreshold": 0.01,
  "viewports": [{ "name": "desktop", "width": 1280, "height": 720 }],
  "tests": [{ "name": "home", "path": "/" }]
}
```

### Get run results

```
GET /runs/:id
```

### List baselines

```
GET /baselines?baselineDir=./baselines
```

### Approve snapshot as baseline

```
POST /baselines/:name/approve
```

```json
{ "viewport": "desktop", "snapshotPath": "./snapshots/home_desktop.png" }
```

### Serve images

```
GET /images/:type/:file
```
`type` = `baseline` | `snapshot` | `diff`

### Serve reports

```
GET /reports/:file
```

## Project Structure

```
src/
  capturer.js          # Playwright screenshot capture
  differ.js            # pixelmatch image comparison
  reporter.js          # HTML report generation
  baseline-manager.js  # Baseline save / approve / list
  runner.js            # Test runner
  cross-compare.js     # Cross-URL comparison runner
server.js              # Express API server
```
