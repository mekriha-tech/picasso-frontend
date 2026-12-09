"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import SiteHeader from "@/components/home/SiteHeader";
import OrderRow from "@/components/orders/OrderRow";
import { loadCurrentUser } from "@/lib/auth-api";
import { errorMessage } from "@/lib/errors";
import { itemsOf } from "@/lib/orders";
import { listMyOrders } from "@/lib/orders-api";
import { loginPath } from "@/lib/redirect";

// The buyer's own orders, newest first as the API returns them.
export default function OrdersPage() {
  const router = useRouter();
  const [state, setState] = useState({ step: "loading" }); // loading | ok | error

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        if (!(await loadCurrentUser())) return router.replace(loginPath("/orders"));
        const page = await listMyOrders();
        if (live) setState({ step: "ok", orders: itemsOf(page) });
      } catch (err) {
        if (live) setState({ step: "error", message: errorMessage(err) });
      }
    })();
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
        <h1 className="text-3xl font-semibold tracking-tight">My orders</h1>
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
        {state.step === "ok" &&
          (state.orders.length === 0 ? (
            <p className="mt-6 text-muted-foreground">
              You haven’t bought anything yet.{" "}
              <Link href="/home" className="underline">
                Browse the gallery
              </Link>
              .
            </p>
          ) : (
            <ul className="mt-6 space-y-2 rounded-2xl bg-card p-3">
              {state.orders.map((order) => (
                <li key={order.id}>
                  <OrderRow order={order} href={`/orders/${encodeURIComponent(order.id)}`} />
                </li>
              ))}
            </ul>
          ))}
      </main>
    </div>
  );
}
