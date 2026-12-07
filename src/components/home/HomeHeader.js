"use client";

import Link from "next/link";
import { useState } from "react";
import AccountMenu from "@/components/home/AccountMenu";

const EXPLORE = [{ label: "Artworks" }, { label: "Auctions" }, { label: "Upcoming Exhibition" }, { label: "VR Gallery", href: "/gallery" }];

export default function HomeHeader({ user, onSearch, onSignOut }) {
  const [exploreOpen, setExploreOpen] = useState(false);
  const [query, setQuery] = useState("");

  return (
    <header className="relative z-20 border-b border-border bg-background">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-6">
        <Link href="/home" className="text-xl font-semibold tracking-tight text-brand">
          Picasso
        </Link>

        <nav className="hidden items-center gap-6 text-sm md:flex">
          <Link href="/home" className="text-brand">
            Home
          </Link>
          <div className="relative">
            <button
              type="button"
              aria-expanded={exploreOpen}
              onClick={() => setExploreOpen((o) => !o)}
              className="flex items-center gap-1"
            >
              Explore <span aria-hidden>▾</span>
            </button>
            {exploreOpen && (
              <ul className="absolute left-0 top-full mt-2 w-48 rounded-lg border border-border bg-popover p-2 text-sm shadow-md">
                {EXPLORE.map((item) =>
                  item.href ? (
                    <li key={item.label}>
                      <Link href={item.href} className="block px-3 py-1.5">
                        {item.label}
                      </Link>
                    </li>
                  ) : (
                    <li key={item.label} className="px-3 py-1.5 text-muted-foreground">
                      {item.label} <span className="text-xs">· soon</span>
                    </li>
                  ),
                )}
              </ul>
            )}
          </div>
          <span className="text-muted-foreground">About</span>
          <span className="text-muted-foreground">Contact</span>
        </nav>

        <form
          role="search"
          className="ml-auto hidden max-w-md flex-1 md:block"
          onSubmit={(e) => {
            e.preventDefault();
            onSearch(query.trim());
          }}
        >
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for Artworks, Artists, Medium etc."
            aria-label="Search artworks"
            className="w-full rounded-full border border-border bg-background px-4 py-2 text-sm"
          />
        </form>

        <div className="ml-auto flex items-center gap-3 md:ml-0">
          {user && <AccountMenu user={user} onSignOut={onSignOut} />}
        </div>
      </div>
    </header>
  );
}
