"use client";

import Link from "next/link";
import { Field, FormNotes, SubmitButton } from "@/components/forms/Field";
import forms from "@/components/forms/forms.module.css";
import { useApiForm } from "@/components/forms/useApiForm";
import { api } from "@/lib/api";
import { email } from "@/lib/validation";

export function ForgotPasswordForm() {
  const form = useApiForm({
    rules: { email },
    submit: async (body) => (await api<{ message: string }>("/auth/forgot-password", { method: "POST", body })).message,
  });
  return (
    <>
      <form className={forms.form} onSubmit={form.onSubmit} noValidate>
        <Field form={form} name="email" label="Email" type="email" autoComplete="email" maxLength={160} />
        <FormNotes form={form} />
        <SubmitButton form={form} label="Send reset link" busy="Sending" />
      </form>
      <p>Remembered it? <Link className={forms.link} href="/login">Login</Link></p>
    </>
  );
}
