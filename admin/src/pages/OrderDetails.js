/**
 * OrderDetails.js  —  Dishky Admin Panel
 * Single order detail page
 *
 * Layout: header (back · order number · status · payment) → what the order is (customer, type, table, time, waiter)
 * → kitchen progress → the dishes (each with its own status) | bill summary. Same data and the same dish links as
 * before; the dish status, progress and discount are now shown here too.
 */

import { useParams, useNavigate } from "react-router-dom";

import { formatDisplayDate, formatIndianTime } from "../App";
import { StatusBadge, PaymentBadge, shortOrderId, dishProgress, isDineInOrder, modeLabel, normStatus } from "./orderUi";

import "../Common.css";
import "./orderUi.css";
import "./OrderDetails.css";

const money = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

// Same rule the Orders list uses, so an order shows the same status in both places.
const deriveStatus = (items = [], current = "") => {
  if (normStatus(current) === "cancelled") return "cancelled";
  const active = items.filter((i) => normStatus(i.status) !== "cancelled");
  if (!active.length) return normStatus(current) || "cancelled";
  if (active.every((i) => normStatus(i.status) === "completed")) return "completed";
  if (active.some((i) => ["preparing", "service pickup"].includes(normStatus(i.status)))) return "preparing";
  return "placed";
};

const OrderDetails = ({ orders, menu }) => {
  // ── Hooks

  const { orderId } = useParams();
  const navigate = useNavigate();

  // ── Helpers

  const resolveItemTotal = (item) =>
    Number(
      item.totalPrice ??
      (item.price && item.qty ? item.price * item.qty : 0)
    );

  const order = orders.find(o => o.id === orderId);

  if (!order) {
    return (
      <div className="details-container od-page">
        <div className="od-notfound" role="alert">
          <h2>Order not found</h2>
          <p>Order {orderId} doesn’t exist, or it was removed.</p>
          <button type="button" className="od-btn" onClick={() => navigate("/orders")}>Back to all orders</button>
        </div>
      </div>
    );
  }

  const items = order.items || [];

  const totalAmount =
    order.totalAmount ??
    items.reduce(
      (sum, item) => sum + resolveItemTotal(item),
      0
    );

  const resolveDishRoute = (item) => {
    // Block combo
    if (item.categoryId === "combo") return null;

    // Make Your Own
    if (item.dishId === "__custom__") {
      return `/dishes/${item.categoryId}/__custom__`;
    }

    if (!menu?.categories) return null;

    for (const category of menu.categories) {

      const dish = (category.dishes || []).find(
        d => d.id === item.dishId
      );

      if (dish) {
        return `/dishes/${category.id}/${dish.id}`;
      }

      for (const sub of category.subCategories || []) {
        const subDish = (sub.dishes || []).find(
          d => d.id === item.dishId
        );

        if (subDish) {
          return `/dishes/${sub.id}/${subDish.id}`;
        }
      }

    }

    return null;
  };

  const status = deriveStatus(items, order.status);
  const isCancelled = status === "cancelled";
  const progress = dishProgress(items);
  const dineIn = isDineInOrder(order);
  const hasTable = order.tableNo != null && order.tableNo !== "";

  const activeSubtotal = items
    .filter((i) => normStatus(i.status) !== "cancelled")
    .reduce((sum, i) => sum + resolveItemTotal(i), 0);
  const discountPct = Math.max(0, Math.min(100, Number(order.discount?.percent) || 0));
  const discountAmt = +(activeSubtotal * (discountPct / 100)).toFixed(2);

  return (
    <div className="details-container od-page">

      {/* HEADER */}
      <header className="details-header od-header">
        <button
          type="button"
          className="back-btn"
          aria-label="Go back"
          onClick={() => navigate(-1)}
        />
        <div className="od-heading">
          <h2>Order #{shortOrderId(order.id)}</h2>
          <p>
            {formatDisplayDate(order.date)}
            {order.time ? ` · ${formatIndianTime(order.date, order.time)}` : ""}
          </p>
        </div>
        <div className="od-badges">
          {order.priority && !isCancelled && status !== "completed" ? <span className="od-priority"><i aria-hidden="true">★</i>Priority</span> : null}
          <StatusBadge status={status} />
          <PaymentBadge order={order} />
        </div>
        <button
          type="button"
          className="od-btn od-btn--ghost"
          onClick={() => navigate("/orders", { state: { scrollToOrderId: order.id, resetFilters: true, mode: "all", status: "all", fromDate: order.date, toDate: order.date } })}
        >
          Show in orders list
        </button>
      </header>

      <div className="details-body od-body">

        {isCancelled && (
          <div className="od-alert" role="alert">
            <strong>This order was cancelled</strong>
            {order.cancelReason ? <span>Reason: {order.cancelReason}</span> : null}
          </div>
        )}

        {/* ORDER INFO */}
        <section className="od-card" aria-labelledby="od-info-title">
          <h3 id="od-info-title" className="od-card-title">Order information</h3>
          <dl className="od-facts">
            <div><dt>Customer</dt><dd>{order.userName || "—"}</dd></div>
            <div><dt>Order type</dt><dd>{modeLabel(order)}</dd></div>
            <div><dt>Table</dt><dd>{hasTable ? order.tableNo : dineIn ? "—" : "Not applicable"}</dd></div>
            <div><dt>Placed on</dt><dd>{formatDisplayDate(order.date)}{order.time ? <small>{formatIndianTime(order.date, order.time)}</small> : null}</dd></div>
            <div><dt>Waiter</dt><dd>{order.attenderName || "—"}</dd></div>
            <div><dt>Order ID</dt><dd>{order.id ?? "—"}</dd></div>
          </dl>
        </section>

        {/* PROGRESS */}
        {!isCancelled && progress.total > 0 && (
          <section className="od-card" aria-labelledby="od-progress-title">
            <h3 id="od-progress-title" className="od-card-title">Kitchen progress</h3>
            <div className="od-progress">
              <strong>{progress.done} of {progress.total} dishes ready or served</strong>
              <span className="ord-bar ord-bar--lg" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done} aria-label="Dishes ready or served">
                <span style={{ width: `${(progress.done / progress.total) * 100}%` }} />
              </span>
              <div className="od-progress-counts">
                {progress.placed > 0 && <span className="ord-pill ord-pill--placed"><i aria-hidden="true">●</i>{progress.placed} placed</span>}
                {progress.preparing > 0 && <span className="ord-pill ord-pill--preparing"><i aria-hidden="true">◔</i>{progress.preparing} preparing</span>}
                {progress.ready > 0 && <span className="ord-pill ord-pill--service-pickup"><i aria-hidden="true">✔</i>{progress.ready} ready for pickup</span>}
                {progress.completed > 0 && <span className="ord-pill ord-pill--completed"><i aria-hidden="true">✔✔</i>{progress.completed} completed</span>}
                {progress.cancelled > 0 && <span className="ord-pill ord-pill--cancelled"><i aria-hidden="true">✕</i>{progress.cancelled} cancelled</span>}
              </div>
            </div>
          </section>
        )}

        <div className="od-columns">

          {/* ITEMS */}
          <section className="od-card od-items" aria-labelledby="od-items-title">
            <h3 id="od-items-title" className="od-card-title">Ordered items <span className="od-count">{items.length}</span></h3>

            <div className="data-table-wrapper od-table-wrap">
              <table className="data-table od-table">
                <caption className="od-sr">Dishes in order {order.id} with quantity, price and status</caption>
                <thead>
                  <tr>
                    <th scope="col">Dish</th>
                    <th scope="col">Notes</th>
                    <th scope="col" className="od-num">Qty</th>
                    <th scope="col" className="od-num">Price</th>
                    <th scope="col" className="od-num">Subtotal</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>

                <tbody>
                  {items.map((item, index) => {
                    const itemTotal = resolveItemTotal(item);
                    const qty = Number(item.quantity ?? item.qty ?? 1) || 1;
                    const unitPrice = item.price != null
                      ? Number(item.price)
                      : +(itemTotal / qty).toFixed(2);
                    const itemStatus = normStatus(item.status) || "placed";
                    const cancelled = itemStatus === "cancelled";
                    const isCombo = item.categoryId === "combo";
                    const route = isCombo ? null : resolveDishRoute(item);

                    return (
                      <tr key={index} className={cancelled ? "od-row-cancelled" : ""}>
                        <td data-label="Dish">
                          <div className="od-dish">
                            {route ? (
                              <button
                                type="button"
                                className="od-dish-link"
                                title="Open this dish"
                                onClick={() => navigate(route, { state: { fromOrder: true, orderItem: item } })}
                              >
                                {item.dishName}
                              </button>
                            ) : (
                              <span className="od-dish-name">{item.dishName}</span>
                            )}
                            {(item.categoryName || item.categoryId) ? <small>{item.categoryName || item.categoryId}</small> : null}
                          </div>
                        </td>
                        <td data-label="Notes">
                          {item.notes?.trim() ? <span className="od-note"><i aria-hidden="true">✎</i>{item.notes}</span> : <span className="ord-muted">No notes</span>}
                        </td>
                        <td data-label="Qty" className="od-num">×{qty}</td>
                        <td data-label="Price" className="od-num">{money(unitPrice)}</td>
                        <td data-label="Subtotal" className="od-num od-strong">{money(itemTotal)}</td>
                        <td data-label="Status">
                          <div className="od-status-cell">
                            <StatusBadge status={itemStatus} />
                            {item.pickupStatus === "on_time" && <span className="ord-timer ord-timer--ok"><i aria-hidden="true">✔</i>On time</span>}
                            {item.pickupStatus === "late" && <span className="ord-timer ord-timer--late"><i aria-hidden="true">⚠</i>Late</span>}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* BILL */}
          <aside className="od-card od-bill" aria-labelledby="od-bill-title">
            <h3 id="od-bill-title" className="od-card-title">Bill summary</h3>

            <dl className="od-bill-lines">
              <div><dt>Items subtotal</dt><dd>{money(activeSubtotal)}</dd></div>
              {discountPct > 0 && (
                <div className="od-discount">
                  <dt>Discount ({discountPct}%){order.discount?.reason ? <small>{order.discount.reason}</small> : null}</dt>
                  <dd>−{money(discountAmt)}</dd>
                </div>
              )}
            </dl>

            <div className="od-total">
              <span>Total amount</span>
              <strong className="order-total">{money(totalAmount)}</strong>
            </div>
            {order.totalAmount != null && <p className="od-fine">Total as billed, including taxes and round-off.</p>}

            <div className="od-pay"><span>Payment</span><PaymentBadge order={order} /></div>

            {order.splitType && (
              <div className="od-split">
                <h4>Split details</h4>

                {order.splitType === "amount" && (
                  <p>
                    {order.splitDetails?.customers} people · {money(order.splitDetails?.perHead)} per head
                  </p>
                )}

                {order.splitType === "bill" && (
                  <ul>
                    {order.splitDetails?.map((bill, i) => (
                      <li key={i}><span>Bill {i + 1}</span><b>{money(bill.total)}</b></li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>

    </div>
  );
};

export default OrderDetails;
