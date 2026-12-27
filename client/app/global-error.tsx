"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#f0e8e0", color: "#1c1a1f", display: "grid", placeContent: "center", minHeight: "100vh", margin: 0, padding: 24, textAlign: "center" }}>
        <h1>The website hit a problem</h1>
        <p>Refresh the page or try again.</p>
        <button type="button" onClick={reset} style={{ font: "inherit", padding: "12px 24px", borderRadius: 99, border: 0, background: "#1c1a1f", color: "#fff", justifySelf: "center" }}>Try again</button>
      </body>
    </html>
  );
}
