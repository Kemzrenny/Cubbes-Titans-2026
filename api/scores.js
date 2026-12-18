// GET    /api/scores?game=bugsquash        -> { top: [{ player, name?, score }] }  (top 10)
// POST   /api/scores  { game, player, name, score } -> { top }
// DELETE /api/scores?game=...  (header x-admin-key) -> resets that game's board
// Each player keeps only their best score per game. Guests are stored by name.
import { redis, TITANS, limited, clean } from "../lib/store.js";

// Highest believable score for each game (anything above is rejected).
const GAMES = { bugsquash: 200, stacker: 500, runner: 100000 };
const boardKey = (g) => `titans:${g}`;
const namesKey = (g) => `titans:${g}:names`;

async function top(game) {
  const rows = await redis.zrange(boardKey(game), 0, 9, { rev: true, withScores: true });
  const out = [];
  for (let i = 0; i < rows.length; i += 2) out.push({ member: String(rows[i]), score: Number(rows[i + 1]) });
  const guests = out.filter((r) => r.member.startsWith("g:")).map((r) => r.member);
  const names = guests.length ? await redis.hmget(namesKey(game), ...guests) : {};
  return out.map((r) =>
    r.member.startsWith("g:")
      ? { player: "guest", name: (names && names[r.member]) || "Guest", score: r.score }
      : { player: r.member, score: r.score }
  );
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const game = String((req.method === "POST" ? req.body?.game : req.query.game) || "bugsquash");
    if (!(game in GAMES)) return res.status(400).json({ error: "Unknown game" });

    if (req.method === "GET") return res.status(200).json({ top: await top(game) });

    if (req.method === "POST") {
      if (await limited(req, "scores", 15)) return res.status(429).json({ error: "Too many scores, slow down" });
      const b = req.body || {};
      const score = Math.round(Number(b.score));
      if (!Number.isFinite(score) || score < 0 || score > GAMES[game]) return res.status(400).json({ error: "Bad score" });
      let member;
      if (TITANS.includes(b.player)) member = b.player;
      else {
        const name = clean(b.name, 20);
        if (!name) return res.status(400).json({ error: "Name needed" });
        member = "g:" + name.toLowerCase();
        await redis.hset(namesKey(game), { [member]: name });
      }
      await redis.zadd(boardKey(game), { gt: true }, { score, member });
      return res.status(200).json({ top: await top(game) });
    }

    if (req.method === "DELETE") {
      if (!process.env.ADMIN_KEY || req.headers["x-admin-key"] !== process.env.ADMIN_KEY)
        return res.status(403).json({ error: "Not allowed" });
      await redis.del(boardKey(game), namesKey(game));
      return res.status(200).json({ ok: true });
    }

    res.setHeader("Allow", "GET, POST, DELETE");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Server error" });
  }
}
