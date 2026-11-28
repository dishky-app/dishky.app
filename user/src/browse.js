// browse.js — "browse only" mode: the menu can be looked at, but nothing can be ordered or bought.
// Turned on by opening the app with ?browse=1 (the website's "See more" button does this) and kept for the
// rest of the tab's life. ?browse=0 turns it off again.
const KEY = "dishky-browse-only";

export const browseOnly = (() => {
  try {
    const q = new URLSearchParams(window.location.search).get("browse");
    if (q === "1") sessionStorage.setItem(KEY, "1");
    else if (q === "0") sessionStorage.removeItem(KEY);
    return sessionStorage.getItem(KEY) === "1";
  } catch { return false; }
})();

if (browseOnly && typeof document !== "undefined") document.documentElement.classList.add("browse-only");

// The only pages shown in browse mode: menu categories, dish lists / grids, dish details, ingredient details, best sellers.
const OK = ["categories", "subcategory", "foods", "food", "ingredient", "best-sellers"];
export const browseAllowed = (pathname) => OK.includes(String(pathname || "/").split("/").filter(Boolean)[0] || "");
