/** Vercel starts here. The real code is src/vercel.ts. */
const missing = ["MONGODB_URI", "JWT_SECRET", "CLIENT_URL"].filter((name) => !process.env[name]);

export default async function handler(req, res) {
  if (missing.length) {
    res.writeHead(503, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify({ message: "The shop is still being set up." }));
    return;
  }
  return (await import("../dist/vercel.js")).default(req, res);
}
