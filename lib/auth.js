import crypto from "node:crypto";
import { cookies } from "next/headers";
import { db } from "./db";

export const COOKIE = "dc_session";
const DAYS = 30;

const scrypt = (pw, salt) =>
  new Promise((res, rej) => crypto.scrypt(pw, salt, 64, (e, k) => (e ? rej(e) : res(k))));

export async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(pw, salt);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

export async function checkPassword(pw, stored) {
  const [, saltHex, keyHex] = String(stored).split("$");
  if (!saltHex || !keyHex) return false;
  const key = await scrypt(pw, Buffer.from(saltHex, "hex"));
  const want = Buffer.from(keyHex, "hex");
  return want.length === key.length && crypto.timingSafeEqual(want, key);
}

const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");

export async function startSession(userId) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + DAYS * 864e5);
  const pool = await db();
  await pool.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?,?,?)", [sha(token), userId, expires]);
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    const pool = await db();
    await pool.query("DELETE FROM sessions WHERE token_hash=?", [sha(token)]);
  }
  jar.delete(COOKIE);
}

// The signed-in user, or null.
export async function currentUser() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const pool = await db();
  const [rows] = await pool.query(
    "SELECT u.id, u.email, u.name FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>NOW()",
    [sha(token)]
  );
  return rows[0] || null;
}

export const json = (data, status = 200) => Response.json(data, { status });
export const unauthorized = () => json({ error: "Please log in again." }, 401);
