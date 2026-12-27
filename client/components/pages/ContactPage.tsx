"use client";

import { useEffect, useRef, type RefObject } from "react";
import account from "@/components/account/account.module.css";
import { Field, FormNotes, SubmitButton, TextField } from "@/components/forms/Field";
import forms from "@/components/forms/forms.module.css";
import { useApiForm } from "@/components/forms/useApiForm";
import { useAuth } from "@/components/layout/AuthProvider";
import { ProductView } from "@/components/shop/ProductView";
import { mailHref, site, telHref } from "@/config/site";
import { api } from "@/lib/api";
import { FIRST_FLAVOUR, FLAVOURS } from "@/lib/bars/data";
import type { ShelfItem } from "@/lib/bars/shelf-stage";
import type { User } from "@/lib/types";
import { email, required } from "@/lib/validation";
import styles from "./pages.module.css";

function MessageForm({ user, box }: { user: User | null; box: RefObject<ShelfItem | null> }) {
  const form = useApiForm({
    rules: { name: required("Enter your name."), email, message: (value) => (value.length >= 10 ? undefined : "Write at least a sentence so we can help.") },
    resetOnSuccess: true,
    submit: async (values) => {
      const { message } = await api<{ message: string }>("/enquiries/contact", { method: "POST", body: values });
      box.current?.spin();
      return message;
    },
  });
  return (
    <form className={forms.form} onSubmit={form.onSubmit} noValidate>
      <h2 className={account.heading}>Send a message</h2>
      <Field form={form} name="name" label="Your name" autoComplete="name" maxLength={80} defaultValue={user?.name} />
      <Field form={form} name="email" label="Email" type="email" autoComplete="email" maxLength={160} defaultValue={user?.email} />
      <TextField form={form} name="message" label="Message" rows={5} maxLength={2000} />
      <FormNotes form={form} />
      <SubmitButton form={form} label="Send message" busy="Sending" />
    </form>
  );
}

export function ContactPage() {
  const { user } = useAuth();
  const box = useRef<ShelfItem>(null);
  useEffect(() => { document.documentElement.style.setProperty("--flav", FLAVOURS[FIRST_FLAVOUR].colour); }, []);
  return (
    <main className={account.page}>
      <div className="rings" />
      <div className={`${account.grid} ${account.top}`}>
        <div className={account.intro}>
          <h1 className="disp">Contact us</h1>
          <div className={styles.reach}>
            <ProductView id="packs-all" className={styles.parcel} itemRef={box} />
            <address>
              <a className={forms.link} href={mailHref}>{site.email}</a>
              <a className={forms.link} href={telHref}>{site.phone}</a>
              <span>{site.location}</span>
              <span>{site.hours}</span>
            </address>
          </div>
        </div>
        <div className={account.card}><MessageForm key={user?.id ?? "guest"} user={user} box={box} /></div>
      </div>
    </main>
  );
}
