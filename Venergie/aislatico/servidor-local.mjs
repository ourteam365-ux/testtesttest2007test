// Serveur de test local pour aislatico.es (ne sert pas en ligne : Hostinger utilise envio.php).
// Lancer : node servidor-local.mjs   puis ouvrir http://localhost:4322
import { createServer } from 'node:http';
import { readFile, appendFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT) || 4322;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.ico': 'image/x-icon' };

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/envio.php' && req.method === 'POST') {
    // Simule envoi.php : on enregistre la demande dans demandes-test/demandes.jsonl
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    const form = await new Response(body, { headers: { 'content-type': req.headers['content-type'] || '' } }).formData();
    const d = Object.fromEntries(form.entries());
    const limpio = (v) => (v || '').replace(/[\s.\-]/g, '');
    const ok = d.nombre && d.apellidos && /^(\+34|0034)?[67]\d{8}$/.test(limpio(d.movil)) && d.direccion && d.municipio
      && /^[0-9A-Z]{20}$/.test(limpio(d.referencia_catastral).toUpperCase()) && d.consentimiento === 'si';
    if (ok && !d.sitio_web) {
      await mkdir(join(root, 'demandes-test'), { recursive: true });
      await appendFile(join(root, 'demandes-test', 'demandes.jsonl'), JSON.stringify({ date: new Date().toISOString(), ...d }) + '\n');
    }
    res.writeHead(ok ? 200 : 422, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(ok ? { ok: true } : { ok: false, message: 'Revisa los datos del formulario.' }));
    return;
  }
  let p = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
  if (p === '' || p.endsWith('/') || p.endsWith('\\')) p += 'index.html';
  const file = join(root, p);
  if (!file.startsWith(root) || p.includes('demandes-test')) { res.writeHead(403); res.end(); return; }
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'content-type': 'text/html; charset=utf-8' });
    res.end('<p>Page introuvable. <a href="/">Retour à l\'accueil</a></p>');
  }
}).listen(port, () => console.log(`Aislatico en local : http://localhost:${port}`));
