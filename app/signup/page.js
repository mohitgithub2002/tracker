import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import AuthForm from "../AuthForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign up · Day Clock" };

export default async function Signup() {
  if (await currentUser()) redirect("/");
  return <AuthForm mode="signup" />;
}
