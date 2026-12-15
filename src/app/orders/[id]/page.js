"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ArtImage from "@/components/ArtImage";
import CertificateBadge from "@/components/CertificateBadge";
import SiteHeader from "@/components/home/SiteHeader";
import { loadCurrentUser } from "@/lib/auth-api";
import { countryName } from "@/lib/countries";
import { formatINR } from "@/lib/format";
import { errorMessage } from "@/lib/errors";
import { isAwaitingPayment, orderAmount, orderDate, orderStatusLabel } from "@/lib/orders";
import { getMyOrder } from "@/lib/orders-api";
import { loginPath } from "@/lib/redirect";

function Row({ label, children }) {
  if (!children) return null;
  return (
    <div className="flex justify-between gap-4 border-b border-border py-2 text-sm last:border-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

// One order. Also the confirmation page: payment sends the buyer here with ?placed=1.
export default function OrderPage() {
  const { id } = useParams();
  const router = useRouter();
  const [state, setState] = useState({ step: "loading" }); // loading | ok | error
  const [placed, setPlaced] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        if (!(await loadCurrentUser())) return router.replace(loginPath(`/orders/${id}`));
        const order = await getMyOrder(id);
        if (!live) return;
        setPlaced(new URLSearchParams(window.location.search).get("placed") === "1");
        setState({ step: "ok", order });
      } catch (err) {
        if (live) setState({ step: "error", message: errorMessage(err) });
      }
    })();
    return () => {
      live = false;
    };
  }, [id, router]);

  const order = state.order;
  const art = order?.artwork ?? {};
  const address = order?.shipping_address;
  // An overseas order was priced from a shipping quote: its address has a country, not a state and PIN.
  const overseas = order?.overseas_address;
  const awaiting = order && isAwaitingPayment(order);
  const bought = order && !["Cancelled", "Refunded"].includes(orderStatusLabel(order.status));

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader
        right={
          <Link href="/orders" className="flex min-h-11 items-center text-muted-foreground">
            ← My orders
          </Link>
        }
      />
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        {state.step === "loading" && (
          <p role="status" className="text-muted-foreground">
            Loading…
          </p>
        )}
        {state.step === "error" && (
          <p role="alert" className="text-destructive">
            {state.message}
          </p>
        )}
        {state.step === "ok" && (
          <>
            {placed && !awaiting ? (
              <div role="status" className="mb-6 rounded-2xl bg-card p-5">
                <h1 className="text-2xl font-semibold tracking-tight">Thank you for your order</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  Your payment is confirmed. We’ll arrange delivery and keep this page up to date.
                </p>
              </div>
            ) : placed ? (
              <div role="status" className="mb-6 rounded-2xl bg-card p-5">
                <h1 className="text-2xl font-semibold tracking-tight">We’re confirming your payment</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  This can take a moment. Please don’t pay again; check this page shortly.
                </p>
              </div>
            ) : (
              <h1 className="mb-6 text-3xl font-semibold tracking-tight">Order</h1>
            )}

            <div className="rounded-2xl bg-card p-4 sm:p-6">
              <div className="flex gap-4">
                <div className="h-24 w-24 shrink-0 overflow-hidden rounded-md bg-muted">
                  <ArtImage
                    src={art.primary_preview_url ?? art.primary_image_url}
                    alt={art.title ?? "Artwork"}
                    className="h-full w-full object-cover"
                    fallbackClassName="h-full w-full"
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="break-words text-lg font-medium leading-snug">
                    {art.slug ? (
                      <Link href={`/artworks/${encodeURIComponent(art.slug)}`} className="underline underline-offset-2">
                        {art.title}
                      </Link>
                    ) : (
                      (art.title ?? "Artwork")
                    )}
                  </h2>
                  {art.artist?.display_name && (
                    <p className="text-sm text-muted-foreground">by {art.artist.display_name}</p>
                  )}
                </div>
              </div>

              <dl className="mt-4">
                <Row label="Order number">{order.order_number}</Row>
                <Row label="Status">
                  <strong>{orderStatusLabel(order.status)}</strong>
                </Row>
                {overseas && <Row label="Artwork">{formatINR(order.artwork_amount)}</Row>}
                {overseas && <Row label="Shipping">{formatINR(order.shipping_amount)}</Row>}
                <Row label="Total">{orderAmount(order)}</Row>
                <Row label="Ordered">{orderDate(order.created_at)}</Row>
                <Row label="Deliver to">
                  {order.shipping_name && (
                    <span className="block">
                      {order.shipping_name}
                      {overseas && (
                        <>
                          <br />
                          {[overseas.line1, overseas.line2, overseas.city, overseas.state, overseas.postal_code, overseas.country && countryName(overseas.country)]
                            .filter(Boolean)
                            .join(", ")}
                        </>
                      )}
                      {address && (
                        <>
                          <br />
                          {[address.line1, address.line2, address.city, address.state, address.pincode]
                            .filter(Boolean)
                            .join(", ")}
                        </>
                      )}
                    </span>
                  )}
                </Row>
              </dl>
              <p className="mt-2 text-xs text-muted-foreground">
                {overseas ? "Import duties and local taxes are not included." : "Shipping within India included."}
              </p>
              {bought && <CertificateBadge className="mt-3" />}

              {awaiting && art.slug && (
                <Link
                  href={`/artworks/${encodeURIComponent(art.slug)}/checkout`}
                  className="mt-5 flex h-12 items-center justify-center rounded-full bg-primary text-base font-semibold text-primary-foreground"
                >
                  Continue to payment
                </Link>
              )}
            </div>
            <p className="mt-6 text-sm text-muted-foreground">
              Questions about this order? See our{" "}
              <Link href="/contact" className="underline">
                contact page
              </Link>
              .
            </p>
          </>
        )}
      </main>
    </div>
  );
}
