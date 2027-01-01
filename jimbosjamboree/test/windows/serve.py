"""Serves one page on 127.0.0.1:9555 with a reporter in it. python3 serve.py <page.html> <out folder> [script.js]
The page's errors, start-up text, GL errors and lost contexts go to <out>/page.log. In script.js: __L(...) writes a line,
fetch('/img?n=name', {method:'POST', body: canvas.toDataURL()}) saves a picture."""
import http.server, socketserver, time, sys, urllib.parse, base64
PAGE, OUT = sys.argv[1], sys.argv[2]; JS = open(sys.argv[3], encoding='utf8').read() if len(sys.argv) > 3 and sys.argv[3] else ''; LOG = open(OUT + '/page.log', 'a', buffering=1)
INJ = """<script>(()=>{const T0=performance.now(),L=(...a)=>{fetch('/log',{method:'POST',body:'['+((performance.now()-T0)/1000).toFixed(1)+'] '+a.join(' '),keepalive:true}).catch(()=>{})};window.__L=L;L('page start');let g=null;
for(const k of['error','warn']){const o=console[k];console[k]=(...a)=>{L('console.'+k,a.map(String).join(' ').slice(0,900));o.apply(console,a)}}addEventListener('error',e=>L('page error',e.message,e.lineno));
const G=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...r){const c=G.call(this,t,...r);if(/^webgl/.test(t)&&c&&c!==g){g=c;L(t,'ready');this.addEventListener('webglcontextlost',()=>L('CONTEXT LOST'))}else if(/^webgl/.test(t)&&!c)L(t,'NOT AVAILABLE');return c};
setInterval(()=>{const m=window.JJ||{},b=document.getElementById('boot');L('alive, gl error '+(g?g.getError():'-')+(m.ready!==undefined?', ready '+!!m.ready:'')+(b&&!b.classList.contains("out")?', '+b.innerText.replace(/\\s+/g,' ').slice(0,90):''))},3000)})()</script>"""
class H(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def out(self, b, t='text/html', code=200): self.send_response(code); self.send_header('Content-Type', t); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_POST(self):
        s = self.rfile.read(int(self.headers.get('Content-Length', 0))).decode('utf8', 'replace')
        if self.path.startswith('/img'):
            n = ''.join(c for c in self.path.split('=')[-1] if c.isalnum() or c in '-_'); open(f'{OUT}/{n}.' + ('jpg' if 'jpeg' in s[:30] else 'png'), 'wb').write(base64.b64decode(s.split(',')[-1]))
        else: LOG.write('%.2f %s\n' % (time.time(), s))
        self.out(b'ok')
    def do_GET(self):
        u = urllib.parse.urlparse(self.path); q = urllib.parse.parse_qs(u.query)
        if u.path == '/hang': time.sleep(float(q.get('s', ['60'])[0])); self.out(b'', 'image/png'); return  # keeps the page "loading", so the browser stays open
        if u.path == '/g': s = open(PAGE, encoding='utf8').read(); s = s.replace('<head>', '<head>' + INJ, 1); i = s.rfind('</body>'); self.out((s[:i] + f'<script>{JS}</script><img src="/hang?s={q.get("hold", ["60"])[0]}">' + s[i:]).encode()); return
        self.out(b'', code=404)
class S(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True; allow_reuse_address = True
S(('127.0.0.1', 9555), H).serve_forever()
