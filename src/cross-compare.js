const path = require("path");
const fs = require("fs-extra");
const chalk = require("chalk");
const { Capturer } = require("./capturer");
const { compareImages } = require("./differ");
const { generateReport } = require("./reporter");

/**
 * Captures the same pages from two different base URLs and diffs them.
 * envA is treated as the "baseline" (e.g. production).
 * envB is treated as the "snapshot" (e.g. staging).
 *
 * @param {object} config  - Contents of cross.config.js
 * @returns {Promise<string>} Path to the generated HTML report
 */
async function crossCompare(config) {
  const {
    envA,
    envB,
    envALabel     = "Env A",
    envBLabel     = "Env B",
    tests         = [],
    viewports     = [
      { name: "desktop", width: 1280, height: 720 },
      { name: "mobile",  width: 390,  height: 844 },
    ],
    threshold     = 0.1,
    failThreshold = 0.01,
    reportDir     = "./reports",
    snapshotRoot  = "./snapshots",
    diffDir       = "./diffs/cross",
  } = config;

  const dirA = path.join(snapshotRoot, "envA");
  const dirB = path.join(snapshotRoot, "envB");

  await fs.ensureDir(dirA);
  await fs.ensureDir(dirB);
  await fs.ensureDir(diffDir);

  console.log(chalk.bold.cyan("\n🔍 Visual Regression — Cross-URL Compare\n"));
  console.log(`  ${chalk.gray("A:")} ${envALabel}  ${chalk.underline(envA)}`);
  console.log(`  ${chalk.gray("B:")} ${envBLabel}  ${chalk.underline(envB)}\n`);

  // Initialise two independent browser instances
  const capA = new Capturer({ outputDir: dirA, viewports });
  const capB = new Capturer({ outputDir: dirB, viewports });

  let useBrowser = true;
  try {
    await capA.init();
    await capB.init();
  } catch (err) {
    console.warn(chalk.yellow("⚠  Browser unavailable — skipping capture, diffing existing snapshots.\n"));
    useBrowser = false;
  }

  const results = [];
  const startTime = Date.now();

  for (const test of tests) {
    const activeVPs = test.viewports
      ? viewports.filter((v) => test.viewports.includes(v.name))
      : viewports;

    for (const vp of activeVPs) {
      const label = `${test.name} [${vp.name}]`;
      process.stdout.write(`  ${chalk.gray("○")} ${label} … `);

      const urlA = `${envA}${test.path}`;
      const urlB = `${envB}${test.path}`;

      const pathA    = path.join(dirA, `${test.name}_${vp.name}.png`);
      const pathB    = path.join(dirB, `${test.name}_${vp.name}.png`);
      const diffPath = path.join(diffDir, `${test.name}_${vp.name}_diff.png`);

      // Capture both URLs
      if (useBrowser) {
        try {
          await capA.capture(test.name, urlA, {
            viewports: [vp.name],
            selector:  test.selector,
            waitMs:    test.waitMs,
          });
          await capB.capture(test.name, urlB, {
            viewports: [vp.name],
            selector:  test.selector,
            waitMs:    test.waitMs,
          });
        } catch (err) {
          process.stdout.write(chalk.red("CAPTURE ERROR\n"));
          results.push({ name: test.name, viewport: vp.name, error: err.message, passed: false });
          continue;
        }
      }

      // Bail if either snapshot is missing (e.g. no-browser mode with no prior run)
      if (!fs.existsSync(pathA) || !fs.existsSync(pathB)) {
        process.stdout.write(chalk.yellow("MISSING SNAPSHOT\n"));
        results.push({ name: test.name, viewport: vp.name, error: "Snapshot file not found", passed: false });
        continue;
      }

      // Diff
      try {
        const result = await compareImages(pathA, pathB, diffPath, {
          threshold,
          failThreshold,
        });

        results.push({
          ...result,
          name:         test.name,
          viewport:     vp.name,
          baselinePath: pathA,
          snapshotPath: pathB,
          url:          `${urlA}  ↔  ${urlB}`,
        });

        if (result.passed) {
          process.stdout.write(chalk.green(`PASS (${result.diffPercent}% diff)\n`));
        } else {
          process.stdout.write(chalk.red(`FAIL (${result.diffPercent}% diff — ${result.numDiffPixels} px)\n`));
        }
      } catch (err) {
        process.stdout.write(chalk.red("DIFF ERROR\n"));
        results.push({ name: test.name, viewport: vp.name, error: err.message, passed: false });
      }
    }
  }

  if (useBrowser) {
    await capA.close();
    await capB.close();
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  const passed   = results.filter((r) => r.passed).length;
  const failed   = results.filter((r) => !r.passed).length;

  console.log(
    `\n  ${chalk.green(`✓ ${passed} passed`)}  ${failed ? chalk.red(`✗ ${failed} failed`) : ""}  ${chalk.gray(`(${duration}s)`)}\n`
  );

  const reportPath = await generateReport(results, reportDir, {
    duration,
    title: `Cross-compare: ${envALabel} vs ${envBLabel}`,
    labelA: envALabel,
    labelB: envBLabel,
  });

  console.log(`  📄 Report: ${chalk.underline(reportPath)}\n`);
  return reportPath;
}

module.exports = { crossCompare };
