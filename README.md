# Deco My Tree 🎄

A free online Christmas tree your friends decorate with wishes — a working clone of
[decomytree.net](http://decomytree.net) with original artwork, a real 3D tree, and a full
suite of Christmas side-tools.

**Made with ♥ by Arnav Malhotra**

Plant a tree → share one link → friends hang ornaments with wishes → everything opens **Dec 25**.

## Run it

```bash
cd deco-my-tree
npm install        # express (+ serverless-http for Netlify)
node server.js     # → http://localhost:3000
```

Data is stored locally in `data/db.json` (created on first save).

**Deploy free:** start with **`GET-LIVE.md`** — complete step-by-step guide (Render).
Netlify is also supported (`netlify.toml` included). Both use a free Upstash Redis database so
trees survive restarts. Set `SITE_URL` when deploying so
share pages emit correct Open Graph URLs: `SITE_URL=https://yourdomain.com node server.js`.

## Design: Winter Night (dark) + Frosted Daylight (light)

- **Dark "Winter Night" is the default**: deep pine gradients, gold and mint accents, glowing snow.
- A **theme toggle** in every header flips to "Frosted Daylight"; the choice is remembered in
  `localStorage` and the 3D scene re-tunes its materials for each theme.
- The whole UI is a custom design system in `public/css/app.css` (CSS variables, no external fonts
  or assets — the site works fully offline).

## Pages

| Page | Route | What it does |
|---|---|---|
| Home | `/` | Hero with a **live interactive 3D tree**, features, all 20 ornaments, sealed-letter demo, "More Christmas fun" grid, leaderboard, FAQ |
| Create | `/create` | Name + note, **8 tree styles**, **6 toppers**, live preview, share screen (copy, WhatsApp, Telegram, X) |
| Tree | `/t/:code` | Server-rendered share page with OG tags; **3D tree** and a "View ornaments" 2D mode; friends hang one wish each |
| Leaderboard | `/top` | Trees ranked by wishes received |
| My trees / Account | `/me` | Trees saved on this device, display name, emoji avatar |
| My favorites | `/favorites` | Trees you starred (☆ button on any tree page) |
| Advent Calendar | `/advent` | **24 doors**, one small kindness a day, unlock by date, personal notes saved locally |
| Christmas Wish List | `/wishlist` | Write up to 12 wishes → get a shareable link friends can quietly claim (`/w/:code`) |
| Secret Santa | `/santa` | Add a group, draw a fair derangement, each person gets a **private reveal link** (`/santa/s/:code`) |
| AI Gesture Tree | `/gesture` | A 3D tree that responds to hand movement via the camera — processed **entirely on-device** |
| Send a gift | `/gifts` | Pick a gift, write a note, get an **unwrappable gift link** (`/g/:code`) |
| Feedback | `/feedback` | Idea / Bug / Love messages stored server-side |

## The menu

A slide-in drawer (menu icon, top-right) mirrors the classic layout:
**My trees · My account · My favorites · Enter a tree code** — then
**More Christmas fun**: Advent Calendar, Christmas Wish List, Secret Santa,
AI Gesture Christmas Tree, Send a gift, Leaderboard — then **Language** (8 languages) and
**Feedback**, with the *Made with ♥ by Arnav Malhotra* credit pinned at the bottom.

## The 3D tree (`public/js/gl3d.js`)

A ~500-line dependency-free WebGL engine (no three.js, no CDN):

- Real geometry: 7 tapered tree tiers with skirted edges, trunk, snowy mound.
- **~15 ornament shapes** built procedurally (baubles, bells, snowman, santa, reindeer, penguin,
  gift, cocoa, rocking horse…), instanced around the cone so they sit *on* the branches.
- 6 toppers as extruded stars, bells, bows, crowns and snowflakes.
- Twinkle lights with soft tinted glow, drifting snow particles, and a starfield backdrop.
- **Orbit controls**: drag to spin, wheel to zoom, double-click to reset; gentle auto-rotate that
  pauses while you interact.
- Respects `prefers-reduced-motion`, pauses off-screen, and **falls back to the SVG tree** if WebGL
  is unavailable.

## The sealed-wish rules (enforced by the API)

- A wish is **sealed** until Dec 25 — visitors see *who* sent it and *which ornament*, never the text.
- The **writer** can always re-read their own wish. The **tree owner** (device token in
  `localStorage`) can read wishes that are waiting for their approval, and every wish once the
  tree opens. Everyone else gets a 403 with a sealed state.
- "Hide my name" makes a wish anonymous to everyone, including the owner.
- "Let others read it" marks a wish public; enforced on opening day.
- One wish per friend per tree; 12 ornaments per page in the 2D view.
- A tree can be **private** (visitors type a passcode), **paused**, capped at a number of wishes,
  set to **approve** each wish before it appears, and can hide sender names or the wish count
  from visitors. See "Owner controls" below.

There's also a **"Demo: peek inside"** button on sealed wishes so you can preview opening day
before Dec 25 — remove it from `tree-page.js` if you want a fully locked experience.

## API summary

```
POST   /api/trees                       { name, owner, note, style, topper } → { code }
GET    /api/trees/:code                 → { tree, wishes[] }   (403 + locked on a private tree)
PATCH  /api/trees/:code                 { style, topper, name }
POST   /api/trees/:code/wishes          { message, ornament, from, anonymous, public }
GET    /api/trees/:code/wishes/:id      (403 + sealed unless writer/owner)
GET    /api/top                         leaderboard (public trees only)
GET    /api/stats                       { trees, wishes }

PATCH  /api/trees/:code/settings       owner { passcode, paused, maxWishes, hideNames, hideCount, approve }
POST   /api/trees/:code/unlock         { passcode } → { access, private }
POST   /api/trees/:code/wishes/:id/approve    owner
DELETE /api/trees/:code/wishes/:id     owner or sender
POST   /api/trees/:code/wishes/:id/report     { reason, details }
GET    /api/trees/:code/export         owner → tree, settings and wishes as JSON
DELETE /api/trees/:code                owner
GET    /api/admin/reports              admin
DELETE /api/admin/reports/:id          admin
DELETE /api/admin/trees/:code/wishes/:id  admin

POST   /api/santa                       { giver, receiver } → { code }
GET    /api/santa/:code                 → { giver, receiver }
POST   /api/wishlists                   { owner, items[] } → { code }
GET    /api/wishlists/:code
POST   /api/wishlists/:code/claim       { index }
POST   /api/gifts                       { to, from, note, gift } → { code }
GET    /api/gifts/:code
POST   /api/feedback                    { name, email, kind, message }
```

## Structure

```
server.js                 Express API + JSON store + server-rendered tree & santa pages
public/
  index.html  create.html  top.html  me.html  favorites.html
  advent.html wishlist.html wishlist-friend.html santa.html
  gesture.html gifts.html gift.html feedback.html
  css/app.css             Design system: Winter Night + Frosted Daylight themes
  js/
    gl3d.js               Dependency-free WebGL engine + orbit controls
    tree-art.js           SVG kit: 8 palettes, 6 toppers, 20 ornaments
    app.js                Theme, drawer menu, modals, icons, snow, API client, pickers
    chrome.js             Shared header + footer with the credit
    home.js create.js tree-page.js top? (inline)
    advent.js wishlist.js wishlist-friend.js santa.js gesture.js gifts.js gift.js
    me.js favorites.js feedback.js
  img/favicon.svg
```

All artwork is drawn in code (SVG + WebGL geometry), so the site works fully offline with no image
requests. The leaderboard is seeded with demo trees so the board isn't empty; delete `data/db.json`
for a clean slate.

### Background music in the admin panel

Open `/admin`, unlock it with `ADMIN_TOKEN`, and use **Background music** to upload or replace an MP3 (up to 7 MB), adjust its volume and looping, preview it, or remove it to restore the original generated tune. Visitors start playback with the music button; changes take effect on their next page load. Only upload audio you have permission to distribute. The MP3 is separate from the tree JSON backup, so keep your own copy.

Music uses Upstash Redis when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or the corresponding `KV_REST_API_*` variables) are configured. Otherwise it is saved to `data/music.json`. Render's local filesystem is ephemeral, so configure Upstash for music to survive restarts and redeploys. Uploads count toward your Redis storage and request limits.

### Hand-controlled tree

On `/gesture`, visitors can start their camera and use an open hand to turn and tilt, pinch to zoom, a fist for a visual burst, a peace sign to add an ornament, or a thumbs up to reset the view. Hold the last three gestures briefly to avoid accidental activation. The sensitivity slider defaults to gentle. The tree spins slowly while idle, pauses during a gesture or drag, and respects reduced-motion preferences. The burst is visual only; it does not remove ornaments. Dragging and buttons remain available.

The hand-tracking runtime and model are served from the `@mediapipe/hands` npm dependency when installed on the Node server (including Render); camera frames are processed in the browser. The first use downloads the model. If hand tracking cannot load, the page falls back to basic motion control. Camera access requires HTTPS and permission; WebGL is required for the interactive 3D view.

### Mobile use

The site adapts its navigation, forms, tree pages and creation wizard to smaller screens. On touch devices, drag a 3D tree to turn it and use two fingers to pinch-zoom; scroll the page outside the tree. Camera gestures require browser permission and an HTTPS connection on mobile too.

### Wishbough identity and wish inspiration

Wishbough has its own visual identity and optional writing prompts in the wish composer. Prompts are displayed locally as inspiration; cycling through them never replaces the visitor's draft or sends it anywhere. Existing trees, wish data, links and browser storage keys are unchanged by the rebrand.

### Occasions and scheduled openings

When creating a new tree, choose an occasion and an opening date. Scheduled wishes open at **00:00 UTC** on that date (which can fall on the previous evening in some time zones). The date is fixed when the tree is created; choose today for an immediately open tree. A countdown and downloadable calendar event are shown before opening, and the owner can then open available wishes one by one. The writer can still read their own wish before the opening; other private wishes remain restricted to their writer and the owner after opening. An admin can override the schedule. The calendar file must be imported into a calendar app; it is not a push notification.

Existing trees keep their earlier opening and owner-access behavior. Trees created by older API clients without an opening date also use the legacy behavior. Scheduled trees do not unlock through the public early-open endpoint or the legacy wish-count threshold. The old Christmas-only reminder card is not shown for scheduled trees.

### Tree personalization

The creation wizard lets owners choose a background, a cat, dog, owl or reindeer companion, and an optional public dedication. These choices are saved with the tree and shown to visitors in both 3D and illustration view. The creating device can change them using **Redecorate**. For safety, changes to a tree with an owner token require that token; legacy trees without one cannot change the new personalization settings. As with other tree data on Render, Upstash must be configured to keep these settings across restarts and redeploys.

### Owner controls: privacy, moderation and data

The browser that creates a tree owns it. **Manage tree** on the tree page opens one panel with everything the owner can change:

- **Privacy & access** — make the tree private. Visitors then see a lock screen and must type the passcode (4–40 characters); the tree is not listed on the leaderboard and its wishes are not sent to the page until the passcode is accepted. The passcode is never part of the link. Unlocking is remembered on that browser until the passcode changes, and repeated wrong guesses are rate-limited.
- **Contributions** — pause new wishes, require approval (each new wish waits in **Review wishes** until the owner approves or rejects it), and cap the total number of wishes (0 means no limit).
- **What visitors see** — hide sender names from other visitors, and hide the wish count (the page then shows "Wishes" instead of a number).
- **Your data** — download the tree, its settings and its wishes as JSON, or download a plain-text keepsake book. Sealed wishes are listed without their text, and photo, voice and video attachments are not included.
- **Delete this tree** — removes the tree, its wishes, attachments and reports after typing `DELETE`.

The owner or the sender can delete a single wish from its dialog. Anyone else can **Report a problem** on a wish, including a sealed one they cannot read; reports (reason plus an optional note) appear in the admin console, where they can be dismissed or the wish deleted.

These controls still rely on the device token in `localStorage`: there are no accounts, so losing the browser that created a tree means losing owner access, and a private tree's passcode should be shared separately from its link.

### Private wish replies

After a tree opens, its owner can add, edit or remove a reaction and a short reply to each wish. The reply is private to the owner and the wish's sender, even when the wish itself is public. Both need to use the same browser/device identity used to create the tree or send the wish; there are no accounts or reply notifications. Senders can return to the tree link and open their own wish to check for a reply. Replies are stored with tree data, so Render requires the existing Upstash configuration for persistence.

### Photo wishes

After hanging a wish, the sender can reopen it on the same browser and device and add, replace or remove one JPEG, PNG or WebP photo (up to 1 MB). Photo access follows the wish's privacy and opening rules: the sender can view it; the owner can view it when the wish is available to them; and other visitors can view it after opening only if the sender marked the wish public. Photo uploads can include location or other metadata; upload only content you have permission to share. Tree deletion removes its photos.

On Render (or serverless hosting), uploads require the existing Upstash Redis environment variables; the app refuses uploads without them to prevent silent loss on restart. Local development uses ignored files under `data/wish-photos`. Photos count toward Upstash storage, request and bandwidth limits and may incur charges depending on the plan. The admin JSON backup does **not** contain the separately stored photos, so retain your own copies. Video wishes are described below.


### Voice wishes

A sender can reopen their wish on the same browser/device to record a voice message (up to 30 seconds) or select a WebM, Ogg, MP3, M4A or WAV file (up to 2 MB). Recording requires microphone permission and a secure HTTPS context; file upload is an alternative where recording is unavailable. The clip is uploaded only after pressing Save. Browser support for audio formats varies, and uploaded files are limited by size rather than duration. Only share recordings with the consent of everyone recorded.

Voice wishes follow the same opening and privacy rules as their wish: public wishes allow anyone to listen after opening. The sender can replace or remove the clip, and deleting the tree deletes its clips. On Render or serverless hosting, Upstash is required; locally, clips are stored separately under ignored `data/wish-voices`. These clips count toward storage, bandwidth and request quotas and are **not** included in the admin JSON backup. Keep your own copies.

### Invite friends

Use **Invite friends** on a tree to edit an invitation, share through the device's share sheet where supported, or copy the invitation or link. If automatic copying is blocked, the message and link can be selected manually. The invitation contains the tree name, opening status and public tree link, not wish contents or device tokens. Anyone with the link can visit the tree; existing wish privacy and opening rules still apply. The app does not send invitations or track delivery.

### Keyboard access to tree wishes

The wish list uses keyboard-operable buttons as an alternative to selecting ornaments in the 3D or illustration views. Tree-page dialogs move focus inside, keep Tab and Shift+Tab within the dialog, close with Escape, and return focus to the opener when possible. Dialog animation follows the reduced-motion preference. Use the 3D view controls to turn, tilt, zoom and reset with a keyboard or pointer, without a camera; they are hidden in illustration mode or when WebGL is unavailable. These changes do not replace assistive-technology testing.


### Accessible 3D view controls

The tree page and gesture demo provide buttons to turn, tilt, zoom and reset the 3D view. Tab to a control and activate it with Enter or Space; the controls also work with touch and mouse. They do not require the camera, preserve the existing gesture and drag controls, and are hidden if WebGL is unavailable. The wish list remains available for opening ornaments without interacting with the 3D canvas.

### Optional wish drafts

In the wish composer, **Save draft on this device** explicitly stores the message, name, ornament and privacy choices in this browser's local storage, separately for each tree. Nothing is saved automatically or sent to the tree until the wish is submitted. Restore or discard a saved draft using the buttons in the composer; discarding does not erase writing currently in the form. A successful submission attempts to remove the saved draft. Clearing browser storage also removes drafts, and blocked or full storage prevents saving. Drafts are not encrypted: anyone with access to this browser or its local storage may be able to read them, so avoid saving sensitive text on shared devices.

### Find wishes

Use the sender search, availability filter and ordering controls above the wish list to navigate larger trees. Search uses only the sender labels already displayed on the page (anonymous senders remain anonymous; your own wish is labeled “You”). “Available to me” follows your current permissions, including opening rules; it does not unlock wishes. The controls filter the list in your browser and do not alter the 3D tree or the stored order. No search is sent to the server.

### Occasion-specific writing inspiration

The wish composer suggests a prompt collection matching the tree's occasion, with optional collections for birthdays, anniversaries, graduations, friendship, Christmas, other celebrations and everyday wishes. Visitors can switch collections and cycle through questions. Prompts are optional, run locally, and never insert or replace text in a wish.

### Preview a wish

Before hanging a wish, use **Preview wish** to review the ornament, displayed sender name, message and visibility. The preview stays in the browser, updates as you edit and does not save or send the wish. Public wishes can be read by other visitors after opening; private wishes cannot. The sender and tree owner's access follows the existing opening rules. Photos, voice messages and videos attached later inherit the wish's visibility.


### Video wishes

After hanging a wish, its sender can add, replace or remove one MP4 or WebM file up to 3 MB from the same browser/device. This is file upload only; there is no in-app video recording, transcoding or duration limit. Browsers support different codecs, so a clip may not play everywhere. No captions are generated; consider providing a transcript in the written wish. Only upload recordings with the consent of everyone involved.

Access follows the wish's opening and privacy rules: anyone may view a public wish's video after opening. The tree owner and sender can access it according to their existing wish permissions. Deleting a tree deletes its videos. On Render or serverless hosting, uploads require Upstash; local files are stored under ignored `data/wish-videos`. Videos count toward Upstash storage, request and bandwidth quotas, and are not part of the admin JSON backup. Keep your own copies.

### Written media transcripts

A wish sender can add, edit or clear an optional written transcript or description (up to 2,000 characters) from the same browser/device. This can help make a voice or video wish accessible without relying on playback. It is manually written, not synchronized captions or automatic transcription, and it follows the wish's privacy and opening rules. The transcript is stored with the wish, remains if media is replaced or removed, and is included in the admin tree-data backup; clear the field and save to delete it. On Render, persistent tree data requires Upstash.

### Text keepsakes

When a wish is available to read, its viewer can download a plain-text keepsake containing the sender label and wish text; a media transcript can optionally be included. The download is assembled in the browser from that already-readable wish. It does not include photos, video, audio, private owner replies, device tokens or other wishes, and does not change who can view the wish online. A downloaded file can be read by anyone with access to it, so store and share it carefully. Downloading one wish is not a complete backup of a tree or its attachments.

### Wish constellation

On a tree page, choose **Wish constellation** to see wishes as connected stars. Select a star to open the same wish viewer and apply the same privacy and opening rules; the sky shows only the sender labels already visible in the wish list, never sealed message text. Stars are keyboard-operable buttons, the sky is static, and trees with more than twelve wishes use page controls. It does not change the tree, wish order or storage.

### Optional Render health-check scheduler

A GitHub Actions workflow can visit `/api/health` roughly every 15 minutes to reduce idle cold starts. To enable it:

1. Merge the workflow into the repository's **default branch**; GitHub only runs scheduled workflows from that branch.
2. In GitHub, open **Settings → Secrets and variables → Actions → Variables**, create the repository variable `RENDER_SITE_URL`, and set it to your site's root address, for example `https://your-app.onrender.com` (no trailing path, query, credentials, or `/api/health`). Use your actual Render address, not the example.
3. Ensure Actions are enabled. Under **Actions → Render health check**, use **Run workflow** to test it and inspect the result. Scheduled runs require Actions to remain enabled. A missing or invalid variable makes the check fail.

The check sends a GET request to the public health endpoint only; it does not use your admin token. GitHub scheduled jobs may start late or be skipped during load and may be disabled after extended repository inactivity. Since Render's free service can spin down after about 15 minutes of inactivity, a 15-minute schedule is not a guarantee against cold starts. An always-on paid Render instance is the more reliable option.

Keeping a free instance awake uses Render's free instance-hour allowance more quickly, shared with other free services, and GitHub Actions usage is subject to GitHub's current limits and billing rules. Check both providers' current quotas; deployment and storage still require the usual configuration (including Upstash for durable data). This workflow is not an uptime guarantee or a replacement for monitoring.
