/**
 * LayerTools — the "Images" tab of the website editor: pictures placed anywhere on the page.
 * Drag a picture in the preview to move it, pull the corner handle to resize, the round handle on top to rotate.
 * Everything else (opacity, rounded corners, exact position, page, link, hide on phones) is set here.
 */
import React from "react";
import FieldEditor from "./FieldEditor";
import { useImageTools } from "./ImageTools";
import { Mini } from "./ui";

export function LayersPanel({ layers, fields, defaults, max, onChange, onUpload, focus, toast }) {
  const tools = useImageTools();
  const list = Array.isArray(layers) ? layers : [];
  const add = (src) => {
    if (list.length >= max) { toast.error(`You can add up to ${max} pictures`); return; }
    const y = 120 + list.length * 40;
    onChange([...list, { ...defaults, src: src || "", y }]);
  };
  const field = { key: "layers", label: "Pictures", type: "list", items: fields, max, itemLabel: "alt" };
  return (
    <div className="cms-fields">
      <p className="cms-muted">Place a picture anywhere on your page. <b>Drag</b> it in the preview to move it, pull the <b>corner handle</b> to resize and the <b>round handle</b> to rotate. Arrow keys nudge the selected picture.</p>
      <div className="cms-palette">
        <Mini onClick={() => (tools ? tools.openLibrary((u) => u && add(u)) : add(""))}>Add picture</Mini>
      </div>
      <FieldEditor fields={[field]} value={{ layers: list }} onChange={(v) => onChange(v.layers || [])} onUpload={onUpload} focus={focus} />
    </div>
  );
}
