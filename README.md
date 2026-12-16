# Shrikara SFX website

Premium wedding and event special effects, based in Indore. Instagram: [@shrikara_sfx](https://www.instagram.com/shrikara_sfx/)

This is the chosen **Cinematic Plus** design: black satin and gold, Bodoni Moda headlines, and a full motion layer: a fireworks show in the hero (different on every visit) and a pinned services story. The earlier Classic and Cinematic versions remain in this repository's git history.

A one-page site for Shrikara SFX in the "Midnight Aurum" design: black satin, gold, Bodoni Moda headlines.
It's built with plain HTML, CSS and JavaScript. It needs no libraries, no build step and no server code.

## Project structure

```
shrikara-sfx/
├── index.html              All page content (sections, text, gallery)
├── css/styles.css          Design tokens (colours, fonts, spacing) and all styles
├── js/config.js            ← Settings you are most likely to change
├── js/main.js              Navigation, sparks, effect illustrations, gallery, reveals
├── js/enquiry.js           Enquiry form → WhatsApp message
└── assets/
    ├── img/                Logo and satin background images
    └── work/               Put your event photos and videos here
```

## Deploy (Vercel)

The site is connected to Vercel: every push to `main` goes live automatically. It's plain HTML, CSS and JavaScript, so there's no build step (Framework Preset: Other).
`vercel.json` adds trailing-slash routing and caching for images, CSS and JS.

To preview locally, open `index.html` in a browser.

## Updating CSS or JavaScript

`index.html` loads its CSS and JS with a version tag, e.g. `js/main.js?v=20261216`. When you change one of those files, change the number (today's date works) so every visitor's browser fetches the new file straight away.

## Common changes (`js/config.js`)

| What | How |
|---|---|
| Who receives enquiries | `contacts` has one entry (Deep Mandloi), so every enquiry goes to him. Add a second entry and the form lets customers choose. |
| Show a live Google Map | On Google Maps, open the office, then Share → Embed a map → Copy HTML. Paste only the `src="..."` value into `mapEmbedSrc`. |
| Add a budget question | Fill `budgetRanges`, e.g. `["Under ₹25,000", "₹25,000 – ₹50,000"]`. Leave it empty to hide the field. |
| Business name | `brandName` is used in the WhatsApp message. The name also appears in `index.html`: search for "Shrikara SFX". |

## Adding your photos and videos

Real photos make the biggest difference. Use JPG or WebP images, about 1600px on the long side and under 400 KB each.

**Gallery ("Selected moments")**: in `index.html`, find a gallery item:

```html
<li class="frame"><div class="frame-media placeholder"><span>Photo coming soon<br>Cold pyro entry</span></div><p class="frame-cap">Weddings</p></li>
```

For a photo, change it to:

```html
<li class="frame"><div class="frame-media"><img src="assets/work/cold-pyro-entry.jpg" alt="Couple entry with cold pyro fountains" loading="lazy" width="800" height="1000"></div><p class="frame-cap">Weddings</p></li>
```

For a video, use a poster image and the video file:

```html
<li class="frame"><button class="frame-media" data-video="assets/work/sangeet.mp4" aria-label="Play video: sangeet sparkular entry"><img src="assets/work/sangeet-poster.jpg" alt="" loading="lazy" width="800" height="1000"></button><p class="frame-cap">Weddings</p></li>
```

Visitors click or tap a photo or video to open it full size. Gallery frames are 4:5 (portrait). The count ("01 / 08") updates by itself.

**Effects panel**: the gold animations are illustrations. To show a real photo for an effect, add `data-photo` to that effect's `<li>`:

```html
<li class="effect" data-effect="pyro" data-photo="assets/work/cold-pyro.jpg">
```

**Weddings feature (Occasions)**: replace the placeholder `<div class="occasion-media frame-media placeholder">…</div>` with
`<div class="occasion-media frame-media"><img src="assets/work/wedding.jpg" alt="…" loading="lazy" width="1200" height="900"></div>`.

**Logo**: `assets/img/logo.png` is cropped from the Instagram screenshot and is low resolution. Replace it with the original file, keeping the same name. A square PNG at least 400×400 works best.

**Hero background**: `assets/img/satin-hero.jpg` (desktop) and `satin-hero-mobile.jpg` (phone) are generated satin and gold-leaf textures, not photos.

## Content to review before launch

- **About text** (in `index.html`): the client's own copy.
- **Name spelling**: the site uses "Shrikara SFX", matching the logo and Instagram.
- **Service descriptions**: written to describe each effect without technical or safety claims. Adjust them to how you describe your work.

## How the enquiry form works

1. The visitor fills in their name, number, event type, city, optional date, effects and notes, and chooses who to contact.
2. The form checks each field (including a 10-digit Indian mobile number) and shows clear errors.
3. It builds a readable message containing only the answers given, and opens `https://wa.me/91XXXXXXXXXX?text=…`.
4. WhatsApp opens with the message written out. **The visitor must tap Send.** The site never claims the enquiry was delivered.
5. Answers are kept only in that browser tab (sessionStorage), so they survive going back. Nothing is sent to any server.

"Enquire for this" and "Plan a wedding" links pre-fill the matching effect or event type.

## Customer reviews (Firebase, free plan)

Reviews are written by real people signed in with their Google account (one review per account).
Every new review is saved as **pending** and only shows on the website after you approve it on
`/admin`. The Reviews section stays hidden until the steps below are done.

1. Go to https://console.firebase.google.com → **Add project** (Google Analytics not needed).
2. **Build → Authentication → Get started → Sign-in method → Google → Enable** (pick a support email) → Save.
3. **Authentication → Settings → Authorized domains → Add domain**: `shrikara-sfx.vercel.app`
   (and the client's own domain later, if one is connected).
4. **Build → Firestore Database → Create database** → Production mode → location `asia-south1 (Mumbai)`.
5. **Firestore → Rules**: paste the contents of `firestore.rules`, replace `ADMIN_EMAIL@gmail.com`
   with the Gmail that will approve reviews, then **Publish**.
6. **Project settings (gear) → Your apps → Web (</>)** → register the app → copy `apiKey`,
   `authDomain`, `projectId` and `appId` into `reviews.firebase` in `js/config.js`, and put the same
   approver Gmail in `reviews.adminEmails`. (These Firebase web keys are meant to be public; the
   rules in step 5 are what protect the data.)
7. Bump the `?v=` tags, push, and open `https://shrikara-sfx.vercel.app/admin` to approve, hide or delete reviews.

Notes: names and review text are shown as plain text; the stars, average and count are worked out
from approved reviews only; with 3 or more approved reviews the cards loop endlessly and pause on
hover (or touch on phones); visitors who prefer reduced motion get a plain scrolling row instead.

## Accessibility and performance notes

- Keyboard: there's a skip link and visible focus. Effects respond to arrow keys and the gallery to arrow keys or buttons. The menu closes with Esc.
- Reduced motion: if the visitor's device asks for less motion, sparks, reveals and the cursor glow are turned off and everything shows straight away.
- If JavaScript fails to load, all content still shows.
- The hero image is preloaded. Other images should use `loading="lazy"`. The page is about 0.4 MB before your own photos.
- After publishing, check real speed with https://pagespeed.web.dev.

## Tested

Tested in Chromium at desktop (1440px) and phone (390px) sizes:
- layout, with no sideways scrolling on phones
- mobile menu
- effects list, using mouse, keyboard and tap
- gallery buttons and count
- form errors and focus
- phone-number check
- pre-fill links
- WhatsApp link and message text
- saved draft
- reduced motion
- JavaScript turned off

Still to check on real devices:
- WhatsApp opening the app on Android and iPhone
- Safari and Firefox
- the live Google Map, once its code is added

## Motion layer (this version only)

Two extra files add all of the motion. They use no libraries, so the site loads nothing extra:

- `css/motion.css` (about 11 KB)
- `js/motion.js` (about 15 KB, roughly 7 KB for both files once compressed by the host)

| Section | What it does | Desktop | Phone |
|---|---|---|---|
| Hero | The logo appears, the headline rises word by word, then about 10 fireworks (6 on phones) play over ~10 seconds, different on every visit. Each has a random distance: far ones are smaller and softer, near ones bigger and brighter. They spread across the whole sky (above, beside and below the text, not just the edges) and keep clear of the lines of text, buttons and menu. Every phase is eased: the rocket slows as it climbs, the burst blooms out, hangs, droops and fades. Real colours: red, green, blue, purple, pink, orange, cyan, gold, silver, including two-tone and colour-changing bursts. | ✓ | ✓ |
| Scrolling | Smooth scrolling: mouse-wheel and trackpad scrolling eases instead of jumping, and menu and button links glide to their section. Keyboard, scrollbar and text boxes work as normal. | ✓ | Native touch scrolling |
| Headlines | Section titles appear word by word | ✓ | ✓ |
| Dividers | Thin gold lines draw in. Only the last one, before the closing call to action, has the diamond ornament. | ✓ | ✓ |
| Services | **Pinned story.** The section stays in place while scrolling steps through all 8 effects with a counter and progress bar. | ✓ | Tap-to-open list |
| Weddings image | Unmasks, then moves slightly as you scroll | ✓ | Unmask only |
| Our Work | A label slides up on hover, and the cursor shows "Drag" or "View" | ✓ | Labels always shown on real photos |
| Buttons | Gold buttons drift slightly towards the mouse | ✓ | Off |
| Form | A gold underline draws on the active field, errors slide in, and the WhatsApp button fills when pressed | ✓ | ✓ |
| Location | A dashed route line draws to the Indore pin | ✓ | ✓ |

- **Reduced motion:** visitors who turn on "reduce motion" on their device get the calm version, with no animation and everything shown at once.
- **If a script fails:** everything shows anyway.

**Gallery labels:** each frame shows a label on hover. Labels are built from the placeholder text for now. For real photos, add your own label to the item:
`<li class="frame" data-label="Cold pyro entry · Wedding, Indore">`

**Turning motion off:** delete these two lines from `index.html`:

```html
<link rel="stylesheet" href="css/motion.css">
<script src="js/motion.js" defer></script>
```

**Weddings image:** in this version, the image goes inside `<div class="par">`:

```html
<div class="occasion-media frame-media" data-mask-reveal><div class="par"><img src="assets/work/wedding.jpg" alt="…" width="1200" height="900"></div></div>
```

## Before the public launch

- Remove `<meta name="robots" content="noindex, nofollow">` from `index.html` so Google can list the site. It's there while the site is a client preview.
- Replace `assets/img/logo.png` with the original high-resolution logo.
- Add real event photos and videos (see "Adding your photos and videos").
- Confirm in `js/config.js`: booking contacts, map embed code and budget ranges.
- Connect the custom domain in Vercel under Settings → Domains.
