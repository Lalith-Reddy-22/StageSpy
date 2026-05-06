#!/usr/bin/env node
/**
 * cross.js
 * ─────────────────────────────────────────────────────────
 * Entry point for cross-URL visual comparison.
 *
 * Usage:
 *   node cross.js                         # uses cross.config.js
 *   node cross.js my.cross.config.js      # custom config path
 *   node cross.js --help
 */

const path    = require("path");
const fs      = require("fs-extra");
const chalk   = require("chalk");
const { program } = require("commander");
const { crossCompare } = require("./src/cross-compare");

program
  .name("cross")
  .description("Compare the same pages across two base URLs")
  .argument("[config]", "Path to cross config file", "./cross.config.js")
  .option("--env-a <url>",   "Override envA base URL")
  .option("--env-b <url>",   "Override envB base URL")
  .option("--label-a <str>", "Override envA label", "Env A")
  .option("--label-b <str>", "Override envB label", "Env B")
  .action(async (configPath, opts) => {
    const resolved = path.resolve(configPath);

    if (!fs.existsSync(resolved)) {
      console.error(chalk.red(`\n  Config not found: ${resolved}\n`));
      process.exit(1);
    }

    const config = require(resolved);

    // CLI flags override config values
    if (opts.envA)   config.envA      = opts.envA;
    if (opts.envB)   config.envB      = opts.envB;
    if (opts.labelA) config.envALabel = opts.labelA;
    if (opts.labelB) config.envBLabel = opts.labelB;

    if (!config.envA || !config.envB) {
      console.error(chalk.red("\n  Both envA and envB must be set in the config (or via --env-a / --env-b).\n"));
      process.exit(1);
    }

    try {
      const reportPath = await crossCompare(config);
      const results    = require("./src/cross-compare"); // already ran — just for exit code
      process.exit(0);
    } catch (err) {
      console.error(chalk.red(`\n  Error: ${err.message}\n`));
      process.exit(1);
    }
  });

program.parse(process.argv);
