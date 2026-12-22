const fs = require('fs'), path = require('path'), P = f => fs.readFileSync(path.join(__dirname, '..', 'parts', f), 'utf8');
const src = P('10-core.js').replace(/if \(typeof module[^\n]*\n/, '') + (fs.existsSync(path.join(__dirname, '..', 'parts', '15-ai.js')) ? P('15-ai.js') : '') + '\nmodule.exports = Core;';
const m = { exports: {} }; new Function('module', src)(m); module.exports = m.exports;
