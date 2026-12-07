import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import AuthForm from "../AuthForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Log in · Day Clock" };

export default async function Login() {
  if (await currentUser()) redirect("/");
  return <AuthForm mode="login" />;
}
