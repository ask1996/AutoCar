// Parses every game script listed in index.html, in page order, and fails
// on a syntax error. Catches typos in files the unit tests do not load
// (src/main.js, src/ui/visualizer.js) without needing a browser.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);

let failed = 0;
for (const file of scripts) {
    try {
        new vm.Script(fs.readFileSync(path.join(root, file), "utf8"), { filename: file });
        console.log("ok   " + file);
    } catch (err) {
        failed++;
        console.error("FAIL " + file + "\n" + err.stack);
    }
}

if (scripts.length === 0) {
    console.error("No <script src> tags found in index.html");
    process.exit(1);
}
process.exit(failed ? 1 : 0);
