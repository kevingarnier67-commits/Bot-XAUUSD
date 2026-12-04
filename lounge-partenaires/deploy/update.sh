#!/usr/bin/env bash
# Met à jour le code sur le serveur sans toucher aux données (comptes, commandes).
# Usage : sudo bash deploy/update.sh   (depuis le dossier lounge-partenaires à jour)
set -euo pipefail
SRC_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cp -r "$SRC_DIR/server.js" "$SRC_DIR/package.json" "$SRC_DIR/public" /opt/lounge-partenaires/
chown -R lounge:lounge /opt/lounge-partenaires
systemctl restart lounge-partenaires
echo "Mise à jour effectuée."
