"use strict";

// Builds desktop-www/: the files the Electron app (desktop/main.cjs) ships with.
// Mirrors scripts/build-mobile.js, but uses the desktop page (index.html).

const fs = require("fs");
const path = require("path");

const { writeGameBundle } = require("./build-game");

const root = path.resolve(__dirname, "..");
const outDir = path.join(root, "desktop-www");

function copyFile(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    // the soundtrack as a script is only for index.html opened straight from the disk
    if (entry.name.endsWith(".file.js")) continue;
    if (entry.isDirectory()) {
      copyDir(src, dest);
    } else if (entry.isFile()) {
      copyFile(src, dest);
    }
  }
}

writeGameBundle({ quiet: true });

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

copyFile(path.join(root, "index.html"), path.join(outDir, "index.html"));
copyFile(path.join(root, "main.js"), path.join(outDir, "main.js"));
copyFile(path.join(root, "styles.css"), path.join(outDir, "styles.css"));
// local PvP: the phones open the controller from the app's own server (server.js, started by desktop/main.cjs)
["controller.html", "controller.js", "controller-i18n.js"].forEach((file) => copyFile(path.join(root, file), path.join(outDir, file)));
copyDir(path.join(root, "assets"), path.join(outDir, "assets"));
copyDir(path.join(root, "fonts"), path.join(outDir, "fonts"));

console.log(`Built desktop bundle at ${path.relative(root, outDir)}`);
