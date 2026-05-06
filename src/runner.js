const path = require("path");
const chalk = require("chalk");

const { Capturer } = require("./capturer");
const { createRun, uploadSnapshot } = require("./api"); // ✅ NEW

class Runner {
  constructor(config = {}) {
    this.config = {
      snapshotDir: config.snapshotDir || "./snapshots",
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
  }

  async run() {
    const startTime = Date.now();

    console.log(chalk.bold.cyan("\n🔍 Visual Regression SaaS Runner\n"));

    // ✅ 1. Create Run on Server
    const { runId } = await createRun();
    console.log(chalk.gray(`🆔 Run ID: ${runId}\n`));

    let useBrowser = true;
    try {
      await this.capturer.init();
    } catch (err) {
      console.warn(chalk.yellow("⚠ Browser unavailable\n"));
      useBrowser = false;
    }

    for (const test of this.config.tests) {
      const vpFilter = test.viewports || null;
      const activeViewports = vpFilter
        ? this.config.viewports.filter((v) => vpFilter.includes(v.name))
        : this.config.viewports;

      for (const vp of activeViewports) {
        const label = `${test.name} [${vp.name}]`;
        process.stdout.write(`  ${chalk.gray("○")} ${label} … `);

        const snapshotPath = path.join(
          this.config.snapshotDir,
          `${test.name}_${vp.name}.png`
        );

        // ✅ 2. Capture Screenshot
        if (useBrowser) {
          try {
            await this.capturer.capture(test.name, test.url, {
              viewports: [vp.name],
              selector: test.selector,
              waitMs: test.waitMs,
            });
          } catch (err) {
            process.stdout.write(chalk.red("CAPTURE ERROR\n"));
            console.error("👉 Capture failed:", err.message);
            continue;
          }
        }

        // ✅ 3. Upload to SaaS Backend
        try {
          const result = await uploadSnapshot(snapshotPath, {
            runId,
            name: test.name,
            viewport: vp.name,
          });

          if (result.passed) {
            process.stdout.write(
              chalk.green(`PASS (${(result.diffPercent * 100).toFixed(2)}%)\n`)
            );
          } else {
            process.stdout.write(
              chalk.red(`FAIL (${(result.diffPercent * 100).toFixed(2)}%)\n`)
            );
          }
        } catch (err) {
          process.stdout.write(chalk.red("UPLOAD ERROR\n"));
        }
      }
    }

    if (useBrowser) await this.capturer.close();

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    console.log(
      `\n${chalk.green("✔ Done")} ${chalk.gray(`(${duration}s)`)}`
    );

    console.log(
      chalk.cyan(`\n🌐 View results: http://localhost:3000/run/${runId}\n`)
    );

    return { runId };
  }
}

module.exports = { Runner };
