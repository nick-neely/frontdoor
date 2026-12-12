#!/usr/bin/env bash
# Run from the project root after pnpm install. Requires ImageMagick 7
# with SVG, WebP and FreeType (WOFF2) support. Outputs are checked in.
set -euo pipefail

mark=assets/brand/night-watch.svg
dark='#0e0b08'
light='#f8f7f3'
fonts=node_modules/@fontsource-variable
petrona=$fonts/petrona/files/petrona-latin-wght
hanken=$fonts/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2
caveat=$fonts/caveat/files/caveat-latin-wght-normal.woff2

# Plate both versions so browser chrome can differ from the site's theme.
render_icon() {
  magick -background none -density 1536 svg:- -resize "$1x$1" \
    -gravity center -background "$2" -extent "$1x$1" -alpha remove \
    -strip -depth 8 "$3"
}

for size in 192 512; do
  render_icon "$size" "$dark" "public/brand/frontdoor-app-icon-$size.png" < "$mark"
done
render_icon 32 "$dark" public/favicon-dark.png < "$mark"
sed "s/$light/$dark/g" "$mark" | render_icon 32 "$light" public/favicon-light.png
magick public/brand/frontdoor-app-icon-512.png -define icon:auto-resize=48,32,16 public/favicon.ico

# Match the homepage at a 920×630 scene size. The field fades into the
# page at the left and both vertical edges. The door is centered at 60.5%.
magick -size 1200x630 "xc:$dark" \
  \( src/prairie/iowa.webp -resize x630 -crop 920x630+15+0 +repage \
     \( -size 920x630 xc:black -fx 'min(1,i/250*0.12+max(0,i-250)*0.0041)*min(1,min(j/82,(629-j)/101))' \) \
     -compose CopyOpacity -composite \) -geometry +280+0 -compose over -composite \
  \( src/prairie/threshold.webp -resize x630 \) -geometry +522+0 -composite \
  \( -background none -density 384 "$mark" -resize x54 \) -geometry +65+57 -composite \
  -density 72 -fill "$light" -font "$caveat" -pointsize 43 -kerning -1 -annotate +120+99 'Nick Neely' \
  -font "$petrona-normal.woff2" -pointsize 96 -kerning -5 -annotate +64+269 'Hey, I’m' \
  -fill '#f5a524' -font "$petrona-italic.woff2" -annotate +385+269 'Nick.' \
  -fill '#d8cfc2' -font "$hanken" -pointsize 30 -kerning -0.5 \
  -annotate +66+335 'I’m a software engineer in Iowa.' \
  -annotate +66+377 'Lately I’ve been seeing how much I can' \
  -annotate +66+419 'turn over to coding agents and still' \
  -annotate +66+461 'understand the system we’re building.' \
  -strip -depth 8 PNG24:public/social-card.png
