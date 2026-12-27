"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import account from "@/components/account/account.module.css";
import { Field, FormNotes, SubmitButton } from "@/components/forms/Field";
import forms from "@/components/forms/forms.module.css";
import { useApiForm } from "@/components/forms/useApiForm";
import { useAuth } from "@/components/layout/AuthProvider";
import { useShop } from "@/components/layout/ShopProvider";
import { site } from "@/config/site";
import { reachedCheckout, returnToCheckout } from "@/lib/after-login";
import { api, ApiError } from "@/lib/api";
import { cartStore, countItems, totalPrice, UNKNOWN_CART } from "@/lib/cart";
import { money } from "@/lib/products";
import { pay, type PaymentRequest, type PaymentResult } from "@/lib/razorpay";
import type { ShopOrder, User } from "@/lib/types";
import { phone, required } from "@/lib/validation";
import { OrderLines } from "./OrderLines";

function DeliveryForm({ user, onPaid }: { user: User; onPaid: () => void }) {
  const { cart } = useShop();
  const router = useRouter();
  /** A payment that went through but that our server has not confirmed yet. */
  const [unconfirmed, setUnconfirmed] = useState<{ id: string; result: PaymentResult } | null>(null);
  const [checking, setChecking] = useState(false);
  const total = totalPrice(cart);

  function finish(id: string) {
    onPaid();
    cartStore.clear();
    router.replace(`/orders/${id}?new=1`);
  }
  async function confirm(id: string, result: PaymentResult) {
    await api(`/shop-orders/${id}/verify`, { method: "POST", body: result });
    finish(id);
  }
  const form = useApiForm({
    rules: {
      name: required("Enter your name."), phone,
      address: (value) => (value.length >= 5 ? undefined : "Enter your house number and street."),
      city: required("Enter your city."), state: required("Enter your state."),
      pin: (value) => (/^[1-9]\d{5}$/.test(value) ? undefined : "Enter a 6 digit PIN code."),
    },
    submit: async (values) => {
      const { order, payment } = await api<{ order: ShopOrder; payment: PaymentRequest | null }>("/shop-orders", {
        method: "POST", once: true, body: { ...values, total, items: cart.map(({ product, quantity }) => ({ id: product.id, quantity })) },
      });
      if (!payment) { finish(order.id); return; } // this basket was already paid for
      const result = await pay(payment, site.name, { name: values.name, email: user.email, contact: values.phone })
        .catch(() => { throw new ApiError("The payment window could not open. You have not been charged. Check your connection and try again.", 0); });
      if (!result) throw new ApiError("The payment was not finished. Your cart is still here, so you can try again.", 0);
      try { await confirm(order.id, result); } catch (error) {
        setUnconfirmed({ id: order.id, result });
        throw error;
      }
    },
  });
  async function checkAgain() {
    if (!unconfirmed) return;
    setChecking(true);
    try { await confirm(unconfirmed.id, unconfirmed.result); } catch (error) {
      form.setFailure(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      setChecking(false);
    }
  }
  if (unconfirmed) { // never offer to pay a second time here
    return (
      <>
        <FormNotes form={form} />
        <p>Your payment went through, but we have not confirmed your order yet. Do not pay again. Payment reference: <strong>{unconfirmed.result.razorpay_payment_id}</strong></p>
        <button type="button" className={`${forms.button} ${forms.ink}`} disabled={checking} onClick={checkAgain}>{checking ? "Checking" : "Confirm my order"}</button>
      </>
    );
  }
  return (
    <form className={forms.form} onSubmit={form.onSubmit} noValidate>
      <h2 className={account.heading}>Where should it go?</h2>
      <Field form={form} name="name" label="Full name" autoComplete="name" maxLength={80} defaultValue={user.name} />
      <Field form={form} name="phone" label="Phone" type="tel" autoComplete="tel" maxLength={20} defaultValue={user.phone} />
      <Field form={form} name="address" label="House number and street" autoComplete="street-address" maxLength={200} />
      <div className={account.pair}>
        <Field form={form} name="city" label="City" autoComplete="address-level2" maxLength={80} />
        <Field form={form} name="pin" label="PIN code" inputMode="numeric" autoComplete="postal-code" maxLength={6} />
      </div>
      <Field form={form} name="state" label="State" autoComplete="address-level1" maxLength={80} />
      <FormNotes form={form} />
      <SubmitButton form={form} label={`Pay ${money(total)}`} busy="Opening payment" />
      <p className={forms.hint}>You pay in Razorpay&apos;s secure window. We never see your card details.</p>
    </form>
  );
}

export function CheckoutPage() {
  const { user, status, retry } = useAuth(), { cart } = useShop();
  const [paid, setPaid] = useState(false);
  useEffect(() => { if (user) reachedCheckout(); }, [user]);
  const waiting = cart === UNKNOWN_CART || (status === "loading" && !user);

  return (
    <main className={account.page}>
      <div className="rings" />
      <div className={`${account.grid} ${account.top}`}>
        <div className={account.intro}>
          <h1 className="disp">Checkout</h1>
          {cart.length > 0 && <OrderLines lines={cart.map(({ product, quantity }) => ({ id: product.id, name: product.name, quantity, price: product.price }))} total={totalPrice(cart)} />}
          {cart.length > 0 && <p><Link className={forms.link} href="/cart">Change cart</Link></p>}
        </div>
        <div className={account.card}>
          {paid || waiting ? <p role="status">{paid ? "Opening your order" : "Loading your cart"}</p>
            : countItems(cart) === 0 ? <><p>Your cart is empty, so there is nothing to pay for.</p><Link className={`${forms.button} ${forms.ink}`} href="/shop">Go to the shop</Link></>
            : status === "failed" ? <><p role="alert" className={`${forms.notice} ${forms.bad}`}>We could not reach the server. Your cart is safe.</p><button type="button" className={`${forms.button} ${forms.ink}`} onClick={retry}>Try again</button></>
            : user ? <DeliveryForm key={user.id} user={user} onPaid={() => setPaid(true)} />
            : (
              <>
                <h2 className={account.heading}>Login to order</h2>
                <p>Your cart stays as it is, and you come straight back here.</p>
                <Link className={`${forms.button} ${forms.ink}`} href="/login" onClick={returnToCheckout}>Login</Link>
                <Link className={`${forms.button} ${forms.line}`} href="/signup" onClick={returnToCheckout}>Sign up</Link>
              </>
            )}
        </div>
      </div>
    </main>
  );
}
