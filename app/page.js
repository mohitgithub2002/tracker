import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import DayClock from "./DayClock";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return <DayClock who={user.name || user.email} />;
}
