/**
 * TableManagement.js  —  Dishky Admin Panel
 * Table layout and management page
 */

import { customerUrl } from "../../tenant";
import { useState } from "react";

import * as XLSX from "xlsx";
import { QRCodeCanvas } from "qrcode.react";

import api from "../../api";

import closeIcon from "../../icon/close-icon.png";
import deleteIcon from "../../icon/delete-icon.png";
import qrIcon from "../../icon/qr-icon.png";
import logo from "../../icon/logo.png";
import { useToast } from "../../useToast";
import { useVenue } from "../../context/VenueContext";
import Button3D from "../../components/Button3D";
import useAnimatedModal from "../../hooks/useAnimatedModal";
import CollapseChevron from "../../components/CollapseChevron";
import CollapseSection from "../../components/CollapseSection";

import "./TableManagement.css";
import "../ModalCSS.css";

import { usePageState } from "../../utils/pageState";
import PageBack from "../../components/PageBack";
const TableManagement = ({ adminData, setAdminData }) => {
  // ── Hooks

  const { toast } = useToast();
  const { currentVenue } = useVenue();
  const tables = adminData.tables?.[0]?.list || [];
  const [headerCollapsed, setHeaderCollapsed] = usePageState("headerCollapsed", false);
  const [, setShowQRModal] = useState(false);
  const qrModal = useAnimatedModal("tableManagement-qr");
  const [selectedTable, setSelectedTable] = useState(null);
  const [newlyAddedTable, setNewlyAddedTable] = useState(null);

  const addTable = async () => {
    const num = tables.length ? Math.max(...tables) + 1 : 1;
    if (tables.includes(num)) {
      toast.warning("Table already exists");
      return;
    }
    const updated = [...tables, num].sort((a, b) => a - b);
    try {
      await api.put("/tables/1", { id: 1, list: updated });
      setAdminData(prev => ({ ...prev, tables: [{ id: 1, list: updated }] }));
      toast.success("Table added successfully.");
      setNewlyAddedTable(num);
      // Clear the highlight after the intro animation has had time
      // to draw attention, so it doesn't linger indefinitely.
      setTimeout(() => setNewlyAddedTable(prev => (prev === num ? null : prev)), 2600);
    } catch (err) {
      console.error("Failed to add table:", err);
      toast.error("Failed to add table");
    }
  };

  const handleRemoveTable = (tableNo) => {
    toast.confirm(`Remove Table ${tableNo}? This will permanently remove it and its QR code.`, async () => {
      // Re-read the current table list at the moment the user actually
      // confirms, not from a variable captured when the toast was first
      // created — same reasoning as handleDelete in Dishes.js.
      const currentTables = adminData.tables?.[0]?.list || [];
      const updated = currentTables.filter(t => t !== tableNo);
      try {
        await api.put("/tables/1", { id: 1, list: updated });
        setAdminData(prev => ({ ...prev, tables: [{ id: 1, list: updated }] }));
        toast.success("Table removed.");
      } catch (err) {
        console.error("Failed to remove table:", err);
        toast.error("Failed to remove table");
      }
    });
  };

  // ── Helpers

  const getQRValue = (tableNo) => {
    // dishky.com/<restaurant>/<venue>/<table>
    return customerUrl(currentVenue?.slug, tableNo);
  };

  const exportTables = () => {
    if (!tables.length) { toast.warning("No tables to export"); return; }

    // We build one canvas per table, convert to data-URL, then write to XLSX
    const processNext = (idx, rows) => {
      if (idx >= tables.length) {
        // All canvases rendered — write file
        const sheet = XLSX.utils.json_to_sheet(rows);
        sheet["!cols"] = [
          { wch: 10 },  // Table No
          { wch: 50 },  // QR URL
          { wch: 30 },  // QR Link label (clickable in Excel)
        ];
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, sheet, "Tables");
        XLSX.writeFile(wb, `tables_qr_${new Date().toISOString().slice(0, 10)}.xlsx`);
        return;
      }
      const t = tables[idx];
      const url = getQRValue(t);

      // Create an off-screen canvas, render QR into it, export as PNG download-link
      const offCanvas = document.createElement("canvas");
      offCanvas.width = 300;
      offCanvas.height = 300;

      // Use qrcode library directly to draw on canvas
      import("qrcode").then(QRCode => {
        QRCode.toCanvas(offCanvas, url, { width: 300, margin: 1, errorCorrectionLevel: "H" }, (err) => {
          const dataUrl = err ? "" : offCanvas.toDataURL("image/png");
          rows.push({
            "Table No": t,
            "QR URL": url,
            "QR Download": dataUrl
              ? { t: "s", v: "Download QR", l: { Target: dataUrl } }
              : url,
          });
          processNext(idx + 1, rows);
        });
      }).catch(() => {
        // fallback: just store the URL
        rows.push({ "Table No": t, "QR URL": url, "QR Download": url });
        processNext(idx + 1, rows);
      });
    };

    processNext(0, []);
  };

  const drawRoundedRect = (ctx, x, y, width, height, radius) => {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  };

  const downloadQR = () => {
    const qrCanvas = document.getElementById("table-qr");
    if (!qrCanvas) return;

    const exportSize = 1000;
    const finalCanvas = document.createElement("canvas");
    finalCanvas.width = exportSize;
    finalCanvas.height = exportSize;
    const ctx = finalCanvas.getContext("2d");

    ctx.drawImage(qrCanvas, 0, 0, exportSize, exportSize);

    const image = new Image();
    image.src = logo;
    image.onload = () => {
      const maxLogoSize = exportSize * 0.2;
      const aspectRatio = image.width / image.height;
      let drawWidth, drawHeight;
      if (aspectRatio > 1) {
        drawWidth = maxLogoSize;
        drawHeight = maxLogoSize / aspectRatio;
      } else {
        drawHeight = maxLogoSize;
        drawWidth = maxLogoSize * aspectRatio;
      }
      const padding = 12;
      const radius = 20;
      const boxSize = Math.max(drawWidth, drawHeight) + padding * 2;
      const rectX = (exportSize - boxSize) / 2;
      const rectY = (exportSize - boxSize) / 2;

      ctx.fillStyle = "#fff";
      drawRoundedRect(ctx, rectX, rectY, boxSize, boxSize, radius);
      ctx.fill();

      const logoX = rectX + (boxSize - drawWidth) / 2;
      const logoY = rectY + (boxSize - drawHeight) / 2;
      ctx.drawImage(image, logoX, logoY, drawWidth, drawHeight);

      const url = finalCanvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = url;
      link.download = `table-${selectedTable}.png`;
      link.click();
    };
  };

  return (
    <div className="inner-page">

      {/* HEADER */}
      <div className="header">
        <div className="filter-group">
          <div className="header-title-row">
            <PageBack />
            <div className="header-collapse-col">
              <button
                type="button"
                className="header-collapse-btn"
                onClick={() => setHeaderCollapsed(prev => !prev)}
                data-bs-toggle="tooltip" data-bs-placement="top" data-bs-title={headerCollapsed ? "Expand header" : "Collapse header"}
                aria-expanded={!headerCollapsed}
              >
                <CollapseChevron collapsed={headerCollapsed} />
              </button>
            </div>
            <div className="header-title-col">
              <div className="header-title-with-count">
                <h2 className="title">Table Management</h2>
                <span className="result-count">
                  {tables.length} table{tables.length !== 1 ? "s" : ""}
                </span>
              </div>
            </div>
          </div>
        </div>

        <Button3D onClick={exportTables}>Export</Button3D>

      </div>

      {/* GRID */}
      <div className="table-mgmt-grid-wrapper">
        <CollapseSection collapsed={headerCollapsed}>
        {tables.length > 0 ? (
          <div className="table-mgmt-grid">
            <Button3D style={{ width: "100%" }} onClick={addTable} role="button" tabIndex={0}>
              <div style={{ textAlign: "center", width: "100%" }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: "#fff", letterSpacing: "0.07em", textTransform: "uppercase", marginBottom: 16 }}>
                  New
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, color: "#f0f0f0" }}>
                  Add Table
                </div>
              </div>
            </Button3D>
            {tables.map(t => (
              <div className={`table-card${newlyAddedTable === t ? " table-card--new" : ""}`} key={t}>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#a3a3a3", letterSpacing: "0.07em", textTransform: "uppercase", marginBottom: 4 }}>
                    Table
                  </div>
                  <div style={{ fontSize: 22, fontWeight: 600, color: "#0f0f0f", letterSpacing: "-0.02em", lineHeight: 1 }}>
                    {t}
                  </div>
                </div>

                <div className="table-actions">
                  <Button3D variant="cancel" iconOnly title="Show QR"
                    onClick={e => {
                      e.stopPropagation();
                      setSelectedTable(t);
                      setShowQRModal(true);
                      qrModal.open();
                    }}><img src={qrIcon} alt="QR" className="qr-icon" /></Button3D>

                  <Button3D variant="cancel" iconOnly title="Remove table"
                    onClick={() => handleRemoveTable(t)}><img src={deleteIcon} alt="" /></Button3D>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="table-mgmt-grid">
            <div className="table-card table-card-add" onClick={addTable} role="button" tabIndex={0}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#a3a3a3", letterSpacing: "0.07em", textTransform: "uppercase", marginBottom: 4 }}>
                  New
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, color: "#0f0f0f" }}>
                  Add Table
                </div>
              </div>
              <div className="table-card-add-icon">+</div>
            </div>
          </div>
        )}
        </CollapseSection>
      </div>

      {/* QR MODAL */}
      {qrModal.shouldRender && (
        <div
          className={`modal-overlay ${qrModal.overlayClass}`}
        >
          <div
            className={`qr-modal ${qrModal.modalClass}`}
            onClick={e => e.stopPropagation()}
          >
            <div className="qr-modal-header">
              <div>
                <h3>Table {selectedTable}</h3>
                {currentVenue?.name && <p className="qr-modal-branch">{currentVenue.name}</p>}
              </div>
              <Button3D variant="cancel" iconOnly onClick={() => qrModal.close(() => setShowQRModal(false))}><img alt="" src={closeIcon} /></Button3D>
            </div>

            <div className="qr-modal-body">
              <div className="qr-preview">
                <QRCodeCanvas
                  id="table-qr"
                  value={getQRValue(selectedTable)}
                  size={200}
                  level="H"
                  includeMargin
                />
                <img src={logo} alt="logo" className="qr-logo-center" />
              </div>

              <p className="qr-url-label">{getQRValue(selectedTable)}</p>

              <Button3D onClick={downloadQR}>Download QR ↓</Button3D>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default TableManagement;