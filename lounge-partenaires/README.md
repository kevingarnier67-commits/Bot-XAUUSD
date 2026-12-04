# Lounge — Espace Influenceurs & Partenaires

Site de **gifting** Lounge Underwear. L'équipe Lounge (admin) crée les commandes offertes. Chaque influenceur se connecte pour suivre l'état de ses envois.

Mise en ligne sur contact-lounge.com : voir [deploy/DEPLOIEMENT.md](deploy/DEPLOIEMENT.md).

## Lancer le site

```bash
cd lounge-partenaires
npm start            # → http://localhost:3000
```

Aucune dépendance à installer (Node 18+). Variables d'environnement facultatives : `PORT`, `HOST`, `DB_FILE`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `REGISTRATION_CODE`.

**Code d'inscription** exigé pour créer un compte : `OCELWD26` (majuscules/minuscules indifférentes, modifiable via `REGISTRATION_CODE`).

**Compte admin par défaut** : `admin@lounge.com` / `lounge-admin` (créé au premier démarrage).

## Fonctionnalités

**Influenceurs / partenaires**
- Inscription avec le code `OCELWD26`. Champs obligatoires : e-mail, mot de passe, Instagram, Snapchat, prénom et nom. Champs facultatifs : TikTok, abonnés, adresse, tailles.
- « Mes commandes offertes » : suivi de chaque envoi, consultation uniquement (Commande créée → Validée → En préparation → Expédiée → Livrée), avec le transporteur, le n° de suivi et un lien direct (Colissimo, Chronopost, DHL, UPS, Mondial Relay), ainsi que le message de l'équipe.
- Profil modifiable (adresse, tailles, réseaux, mot de passe)

**Équipe Lounge (admin)**
- **Nouvelle commande** : choix de l'influenceur, puis des pièces (coloris, taille, quantité). Les tailles sont pré-remplies depuis son profil. Champs campagne et message.
- **Commandes** : filtre par statut, changement de statut, transporteur et n° de suivi, suppression.
- **Mots de passe** (compte admin principal uniquement, celui de `ADMIN_EMAIL`) : colonne « Mot de passe » masquée par défaut, avec les boutons Afficher / Copier. Chaque consultation est notée dans les logs du serveur (`journalctl -u lounge-partenaires`).
- **Influenceurs** : liste des inscrits (réseaux, adresse, tailles, nombre de commandes) avec un bouton « Créer une commande ».

## Structure

- `server.js` : serveur HTTP + API JSON
- `public/` : front (HTML, CSS, JS)
- `data/db.json` : base de données (fichier JSON, créé automatiquement, ignoré par git)
- Catalogue produits : constante `PRODUCTS` dans `server.js`
- Charte graphique : variables CSS en haut de `public/styles.css`

## ⚠️ À faire avant la production

- **Les mots de passe sont stockés en clair** (choix volontaire pour le prototype) → passer à bcrypt/argon2
- Remplacer la base JSON par une vraie base (PostgreSQL, etc.)
- Servir en HTTPS, ajouter `Secure` au cookie de session
- Ajouter les vraies photos produits et le logo officiel
