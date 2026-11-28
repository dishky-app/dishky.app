import React, { useEffect, useState } from "react";
import api from "../../api";

const origin = () => String(api.defaults.baseURL || window.location.origin).replace(/\/$/, "");

/** website-name input with a live availability check (GET /cms-admin/site-name/check) */
export default function NameChecker({ value, onChange, onResult }) {
  const [state, setState] = useState({ status: "idle" });
  useEffect(() => {
    const name = value.trim().toLowerCase();
    if (!name) { setState({ status: "idle" }); onResult(false); return undefined; }
    setState({ status: "checking" });
    const t = setTimeout(async () => {
      try { const { data } = await api.get("/cms-admin/site-name/check", { params: { name }, silent: true }); setState({ status: data.available ? "ok" : "bad", reason: data.reason, suggestions: data.suggestions || [] }); onResult(!!data.available); }
      catch { setState({ status: "bad", reason: "Could not check right now" }); onResult(false); }
    }, 350);
    return () => clearTimeout(t);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="cms-name">
      <div className="cms-name-row"><span>{origin().replace(/^https?:\/\//, "")}/CMS/</span>
        <input autoFocus value={value} maxLength={40} placeholder="your-restaurant" onChange={(e) => onChange(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} /></div>
      <div className={`cms-name-state ${state.status}`}>
        {state.status === "checking" && "Checking availability…"}
        {state.status === "ok" && `✓ “${value.trim().toLowerCase()}” is available`}
        {state.status === "bad" && `✕ ${state.reason}`}
        {state.status === "idle" && "Letters, numbers and hyphens · 3–40 characters"}
      </div>
      {state.suggestions && state.suggestions.length > 0 && <div className="cms-sugg">Try: {state.suggestions.map((s) => <button type="button" key={s} onClick={() => onChange(s)}>{s}</button>)}</div>}
    </div>
  );
}
