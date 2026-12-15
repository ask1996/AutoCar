// The game files are plain browser scripts (no modules), so tests load them
// into one shared vm context, the same way index.html loads them into window.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

function load(...files) {
    const context = vm.createContext({ Math, console });
    for (const file of files) {
        const code = fs.readFileSync(path.join(__dirname, "..", file), "utf8");
        vm.runInContext(code, context, { filename: file });
    }
    return context;
}

module.exports = { load };
