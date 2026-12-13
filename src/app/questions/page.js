"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import SiteHeader from "@/components/home/SiteHeader";
import useOrderList, { LoadMore } from "@/components/orders/useOrderList";
import { getArtwork } from "@/lib/catalogue-api";
import { errorMessage } from "@/lib/errors";
import { askQuestion, listQuestions } from "@/lib/questions-api";
import useSignedInPage from "@/lib/useSignedInPage";

const MAX = 2000;
const STATUS = { open: "Waiting for a reply", answered: "Answered", closed: "Closed" };
const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default function QuestionsPage() {
  const known = useSignedInPage("/questions");
  const list = useOrderList(listQuestions, known); // a cursor-paged list loader, not only orders
  const [about, setAbout] = useState(null); // { id, slug, title } from ?artwork=<slug>
  const [message, setMessage] = useState("");
  const [asked, setAsked] = useState([]); // sent from this page, shown first
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const slug = known && new URLSearchParams(window.location.search).get("artwork");
    if (!slug) return undefined;
    let live = true;
    getArtwork(slug)
      .then((a) => live && setAbout({ id: a.id, slug: a.slug, title: a.title }))
      .catch(() => live && setError("We could not find that artwork. You can still send your question."));
    return () => {
      live = false;
    };
  }, [known]);

  // From "Ask about shipping to your country": `ship` is the guessed country code, maybe empty.
  useEffect(() => {
    const code = known ? new URLSearchParams(window.location.search).get("ship") : null;
    if (code === null) return undefined;
    let live = true;
    const country = /^[A-Z]{2}$/.test(code) ? new Intl.DisplayNames(["en"], { type: "region" }).of(code) : "";
    queueMicrotask(() => {
      if (live) setMessage((m) => m || `Can you ship this artwork to my country? What would it cost?\nCountry: ${country}`);
    });
    return () => {
      live = false;
    };
  }, [known]);

  const items = [...asked, ...list.orders.filter((q) => !asked.some((a) => a.id === q.id))];

  async function send(e) {
    e.preventDefault();
    const text = message.trim();
    if (!text) return;
    setSending(true);
    setSent(false);
    setError("");
    try {
      const question = await askQuestion({ message: text, artworkId: about?.id });
      // The reply may not repeat the artwork, so fill it from what was asked about.
      if (question?.id) {
        setAsked((all) => [{ ...question, artwork: question.artwork ?? (about && { slug: about.slug, title: about.title }) }, ...all]);
      }
      setMessage("");
      setAbout(null);
      setSent(true);
    } catch (err) {
      setError(
        err?.status === 409
          ? "You already have 5 questions waiting for a reply. Please wait for an answer before asking another."
          : errorMessage(err),
      );
    } finally {
      setSending(false);
    }
  }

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
        <h1 className="text-3xl font-semibold tracking-tight">Ask a question</h1>
        <p className="mt-2 text-muted-foreground">We will reply here, and you will get a notification.</p>

        <form onSubmit={send} className="mt-6">
          {about && (
            <p className="mb-3 text-sm">
              About <span className="font-medium">{about.title}</span>{" "}
              <button type="button" onClick={() => setAbout(null)} className="min-h-11 px-1 underline underline-offset-2">
                Remove
              </button>
            </p>
          )}
          <label htmlFor="question" className="block text-sm font-medium">
            Your question
          </label>
          <textarea
            id="question"
            required
            maxLength={MAX}
            rows={5}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              setSent(false);
            }}
            className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-base"
          />
          <p className="mt-1 text-right text-xs text-muted-foreground">
            {message.length} / {MAX}
          </p>
          {error && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {error}
            </p>
          )}
          {sent && (
            <p role="status" className="mt-2 text-sm">
              Your question has been sent.
            </p>
          )}
          <button
            type="submit"
            disabled={sending || !known || !message.trim()}
            className="mt-3 min-h-11 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {sending ? "Sending…" : "Send question"}
          </button>
        </form>

        <h2 className="mt-10 text-xl font-semibold tracking-tight">Your questions</h2>
        {list.step === "loading" && (
          <p role="status" className="mt-4 text-muted-foreground">
            Loading…
          </p>
        )}
        {list.step === "error" && (
          <p role="alert" className="mt-4 text-destructive">
            {list.message}
          </p>
        )}
        {list.step === "ok" && items.length === 0 && <p className="mt-4 text-muted-foreground">You have not asked anything yet.</p>}
        {items.length > 0 && (
          <ul className="mt-4 space-y-4">
            {items.map((q) => (
              <li key={q.id} className="rounded-lg border border-border p-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  {STATUS[q.status] ?? q.status}
                  {q.created_at && <> · {day.format(new Date(q.created_at))}</>}
                </p>
                {q.artwork && (
                  <p className="mt-1 text-sm">
                    About{" "}
                    <Link href={`/artworks/${encodeURIComponent(q.artwork.slug)}`} className="underline">
                      {q.artwork.title}
                    </Link>
                  </p>
                )}
                <p className="mt-2 whitespace-pre-line break-words">{q.message}</p>
                {q.answer && (
                  <div className="mt-3 rounded-md bg-muted p-3">
                    <p className="text-xs font-medium text-muted-foreground">Reply from Canvico</p>
                    <p className="mt-1 whitespace-pre-line break-words">{q.answer}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        <LoadMore list={list} />
      </main>
    </div>
  );
}
