"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import ArtImage from "@/components/ArtImage";
import CertificateBadge from "@/components/CertificateBadge";
import { ApiError, errorMessage } from "@/lib/errors";
import { formatINR } from "@/lib/format";
import { STATES, cleanPhone, isPincode } from "@/lib/india";
import { isAwaitingPayment } from "@/lib/orders";
import { getMyOrder, payOrder, purchaseArtwork } from "@/lib/orders-api";
import { loadRazorpay } from "@/lib/razorpay";

const BRAND = "#6b0f2a"; // Canvico maroon
const input =
  "h-12 w-full rounded-md border bg-accent px-3 text-base text-foreground outline-none transition-colors focus:border-foreground";

function Field({ label, error, hint, children }) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-foreground">
        {label}
      </label>
      {children({ id, describedBy, invalid: Boolean(error), cls: `${input} ${error ? "border-destructive" : "border-ring/40"}` })}
      {hint && !error && (
        <p id={hintId} className="mt-1 text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function timeLeft(due, now) {
  const ms = new Date(due).getTime() - now;
  if (!Number.isFinite(ms)) return null;
  const total = Math.max(0, Math.floor(ms / 1000));
  return { total, text: `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}` };
}

// The buying page for one artwork: order summary, delivery details, the policies checkbox, then
// Razorpay Checkout. Card details are entered in Razorpay's window only; nothing about the payment
// is logged here, and the ids Razorpay returns live in memory just long enough to confirm the order.
// `pollMs` is how often a payment that is authorized but not yet captured is re-checked (5 times).
export default function CheckoutFlow({ artwork, user, pollMs = 3000 }) {
  const router = useRouter();
  const [values, setValues] = useState({
    name: user.full_name ?? "",
    phone: "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    pincode: "",
  });
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  // idle | working (calling the API or opening Razorpay) | open | dismissed | confirming | confirm-failed
  const [phase, setPhase] = useState("idle");
  const [placed, setPlaced] = useState(null); // { order, razorpay }
  const [receipt, setReceipt] = useState(null); // what Razorpay returned, until the order is confirmed
  const [failedNote, setFailedNote] = useState(false);
  const [processing, setProcessing] = useState(false); // paid, waiting for Razorpay to capture
  const [retryable, setRetryable] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const refs = useRef({});
  const doneRef = useRef(false);

  const price = formatINR(artwork.price);
  const due = placed?.order?.payment_due_at;
  const left = due ? timeLeft(due, now) : null;
  const expired = Boolean(left && left.total === 0);

  useEffect(() => {
    if (!due || (phase !== "dismissed" && phase !== "open")) return undefined;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [due, phase]);

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  function validate() {
    const found = {};
    if (!values.name.trim()) found.name = "Enter the name for delivery.";
    if (!cleanPhone(values.phone)) found.phone = "Enter a 10-digit mobile number.";
    if (!values.line1.trim()) found.line1 = "Enter the first line of the address.";
    if (!values.city.trim()) found.city = "Enter the city.";
    if (!values.state) found.state = "Choose the state.";
    if (!isPincode(values.pincode.trim())) found.pincode = "Enter a 6-digit PIN code.";
    if (!agreed) found.agreed = "Please agree to continue.";
    return found;
  }

  function fail(found) {
    setErrors(found);
    const first = ["name", "phone", "line1", "city", "state", "pincode", "agreed"].find((k) => found[k]);
    refs.current[first]?.focus();
  }

  async function confirm(payment, orderId) {
    setPhase("confirming");
    setFormError(null);
    setProcessing(false);
    try {
      const result = await payOrder(orderId, payment);
      doneRef.current = true;
      if (result?.state === "pending") {
        // 202: authorized but not captured yet. The webhook finishes the order; look a few times.
        setProcessing(true);
        for (let i = 0; i < 5; i += 1) {
          await new Promise((resolve) => setTimeout(resolve, pollMs));
          const order = await getMyOrder(orderId).catch(() => null);
          if (order && !isAwaitingPayment(order)) break;
        }
      }
      router.push(`/orders/${encodeURIComponent(orderId)}?placed=1`);
    } catch (err) {
      // 400 and 409 are final answers (retrying cannot change them); network and 5xx may pass.
      setRetryable(!(err instanceof ApiError) || err.status >= 500);
      setFormError(errorMessage(err));
      setProcessing(false);
      setPhase("confirm-failed");
    }
  }

  async function openCheckout(order, razorpay) {
    setFailedNote(false);
    try {
      const Razorpay = await loadRazorpay();
      const checkout = new Razorpay({
        key: razorpay.key_id,
        order_id: razorpay.order_id,
        amount: razorpay.amount,
        currency: razorpay.currency,
        name: "Canvico",
        description: artwork.title,
        prefill: { name: values.name.trim(), email: user.email, contact: cleanPhone(values.phone) ?? "" },
        theme: { color: BRAND },
        handler: (response) => {
          setReceipt(response);
          confirm(response, order.id);
        },
        modal: {
          ondismiss: () => {
            if (!doneRef.current) setPhase((p) => (p === "open" ? "dismissed" : p));
          },
        },
      });
      checkout.on("payment.failed", () => setFailedNote(true));
      setPhase("open");
      checkout.open();
    } catch (err) {
      setFormError(errorMessage(err));
      setPhase(placed ? "dismissed" : "idle");
    }
  }

  async function onSubmit(event) {
    event.preventDefault();
    const found = validate();
    if (Object.keys(found).length) return fail(found);
    setErrors({});
    setFormError(null);
    setPhase("working");
    try {
      // Idempotent per artwork and buyer: pressing Pay again returns the same open order.
      const result = await purchaseArtwork(artwork.id, {
        shipping_name: values.name.trim(),
        shipping_phone: cleanPhone(values.phone),
        shipping_address: {
          line1: values.line1.trim(),
          ...(values.line2.trim() ? { line2: values.line2.trim() } : {}),
          city: values.city.trim(),
          state: values.state,
          pincode: values.pincode.trim(),
          country: "IN",
        },
      });
      setPlaced(result);
      setNow(Date.now());
      await openCheckout(result.order, result.razorpay);
    } catch (err) {
      setPhase("idle");
      if (err instanceof ApiError && err.status === 422 && Object.keys(err.fields).length) {
        setFormError(err.message);
      } else {
        // 409, 403, 503 and the rest: the backend's own words.
        setFormError(errorMessage(err));
      }
    }
  }

  const busy = phase === "working" || phase === "open" || phase === "confirming";
  const taken = Boolean(formError) && phase === "idle" && /no longer available/i.test(formError);

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-8 sm:px-6 md:grid-cols-[2fr_3fr]">
      <aside aria-label="Order summary" className="md:order-2 md:col-start-1 md:row-start-1">
        <div className="rounded-2xl bg-card p-4 sm:p-5">
          <div className="flex gap-4">
            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-md bg-muted">
              <ArtImage
                src={artwork.primary_preview_url ?? artwork.primary_image_url}
                alt={artwork.title}
                className="h-full w-full object-cover"
                fallbackClassName="h-full w-full"
              />
            </div>
            <div className="min-w-0">
              <h2 className="break-words text-lg font-medium leading-snug">{artwork.title}</h2>
              {artwork.artist?.display_name && (
                <p className="text-sm text-muted-foreground">by {artwork.artist.display_name}</p>
              )}
            </div>
          </div>
          <dl className="mt-4 border-t border-border pt-4 text-sm">
            <div className="flex justify-between text-base font-medium">
              <dt>Total</dt>
              <dd>{price}</dd>
            </div>
            <p className="mt-2 text-muted-foreground">Shipping within India included.</p>
          </dl>
          <CertificateBadge className="mt-3" />
        </div>
      </aside>

      <div className="md:col-start-2 md:row-start-1">
        <h1 className="text-2xl font-medium tracking-tight">Checkout</h1>

        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-5 rounded-2xl bg-card p-4 sm:p-6">
          <h2 className="text-lg font-medium">Delivery details</h2>
          <Field label="Full name" error={errors.name}>
            {({ id, describedBy, invalid, cls }) => (
              <input id={id} ref={(el) => (refs.current.name = el)} className={cls} autoComplete="name" value={values.name} onChange={set("name")} aria-invalid={invalid || undefined} aria-describedby={describedBy} />
            )}
          </Field>
          <Field label="Mobile number" error={errors.phone} hint="For the delivery person to reach you.">
            {({ id, describedBy, invalid, cls }) => (
              <input id={id} ref={(el) => (refs.current.phone = el)} className={cls} type="tel" inputMode="tel" autoComplete="tel" value={values.phone} onChange={set("phone")} aria-invalid={invalid || undefined} aria-describedby={describedBy} />
            )}
          </Field>
          <Field label="Address line 1" error={errors.line1}>
            {({ id, describedBy, invalid, cls }) => (
              <input id={id} ref={(el) => (refs.current.line1 = el)} className={cls} autoComplete="address-line1" value={values.line1} onChange={set("line1")} aria-invalid={invalid || undefined} aria-describedby={describedBy} />
            )}
          </Field>
          <Field label="Address line 2 (optional)">
            {({ id, cls }) => <input id={id} className={cls} autoComplete="address-line2" value={values.line2} onChange={set("line2")} />}
          </Field>
          <Field label="City" error={errors.city}>
            {({ id, describedBy, invalid, cls }) => (
              <input id={id} ref={(el) => (refs.current.city = el)} className={cls} autoComplete="address-level2" value={values.city} onChange={set("city")} aria-invalid={invalid || undefined} aria-describedby={describedBy} />
            )}
          </Field>
          <Field label="State" error={errors.state}>
            {({ id, describedBy, invalid, cls }) => (
              <select id={id} ref={(el) => (refs.current.state = el)} className={cls} autoComplete="address-level1" value={values.state} onChange={set("state")} aria-invalid={invalid || undefined} aria-describedby={describedBy}>
                <option value="">Choose a state</option>
                {STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="PIN code" error={errors.pincode}>
            {({ id, describedBy, invalid, cls }) => (
              <input id={id} ref={(el) => (refs.current.pincode = el)} className={cls} inputMode="numeric" autoComplete="postal-code" maxLength={6} value={values.pincode} onChange={set("pincode")} aria-invalid={invalid || undefined} aria-describedby={describedBy} />
            )}
          </Field>
          <p className="text-sm text-muted-foreground">Country: India. We deliver within India only.</p>

          <div>
            <label className="flex min-h-11 items-start gap-3 text-sm">
              <input
                type="checkbox"
                ref={(el) => (refs.current.agreed = el)}
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                aria-invalid={errors.agreed ? true : undefined}
                className="mt-1 h-6 w-6 shrink-0 accent-[#6b0f2a]"
              />
              <span>
                I agree to the{" "}
                <Link href="/terms" target="_blank" className="underline underline-offset-2">
                  Terms
                </Link>
                , the{" "}
                <Link href="/refunds" target="_blank" className="underline underline-offset-2">
                  Cancellation and refund policy
                </Link>{" "}
                and the{" "}
                <Link href="/shipping" target="_blank" className="underline underline-offset-2">
                  Shipping and delivery policy
                </Link>
                .
              </span>
            </label>
            {errors.agreed && <p className="mt-1 text-sm text-destructive">{errors.agreed}</p>}
          </div>

          {failedNote && (
            <p role="alert" className="text-sm text-destructive">
              The payment didn’t go through. You can try again in the payment window, or press Resume payment.
            </p>
          )}
          {formError && (
            <p role="alert" className="text-sm text-destructive">
              {formError}
              {/shipping quotes/i.test(formError) && (
                <>
                  {" "}
                  <Link href="/quotes" className="underline underline-offset-2">
                    My shipping quotes
                  </Link>
                </>
              )}
            </p>
          )}
          {artwork.reserved_by_me && phase === "idle" && !placed && (
            <p role="status" className="text-sm text-muted-foreground">
              You have an unfinished order for this artwork. Check your delivery details and pay to complete it.
            </p>
          )}
          {taken && (
            <p className="text-sm">
              <Link href="/home" className="underline underline-offset-2">
                Back to the gallery
              </Link>
            </p>
          )}

          {phase === "dismissed" && placed && (
            <div role="status" className="rounded-lg border border-border p-4 text-sm">
              <p>Your payment window was closed. The artwork is held for you for a short time.</p>
              {left && (
                <p className="mt-1 font-medium">
                  {expired ? "The hold has ended. Press Pay again to start again." : `Time left to pay: ${left.text}`}
                </p>
              )}
              {!expired && (
                <button
                  type="button"
                  onClick={() => openCheckout(placed.order, placed.razorpay)}
                  className="mt-3 h-12 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground"
                >
                  Resume payment
                </button>
              )}
            </div>
          )}

          {phase === "confirming" && (
            <p role="status" className="text-sm text-muted-foreground">
              {processing ? "Payment is being confirmed" : "Confirming your payment"}. Please don’t close this page…
            </p>
          )}
          {phase === "confirm-failed" && receipt && placed && (
            <div className="rounded-lg border border-border p-4 text-sm">
              <p>
                We couldn’t confirm your order yet. Please don’t pay again. If money was taken from your account,
                check My orders or contact us and we’ll sort it out.
              </p>
              {retryable && (
                <button
                  type="button"
                  onClick={() => confirm(receipt, placed.order.id)}
                  className="mt-3 h-12 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground"
                >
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
          )}

          {phase !== "confirm-failed" && phase !== "confirming" && (
            <button
              type="submit"
              disabled={busy}
              className="h-14 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {phase === "working" ? "Preparing payment…" : phase === "open" ? "Payment window open…" : `Pay ${price}`}
            </button>
          )}
          <p className="text-center text-xs text-muted-foreground">
            You pay in Razorpay’s secure window. Canvico never sees your card details.
          </p>
        </form>
      </div>
    </div>
  );
}
