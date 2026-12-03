/**
 * goBack.js — go to the PREVIOUS page (browser history), so the page left behind comes back exactly as it was
 * (filters, search, tab, rows, scroll — see KeepAliveRoutes / pageState). Only when there is no earlier page inside
 * the app (the page was opened from a bookmark / pasted link / reload) does it fall back to `fallback`.
 * Never push the list path with navigate(list): that opens the list fresh and loses everything.
 */
export function goBack(navigate, fallback = "/") {
  const idx = window.history.state && window.history.state.idx;
  if (typeof idx === "number" && idx > 0) navigate(-1);
  else navigate(fallback, { replace: true });
}
