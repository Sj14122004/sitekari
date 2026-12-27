import type { Metadata } from "next";
import { AccountScreen } from "@/components/account/AccountScreen";
import { SignupForm } from "@/components/account/SignupForm";

export const metadata: Metadata = { title: "Sign Up", description: "Create an account with Google or your email." };

export default function Page() {
  return (
    <AccountScreen fit title="Join us" text="Create an account with Google, or with your name, email and a password.">
      <SignupForm />
    </AccountScreen>
  );
}
