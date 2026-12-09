"use client";

import { useEffect, useState } from "react";
import OrderRow from "@/components/orders/OrderRow";
import { errorMessage } from "@/lib/errors";
import { itemsOf } from "@/lib/orders";
import { listStudioOrders } from "@/lib/orders-api";

// Orders for this artist's works. The API gives no buyer address here, and none is shown.
export default function StudioOrdersPage() {
  const [state, setState] = useState({ step: "loading" });

  useEffect(() => {
    let live = true;
    listStudioOrders()
      .then((page) => live && setState({ step: "ok", orders: itemsOf(page) }))
      .catch((err) => live && setState({ step: "error", message: errorMessage(err) }));
    return () => {
      live = false;
    };
  }, []);

  return (
    <div className="space-y-5 rounded-2xl bg-card p-5 sm:p-8">
      <h1 className="text-2xl font-medium tracking-tight">Orders</h1>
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
      {state.step === "ok" &&
        (state.orders.length === 0 ? (
          <p className="text-muted-foreground">No orders for your work yet.</p>
        ) : (
          <ul className="space-y-1">
            {state.orders.map((order) => (
              <li key={order.id}>
                <OrderRow order={order} />
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}
