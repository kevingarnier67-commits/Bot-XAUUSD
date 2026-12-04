// Espace Influenceurs & Partenaires Lounge — SPA vanilla JS (routage par hash)
const $app = document.getElementById('app');
let me = null;
let products = [];
let cart = [];

const STATUS = {
  en_attente: 'Demande reçue',
  validee: 'Validée',
  en_preparation: 'En préparation',
  expediee: 'Expédiée',
  livree: 'Livrée',
  refusee: 'Refusée',
};
const FLOW = ['en_attente', 'validee', 'en_preparation', 'expediee', 'livree'];
const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

// ---------- Utilitaires ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const fmtDateTime = (iso) => new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

async function api(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.method || 'GET',
    headers: opts.body ? { 'Content-Type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Erreur'), { status: res.status });
  return data;
}

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.hidden = true), 2800);
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function trackingUrl(carrier, number) {
  const n = encodeURIComponent(number);
  const c = (carrier || '').toLowerCase();
  if (c.includes('colissimo') || c.includes('poste')) return `https://www.laposte.fr/outils/suivre-vos-envois?code=${n}`;
  if (c.includes('chrono')) return `https://www.chronopost.fr/tracking-no-cms/suivi-page?listeNumerosLT=${n}`;
  if (c.includes('dhl')) return `https://www.dhl.com/fr-fr/home/suivi.html?tracking-id=${n}`;
  if (c.includes('ups')) return `https://www.ups.com/track?tracknum=${n}`;
  if (c.includes('mondial')) return `https://www.mondialrelay.fr/suivi-de-colis/?NumeroExpedition=${n}`;
  return null;
}

// ---------- Navigation ----------
function renderNav() {
  const route = location.hash || '#/';
  const link = (href, label) => `<a href="${href}" class="${route === href ? 'active' : ''}">${label}</a>`;
  const logout = `<button type="button" class="linklike js-logout">Déconnexion</button>`;
  let left, right;
  if (!me) {
    left = link('#/', 'Le programme');
    right = link('#/connexion', 'Connexion') + link('#/inscription', 'Rejoindre');
  } else if (me.role === 'admin') {
    left = link('#/admin', 'Administration');
    right = logout;
  } else {
    left = link('#/tableau-de-bord', 'Mes commandes') + link('#/nouvelle-commande', 'Nouvelle demande');
    right = link('#/profil', 'Mon profil') + logout;
  }
  document.getElementById('nav-left').innerHTML = left;
  document.getElementById('nav-right').innerHTML = right;
  document.getElementById('mobile-nav').innerHTML = left + right;
  closeMenu();
  document.querySelectorAll('.js-logout').forEach((b) => b.onclick = async () => {
    await api('/api/logout', { method: 'POST' }); me = null; cart = []; location.hash = '#/';
  });
}

function closeMenu() {
  document.getElementById('mobile-nav').hidden = true;
  document.getElementById('burger').setAttribute('aria-expanded', 'false');
  document.body.classList.remove('menu-open');
}
document.getElementById('burger').onclick = () => {
  const nav = document.getElementById('mobile-nav');
  const open = nav.hidden;
  nav.hidden = !open;
  document.getElementById('burger').setAttribute('aria-expanded', String(open));
  document.body.classList.toggle('menu-open', open);
};
window.addEventListener('resize', () => { if (window.innerWidth > 860) closeMenu(); });

const routes = {
  '#/': viewHome,
  '#/connexion': viewLogin,
  '#/inscription': viewRegister,
  '#/tableau-de-bord': viewDashboard,
  '#/nouvelle-commande': viewNewOrder,
  '#/profil': viewProfile,
  '#/admin': viewAdmin,
};
const PRIVATE = ['#/tableau-de-bord', '#/nouvelle-commande', '#/profil', '#/admin'];

async function router() {
  let route = location.hash || '#/';
  if (!routes[route]) route = '#/';
  if (PRIVATE.includes(route) && !me) { location.hash = '#/connexion'; return; }
  if (route === '#/admin' && me.role !== 'admin') { location.hash = '#/tableau-de-bord'; return; }
  if (me && ['#/', '#/connexion', '#/inscription'].includes(route)) {
    location.hash = me.role === 'admin' ? '#/admin' : '#/tableau-de-bord';
    return;
  }
  renderNav();
  window.scrollTo(0, 0);
  await routes[route]();
}

// ---------- Vues ----------
function viewHome() {
  $app.innerHTML = `
    <section class="hero">
      <div class="hero-text">
        <div class="eyebrow">Programme influenceurs & partenaires</div>
        <h1>Bienvenue dans la famille Lounge</h1>
        <p>Votre espace dédié pour demander vos pièces, suivre vos commandes spéciales et retrouver votre code promo personnel.</p>
        <div class="hero-actions">
          <a class="btn" href="#/inscription">Créer mon compte</a>
          <a class="btn outline" href="#/connexion">Me connecter</a>
        </div>
      </div>
      <div class="hero-visual"><span>Comfort · Confidence · Lounge</span></div>
    </section>
    <section class="perks">
      <div class="perk"><div class="num">01</div><h3>Pièces offertes</h3><p class="muted">Demandez vos essentiels pour vos contenus, dans vos tailles et coloris.</p></div>
      <div class="perk"><div class="num">02</div><h3>Suivi en temps réel</h3><p class="muted">Validation, préparation, expédition, livraison : suivez chaque étape.</p></div>
      <div class="perk"><div class="num">03</div><h3>Code promo personnel</h3><p class="muted">Partagez votre code avec votre communauté.</p></div>
    </section>`;
}

function viewLogin() {
  $app.innerHTML = `
    <div class="container narrow">
      <h1 class="center">Connexion</h1>
      <p class="center muted">Accédez à votre espace partenaire.</p>
      <form id="f">
        <div class="field"><label>E-mail</label><input name="email" type="email" required autocomplete="email"></div>
        <div class="field"><label>Mot de passe</label><input name="password" type="password" required autocomplete="current-password"></div>
        <div class="form-error" id="err"></div>
        <button class="btn block">Se connecter</button>
      </form>
      <p class="switch-link">Pas encore de compte ? <a href="#/inscription">Rejoindre le programme</a></p>
    </div>`;
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    try {
      me = await api('/api/login', { method: 'POST', body: formData(e.target) });
      location.hash = me.role === 'admin' ? '#/admin' : '#/tableau-de-bord';
    } catch (er) { document.getElementById('err').textContent = er.message; }
  };
}

const sizeOptions = (sel = '') => `<option value="">—</option>` + SIZES.map((s) => `<option ${s === sel ? 'selected' : ''}>${s}</option>`).join('');

function viewRegister() {
  $app.innerHTML = `
    <div class="container wide-form">
      <h1 class="center">Rejoindre le programme</h1>
      <p class="center muted">Créez votre compte influenceur ou partenaire.</p>
      <form id="f">
        <div class="choice">
          <label><input type="radio" name="type" value="influenceur" checked><span>Influenceur·se</span></label>
          <label><input type="radio" name="type" value="partenaire"><span>Partenaire / Marque</span></label>
        </div>
        <h3 class="fieldset-title">Identité</h3>
        <div class="row">
          <div class="field"><label>Prénom *</label><input name="firstName" required></div>
          <div class="field"><label>Nom *</label><input name="lastName" required></div>
        </div>
        <div class="row">
          <div class="field"><label>E-mail *</label><input name="email" type="email" required></div>
          <div class="field"><label>Téléphone</label><input name="phone" type="tel"></div>
        </div>
        <div class="field"><label>Mot de passe * (6 caractères min.)</label><input name="password" type="password" minlength="6" required></div>
        <h3 class="fieldset-title">Réseaux sociaux</h3>
        <div class="row">
          <div class="field"><label>Instagram *</label><input name="instagram" placeholder="@pseudo" required></div>
          <div class="field"><label>Snapchat *</label><input name="snapchat" placeholder="@pseudo" required></div>
        </div>
        <div class="row">
          <div class="field"><label>TikTok</label><input name="tiktok" placeholder="@pseudo"></div>
          <div class="field"><label>Abonnés</label><input name="followers" placeholder="ex. 25k"></div>
        </div>
        <div class="field"><label>Société / agence (optionnel)</label><input name="company"></div>
        <h3 class="fieldset-title">Livraison & tailles</h3>
        <div class="field"><label>Adresse</label><input name="address"></div>
        <div class="row three">
          <div class="field"><label>Code postal</label><input name="zip"></div>
          <div class="field"><label>Ville</label><input name="city"></div>
          <div class="field"><label>Pays</label><input name="country" value="France"></div>
        </div>
        <div class="row">
          <div class="field"><label>Taille haut</label><select name="sizeTop">${sizeOptions()}</select></div>
          <div class="field"><label>Taille bas</label><select name="sizeBottom">${sizeOptions()}</select></div>
        </div>
        <h3 class="fieldset-title">Code d’inscription</h3>
        <div class="field"><label>Code d’inscription * (communiqué par l’équipe Lounge)</label><input name="registrationCode" required autocomplete="off" style="text-transform:uppercase;letter-spacing:.14em"></div>
        <div class="form-error" id="err"></div>
        <button class="btn block">Créer mon compte</button>
      </form>
      <p class="switch-link">Déjà membre ? <a href="#/connexion">Se connecter</a></p>
    </div>`;
  const syncChoice = () => $app.querySelectorAll('.choice label').forEach((l) => l.classList.toggle('checked', l.querySelector('input').checked));
  $app.querySelectorAll('.choice input').forEach((i) => i.onchange = syncChoice);
  syncChoice();
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    try {
      me = await api('/api/register', { method: 'POST', body: formData(e.target) });
      toast('Bienvenue chez Lounge !');
      location.hash = '#/tableau-de-bord';
    } catch (er) { document.getElementById('err').textContent = er.message; }
  };
}

function timeline(o) {
  if (o.status === 'refusee') return `<p class="muted">Cette demande n’a pas pu être acceptée. Contactez-nous pour plus d’informations.</p>`;
  const idx = FLOW.indexOf(o.status);
  const pct = (idx / (FLOW.length - 1)) * 100;
  return `<div class="timeline"><div class="bar" style="width:${pct * 0.8}%"></div>
    ${FLOW.map((s, i) => `<div class="step ${i <= idx ? 'done' : ''}"><div class="dot"></div><span>${STATUS[s]}</span></div>`).join('')}
  </div>`;
}

function orderCard(o) {
  const url = o.tracking && trackingUrl(o.carrier, o.tracking);
  const last = o.history[o.history.length - 1];
  return `
    <article class="order-card">
      <div class="order-head">
        <div><span class="num">${esc(o.number)}</span> <span class="muted">· ${fmtDate(o.createdAt)}</span>
          ${o.campaign ? `<span class="muted">· ${esc(o.campaign)}</span>` : ''}</div>
        <span class="badge ${o.status}">${STATUS[o.status]}</span>
      </div>
      <div class="order-body">
        <ul class="items">
          ${o.items.map((it) => `<li><div class="thumb"></div><div><strong>${esc(it.name)}</strong><br>
            <span class="muted">${esc(it.color)} · Taille ${esc(it.size)} · Qté ${it.qty}</span></div></li>`).join('')}
        </ul>
        <div>
          <h4>Suivi</h4>
          ${timeline(o)}
          <p class="muted" style="font-size:13px">Dernière mise à jour : ${fmtDateTime(last.at)}</p>
          ${o.tracking ? `<p class="tracking">${esc(o.carrier || 'Transporteur')} — n° <code>${esc(o.tracking)}</code>
            ${url ? `<br><a href="${url}" target="_blank" rel="noopener">Suivre mon colis →</a>` : ''}</p>` : ''}
          <p class="muted" style="font-size:13px">Livraison : ${esc([o.shipping.line1, o.shipping.zip, o.shipping.city].filter(Boolean).join(', ') || 'adresse du profil')}</p>
        </div>
      </div>
    </article>`;
}

async function viewDashboard() {
  const orders = await api('/api/orders');
  const count = (f) => orders.filter(f).length;
  const pieces = orders.filter((o) => o.status !== 'refusee').reduce((n, o) => n + o.items.reduce((a, i) => a + i.qty, 0), 0);
  $app.innerHTML = `
    <section class="welcome"><div class="inner">
      <div><div class="eyebrow">${me.type === 'partenaire' ? 'Espace partenaire' : 'Espace influenceur'}</div>
        <h1>Bonjour ${esc(me.firstName)}</h1></div>
      <div><div class="eyebrow">Votre code promo</div><span class="promo-code">${esc(me.promoCode)}</span></div>
    </div></section>
    <div class="container">
      <div class="stats">
        <div class="stat"><div class="value">${orders.length}</div><div class="label">Demandes</div></div>
        <div class="stat"><div class="value">${count((o) => ['en_attente', 'validee', 'en_preparation'].includes(o.status))}</div><div class="label">En cours</div></div>
        <div class="stat"><div class="value">${count((o) => o.status === 'expediee')}</div><div class="label">En livraison</div></div>
        <div class="stat"><div class="value">${pieces}</div><div class="label">Pièces reçues / prévues</div></div>
      </div>
      <div class="section-head"><h2>Mes commandes spéciales</h2><a class="btn" href="#/nouvelle-commande">Nouvelle demande</a></div>
      ${orders.length ? orders.map(orderCard).join('') : `
        <div class="empty"><h3>Aucune commande pour le moment</h3>
        <p class="muted">Sélectionnez vos pièces préférées pour votre prochain contenu.</p>
        <a class="btn" href="#/nouvelle-commande">Faire une demande</a></div>`}
    </div>`;
}

async function viewNewOrder() {
  if (!products.length) products = await api('/api/products');
  const opt = (arr, sel) => arr.map((v) => `<option ${v === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');
  $app.innerHTML = `
    <div class="container">
      <div class="section-head"><div><div class="eyebrow">Commande spéciale influ</div><h1>Nouvelle demande</h1></div></div>
      <div class="order-layout">
      <div class="product-grid">
        ${products.map((p) => `
          <div class="product" data-id="${p.id}">
            <div class="visual"><span>${esc(p.category)}</span></div>
            <div class="info">
              <h3>${esc(p.name)}</h3>
              <div class="opts">
                <select class="c" aria-label="Coloris">${opt(p.colors)}</select>
                <select class="s" aria-label="Taille">${opt(p.sizes, p.sizes.includes(me.sizes?.top) && p.category !== 'Culottes' ? me.sizes.top : (p.sizes.includes(me.sizes?.bottom) ? me.sizes.bottom : 'M'))}</select>
                <input class="q" type="number" inputmode="numeric" min="1" max="5" value="1" aria-label="Quantité">
              </div>
              <button class="btn outline small block add">Ajouter</button>
            </div>
          </div>`).join('')}
      </div>
      <a href="#" class="cart-fab" id="fab" hidden>Ma sélection (<span id="fabc">0</span>) ↓</a>
      <div class="cart" id="cart"><div>
        <h3>Ma sélection (<span id="cc">0</span>)</h3>
        <ul class="cart-list" id="cl"></ul>
        <form id="f">
          <div class="field"><label>Campagne / contenu prévu</label><input name="campaign" placeholder="ex. Reel Instagram — hiver"></div>
          <div class="field"><label>Note pour l’équipe</label><textarea name="note" placeholder="Date de publication, précisions…"></textarea></div>
          <div class="form-error" id="err"></div>
          <button class="btn block" id="submit">Envoyer ma demande</button>
        </form>
      </div></div>
      </div>
    </div>`;

  const renderCart = () => {
    document.getElementById('cc').textContent = cart.length;
    document.getElementById('cl').innerHTML = cart.map((it, i) => `<li><span>${esc(it.name)} — ${esc(it.color)} · ${esc(it.size)} × ${it.qty}</span>
      <button type="button" class="linklike" data-rm="${i}">Retirer</button></li>`).join('') || '<li class="muted">Aucune pièce sélectionnée.</li>';
    document.getElementById('submit').disabled = !cart.length;
    document.getElementById('fabc').textContent = cart.length;
    document.getElementById('fab').hidden = !cart.length;
  };
  document.getElementById('fab').onclick = (e) => { e.preventDefault(); document.getElementById('cart').scrollIntoView({ behavior: 'smooth' }); };
  $app.querySelectorAll('.product .add').forEach((b) => b.onclick = () => {
    if (cart.length >= 10) return toast('10 articles maximum par demande.');
    const card = b.closest('.product');
    const p = products.find((x) => x.id === card.dataset.id);
    cart.push({ productId: p.id, name: p.name, color: card.querySelector('.c').value, size: card.querySelector('.s').value, qty: Math.min(Math.max(+card.querySelector('.q').value || 1, 1), 5) });
    renderCart();
    toast(`${p.name} ajouté à votre sélection`);
  });
  document.getElementById('cl').onclick = (e) => {
    if (e.target.dataset.rm !== undefined) { cart.splice(+e.target.dataset.rm, 1); renderCart(); }
  };
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const o = await api('/api/orders', { method: 'POST', body: { ...formData(e.target), items: cart } });
      cart = [];
      toast(`Demande ${o.number} envoyée !`);
      location.hash = '#/tableau-de-bord';
    } catch (er) { document.getElementById('err').textContent = er.message; }
  };
  renderCart();
}

function viewProfile() {
  const a = me.address || {};
  $app.innerHTML = `
    <div class="container wide-form">
      <h1>Mon profil</h1>
      <form id="f">
        <div class="row">
          <div class="field"><label>Prénom</label><input name="firstName" value="${esc(me.firstName)}"></div>
          <div class="field"><label>Nom</label><input name="lastName" value="${esc(me.lastName)}"></div>
        </div>
        <div class="row">
          <div class="field"><label>E-mail</label><input value="${esc(me.email)}" disabled></div>
          <div class="field"><label>Téléphone</label><input name="phone" value="${esc(me.phone)}"></div>
        </div>
        <div class="row">
          <div class="field"><label>Instagram *</label><input name="instagram" value="${esc(me.instagram)}" required></div>
          <div class="field"><label>Snapchat *</label><input name="snapchat" value="${esc(me.snapchat)}" required></div>
        </div>
        <div class="row">
          <div class="field"><label>TikTok</label><input name="tiktok" value="${esc(me.tiktok)}"></div>
          <div class="field"><label>Abonnés</label><input name="followers" value="${esc(me.followers)}"></div>
        </div>
        <div class="field"><label>Société / agence</label><input name="company" value="${esc(me.company)}"></div>
        <h3 class="fieldset-title">Livraison & tailles</h3>
        <div class="field"><label>Adresse</label><input name="address" value="${esc(a.line1)}"></div>
        <div class="row three">
          <div class="field"><label>Code postal</label><input name="zip" value="${esc(a.zip)}"></div>
          <div class="field"><label>Ville</label><input name="city" value="${esc(a.city)}"></div>
          <div class="field"><label>Pays</label><input name="country" value="${esc(a.country)}"></div>
        </div>
        <div class="row">
          <div class="field"><label>Taille haut</label><select name="sizeTop">${sizeOptions(me.sizes?.top)}</select></div>
          <div class="field"><label>Taille bas</label><select name="sizeBottom">${sizeOptions(me.sizes?.bottom)}</select></div>
        </div>
        <h3 class="fieldset-title">Sécurité</h3>
        <div class="field"><label>Nouveau mot de passe (laisser vide pour ne pas changer)</label><input name="password" type="password" minlength="6"></div>
        <div class="form-error" id="err"></div>
        <button class="btn">Enregistrer</button>
      </form>
    </div>`;
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    try { me = await api('/api/me', { method: 'PATCH', body: formData(e.target) }); toast('Profil mis à jour'); }
    catch (er) { document.getElementById('err').textContent = er.message; }
  };
}

async function viewAdmin(tab = 'orders') {
  const [orders, users] = await Promise.all([api('/api/admin/orders'), api('/api/admin/users')]);
  const statusOpts = (sel) => Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');
  $app.innerHTML = `
    <div class="container">
      <div class="section-head"><div><div class="eyebrow">Équipe Lounge</div><h1>Administration</h1></div></div>
      <div class="tabs">
        <button data-tab="orders" class="${tab === 'orders' ? 'active' : ''}">Commandes (${orders.length})</button>
        <button data-tab="users" class="${tab === 'users' ? 'active' : ''}">Comptes (${users.length})</button>
      </div>
      <div class="table-wrap">
      ${tab === 'orders' ? `
        <table class="admin-table"><thead><tr><th>N°</th><th>Date</th><th>Partenaire</th><th>Articles</th><th>Statut</th><th>Transporteur</th><th>N° de suivi</th><th></th></tr></thead><tbody>
        ${orders.map((o) => `<tr data-id="${o.id}">
          <td><strong>${esc(o.number)}</strong></td>
          <td>${fmtDate(o.createdAt)}</td>
          <td>${o.user ? `${esc(o.user.firstName)} ${esc(o.user.lastName)}<br><span class="muted">${o.user.instagram ? '@' + esc(o.user.instagram) : esc(o.user.email)}</span>` : '—'}
            ${o.campaign ? `<br><em class="muted">${esc(o.campaign)}</em>` : ''}${o.note ? `<br><span class="muted">« ${esc(o.note)} »</span>` : ''}</td>
          <td>${o.items.map((i) => `${esc(i.name)} — ${esc(i.color)} ${esc(i.size)} ×${i.qty}`).join('<br>')}</td>
          <td><select class="st">${statusOpts(o.status)}</select></td>
          <td><input class="ca" value="${esc(o.carrier)}" placeholder="Colissimo…"></td>
          <td><input class="tr" value="${esc(o.tracking)}"></td>
          <td><button class="btn small save">OK</button></td>
        </tr>`).join('') || '<tr><td colspan="8" class="muted">Aucune commande.</td></tr>'}
        </tbody></table>` : `
        <table class="admin-table"><thead><tr><th>Nom</th><th>Type</th><th>E-mail</th><th>Réseaux</th><th>Code promo</th><th>Tailles</th><th>Inscription</th></tr></thead><tbody>
        ${users.map((u) => `<tr>
          <td>${esc(u.firstName)} ${esc(u.lastName)}${u.company ? `<br><span class="muted">${esc(u.company)}</span>` : ''}</td>
          <td>${esc(u.type)}</td>
          <td>${esc(u.email)}<br><span class="muted">${esc(u.phone)}</span></td>
          <td>${u.instagram ? 'IG @' + esc(u.instagram) : ''}${u.snapchat ? '<br>SC @' + esc(u.snapchat) : ''}${u.tiktok ? '<br>TT @' + esc(u.tiktok) : ''}${u.followers ? '<br>' + esc(u.followers) : ''}</td>
          <td>${esc(u.promoCode)}</td>
          <td>${esc(u.sizes?.top || '—')} / ${esc(u.sizes?.bottom || '—')}</td>
          <td>${fmtDate(u.createdAt)}</td>
        </tr>`).join('') || '<tr><td colspan="7" class="muted">Aucun compte.</td></tr>'}
        </tbody></table>`}
      </div>
    </div>`;
  $app.querySelectorAll('.tabs button').forEach((b) => b.onclick = () => viewAdmin(b.dataset.tab));
  $app.querySelectorAll('.save').forEach((b) => b.onclick = async () => {
    const tr = b.closest('tr');
    try {
      await api(`/api/admin/orders/${tr.dataset.id}`, { method: 'PATCH', body: {
        status: tr.querySelector('.st').value, carrier: tr.querySelector('.ca').value, tracking: tr.querySelector('.tr').value,
      } });
      toast('Commande mise à jour');
    } catch (er) { toast(er.message); }
  });
}

// ---------- Démarrage ----------
window.addEventListener('hashchange', router);
(async () => {
  try { me = await api('/api/me'); } catch { me = null; }
  router();
})();
