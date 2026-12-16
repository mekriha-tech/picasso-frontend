"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArtistTile, Rail, Section } from "@/components/home/Rails";
import { listArtists } from "@/lib/catalogue-api";
import { EMERGING, MASTER, TRUST_LINE } from "@/lib/tier";

// Masters lead and Emerging Artists follow as a section of their own: tiers are never mixed in a
// row. Each is its own request (the backend sample is newest first within a tier, not by tier).
// A tier that cannot be read, or has no one yet, is left out.
export default function ArtistTiers({ limit = 6 }) {
  const [rows, setRows] = useState({ master: undefined, emerging: undefined });

  useEffect(() => {
    let live = true;
    for (const tier of [MASTER, EMERGING]) {
      listArtists({ tier, limit })
        .then((page) => live && setRows((r) => ({ ...r, [tier]: page.items ?? [] })))
        .catch(() => live && setRows((r) => ({ ...r, [tier]: [] })));
    }
    return () => {
      live = false;
    };
  }, [limit]);

  const loading = rows.master === undefined || rows.emerging === undefined;
  if (!loading && !rows.master.length && !rows.emerging.length) {
    return (
      <Section title="Artists">
        <p className="text-muted-foreground">No artists to show yet.</p>
      </Section>
    );
  }
  return (
    <>
      {rows.master?.length > 0 && (
        <Section
          title="Master Artists"
          action={
            <Link href="/artists?tier=master" className="text-sm font-medium">
              See all →
            </Link>
          }
        >
          <Rail label="Master Artists">
            {rows.master.map((a) => (
              <ArtistTile key={a.slug} artist={a} className="w-40 shrink-0 snap-start md:w-52" />
            ))}
          </Rail>
        </Section>
      )}
      {rows.emerging?.length > 0 && (
        <Section
          title="Emerging Artists"
          action={
            <Link href="/artists?tier=emerging" className="text-sm font-medium">
              See all →
            </Link>
          }
        >
          <p className="-mt-3 mb-5 max-w-2xl text-sm text-muted-foreground">
            Start your collection with new voices. {TRUST_LINE}
          </p>
          <Rail label="Emerging Artists">
            {rows.emerging.map((a) => (
              <ArtistTile key={a.slug} artist={a} />
            ))}
          </Rail>
        </Section>
      )}
    </>
  );
}
