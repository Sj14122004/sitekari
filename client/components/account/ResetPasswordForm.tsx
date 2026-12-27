"use client";

import Link from "next/link";
import { Field, FormNotes, SubmitButton } from "@/components/forms/Field";
import forms from "@/components/forms/forms.module.css";
import { useApiForm } from "@/components/forms/useApiForm";
import { useAuth } from "@/components/layout/AuthProvider";
import { api } from "@/lib/api";
import { matches, password } from "@/lib/validation";

export function ResetPasswordForm({ token }: { token: string }) {
  const { setUser } = useAuth();
  const form = useApiForm({
    rules: { password, confirmPassword: matches("password", "The two passwords do not match.") },
    submit: async ({ password }) => {
      const { message } = await api<{ message: string }>("/auth/reset-password", { method: "POST", body: { token, password } });
      setUser(null); // the change logs out every device
      return message;
    },
  });
  if (form.success) {
    return (
      <>
        <FormNotes form={form} />
        <Link className={`${forms.button} ${forms.ink}`} href="/login">Login</Link>
      </>
    );
  }
  return (
    <>
      <form className={forms.form} onSubmit={form.onSubmit} noValidate>
        <Field form={form} name="password" label="New password" type="password" autoComplete="new-password" maxLength={72} hint="Use at least 8 characters." />
        <Field form={form} name="confirmPassword" label="New password again" type="password" autoComplete="new-password" maxLength={72} />
        <FormNotes form={form} />
        <SubmitButton form={form} label="Change password" busy="Changing" />
      </form>
      <p>Link not working? <Link className={forms.link} href="/forgot-password">Ask for a new one</Link></p>
    </>
  );
}
