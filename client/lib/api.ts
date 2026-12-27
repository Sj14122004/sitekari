/** Browser-side calls to the Express API. Cookies carry the login, so every call sends credentials. */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly fields: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
  }
}

interface Options { method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"; body?: unknown; signal?: AbortSignal; /** Sends the request again after a lost connection. The server runs it only once. */ once?: boolean }

const SECONDS = 20;
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");

export async function api<T>(path: string, { method = "GET", body, signal, once }: Options = {}): Promise<T> {
  const headers: Record<string, string> = body === undefined ? {} : { "Content-Type": "application/json" };
  if (once) headers["Idempotency-Key"] = newKey();
  const send = () => {
    const limit = AbortSignal.timeout(SECONDS * 1000); // never wait forever
    return fetch(`${API_URL}/api${path}`, {
      method,
      credentials: "include",
      cache: "no-store",
      signal: signal ? AbortSignal.any([signal, limit]) : limit,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  };
  let response: Response;
  try {
    response = await (once ? send().catch(send) : send());
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError("We could not reach the server. Check your connection and try again.", 0);
  }
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(data?.message ?? "Something went wrong. Please try again.", response.status, data?.fields ?? {});
  }
  return data as T;
}
