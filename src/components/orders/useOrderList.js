"use client";

import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "@/lib/errors";
import { cursorOf, itemsOf } from "@/lib/orders";

// Loads the first page of an orders list and "Load more" for the rest. `load({ cursor })` is one of
// the orders-api list calls. `ready` lets a page wait until it knows who the user is.
export default function useOrderList(load, ready = true) {
  const [state, setState] = useState({ step: "loading", orders: [], cursor: null, more: false, moreError: null });

  useEffect(() => {
    if (!ready) return undefined;
    let live = true;
    load()
      .then((page) => live && setState({ step: "ok", orders: itemsOf(page), cursor: cursorOf(page), more: false, moreError: null }))
      .catch((err) => live && setState({ step: "error", message: errorMessage(err), orders: [], cursor: null }));
    return () => {
      live = false;
    };
  }, [load, ready]);

  const loadMore = useCallback(async () => {
    setState((s) => ({ ...s, more: true, moreError: null }));
    try {
      const page = await load({ cursor: state.cursor });
      setState((s) => ({ ...s, orders: [...s.orders, ...itemsOf(page)], cursor: cursorOf(page), more: false }));
    } catch (err) {
      setState((s) => ({ ...s, more: false, moreError: errorMessage(err) }));
    }
  }, [load, state.cursor]);

  return { ...state, loadMore };
}

export function LoadMore({ list }) {
  if (!list.cursor) return null;
  return (
    <div className="mt-3 text-center">
      {list.moreError && (
        <p role="alert" className="mb-2 text-sm text-destructive">
          {list.moreError}
        </p>
      )}
      <button
        type="button"
        onClick={list.loadMore}
        disabled={list.more}
        className="min-h-11 rounded-full border border-border-strong px-6 text-sm disabled:opacity-60"
      >
        {list.more ? "Loading…" : "Load more"}
      </button>
    </div>
  );
}
