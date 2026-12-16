"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { errorMessage } from "@/lib/errors";
import { isAwaitingPayment } from "@/lib/orders";
import { getMyOrder, payOrder } from "@/lib/orders-api";
import { orderFromQuote } from "@/lib/quotes-api";
import { loadRazorpay } from "@/lib/razorpay";

const BRAND = "#6b0f2a"; // Canvico maroon

// The duties tick and the Pay button of a quote that is ready. The server makes the order from the
// quoted total (nothing is sent but the tick); Razorpay's window takes the card; the order is then
// confirmed and the buyer lands on it. Closing the window leaves "Resume payment": asking for the
// order again returns the same one while it awaits payment.
export default function QuotePay({ quote, user, pollMs = 3000 }) {
  const router = useRouter();
  const tickId = useId();
  const tickRef = useRef(null);
  const [accepted, setAccepted] = useState(false);
  const [phase, setPhase] = useState("idle"); // idle | working | open | dismissed | confirming | confirm-failed
  const [error, setError] = useState("");
  const [retryable, setRetryable] = useState(true);
  const [receipt, setReceipt] = useState(null); // what Razorpay returned, until the order is confirmed
  const [failedNote, setFailedNote] = useState(false);
  const orderIdRef = useRef(null);
  const doneRef = useRef(false);

  async function confirm(payment, orderId) {
    setPhase("confirming");
    setError("");
    try {
      const result = await payOrder(orderId, payment);
      doneRef.current = true;
      if (result?.state === "pending") {
        for (let i = 0; i < 5; i += 1) {
          await new Promise((resolve) => setTimeout(resolve, pollMs));
          const order = await getMyOrder(orderId).catch(() => null);
          if (order && !isAwaitingPayment(order)) break;
        }
      }
      router.push(`/orders/${encodeURIComponent(orderId)}?placed=1`);
    } catch (err) {
      setRetryable(!(err?.status && err.status < 500));
      setError(errorMessage(err));
      setPhase("confirm-failed");
    }
  }

  async function openCheckout({ order, razorpay }) {
    setFailedNote(false);
    orderIdRef.current = order.id;
    const Razorpay = await loadRazorpay();
    const checkout = new Razorpay({
      key: razorpay.key_id,
      order_id: razorpay.order_id,
      amount: razorpay.amount,
      currency: razorpay.currency,
      name: "Canvico",
      description: quote.artwork?.title,
      prefill: { name: quote.shipping_name, email: user?.email, contact: quote.shipping_phone },
      theme: { color: BRAND },
      handler: (response) => {
        setReceipt(response);
        confirm(response, order.id);
      },
      modal: { ondismiss: () => !doneRef.current && setPhase((p) => (p === "open" ? "dismissed" : p)) },
    });
    checkout.on("payment.failed", () => setFailedNote(true));
    setPhase("open");
    checkout.open();
  }

  async function pay() {
    if (!accepted) {
      setError("Please accept that import duties and local taxes are yours to pay.");
      tickRef.current?.focus();
      return;
    }
    setError("");
    setPhase("working");
    try {
      await openCheckout(await orderFromQuote(quote.id));
    } catch (err) {
      setError(errorMessage(err)); // the backend's own words, e.g. that the quote has expired
      setPhase("idle");
    }
  }

  const busy = phase === "working" || phase === "open" || phase === "confirming";
  return (
    <div className="mt-4">
      <label htmlFor={tickId} className="flex min-h-11 items-start gap-3 text-sm">
        <input
          id={tickId}
          ref={tickRef}
          type="checkbox"
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
          className="mt-1 h-6 w-6 shrink-0 accent-[#6b0f2a]"
        />
        <span>
          I accept that import duties and local taxes are mine to pay. I have read the{" "}
          <Link href="/shipping" target="_blank" className="underline underline-offset-2">
            Shipping and delivery policy
          </Link>{" "}
          and the{" "}
          <Link href="/refunds" target="_blank" className="underline underline-offset-2">
            Cancellation and refund policy
          </Link>
          .
        </span>
      </label>
      {failedNote && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          The payment didn’t go through. You can try again in the payment window, or press Resume payment.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
      {phase === "confirming" && (
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          Confirming your payment. Please don’t close this page…
        </p>
      )}
      {phase === "confirm-failed" ? (
        <div className="mt-3 rounded-lg border border-border p-4 text-sm">
          <p>
            We couldn’t confirm your order yet. Please don’t pay again. If money was taken from your account, check My
            orders or contact us and we’ll sort it out.
          </p>
          {retryable && receipt && (
            <button type="button" onClick={() => confirm(receipt, orderIdRef.current)} className="mt-3 h-12 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground">
              Try again
            </button>
          )}
          <div className="mt-2 flex flex-wrap justify-center gap-x-6">
            <Link href="/orders" className="flex min-h-11 items-center underline underline-offset-2">
              My orders
            </Link>
            <Link href="/contact" className="flex min-h-11 items-center underline underline-offset-2">
              Contact us
            </Link>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={pay}
          disabled={busy}
          className="mt-3 h-14 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {phase === "working" ? "Preparing payment…" : phase === "open" ? "Payment window open…" : phase === "dismissed" ? "Resume payment" : "Pay"}
        </button>
      )}
      <p className="mt-2 text-center text-xs text-muted-foreground">
        You pay in Indian rupees in Razorpay’s secure window. Canvico never sees your card details.
      </p>
    </div>
  );
}
