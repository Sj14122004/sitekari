/** Google's own login button (Google Identity Services). */
interface GoogleId {
  initialize: (options: { client_id: string; callback: (response: { credential: string }) => void }) => void;
  renderButton: (parent: HTMLElement, options: Record<string, string | number>) => void;
}
declare global { interface Window { google?: { accounts: { id: GoogleId } } } }

let loading: Promise<GoogleId> | null = null;
let startedFor = "";
let receive: (credential: string) => void = () => {};

function loadScript() {
  loading ??= new Promise<GoogleId>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => (window.google ? resolve(window.google.accounts.id) : reject(new Error("Google login did not start")));
    script.onerror = () => { script.remove(); reject(new Error("Google login did not load")); };
    document.head.appendChild(script);
  }).catch((error) => { loading = null; throw error; });
  return loading;
}

/** Draws the button inside `parent` and passes on the signed login that Google returns. */
export async function drawGoogleButton(parent: HTMLElement, clientId: string, onCredential: (credential: string) => void) {
  const id = await loadScript();
  receive = onCredential;
  if (startedFor !== clientId) { // Google allows this once per page load
    id.initialize({ client_id: clientId, callback: (response) => receive(response.credential) });
    startedFor = clientId;
  }
  if (!parent.isConnected) return;
  parent.replaceChildren();
  id.renderButton(parent, { theme: "outline", size: "large", shape: "pill", text: "continue_with", logo_alignment: "center", width: Math.min(400, Math.max(200, parent.clientWidth)) });
}
