import localFont from "next/font/local";

// The same font files that were embedded in the original HTML (Archivo Black, Inter, DM Mono: SIL Open Font License).
export const archivo = localFont({ src: "./fonts/archivo-black-400.woff2", weight: "400", variable: "--font-archivo", display: "swap" });
export const inter = localFont({ src: "./fonts/inter-variable.woff2", weight: "100 900", variable: "--font-inter", display: "swap" });
export const mono = localFont({
  src: [{ path: "./fonts/dm-mono-400.woff2", weight: "400" }, { path: "./fonts/dm-mono-500.woff2", weight: "500" }],
  variable: "--font-mono",
  display: "swap",
});

export const fontVariables = `${archivo.variable} ${inter.variable} ${mono.variable}`;
