import type { Metadata } from "next";
import { ProfilePage } from "@/components/account/ProfilePage";

export const metadata: Metadata = { title: "My Profile", description: "Your details and your cart.", robots: { index: false } };

export default async function Page({ searchParams }: PageProps<"/profile">) {
  const { google } = await searchParams;
  return <ProfilePage googleConnected={google === "connected"} />;
}
