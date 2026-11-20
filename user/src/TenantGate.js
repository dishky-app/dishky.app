import { useEffect, useState } from "react";
import { BrowserRouter } from "react-router-dom";
import api from "./api";
import tenant, { resolved, MARKETING_URL } from "./tenant";
import { joinRoom } from "./socket";
import "./TenantGate.css";

import "./components/Skeleton.css";
import NotFound from "./pages/NotFound";
// Decides what to show for dishky.com/<restaurant>/<venue>/<table>:
//   no restaurant            -> send them to the product site
//   restaurant only          -> venue picker (or straight to the only venue)
//   restaurant + venue       -> the ordering app (router basename = the prefix)
// All of it is driven by the URL, so a printed table QR is just a link.

function Shell({ title, children }) {
  return (
    <div className="tg-shell">
      <div className="tg-card">
        <div className="tg-brand">dishky</div>
        {title && <h1 className="tg-title">{title}</h1>}
        {children}
      </div>
    </div>
  );
}

function NoRestaurant() {
  useEffect(() => {
    const t = setTimeout(() => { window.location.replace(MARKETING_URL); }, 1500);
    return () => clearTimeout(t);
  }, []);
  return (
    <Shell title="Looking for a restaurant?">
      <p className="tg-text">Scan the QR code on your table, or open the link your restaurant shared.</p>
      <a className="tg-btn" href={MARKETING_URL}>Go to dishky.com</a>
    </Shell>
  );
}

function VenuePicker() {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    api.get("/public/restaurant")
      .then((res) => {
        const venues = res.data.venues || [];
        if (venues.length === 1) {
          window.location.replace(`/${tenant.restaurant}/${venues[0].slug}`);
          return;
        }
        setState({ loading: false, data: res.data });
      })
      .catch((err) => setState({ loading: false, error: err.response?.status === 404 ? "notfound" : "failed" }));
  }, []);

  // Stencil of the venue list that is about to appear (same Shell / tg-* classes).
  if (state.loading) {
    return (
      <Shell title={<span className="sk-real">Restaurant name</span>}>
        <p className="tg-text sk-real" role="status" aria-busy="true">Choose a location</p>
        <ul className="tg-list sk-real" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <li key={n}>
              <a className="tg-venue"><span>Venue name</span><small>Area</small></a>
            </li>
          ))}
        </ul>
      </Shell>
    );
  }
  if (state.error === "notfound") {
    return (
      <Shell title="Restaurant not found">
        <p className="tg-text">We couldn't find “{tenant.restaurant}”. Check the link or QR code and try again.</p>
        <a className="tg-btn" href={MARKETING_URL}>Go to dishky.com</a>
      </Shell>
    );
  }
  if (state.error) {
    return (
      <Shell title="Can't connect">
        <p className="tg-text">Something went wrong. Please try again in a moment.</p>
        <button className="tg-btn" onClick={() => window.location.reload()}>Retry</button>
      </Shell>
    );
  }
  const { restaurant, venues, acceptingOrders } = state.data;
  return (
    <Shell title={restaurant.name}>
      {!acceptingOrders && <p className="tg-text tg-warn">This restaurant isn't taking online orders right now.</p>}
      {venues.length === 0 ? (
        <p className="tg-text">No locations are open yet.</p>
      ) : (
        <>
          <p className="tg-text">Choose a location</p>
          <ul className="tg-list">
            {venues.map((v) => (
              <li key={v.id}>
                <a className="tg-venue" href={`/${restaurant.slug}/${v.slug}`}>
                  <span>{v.name}</span>
                  {v.area && <small>{v.area}</small>}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </Shell>
  );
}

function VenueApp({ children }) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    const q = new URLSearchParams({ venue: tenant.venue });
    if (tenant.table) q.set("table", tenant.table);
    api.get(`/public/resolve?${q}`)
      .then((res) => {
        const d = res.data;
        resolved.venueId = d.venue.id;
        resolved.venueName = d.venue.name;
        resolved.restaurantName = d.restaurant.name;
        resolved.branding = d.restaurant.branding;
        resolved.acceptingOrders = d.acceptingOrders !== false;
        resolved.tableValid = d.table ? d.table.valid : null;
        // The rest of the app reads these two keys; they now come from the URL
        // instead of a ?table= query string, so a stale value can't leak
        // between restaurants or tables.
        if (tenant.table && d.table && d.table.valid) localStorage.setItem("tableNo", tenant.table);
        else localStorage.removeItem("tableNo");
        localStorage.setItem("branchId", d.venue.id);
        document.title = `${d.restaurant.name} · ${d.venue.name}`;
        joinRoom();
        setState({ loading: false, data: d });
      })
      .catch((err) => {
        const code = err.response?.data?.code;
        setState({ loading: false, error: code || "FAILED" });
      });
  }, []);

  // The app mounts right after this; show its themed background rather than a
  // lookalike (the app's providers/router aren't available at this level).
  if (state.loading) {
    // Same canvas as the page that mounts next: the Welcome page's red backdrop
    // for "/", the neutral stencil canvas otherwise — so nothing flashes between.
    const rest = window.location.pathname.slice((tenant.basename || "").length) || "/";
    const welcome = rest === "/" || rest === "";
    return (
      <div
        className={welcome ? undefined : "sk-screen"}
        style={welcome ? { position: "fixed", inset: 0, background: "linear-gradient(180deg, #7a0101, red)" } : undefined}
        role="status"
        aria-busy="true"
      >
        {!welcome && <div className="App" />}
      </div>
    );
  }
  if (state.error === "RESTAURANT_NOT_FOUND") {
    return (
      <Shell title="Restaurant not found">
        <p className="tg-text">We couldn't find “{tenant.restaurant}”. Check the link or QR code.</p>
        <a className="tg-btn" href={MARKETING_URL}>Go to dishky.com</a>
      </Shell>
    );
  }
  if (state.error === "VENUE_NOT_FOUND") {
    return (
      <Shell title="Location not found">
        <p className="tg-text">That location doesn't exist at this restaurant.</p>
        <a className="tg-btn" href={`/${tenant.restaurant}`}>See all locations</a>
      </Shell>
    );
  }
  if (state.error) {
    return (
      <Shell title="Can't connect">
        <p className="tg-text">Something went wrong. Please try again.</p>
        <button className="tg-btn" onClick={() => window.location.reload()}>Retry</button>
      </Shell>
    );
  }
  // A table segment the server doesn't know (typo, old / wrong QR) is a dead
  // link: show the 404 page instead of the app.
  if (tenant.table && state.data.table && state.data.table.valid === false) {
    return (
      <BrowserRouter>
        <div style={{ position: "fixed", inset: 0, overflow: "auto", background: "var(--bg-theme)" }}>
          <NotFound
            handleBack={() => window.history.length > 1 ? window.history.back() : window.location.replace(`/${tenant.restaurant}/${tenant.venue}`)}
            handleHome={() => window.location.replace(`/${tenant.restaurant}/${tenant.venue}`)}
          />
        </div>
      </BrowserRouter>
    );
  }
  return (
    <BrowserRouter basename={tenant.basename}>
      {!state.data.acceptingOrders && (
        <div className="tg-banner">This restaurant isn't taking orders right now.</div>
      )}
      {children}
    </BrowserRouter>
  );
}

export default function TenantGate({ children }) {
  if (!tenant.restaurant) return <NoRestaurant />;
  if (!tenant.venue) return <VenuePicker />;
  return <VenueApp>{children}</VenueApp>;
}
