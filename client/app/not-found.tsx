import type { Metadata } from "next";
import Link from "next/link";
import { AccountScreen } from "@/components/account/AccountScreen";
import forms from "@/components/forms/forms.module.css";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <Header />
      <AccountScreen title="Page not found" text="The link may be old or typed wrong.">
        <p>The bars are still where they were.</p>
        <Link className={`${forms.button} ${forms.ink}`} href="/">Go to home</Link>
      </AccountScreen>
      <Footer />
    </>
  );
}
