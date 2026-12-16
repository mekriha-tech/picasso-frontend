"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import SiteHeader from "@/components/home/SiteHeader";
import { useRegion } from "@/components/Price";
import { isOwnArtwork } from "@/lib/artist-self";
import { loadCurrentUser } from "@/lib/auth-api";
import { unavailableLabel } from "@/lib/availability";
import { getArtwork } from "@/lib/catalogue-api";
import { COUNTRIES } from "@/lib/countries";
import { ApiError, errorMessage } from "@/lib/errors";
import { formatINR } from "@/lib/format";
import { loginPath } from "@/lib/redirect";
import { requestQuote } from "@/lib/quotes-api";

const input =
  "h-12 w-full rounded-md border bg-accent px-3 text-base text-foreground outline-none transition-colors focus:border-foreground";

function Message({ title, children }) {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="text-2xl font-medium tracking-tight">{title}</h1>
      <div className="mt-3 text-muted-foreground">{children}</div>
    </div>
  );
}

function Field({ label, error, hint, children }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      {children({ id, invalid: Boolean(error), describedBy: error ? `${id}-e` : hint ? `${id}-h` : undefined, cls: `${input} ${error ? "border-destructive" : "border-ring/40"}` })}
      {hint && !error && (
        <p id={`${id}-h`} className="mt-1 text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-e`} className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

// A phone number with its country code: "+" then 8 to 15 digits; spaces, dots, dashes and brackets allowed.
const phoneOk = (value) => /^\+[\d\s().-]+$/.test(value.trim()) && /^\d{8,15}$/.test(value.replace(/\D/g, ""));

// Overseas buyers ask for a shipping price for one artwork. The owner replies on /quotes.
export default function QuoteRequestPage() {
  const { slug } = useParams();
  const pathname = usePathname();
  const router = useRouter();
  const region = useRegion();
  const countries = useMemo(() => COUNTRIES(), []);
  const [state, setState] = useState({ step: "loading" }); // loading | ready | own | unavailable | notfound | error
  const [values, setValues] = useState({ name: "", phone: "", line1: "", line2: "", city: "", state: "", postal_code: "", country: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [sending, setSending] = useState(false);
  const refs = useRef({});

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const user = await loadCurrentUser();
        if (!live) return;
        if (!user) return router.replace(loginPath(pathname));
        const artwork = await getArtwork(slug);
        if (!live) return;
        const own = await isOwnArtwork(user, artwork).catch(() => false);
        if (!live) return;
        if (own) return setState({ step: "own" });
        const ok = artwork.listing_type === "sale" && !unavailableLabel(artwork) && artwork.price;
        setValues((v) => ({ ...v, name: v.name || user.full_name || "" }));
        setState(ok ? { step: "ready", artwork } : { step: "unavailable", artwork });
      } catch (err) {
        if (live) setState({ step: err?.status === 404 ? "notfound" : "error" });
      }
    })();
    return () => {
      live = false;
    };
  }, [slug, pathname, router]);

  // The guessed country, until the visitor picks one.
  const country = values.country || (countries.some((c) => c.code === region?.country) ? region.country : "");
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  function validate() {
    const found = {};
    if (!values.name.trim()) found.name = "Enter the name for delivery.";
    if (!phoneOk(values.phone)) found.phone = "Enter the phone number with its country code, for example +44 7700 900123.";
    if (!values.line1.trim()) found.line1 = "Enter the first line of the address.";
    if (!values.city.trim()) found.city = "Enter the city.";
    if (!country) found.country = "Choose the country.";
    return found;
  }

  async function onSubmit(event) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    setFormError("");
    const first = ["name", "phone", "line1", "city", "country"].find((k) => found[k]);
    if (first) return refs.current[first]?.focus();
    setSending(true);
    try {
      await requestQuote({
        artwork_id: state.artwork.id,
        shipping_name: values.name.trim(),
        shipping_phone: values.phone.trim(),
        address: {
          line1: values.line1.trim(),
          ...(values.line2.trim() && { line2: values.line2.trim() }),
          city: values.city.trim(),
          ...(values.state.trim() && { state: values.state.trim() }),
          ...(values.postal_code.trim() && { postal_code: values.postal_code.trim() }),
          country,
        },
      });
      router.push("/quotes?requested=1");
    } catch (err) {
      setSending(false);
      if (err instanceof ApiError && err.status === 422 && Object.keys(err.fields).length) {
        setErrors({ phone: err.fields.shipping_phone, country: err.fields.country });
        setFormError(err.fields.shipping_phone || err.fields.country ? "" : err.message);
      } else {
        setFormError(errorMessage(err)); // the backend's own words
      }
    }
  }

  const artwork = state.artwork;
  let body;
  if (state.step === "loading") body = <Message title="Loading…" />;
  else if (state.step === "notfound") body = <Message title="Artwork not found" />;
  else if (state.step === "error") body = <Message title="Something went wrong">Please try again in a moment.</Message>;
  else if (state.step === "own") body = <Message title="Own Artwork">This is your own work, so a quote can’t be requested from your account.</Message>;
  else if (state.step === "unavailable") {
    body = (
      <Message title="This artwork can’t be bought right now">
        <p>It may be reserved, sold or not for sale. Please check the artwork’s page.</p>
        <Link href={`/artworks/${encodeURIComponent(slug)}`} className="mt-6 inline-flex min-h-11 items-center underline">
          Back to the artwork
        </Link>
      </Message>
    );
  } else {
    body = (
      <div className="mx-auto max-w-xl px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-medium tracking-tight">Request a shipping quote</h1>
        <p className="mt-2 text-muted-foreground">
          <span className="font-medium text-foreground">{artwork.title}</span>
          {artwork.artist?.display_name && <> by {artwork.artist.display_name}</>}, {formatINR(artwork.price)}. Tell us where it
          should go. We will price the shipping for this order and let you know, and you decide whether to go ahead. Asking costs
          nothing.
        </p>
        <form onSubmit={onSubmit} noValidate className="mt-6 space-y-5 rounded-2xl bg-card p-4 sm:p-6">
          <Field label="Full name" error={errors.name}>
            {({ id, invalid, describedBy, cls }) => (
              <input id={id} ref={(el) => (refs.current.name = el)} className={cls} autoComplete="name" value={values.name} onChange={set("name")} aria-invalid={invalid || undefined} aria-describedby={describedBy} />
            )}
          </Field>
          <Field label="Phone number" error={errors.phone} hint="With the country code, for example +44 7700 900123.">
            {({ id, invalid, describedBy, cls }) => (
              <input id={id} ref={(el) => (refs.current.phone = el)} className={cls} type="tel" inputMode="tel" autoComplete="tel" value={values.phone} onChange={set("phone")} aria-invalid={invalid || undefined} aria-describedby={describedBy} />
            )}
          </Field>
          <Field label="Country" error={errors.country}>
            {({ id, invalid, describedBy, cls }) => (
              <select id={id} ref={(el) => (refs.current.country = el)} className={cls} autoComplete="country" value={country} onChange={set("country")} aria-invalid={invalid || undefined} aria-describedby={describedBy}>
                <option value="">Choose a country</option>
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Address line 1" error={errors.line1}>
            {({ id, invalid, describedBy, cls }) => (
              <input id={id} ref={(el) => (refs.current.line1 = el)} className={cls} autoComplete="address-line1" value={values.line1} onChange={set("line1")} aria-invalid={invalid || undefined} aria-describedby={describedBy} />
            )}
          </Field>
          <Field label="Address line 2 (optional)">
            {({ id, cls }) => <input id={id} className={cls} autoComplete="address-line2" value={values.line2} onChange={set("line2")} />}
          </Field>
          <Field label="City" error={errors.city}>
            {({ id, invalid, describedBy, cls }) => (
              <input id={id} ref={(el) => (refs.current.city = el)} className={cls} autoComplete="address-level2" value={values.city} onChange={set("city")} aria-invalid={invalid || undefined} aria-describedby={describedBy} />
            )}
          </Field>
          <Field label="State or region (optional)">
            {({ id, cls }) => <input id={id} className={cls} autoComplete="address-level1" value={values.state} onChange={set("state")} />}
          </Field>
          <Field label="Postal code (optional)">
            {({ id, cls }) => <input id={id} className={cls} autoComplete="postal-code" value={values.postal_code} onChange={set("postal_code")} />}
          </Field>
          {formError && (
            <p role="alert" className="text-sm text-destructive">
              {formError}{" "}
              <Link href="/quotes" className="underline underline-offset-2">
                My shipping quotes
              </Link>
            </p>
          )}
          <button
            type="submit"
            disabled={sending}
            className="h-14 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {sending ? "Sending…" : "Request a shipping quote"}
          </button>
          <p className="text-center text-xs text-muted-foreground">
            Import duties and local taxes are not part of the price or the shipping, and are yours to pay.
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader
        right={
          <Link href={`/artworks/${encodeURIComponent(slug)}`} className="flex min-h-11 items-center text-muted-foreground">
            ← Back
          </Link>
        }
      />
      {body}
    </div>
  );
}
