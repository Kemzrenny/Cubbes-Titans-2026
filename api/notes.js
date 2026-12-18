// GET    /api/notes            -> { notes: [...] } newest first
// POST   /api/notes            -> body { to, from, msg, c }  -> { note }
// DELETE /api/notes?id=...     -> header x-admin-key must equal ADMIN_KEY
import { randomUUID } from "node:crypto";
import { redis, TITANS, limited, clean } from "../lib/store.js";

const KEY = "titans:notes";
const MAX_NOTES = 500;

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "GET") {
      const rows = await redis.lrange(KEY, 0, MAX_NOTES - 1);
      const notes = rows.map((r) => (typeof r === "string" ? JSON.parse(r) : r));
      return res.status(200).json({ notes });
    }

    if (req.method === "POST") {
      if (await limited(req, "notes", 8)) return res.status(429).json({ error: "Too many notes, slow down" });
      const b = req.body || {};
      const msg = clean(b.msg, 400);
      if (!msg) return res.status(400).json({ error: "Empty note" });
      const to = b.to === "all" || TITANS.includes(b.to) ? b.to : "all";
      const c = Number.isInteger(b.c) && b.c >= 0 && b.c < 5 ? b.c : 0;
      const note = { id: randomUUID(), to, from: clean(b.from, 40), msg, c, at: Date.now() };
      await redis.lpush(KEY, JSON.stringify(note));
      await redis.ltrim(KEY, 0, MAX_NOTES - 1);
      return res.status(201).json({ note });
    }

    if (req.method === "DELETE") {
      if (!process.env.ADMIN_KEY || req.headers["x-admin-key"] !== process.env.ADMIN_KEY)
        return res.status(403).json({ error: "Not allowed" });
      const id = String(req.query.id || "");
      const rows = await redis.lrange(KEY, 0, -1);
      for (const r of rows) {
        const n = typeof r === "string" ? JSON.parse(r) : r;
        if (n.id === id) await redis.lrem(KEY, 1, typeof r === "string" ? r : JSON.stringify(r));
      }
      return res.status(200).json({ ok: true });
    }

    res.setHeader("Allow", "GET, POST, DELETE");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Server error" });
  }
}
