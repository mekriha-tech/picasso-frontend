import Link from "next/link";
import ArtImage from "@/components/ArtImage";
import { orderAmount, orderDate, orderStatusLabel } from "@/lib/orders";

// One order in a list: the work, the amount, the plain status and the date. `href` makes it a link
// (buyers open the order; the studio list has no detail page, so it passes none).
export default function OrderRow({ order, href }) {
  const art = order.artwork ?? {};
  const body = (
    <>
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-md bg-muted">
        <ArtImage
          src={art.primary_preview_url ?? art.primary_image_url}
          alt=""
          className="h-full w-full object-cover"
          fallbackClassName="h-full w-full"
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className="break-words font-medium leading-snug">{art.title ?? "Artwork"}</p>
        {order.order_number && <p className="text-xs text-muted-foreground">{order.order_number}</p>}
        <p className="text-sm text-muted-foreground">
          {[orderAmount(order), orderDate(order.created_at)].filter(Boolean).join(" · ")}
        </p>
      </div>
      <span className="shrink-0 rounded-full border border-border-strong px-3 py-1 text-xs font-medium">
        {orderStatusLabel(order.status)}
      </span>
    </>
  );
  const cls = "flex min-h-11 items-center gap-3 rounded-lg p-2";
  return href ? (
    <Link href={href} className={`${cls} hover:bg-muted`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
