"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ArtImage from "@/components/ArtImage";
import SiteHeader from "@/components/home/SiteHeader";
import useOrderList, { LoadMore } from "@/components/orders/useOrderList";
import { Estimate } from "@/components/Price";
import QuotePay from "@/components/quotes/QuotePay";
import { loadCurrentUser } from "@/lib/auth-api";
import { countryName } from "@/lib/countries";
import { formatINR } from "@/lib/format";
import { errorMessage } from "@/lib/errors";
import { cancelQuote, listQuotes } from "@/lib/quotes-api";
import { loginPath } from "@/lib/redirect";

const STATUS = {
  requested: "Waiting for a quote",
  quoted: "Quote ready",
  declined: "Declined",
  expired: "Expired",
  closed: "Closed",
  cancelled: "Cancelled",
  paid: "Paid",
};
const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const when = (value) => (value && !Number.isNaN(new Date(value).getTime()) ? day.format(new Date(value)) : null);

function Line({ label, children, strong }) {
  return (
    <div className={`flex justify-between gap-4 py-1 text-sm ${strong ? "border-t border-border pt-2 text-base font-medium" : ""}`}>
      <dt className={strong ? "" : "text-muted-foreground"}>{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

function QuoteCard({ quote: initial, user }) {
  const [quote, setQuote] = useState(initial);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  // Open (waiting or quoted) with no order awaiting payment: the buyer may withdraw it.
  const cancellable = (quote.status === "requested" || quote.status === "quoted") && !quote.order_id;

  async function cancel() {
    setCancelling(true);
    setCancelError("");
    try {
      setQuote(await cancelQuote(quote.id));
    } catch (err) {
      setCancelError(errorMessage(err)); // the backend's own words
    } finally {
      setCancelling(false);
    }
  }

  const art = quote.artwork ?? {};
  const a = quote.address ?? {};
  const place = [a.line1, a.line2, a.city, a.state, a.postal_code, a.country && countryName(a.country)].filter(Boolean).join(", ");
  return (
    <li className="rounded-2xl bg-card p-4 sm:p-5">
      <div className="flex gap-4">
        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-md bg-muted">
          <ArtImage src={art.primary_image_url} alt="" className="h-full w-full object-cover" fallbackClassName="h-full w-full" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-lg font-medium leading-snug">
            {art.slug ? (
              <Link href={`/artworks/${encodeURIComponent(art.slug)}`} className="underline underline-offset-2">
                {art.title}
              </Link>
            ) : (
              (art.title ?? "Artwork")
            )}
          </h2>
          {(art.artist?.display_name ?? art.artist_name) && (
            <p className="text-sm text-muted-foreground">by {art.artist?.display_name ?? art.artist_name}</p>
          )}
          <p className="mt-1 inline-block rounded-full border border-border-strong px-3 py-0.5 text-xs font-medium">
            {STATUS[quote.status] ?? quote.status}
          </p>
        </div>
      </div>
      {place && (
        <p className="mt-3 text-sm text-muted-foreground">
          Deliver to {quote.shipping_name}, {place}
        </p>
      )}

      {quote.status === "requested" && (
        <p className="mt-3 text-sm">We are working out the shipping for this order. You will get a notification when the quote is ready.</p>
      )}
      {quote.status === "quoted" && (
        <>
          <dl className="mt-3">
            <Line label="Artwork">{formatINR(quote.artwork_price)}</Line>
            <Line label="Shipping">{formatINR(quote.shipping_amount)}</Line>
            <Line label="Total" strong>
              {formatINR(quote.total)} <Estimate amount={quote.total} className="block text-sm font-normal text-muted-foreground" />
            </Line>
          </dl>
          <p className="mt-1 text-xs text-muted-foreground">
            You pay in Indian rupees. Import duties and local taxes are not included.
            {when(quote.expires_at) && <> This quote is valid until {when(quote.expires_at)}.</>}
          </p>
          {quote.note && <p className="mt-2 whitespace-pre-line break-words text-sm">{quote.note}</p>}
          <QuotePay quote={quote} user={user} />
        </>
      )}
      {quote.status === "declined" && (
        <p className="mt-3 text-sm">
          We can’t ship this order.
          {quote.decline_reason && <span className="block whitespace-pre-line break-words text-muted-foreground">{quote.decline_reason}</span>}
        </p>
      )}
      {quote.status === "expired" && (
        <p className="mt-3 text-sm">
          This quote has expired.{" "}
          {art.slug && (
            <Link href={`/artworks/${encodeURIComponent(art.slug)}/quote`} className="underline underline-offset-2">
              Request a new one
            </Link>
          )}
        </p>
      )}
      {quote.status === "cancelled" && (
        <p className="mt-3 text-sm">
          You cancelled this request.{" "}
          {art.slug && (
            <Link href={`/artworks/${encodeURIComponent(art.slug)}/quote`} className="underline underline-offset-2">
              Request again
            </Link>
          )}
        </p>
      )}
      {quote.status === "closed" && <p className="mt-3 text-sm">This quote was closed because the artwork is no longer available.</p>}
      {quote.status === "paid" && quote.order_id && (
        <p className="mt-3 text-sm">
          <Link href={`/orders/${encodeURIComponent(quote.order_id)}`} className="underline underline-offset-2">
            View your order
          </Link>
        </p>
      )}
      {cancellable && (
        <div className="mt-2">
          <button type="button" onClick={cancel} disabled={cancelling} className="min-h-11 text-sm underline underline-offset-2 disabled:opacity-60">
            {cancelling ? "Cancelling…" : "Cancel this request"}
          </button>
          {cancelError && (
            <p role="alert" className="text-sm text-destructive">
              {cancelError}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

// The buyer's shipping quotes: ask, wait, then see the price and pay it.
export default function QuotesPage() {
  const router = useRouter();
  const [user, setUser] = useState(undefined); // undefined until known
  const [requested, setRequested] = useState(false);
  const list = useOrderList(listQuotes, Boolean(user));

  useEffect(() => {
    let live = true;
    loadCurrentUser()
      .then((me) => {
        if (!live) return;
        if (me) {
          setUser(me);
          setRequested(new URLSearchParams(window.location.search).get("requested") === "1");
        } else router.replace(loginPath("/quotes"));
      })
      .catch(() => live && setUser({})); // can't tell: let the API answer
    return () => {
      live = false;
    };
  }, [router]);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader
        right={
          <Link href="/home" className="flex min-h-11 items-center text-muted-foreground">
            ← Home
          </Link>
        }
      />
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">My shipping quotes</h1>
        {requested && (
          <p role="status" className="mt-4 rounded-lg bg-card p-4 text-sm">
            Your request has been sent. We will price the shipping and you will get a notification.
          </p>
        )}
        {list.step === "loading" && (
          <p role="status" className="mt-6 text-muted-foreground">
            Loading…
          </p>
        )}
        {list.step === "error" && (
          <p role="alert" className="mt-6 text-destructive">
            {list.message}
          </p>
        )}
        {list.step === "ok" &&
          (list.orders.length === 0 ? (
            <p className="mt-6 text-muted-foreground">
              No quotes yet. On an artwork’s page outside India, choose Request a shipping quote.{" "}
              <Link href="/home" className="underline">
                Browse the gallery
              </Link>
              .
            </p>
          ) : (
            <>
              <ul className="mt-6 space-y-4">
                {list.orders.map((quote) => (
                  <QuoteCard key={quote.id} quote={quote} user={user} />
                ))}
              </ul>
              <LoadMore list={list} />
            </>
          ))}
      </main>
    </div>
  );
}
