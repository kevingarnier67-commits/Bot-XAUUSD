# Mise en ligne sur contact-lounge.com (OVH)

Le site a besoin d'un **serveur qui fait tourner Node.js**. Un nom de domaine seul ne suffit pas, et l'hébergement web mutualisé OVH (offres « Perso » et « Pro ») ne fait pas tourner Node.js.
La solution la plus simple chez OVH est un **VPS** (offre d'entrée de gamme, quelques euros par mois).

## 1. Commander un VPS chez OVH
- OVHcloud → Bare Metal Cloud → **VPS** → l'offre la moins chère suffit.
- Système : **Ubuntu 24.04**.
- Après la livraison, vous recevez par e-mail **l'adresse IP** du serveur et l'accès SSH (utilisateur `ubuntu`).

## 2. Pointer le domaine vers le VPS
OVH → Web Cloud → Noms de domaine → **contact-lounge.com** → onglet **Zone DNS** :
1. Supprimez les entrées **A** et **AAAA** existantes pour `contact-lounge.com` et `www.contact-lounge.com` (ce sont celles de la page parking OVH).
2. Ajoutez une entrée **A** : sous-domaine *vide*, cible = **IP du VPS**.
3. Ajoutez une entrée **A** : sous-domaine `www`, cible = **IP du VPS**.

La propagation prend de quelques minutes à quelques heures.

## 3. Installer le site sur le VPS
Depuis votre ordinateur, dans le dossier qui contient `lounge-partenaires` :

```bash
scp -r lounge-partenaires ubuntu@IP_DU_VPS:~
ssh ubuntu@IP_DU_VPS
cd lounge-partenaires
sudo ADMIN_EMAIL=votre@email.com ADMIN_PASSWORD='un-mot-de-passe-solide' bash deploy/install.sh
```

Le script installe Node.js et Caddy. Caddy fournit le **HTTPS automatique** (certificat Let's Encrypt gratuit, renouvelé tout seul). Le script démarre ensuite le site, qui redémarre aussi si le serveur redémarre.

Le site est alors disponible sur **https://contact-lounge.com**.

## Mettre à jour le site plus tard
Recopiez le dossier, puis :
```bash
sudo bash deploy/update.sh
```
Les comptes et les commandes sont conservés dans `/var/lib/lounge-partenaires/db.json`.

## Sauvegarde
Toutes les données tiennent dans un seul fichier : `/var/lib/lounge-partenaires/db.json`. Pensez à le copier régulièrement, ou activez l'option de sauvegarde automatique du VPS chez OVH.

## Important
- Les **mots de passe sont stockés en clair** dans ce fichier. Toute personne qui accède au serveur peut les lire. À sécuriser (hachage) avant d'inviter de vrais influenceurs.
- Changez le mot de passe admin par défaut : c'est ce que fait `ADMIN_PASSWORD` à l'installation.
