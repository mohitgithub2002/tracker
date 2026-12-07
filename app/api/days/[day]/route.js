import { currentUser, json, unauthorized } from "@/lib/auth";
import { saveDay, cleanDay, cleanEntries } from "@/lib/store";

export async function PUT(req, { params }) {
  const user = await currentUser();
  if (!user) return unauthorized();
  const { day } = await params;
  const body = await req.json().catch(() => ({}));
  let d, entries;
  try { d = cleanDay(day); entries = cleanEntries(body.entries); } catch { return json({ error: "Invalid entries" }, 400); }
  await saveDay(user.id, d, entries);
  return json({ ok: true });
}
