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
5. On the next page find the link **"uploading an existing file"** and click it.
6. Now the important bit:
   - Open your `deco-my-tree` folder in another window.
   - Select **everything inside it** — press **Ctrl + A** (Windows) or **Cmd + A** (Mac).
   - **Drag those selected items** into the big dashed box on the GitHub page.
   - Wait until all files finish uploading (the list scrolls — that's normal).

   > 🔴 **Do not drag the folder itself.** If you do, GitHub creates
   > `deco-my-tree/server.js` inside the repo instead of `server.js`, and the build fails with
   > *"Cannot find module"*. You want `server.js` sitting at the very top of the repo.

   > Files starting with a dot (`.gitignore`, `.env.example`, `.dockerignore`) may not be
   > visible in your file manager. **Skip them** — they're optional and don't affect deploying.

7. Scroll to the bottom, leave the message as is, click **Commit changes**.
8. Confirm your repo's front page now lists `server.js`, `package.json`, `public`, `render.yaml`,
   `netlify`, `netlify.toml` at the **top level**. If `server.js` is missing from that list, the
   upload went into a subfolder — use **Add file → Upload files** again, this time selecting the
   files directly inside the folder, or rename with the ✏️ pencil if a subfolder got created.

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

1. Go to `YOUR-URL/admin`.
2. Paste the `ADMIN_TOKEN` you invented in A3.
3. You'll see:
   - Counts: trees, wishes, feedback, gifts, Secret Santa, wish lists
   - **Every tree** with **Open / Wishes / Open now / Delete**
   - The **feedback inbox**
   - **Export backup** → downloads a full JSON of everything
4. Click **Export backup** now and keep that file. It's your safety net.

If someone guesses your URL, they still can't get in — `/admin` shows a lock screen and
`/api/admin/*` returns 401 without the token.

---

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
