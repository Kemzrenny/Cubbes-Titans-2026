# Titans of 2026

An end-of-year gift site for the Cubbes Product, Design & Engineering team. The site is a single page (`index.html`) plus two small API routes that store the notes wall and the game leaderboards.

```
index.html        the whole site (styles, content, games)
img/              team photos
thumb.jpg         link-preview image
api/notes.js      notes wall: read, pin, remove
api/scores.js     game leaderboards: top 10, best score per player
lib/store.js      Redis connection and rate limiting
```

## Deploy (about 10 minutes)

1. **Put it on GitHub.** Create a new repository (it can be private) and upload everything in this folder.
2. **Import it into Vercel.** On vercel.com choose *Add New → Project*, pick the repository, leave *Framework Preset* as **Other**, and click *Deploy*. No build settings are needed.
3. **Add storage for the notes and scores.** In the Vercel project, open *Storage → Create Database → Upstash for Redis* (the free plan is enough) and connect it to this project. Vercel adds the connection settings automatically.
4. **Set an admin key.** In *Settings → Environment Variables*, add `ADMIN_KEY` with a secret phrase only you know.
5. **Redeploy** (*Deployments → ⋯ → Redeploy*) so the new settings take effect.

The notes wall and leaderboard only work on the deployed site. Opened as a plain file, the page shows a "opens on the live site" message in their place.

## After it's live

- **Remove notes as the owner:** open `https://YOUR-SITE.vercel.app/?admin=YOUR_ADMIN_KEY` once on your own device. A × appears on every note from then on, on that browser only. Never share that link.
- **Reset a leaderboard** (for example after testing). Use `bugsquash`, `stacker` or `runner`:
  `curl -X DELETE "https://YOUR-SITE.vercel.app/api/scores?game=bugsquash" -H "x-admin-key: YOUR_ADMIN_KEY"`
- **Link preview on WhatsApp:** in `index.html`, change `<meta property="og:image" content="/thumb.jpg">` to the full address, e.g. `https://YOUR-SITE.vercel.app/thumb.jpg`.

## Safety built in

- Notes are limited to 400 characters and the wall keeps the latest 500.
- Each visitor can pin at most 8 notes and post 12 scores per minute.
- Unbelievable scores are rejected (above 200 for Bug Squash, 500 for Sprint Stacker, 100,000 for Ship It!), and each player keeps only their best score per game.
- Everything visitors type is shown as plain text, never as code.
