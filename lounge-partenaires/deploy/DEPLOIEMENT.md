# Mise en ligne sur contact-lounge.com

## Option gratuite : Oracle Cloud « Always Free »

1. **Compte :** inscrivez-vous sur oracle.com/cloud/free. Pour la *Home Region*, choisissez **France Central (Paris)** ou **France South (Marseille)**. Elle ne pourra plus être changée.
2. **Créer le serveur :** Menu → Compute → Instances → **Create instance**.
   - Image : **Canonical Ubuntu 24.04**
   - Shape : **VM.Standard.E2.1.Micro**. Elle porte le badge *Always Free eligible* et suffit largement.
   - Clés SSH : cliquez **Save private key** et gardez précieusement ce fichier `.key`.
   - Créez l'instance, puis notez son **Public IP address**.
3. **Ouvrir les ports web :** sur la page de l'instance, cliquez sur le *Subnet*, puis la *Default Security List*, puis **Add Ingress Rules**.
   - Source CIDR `0.0.0.0/0`, protocole TCP, port de destination **80**
   - Même règle pour le port **443**
4. **DNS chez OVH :** ajoutez une entrée A `@` et une entrée A `www` qui pointent vers l'IP publique (voir l'étape 2 plus bas).
5. **Installer :** suivez l'étape 3 plus bas, avec deux différences :
   - utilisez `ssh -i chemin/vers/cle.key ubuntu@IP` et `scp -i chemin/vers/cle.key -r lounge-partenaires ubuntu@IP:~` ;
   - sur Mac ou Linux, faites d'abord `chmod 600 chemin/vers/cle.key`.

   Le script ouvre aussi le pare-feu interne propre aux serveurs Oracle.

> Oracle peut récupérer une instance gratuite restée inactive pendant 7 jours (CPU très faible). Pour l'éviter, passez le compte en « Pay As You Go » : les ressources Always Free restent gratuites.

## Option payante : VPS OVH (instructions ci-dessous)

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
