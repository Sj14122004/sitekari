"use client";

import { useEffect } from "react";
import { AccountScreen } from "@/components/account/AccountScreen";
import forms from "@/components/forms/forms.module.css";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
    document.body.classList.remove("locked"); // in case the intro was still on screen
  }, [error]);
  return (
    <AccountScreen title="Something broke" text="This page hit a problem while loading.">
      <p>Try again. If it keeps happening, refresh the page.</p>
      <button type="button" className={`${forms.button} ${forms.ink}`} onClick={reset}>Try again</button>
    </AccountScreen>
  );
}
