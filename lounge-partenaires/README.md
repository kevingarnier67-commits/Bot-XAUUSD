# Lounge — Espace Influenceurs & Partenaires

Site dédié aux influenceurs et partenaires Lounge Underwear : création de compte, demandes de commandes spéciales « influ », suivi des commandes, et un espace d'administration pour l'équipe.

## Lancer le site

```bash
cd lounge-partenaires
npm start            # → http://localhost:3000
```

Aucune dépendance à installer (Node 18+). Variables d'environnement facultatives : `PORT`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `REGISTRATION_CODE`.

**Code d'inscription** exigé pour créer un compte : `OCELWD26` (majuscules/minuscules indifférentes, modifiable via `REGISTRATION_CODE`).

**Compte admin par défaut** : `admin@lounge.com` / `lounge-admin` (créé au premier démarrage).

## Fonctionnalités

**Influenceurs / partenaires**
- Inscription (influenceur·se ou partenaire) — obligatoires : e-mail, mot de passe, Instagram, Snapchat, code d'inscription (+ prénom/nom) ; facultatifs : TikTok, abonnés, adresse, tailles
- Code promo personnel généré automatiquement (ex. `LEASTYLE15`)
- Nouvelle demande : choix des pièces (coloris, taille, quantité), campagne prévue, note pour l'équipe
- Tableau de bord : statistiques + suivi de chaque commande (Demande reçue → Validée → En préparation → Expédiée → Livrée), transporteur, n° de suivi avec lien direct (Colissimo, Chronopost, DHL, UPS, Mondial Relay)
- Profil modifiable (adresse, tailles, mot de passe)

**Équipe Lounge (admin)**
- Liste de toutes les commandes : changement de statut, transporteur, n° de suivi
- Liste des comptes inscrits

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
