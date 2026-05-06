const path = require("path");
const fs = require("fs-extra");

/**
 * Converts an image file to a base64 data URI.
 * Returns an empty string if the file doesn't exist.
 */
function toDataURI(filePath) {
  try {
    const data = fs.readFileSync(filePath);
    return `data:image/png;base64,${data.toString("base64")}`;
  } catch {
    return "";
  }
}

/**
 * Generate a self-contained HTML report (all images inlined as base64).
 */
async function generateReport(results, reportDir, meta = {}) {
  await fs.ensureDir(reportDir);

  const now = new Date().toLocaleString();
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  const total  = results.length;

  const cards = results.map((r) => {
    const statusClass = r.passed ? "pass" : "fail";
    const statusLabel = r.newBaseline
      ? "NEW"
      : r.baselineUpdated
      ? "UPDATED"
      : r.error
      ? "ERROR"
      : r.passed
      ? "PASS"
      : "FAIL";

    const baselineURI = r.baselinePath ? toDataURI(r.baselinePath) : "";
    const snapshotURI = r.snapshotPath ? toDataURI(r.snapshotPath) : "";
    const diffURI     = r.diffPath     ? toDataURI(r.diffPath)     : "";

    const diffInfo = r.diffPercent !== undefined
      ? `<div class="diff-stats">
           <span class="stat">${r.diffPercent}% different</span>
           <span class="stat">${r.numDiffPixels?.toLocaleString()} px changed</span>
           <span class="stat">${r.width}×${r.height}</span>
         </div>`
      : r.error
      ? `<div class="error-msg">${r.error}</div>`
      : "";

    const approveBtn = !r.passed && !r.error
      ? `<button class="approve-btn" onclick="approveBaseline('${r.name}','${r.viewport}')">Approve as New Baseline</button>`
      : "";

    const imagesRow = baselineURI || snapshotURI || diffURI
      ? `<div class="images">
          ${baselineURI ? `<div class="img-col"><div class="img-label">Baseline</div><img src="${baselineURI}" alt="baseline"/></div>` : ""}
          ${snapshotURI ? `<div class="img-col"><div class="img-label">Snapshot</div><img src="${snapshotURI}" alt="snapshot"/></div>` : ""}
          ${diffURI     ? `<div class="img-col"><div class="img-label">Diff</div><img src="${diffURI}" alt="diff"/></div>` : ""}
         </div>`
      : "";

    return `
      <div class="card ${statusClass}" id="card-${r.name}-${r.viewport}">
        <div class="card-header">
          <div class="card-title">
            <span class="test-name">${r.name}</span>
            <span class="viewport-badge">${r.viewport}</span>
          </div>
          <span class="status-badge ${statusClass}">${statusLabel}</span>
        </div>
        ${r.url ? `<div class="test-url">${r.url}</div>` : ""}
        ${diffInfo}
        ${imagesRow}
        ${approveBtn}
      </div>`;
  }).join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Visual Regression Report</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Syne:wght@400;700;800&display=swap');

  :root {
    --bg:      #0c0d10;
    --surface: #13151a;
    --border:  #222530;
    --pass:    #00e5a0;
    --fail:    #ff4d6d;
    --new:     #4da6ff;
    --text:    #e8eaf0;
    --muted:   #606680;
    --mono:    'JetBrains Mono', monospace;
    --sans:    'Syne', sans-serif;
  }

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    background: var(--bg);
    color: var(--text);
    font-family: var(--sans);
    min-height: 100vh;
  }

  header {
    padding: 40px 48px 32px;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 24px;
    flex-wrap: wrap;
  }

  header h1 {
    font-size: 2rem;
    font-weight: 800;
    letter-spacing: -0.03em;
  }

  header h1 span { color: var(--pass); }

  .meta { font-family: var(--mono); font-size: 0.75rem; color: var(--muted); line-height: 1.8; }

  .summary {
    display: flex;
    gap: 24px;
    padding: 28px 48px;
    border-bottom: 1px solid var(--border);
  }

  .summary-item {
    display: flex;
    align-items: center;
    gap: 10px;
    font-family: var(--mono);
    font-size: 0.85rem;
  }

  .summary-item .count {
    font-size: 1.6rem;
    font-weight: 600;
    font-family: var(--sans);
    line-height: 1;
  }

  .summary-item.total .count { color: var(--text); }
  .summary-item.ok    .count { color: var(--pass); }
  .summary-item.bad   .count { color: var(--fail); }

  .filters {
    padding: 20px 48px;
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
  }

  .filter-btn {
    padding: 6px 16px;
    border-radius: 99px;
    border: 1px solid var(--border);
    background: transparent;
    color: var(--muted);
    font-family: var(--mono);
    font-size: 0.75rem;
    cursor: pointer;
    transition: all 0.15s;
  }

  .filter-btn.active, .filter-btn:hover {
    background: var(--surface);
    color: var(--text);
    border-color: var(--text);
  }

  .cards {
    padding: 16px 48px 64px;
    display: grid;
    gap: 20px;
  }

  .card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    overflow: hidden;
    transition: border-color 0.2s;
  }

  .card.pass { border-left: 3px solid var(--pass); }
  .card.fail { border-left: 3px solid var(--fail); }

  .card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    border-bottom: 1px solid var(--border);
  }

  .card-title { display: flex; align-items: center; gap: 10px; }

  .test-name { font-weight: 700; font-size: 1rem; }

  .viewport-badge {
    font-family: var(--mono);
    font-size: 0.68rem;
    background: var(--border);
    color: var(--muted);
    padding: 3px 8px;
    border-radius: 4px;
  }

  .status-badge {
    font-family: var(--mono);
    font-size: 0.72rem;
    font-weight: 600;
    letter-spacing: 0.08em;
    padding: 4px 10px;
    border-radius: 6px;
  }

  .status-badge.pass { background: #00e5a015; color: var(--pass); }
  .status-badge.fail { background: #ff4d6d15; color: var(--fail); }

  .test-url {
    padding: 8px 20px;
    font-family: var(--mono);
    font-size: 0.72rem;
    color: var(--muted);
    border-bottom: 1px solid var(--border);
  }

  .diff-stats {
    display: flex;
    gap: 20px;
    padding: 12px 20px;
    font-family: var(--mono);
    font-size: 0.78rem;
    border-bottom: 1px solid var(--border);
  }

  .stat { color: var(--muted); }
  .fail .stat { color: #ff8fa0; }

  .error-msg {
    padding: 12px 20px;
    font-family: var(--mono);
    font-size: 0.78rem;
    color: var(--fail);
    border-bottom: 1px solid var(--border);
  }

  .images {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 1px;
    background: var(--border);
  }

  .img-col {
    background: var(--surface);
    padding: 16px;
  }

  .img-label {
    font-family: var(--mono);
    font-size: 0.68rem;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 0.1em;
    margin-bottom: 10px;
  }

  .img-col img {
    width: 100%;
    height: auto;
    border-radius: 6px;
    border: 1px solid var(--border);
    display: block;
  }

  .approve-btn {
    margin: 16px 20px;
    padding: 8px 18px;
    background: transparent;
    border: 1px solid var(--new);
    color: var(--new);
    border-radius: 6px;
    font-family: var(--mono);
    font-size: 0.78rem;
    cursor: pointer;
    transition: all 0.15s;
  }

  .approve-btn:hover { background: #4da6ff18; }
</style>
</head>
<body>

<header>
  <h1>Visual<span>Regress</span></h1>
  <div class="meta">
    <div>Generated: ${now}</div>
    <div>Duration: ${meta.duration ?? "—"}s</div>
  </div>
</header>

<div class="summary">
  <div class="summary-item total"><div class="count">${total}</div><div>Total</div></div>
  <div class="summary-item ok">  <div class="count">${passed}</div><div>Passed</div></div>
  <div class="summary-item bad"> <div class="count">${failed}</div><div>Failed</div></div>
</div>

<div class="filters">
  <button class="filter-btn active" onclick="filter('all', this)">All</button>
  <button class="filter-btn" onclick="filter('pass', this)">Passed</button>
  <button class="filter-btn" onclick="filter('fail', this)">Failed</button>
</div>

<div class="cards" id="cards">
${cards}
</div>

<script>
function filter(type, btn) {
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.querySelectorAll('.card').forEach(card => {
    if (type === 'all') { card.style.display = ''; return; }
    card.style.display = card.classList.contains(type) ? '' : 'none';
  });
}

function approveBaseline(name, viewport) {
  alert('To approve this baseline, run:\\n\\n  node cli.js approve ' + name + ' --viewport ' + viewport + '\\n\\nThis will set the current snapshot as the new baseline.');
}
</script>
</body>
</html>`;

  const reportPath = path.join(reportDir, `report_${Date.now()}.html`);
  await fs.writeFile(reportPath, html, "utf8");
  return reportPath;
}

module.exports = { generateReport };
