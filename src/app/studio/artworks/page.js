"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ArtImage from "@/components/ArtImage";
import { ListingBadge, StatusBadge } from "@/components/studio/StatusBadge";
import { LISTING_CHOICES, LISTING_LABELS } from "@/lib/artwork-status";
import { errorMessage } from "@/lib/errors";
import { listMyArtworks } from "@/lib/studio-api";
import { cardImage } from "@/lib/images";

const FILTERS = [{ value: "", label: "All" }, ...LISTING_CHOICES.map((v) => ({ value: v, label: LISTING_LABELS[v] }))];

function NewLink({ children }) {
  return (
    <Link
      href="/studio/artworks/new"
      className="inline-flex min-h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground"
    >
      {children}
    </Link>
  );
}

export default function MyArtworksPage() {
  const [filter, setFilter] = useState("");
  // `key` records which filter the data belongs to, so a filter change shows "Loading".
  const [result, setResult] = useState({ key: null, items: [], cursor: null, error: null });
  const [more, setMore] = useState({ loading: false, error: null });

  useEffect(() => {
    let live = true;
    listMyArtworks({ listingType: filter })
      .then((page) => live && setResult({ key: filter, items: page.items, cursor: page.next_cursor, error: null }))
      .catch((err) => live && setResult({ key: filter, items: [], cursor: null, error: errorMessage(err) }));
    return () => {
      live = false;
    };
  }, [filter]);

  const loading = result.key !== filter;

  async function loadMore() {
    const key = result.key;
    setMore({ loading: true, error: null });
    try {
      const page = await listMyArtworks({ listingType: key, cursor: result.cursor });
      // Ignore the answer if the filter changed meanwhile.
      setResult((r) => (r.key === key ? { ...r, items: [...r.items, ...page.items], cursor: page.next_cursor } : r));
      setMore({ loading: false, error: null });
    } catch (err) {
      setMore({ loading: false, error: errorMessage(err) });
    }
  }

  return (
    <div className="space-y-5 rounded-2xl bg-card p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-medium tracking-tight">My artworks</h1>
        <NewLink>New artwork</NewLink>
      </div>

      <div role="group" aria-label="Filter by listing type" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={`min-h-11 rounded-full border px-4 text-sm ${
              filter === f.value ? "border-primary bg-primary text-primary-foreground" : "border-border-strong"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p role="status" className="text-muted-foreground">
          Loading your artworks…
        </p>
      ) : result.error ? (
        <p role="alert" className="text-destructive">
          {result.error}
        </p>
      ) : result.items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong px-6 py-12 text-center">
          <p className="text-muted-foreground">
            {filter ? "No artworks of this type yet." : "You haven’t added any artworks yet."}
          </p>
          {!filter && (
            <div className="mt-4">
              <NewLink>Add your first artwork</NewLink>
            </div>
          )}
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-5 min-[420px]:grid-cols-2 lg:grid-cols-3">
          {result.items.map((a) => (
            <li key={a.id}>
              <Link href={`/studio/artworks/${a.id}`} className="block rounded-lg border border-border p-2 hover:border-border-strong">
                <div className="aspect-square overflow-hidden rounded-md bg-muted">
                  <ArtImage src={cardImage(a)} alt="" className="h-full w-full object-cover" fallbackClassName="h-full" />
                </div>
                <p className="mt-2 truncate font-medium">{a.title}</p>
                <p className="mt-1 flex flex-wrap gap-1.5">
                  <StatusBadge status={a.status} />
                  <ListingBadge type={a.listing_type} />
                </p>
                {a.status === "draft" && a.review_note && (
                  <p className="mt-1 text-sm text-destructive">Sent back — open to read the note</p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {!loading && result.cursor && (
        <div className="text-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={more.loading}
            className="min-h-11 rounded-full border border-border-strong px-6 text-sm font-semibold disabled:opacity-50"
          >
            {more.loading ? "Loading…" : "Load more"}
          </button>
          {more.error && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {more.error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
