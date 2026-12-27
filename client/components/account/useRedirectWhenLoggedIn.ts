"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/layout/AuthProvider";
import { afterLogin } from "@/lib/after-login";

/** Someone who is already logged in has no use for the login and sign up pages. */
export function useRedirectWhenLoggedIn() {
  const { user } = useAuth();
  const router = useRouter();
  useEffect(() => { if (user) router.replace(afterLogin()); }, [user, router]);
}
