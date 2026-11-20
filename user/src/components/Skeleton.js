/**
 * Skeleton.js  —  Dishky customer app
 *
 * Stencil loaders built from each page's REAL markup and CSS classes
 * (see Skeleton.css for how ".sk-real" turns content into stencil), so a
 * skeleton occupies exactly the same place, size and padding as the
 * content that replaces it.
 *
 * Pages whose markup is cheap to reuse render their own JSX with
 * placeholder data inside a ".sk-real" wrapper (MyOrders, OrderDetails,
 * MySubscriptions, SubscriptionDetailsPage, AttenderBills,
 * ReservationForm). The two below cover the sections whose real markup is
 * too logic-heavy to re-run with fake data (events cards, dish picker):
 * they replay the same class structure with static placeholder text.
 */

import React, { useRef } from "react";
import { MotionGlobalConfig } from "framer-motion";
import "./Skeleton.css";

/* ── Loader → page hand-over without an entrance animation ──────────
   Sequence is: page transition → loader → real page. Once the loader
   hands over, the real content must simply be there — no second
   fade/slide/stagger. For a short window framer-motion jumps straight to
   its final state and CSS animations/transitions are zeroed. */
let _noAnimTimer = null;
export const suppressEnterAnimations = (ms = 900) => {
  MotionGlobalConfig.skipAnimations = true;
  document.documentElement.classList.add("sk-no-anim");
  clearTimeout(_noAnimTimer);
  _noAnimTimer = setTimeout(() => {
    MotionGlobalConfig.skipAnimations = false;
    document.documentElement.classList.remove("sk-no-anim");
  }, ms);
};

/** Call with a page's `loading` flag: when it flips true → false the real
 *  content that renders next appears without any entrance animation. */
export const useAfterLoader = (loading) => {
  const prev = useRef(loading);
  if (prev.current && !loading) suppressEnterAnimations();
  prev.current = loading;
};

const range = (n) => Array.from({ length: n }, (_, i) => i);

/** Wraps children as a stencil region (inert, announced as loading). */
export const SkReal = ({ as: Tag = "div", label = "Loading", className = "", children, ...rest }) => (
  <Tag className={`sk-real${className ? ` ${className}` : ""}`} role="status" aria-busy="true" aria-live="polite" {...rest}>
    <span className="sk-sr" style={{ color: "initial", WebkitTextFillColor: "initial" }}>{label}</span>
    {children}
  </Tag>
);

/* ── Events grid — same classes as EventsPage's `.ep-events-grid` cards ── */
export const EventsGridStencil = ({ count = 3 }) => (
  <SkReal className="ep-events-grid" label="Loading events">
    {range(count).map((i) => (
      <div key={i} className="ep-event-card">
        <div className="ep-card-visual">
          <div className="ep-card-placeholder sk-fill"><span>E</span></div>
          <div className="ep-card-overlay" />
          <span className="ep-card-type-badge">Concert</span>
        </div>

        <div className="ep-card-body">
          <h3 className="ep-card-title">Event title goes here</h3>
          <p className="ep-card-desc">A short description of the event that wraps over a couple of lines.</p>

          <div className="ep-card-meta">
            <span className="ep-meta-item">12 Nov 2026</span>
            <span className="ep-meta-item">7:00 PM</span>
            <span className="ep-meta-item">Main hall</span>
          </div>

          <div className="ep-card-footer">
            <div className="ep-price-block">
              <span className="ep-price-amount">₹999</span>
            </div>
            <button type="button" className="btn-3d red">Book Ticket</button>
          </div>
        </div>
      </div>
    ))}
  </SkReal>
);

/* ── Dish picker grid — same classes as the `.dish-grid` / `.dish-card` ──
   `withTotal` matches the PreBooking / Catering card ("₹x/person = ₹y");
   without it, the Subscription card (price only). */
export const DishGridStencil = ({ count = 8, withTotal = false }) => (
  <SkReal className="dish-grid" label="Loading dishes">
    {range(count).map((i) => (
      <div key={i} className="dish-card">
        <div className="dish-card-img dish-placeholder">🍽️</div>
        <div className="dish-card-body">
          <div className="dish-card-name">Dish name here</div>
          <div className="dish-card-cat">Category</div>
          <div className="dish-card-price">
            <span>{withTotal ? "₹250/person" : "₹250"}</span>
            {withTotal && <span className="dish-card-total"> = ₹1,000</span>}
          </div>
        </div>
        <button type="button" className="dish-card-btn">+</button>
      </div>
    ))}
  </SkReal>
);
