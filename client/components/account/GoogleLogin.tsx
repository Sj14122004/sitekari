"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import forms from "@/components/forms/forms.module.css";
import { useAuth } from "@/components/layout/AuthProvider";
import { afterLogin } from "@/lib/after-login";
import { api, ApiError } from "@/lib/api";
import { drawGoogleButton } from "@/lib/google";
import type { User } from "@/lib/types";
import styles from "./account.module.css";

const DEV = process.env.NODE_ENV !== "production";
const NOT_SET_UP = `Google login is not set up yet. Use your email and password.${DEV ? " (To turn it on, add GOOGLE_CLIENT_ID to server/.env and restart the server.)" : ""}`;

export function GoogleLogin() {
  const { setUser } = useAuth();
  const router = useRouter();
  const holder = useRef<HTMLDivElement>(null);
  /** "off" when no client ID has been added on the server, "failed" when the button could not load */
  const [state, setState] = useState<"loading" | "on" | "off" | "failed">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController(), { signal } = controller;
    async function login(credential: string) {
      setMessage("");
      try {
        const { user, passwordRemoved } = await api<{ user: User; passwordRemoved: boolean }>("/auth/google", { method: "POST", body: { credential } });
        setUser(user);
        router.replace(passwordRemoved ? "/profile?google=connected" : afterLogin());
      } catch (error) {
        setMessage(error instanceof ApiError ? error.message : "Google login did not work. Try again.");
      }
    }
    api<{ googleClientId: string | null }>("/auth/config", { signal })
      .then(async ({ googleClientId }) => {
        if (signal.aborted) return;
        if (!googleClientId) { setState("off"); return; }
        setState("on");
        if (holder.current) await drawGoogleButton(holder.current, googleClientId, login);
      })
      .catch(() => {
        if (signal.aborted) return;
        setState("failed");
        setMessage("Google login could not load. Use your email and password, or refresh the page.");
      });
    return () => controller.abort();
  }, [router, setUser]);

  if (state === "off" && !DEV) return null; // visitors never see a button that cannot work
  return (
    <>
      {state !== "failed" && <div className={styles.google}>
        {state === "off" ? (
          <button type="button" className={`${forms.button} ${forms.google}`} onClick={() => setMessage(NOT_SET_UP)}>
            <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z" /><path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.8 7.2l7.7 6C44.4 38 47 31.9 47 24.6z" /><path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-7.9-6.2a24 24 0 0 0 0 21.6z" /><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z" /></svg>
            Continue with Google
          </button>
        ) : <div ref={holder} style={{ width: "100%", display: "grid", justifyItems: "center" }} />}
      </div>}
      {message && <p role="alert" className={`${forms.notice} ${forms.bad}`}>{message}</p>}
      <p className={styles.divider}>or use your email</p>
    </>
  );
}
