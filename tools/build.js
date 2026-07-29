const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const { build } = require("esbuild");

const root = path.resolve(__dirname, "..");
const isDevelopment = process.argv.includes("--dev");
const packageJson = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);
const version = packageJson.version;

function readCommitTimestamp() {
  const configuredTimestamp = process.env.SOURCE_DATE_EPOCH;

  if (configuredTimestamp !== undefined) {
    if (!/^\d+$/.test(configuredTimestamp)) {
      throw new Error("SOURCE_DATE_EPOCH must be an integer number of seconds");
    }

    return Number(configuredTimestamp);
  }

  const timestamp = execFileSync(
    "git",
    ["show", "-s", "--format=%ct", "HEAD"],
    { cwd: root, encoding: "utf8" },
  ).trim();

  if (!/^\d+$/.test(timestamp)) {
    throw new Error("Unable to read the current Git commit timestamp");
  }

  return Number(timestamp);
}

function formatUpdatedTime(timestamp) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .formatToParts(new Date(timestamp * 1000))
    .reduce((result, part) => {
      result[part.type] = part.value;
      return result;
    }, {});

  return `${parts.year}.${parts.month}.${parts.day}`;
}

function renderHeader(timestamp) {
  const headerTemplate = fs.readFileSync(
    path.join(root, "header.txt"),
    "utf8",
  );
  const releaseNotePath = path.join(
    root,
    "docs",
    "release_notes",
    `v${version}.md`,
  );

  if (!fs.existsSync(releaseNotePath)) {
    throw new Error(`Missing release notes: ${releaseNotePath}`);
  }

  const releaseNotes = fs
    .readFileSync(releaseNotePath, "utf8")
    .trimEnd()
    .split(/\r?\n/)
    .map((line) => (line.length > 0 ? `// ${line}` : "//"))
    .join("\n");

  return headerTemplate
    .replace("{{VERSION}}", version)
    .replace("{{TIMESTAMP}}", String(timestamp))
    .replace(
      "{{RELEASE_NOTES}}",
      `// # v${version} 更新日志\n//\n${releaseNotes}`,
    );
}

async function main() {
  const startedAt = Date.now();
  const timestamp = readCommitTimestamp();
  const updatedTime = formatUpdatedTime(timestamp);
  const outputFile = path.join(
    root,
    isDevelopment ? "dev" : "dist",
    "seal-fu.js",
  );

  fs.rmSync(path.dirname(outputFile), { recursive: true, force: true });

  await build({
    bundle: true,
    entryPoints: [path.join(root, "src", "index.ts")],
    outfile: outputFile,
    platform: "browser",
    tsconfig: path.join(root, "tsconfig.json"),
    minify: false,
    sourcemap: isDevelopment,
    external: ["csharp", "puerts"],
    target: isDevelopment ? "es2020" : "es6",
    treeShaking: true,
    logLevel: "warning",
    charset: "utf8",
    define: {
      __PLUGIN_VERSION__: JSON.stringify(version),
      __PLUGIN_UPDATED_TIME__: JSON.stringify(updatedTime),
      "process.env.NODE_ENV": JSON.stringify(
        isDevelopment ? "development" : "production",
      ),
    },
  });

  const body = fs.readFileSync(outputFile, "utf8");
  fs.writeFileSync(outputFile, `${renderHeader(timestamp)}\n${body}`);

  console.log(
    `Built ${path.relative(root, outputFile)} (${version}, ${updatedTime}) in ${Date.now() - startedAt}ms.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
