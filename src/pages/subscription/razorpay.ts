/** Razorpay Checkout loader. Only the public key id from the server is used here. */

export interface RazorpayResult {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayOptions {
  key: string;
  order_id: string;
  amount?: number;
  currency: string;
  name?: string;
  description?: string;
  prefill?: { email?: string; contact?: string };
  handler: (result: RazorpayResult) => void;
  modal?: { ondismiss?: () => void };
}

export interface RazorpayCheckout {
  open: () => void;
  on?: (event: "payment.failed", handler: (response: unknown) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayCheckout;
  }
}

const SRC = "https://checkout.razorpay.com/v1/checkout.js";

export const loadRazorpay = async () => {
  if (window.Razorpay) return;
  // A script left over from a failed load would never fire again, so replace it.
  document.querySelector(`script[src="${SRC}"]`)?.remove();
  await new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Unable to load the payment window. Check your connection."));
    document.body.appendChild(script);
  });
  if (!window.Razorpay) throw new Error("The payment window did not start. Please try again.");
};
