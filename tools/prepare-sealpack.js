const fs = require("node:fs");
const path = require("node:path");
const { formatUpdatedTime, readCommitTimestamp } = require("./build-metadata");

const root = path.resolve(__dirname, "..");
const packageJson = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);
const stagingDirectory = path.join(root, "dist", "sealpack");
const manifestTemplatePath = path.join(root, "sealpack", "info.toml");
const gameSystemTemplatePath = path.join(root, "sealpack", "templates", "fu.yaml");
const builtScriptPath = path.join(root, "dist", "seal-fu.js");

if (!fs.existsSync(builtScriptPath)) {
  throw new Error("Missing dist/seal-fu.js; run the production build first");
}

const manifestTemplate = fs.readFileSync(manifestTemplatePath, "utf8");
const versionPlaceholder = 'version = "0.0.0"';
const placeholderCount = manifestTemplate.split(versionPlaceholder).length - 1;

if (placeholderCount !== 1) {
  throw new Error(
    `Expected exactly one ${versionPlaceholder} placeholder in ${manifestTemplatePath}`,
  );
}

const gameSystemTemplate = fs.readFileSync(gameSystemTemplatePath, "utf8");
const packageVersionPlaceholder = "__PACKAGE_VERSION__";
const packageUpdatedTimePlaceholder = "__PACKAGE_UPDATED_TIME__";
for (const placeholder of [packageVersionPlaceholder, packageUpdatedTimePlaceholder]) {
  const count = gameSystemTemplate.split(placeholder).length - 1;
  if (count !== 1) {
    throw new Error(`Expected exactly one ${placeholder} in ${gameSystemTemplatePath}`);
  }
}

const timestamp = readCommitTimestamp(root);
const renderedGameSystemTemplate = gameSystemTemplate
  .replace(packageVersionPlaceholder, packageJson.version)
  .replace(packageUpdatedTimePlaceholder, formatUpdatedTime(timestamp, ""));

fs.rmSync(stagingDirectory, { recursive: true, force: true });
fs.mkdirSync(path.join(stagingDirectory, "scripts"), { recursive: true });
fs.mkdirSync(path.join(stagingDirectory, "assets"), { recursive: true });
fs.mkdirSync(path.join(stagingDirectory, "templates"), { recursive: true });

fs.writeFileSync(
  path.join(stagingDirectory, "info.toml"),
  manifestTemplate.replace(
    versionPlaceholder,
    `version = "${packageJson.version}"`,
  ),
);
fs.copyFileSync(
  path.join(root, "README.md"),
  path.join(stagingDirectory, "README.md"),
);
fs.writeFileSync(
  path.join(stagingDirectory, "templates", "fu.yaml"),
  renderedGameSystemTemplate,
);
fs.copyFileSync(
  builtScriptPath,
  path.join(stagingDirectory, "scripts", "seal-fu.js"),
);
fs.copyFileSync(
  path.join(root, "assets", "icon.webp"),
  path.join(stagingDirectory, "assets", "icon.webp"),
);
fs.copyFileSync(
  path.join(root, "assets", "banner.jpg"),
  path.join(stagingDirectory, "assets", "banner.jpg"),
);

console.log(
  `Prepared dist/sealpack for MintCider/seal-fu@${packageJson.version}.`,
);
