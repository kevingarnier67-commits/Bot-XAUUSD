#!/usr/bin/env bash
# Installation de l'espace partenaires Lounge sur un serveur Ubuntu/Debian (ex. VPS OVH).
# Usage (en root, depuis le dossier lounge-partenaires copié sur le serveur) :
#   sudo ADMIN_EMAIL=vous@exemple.com ADMIN_PASSWORD='motdepasse-solide' bash deploy/install.sh
set -euo pipefail

DOMAIN="${DOMAIN:-contact-lounge.com}"
APP_DIR="/opt/lounge-partenaires"
DATA_DIR="/var/lib/lounge-partenaires"
ADMIN_EMAIL="${ADMIN_EMAIL:?Indiquez ADMIN_EMAIL}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:?Indiquez ADMIN_PASSWORD}"
REGISTRATION_CODE="${REGISTRATION_CODE:-OCELWD26}"
SRC_DIR="$(cd "$(dirname "$0")/.." && pwd)"

if [ "$(id -u)" -ne 0 ]; then echo "Lancez ce script avec sudo." >&2; exit 1; fi

echo "==> Paquets système"
apt-get update -y
apt-get install -y curl ca-certificates gnupg debian-keyring debian-archive-keyring apt-transport-https

echo "==> Node.js 22"
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 18 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

echo "==> Caddy (HTTPS automatique)"
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y
  apt-get install -y caddy
fi

echo "==> Application"
id -u lounge >/dev/null 2>&1 || useradd --system --home "$APP_DIR" --shell /usr/sbin/nologin lounge
mkdir -p "$APP_DIR" "$DATA_DIR"
cp -r "$SRC_DIR/server.js" "$SRC_DIR/package.json" "$SRC_DIR/public" "$APP_DIR/"
chown -R lounge:lounge "$APP_DIR" "$DATA_DIR"
chmod 700 "$DATA_DIR"

cat > /etc/lounge-partenaires.env <<ENV
PORT=3000
HOST=127.0.0.1
DB_FILE=$DATA_DIR/db.json
ADMIN_EMAIL=$ADMIN_EMAIL
ADMIN_PASSWORD=$ADMIN_PASSWORD
REGISTRATION_CODE=$REGISTRATION_CODE
ENV
chmod 600 /etc/lounge-partenaires.env

cat > /etc/systemd/system/lounge-partenaires.service <<UNIT
[Unit]
Description=Espace partenaires Lounge
After=network.target

[Service]
User=lounge
WorkingDirectory=$APP_DIR
EnvironmentFile=/etc/lounge-partenaires.env
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
UNIT

echo "==> Caddy : $DOMAIN"
cat > /etc/caddy/Caddyfile <<CADDY
$DOMAIN {
	encode gzip
	reverse_proxy 127.0.0.1:3000
}
www.$DOMAIN {
	redir https://$DOMAIN{uri} permanent
}
CADDY

systemctl daemon-reload
systemctl enable --now lounge-partenaires
systemctl restart lounge-partenaires
systemctl reload caddy || systemctl restart caddy

if command -v ufw >/dev/null && ufw status | grep -q active; then ufw allow 80/tcp || true; ufw allow 443/tcp || true; fi

# Oracle Cloud : les images Ubuntu bloquent tout sauf SSH via iptables (règle REJECT).
if command -v iptables >/dev/null && iptables -S INPUT | grep -q -- '-j REJECT'; then
  echo "==> Ouverture des ports 80 et 443 (pare-feu iptables)"
  for port in 443 80; do
    iptables -C INPUT -p tcp --dport "$port" -m state --state NEW -j ACCEPT 2>/dev/null \
      || iptables -I INPUT 1 -p tcp --dport "$port" -m state --state NEW -j ACCEPT
  done
  if command -v netfilter-persistent >/dev/null; then netfilter-persistent save; fi
fi

echo
echo "Terminé. Le site sera disponible sur https://$DOMAIN dès que le DNS pointe vers ce serveur."
echo "Logs : journalctl -u lounge-partenaires -f"
