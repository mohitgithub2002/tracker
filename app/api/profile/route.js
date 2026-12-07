import { currentUser, json, unauthorized } from "@/lib/auth";
import { saveProfile, cleanActs } from "@/lib/store";

export async function PUT(req) {
  const user = await currentUser();
  if (!user) return unauthorized();
  let acts;
  const body = await req.json().catch(() => ({}));
  try { acts = cleanActs(body.acts); } catch { return json({ error: "Invalid activities" }, 400); }
  await saveProfile(user.id, acts, body.running || null);
  return json({ ok: true });
}
