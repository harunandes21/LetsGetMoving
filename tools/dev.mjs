// Local preview on :4190. Also accepts pictures from the browser on /save (development only).
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),T={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',webp:'image/webp',png:'image/png',svg:'image/svg+xml',woff2:'font/woff2',ico:'image/x-icon',xml:'application/xml',txt:'text/plain'};
http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
 if(q.method==='POST'&&u.pathname==='/save'){const n=path.basename(u.searchParams.get('n')||'x.png');const b=[];q.on('data',d=>b.push(d)).on('end',()=>{fs.mkdirSync(root+'/.shots',{recursive:true});fs.writeFileSync(root+'/.shots/'+n,Buffer.concat(b));r.end('ok')});return}
 if(q.method==='POST'&&u.pathname==='/api/contact'){const b=[];q.on('data',d=>b.push(d)).on('end',()=>{const t=Buffer.concat(b).toString();fs.mkdirSync(root+'/.shots',{recursive:true});fs.writeFileSync(root+'/.shots/last-request.json',t);const bad=t.includes('fail-please');r.writeHead(bad?500:200,{'Content-Type':'application/json'});r.end(bad?'{"error":"x"}':'{"success":true}')});return}
 let p=u.pathname==='/'?'/index.html':u.pathname;const f=[root+'/public'+p,root+'/.dev'+p].find(f=>fs.existsSync(f)&&fs.statSync(f).isFile());if(!f){r.writeHead(404);return r.end('nf')}
 r.writeHead(200,{'Content-Type':T[f.split('.').pop()]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(f).pipe(r)}).listen(4190,'127.0.0.1');
