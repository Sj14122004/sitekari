"use client";

import Link from "next/link";
import { Field, FormNotes, SubmitButton } from "@/components/forms/Field";
import forms from "@/components/forms/forms.module.css";
import { useApiForm } from "@/components/forms/useApiForm";
import { useAuth } from "@/components/layout/AuthProvider";
import { api } from "@/lib/api";
import type { User } from "@/lib/types";
import { email, required } from "@/lib/validation";
import styles from "./account.module.css";
import { GoogleLogin } from "./GoogleLogin";
import { useRedirectWhenLoggedIn } from "./useRedirectWhenLoggedIn";

export function LoginForm() {
  const { setUser } = useAuth();
  useRedirectWhenLoggedIn();
  const form = useApiForm({
    rules: { email, password: required("Enter your password.") },
    submit: async (body) => { setUser((await api<{ user: User }>("/auth/login", { method: "POST", body })).user); },
  });
  return (
    <>
      <GoogleLogin />
      <form className={forms.form} onSubmit={form.onSubmit} noValidate>
        <Field form={form} name="email" label="Email" type="email" autoComplete="email" maxLength={160} />
        <Field form={form} name="password" label="Password" type="password" autoComplete="current-password" maxLength={200} />
        <Link className={`${forms.link} ${styles.forgot}`} href="/forgot-password">Forgot password?</Link>
        <FormNotes form={form} />
        <SubmitButton form={form} label="Login" busy="Logging in" />
      </form>
      <p>New here? <Link className={forms.link} href="/signup">Sign up</Link></p>
    </>
  );
}
