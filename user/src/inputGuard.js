/**
 * inputGuard — one set of input rules for the whole app (the same file is used by all five React apps).
 *
 *   Text boxes   at most 5 words AND at most 100 characters
 *   Text areas   at most 500 characters
 *   Mobile no.   digits only, exactly 10 digits (a pasted +91 / 0 prefix is dropped)
 *
 * It listens once at the document level, so every current and future <input> / <textarea> is covered without touching each
 * component. Typing past a limit is simply not accepted; a mobile number that is not 10 digits turns the box red, shows a hint
 * and blocks the form's Save / Submit button until it is fixed.
 *
 * Not limited (their values are naturally longer / different): password, number, date & time, colour, file, checkbox, radio,
 * hidden, web addresses (type="url" or anything starting with http(s):// , data: or /), read-only boxes, and any box that has
 * data-no-guard.
 */
const SKIP_TYPES = new Set(["password", "number", "date", "datetime-local", "time", "month", "week", "color", "range", "file", "checkbox", "radio", "hidden", "button", "submit", "reset", "image", "url"]);
const MAX_WORDS = 5, MAX_CHARS = 100, MAX_AREA = 500, MOBILE_DIGITS = 10;
const MOBILE_HINT = /(mobile|phone|whatsapp|contact\s*(no|num))/i;
const SEARCHY = /search|filter|query|find|lookup/i;
const URLISH = /^\s*(https?:\/\/|data:|blob:|\/[\w-])/i;
const CANCEL_BTN = /cancel|close|back|clear|reset|dismiss|discard|skip|×|✕|✖/i;

const protoSetter = (el) => Object.getOwnPropertyDescriptor(el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, "value").set;

export const isMobileField = (el) => {
  if (!el || el.tagName !== "INPUT") return false;
  if (el.hasAttribute("data-no-guard")) return false;
  if (el.type === "tel") return true;
  if (!["text", ""].includes(el.type)) return false; // search boxes are never mobile fields
  const hay = [el.name, el.id, el.placeholder, el.getAttribute("aria-label")].join(" ");
  if (SEARCHY.test(hay)) return false; // "Search by name or mobile" is a search box, not a mobile field
  return MOBILE_HINT.test([el.name, el.id, el.placeholder, el.getAttribute("aria-label"), el.getAttribute("autocomplete") === "tel" ? "phone" : ""].join(" "));
};

/** the allowed version of a value (pure — easy to test) */
export function limitText(value, kind) {
  let v = String(value == null ? "" : value);
  if (kind === "mobile") {
    let d = v.replace(/\D/g, "");
    if (d.length > MOBILE_DIGITS && d.startsWith("91") && d.length <= 12) d = d.slice(2);
    if (d.length > MOBILE_DIGITS && d.startsWith("0")) d = d.slice(1);
    return d.slice(0, MOBILE_DIGITS);
  }
  if (kind === "textarea") return v.slice(0, MAX_AREA);
  if (URLISH.test(v)) return v;
  v = v.slice(0, MAX_CHARS);
  const re = /\S+/g; let n = 0, m, end = -1;
  while ((m = re.exec(v))) { n++; if (n > MAX_WORDS) { end = m.index; break; } }
  return end >= 0 ? v.slice(0, end) : v; // keeps the space after the 5th word, so a 6th word cannot start
}

const kindOf = (el) => {
  if (!el || el.readOnly || el.disabled || el.hasAttribute("data-no-guard")) return null;
  if (el.tagName === "TEXTAREA") return "textarea";
  if (el.tagName !== "INPUT" || SKIP_TYPES.has((el.type || "text").toLowerCase())) return null;
  return isMobileField(el) ? "mobile" : "text";
};

let tip = null;
function hideTip() { if (tip) { tip.remove(); tip = null; } }
function showTip(el, msg) {
  hideTip();
  const r = el.getBoundingClientRect();
  tip = document.createElement("div");
  tip.textContent = msg; tip.setAttribute("role", "alert");
  tip.style.cssText = `position:fixed;z-index:2147483647;left:${Math.max(8, Math.min(r.left, window.innerWidth - 230))}px;top:${r.bottom + 6}px;background:#b91c1c;color:#fff;font:600 12px/1.3 system-ui,Arial,sans-serif;padding:6px 10px;border-radius:8px;box-shadow:0 6px 18px rgba(0,0,0,.25);pointer-events:none;max-width:220px`;
  document.body.appendChild(tip);
  clearTimeout(showTip.t); showTip.t = setTimeout(hideTip, 3500);
}
const mobileBad = (el) => isMobileField(el) && !el.disabled && !el.readOnly && el.value !== "" && el.value.replace(/\D/g, "").length !== MOBILE_DIGITS;
const mark = (el) => { if (mobileBad(el)) el.setAttribute("aria-invalid", "true"); else if (el.getAttribute("aria-invalid") === "true" && isMobileField(el)) el.removeAttribute("aria-invalid"); };

function enforce(el) {
  const kind = kindOf(el); if (!kind) return;
  const before = el.value, after = limitText(before, kind);
  if (after !== before) {
    const pos = el.selectionStart;
    protoSetter(el).call(el, after); // bypasses React's value tracker so the corrected value reaches onChange
    try { if (pos != null) el.setSelectionRange(Math.min(pos, after.length), Math.min(pos, after.length)); } catch { /* type without selection */ }
    if (kind !== "mobile" && !el.__igShown) { el.__igShown = true; showTip(el, kind === "textarea" ? `Up to ${MAX_AREA} characters` : `Up to ${MAX_WORDS} words / ${MAX_CHARS} characters`); setTimeout(() => { el.__igShown = false; }, 1500); }
  }
  if (kind === "mobile") mark(el);
}

function firstBadMobile(scope) {
  if (!scope || !scope.querySelectorAll) return null;
  return Array.prototype.find.call(scope.querySelectorAll("input"), mobileBad) || null;
}
function block(e, bad) { e.preventDefault(); e.stopImmediatePropagation(); bad.setAttribute("aria-invalid", "true"); try { bad.focus(); } catch { /* ignore */ } showTip(bad, "Enter a 10-digit mobile number"); }

export function installInputGuard() {
  if (typeof document === "undefined" || window.__inputGuard) return;
  window.__inputGuard = true;
  const st = document.createElement("style");
  st.textContent = 'input[aria-invalid="true"]{border-color:#dc2626!important;box-shadow:0 0 0 3px rgba(220,38,38,.15)!important}';
  document.head.appendChild(st);

  document.addEventListener("input", (e) => enforce(e.target), true);
  document.addEventListener("paste", (e) => { const t = e.target; setTimeout(() => enforce(t), 0); }, true);
  document.addEventListener("blur", (e) => { const t = e.target; if (isMobileField(t)) { mark(t); if (mobileBad(t)) showTip(t, "Enter a 10-digit mobile number"); } }, true);
  document.addEventListener("focusin", (e) => { if (!isMobileField(e.target)) hideTip(); }, true);

  document.addEventListener("submit", (e) => { const bad = firstBadMobile(e.target); if (bad) block(e, bad); }, true);
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("button, [role=button], input[type=submit]");
    if (!b || b.disabled) return;
    if (CANCEL_BTN.test(`${b.textContent || ""} ${b.getAttribute("aria-label") || ""} ${b.title || ""} ${b.className || ""}`)) return;
    const scope = b.closest("form") || b.closest("[role=dialog], .modal, .modal-content, .popup, .drawer, .cms-modal");
    const bad = scope && firstBadMobile(scope);
    if (bad) block(e, bad);
  }, true);
}

installInputGuard();
