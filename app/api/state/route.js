import { currentUser, json, unauthorized } from "@/lib/auth";
import { loadState, allEntries } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const user = await currentUser();
  if (!user) return unauthorized();
  if (new URL(req.url).searchParams.get("all") === "1") return json({ entries: await allEntries(user.id) });
  return json({ user: { email: user.email, name: user.name }, ...(await loadState(user.id)) });
}
