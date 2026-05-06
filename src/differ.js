const fs = require("fs-extra");
const path = require("path");
const { PNG } = require("pngjs");
const pixelmatch = require("pixelmatch").default;
const sharp = require("sharp");

/**
 * Compares two images and produces a diff.
 * @param {string} baselinePath - Path to the baseline (golden) image
 * @param {string} snapshotPath - Path to the current snapshot
 * @param {string} diffPath     - Where to write the diff PNG
 * @param {object} options
 * @param {number} options.threshold       - Per-pixel color tolerance 0–1 (default 0.1)
 * @param {number} options.failThreshold   - % of differing pixels to fail (default 0.01 = 1%)
 * @param {boolean} options.antiAliasing   - Ignore anti-aliased pixels (default true)
 * @returns {Promise<DiffResult>}
 */
async function compareImages(baselinePath, snapshotPath, diffPath, options = {}) {
  const { threshold = 0.1, failThreshold = 0.01, antiAliasing = true } = options;

  // Normalise both images to the same dimensions (baseline size wins)
  const baselineRaw = await sharp(baselinePath).png().toBuffer();
  const snapshotRaw = await sharp(snapshotPath).png().toBuffer();

  const baselinePNG = PNG.sync.read(baselineRaw);
  let snapshotPNG = PNG.sync.read(snapshotRaw);

  // Resize snapshot to baseline dims if they differ
  if (baselinePNG.width !== snapshotPNG.width || baselinePNG.height !== snapshotPNG.height) {
    const resized = await sharp(snapshotRaw)
      .resize(baselinePNG.width, baselinePNG.height, { fit: "contain", background: "#ffffff" })
      .png()
      .toBuffer();
    snapshotPNG = PNG.sync.read(resized);
  }

  const { width, height } = baselinePNG;
  const diffPNG = new PNG({ width, height });

  const numDiffPixels = pixelmatch(
    baselinePNG.data,
    snapshotPNG.data,
    diffPNG.data,
    width,
    height,
    { threshold, includeAA: !antiAliasing }
  );

  const totalPixels = width * height;
  const diffPercent = (numDiffPixels / totalPixels) * 100;
  const passed = diffPercent <= failThreshold * 100;

  await fs.ensureDir(path.dirname(diffPath));
  fs.writeFileSync(diffPath, PNG.sync.write(diffPNG));

  return {
    passed,
    numDiffPixels,
    totalPixels,
    diffPercent: +diffPercent.toFixed(4),
    width,
    height,
    baselinePath,
    snapshotPath,
    diffPath,
  };
}

module.exports = { compareImages };
