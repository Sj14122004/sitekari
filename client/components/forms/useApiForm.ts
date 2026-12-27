"use client";

import { useState, type FormEvent } from "react";
import { ApiError } from "@/lib/api";
import type { Rule } from "@/lib/validation";

interface Options {
  rules: Record<string, Rule>;
  /** Sends the values. Return a message to show it as a success note. */
  submit: (values: Record<string, string>) => Promise<string | void>;
  resetOnSuccess?: boolean;
}

/** Shared behaviour for every form: check, send, then show field errors, a failure note or a success note. */
export function useApiForm({ rules, submit, resetOnSuccess = false }: Options) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState("");
  const [success, setSuccess] = useState("");
  const [sending, setSending] = useState(false);

  function showErrors(form: HTMLFormElement, next: Record<string, string>) {
    setErrors(next);
    const first = Object.keys(next).map((name) => form.elements.namedItem(name)).find((element) => element instanceof HTMLElement);
    if (first instanceof HTMLElement) first.focus();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values: Record<string, string> = {};
    new FormData(form).forEach((value, key) => { if (typeof value === "string") values[key] = /password/i.test(key) ? value : value.trim(); });
    setFailure("");
    setSuccess("");

    const found: Record<string, string> = {};
    for (const [name, rule] of Object.entries(rules)) {
      const message = rule(values[name] ?? "", values);
      if (message) found[name] = message;
    }
    showErrors(form, found);
    if (Object.keys(found).length) return;

    setSending(true);
    try {
      const message = await submit(values);
      if (message) setSuccess(message);
      if (resetOnSuccess) form.reset();
    } catch (error) {
      if (error instanceof ApiError) {
        if (Object.keys(error.fields).length) showErrors(form, error.fields);
        setFailure(error.message);
      } else {
        console.error(error);
        setFailure("Something went wrong. Please try again.");
      }
    } finally {
      setSending(false);
    }
  }

  const clearError = (name: string) => setErrors((current) => {
    if (!current[name]) return current;
    const rest = { ...current };
    delete rest[name];
    return rest;
  });

  return { errors, failure, success, sending, onSubmit, clearError, setFailure };
}
export type ApiForm = ReturnType<typeof useApiForm>;
