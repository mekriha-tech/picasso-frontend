"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import SiteHeader from "@/components/home/SiteHeader";
import WorkSlot from "@/components/artist-request/WorkSlot";
import LicenceCheckbox from "@/components/LicenceCheckbox";
import ProtectionCard from "@/components/ProtectionCard";
import ProtectionNotice from "@/components/ProtectionNotice";
import {
  getMyApplication,
  removeWorkPhoto,
  saveApplication,
  saveWork,
  submitApplication,
  uploadWorkPhoto,
} from "@/lib/artist-application-api";
import { loadCurrentUser } from "@/lib/auth-api";
import { PROTECT_CLASS, protectProps } from "@/lib/protect";
import { ApiError, errorMessage } from "@/lib/errors";
import { cleanPhone } from "@/lib/india";
import { licenceError } from "@/lib/licence";
import { loginPath } from "@/lib/redirect";
import { checkImageFile } from "@/lib/upload";
import useFreshUser from "@/lib/useFreshUser";

const PAGE = "/become-an-artist";
const REAPPLY_DAYS = 30; // the backend's cooldown after a rejection
// A work photo slot. saved: the photo already on the server; file/local: one picked but not sent.
const EMPTY_SLOT = { file: null, local: null, saved: null, title: "", error: null, titleError: null, progress: null };

function slotsFrom(app) {
  return [0, 1].map((i) => {
    const w = app?.status === "draft" ? app.works?.find((x) => x.slot_index === i) : null;
    return w ? { ...EMPTY_SLOT, saved: w.preview_url ?? w.image_url, title: w.title ?? "" } : EMPTY_SLOT;
  });
}

const revoke = (url) => url && URL.revokeObjectURL?.(url);
const inputCls =
  "h-12 w-full rounded-md border border-ring/40 bg-accent px-3 text-base text-foreground outline-none focus:border-foreground aria-[invalid=true]:border-destructive";

const prettyDate = (value) => {
  const d = value ? new Date(value) : null;
  return d && !Number.isNaN(d.getTime())
    ? d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
    : null;
};

function Field({ id, label, hint, error, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

// "Request for Artist profile": a collector asks to become an artist. One short form (name, phone,
// contact email), then a confirmation and the status of the request.
export default function BecomeAnArtistPage() {
  const router = useRouter();
  const [state, setState] = useState({ step: "loading" }); // loading | form | review | artist | error
  const [user, setUser] = useState(null);
  const [app, setApp] = useState(null);
  const [values, setValues] = useState({ name: "", phone: "", email: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [licence, setLicence] = useState(false);
  const [licenceMessage, setLicenceMessage] = useState(null);
  const [checking, setChecking] = useState(false);
  const refs = useRef({});
  const [slots, setSlots] = useState(() => slotsFrom(null));
  const setSlot = (i, patch) => setSlots((all) => all.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  // Object URLs of picked files, released when replaced, removed or when the page goes away.
  const urls = useRef([null, null]);
  useEffect(() => {
    const held = urls.current;
    return () => held.forEach(revoke);
  }, []);

  function pickPhoto(i, file) {
    const problem = checkImageFile(file);
    if (problem) return setSlot(i, { error: problem });
    revoke(urls.current[i]);
    urls.current[i] = URL.createObjectURL(file);
    setSlot(i, { file, local: urls.current[i], error: null });
  }

  async function removePhoto(i) {
    setSlot(i, { error: null });
    try {
      if (slots[i].saved) await removeWorkPhoto(i);
      revoke(urls.current[i]);
      urls.current[i] = null;
      setSlot(i, EMPTY_SLOT);
    } catch (err) {
      setSlot(i, { error: errorMessage(err, "The photo could not be removed. Please try again.") });
    }
  }

  // Uploads the picked photos and names every work. Returns false if a photo did not go through.
  async function sendWorks() {
    for (const [i, slot] of slots.entries()) {
      if (!slot.file && !slot.saved) continue;
      if (slot.file) {
        setSlot(i, { progress: 0, error: null });
        try {
          const sent = await uploadWorkPhoto(i, slot.file, { onProgress: (p) => setSlot(i, { progress: p }) });
          setSlot(i, { progress: null, file: null, saved: sent.preview_url ?? sent.image_url });
        } catch (err) {
          setSlot(i, { progress: null, error: errorMessage(err, "The photo could not be uploaded. Please try again.") });
          return false;
        }
      }
      await saveWork(i, { title: slot.title.trim() });
    }
    return true;
  }

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const me = await loadCurrentUser({ force: true });
        if (!live) return;
        if (!me) return router.replace(loginPath(PAGE));
        setUser(me);
        if (me.is_admin || me.artist_profile_id) return setState({ step: "artist" });
        const existing = await getMyApplication();
        if (!live) return;
        setApp(existing);
        const open = existing && ["submitted", "under_review"].includes(existing.status);
        setValues({
          name: existing?.full_name ?? me.full_name ?? "",
          phone: existing?.phone ?? "",
          email: existing?.contact_email ?? me.email ?? "",
        });
        setSlots(slotsFrom(existing));
        setState({ step: open ? "review" : "form" });
      } catch (err) {
        if (live) setState({ step: "error", message: errorMessage(err) });
      }
    })();
    return () => {
      live = false;
    };
  }, [router]);

  // An admin may approve while this page is open: the next /auth/me says the user is an artist.
  const onFreshUser = useCallback((me) => {
    setUser(me);
    if (me.artist_profile_id) setState({ step: "artist" });
  }, []);
  useFreshUser(onFreshUser, state.step === "review");

  async function checkStatus() {
    setChecking(true);
    try {
      const me = await loadCurrentUser({ force: true });
      if (me) {
        setUser(me);
        if (me.artist_profile_id) return setState({ step: "artist" });
      }
      setApp(await getMyApplication());
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setChecking(false);
    }
  }

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  async function onSubmit(event) {
    event.preventDefault();
    const found = {};
    if (!values.name.trim()) found.name = "Enter your name.";
    if (!cleanPhone(values.phone)) found.phone = "Enter a 10-digit mobile number.";
    if (values.email.trim() && !/^\S+@\S+\.\S+$/.test(values.email.trim())) found.email = "Enter a valid email address.";
    const untitled = slots.map((s) => (s.file || s.saved) && !s.title.trim());
    untitled.forEach((missing, i) => setSlot(i, { titleError: missing ? "Give this work a title." : null }));
    setErrors(found);
    setFormError(null);
    setLicenceMessage(null);
    const first = ["name", "phone", "email"].find((k) => found[k]);
    if (first) return refs.current[first]?.focus();
    if (untitled.some(Boolean)) return refs.current[`work${untitled.indexOf(true)}`]?.focus();

    setBusy(true);
    try {
      await saveApplication({
        full_name: values.name.trim(),
        phone: cleanPhone(values.phone),
        contact_email: values.email.trim() || null,
      });
      if (!(await sendWorks())) {
        setFormError("A photo didn’t upload. Try again, or remove it to send without it.");
        return;
      }
      setApp(await submitApplication(licence));
      setState({ step: "review" });
    } catch (err) {
      const refused = licenceError(err);
      if (refused) {
        setLicenceMessage(refused);
      } else if (err instanceof ApiError) {
        // The backend's words, next to the field they are about when it names one.
        const mapped = {};
        if (err.fields.phone) mapped.phone = err.fields.phone;
        if (err.fields.contact_email) mapped.email = err.fields.contact_email;
        if (err.fields.full_name) mapped.name = err.fields.full_name;
        setErrors(mapped);
        const other = Object.entries(err.fields).filter(([k]) => !["phone", "contact_email", "full_name"].includes(k));
        const general = err.general ?? (other.length ? other.map(([, v]) => v).join(" ") : null);
        setFormError(Object.keys(mapped).length && !general ? null : (general ?? err.message));
        const firstBad = ["name", "phone", "email"].find((k) => mapped[k]);
        refs.current[firstBad]?.focus();
      } else {
        setFormError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  }

  const rejected = app?.status === "rejected" || (!app && user?.artist_status === "rejected");
  const reviewed = prettyDate(app?.reviewed_at);
  const reapply = app?.reviewed_at ? prettyDate(new Date(new Date(app.reviewed_at).getTime() + REAPPLY_DAYS * 86400000)) : null;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader
        right={
          <Link href="/home" className="flex min-h-11 items-center text-muted-foreground">
            ← Home
          </Link>
        }
      />
      <main className="mx-auto max-w-md px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">Request for Artist profile</h1>

        {state.step === "loading" && (
          <p role="status" className="mt-6 text-muted-foreground">
            Loading…
          </p>
        )}
        {state.step === "error" && (
          <p role="alert" className="mt-6 text-destructive">
            {state.message}
          </p>
        )}

        {state.step === "artist" && (
          <div role="status" className="mt-6 rounded-2xl bg-card p-5 sm:p-8">
            <h2 className="text-lg font-medium">{user?.is_admin ? "You’re an admin" : "You’re an artist"}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {user?.is_admin ? "There is nothing to request." : "Your artist profile is ready. Your studio is where your artworks live."}
            </p>
            {!user?.is_admin && (
              <Link
                href="/studio"
                className="mt-6 flex h-12 items-center justify-center rounded-full bg-primary text-base font-semibold text-primary-foreground"
              >
                Open your studio
              </Link>
            )}
          </div>
        )}

        {state.step === "review" && (
          <div role="status" className="mt-6 rounded-2xl bg-card p-5 sm:p-8">
            <h2 className="text-lg font-medium">Thank you, your request is with us</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              We’ll review it and get back to you. You’ll see the result here.
            </p>
            <dl className="mt-4 text-sm">
              <div className="flex justify-between gap-4 border-b border-border py-2">
                <dt className="text-muted-foreground">Status</dt>
                <dd>{app?.status === "under_review" ? "Being reviewed" : "Waiting for review"}</dd>
              </div>
              {app?.works?.length > 0 && (
                <div className="flex justify-between gap-4 border-b border-border py-2">
                  <dt className="text-muted-foreground">Works</dt>
                  <dd className="flex flex-wrap justify-end gap-2">
                    {app.works.map((w) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={w.slot_index}
                        src={w.preview_url ?? w.image_url}
                        alt={w.title}
                        {...protectProps}
                        className={`h-16 w-16 rounded object-cover ${PROTECT_CLASS}`}
                      />
                    ))}
                  </dd>
                </div>
              )}
              {prettyDate(app?.submitted_at) && (
                <div className="flex justify-between gap-4 border-b border-border py-2">
                  <dt className="text-muted-foreground">Sent</dt>
                  <dd>{prettyDate(app.submitted_at)}</dd>
                </div>
              )}
              {app?.phone && (
                <div className="flex justify-between gap-4 border-b border-border py-2">
                  <dt className="text-muted-foreground">Phone</dt>
                  <dd>{app.phone}</dd>
                </div>
              )}
              {app?.contact_email && (
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-muted-foreground">Contact email</dt>
                  <dd className="break-all text-right">{app.contact_email}</dd>
                </div>
              )}
            </dl>
            {formError && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {formError}
              </p>
            )}
            <button
              type="button"
              onClick={checkStatus}
              disabled={checking}
              className="mt-4 min-h-11 rounded-full border border-border-strong px-6 text-sm disabled:opacity-60"
            >
              {checking ? "Checking…" : "Check status"}
            </button>
          </div>
        )}

        {state.step === "form" && (
          <>
            {rejected && (
              <div role="status" className="mt-4 rounded-lg border border-border p-4 text-sm">
                <p className="font-medium">Your last request wasn’t approved.</p>
                {app?.rejection_reason && <p className="mt-1">{app.rejection_reason}</p>}
                {reapply && reviewed && (
                  <p className="mt-1 text-muted-foreground">
                    Reviewed on {reviewed}. You can ask again from {reapply}.
                  </p>
                )}
              </div>
            )}
            <p className="mt-3 text-sm text-muted-foreground">
              Tell us how to reach you. We’ll review your request and get back to you.
            </p>
            <ProtectionCard className="mt-6" />
            <form onSubmit={onSubmit} noValidate className="mt-6 space-y-5 rounded-2xl bg-card p-5 sm:p-8">
              <Field id="ar-name" label="Display name" hint="The name shown on your artist page." error={errors.name}>
                <input
                  id="ar-name"
                  ref={(el) => (refs.current.name = el)}
                  className={inputCls}
                  autoComplete="name"
                  value={values.name}
                  onChange={set("name")}
                  aria-invalid={errors.name ? true : undefined}
                  aria-describedby={errors.name ? "ar-name-error" : "ar-name-hint"}
                />
              </Field>
              <Field id="ar-phone" label="Phone number" hint="An Indian mobile number." error={errors.phone}>
                <input
                  id="ar-phone"
                  ref={(el) => (refs.current.phone = el)}
                  className={inputCls}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={values.phone}
                  onChange={set("phone")}
                  aria-invalid={errors.phone ? true : undefined}
                  aria-describedby={errors.phone ? "ar-phone-error" : "ar-phone-hint"}
                />
              </Field>
              <Field id="ar-email" label="Contact email" hint="We’ll write to this address." error={errors.email}>
                <input
                  id="ar-email"
                  ref={(el) => (refs.current.email = el)}
                  className={inputCls}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={values.email}
                  onChange={set("email")}
                  aria-invalid={errors.email ? true : undefined}
                  aria-describedby={errors.email ? "ar-email-error" : "ar-email-hint"}
                />
              </Field>

              <fieldset className="space-y-3">
                <legend className="text-sm font-medium">Your work (optional)</legend>
                <p className="text-sm text-muted-foreground">Add up to 2 photos of your paintings.</p>
                <ProtectionNotice />
                {slots.map((slot, i) => (
                  <WorkSlot
                    key={i}
                    index={i}
                    photo={slot.local ?? slot.saved}
                    title={slot.title}
                    titleError={slot.titleError}
                    titleRef={(el) => (refs.current[`work${i}`] = el)}
                    error={slot.error}
                    progress={slot.progress}
                    disabled={busy}
                    onPick={(file) => pickPhoto(i, file)}
                    onRemove={() => removePhoto(i)}
                    onTitle={(title) => setSlot(i, { title, titleError: null })}
                  />
                ))}
              </fieldset>

              {!app?.licence_accepted_at && (
                <LicenceCheckbox checked={licence} onChange={setLicence} error={licenceMessage} disabled={busy} />
              )}

              {formError && (
                <p role="alert" className="text-sm text-destructive">
                  {formError}
                </p>
              )}
              <button
                type="submit"
                disabled={busy}
                className="h-14 w-full rounded-full bg-primary text-base font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                {busy ? "Sending…" : "Send request"}
              </button>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
