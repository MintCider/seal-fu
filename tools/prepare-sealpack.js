const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const packageJson = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);
const stagingDirectory = path.join(root, "dist", "sealpack");
const manifestTemplatePath = path.join(root, "sealpack", "info.toml");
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

fs.rmSync(stagingDirectory, { recursive: true, force: true });
fs.mkdirSync(path.join(stagingDirectory, "scripts"), { recursive: true });
fs.mkdirSync(path.join(stagingDirectory, "assets"), { recursive: true });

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
