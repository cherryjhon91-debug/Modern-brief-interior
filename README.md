# Modern Brief Interiors

A one-page site that plays like a short film. Scrolling moves a camera through real photographs of a home, from early evening until the lamps come on, and ends at a form that sends you the visitor's brief.

## Open it
Double-click `index.html`, or upload `index.html`, `styles.css` and the `assets` folder to any static host (Netlify, Vercel, cPanel). Nothing is loaded from other websites.

## Replace before launch
- **The rooms in the film** are not your projects. The hall, lounge and salon scenes come from the three reference images supplied for the design; confirm you have the right to publish them, or replace them. The living, kitchen, island, bedroom, suite, dressing and walkin scenes are stock photos from Pexels (photo numbers 20451396, 10153051, 14613922, 8135527, 7214471, 39733041 and 11701120), recoloured to match.
- **Projects**: the photos in `assets/projects/` are stock, and the three names and locations are placeholders.
- **Email address**: `hello@modernbriefinteriors.com` appears in `index.html` and `src/app.js`. The form opens the visitor's email app; there is no server behind it.

## Use your own photos
1. Run `npm install` once.
2. Replace a file in `photos/`, keeping its name: `hall`, `living`, `lounge`, `kitchen`, `island`, `bedroom`, `suite`, `dressing`, `walkin` or `salon`. Use landscape photos at least 2500 pixels wide, without people.
3. Run `npm run scene -- living` (name the scenes you changed). The first run downloads a depth model of about 100 MB; the photos stay on your computer.

`salon` should be a room at night with its lamps lit: the site darkens it, then switches the lights on. Set where the lamps are with `lamps` in `src/film.js` (fractions from the left and top of the photo). If a room looks stretched as the camera moves, lower its `FAR` number in `tools/scene.mjs` and run the scene again. `CROP` in the same file trims a photo.

## Change things
| To change | Edit | Then run |
|---|---|---|
| Wording | `index.html` | nothing |
| Colours, type, layout | `styles.css` | nothing |
| Camera moves, focus, colour of each scene | `SCENES` in `src/film.js` | `npm run build` |
| Scroll behaviour, form, length of "Play the film" | `src/app.js` | `npm run build` |

## Fallbacks
Each room is stored in three sizes, all written by `npm run scene`: full size in `assets/film`, a lighter one for phones in `assets/film/phone`, and a small preview in `assets/film/small` that shows while the sharp one loads. Upload all three folders. Resolution drops automatically on slower graphics chips. Visitors who prefer reduced motion get cuts between still scenes. Without WebGL 2 the page shows one still with all the content.

## Not used by the site
`photos/`, `src/`, `tools/`, `original/` (your first prototype) `version-2-3d/` (the computer-modelled house) and `version-3-garden-house/` (the timber house in daylight) do not need uploading.

Typeface: Anek Latin by Ek Type (SIL Open Font License, `assets/fonts/OFL.txt`).
