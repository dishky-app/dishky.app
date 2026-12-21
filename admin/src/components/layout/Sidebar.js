import { motion, AnimatePresence } from "framer-motion";
import { NavLink, useLocation } from "react-router-dom";
import "./Sidebar.css";
import dashboardIcon from "../../icon/sidebar/dashboard.png";
import categoriesIcon from "../../icon/sidebar/categories.png";
import dishesIcon from "../../icon/sidebar/dishes.png";
import ingredientsIcon from "../../icon/sidebar/ingredients.png";
import stocksIcon from "../../icon/sidebar/stocks.png";
import comboIcon from "../../icon/sidebar/combo.png";
import favouritesIcon from "../../icon/sidebar/favourites.png";
import ordersIcon from "../../icon/sidebar/orders.png";
import paymentsIcon from "../../icon/sidebar/payments.png";
import todoIcon from "../../icon/sidebar/todo.png";
import memosIcon from "../../icon/sidebar/memos.png";
import eventsIcon from "../../icon/sidebar/events.png";
import reservationsIcon from "../../icon/sidebar/reservations.png";
import celebrationsIcon from "../../icon/sidebar/celebrations.png";
import preBookingsIcon from "../../icon/sidebar/pre-bookings.png";
import cateringIcon from "../../icon/sidebar/catering.png";
import usersIcon from "../../icon/sidebar/users.png";
import allUsersIcon from "../../icon/sidebar/all-users.png";
import loyaltySettingsIcon from "../../icon/sidebar/loyalty-settings.png";
import staffIcon from "../../icon/sidebar/staff.png";
import allStaffIcon from "../../icon/sidebar/all-staff.png";
import attendanceIcon from "../../icon/sidebar/attendance.png";
import salaryIcon from "../../icon/sidebar/salary.png";
import careerIcon from "../../icon/sidebar/career.png";
import trainingIcon from "../../icon/sidebar/training.png";
import kitchenIcon from "../../icon/sidebar/kitchen.png";
import recipeIcon from "../../icon/sidebar/recipe.png";
import groomingIcon from "../../icon/sidebar/grooming.png";
import staffAssigningIcon from "../../icon/sidebar/staff-assigning.png";
import miseCleaningIcon from "../../icon/sidebar/mise-cleaning.png";
import activityLogIcon from "../../icon/sidebar/activity-log.png";
import schedulesIcon from "../../icon/sidebar/schedules.png";
import reportsIcon from "../../icon/sidebar/reports.png";
import serviceIcon from "../../icon/sidebar/service.png";
import serviceGroomingIcon from "../../icon/sidebar/service-grooming.png";
import serviceStaffAssigningIcon from "../../icon/sidebar/service-staff-assigning.png";
import serviceMiseCleaningIcon from "../../icon/sidebar/service-mise-cleaning.png";
import serviceActivityLogIcon from "../../icon/sidebar/service-activity-log.png";
import serviceSchedulesIcon from "../../icon/sidebar/service-schedules.png";
import tablesIcon from "../../icon/sidebar/tables.png";
import serviceReportsIcon from "../../icon/sidebar/service-reports.png";
import offersIcon from "../../icon/sidebar/offers.png";
import venuesIcon from "../../icon/sidebar/venues.png";
import rolesResponsibilitiesIcon from "../../icon/sidebar/roles-responsibilities.png";
import categoryCardsIcon from "../../icon/sidebar/category-cards.png";
import auditLogsIcon from "../../icon/sidebar/audit-logs.png";
import documentsIcon from "../../icon/sidebar/documents.png";
import bankAccountsIcon from "../../icon/sidebar/bank-accounts.png";
import supportIcon from "../../icon/sidebar/chat.png"; // Support & Complaints (no dedicated icon in the old set)
import allWasteIcon from "../../icon/sidebar/all-waste.png";
import creditAccountsIcon from "../../icon/sidebar/credit-accounts.png";
import dailyClosingIcon from "../../icon/sidebar/daily-closing.png";
import dailyOpeningIcon from "../../icon/sidebar/daily-opening.png";
import wasteReportIcon from "../../icon/sidebar/waste-report.png";
import emailTemplatesIcon from "../../icon/sidebar/email-templates.png";
import eventIconIcon from "../../icon/sidebar/event-icon.png";
import goodsReceiptsIcon from "../../icon/sidebar/goods-receipts.png";
import goodsReturnIcon from "../../icon/sidebar/goods-return.png";
import inventoryItemsIcon from "../../icon/sidebar/inventory-items.png";
import moneyShortageIcon from "../../icon/sidebar/money-shortage.png";
import notificationIcon from "../../icon/sidebar/notification.png";
import orderIconIcon from "../../icon/sidebar/order-icon.png";
import orderIconsIcon from "../../icon/sidebar/order-icons.png";
import purchaseOrdersIcon from "../../icon/sidebar/purchase-orders.png";
import purchaseReportsIcon from "../../icon/sidebar/purchase-reports.png";
import staffIconIcon from "../../icon/sidebar/staff-icon.png";
import stockAuditsIcon from "../../icon/sidebar/stock-audits.png";
import stockIconIcon from "../../icon/sidebar/stock-icon.png";
import stockOverviewIcon from "../../icon/sidebar/stock-overview.png";
import storageLocationsIcon from "../../icon/sidebar/storage-locations.png";
import supplierInvoicesIcon from "../../icon/sidebar/supplier-invoices.png";
import supplierMemosIcon from "../../icon/sidebar/supplier-memos.png";
import supplierPaymentsIcon from "../../icon/sidebar/supplier-payments.png";
import themeIconIcon from "../../icon/sidebar/theme-icon.png";
import trialDishesIcon from "../../icon/sidebar/trial-dishes.png";
import wasteShortageIcon from "../../icon/sidebar/waste-shortage.png";
import websiteIcon from "../../icon/sidebar/website.png";
import suppliersIcon from "../../icon/sidebar/suppliers.png";
import logo from "../../icon/logo.png";
import logoShrink from "../../icon/logo-shrink.png";
import React, { useState, useMemo } from "react";
import { useAuth } from "../../context/AuthContext";
import { useCategoryCards } from "../../context/CategoryCardsContext";
import { clearPageState } from "../../utils/pageState";

const BASE_MENU = [
  { label: "Dashboard", path: "/", icon: dashboardIcon },
  { label: "Orders", path: "/orders", icon: ordersIcon, module: "orders" },
  // { label: "Kitchen Display", path: "/kitchen-display", icon: ordersIcon, module: "orders" },
  { label: "Payments", path: "/payments", icon: paymentsIcon, module: "payments" },
  { label: "Dishes", path: "/dishes", icon: dishesIcon, module: "categories" },
  { label: "Categories", path: "/categories", icon: categoriesIcon, module: "categories" },
  { label: "Ingredients", path: "/ingredients", icon: ingredientsIcon, module: "ingredients" },
  { label: "Stocks", path: "/stocks", icon: stocksIcon, module: "ingredients" },
  { label: "Offers", path: "/offers", icon: offersIcon, module: "offers", cardKey: "offers" },
  { label: "Combo", path: "/combo-offers", icon: comboIcon, module: "combo_offers", cardKey: "combo" },
  { label: "Favourites", path: "/favourites", icon: favouritesIcon, module: "favourites" },
  {
    label: "Checklist",
    icon: orderIconIcon,
    children: [
      { label: "Daily Opening", path: "/daily-opening", icon: dailyOpeningIcon },
      { label: "Daily Closing", path: "/daily-closing", icon: dailyClosingIcon },
    ],
  },
  {
    label: "Waste & Shortage",
    icon: wasteShortageIcon,
    children: [
      { label: "All Waste", path: "/waste/all", icon: allWasteIcon },
      { label: "Waste Report", path: "/waste/report", icon: wasteReportIcon },
      { label: "Money Shortage", path: "/waste/shortage", icon: moneyShortageIcon },
    ],
  },
  {
    label: "Purchase",
    icon: orderIconsIcon,
    children: [
      { label: "Suppliers", path: "/purchase/suppliers", icon: suppliersIcon, module: "suppliers" },
      { label: "Purchase Orders", path: "/purchase/orders", icon: purchaseOrdersIcon, module: "purchaseOrders" },
      { label: "Goods Receipts", path: "/purchase/receipts", icon: goodsReceiptsIcon, module: "purchaseReceiving" },
      { label: "Goods Return", path: "/purchase/returns", icon: goodsReturnIcon, module: "purchaseReturns" },
      { label: "Supplier Memos", path: "/purchase/memos", icon: supplierMemosIcon, module: "purchaseMemos" },
      { label: "Supplier Invoices", path: "/purchase/invoices", icon: supplierInvoicesIcon, module: "purchaseInvoices" },
      { label: "Supplier Payments", path: "/purchase/payments", icon: supplierPaymentsIcon, module: "purchasePayments" },
      { label: "Credit Accounts", path: "/purchase/credit", icon: creditAccountsIcon, module: "purchasePayments" },
      { label: "Purchase Reports", path: "/purchase/reports", icon: purchaseReportsIcon, module: "purchaseReports" },
      //{ label: "Purchase Settings", path: "/purchase/settings", icon: themeSettingsIcon, module: "purchaseSettings" },
    ],
  },
  {
    label: "Inventory",
    icon: stockIconIcon,
    children: [
      { label: "Inventory Items", path: "/inventory/items", icon: inventoryItemsIcon, module: "inventoryItems" },
      { label: "Storage Locations", path: "/inventory/locations", icon: storageLocationsIcon, module: "inventoryItems" },
      { label: "Stock Overview", path: "/inventory/stock", icon: stockOverviewIcon, module: "inventoryStock" },
      { label: "Inventory Alerts", path: "/inventory/alerts", icon: notificationIcon, module: "inventoryAlerts" },
      { label: "Stock Audits", path: "/inventory/audits", icon: stockAuditsIcon, module: "stockAudits" },
    ],
  },
  { label: "To-Do", path: "/todo", icon: todoIcon },
  { label: "Memos", path: "/memos", icon: memosIcon, planModule: "memos" },
  { label: "Trial Dishes", path: "/trial-dishes", icon: trialDishesIcon, module: "trialDishes", planModule: "trialDishes" },
  { label: "Support & Complaints", path: "/support", icon: supportIcon, module: "supportTickets", planModule: "supportTickets" },
  {
    label: "Events",
    icon: eventsIcon,
    module: "events",
    cardKey: "events",
    children: [
      { label: "Events", path: "/events", icon: eventIconIcon },
      { label: "Reservations", path: "/reservations", icon: reservationsIcon },
      { label: "Celebrations", path: "/celebrations", icon: celebrationsIcon },
      { label: "Pre Bookings", path: "/prebookings", icon: preBookingsIcon },
      { label: "Catering", path: "/catering", icon: cateringIcon },
    ],
  },
  {
    label: "Users",
    icon: usersIcon,
    module: "users",
    children: [
      { label: "All Users", path: "/users", icon: allUsersIcon },
      { label: "Loyalty Settings", path: "/users-loyalty-settings", icon: loyaltySettingsIcon },
    ],
  },
  {
    label: "Staff",
    icon: staffIcon,
    module: "staff",
    children: [
      { label: "All Staff", path: "/staffs", icon: allStaffIcon },
      { label: "Attendance", path: "/staff-attendance", icon: attendanceIcon },
      { label: "Salary", path: "/staff-salary", icon: salaryIcon },
      { label: "Career", path: "/staff-career", icon: careerIcon },
      { label: "Training", path: "/staff-training", icon: trainingIcon },
      { label: "Attenders", path: "/attenders", icon: staffIconIcon },
    ],
  },
  {
    label: "Kitchen",
    icon: kitchenIcon,
    department: "kitchen",
    planModule: "kitchenActivity",
    children: [
      { label: "Recipe", path: "/kitchen-recipe", icon: recipeIcon },
      { label: "Grooming", path: "/kitchen-grooming", icon: groomingIcon },
      { label: "Staff Assigning", path: "/kitchen-assign", icon: staffAssigningIcon },
      { label: "Mise & Cleaning", path: "/kitchen-mise", icon: miseCleaningIcon },
      { label: "Activity Log", path: "/kitchen-activity", icon: activityLogIcon },
      { label: "Schedules", path: "/kitchen-schedules", icon: schedulesIcon },
      { label: "Reports", path: "/kitchen-reports", icon: reportsIcon },
    ],
  },
  {
    label: "Service",
    icon: serviceIcon,
    department: "service",
    children: [
      { label: "Grooming", path: "/service-grooming", planModule: "serviceGrooming", icon: serviceGroomingIcon },
      { label: "Staff Assigning", path: "/service-assign", planModule: "serviceAssign", icon: serviceStaffAssigningIcon },
      { label: "Mise & Cleaning", path: "/service-mise", planModule: "serviceMise", icon: serviceMiseCleaningIcon },
      { label: "Activity Log", path: "/service-activity", planModule: "serviceActivity", icon: serviceActivityLogIcon },
      { label: "Schedules", path: "/service-schedules", planModule: "serviceSchedules", icon: serviceSchedulesIcon },
      { label: "Tables", path: "/tables", planModule: "tables", icon: tablesIcon },
      { label: "Reports", path: "/service-reports", planModule: "serviceActivity", icon: serviceReportsIcon },
    ],
  },
  { label: "Venues", path: "/venues", icon: venuesIcon, superAdminOnly: true, planModule: "venues" },
  { label: "Roles and Responsibilities", path: "/permissions", icon: rolesResponsibilitiesIcon, superAdminOnly: true, planModule: "permissions" },
  { label: "Category Cards", path: "/category-cards", icon: categoryCardsIcon, superAdminOnly: true, planModule: "categoryCards" },
  { label: "Audit Logs", path: "/audit-logs", icon: auditLogsIcon, superAdminOnly: true, planModule: "auditLogs" },
  { label: "Website", path: "/website", icon: websiteIcon, superAdminOnly: true, planModule: "cms" },
  { label: "Email Templates", path: "/email-templates", icon: emailTemplatesIcon, superAdminOnly: true, planModule: "cms" },
  { label: "Documents", path: "/documents", icon: documentsIcon, superAdminOnly: true, planModule: "documents" },
  { label: "Bank Accounts", path: "/bank-account", icon: bankAccountsIcon, superAdminOnly: true, planModule: "bankAccount" },
  { label: "Theme Settings", path: "/theme-settings", icon: themeIconIcon, superAdminOnly: true, planModule: "theme" },
];

// Inline defaults so sub-link icons look right even before any CSS is added.
// Override with .sublink-icon-img in Sidebar.css if you want.
const SUBLINK_ICON_STYLE = { width: 18, height: 18, flexShrink: 0, marginRight: 10, verticalAlign: "middle" };

const HOVER_CLOSE_DELAY = 120; // ms grace period so moving link -> menu doesn't flicker-close

// Positions the floating submenu next to a collapsed sidebar-link, clamped
// to stay within the viewport vertically.
const computeHoverPosition = (index, rect) => {
  const dropdownHeight = 220; // approx height
  const viewportHeight = window.innerHeight;

  let top = rect.top;
  if (top + dropdownHeight > viewportHeight - 10) {
    top = viewportHeight - dropdownHeight - 10;
  }
  if (top < 10) {
    top = 10;
  }

  return { index, top, left: rect.right + 8 };
};

const Sidebar = ({ isOpen: isOpenProp, setIsOpen, mobile = false, mobileOpen = false, onMobileClose }) => {
  // inside the off-canvas drawer the menu is always shown expanded
  const isOpen = mobile ? true : isOpenProp;
  const [openMenu, setOpenMenu] = useState(null);
  const [hoverMenu, setHoverMenu] = useState(null);
  const location = useLocation();
  const closeTimerRef = React.useRef(null);
  const { admin, isSuperAdmin, hasModulePermission, isModuleInPlan, subscription } = useAuth();
  const { isComboEnabled, isOffersEnabled, isEventsEnabled } = useCategoryCards();

  // Whether a card-gated item's underlying card is enabled. Combo/Offers/
  // Events are hidden from BOTH panels when their card is disabled — that
  // decision lives with the Super Admin via the Category Cards page and
  // applies here regardless of role, including Super Admin themself, so
  // the module truly disappears rather than just being hidden from staff.
  const CARD_ENABLED = {
    combo: isComboEnabled,
    offers: isOffersEnabled,
    events: isEventsEnabled,
  };

  // Build the visible menu for this admin:
  //  - Card-gated items (Combo/Offers/Events) are dropped for everyone,
  //    including Super Admin, whenever their category card is disabled.
  //  - Super Admin: sees everything else, including the admin-only screens
  //  - Everyone else: department-gated items (Kitchen/Service) only show
  //    for their own department; module-gated items only show if their
  //    roleTitle has at least read access per the permission matrix;
  //    superAdminOnly items never show.
  const menu = useMemo(() => {
    // Modules outside the restaurant's plan disappear for everyone, Super
    // Admin included (they can upgrade from Manage plan in the banner).
    const inPlan = (x) => isModuleInPlan(x.module || x.planModule || "") || !(x.module || x.planModule);
    const cardFiltered = BASE_MENU
      .filter((item) => !item.cardKey || CARD_ENABLED[item.cardKey] !== false)
      .filter(inPlan)
      .map((item) => (item.children ? { ...item, children: item.children.filter(inPlan) } : item))
      .filter((item) => !item.children || item.children.length > 0);
    if (isSuperAdmin) return cardFiltered;
    // children may carry their own module: show only the ones this role can read
    const withChildAccess = cardFiltered
      .map((item) => (item.children
        ? { ...item, children: item.children.filter((c) => !c.module || hasModulePermission(c.module, "read")) }
        : item))
      .filter((item) => !item.children || item.children.length > 0);
    return withChildAccess.filter((item) => {
      if (item.superAdminOnly) return false;
      if (item.department && item.department !== admin?.department) return false;
      if (item.module && !hasModulePermission(item.module, "read")) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuperAdmin, admin, hasModulePermission, isModuleInPlan, isComboEnabled, isOffersEnabled, isEventsEnabled]);

  const cancelClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleClose = () => {
    cancelClose();
    closeTimerRef.current = setTimeout(() => {
      setHoverMenu(null);
      closeTimerRef.current = null;
    }, HOVER_CLOSE_DELAY);
  };

  React.useEffect(() => () => cancelClose(), []);

  // Auto-open submenu if a child route is active
  React.useEffect(() => {
    menu.forEach((item, index) => {
      if (item.children) {
        const isChildActive = item.children.some(
          (child) => location.pathname === child.path || location.pathname.startsWith(child.path + "/")
        );
        if (isChildActive) setOpenMenu(index);
      }
    });
  }, [location.pathname, menu]);

  // close the drawer after navigating (phones)
  React.useEffect(() => {
    if (mobile && onMobileClose) onMobileClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  // Auto-collapse the sidebar on narrow screens
  React.useEffect(() => {
    const AUTO_COLLAPSE_BREAKPOINT = 1100; // tablets / small laptops start with the icon rail

    const handleResize = () => {
      if (window.innerWidth < AUTO_COLLAPSE_BREAKPOINT) {
        setIsOpen(false);
      }
    };

    // Check on mount in case the page already loads narrow
    handleResize();

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [setIsOpen]);

  return (
    <motion.aside
      className={`sidebar${mobile ? " sidebar--drawer" : ""}${mobile && mobileOpen ? " is-drawer-open" : ""}`}
      initial={false}
      animate={mobile ? { width: 272 } : { width: isOpen ? 248 : 72 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* ── BRAND ── */}
      <div
        className="sidebar-brand"
        onClick={() => (mobile ? onMobileClose && onMobileClose() : setIsOpen((prev) => !prev))}
        {...(mobile ? {} : { "data-bs-toggle": "tooltip", "data-bs-placement": "right", "data-bs-title": isOpen ? "Collapse sidebar" : "Expand sidebar" })}
      >
        <div className="brand-icon-wrap">
          <img src={logoShrink} alt="Dishky" className="brand-icon-img" />
        </div>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              className="brand-logo-wrap"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -8 }}
              transition={{ duration: 0.2 }}
            >
              <img src={logo} alt="Dishky" className="brand-logo-img" />
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div
          className="sidebar-toggle-icon"
          animate={{ rotate: isOpen ? 0 : 180 }}
          transition={{ duration: 0.3 }}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M9 11L5 7L9 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </motion.div>
      </div>

      {/* ── NAV ── */}
      <nav className="sidebar-nav">
        <div className="sidebar-menu">
          {menu.map((item, index) => {
            if (item.children) {
              const isAnyChildActive = item.children.some(
                (child) => location.pathname === child.path || location.pathname.startsWith(child.path + "/")
              );
              const isExpanded = openMenu === index;

              return (
                <div key={index} className="sidebar-group">
                  <button
                    className={`sidebar-link ${isAnyChildActive ? "sidebar-link-active" : ""}`}
                    onClick={(e) => {
                      if (isOpen) {
                        setOpenMenu(isExpanded ? null : index);
                      } else {
                        // Stage 4: clicking the trigger toggles the
                        // floating menu open/closed in collapsed mode.
                        cancelClose();
                        setHoverMenu((prev) =>
                          prev?.index === index ? null : computeHoverPosition(index, e.currentTarget.getBoundingClientRect())
                        );
                      }
                    }}
                    onMouseEnter={(e) => {
                      if (!isOpen) {
                        cancelClose();
                        setHoverMenu(computeHoverPosition(index, e.currentTarget.getBoundingClientRect()));
                      }
                    }}
                    onMouseLeave={() => {
                      if (!isOpen) {
                        // Stage 3: unhovering the trigger schedules a close;
                        // moving onto the floating menu cancels it (stage 1
                        // then governs when it actually closes).
                        scheduleClose();
                      }
                    }}
                  >
                    <span className="sidebar-icon-wrap">
                      <img src={item.icon} alt="" className="sidebar-icon-img" />
                    </span>

                    <AnimatePresence>
                      {isOpen && (
                        <motion.span
                          className="sidebar-label"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.15 }}
                        >
                          {item.label}
                        </motion.span>
                      )}
                    </AnimatePresence>

                    {isOpen && (
                      <motion.span
                        className="sidebar-chevron"
                        animate={{ rotate: isExpanded ? 90 : 0 }}
                        transition={{ duration: 0.22 }}
                      >
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                          <path d="M4 2L8 6L4 10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </motion.span>
                    )}
                  </button>

                  <AnimatePresence>
                    {/* NORMAL EXPAND */}
                    {isOpen && isExpanded && (
                      <motion.div
                        className="sidebar-submenu"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: [0.4, 0, 0.2, 1] }}
                      >
                        <div className="sidebar-submenu-inner">
                          {item.children.map((sub) => (
                            <NavLink
                              key={sub.path}
                              to={sub.path}
                              onClick={() => clearPageState(sub.path)}
                              className={({ isActive }) =>
                                `sidebar-sublink ${isActive ? "sublink-active" : ""}`
                              }
                            >
                              <img src={sub.icon} alt="" className="sublink-icon-img" style={SUBLINK_ICON_STYLE} />
                              <span className="sublink-label">{sub.label}</span>
                            </NavLink>
                          ))}
                        </div>
                      </motion.div>
                    )}

                    {/* FLOATING DROPDOWN */}
                    {!isOpen && hoverMenu?.index === index && (
                      <div
                        className="sidebar-floating-menu"
                        style={{
                          top: hoverMenu.top,
                          left: hoverMenu.left
                        }}
                        onMouseEnter={cancelClose}
                        onMouseLeave={scheduleClose}
                      >
                        {item.children.map((sub) => (
                          <NavLink
                            key={sub.path}
                            to={sub.path}
                            className={({ isActive }) =>
                              `sidebar-sublink ${isActive ? "sublink-active" : ""}`
                            }
                            onClick={() => {
                              clearPageState(sub.path);
                              cancelClose();
                              setHoverMenu(null);
                            }}
                          >
                            <img src={sub.icon} alt="" className="sublink-icon-img" style={SUBLINK_ICON_STYLE} />
                            <span className="sublink-label">{sub.label}</span>
                          </NavLink>
                        ))}
                      </div>
                    )}
                  </AnimatePresence>
                </div>
              );
            }

            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => clearPageState(item.path)}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "sidebar-link-active" : ""}`
                }
                {...(!isOpen ? { "data-bs-toggle": "tooltip", "data-bs-placement": "right", "data-bs-title": item.label } : {})}
              >
                <span className="sidebar-icon-wrap">
                  <img src={item.icon} alt="" className="sidebar-icon-img" />
                </span>

                <AnimatePresence>
                  {isOpen && (
                    <motion.span
                      className="sidebar-label"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                    >
                      {item.label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* ── FOOTER ── */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="sidebar-footer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="sidebar-footer-inner">
              <div className="sidebar-footer-info">
                <span className="sidebar-footer-name">{subscription?.restaurant?.name || "Dishky"}</span>
                <span className="sidebar-footer-role">Admin Panel</span>
              </div>
              {isSuperAdmin && (
                <a
                  className="sidebar-upgrade"
                  href={subscription?.manageUrl || "https://www.dishky.com/account/billing"}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Upgrade plan"
                  data-bs-toggle="tooltip"
                  data-bs-placement="top"
                  data-bs-title="Upgrade plan"
                >
                  <svg className="sidebar-upgrade-icon" width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z" />
                  </svg>
                </a>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.aside>
  );
};

export default Sidebar;