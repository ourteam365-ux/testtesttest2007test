// Serveur de test local pour venergie.fr (ne sert pas en ligne : Hostinger utilise envoi.php).
// Lancer : node serveur-local.mjs   puis ouvrir http://localhost:4321
import { createServer } from 'node:http';
import { readFile, appendFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT) || 4321;
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.ico': 'image/x-icon' };

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/envoi.php' && req.method === 'POST') {
    // Simule envoi.php : on enregistre la demande dans demandes-test/demandes.jsonl
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    const form = await new Response(body, { headers: { 'content-type': req.headers['content-type'] || '' } }).formData();
    const d = Object.fromEntries(form.entries());
    const ok = d.nom && (d.telephone || '').replace(/\D/g, '').length >= 10 && /@/.test(d.email || '') && d.consentement === 'oui';
    if (ok && !d.site_web) {
      await mkdir(join(root, 'demandes-test'), { recursive: true });
      await appendFile(join(root, 'demandes-test', 'demandes.jsonl'), JSON.stringify({ date: new Date().toISOString(), ...d }) + '\n');
    }
    res.writeHead(ok ? 200 : 422, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(ok ? { ok: true } : { ok: false, message: 'Merci de vérifier votre nom, votre téléphone et votre e-mail.' }));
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
}).listen(port, () => console.log(`Venergie en local : http://localhost:${port}`));
