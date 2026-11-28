/**
 * alignActionColumns.js — right-aligns the header of every table column whose cells hold buttons
 * (Edit / Delete / Actions …), so the header sits above the right-aligned buttons (see App.css, "col-actions").
 * Installed once from index.js. Only the tables that actually changed are re-checked (one pass per animation
 * frame) — the old version re-scanned every table in every kept-alive page on every DOM change.
 */
const BTN = "button.modal-save-btn, button.modal-cancel-btn, button.modal-danger-btn";

function mark(table) {
  if (!table.isConnected) return;
  const head = table.tHead && table.tHead.rows[0];
  const body = table.tBodies && table.tBodies[0];
  if (!head || !body || head.cells.length === 0) return;
  const cols = new Set();
  Array.from(body.rows).slice(0, 4).forEach((tr) => {
    if (tr.cells.length !== head.cells.length) return; // empty-state / grouped rows
    Array.from(tr.cells).forEach((td, i) => { if (td.querySelector(BTN)) cols.add(i); });
  });
  Array.from(head.cells).forEach((th, i) => th.classList.toggle("col-actions", cols.has(i) && !th.querySelector(".sort-th")));
}

function collect(node, into) {
  const el = node.nodeType === 1 ? node : node.parentElement;
  if (!el) return;
  const owner = el.closest("table");
  if (owner) into.add(owner);
  if (el.tagName === "TABLE") into.add(el);
  else if (el.querySelectorAll) el.querySelectorAll("table").forEach((t) => into.add(t));
}

export function installActionColumnAlign() {
  if (typeof document === "undefined" || window.__actionColsInstalled) return;
  window.__actionColsInstalled = true;
  const pending = new Set();
  let queued = false;
  const run = () => { queued = false; const list = Array.from(pending); pending.clear(); list.forEach(mark); };
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
  new MutationObserver((records) => {
    for (const r of records) {
      collect(r.target, pending);
      r.addedNodes.forEach((n) => collect(n, pending));
    }
    if (pending.size) schedule();
  }).observe(document.body, { childList: true, subtree: true });
  document.querySelectorAll("table").forEach((t) => pending.add(t));
  schedule();
}
