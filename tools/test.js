const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { buildSync } = require("esbuild");

const root = path.resolve(__dirname, "..");
const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "seal-fu-tests-"));
const outputFile = path.join(temporaryDirectory, "util.test.cjs");

try {
  buildSync({
    bundle: true,
    entryPoints: [path.join(root, "tests", "util.test.ts")],
    outfile: outputFile,
    platform: "node",
    format: "cjs",
    target: "node24",
    logLevel: "warning",
  });
  execFileSync(process.execPath, ["--test", outputFile], {
    cwd: root,
    stdio: "inherit",
  });
} finally {
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
}
