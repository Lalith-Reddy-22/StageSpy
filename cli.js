#!/usr/bin/env node
/**
 * visual-regress CLI
 *
 * Commands:
 *   run     [config]              Run all visual tests
 *   update  [config]              Re-capture all baselines
 *   approve <name> --viewport <v> Approve a snapshot as new baseline
 *   list    [config]              List all known baselines
 */

const path = require("path");
const fs = require("fs-extra");
const chalk = require("chalk");
const { program } = require("commander");
const { Runner } = require("./src/runner");
const { BaselineManager } = require("./src/baseline-manager");

function loadConfig(configPath) {
  const resolved = path.resolve(configPath);
  if (!fs.existsSync(resolved)) {
    console.error(chalk.red(`Config not found: ${resolved}`));
    process.exit(1);
  }
  return require(resolved);
}

program
  .name("visual-regress")
  .description("Lightweight visual regression testing tool")
  .version("1.0.0");

// ── run ──────────────────────────────────────────────────────────────────────
program
  .command("run [config]")
  .description("Run visual regression tests")
  .option("-u, --update-baselines", "Re-capture and update all baselines")
  .action(async (configPath = "./visual.config.js", opts) => {
    const config = loadConfig(configPath);
    const runner = new Runner(config);
    const { failed } = await runner.run({ updateBaselines: opts.updateBaselines });
    process.exit(failed > 0 ? 1 : 0);
  });

// ── update ────────────────────────────────────────────────────────────────────
program
  .command("update [config]")
  .description("Update all baselines from fresh screenshots")
  .action(async (configPath = "./visual.config.js") => {
    const config = loadConfig(configPath);
    const runner = new Runner(config);
    await runner.run({ updateBaselines: true });
  });

// ── approve ───────────────────────────────────────────────────────────────────
program
  .command("approve <name>")
  .description("Approve the current snapshot as the new baseline")
  .option("-v, --viewport <viewport>", "Viewport name", "desktop")
  .option("-c, --config <config>", "Config file", "./visual.config.js")
  .action(async (name, opts) => {
    const config = loadConfig(opts.config);
    const manager = new BaselineManager(config.baselineDir || "./baselines");
    const snapshotDir = config.snapshotDir || "./snapshots";
    const snapshotPath = path.join(snapshotDir, `${name}_${opts.viewport}.png`);

    if (!fs.existsSync(snapshotPath)) {
      console.error(chalk.red(`Snapshot not found: ${snapshotPath}`));
      process.exit(1);
    }

    const dest = await manager.approve(name, opts.viewport, snapshotPath);
    console.log(chalk.green(`✓ Approved: ${dest}`));
  });

// ── list ──────────────────────────────────────────────────────────────────────
program
  .command("list [config]")
  .description("List all recorded baselines")
  .action(async (configPath = "./visual.config.js") => {
    const config = loadConfig(configPath);
    const manager = new BaselineManager(config.baselineDir || "./baselines");
    const baselines = await manager.list();

    if (!baselines.length) {
      console.log(chalk.yellow("No baselines found."));
      return;
    }

    console.log(chalk.bold("\nBaselines:\n"));
    baselines.forEach(({ name, viewport, file }) => {
      console.log(`  ${chalk.cyan(name.padEnd(24))} ${chalk.gray(viewport.padEnd(10))} ${file}`);
    });
    console.log();
  });

program.parse(process.argv);

