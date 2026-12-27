import type { Metadata, Viewport } from "next";
import { AuthProvider } from "@/components/layout/AuthProvider";
import { Loader } from "@/components/layout/Loader";
import { ShopProvider } from "@/components/layout/ShopProvider";
import { site } from "@/config/site";
import { fontVariables } from "./fonts";
import "./globals.css";

/** Pages are rebuilt once a day, which keeps the year in the footer right. */
export const revalidate = 86400;

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.title, template: `%s | ${site.name}` },
  description: site.description,
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the animation sets the live flavour colour on <html>
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <body>
        <AuthProvider>
          <ShopProvider>{children}</ShopProvider>
          <Loader />
        </AuthProvider>
      </body>
    </html>
  );
}
