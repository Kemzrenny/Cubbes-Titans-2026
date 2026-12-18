// Shared helpers for the API routes: a Redis client (Upstash, via the Vercel
// Marketplace) and a simple per-IP rate limit.
import { Redis } from "@upstash/redis";

export const redis = new Redis({
  url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
});

export const TITANS = ["morenike","emmanuel","jake","dayo","murewa","tolu","samson","tayo","oluchi"];

// Allow `max` writes per IP per minute.
export async function limited(req, bucket, max = 10) {
  const ip = String(req.headers["x-forwarded-for"] || "anon").split(",")[0].trim();
  const key = `rl:${bucket}:${ip}:${Math.floor(Date.now() / 60000)}`;
  const n = await redis.incr(key);
  if (n === 1) await redis.expire(key, 70);
  return n > max;
}

export const clean = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
