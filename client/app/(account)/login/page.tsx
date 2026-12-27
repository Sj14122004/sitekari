import type { Metadata } from "next";
import { AccountScreen } from "@/components/account/AccountScreen";
import { LoginForm } from "@/components/account/LoginForm";

export const metadata: Metadata = { title: "Login", description: "Log in to your account." };

export default function Page() {
  return (
    <AccountScreen fit title="Welcome back" text="Log in with Google or your email to open your account.">
      <LoginForm />
    </AccountScreen>
  );
}
