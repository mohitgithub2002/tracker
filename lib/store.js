import { db } from "./db";
import seed from "../data/seed.json";

const PAL = ["#2f5bea", "#e4572e", "#1f9d55", "#c2185b", "#7b4fd6", "#0e8a8a", "#b7791f", "#5d6b7a", "#d6336c", "#3b7d23", "#0b7fc4", "#8a5a44"];
export const DEFAULT_ACTS = [
  ["work", "Work", 0], ["break", "Break", 6], ["dog", "Dog walk", 2], ["meal", "Eating", 1],
  ["learn", "Learning", 4], ["exercise", "Exercise", 5], ["commute", "Commute", 7], ["sleep", "Sleep", 8],
].map(([id, n, i]) => ({ id, n, c: PAL[i] }));

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function cleanActs(acts) {
  if (!Array.isArray(acts)) throw new Error("bad acts");
  return acts.slice(0, 200).map((a) => {
    if (!ID_RE.test(a?.id) || !COLOR_RE.test(a?.c)) throw new Error("bad activity");
    const n = String(a.n || "").trim().slice(0, 80);
    if (!n) throw new Error("bad activity name");
    return { id: a.id, n, c: a.c, arch: !!a.arch };
  });
}

export function cleanEntries(entries) {
  if (!Array.isArray(entries)) throw new Error("bad entries");
  return entries.slice(0, 2000).map((e) => {
    const s = Number(e?.s), t = Number(e?.e);
    if (!ID_RE.test(e?.id) || !ID_RE.test(e?.a) || !Number.isFinite(s) || !Number.isFinite(t) || t < s) throw new Error("bad entry");
    return { id: e.id, a: e.a, s: Math.round(s), e: Math.round(t) };
  });
}

export function cleanDay(day) {
  if (!DAY_RE.test(day)) throw new Error("bad day");
  return day;
}

export async function saveProfile(userId, acts, running, conn) {
  const c = conn || (await db());
  await c.query("DELETE FROM activities WHERE user_id=?", [userId]);
  if (acts.length)
    await c.query("INSERT INTO activities (user_id,id,name,color,archived,sort) VALUES ?", [
      acts.map((a, i) => [userId, a.id, a.n, a.c, a.arch ? 1 : 0, i]),
    ]);
  await c.query("DELETE FROM running WHERE user_id=?", [userId]);
  if (running && ID_RE.test(running.a) && Number.isFinite(Number(running.s)))
    await c.query("INSERT INTO running (user_id,activity_id,start_ms) VALUES (?,?,?)", [userId, running.a, Math.round(Number(running.s))]);
}

export async function saveDay(userId, day, entries, conn) {
  const c = conn || (await db());
  await c.query("DELETE FROM entries WHERE user_id=? AND day=?", [userId, day]);
  if (entries.length)
    await c.query("INSERT INTO entries (user_id,id,day,activity_id,start_ms,end_ms) VALUES ?", [
      entries.map((e) => [userId, e.id, day, e.a, e.s, e.e]),
    ]);
}

// Everything the tracker page needs: activities, the running punch, and the last ~120 days.
export async function loadState(userId) {
  const pool = await db();
  const [acts] = await pool.query("SELECT id,name,color,archived FROM activities WHERE user_id=? ORDER BY sort", [userId]);
  const [run] = await pool.query("SELECT activity_id,start_ms FROM running WHERE user_id=?", [userId]);
  const since = new Date(Date.now() - 125 * 864e5).toISOString().slice(0, 10);
  const [rows] = await pool.query(
    "SELECT id,day,activity_id,start_ms,end_ms FROM entries WHERE user_id=? AND day>=? ORDER BY start_ms",
    [userId, since]
  );
  const days = {};
  for (const r of rows) (days[r.day] ||= { date: r.day, entries: [] }).entries.push({ id: r.id, a: r.activity_id, s: Number(r.start_ms), e: Number(r.end_ms) });
  return {
    acts: acts.length ? acts.map((a) => ({ id: a.id, n: a.name, c: a.color, ...(a.archived ? { arch: true } : {}) })) : DEFAULT_ACTS,
    running: run[0] ? { a: run[0].activity_id, s: Number(run[0].start_ms) } : null,
    days,
  };
}

export async function allEntries(userId) {
  const pool = await db();
  const [rows] = await pool.query("SELECT day,activity_id,start_ms,end_ms FROM entries WHERE user_id=? ORDER BY start_ms", [userId]);
  return rows.map((r) => ({ d: r.day, a: r.activity_id, s: Number(r.start_ms), e: Number(r.end_ms) }));
}

// Moves the log exported from the Claude-hosted Day Clock into one account, exactly once.
// Goes to the account whose email matches SEED_OWNER_EMAIL, or to the first account if that isn't set.
export async function maybeImportSeed(user, isFirstUser) {
  const owner = (process.env.SEED_OWNER_EMAIL || "").trim().toLowerCase();
  if (owner ? owner !== user.email.toLowerCase() : !isFirstUser) return false;
  const pool = await db();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [done] = await conn.query("SELECT v FROM meta WHERE k='seed_imported' FOR UPDATE");
    if (done.length) { await conn.rollback(); return false; }
    await saveProfile(user.id, cleanActs(seed.acts), seed.running, conn);
    for (const [day, entries] of Object.entries(seed.days)) await saveDay(user.id, cleanDay(day), cleanEntries(entries), conn);
    await conn.query("INSERT INTO meta (k,v) VALUES ('seed_imported',?)", [String(user.id)]);
    await conn.commit();
    return true;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
