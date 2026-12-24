// Ported from OLD server.js: the dependency-free static file server for `npm start` and the browser tests (the howl relay is stretch S6).
import {createServer as createHttpServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {extname, join} from 'node:path';

const defaultRoot=fileURLToPath(new URL('site/', import.meta.url));
const types={
  '.html':'text/html; charset=utf-8',
  '.js':'text/javascript; charset=utf-8',
  '.mjs':'text/javascript; charset=utf-8',
  '.json':'application/json; charset=utf-8',
  '.css':'text/css; charset=utf-8',
  '.svg':'image/svg+xml',
  '.webp':'image/webp',
  '.woff2':'font/woff2',
  '.glb':'model/gltf-binary',
  // The model loader inflates .glb.gz itself with DecompressionStream, so the server sends no Content-Encoding.
  '.gz':'application/gzip',
  '.txt':'text/plain; charset=utf-8'
};
// Any depth of plain folder names, then a file name. Dot-only segments never match, so the path cannot leave the root.
const allowedPath=/^\/(?:[a-zA-Z0-9][\w-]*\/)*[a-zA-Z0-9][\w.-]*$/;

// The static server. Any GET or HEAD of an allowed path under the root is served with its MIME type.
export function staticServer({root=defaultRoot}={}) {
  const server=createHttpServer(async(req, res)=>{
    const path=req.url.split('?')[0];
    const done=(code=204, body='')=>{
      res.writeHead(code);
      res.end(body);
    };
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if(!['GET', 'HEAD'].includes(req.method))return done(405);
    const file=path==='/'?'/index.html':path;
    if(!allowedPath.test(file)||!types[extname(file)])return done(404);
    try {
      const data=await readFile(join(root, file.slice(1)));
      res.setHeader('Content-Type', types[extname(file)]);
      done(200, data);
    }catch{
      done(404);
    }
  });
  return server;
}

// Build the server for a folder. When a port is given (0 picks a free one) it starts listening and prints the URL.
export function createServer({root=defaultRoot, port, host='127.0.0.1'}={}) {
  const server=staticServer({root});
  if(port!==undefined) {
    server.listen(port, host, ()=>console.log('Up North  http://'+host+':'+server.address().port+'/'));
  }
  return server;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  createServer({root:defaultRoot, port:Number(process.env.PORT||8000), host:process.env.HOST||'127.0.0.1'});
}
