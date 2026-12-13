#!/usr/bin/env bash
# Export approved artwork with full-bleed colour and room for the iOS mask.
# ImageMagick is needed only to regenerate these checked-in assets.
set -euo pipefail
paperbet_icon_temp=$(mktemp -d /tmp/paperbet-icons.XXXXXX)
trap 'rm -rf "$paperbet_icon_temp"' EXIT
convert docs/brand/paperbet-b-italic.png -channel G -separate +channel -level '72%,88%' "$paperbet_icon_temp/mask.png"
convert docs/brand/paperbet-b-italic.png "$paperbet_icon_temp/mask.png" -alpha off -compose CopyOpacity -composite "$paperbet_icon_temp/foreground.png"
convert -size 1024x1024 xc: -sparse-color Bilinear '0,0 #a79bff 1023,0 #785bfa 0,1023 #7558f9 1023,1023 #4825e7' \( "$paperbet_icon_temp/foreground.png" -resize 880x880 \) -gravity center -compose Over -composite -alpha off docs/brand/paperbet-b-app.png
convert docs/brand/paperbet-b-app.png -resize 192x192 -strip public/icon-192.png
convert docs/brand/paperbet-b-app.png -resize 512x512 -strip public/icon-512.png
convert docs/brand/paperbet-b-app.png -resize 180x180 -strip public/apple-touch-icon.png
node --input-type=module <<'JS'
import {readFileSync,writeFileSync} from 'node:fs';
const png=readFileSync('public/icon-512.png').toString('base64');
writeFileSync('public/icon.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><image width="512" height="512" href="data:image/png;base64,${png}"/></svg>\n`);
JS
