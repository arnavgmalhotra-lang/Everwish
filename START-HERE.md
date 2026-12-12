# Deco My Tree — run it in 30 seconds

```bash
cd deco-my-tree
npm install
node server.js          # → http://localhost:3000
```

That's it. No database, no accounts, no config. A `data/db.json` file is created on first run.

### Want the sample trees to show up?

```bash
cp data/demo-db.json data/db.json
node server.js
```

10 demo trees with 60+ wishes, so you can click around right away.

### Useful switches

```bash
SHOW_WISHES_EARLY=1 node server.js        # demo mode: read wishes before Dec 25
ADMIN_TOKEN=my-secret node server.js      # enables /admin (unset ⇒ /admin 404s)
AUTO_OPEN_WISHES=30 node server.js        # unlock a tree after N friends decorate it
```

### Where things are

| Path | What it is |
|---|---|
| `server.js` | The whole backend in one file — pages, API, storage |
| `public/` | Every page, all CSS and JS, all SVG art (no CDN, no images) |
| `data/demo-db.json` | Sample data (copy to `data/db.json` to use) |
| `GET-LIVE.md` | Put it online for ₹0 — the complete step-by-step |
| `README.md` | Every feature, in detail |

### Going live

**Read `GET-LIVE.md`** — it's the single, complete, click-by-click guide (Render, the host
where every feature works natively).

Prefer Netlify? `netlify.toml` and `netlify/functions/api.js` are already included — the steps in
`GET-LIVE.md` are the same, just import the repo on app.netlify.com instead of Render.

Both need the same free Upstash Redis database, and both cost ₹0.

> **The one thing to remember:** on a free host, the local `data/db.json` is wiped whenever
> the service restarts. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` or you
> will lose your trees. That's what makes the ₹0 setup actually persist.

### Admin console

Set `ADMIN_TOKEN` to any long random string, then open `/admin` and paste it in. You get
counts, every tree (open / re-seal / read wishes / delete), the feedback inbox, and a
one-click JSON backup. Without `ADMIN_TOKEN` the page returns 404 — the admin surface is
completely invisible until you choose to turn it on.
