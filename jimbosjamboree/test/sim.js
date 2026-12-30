// Races without a picture. node test/sim.js [track hay|yard] [rev 0|1] [races] [difficulty] [kit level 0..4] : lap times, finish order, junk use, damage
const fs = require('fs'), path = require('path'), P = path.join(__dirname, '../parts/'); let c = ''; for (const f of ['00-util.js', '05-data.js', '40-geo.js', '10-track.js', '20-sim.js', '25-career.js']) if (fs.existsSync(P + f)) c += fs.readFileSync(P + f, 'utf8') + '\n';
const rs = fs.readFileSync(P + '44-folks.js', 'utf8'); c += rs.slice(rs.indexOf('const RACERS = ['), rs.indexOf('RACERS.forEach(')) + '\n';
const run = fs.readFileSync(path.join(__dirname, process.argv[2] && process.argv[2].endsWith('.js') ? process.argv[2] : 'simrun.js'), 'utf8'); new Function('require', 'process', c + run)(require, process);
