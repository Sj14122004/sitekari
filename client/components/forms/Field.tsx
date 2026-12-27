"use client";

import { useId, type ComponentProps } from "react";
import styles from "./forms.module.css";
import type { ApiForm } from "./useApiForm";

interface Props extends Omit<ComponentProps<"input">, "form" | "name"> { form: ApiForm; name: string; label: string; hint?: string }

export function Field({ form, name, label, hint, ...input }: Props) {
  const id = useId();
  const error = form.errors[name];
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input {...input} id={id} name={name} className={styles.input} aria-invalid={Boolean(error)} aria-describedby={describedBy} onInput={() => form.clearError(name)} />
      {hint && !error && <p className={styles.hint} id={`${id}-hint`}>{hint}</p>}
      {error && <p className={styles.error} id={`${id}-error`}>{error}</p>}
    </div>
  );
}

interface TextProps extends Omit<ComponentProps<"textarea">, "form" | "name"> { form: ApiForm; name: string; label: string }

/** A field for longer text. */
export function TextField({ form, name, label, ...input }: TextProps) {
  const id = useId(), error = form.errors[name];
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <textarea {...input} id={id} name={name} className={`${styles.input} ${styles.long}`} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} onInput={() => form.clearError(name)} />
      {error && <p className={styles.error} id={`${id}-error`}>{error}</p>}
    </div>
  );
}

export function FormNotes({ form }: { form: ApiForm }) {
  return (
    <div aria-live="polite" style={{ display: "contents" }}>
      {form.failure && <p className={`${styles.notice} ${styles.bad}`}>{form.failure}</p>}
      {form.success && <p className={`${styles.notice} ${styles.good}`}>{form.success}</p>}
    </div>
  );
}

export function SubmitButton({ form, label, busy }: { form: ApiForm; label: string; busy: string }) {
  return <button className={`${styles.button} ${styles.ink}`} disabled={form.sending}>{form.sending ? busy : label}</button>;
}
