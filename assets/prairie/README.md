# Editing Prairie

The editable Blender scenes are here. The two runtime exports live in `public/prairie` and are fetched after interest in the door. The daily site build needs no Blender installation.

From the repository root with Blender 5.1.1 on the path, export just the model you changed.

```sh
blender --background --factory-startup assets/prairie/threshold.blend --python-exit-code 1 --python assets/prairie/export_threshold.py
blender --background --factory-startup assets/prairie/farm.blend --python-exit-code 1 --python assets/prairie/export_farm.py
```

The threshold export bakes evaluated geometry in millimetres and records material and hinge membership per vertex. Preserve the material names and the pivot named `Pivot • swing on Z`. The same cat geometry appears at the threshold, in the loft and in the stars. Preserve the farmhouse's `FarmRoof` group so the room can open.

The production build makes lossless `.deflate` copies of both exports. Development and browsers without streaming decompression use the originals.

## The first frame

`src/prairie/iowa.webp` and its smaller companion are the exterior print. The two transparent `threshold` images contain the still projection of the door, spill, cat and view through the crack. Keep the print independent of WebGL and the models. The centre is at 60.5% of the scene width on desktop and 53.7% on mobile. The square overlay is always one scene height tall.

After changing the threshold or approach, use `pnpm dev` to check the first frame at 1600 by 1210 CSS pixels with a device scale factor of 1.5. Focus the handle to prepare the scene and wait for the island canvas to render. In the inspector add the `live` class to `#scene`, hide the field, header, footer, introduction and handle using visibility, and set the page background to transparent. Capture the centred 800-pixel square with transparency at full device scale. The resulting square is 1200 pixels wide. Save the capture outside the repository and encode both versions.

```sh
magick threshold.png -quality 89 src/prairie/threshold.webp
magick threshold.png -resize 680x -quality 87 src/prairie/threshold-small.webp
bash scripts/render-brand.sh
```

The brand script uses ImageMagick 7, the installed Fontsource faces and the checked-in Night Watch SVG to rebuild the social card and icons.

`src/prairie/crossing.webp` shows the full opening behind the moving hinge while the island loads. Refresh it after changing the approach. Use a 1200 by 1200 viewport at device scale 1 with hardware WebGL. Set `#box` to 1200 by 1200 before focusing the handle. Once the scene is ready, add `live` to `#scene` and hide the layers above `#isle`. Capture that canvas at its displayed size and encode the aperture from the capture.

```sh
magick isle.png -crop 366x730+543+200 +repage -quality 92 src/prairie/crossing.webp
```

## Runtime map

- `src/components/prairie.tsx` renders the print, button and accessible dialog. `intent.ts` remembers a gesture while the scene is loading and cancels it when the reader leaves.
- `door.js` operates the hinge, portal mask and camera transition. `star-map.js` handles the canvas-only path.
- `approach.js` and `miniature.js` own the path, camera, interactions and sound. The rail, blossom, meadow and firefly modules build the rest of the island.
- `keepers.ts` owns the simulation. Run `pnpm exec vitest run src/prairie` to check decisions, train movement, cancellation and retry without a GPU.
