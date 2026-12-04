// Espace Influenceurs & Partenaires Lounge — SPA vanilla JS (routage par hash)
const $app = document.getElementById('app');
let me = null;
let products = [];
let cart = [];

const STATUS = {
  en_attente: 'Commande créée',
  validee: 'Validée',
  en_preparation: 'En préparation',
  expediee: 'Expédiée',
  livree: 'Livrée',
  refusee: 'Annulée',
};
const FLOW = ['en_attente', 'validee', 'en_preparation', 'expediee', 'livree'];
const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const COLORS = {
  'Noir': '#1a1a1a', 'Blanc': '#ffffff', 'Nude': '#e4c7b1', 'Mocha': '#7a5a46', 'Rose poudré': '#ecc9c6',
  'Ivoire': '#f6f0e3', 'Bordeaux': '#6e1f2e', 'Gris chiné': '#b9b7b4', 'Gris': '#9c9c9c', 'Sauge': '#a9b59c', 'Crème': '#f2e8d5',
};
const swatch = (c) => COLORS[c] || 'var(--nude-dark)';
const fmtShort = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const TITLES = {
  '#/': 'Programme influenceurs', '#/connexion': 'Connexion', '#/inscription': 'Inscription',
  '#/tableau-de-bord': 'Mes commandes offertes', '#/profil': 'Mon profil',
  '#/admin': 'Commandes', '#/admin/nouvelle-commande': 'Nouvelle commande', '#/admin/influenceurs': 'Influenceurs',
};
const currentRoute = () => (location.hash || '#/').split('?')[0];
const routeParam = (k) => new URLSearchParams((location.hash.split('?')[1]) || '').get(k);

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
  const route = currentRoute();
  const link = (href, label) => `<a href="${href}" class="${route === href ? 'active' : ''}">${label}</a>`;
  const logout = `<button type="button" class="linklike js-logout">Déconnexion</button>`;
  let left, right;
  if (!me) {
    left = link('#/', 'Le programme');
    right = link('#/connexion', 'Connexion') + link('#/inscription', 'Rejoindre');
  } else if (me.role === 'admin') {
    left = link('#/admin', 'Commandes') + link('#/admin/nouvelle-commande', 'Nouvelle commande') + link('#/admin/influenceurs', 'Influenceurs');
    right = logout;
  } else {
    left = link('#/tableau-de-bord', 'Mes commandes offertes');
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
  '#/profil': viewProfile,
  '#/admin': viewAdminOrders,
  '#/admin/nouvelle-commande': viewAdminNewOrder,
  '#/admin/influenceurs': viewAdminUsers,
};
const PRIVATE = ['#/tableau-de-bord', '#/profil'];

async function router() {
  let route = currentRoute();
  if (!routes[route]) route = '#/';
  const isAdminRoute = route.startsWith('#/admin');
  if ((PRIVATE.includes(route) || isAdminRoute) && !me) { location.hash = '#/connexion'; return; }
  if (isAdminRoute && me.role !== 'admin') { location.hash = '#/tableau-de-bord'; return; }
  if (me && me.role === 'admin' && PRIVATE.includes(route)) { location.hash = '#/admin'; return; }
  if (me && ['#/', '#/connexion', '#/inscription'].includes(route)) {
    location.hash = me.role === 'admin' ? '#/admin' : '#/tableau-de-bord';
    return;
  }
  document.title = `${TITLES[route] || 'Espace partenaires'} — Lounge`;
  renderNav();
  window.scrollTo(0, 0);
  try { await routes[route](); }
  catch (er) {
    if (er.status === 401) { me = null; location.hash = '#/connexion'; return; }
    $app.innerHTML = `<div class="container"><div class="empty"><h3>Une erreur est survenue</h3><p class="muted">${esc(er.message)}</p></div></div>`;
  }
}

// ---------- Vues ----------
function viewHome() {
  $app.innerHTML = `
    <section class="hero">
      <div class="hero-text">
        <div class="eyebrow">Programme influenceurs & partenaires</div>
        <h1>Bienvenue dans la famille Lounge</h1>
        <p>Votre espace dédié pour suivre les pièces que Lounge vous offre, de la préparation jusqu’à la livraison.</p>
        <div class="hero-actions">
          <a class="btn" href="#/inscription">Créer mon compte</a>
          <a class="btn outline" href="#/connexion">Me connecter</a>
        </div>
      </div>
      <div class="hero-visual"><span>Comfort · Confidence · Lounge</span></div>
    </section>
    <section class="perks">
      <div class="perk"><div class="num">01</div><h3>Gifting Lounge</h3><p class="muted">Nos équipes sélectionnent vos pièces, dans vos tailles et coloris.</p></div>
      <div class="perk"><div class="num">02</div><h3>Suivi en temps réel</h3><p class="muted">Préparation, expédition, livraison : suivez chaque étape de votre colis.</p></div>
      <div class="perk"><div class="num">03</div><h3>Votre profil</h3><p class="muted">Tenez à jour votre adresse et vos tailles pour vos prochains envois.</p></div>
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
  if (o.status === 'refusee') return `<p class="muted">Cet envoi a été annulé. Contactez-nous pour plus d’informations.</p>`;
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
    <article class="order-card${o.status === 'refusee' ? ' is-cancelled' : ''}">
      <div class="order-head">
        <div><span class="num">${esc(o.number)}</span> <span class="muted">· ${fmtDate(o.createdAt)}</span>
          ${o.campaign ? `<span class="muted">· ${esc(o.campaign)}</span>` : ''}</div>
        <span class="badge ${o.status}">${STATUS[o.status]}</span>
      </div>
      <div class="order-body">
        <ul class="items">
          ${o.items.map((it) => `<li><div class="thumb" style="--sw:${swatch(it.color)}"></div><div><strong>${esc(it.name)}</strong><br>
            <span class="muted">${esc(it.color)} · Taille ${esc(it.size)} · Qté ${it.qty}</span></div></li>`).join('')}
        </ul>
        <div>
          ${o.note ? `<p class="order-note">« ${esc(o.note)} »<br><span class="muted">— L’équipe Lounge</span></p>` : ''}
          <h4>Suivi</h4>
          ${timeline(o)}
          <p class="muted small">Dernière mise à jour : ${fmtDateTime(last.at)}</p>
          ${o.tracking ? `<p class="tracking">${esc(o.carrier || 'Transporteur')} — n° <code>${esc(o.tracking)}</code>
            ${url ? `<br><a href="${url}" target="_blank" rel="noopener">Suivre mon colis →</a>` : ''}</p>` : ''}
          ${o.status === 'refusee' ? '' : (o.shipping.line1
            ? `<p class="muted small">Livraison : ${esc([o.shipping.line1, o.shipping.zip, o.shipping.city].filter(Boolean).join(', '))}</p>`
            : `<p class="muted small">Adresse de livraison non renseignée — <a href="#/profil">compléter mon profil</a></p>`)}
        </div>
      </div>
    </article>`;
}

async function viewDashboard() {
  const orders = (await api('/api/orders')).sort((a, b) => (a.status === 'refusee') - (b.status === 'refusee'));
  const count = (f) => orders.filter(f).length;
  $app.innerHTML = `
    <section class="welcome"><div class="inner">
      <div><div class="eyebrow">${me.type === 'partenaire' ? 'Espace partenaire' : 'Espace influenceur'}</div>
        <h1>Bonjour ${esc(me.firstName)}</h1></div>
    </div></section>
    <div class="container">
      <div class="stats">
        <div class="stat"><div class="value">${count((o) => o.status !== 'refusee')}</div><div class="label">Envois</div></div>
        <div class="stat"><div class="value">${count((o) => ['en_attente', 'validee', 'en_preparation'].includes(o.status))}</div><div class="label">En préparation</div></div>
        <div class="stat"><div class="value">${count((o) => o.status === 'expediee')}</div><div class="label">En livraison</div></div>
        <div class="stat"><div class="value">${count((o) => o.status === 'livree')}</div><div class="label">Reçus</div></div>
      </div>
      <div class="section-head"><h2>Mes commandes offertes</h2></div>
      ${orders.length ? orders.map(orderCard).join('') : `
        <div class="empty"><h3>Aucun envoi pour le moment</h3>
        <p class="muted">Dès que l’équipe Lounge vous prépare un colis, vous pourrez suivre son avancement ici.</p>
        <a class="btn outline" href="#/profil">Vérifier mon adresse et mes tailles</a></div>`}
    </div>`;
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

function adminHead(title, eyebrow = 'Administration', action = '') {
  return `<div class="section-head"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1></div>${action}</div>`;
}
const userLabel = (u) => `${u.firstName} ${u.lastName}${u.instagram ? ' — @' + u.instagram : ''}`;

async function viewAdminOrders() {
  const orders = await api('/api/admin/orders');
  const filter = routeParam('statut') || '';
  const shown = filter ? orders.filter((o) => o.status === filter) : orders;
  const statusOpts = (sel) => Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');
  $app.innerHTML = `
    <div class="container">
      ${adminHead('Commandes offertes', 'Administration', '<a class="btn" href="#/admin/nouvelle-commande">Nouvelle commande</a>')}
      <div class="filters">
        <label for="flt">Statut</label>
        <select id="flt"><option value="">Tous (${orders.length})</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === filter ? 'selected' : ''}>${v} (${orders.filter((o) => o.status === k).length})</option>`).join('')}</select>
      </div>
      <div class="table-wrap">
        <table class="admin-table"><thead><tr><th>N°</th><th>Date</th><th>Influenceur</th><th>Articles</th><th>Statut</th><th>Expédition</th><th></th></tr></thead><tbody>
        ${shown.map((o) => `<tr data-id="${o.id}">
          <td data-label="N°" class="nowrap"><strong>${esc(o.number)}</strong></td>
          <td data-label="Date" class="nowrap">${fmtShort(o.createdAt)}</td>
          <td data-label="Influenceur">${o.user ? `${esc(o.user.firstName)} ${esc(o.user.lastName)}<br><span class="muted">${o.user.instagram ? '@' + esc(o.user.instagram) : esc(o.user.email)}</span>` : '—'}
            ${o.campaign ? `<br><em class="muted">${esc(o.campaign)}</em>` : ''}${o.note ? `<br><span class="muted">« ${esc(o.note)} »</span>` : ''}</td>
          <td data-label="Articles"><ul class="mini-items">${o.items.map((i) => `<li><span class="dot-sw" style="--sw:${swatch(i.color)}"></span>${esc(i.name)} <span class="muted">${esc(i.color)} · ${esc(i.size)} · ×${i.qty}</span></li>`).join('')}</ul></td>
          <td data-label="Statut"><select class="st" aria-label="Statut">${statusOpts(o.status)}</select></td>
          <td data-label="Expédition" class="ship"><input class="ca" value="${esc(o.carrier)}" placeholder="Transporteur" aria-label="Transporteur"><input class="tr" value="${esc(o.tracking)}" placeholder="N° de suivi" aria-label="Numéro de suivi"></td>
          <td class="actions"><button type="button" class="btn small save" disabled>Enregistrer</button><button type="button" class="linklike del">Supprimer</button></td>
        </tr>`).join('') || `<tr><td colspan="7" class="muted">Aucune commande. <a href="#/admin/nouvelle-commande">Créer une commande</a></td></tr>`}
        </tbody></table>
      </div>
    </div>`;
  document.getElementById('flt').onchange = (e) => { location.hash = e.target.value ? `#/admin?statut=${e.target.value}` : '#/admin'; };
  $app.querySelectorAll('tbody tr[data-id]').forEach((tr) => {
    const btn = tr.querySelector('.save');
    const markDirty = () => { btn.disabled = false; btn.textContent = 'Enregistrer'; tr.classList.add('dirty'); };
    tr.querySelectorAll('select, input').forEach((el) => { el.oninput = markDirty; el.onchange = markDirty; });
  });
  $app.querySelectorAll('.save').forEach((b) => b.onclick = async () => {
    const tr = b.closest('tr');
    b.disabled = true;
    try {
      await api(`/api/admin/orders/${tr.dataset.id}`, { method: 'PATCH', body: {
        status: tr.querySelector('.st').value, carrier: tr.querySelector('.ca').value, tracking: tr.querySelector('.tr').value,
      } });
      b.textContent = 'Enregistré ✓';
      tr.classList.remove('dirty');
      toast('Commande mise à jour');
    } catch (er) { b.disabled = false; toast(er.message); }
  });
  $app.querySelectorAll('.del').forEach((b) => b.onclick = async () => {
    const tr = b.closest('tr');
    if (!confirm(`Supprimer la commande ${tr.querySelector('strong').textContent} ?`)) return;
    try { await api(`/api/admin/orders/${tr.dataset.id}`, { method: 'DELETE' }); toast('Commande supprimée'); viewAdminOrders(); }
    catch (er) { toast(er.message); }
  });
}

async function viewAdminNewOrder() {
  const [users, prods] = await Promise.all([api('/api/admin/users'), products.length ? products : api('/api/products')]);
  products = prods;
  let selectedId = routeParam('u') || '';
  const opt = (arr, sel) => arr.map((v) => `<option ${v === sel ? 'selected' : ''}>${esc(v)}</option>`).join('');
  if (!users.length) {
    $app.innerHTML = `<div class="container">${adminHead('Nouvelle commande', 'Administration')}
      <div class="empty"><h3>Aucun influenceur inscrit</h3><p class="muted">Les influenceurs créent leur compte avec le code d’inscription. Ils apparaîtront ensuite ici.</p></div></div>`;
    return;
  }
  $app.innerHTML = `
    <div class="container">
      ${adminHead('Nouvelle commande', 'Administration')}
      <div class="field recipient">
        <label for="who">Influenceur / partenaire *</label>
        <select id="who"><option value="">— Choisir —</option>${users.map((u) => `<option value="${u.id}" ${u.id === selectedId ? 'selected' : ''}>${esc(userLabel(u))}</option>`).join('')}</select>
        <p class="muted recipient-info" id="whoinfo"></p>
      </div>
      <div class="order-layout">
      <div class="product-grid">
        ${products.map((p) => `
          <div class="product" data-id="${p.id}">
            <div class="visual" style="--sw:${swatch(p.colors[0])}"><span>${esc(p.category)}</span></div>
            <div class="info">
              <h3>${esc(p.name)}</h3>
              <div class="opts">
                <select class="c" aria-label="Coloris">${opt(p.colors)}</select>
                <select class="s" aria-label="Taille">${opt(p.sizes, 'M')}</select>
                <input class="q" type="number" inputmode="numeric" min="1" max="20" value="1" aria-label="Quantité">
              </div>
              <button type="button" class="btn outline small block add">Ajouter</button>
            </div>
          </div>`).join('')}
      </div>
      <a href="#" class="cart-fab" id="fab" hidden>Sélection (<span id="fabc">0</span>) ↓</a>
      <div class="cart" id="cart"><div>
        <h3>Commande (<span id="cc">0</span>)</h3>
        <ul class="cart-list" id="cl"></ul>
        <form id="f">
          <div class="field"><label>Campagne / contenu prévu</label><input name="campaign" placeholder="ex. Reel Instagram — hiver"></div>
          <div class="field"><label>Message à l’influenceur</label><textarea name="note" placeholder="Visible par l’influenceur dans son espace"></textarea></div>
          <div class="form-error" id="err"></div>
          <button class="btn block" id="submit">Créer la commande</button>
        </form>
      </div></div>
      </div>
    </div>`;

  $app.querySelectorAll('.product .c').forEach((sel) => sel.onchange = () => {
    sel.closest('.product').querySelector('.visual').style.setProperty('--sw', swatch(sel.value));
  });
  const who = document.getElementById('who');
  const applyUser = () => {
    selectedId = who.value;
    const u = users.find((x) => x.id === selectedId);
    const a = u?.address || {};
    document.getElementById('whoinfo').innerHTML = u
      ? `Livraison : ${esc([a.line1, a.zip, a.city, a.country].filter(Boolean).join(', ') || 'adresse non renseignée')} · Tailles : haut ${esc(u.sizes?.top || '—')} / bas ${esc(u.sizes?.bottom || '—')}`
      : '';
    if (!u) return;
    $app.querySelectorAll('.product').forEach((card) => {
      const p = products.find((x) => x.id === card.dataset.id);
      const pref = ['Culottes'].includes(p.category) || p.id === 'leggings' || p.id === 'boxer-men' ? u.sizes?.bottom : u.sizes?.top;
      if (pref && p.sizes.includes(pref)) card.querySelector('.s').value = pref;
    });
  };
  who.onchange = applyUser;
  applyUser();

  const renderCart = () => {
    document.getElementById('cc').textContent = cart.length;
    document.getElementById('cl').innerHTML = cart.map((it, i) => `<li><span><span class="dot-sw" style="--sw:${swatch(it.color)}"></span>${esc(it.name)} — ${esc(it.color)} · ${esc(it.size)} × ${it.qty}</span>
      <button type="button" class="linklike" data-rm="${i}">Retirer</button></li>`).join('') || '<li class="muted">Aucune pièce sélectionnée.</li>';
    document.getElementById('submit').disabled = !cart.length;
    document.getElementById('fabc').textContent = cart.length;
    document.getElementById('fab').hidden = !cart.length;
  };
  document.getElementById('fab').onclick = (e) => { e.preventDefault(); document.getElementById('cart').scrollIntoView({ behavior: 'smooth' }); };
  $app.querySelectorAll('.product .add').forEach((b) => b.onclick = () => {
    if (cart.length >= 30) return toast('30 lignes maximum par commande.');
    const card = b.closest('.product');
    const p = products.find((x) => x.id === card.dataset.id);
    cart.push({ productId: p.id, name: p.name, color: card.querySelector('.c').value, size: card.querySelector('.s').value, qty: Math.min(Math.max(+card.querySelector('.q').value || 1, 1), 20) });
    renderCart();
    toast(`${p.name} ajouté`);
  });
  document.getElementById('cl').onclick = (e) => {
    if (e.target.dataset.rm !== undefined) { cart.splice(+e.target.dataset.rm, 1); renderCart(); }
  };
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    const err = document.getElementById('err');
    if (!selectedId) { err.textContent = 'Choisissez un influenceur.'; who.focus(); return; }
    try {
      const o = await api('/api/admin/orders', { method: 'POST', body: { ...formData(e.target), userId: selectedId, items: cart } });
      cart = [];
      toast(`Commande ${o.number} créée`);
      location.hash = '#/admin';
    } catch (er) { err.textContent = er.message; }
  };
  renderCart();
}

async function viewAdminUsers() {
  const [users, orders] = await Promise.all([api('/api/admin/users'), api('/api/admin/orders')]);
  const nb = (id) => orders.filter((o) => o.userId === id).length;
  $app.innerHTML = `
    <div class="container">
      ${adminHead(`Influenceurs (${users.length})`)}
      <div class="table-wrap">
        <table class="admin-table"><thead><tr><th>Nom</th><th>Type</th><th>Contact</th>${me.master ? '<th>Mot de passe</th>' : ''}<th>Réseaux</th><th>Adresse</th><th>Tailles</th><th>Commandes</th><th></th></tr></thead><tbody>
        ${users.map((u) => `<tr>
          <td data-label="Nom"><strong class="fw-500">${esc(u.firstName)} ${esc(u.lastName)}</strong>${u.company ? `<br><span class="muted">${esc(u.company)}</span>` : ''}<br><span class="muted small">Inscrit le ${fmtShort(u.createdAt)}</span></td>
          <td data-label="Type"><span class="tag">${u.type === 'partenaire' ? 'Partenaire' : 'Influenceur'}</span></td>
          <td data-label="Contact">${esc(u.email)}${u.phone ? `<br><span class="muted">${esc(u.phone)}</span>` : ''}</td>
          ${me.master ? `<td data-label="Mot de passe" class="pw-cell" data-uid="${u.id}"><span class="pw-value">••••••••</span><span class="pw-actions"><button type="button" class="linklike pw-show">Afficher</button><button type="button" class="linklike pw-copy" hidden>Copier</button></span></td>` : ''}
          <td data-label="Réseaux">${u.instagram ? 'IG @' + esc(u.instagram) : ''}${u.snapchat ? '<br>SC @' + esc(u.snapchat) : ''}${u.tiktok ? '<br>TT @' + esc(u.tiktok) : ''}${u.followers ? '<br><span class="muted">' + esc(u.followers) + ' abonnés</span>' : ''}</td>
          <td data-label="Adresse">${u.address?.line1 ? esc([u.address.line1, [u.address.zip, u.address.city].filter(Boolean).join(' '), u.address.country].filter(Boolean).join(', ')) : '<span class="muted">Non renseignée</span>'}</td>
          <td data-label="Tailles" class="nowrap">${u.sizes?.top || u.sizes?.bottom ? `Haut ${esc(u.sizes?.top || '—')} · Bas ${esc(u.sizes?.bottom || '—')}` : '<span class="muted">—</span>'}</td>
          <td data-label="Commandes">${nb(u.id)}</td>
          <td class="actions"><a class="btn small" href="#/admin/nouvelle-commande?u=${u.id}">Créer une commande</a></td>
        </tr>`).join('') || `<tr><td colspan="${me.master ? 9 : 8}" class="muted">Aucun compte. Les influenceurs s’inscrivent avec le code d’inscription.</td></tr>`}
        </tbody></table>
      </div>
    </div>`;
  $app.querySelectorAll('.pw-cell').forEach((cell) => {
    const val = cell.querySelector('.pw-value');
    const show = cell.querySelector('.pw-show');
    const copy = cell.querySelector('.pw-copy');
    let pw = null;
    show.onclick = async () => {
      if (val.classList.contains('revealed')) {
        val.textContent = '••••••••'; val.classList.remove('revealed'); show.textContent = 'Afficher'; copy.hidden = true; return;
      }
      try {
        if (pw === null) pw = (await api(`/api/admin/users/${cell.dataset.uid}/password`)).password;
        val.textContent = pw; val.classList.add('revealed'); show.textContent = 'Masquer'; copy.hidden = false;
      } catch (er) { toast(er.message); }
    };
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(pw); toast('Mot de passe copié'); }
      catch { toast('Copie impossible : sélectionnez le texte'); }
    };
  });
}

// ---------- Démarrage ----------
window.addEventListener('hashchange', router);
(async () => {
  try { me = await api('/api/me'); } catch { me = null; }
  router();
})();
