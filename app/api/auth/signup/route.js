import { db } from "@/lib/db";
import { hashPassword, startSession, json } from "@/lib/auth";
import { maybeImportSeed } from "@/lib/store";

export async function POST(req) {
  if (String(process.env.ALLOW_SIGNUP ?? "true").toLowerCase() === "false")
    return json({ error: "New sign-ups are turned off. Ask the owner for an account." }, 403);
  const body = await req.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  const name = String(body.name || "").trim().slice(0, 120);
  const password = String(body.password || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190) return json({ error: "Enter a valid email." }, 400);
  if (password.length < 8) return json({ error: "Use at least 8 characters for the password." }, 400);
  const pool = await db();
  const [exists] = await pool.query("SELECT id FROM users WHERE email=?", [email]);
  if (exists.length) return json({ error: "An account with this email already exists. Log in instead." }, 409);
  const [[{ n }]] = await pool.query("SELECT COUNT(*) AS n FROM users");
  const [r] = await pool.query("INSERT INTO users (email,name,password_hash) VALUES (?,?,?)", [email, name, await hashPassword(password)]);
  const user = { id: r.insertId, email, name };
  const imported = await maybeImportSeed(user, Number(n) === 0);
  await startSession(user.id);
  return json({ ok: true, imported });
}
