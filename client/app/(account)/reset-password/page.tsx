import type { Metadata } from "next";
import Link from "next/link";
import { AccountScreen } from "@/components/account/AccountScreen";
import { ResetPasswordForm } from "@/components/account/ResetPasswordForm";
import forms from "@/components/forms/forms.module.css";

// The address holds a one-time code, so it is never passed on to other websites or search engines.
export const metadata: Metadata = { title: "New password", description: "Choose a new password.", referrer: "no-referrer", robots: { index: false } };

export default async function Page({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  const valid = typeof token === "string" && /^[a-f0-9]{64}$/.test(token);
  return (
    <AccountScreen fit title="New password" text="Choose a new password for your account. You will be logged out everywhere else.">
      {valid ? <ResetPasswordForm token={token} /> : (
        <>
          <p role="alert" className={`${forms.notice} ${forms.bad}`}>This link is not complete. Open the link from your email again, or ask for a new one.</p>
          <Link className={`${forms.button} ${forms.ink}`} href="/forgot-password">Ask for a new link</Link>
        </>
      )}
    </AccountScreen>
  );
}
