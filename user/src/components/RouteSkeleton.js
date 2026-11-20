/**
 * RouteSkeleton.js  —  Dishky customer app
 *
 * Full-screen stencil of the page that is ABOUT TO OPEN. It renders that
 * page's REAL component (same markup, same CSS, same `.App` shell) with
 * placeholder data, so the stencil sits in exactly the same place, at
 * exactly the same size and padding as the finished page.
 *
 *   <SkeletonRoute path="/categories" />        // e.g. right after login
 *   <SkeletonRoute path={location.pathname} />  // initial app load
 *
 * Pages that load their own data (My Orders, Order Details, Events,
 * Attender tables) take a `skeleton` prop: they render their own stencil
 * and skip the network call. Pages fed by `foodData` (categories, dish
 * grid) get placeholder data and are stencilled by Skeleton.css.
 */

import React from "react";
import { Routes, Route, useParams } from "react-router-dom";
import "./Skeleton.css";
import Welcome from "../pages/Welcome";
import FoodCategory from "../pages/FoodCategory";
import FoodGridList from "../pages/FoodGridList";
import MyOrders from "../pages/MyOrders";
import OrderDetails from "../pages/OrderDetails";
import EventsPage from "../pages/EventsPage";
import AttenderTables from "../pages/attender/AttenderTables";
import { ComboStencil } from "../pages/ComboPage";
import MobileFooterNav from "../pages/MobileFooterNav";

const noop = () => { };
const PX = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

const dummyDishes = (prefix, n = 8) =>
  Array.from({ length: n }, (_, i) => ({
    id: `${prefix}-d${i + 1}`,
    name: "Dish name",
    description: "Short dish description",
    basePrice: 120,
    price: 120,
    image: PX,
    isVeg: i % 2 === 0,
  }));

/** Placeholder menu for the category page — includes offers so the promo
 *  carousel renders its real cards. */
const categoriesData = () => {
  const categories = Array.from({ length: 8 }, (_, i) => ({
    id: `c${i + 1}`,
    name: "Category",
    image: PX,
    dishes: dummyDishes(`c${i + 1}`, 3),
  }));
  const offers = [1, 2, 3].map((n) => ({
    id: n,
    active: "yes",
    dishId: `c${n}-d1`,
    percentage: 10,
    offerPrice: 108,
    originalPrice: 120,
    offerAmount: 12,
  }));
  return { categories, offers, orders: [], combo: [], comboOffers: [], events: [], favourites: [] };
};

const gridData = (categoryId) => ({
  categories: [{ id: categoryId, name: "Category", image: PX, dishes: dummyDishes(categoryId, 8) }],
  offers: [], orders: [], combo: [], comboOffers: [], events: [], favourites: [],
});

const attenderCtl = {
  attender: { name: "" },
  tabs: [],
  activeTabId: null,
  itemCounts: {},
  addTab: noop, switchTab: noop, closeTab: noop, logout: noop,
};

/* FoodGridList reads :categoryId from the URL, so it is mounted under a
   matching <Route> and handed a placeholder menu for that id. */
const GridStencil = () => {
  const { categoryId } = useParams();
  return (
    <FoodGridList
      foodData={gridData(categoryId)}
      addToBag={noop}
      handleBack={noop}
      handleHome={noop}
      currentUser={null}
      onToggleFavourite={noop}
    />
  );
};

const loggedInFlag = () => { try { return !!localStorage.getItem("userId"); } catch { return false; } };

const pickPage = (path = "") => {
  if (path === "" || path === "/") {
    // Welcome is entirely static — show the real page, inert.
    return { node: <Welcome toCamelCase={(s) => s} setCurrentUser={noop} fetchMenu={noop} />, stencil: true, footer: false };
  }
  if (path.startsWith("/attender/tables")) {
    return { node: <AttenderTables attenderCtl={attenderCtl} foodData={{ tables: [] }} handleNavigate={noop} skeleton />, stencil: true, footer: false };
  }
  if (/^\/my-orders\/[^/]+/.test(path)) {
    return { node: <OrderDetails handleBack={noop} handleHome={noop} skeleton />, stencil: true, footer: true };
  }
  if (path.startsWith("/my-orders")) {
    return { node: <MyOrders currentUser={{ id: "pending" }} initialOrders={undefined} handleBack={noop} handleHome={noop} skeleton />, stencil: true, footer: true };
  }
  if (path.startsWith("/combo")) {
    return { node: <ComboStencil showFavourites={loggedInFlag()} />, stencil: false, footer: false };
  }
  if (path.startsWith("/events/hosted")) {
    return { node: <EventsPage handleBack={noop} handleHome={noop} currentUser={null} skeleton />, stencil: true, footer: true };
  }
  if (/^\/foods\/[^/]+\/grid/.test(path)) {
    return {
      node: <Routes><Route path="/foods/:categoryId/grid" element={<GridStencil />} /></Routes>,
      stencil: true, footer: true,
    };
  }
  // /categories — also the landing page after login / signup.
  return {
    node: <FoodCategory foodData={categoriesData()} handleNavigate={noop} currentUser={null} categoryCards={null} />,
    stencil: true, footer: true,
  };
};

/**
 * @param {string}  path       destination route (e.g. "/categories")
 * @param {boolean} loggedIn   whether the footer nav should show account tabs
 * @param {string}  label      screen-reader text
 * @param {boolean} showLabel  also show a visible caption (e.g. "Reconnecting…")
 */
export const SkeletonRoute = ({ path, loggedIn = false, label = "Loading", showLabel = false }) => {
  const page = pickPage(path);
  return (
    <div className="sk-screen sk-inert pl-page" role="status" aria-busy="true" aria-live="polite">
      <span className="sk-sr">{label}</span>
      <div className="App">
        <div className="page-transition-wrapper">
          <div className={page.stencil ? "sk-real" : undefined} style={{ display: "contents" }}>
            {page.node}
          </div>
        </div>
        {page.footer && (
          <MobileFooterNav
            currentUser={loggedIn ? { id: "pending" } : null}
            bag={[]}
            isBagOpen={false}
            setIsBagOpen={noop}
            handleNavigate={noop}
            isMyOrdersCardEnabled
            isMyFavouritesEnabled
            activePath={path}
          />
        )}
      </div>
      {showLabel && <div className="sk-caption">{label}…</div>}
    </div>
  );
};

export default SkeletonRoute;
