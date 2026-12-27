import type { Metadata } from "next";
import { AccountScreen } from "@/components/account/AccountScreen";
import { ForgotPasswordForm } from "@/components/account/ForgotPasswordForm";

export const metadata: Metadata = { title: "Forgot password", description: "Get a link to choose a new password." };

export default function Page() {
  return (
    <AccountScreen fit title="Forgot password" text="Enter your email and we will send you a link to choose a new password.">
      <ForgotPasswordForm />
    </AccountScreen>
  );
}
