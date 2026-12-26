// Pretend services that know dangerous and adult sites, for the tests of the gate. They answer over plain http what the real ones
// answer over https (RFC 8484), each in its own way: "a" like Cloudflare, "b" like AdGuard, "c" like Quad9.
import { createServer } from 'node:http';
import { createServer as createTwo } from 'node:http2';

const how = { a: { bad: ['0.0.0.0', 16], adult: ['0.0.0.0', 17] }, b: { bad: ['94.140.14.33'], adult: ['94.140.14.35'], ad: ['0.0.0.0'] }, c: { bad: [null, 17] } };
/** "about" tells what is known about a name: {bad:'abc'} means that all three services call it dangerous. "at": its addresses. "wait": how long a service thinks about it. */
export async function names(about, at = ['203.0.113.7']) {
  const asked = [], dead = new Set();
  const answer = (q, r) => {
    const [, who] = q.url.split('/'), data = Buffer.from(new URL(q.url, 'http://x').searchParams.get('dns') || '', 'base64url'), parts = []; let i = 12; while (data[i]) { parts.push(data.toString('ascii', i + 1, i + 1 + data[i])); i += data[i] + 1; }
    const name = parts.join('.'), end = i + 5, n = about(name) || {}; asked.push(who + ' ' + name); if (dead.has(who)) { q.stream && q.stream.session ? q.stream.session.destroy() : q.socket.destroy(); return; }
    const why = Object.keys(how[who]).find(k => (n[k] || '').includes(who)), [address, code] = why ? how[who][why] : [], all = why ? [address].filter(Boolean) : n.at || at, none = n.none || why && !address;
    const head = Buffer.alloc(12); head.writeUInt16BE(0x8180 | (none ? 3 : 0), 2); head.writeUInt16BE(1, 4); head.writeUInt16BE(all.length, 6); head.writeUInt16BE(1, 10);
    const answers = all.map(a => Buffer.from([192, 12, 0, 1, 0, 1, 0, 0, 1, 44, 0, 4, ...a.split('.').map(Number)])), more = code === undefined ? [] : [0, 15, 0, 2, 0, code], opt = Buffer.from([0, 0, 41, 4, 208, 0, 0, 0, 0, 0, more.length, ...more]);
    setTimeout(() => { r.writeHead(200, { 'content-type': 'application/dns-message' }); r.end(Buffer.concat([head, data.subarray(12, end), ...answers, opt])); }, (n.wait || {})[who] || 0);
  }, server = createServer(answer), two = createTwo(answer), lines = new Set(); two.on('session', s => { lines.add(s); s.on('close', () => lines.delete(s)); s.on('error', () => {}); });       // "c" speaks only HTTP/2, like the real one
  for (const s of [server, two]) await new Promise(ok => s.listen(0, '0.0.0.0', ok)); const port = server.address().port, port2 = two.address().port;
  /** The same as in browser/shelf/web.js, only with other addresses. */
  const mine = ask => ask.map(s => ({ ...s, u: `http://127.0.0.1:${s.h2 ? port2 : port}/${/adguard/.test(s.u) ? 'b' : /quad9/.test(s.u) ? 'c' : 'a'}/dns-query` }));
  /** The device has lost all its connections to them, like when it goes from one network to the next. */
  const cut = () => { server.closeAllConnections(); for (const s of lines) s.destroy(); };
  return { asked, dead, ports: [port, port2], mine, cut, lines, close: () => { cut(); server.close(); two.close(); } };
}
