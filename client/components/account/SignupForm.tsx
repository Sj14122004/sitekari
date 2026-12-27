"use client";

import Link from "next/link";
import { Field, FormNotes, SubmitButton } from "@/components/forms/Field";
import forms from "@/components/forms/forms.module.css";
import { useApiForm } from "@/components/forms/useApiForm";
import { useAuth } from "@/components/layout/AuthProvider";
import { api } from "@/lib/api";
import type { User } from "@/lib/types";
import { email, matches, password, required } from "@/lib/validation";
import styles from "./account.module.css";
import { GoogleLogin } from "./GoogleLogin";
import { useRedirectWhenLoggedIn } from "./useRedirectWhenLoggedIn";

export function SignupForm() {
  const { setUser } = useAuth();
  useRedirectWhenLoggedIn();
  const form = useApiForm({
    rules: { name: required("Enter your name."), email, password, confirmPassword: matches("password", "The two passwords do not match.") },
    submit: async ({ name, email, password }) => {
      setUser((await api<{ user: User }>("/auth/signup", { method: "POST", body: { name, email, password } })).user);
    },
  });
  return (
    <>
      <GoogleLogin />
      <form className={forms.form} onSubmit={form.onSubmit} noValidate>
        <Field form={form} name="name" label="Your name" autoComplete="name" maxLength={80} />
        <Field form={form} name="email" label="Email" type="email" autoComplete="email" maxLength={160} />
        <div className={styles.passwords}>
          <Field form={form} name="password" label="Password" type="password" autoComplete="new-password" maxLength={72} hint="Use at least 8 characters." />
          <Field form={form} name="confirmPassword" label="Password again" type="password" autoComplete="new-password" maxLength={72} />
        </div>
        <FormNotes form={form} />
        <SubmitButton form={form} label="Sign up" busy="Creating your account" />
      </form>
      <p>Already have an account? <Link className={forms.link} href="/login">Login</Link></p>
    </>
  );
}
