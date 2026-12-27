"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Field, FormNotes, SubmitButton } from "@/components/forms/Field";
import forms from "@/components/forms/forms.module.css";
import { useApiForm } from "@/components/forms/useApiForm";
import { useAuth } from "@/components/layout/AuthProvider";
import { api } from "@/lib/api";
import type { User } from "@/lib/types";
import { phone, required } from "@/lib/validation";
import styles from "./account.module.css";

/** Name and phone, plus logout. */
function Details({ user }: { user: User }) {
  const { setUser, logout } = useAuth();
  const [leaving, setLeaving] = useState(false);
  const form = useApiForm({
    rules: { name: required("Enter your name."), phone: (value, all) => (value ? phone(value, all) : undefined) },
    submit: async (body) => {
      setUser((await api<{ user: User }>("/auth/profile", { method: "PATCH", body })).user);
      return "Your details are saved.";
    },
  });
  async function leave() {
    setLeaving(true);
    try { await logout(); } catch (error) {
      form.setFailure(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      setLeaving(false);
    }
  }
  return (
    <>
      <form className={forms.form} onSubmit={form.onSubmit} noValidate>
        <Field form={form} name="name" label="Your name" autoComplete="name" maxLength={80} defaultValue={user.name} />
        <Field form={form} name="phone" label="Phone (optional)" type="tel" autoComplete="tel" maxLength={20} defaultValue={user.phone} />
        <FormNotes form={form} />
        <SubmitButton form={form} label="Save details" busy="Saving" />
      </form>
      <button type="button" className={`${forms.button} ${forms.line}`} onClick={leave} disabled={leaving}>{leaving ? "Logging out" : "Logout"}</button>
    </>
  );
}

export function ProfileDetails({ googleConnected }: { googleConnected: boolean }) {
  const { user, status, retry } = useAuth();
  const router = useRouter();
  useEffect(() => { if (status === "ready" && !user) router.replace("/login"); }, [status, user, router]);

  if (status === "failed") {
    return (
      <>
        <p role="alert" className={`${forms.notice} ${forms.bad}`}>We could not reach the server, so your account cannot be shown right now.</p>
        <button type="button" className={`${forms.button} ${forms.ink}`} onClick={retry}>Try again</button>
      </>
    );
  }
  if (!user) return <div role="status" aria-label="Loading your account" className={forms.form}>{[0, 1, 2].map((n) => <div key={n} className={styles.skeleton} />)}</div>;
  return (
    <>
      {googleConnected && <p className={forms.notice}>Google is now connected. For your safety, the old password on this account no longer works. Use “Forgot password” if you want to set a new one.</p>}
      <Details key={user.id} user={user} />
    </>
  );
}
