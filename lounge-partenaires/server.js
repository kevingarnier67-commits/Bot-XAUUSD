// Espace Influenceurs & Partenaires — Lounge Underwear
// Serveur Node sans dépendance : API JSON + fichiers statiques.
// ⚠️ PROTOTYPE : les mots de passe sont stockés EN CLAIR (data/db.json), à la demande.
//    À remplacer par un hachage (bcrypt/argon2) avant toute mise en production.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const DB_FILE = path.join(__dirname, 'data', 'db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@lounge.com').toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'lounge-admin';
// Code d'inscription exigé pour créer un compte partenaire
const REGISTRATION_CODE = (process.env.REGISTRATION_CODE || 'OCELWD26').toUpperCase();

const STATUSES = ['en_attente', 'validee', 'en_preparation', 'expediee', 'livree', 'refusee'];

const PRODUCTS = [
  { id: 'bralette-essential', name: 'Bralette Essential', category: 'Soutiens-gorge', colors: ['Noir', 'Nude', 'Blanc', 'Mocha'], sizes: ['XS', 'S', 'M', 'L', 'XL'] },
  { id: 'string-essential', name: 'String Essential', category: 'Culottes', colors: ['Noir', 'Nude', 'Blanc', 'Mocha'], sizes: ['XS', 'S', 'M', 'L', 'XL'] },
  { id: 'brief-essential', name: 'Culotte Essential', category: 'Culottes', colors: ['Noir', 'Nude', 'Blanc'], sizes: ['XS', 'S', 'M', 'L', 'XL'] },
  { id: 'bra-padded', name: 'Soutien-gorge Rembourré', category: 'Soutiens-gorge', colors: ['Noir', 'Nude', 'Rose poudré'], sizes: ['XS', 'S', 'M', 'L', 'XL'] },
  { id: 'set-lace', name: 'Ensemble Dentelle', category: 'Ensembles', colors: ['Noir', 'Ivoire', 'Bordeaux'], sizes: ['XS', 'S', 'M', 'L', 'XL'] },
  { id: 'sport-bra', name: 'Brassière Sport', category: 'Sport', colors: ['Noir', 'Gris chiné', 'Sauge'], sizes: ['XS', 'S', 'M', 'L', 'XL'] },
  { id: 'leggings', name: 'Legging Sport', category: 'Sport', colors: ['Noir', 'Gris chiné', 'Sauge'], sizes: ['XS', 'S', 'M', 'L', 'XL'] },
  { id: 'lounge-set', name: 'Ensemble Loungewear', category: 'Loungewear', colors: ['Gris chiné', 'Crème', 'Noir'], sizes: ['XS', 'S', 'M', 'L', 'XL'] },
  { id: 'boxer-men', name: 'Boxer Homme', category: 'Homme', colors: ['Noir', 'Gris', 'Blanc'], sizes: ['S', 'M', 'L', 'XL', 'XXL'] },
];

// ---------- Stockage JSON ----------
function loadDb() {
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch {
    return { users: [], orders: [], sessions: {}, seq: 1000 };
  }
}
let db = loadDb();
function saveDb() {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

// Compte admin créé au premier démarrage
if (!db.users.some((u) => u.role === 'admin')) {
  db.users.push({
    id: crypto.randomUUID(), role: 'admin', email: ADMIN_EMAIL, password: ADMIN_PASSWORD,
    firstName: 'Équipe', lastName: 'Lounge', createdAt: new Date().toISOString(),
  });
  saveDb();
}

// ---------- Utilitaires HTTP ----------
function send(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(JSON.stringify(data));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('JSON invalide')); } });
    req.on('error', reject);
  });
}
function parseCookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').filter(Boolean).map((c) => {
    const i = c.indexOf('=');
    return [c.slice(0, i).trim(), decodeURIComponent(c.slice(i + 1).trim())];
  }));
}
function currentUser(req) {
  const sid = parseCookies(req).sid;
  const uid = sid && db.sessions[sid];
  return uid ? db.users.find((u) => u.id === uid) : null;
}
function publicUser(u) {
  const { password, ...rest } = u;
  return rest;
}
function str(v, max = 200) { return typeof v === 'string' ? v.trim().slice(0, max) : ''; }
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function openSession(res, user) {
  const sid = crypto.randomBytes(24).toString('hex');
  db.sessions[sid] = user.id;
  saveDb();
  return { 'Set-Cookie': `sid=${sid}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${60 * 60 * 24 * 30}` };
}

// ---------- API ----------
async function api(req, res, url) {
  const { pathname } = url;
  const m = req.method;
  const user = currentUser(req);

  if (pathname === '/api/products' && m === 'GET') return send(res, 200, PRODUCTS);

  if (pathname === '/api/register' && m === 'POST') {
    const b = await readBody(req);
    const u = {
      id: crypto.randomUUID(),
      role: 'partner',
      type: b.type === 'partenaire' ? 'partenaire' : 'influenceur',
      firstName: str(b.firstName, 60),
      lastName: str(b.lastName, 60),
      email: str(b.email, 120).toLowerCase(),
      password: typeof b.password === 'string' ? b.password : '', // EN CLAIR (prototype)
      phone: str(b.phone, 30),
      instagram: str(b.instagram, 60).replace(/^@/, ''),
      snapchat: str(b.snapchat, 60).replace(/^@/, ''),
      tiktok: str(b.tiktok, 60).replace(/^@/, ''),
      followers: str(b.followers, 20),
      company: str(b.company, 100),
      address: { line1: str(b.address, 150), zip: str(b.zip, 12), city: str(b.city, 80), country: str(b.country, 60) || 'France' },
      sizes: { top: str(b.sizeTop, 5), bottom: str(b.sizeBottom, 5) },
      promoCode: '',
      createdAt: new Date().toISOString(),
    };
    if (str(b.registrationCode, 40).toUpperCase() !== REGISTRATION_CODE) return send(res, 400, { error: 'Code d’inscription invalide.' });
    if (!u.firstName || !u.lastName) return send(res, 400, { error: 'Prénom et nom requis.' });
    if (!u.instagram) return send(res, 400, { error: 'Votre compte Instagram est requis.' });
    if (!u.snapchat) return send(res, 400, { error: 'Votre compte Snapchat est requis.' });
    if (!emailRe.test(u.email)) return send(res, 400, { error: 'Adresse e-mail invalide.' });
    if (u.password.length < 6) return send(res, 400, { error: 'Le mot de passe doit contenir au moins 6 caractères.' });
    if (db.users.some((x) => x.email === u.email)) return send(res, 409, { error: 'Un compte existe déjà avec cet e-mail.' });
    u.promoCode = (u.instagram || u.firstName).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) + '15';
    db.users.push(u);
    return send(res, 201, publicUser(u), openSession(res, u));
  }

  if (pathname === '/api/login' && m === 'POST') {
    const b = await readBody(req);
    const u = db.users.find((x) => x.email === str(b.email, 120).toLowerCase() && x.password === b.password);
    if (!u) return send(res, 401, { error: 'E-mail ou mot de passe incorrect.' });
    return send(res, 200, publicUser(u), openSession(res, u));
  }

  if (pathname === '/api/logout' && m === 'POST') {
    const sid = parseCookies(req).sid;
    if (sid) { delete db.sessions[sid]; saveDb(); }
    return send(res, 200, { ok: true }, { 'Set-Cookie': 'sid=; HttpOnly; Path=/; Max-Age=0' });
  }

  if (!user) return send(res, 401, { error: 'Non connecté.' });

  if (pathname === '/api/me' && m === 'GET') return send(res, 200, publicUser(user));

  if (pathname === '/api/me' && m === 'PATCH') {
    const b = await readBody(req);
    for (const k of ['firstName', 'lastName', 'phone', 'instagram', 'snapchat', 'tiktok', 'followers', 'company']) {
      if (!(k in b)) continue;
      if ((k === 'instagram' || k === 'snapchat') && !str(b[k], 120).replace(/^@/, '')) return send(res, 400, { error: 'Instagram et Snapchat ne peuvent pas être vides.' });
      user[k] = str(b[k], 120);
      if (['instagram', 'snapchat', 'tiktok'].includes(k)) user[k] = user[k].replace(/^@/, '');
    }
    if ('address' in b) user.address = { ...user.address, line1: str(b.address, 150) };
    if ('zip' in b) user.address = { ...user.address, zip: str(b.zip, 12) };
    if ('city' in b) user.address = { ...user.address, city: str(b.city, 80) };
    if ('country' in b) user.address = { ...user.address, country: str(b.country, 60) };
    if ('sizeTop' in b) user.sizes = { ...user.sizes, top: str(b.sizeTop, 5) };
    if ('sizeBottom' in b) user.sizes = { ...user.sizes, bottom: str(b.sizeBottom, 5) };
    if (typeof b.password === 'string' && b.password) {
      if (b.password.length < 6) return send(res, 400, { error: 'Mot de passe trop court (6 caractères min.).' });
      user.password = b.password;
    }
    saveDb();
    return send(res, 200, publicUser(user));
  }

  if (pathname === '/api/orders' && m === 'GET') {
    return send(res, 200, db.orders.filter((o) => o.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }

  if (pathname === '/api/orders' && m === 'POST') {
    const b = await readBody(req);
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, 10).map((it) => {
      const p = PRODUCTS.find((x) => x.id === it.productId);
      if (!p || !p.colors.includes(it.color) || !p.sizes.includes(it.size)) return null;
      const qty = Math.min(Math.max(parseInt(it.qty, 10) || 1, 1), 5);
      return { productId: p.id, name: p.name, color: it.color, size: it.size, qty };
    });
    if (!items.length || items.includes(null)) return send(res, 400, { error: 'Sélection de produits invalide.' });
    const now = new Date().toISOString();
    const order = {
      id: crypto.randomUUID(),
      number: `INF-${++db.seq}`,
      userId: user.id,
      items,
      campaign: str(b.campaign, 120),
      note: str(b.note, 500),
      shipping: { ...user.address },
      status: 'en_attente',
      carrier: '', tracking: '',
      history: [{ status: 'en_attente', at: now }],
      createdAt: now,
    };
    db.orders.push(order);
    saveDb();
    return send(res, 201, order);
  }

  // ----- Admin -----
  if (pathname.startsWith('/api/admin/')) {
    if (user.role !== 'admin') return send(res, 403, { error: 'Accès réservé à l’équipe Lounge.' });

    if (pathname === '/api/admin/users' && m === 'GET') {
      return send(res, 200, db.users.filter((u) => u.role !== 'admin').map(publicUser));
    }
    if (pathname === '/api/admin/orders' && m === 'GET') {
      const byId = Object.fromEntries(db.users.map((u) => [u.id, u]));
      return send(res, 200, db.orders
        .map((o) => ({ ...o, user: byId[o.userId] ? publicUser(byId[o.userId]) : null }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    }
    const om = pathname.match(/^\/api\/admin\/orders\/([\w-]+)$/);
    if (om && m === 'PATCH') {
      const o = db.orders.find((x) => x.id === om[1]);
      if (!o) return send(res, 404, { error: 'Commande introuvable.' });
      const b = await readBody(req);
      if (b.status && b.status !== o.status) {
        if (!STATUSES.includes(b.status)) return send(res, 400, { error: 'Statut invalide.' });
        o.status = b.status;
        o.history.push({ status: b.status, at: new Date().toISOString() });
      }
      if ('carrier' in b) o.carrier = str(b.carrier, 60);
      if ('tracking' in b) o.tracking = str(b.tracking, 80);
      saveDb();
      return send(res, 200, o);
    }
  }

  return send(res, 404, { error: 'Introuvable.' });
}

// ---------- Fichiers statiques ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };
function serveStatic(res, pathname) {
  let file = path.normalize(path.join(PUBLIC_DIR, decodeURIComponent(pathname)));
  if (!file.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end(); }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(PUBLIC_DIR, 'index.html');
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    serveStatic(res, url.pathname);
  } catch (e) {
    send(res, 400, { error: e.message || 'Erreur.' });
  }
}).listen(PORT, () => {
  console.log(`Espace partenaires Lounge → http://localhost:${PORT}`);
  console.log(`Admin : ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
});
