import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginScreen } from "@/components/auth/login-screen";
import { safeReturnTo } from "@/lib/auth/return-to";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Entrar" };
export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const returnTo = safeReturnTo((await searchParams).returnTo);
  if (await getCurrentUser()) redirect(returnTo);
  return <LoginScreen returnTo={returnTo} />;
}
