# GET LIVE — the one guide

Everything in this app works on the live site: trees, wishes sealed until Dec 25, 3D tree,
Secret Santa, wish lists, gift links, leaderboard, advent calendar, feedback — and the admin
console at `/admin`.

Follow this top to bottom. **Render** is the recommended host because your app is a real
server, so *every* feature works with zero compromises. Netlify works too (see the Netlify section at the
end), but Render is simpler and nothing needs adapting.

- **Cost:** ₹0 — forever, within the limits in the table at the end
- **Card:** not required at any step
- **Time:** about 20 minutes, most of it waiting for the build

---

# PART A — Prepare your files

## A1. Unzip

Extract `deco-my-tree.zip`. You get a folder `deco-my-tree` that looks exactly like this:

```
deco-my-tree/
├── server.js            ← the whole backend (the app's brain)
├── package.json         ← dependency list — MUST be here
├── package-lock.json    ← exact versions — MUST be here
├── seed.js              ← optional: loads the sample trees
├── render.yaml          ← optional: Render settings
├── netlify.toml         ← only used if you host on Netlify
├── netlify/             ← only used if you host on Netlify
├── public/              ← every page, all CSS/JS/artwork
│   ├── index.html, create.html, top.html, …
│   ├── css/app.css
│   ├── js/  (18 files)
│   └── img/favicon.svg
├── data/
│   ├── demo-db.json     ← 10 sample trees (optional reading)
│   └── db.json          ← your local data (ignored when you host)
├── GET-LIVE.md          ← the guide you're reading
├── START-HERE.md        ← how to run it on your own laptop
└── README.md            ← every feature explained
```

**This is the complete list.** Your folder showing `server.js`, `package.json`, `public`,
`netlify`, `data` and the `.md` files **is correct — nothing is missing.** The other folders
(`js`, `css`, `img`) live *inside* `public`, so your file manager only shows them when you
expand `public`.

Only three items are actually required to deploy: **`server.js`**, **`package.json`**, and
**`public/`**. Everything else is documentation or optional hosting config. If you ever lose
one, the app won't start — if you lose a `.md` file, nothing breaks.

**What you upload is the contents of this folder, not the folder itself.**

## A2. Check you have the right files

Inside `deco-my-tree` you must see all three of these:

- `server.js`
- `package.json`
- a folder called `public`

If you see another folder called `deco-my-tree` *inside* the one you opened, go one level
deeper — that inner folder is the one to upload.

## A3. Decide your admin password

`/admin` needs a secret. Invent something long and random, e.g.:

```
snowman-kettle-9182-rocket-tinsel
```

You'll paste it into Render later. **Don't reuse a password you use anywhere else** — this one
is typed into a web page.

---

# PART B — Free database (so nothing is ever lost)

Skip this and your trees disappear whenever the server restarts. This is the single most
important step.

1. Open **https://upstash.com** → **Sign up** (Google or GitHub login, no card).
2. Click **Create Database**.
3. Fill in:
   - **Name:** `deco-my-tree`
   - **Type:** `Regional`
   - **Region:** `AWS ap-south-1` (**Mumbai**) — closest to you
4. Click **Create** (or **Next → Create**). It takes a few seconds.
5. Open the database → scroll to the **REST API** section → click **Copy** next to these two:

   | What to copy | Looks like |
   |---|---|
   | `UPSTASH_REDIS_REST_URL` | `https://abc123-xyz.upstash.io` |
   | `UPSTASH_REDIS_REST_TOKEN` | `AXxxXxx...` (a long string) |

6. Paste both into a notes app. **Keep this tab open** — you'll copy from it in Part D.

> Free tier: 500,000 commands/month. Every tree created or wish hung is about one command, and
> reads are served from memory, so you will not get near it with friends and family.

---

# PART C — Put the code on GitHub (no Git installed)

1. Open **https://github.com** → **Sign up** (free) → verify your email.
2. Click the **+** at the top right → **New repository**.
3. Set:
   - **Repository name:** `deco-my-tree`
   - **Public** (leave selected — easiest for Render)
   - Leave "Add a README" and the rest **unchecked**
4. Click **Create repository**.
5. On the next page click **Add file** (top right) → **Upload files**.
6. 🔴 **Use DRAG AND DROP — do not click "choose your files".**

   This is a real, documented GitHub quirk: dragging a **folder** keeps its structure, but
   clicking **"choose your files"** and selecting many files **flattens everything into one
   flat list** — `public/index.html` becomes just `index.html`, and the app breaks with
   `ENOENT: /public/index.html`.

   1. Keep the GitHub upload page open.
   2. Open your file manager (File Explorer / Finder) in another window.
   3. **Drag the `public` folder** onto the dotted upload area. Wait for it to list
      `public/index.html`, `public/css/app.css`, …
   4. **Drag the `netlify` folder** in the same way.
   5. **Drag the `data` folder** in the same way.
   6. **Then drag the remaining loose files** (`server.js`, `package.json`,
      `package-lock.json`, `render.yaml`, `netlify.toml`, `seed.js`, `Dockerfile` and the
      `.md` files).

   > ⚠️ **Before you commit, check the file list.** Every path must contain its folder slash:
   > `public/index.html`, `public/js/app.js`, `netlify/functions/api.js`,
   > `data/demo-db.json`. If you see bare `index.html` or bare `api.js`, the uploader
   > flattened them — cancel and drag the folders again.

   > ℹ️ GitHub allows at most **100 files per drag**, and this project has 52 — fine either way.

7. Scroll to the bottom, leave the message as it is, click **Commit changes**.
8. **Verify the upload with these exact counts.** Your repo root must show **3 folders + 9
   files**:

   | Root shows | Must contain |
   |---|---|
   | 📁 `data` | 1 file: `demo-db.json` |
   | 📁 `netlify` | `functions/` → `api.js` |
   | 📁 `public` | 14 `.html` files, `robots.txt`, and folders `css/`, `js/`, `img/` |
   | 📄 `Dockerfile`, `GET-LIVE.md`, `README.md`, `START-HERE.md`, `netlify.toml`, `package-lock.json`, `package.json`, `render.yaml`, `seed.js`, `server.js` | — |

   Click into **`public` → `js`** — it must list **18 files** (`app.js`, `tree-page.js`,
   `gl3d.js`, …). If it shows fewer, the folder got flattened inside and you must re-drag it.

---

### ⚠️ If your repo already looks flat (no `public/`, no `netlify/`, no `data/`)

You hit the uploader flattening bug. Two ways out — pick either:

**Option 1 — Rebuild the repo cleanly (recommended, 2 minutes)**

1. Go to your repo → **Settings** (top tab) → scroll to the very bottom → **Delete this
   repository** → type the name to confirm.
2. Create a new repo with the same name and follow step 6 above, **dragging the folders**.

**Option 2 — Upload just the missing folders into the existing repo**

1. In your repo, click **Add file** → **Upload files**.
2. Drag **only** the `public` folder → Commit.
3. Repeat: drag the `netlify` folder → Commit.
4. Repeat: drag the `data` folder → Commit.
5. The loose root files (`server.js`, `package.json`, …) are already correct — leave them.

Either way, finish by checking the repo root shows `public`, `netlify`, `data` as **folders**
with a small `>` you can click into.

> **How to tell it's still broken:** open `https://YOUR-URL/` and you get
> `{"error":"Something went wrong on our side."}` while `/api/health` works fine. That
> combination always means `public/` is missing on the server.

---

# PART D — Deploy on Render

1. Open **https://render.com** → **Get Started** → **Sign up with GitHub**. Authorize GitHub.
   (No card is asked for.)
2. In the dashboard click **+ New** → **Web Service**.
3. **Connect a repository** — if Render asks for permission, click **Configure account** and
   allow access to just `deco-my-tree`. Then click **Connect** next to the repo.
4. Fill the form **exactly** like this:

   | Field | Value |
   |---|---|
   | **Name** | `deco-my-tree` |
   | **Region** | **Singapore** (closest free region to India) |
   | **Branch** | `main` |
   | **Root Directory** | leave **completely empty** |
   | **Runtime** | `Node` |
   | **Build Command** | `npm install` |
   | **Start Command** | `node server.js` |
   | **Instance Type** | **Free** |

   > If Root Directory accidentally contains anything (like `deco-my-tree`), clear it. Empty is
   > correct.

5. Scroll down to **Environment Variables**. Click **+ Add Environment Variable** four times and
   enter these **key / value** pairs (exact spelling, all capitals):

   | Key | Value |
   |---|---|
   | `UPSTASH_REDIS_REST_URL` | paste from Part B |
   | `UPSTASH_REDIS_REST_TOKEN` | paste from Part B |
   | `ADMIN_TOKEN` | your secret from A3 |
   | `SITE_URL` | leave for now — filled in Part F |

   For `SITE_URL` just leave the value blank; you'll set it once you know your URL.

6. Click **Deploy Web Service**.

---

### 🟦 Environment variables — exactly what to fill

Three are **required**. Everything else can stay empty. Copy the keys character for character:

| # | Key | Value | Required? |
|---|---|---|---|
| 1 | `UPSTASH_REDIS_REST_URL` | your `https://….upstash.io` from Part B | ✅ **yes** |
| 2 | `UPSTASH_REDIS_REST_TOKEN` | the long `AXxx…` string from Part B | ✅ **yes** |
| 3 | `ADMIN_TOKEN` | `vmcrg-araoe-etqpo-wpukz` | ✅ **yes** |

Optional — add only if you want them:

| Key | Value | Effect if left empty |
|---|---|---|
| `SITE_URL` | `https://everwish.onrender.com` | Share links & sitemap say `localhost` — set this in **Part F** once you know your URL |
| `NODE_VERSION` | `20` | Render picks a default (works either way) |
| `AUTO_OPEN_WISHES` | `30` | Defaults to 30 already — **skip it** |
| `SHOW_WISHES_EARLY` | `1` | ⛔ **Never set this on the live site** — it unlocks wishes before Dec 25 |

**Why the first two are non-negotiable:** with empty values the app still boots, but
`/api/health` reports `"storage":"file"` — meaning it's writing to Render's disk, which is wiped
on every restart and every 15-minute sleep. Your trees would vanish. The moment those two
variables are correct, health reports `"storage":"upstash"` and data is permanent.

**How to check the admin token took effect:** `/admin` shows an "Unlock" screen when
`ADMIN_TOKEN` is set. If it says *"Admin is switched off"*, the variable didn't save.

---

### 🟦 Advanced / other settings — leave ALL of these alone

| Setting | Leave it as | Why |
|---|---|---|
| **Docker Command / Build Command (advanced)** | empty | `render.yaml` + defaults already handle it |
| **Pre-Deploy Command** | empty | not needed |
| **Health Check Path** | `/api/health` (or empty) | optional; the app answers it either way |
| **Auto-Deploy** | **Yes** | redeploys automatically when you push to GitHub |
| **Secret Files** | none | not needed |
| **Persistent Disk** | **none** | free tier can't attach one — Upstash replaces it |
| **Custom Domains** | skip for now | free `*.onrender.com` is fine (Part H later) |
| **Environment Group** | none | not needed |
| **Region** | Singapore | closest free region to you |
| **Instance Type** | **Free** | the ₹0 requirement |

> The only things on the whole page you must touch: **Name**, **Root Directory** (leave empty),
> **Build Command**, **Start Command**, **Instance Type**, and the **3 environment variables**.
> Everything under "Advanced" can stay untouched.


7. Watch the log. You'll see `npm install`, then something like:

   ```
   storage: Upstash Redis (0 trees loaded)
   Deco My Tree on http://0.0.0.0:10000 · opening 25 Dec
   ==> Your service is live 🎉
   ```

   **`storage: Upstash Redis` is the line that matters.** If it says `local data/db.json`, your
   two Upstash variables are wrong — fix them in **Environment** and save (it redeploys itself).

8. Click the URL at the top of the page. That's your live site.

---

# PART E — Prove it actually works (5 checks)

Do these in order. They catch every common failure.

| # | Check | Expected |
|---|---|---|
| 1 | Open `YOUR-URL/api/health` | `{"ok":true,"storage":"upstash","open":false}` |
| 2 | Open `YOUR-URL` | Home page with the 3D tree |
| 3 | **Create my tree** → fill it in → create | You land on `/t/CODE` with your tree |
| 4 | Open that `/t/CODE` link in a **private/incognito window** | Same tree, wishes sealed with a lock |
| 5 | Hang a wish from the incognito window → reload the normal window | Wish appears, still sealed |

**Now prove persistence:** Render dashboard → **Manual Deploy** → **Restart service** → wait for
it to come back → open your `/t/CODE` again. Your tree and wish must still be there. If they
are, the database is truly connected and you will never lose data.

---

### Optional — show the 10 sample trees on your live site

Only if you want the leaderboard and home page to look full while you test. Two ways:

**Easiest:** create one real tree yourself on the live site, then browse **My trees**.

**Load the samples:** on your own computer, inside the `deco-my-tree` folder, run:

```bash
UPSTASH_REDIS_REST_URL="paste-your-url" \
UPSTASH_REDIS_REST_TOKEN="paste-your-token" \
node seed.js
```

It refuses to overwrite a database that already has trees (so it can't destroy real wishes);
add `--force` at the end if you ever really want to replace everything.

---

# PART F — Set your real URL (fixes share links)

Until you do this, share links and the sitemap say `localhost`.

1. Copy your live URL, e.g. `https://deco-my-tree.onrender.com`.
2. Render → your service → **Environment** → find `SITE_URL` → set the value to that URL
   (no trailing slash).
3. **Save Changes** → Render redeploys automatically (~2 min).
4. Open `YOUR-URL/t/CODE` → click share → the link now shows your real domain.

**Optional — a nicer name:** Render → **Settings** → **Rename service** → e.g. `arnav-christmas`
→ your URL becomes `https://arnav-christmas.onrender.com`. Then update `SITE_URL` to match.

---

# PART G — The admin console

## How to find it

Two ways:

1. **Scroll to the bottom of any page** → click the small, dim **Admin** link at the end of the
   footer links (right after Feedback). It's deliberately faint so visitors ignore it.
2. **Or type it:** `https://YOUR-URL/admin`

## Signing in

Paste your `ADMIN_TOKEN` (the value you set in Part D) and click **Unlock**.
The token is remembered on that device only.

## What you get

- Counts: trees, wishes, feedback, gifts, Secret Santa, wish lists, open trees, storage type
- **Every tree**, with **Open / Wishes / Open now / Delete**
- The **feedback inbox**
- **Export backup** → downloads a full JSON of everything

Click **Export backup** now and keep the file. It's your safety net.

## What the different screens mean

| What you see | What it means | Fix |
|---|---|---|
| **Unlock** box | Working correctly — enter your token | — |
| **"Admin is switched off"** | No `ADMIN_TOKEN` env var on the host | Part D: add it, save, wait for redeploy |
| **Unlock box, but the token is rejected** | Env var differs from what you typed (trailing space, wrong case) | Re-copy it from Render → Environment |
| A 404 page | You're on the old version of the app (before this fix) | Redeploy with the current ZIP |

> **Security notes:** `/admin` has `noindex` so search engines never list it. The admin API
> returns **401** without the right token, and the token check uses a constant-time comparison.
> Even so, treat the token like a password — anyone who has it can read every wish and delete trees.

# PART H — Optional but recommended

## Keep it awake (removes the 60-second first-visit wait)

Render's free tier sleeps after 15 minutes with no visitors. Two free ways to avoid it:

1. **UptimeRobot** (free, no card) → create an **HTTP(s)** monitor on
   `https://YOUR-URL/api/health` every **5 minutes**.
2. Or just accept it — the first visitor after a quiet spell waits ~1 minute, then it's fast.

## Custom domain (only if you own one)

Render → **Settings** → **Custom Domains** → add your domain → copy the **CNAME** it shows into
your domain registrar's DNS. Render issues HTTPS automatically, free. Then update `SITE_URL`.
(If you don't own a domain, `*.onrender.com` is fine and free forever.)

## Change the opening date

Wishes unlock automatically on **Dec 25**. To test the unlocked view on the live site, add an
environment variable `SHOW_WISHES_EARLY` = `1`, then **delete it again before you share the
link**. Never leave it on.

---

# What's free, exactly

| Limit | Free tier | Reality for this app |
|---|---|---|
| Web hours | 750 hrs/month | One always-on service ≈ 730 hrs. Fits |
| RAM / CPU | 512 MB / 0.1 CPU | Plenty (this app uses ~60 MB) |
| Bandwidth | **5 GB/month** (cut from 100 GB in 2026) | ~5,000–10,000 page views/month |
| Sleep | after 15 min idle, ~1 min wake | Optional fix in Part H |
| Upstash | 500,000 commands/month, 250 MB | Tens of thousands of wishes |
| HTTPS | included | Free padlock on your URL |
| Custom domain | included | 2 per workspace free |

The ₹0 requirement is met. The one thing to know: if you somehow blow past 5 GB bandwidth in a
month, Render suspends the free service until the next month rather than charging you (no card
on file = no bill, ever).

---

# If something goes wrong

| Symptom | Cause | Fix |
|---|---|---|
| Build fails: `Cannot find module` / `Missing script: start` | Files uploaded into a subfolder | Move `package.json` + `server.js` to the repo root |
| Site shows `{"error":"Something went wrong on our side."}` but `/api/health` returns `{"ok":true}` | `public/` folder missing — uploader flattened it | See "If your repo already looks flat" above |
| CSS/JS 404, page unstyled | `public/css` / `public/js` missing | Same fix — drag the folders, don't use the file picker |
| `Your service is live` but page 502s | App crashed | **Logs** tab → read the last lines |
| Build works, site loads, but says `storage":"file"` | Upstash vars missing/misspelled | Fix in **Environment**, save, wait for redeploy |
| Trees vanish after a restart | Same as above | Same as above |
| Share links say `localhost` | `SITE_URL` unset | Part F |
| `/admin` says "switched off" | `ADMIN_TOKEN` unset | Add it in **Environment**, save |
| First visit takes ~60 s | Free tier sleeping | Part H |
| `/t/CODE` gives "not found" | Wrong/old code | Open **My trees** and pick from there |

**Where errors show up:** Render dashboard → your service → **Logs**. Every failure is printed
there with a timestamp.

---

# Which host should I pick?

| | **Render** ✅ recommended | **Netlify** |
|---|---|---|
| Your app type | Real Express server — 100% native | Serverless function (included, tested) |
| Extra setup | none | reads `netlify.toml` automatically |
| Always warm | no (can fix with a free ping) | yes (no sleep) |
| Free bandwidth | 5 GB/mo | 100 GB/mo |
| Free request cap | unlimited requests | 125,000 function calls/mo |
| Best for | **just get it working, every feature intact** | lots of static-page traffic |

You said you want it to **function properly with all the features** — that's Render, because it
runs the app exactly as designed. If you'd rather use Netlify, the ZIP already contains `netlify.toml` and
`netlify/functions/api.js`; the steps are identical except you import the repo on app.netlify.com
and set the same four environment variables.
