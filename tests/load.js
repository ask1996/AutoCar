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

// `class` declarations live in the script scope, not on the context's global
// object, so ctx.NeuralNetwork is undefined. Evaluate the name instead.
function lookup(context, name) {
    return vm.runInContext(name, context);
}

module.exports = { load, lookup };
