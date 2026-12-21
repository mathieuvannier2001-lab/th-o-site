#!/usr/bin/env bash
# Prépare les photos fournies par Sud Signature pour le site :
# redressement selon l'orientation EXIF, suppression des métadonnées
# (dates, appareil, géolocalisation), nommage explicite par logement.
# Usage : bash scripts/prepare-photos.sh <dossier-des-photos-reçues>
set -euo pipefail
SRC="${1:?Indiquer le dossier contenant 2.jpg … 19.jpg et 1.png}"
DEST="$(cd "$(dirname "$0")/.." && pwd)/src/assets"
mkdir -p "$DEST/logements/appartement" "$DEST/logements/studio" "$DEST/brand"

declare -A NOMS=(
  [2]=appartement/sejour-tv          [3]=appartement/sejour-canape
  [4]=appartement/coin-repas         [5]=appartement/coin-repas-sejour
  [6]=appartement/detail-cafe        [7]=appartement/cuisine-lave-vaisselle
  [8]=appartement/salle-d-eau-vasque [9]=appartement/salle-d-eau-douche
  [10]=appartement/sejour-vue-large  [11]=appartement/chambre
  [12]=appartement/chambre-niche     [13]=appartement/cuisine
  [14]=studio/lit-tv                 [15]=studio/lit-suspensions
  [16]=studio/ambiance               [17]=studio/kitchenette
  [18]=studio/douche                 [19]=studio/vasque
)
for n in "${!NOMS[@]}"; do
  convert "$SRC/$n.jpg" -auto-orient -strip -quality 92 "$DEST/logements/${NOMS[$n]}.jpg"
done

# Médaillon du logo : découpe circulaire sur fond transparent.
convert "$SRC/1.png" -crop 404x404+113+8 +repage \
  \( -size 404x404 xc:none -fill white -draw "circle 202,202 202,1.5" \) \
  -compose CopyOpacity -composite PNG32:"$DEST/brand/medaillon.png"
cp "$SRC/1.png" "$DEST/brand/logo-original.png"
echo "Photos et logo préparés dans $DEST"
