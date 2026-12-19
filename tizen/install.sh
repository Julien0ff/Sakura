#!/usr/bin/env bash
# Builds the SAKURA app for Samsung TVs (Tizen) and installs it on a TV in developer mode.
# Usage: tizen/install.sh <TV IP address> <certificate profile>
# Needs Tizen Studio (`tizen` and `sdb`) and a Samsung certificate made for this TV: see README › TV Samsung.
set -euo pipefail

[ $# -eq 2 ] || { echo "Usage : tizen/install.sh <adresse IP de la TV> <profil de certificat>"; exit 1; }
TV=$1
PROFILE=$2
export PATH="$PATH:$HOME/tizen-studio/tools:$HOME/tizen-studio/tools/ide/bin"
for c in tizen sdb; do command -v $c >/dev/null || { echo "« $c » introuvable : installez Tizen Studio."; exit 1; }; done

OUT=$(mktemp -d)
trap 'rm -rf "$OUT"' EXIT
sdb connect "$TV:26101"
sdb devices | grep -q "$TV:26101.*device" || { echo "TV non connectée : mode développeur actif, avec l'adresse IP de ce PC ?"; exit 1; }
cp -R "$(dirname "$0")/app" "$OUT/app"
tizen package -t wgt -s "$PROFILE" -o "$OUT" -- "$OUT/app"
tizen install -s "$TV:26101" -n "$(basename "$OUT"/*.wgt)" -- "$OUT"
tizen run -s "$TV:26101" -p SakuraTV01.Sakura
