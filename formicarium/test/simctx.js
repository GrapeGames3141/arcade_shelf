// Loads the simulation parts (00-59) into one scope and evaluates a script file inside it.
// usage: node test/simctx.js script.js [args...]   (the script sees ARGS and every sim global)
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'parts');
const files = fs.readdirSync(dir).filter((f) => /^[0-5]\d-.*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n');
const script = fs.readFileSync(process.argv[2], 'utf8');
new Function('ARGS', 'require', src + '\n;' + script)(process.argv.slice(3), require);
