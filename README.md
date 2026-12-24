# Modern Brief Interiors

A one-page site that is a walk through a house. It opens with the company name on a pair of doors, which then swing open onto the house. From there it plays on by itself, like a film, from the garden through every room. Scrolling moves the visitor ahead or back, the cursor (or a sideways swipe) looks around, and there is a Pause button. It ends at a form that sends you the visitor's brief.

## Open it
Double-click `index.html`, or upload `index.html`, `styles.css`, `src` and `assets` to any static host. There is nothing to build and nothing is loaded from other websites.

## Replace before launch
- **The house in the film is not your project.** It is stock footage of one real home by Kindel Media on Pexels (videos 7578540 to 7578555), lightly colour-corrected. The two wardrobe shots are camera moves over Pexels photos 39733041 and 11701120.
- **Projects**: the photos in `assets/projects/` are stock, and the three names and locations are placeholders.
- **Email address**: `hello@modernbriefinteriors.com` appears in `index.html` and `src/app.js`. The form opens the visitor's email app; there is no server behind it.

## Use a film of your own home
1. Film a slow, steady walk (a phone on a gimbal is enough) and edit it into one video without sound.
2. Export it as H.264 MP4 with a keyframe every 15 frames (every 6, without B-frames, for the phone film), so scrolling stays smooth. Save a wide version as `assets/walk.mp4` (1920 x 1080) and an upright one as `assets/walk-phone.mp4` (810 x 1620). Save a 1280 x 720 copy of the wide one as `assets/walk-light.mp4`. All three must have the same timing.
3. In `src/app.js`, set `ROOMS` to the second at which each room begins, and `LENGTH` to the length of the film.
4. Save a still from the opening as `assets/poster.jpg`.

## Change things
| To change | Edit |
|---|---|
| Wording, order and length of each room (`--len`) | `index.html` |
| Colours, type, layout | `styles.css` |
| Playback, sway, form | `src/app.js` |

## Fallbacks
Phones get the upright film. Slow connections and computers that drop frames are switched to the lighter film by themselves. A click or key press skips the opening. Visitors who prefer reduced motion see one still view per room. If the film cannot play, the page shows a still of the house with all the content.
