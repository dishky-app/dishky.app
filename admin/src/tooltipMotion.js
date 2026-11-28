/**
 * tooltipMotion.js — exit animation for every tooltip that React draws in <body> and removes on mouse-out.
 * When such an element leaves <body>, a copy (a "ghost") is put back for ~160 ms and fades out (see tooltipMotion.css),
 * so tooltips close as smoothly as they open without touching each component. Bootstrap tooltips fade by themselves.
 */
const SELECTOR = ".inv-tip, .dx-tip, .dx-tip-float, .chip-tooltip, .evt-pre-call-tooltip, .evt-res-call-tooltip, .cat-addr-tooltip, .cat-items-tooltip, .waste-tip, .k-tooltip";

export default function installTooltipMotion() {
  if (typeof window === "undefined" || typeof MutationObserver === "undefined" || window.__tipMotion) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  window.__tipMotion = true;
  const clearGhosts = () => document.querySelectorAll(".tip-ghost").forEach((g) => g.remove());
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.target !== document.body) continue;
      // a new tooltip is opening (e.g. the pointer moved to the next card): drop any fading copy at once so two never show together
      m.addedNodes.forEach((n) => { if (n.nodeType === 1 && !n.classList.contains("tip-ghost") && n.matches(SELECTOR)) clearGhosts(); });
      m.removedNodes.forEach((n) => {
        if (n.nodeType !== 1 || n.classList.contains("tip-ghost") || !n.matches(SELECTOR) || n.classList.contains("dx-tip-static")) return;
        if (n.style && n.style.visibility === "hidden") return; // never became visible — nothing to fade
        if (document.querySelector(SELECTOR.split(", ").map((s) => `body > ${s}:not(.tip-ghost)`).join(", "))) return; // another tooltip is already showing
        const ghost = n.cloneNode(true);
        ghost.classList.add("tip-ghost");
        ghost.removeAttribute("id");
        document.body.appendChild(ghost);
        setTimeout(() => ghost.remove(), 150);
      });
    }
  }).observe(document.body, { childList: true });
}
