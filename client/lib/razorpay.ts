/** Razorpay's payment window. Card details are typed there and never reach this website. */
export interface PaymentResult { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
export interface PaymentRequest { keyId: string; orderId: string; amount: number; currency: string }
interface Options {
  key: string; order_id: string; amount: number; currency: string; name: string; description: string;
  prefill: { name: string; email: string; contact: string }; theme: { color: string };
  handler: (result: PaymentResult) => void; modal: { ondismiss: () => void };
}
declare global { interface Window { Razorpay?: new (options: Options) => { open: () => void } } }

let loading: Promise<void> | null = null;
function loadScript() {
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => { script.remove(); reject(new Error("Razorpay did not load")); };
    document.head.appendChild(script);
  }).catch((error) => { loading = null; throw error; });
  return loading;
}

/** Resolves with the signed payment, or null when the visitor closes the window. */
export async function pay(request: PaymentRequest, shop: string, prefill: Options["prefill"]): Promise<PaymentResult | null> {
  await loadScript();
  const { Razorpay } = window;
  if (!Razorpay) throw new Error("Razorpay did not start");
  return new Promise((resolve) => {
    new Razorpay({
      key: request.keyId, order_id: request.orderId, amount: request.amount, currency: request.currency, name: shop, description: "Your order",
      prefill, theme: { color: "#1c1a1f" }, handler: resolve, modal: { ondismiss: () => resolve(null) },
    }).open();
  });
}
