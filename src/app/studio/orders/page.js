"use client";

import OrderRow from "@/components/orders/OrderRow";
import useOrderList, { LoadMore } from "@/components/orders/useOrderList";
import { listStudioOrders } from "@/lib/orders-api";

// Completed sales of this artist's works. The API gives no buyer details here, and none is shown.
export default function StudioOrdersPage() {
  const list = useOrderList(listStudioOrders);

  return (
    <div className="space-y-5 rounded-2xl bg-card p-5 sm:p-8">
      <h1 className="text-2xl font-medium tracking-tight">Orders</h1>
      {list.step === "loading" && (
        <p role="status" className="text-muted-foreground">
          Loading…
        </p>
      )}
      {list.step === "error" && (
        <p role="alert" className="text-destructive">
          {list.message}
        </p>
      )}
      {list.step === "ok" &&
        (list.orders.length === 0 ? (
          <p className="text-muted-foreground">No orders for your work yet.</p>
        ) : (
          <>
            <ul className="space-y-1">
              {list.orders.map((order) => (
                <li key={order.order_number ?? order.id}>
                  <OrderRow order={order} />
                </li>
              ))}
            </ul>
            <LoadMore list={list} />
          </>
        ))}
    </div>
  );
}
