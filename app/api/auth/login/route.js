import { db } from "@/lib/db";
import { checkPassword, startSession, json } from "@/lib/auth";
import { maybeImportSeed } from "@/lib/store";

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  const pool = await db();
  const [rows] = await pool.query("SELECT id,email,name,password_hash FROM users WHERE email=?", [email]);
  const u = rows[0];
  if (!u || !(await checkPassword(String(body.password || ""), u.password_hash)))
    return json({ error: "Email or password is wrong." }, 401);
  const [[{ first }]] = await pool.query("SELECT MIN(id) AS first FROM users");
  await maybeImportSeed(u, Number(first) === u.id);
  await startSession(u.id);
  return json({ ok: true });
}
