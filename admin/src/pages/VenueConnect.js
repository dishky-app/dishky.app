import { useState } from "react";
import api from "../api";
import { customerUrl, getRestaurant } from "../tenant";
import "./VenueConnect.css";

const STEPS = [
  ["Put the printer on the network", "Plug its LAN cable into the router (or set up its Wi-Fi), switch it on, then print the self-test slip (switch off, hold FEED, switch on). Note the IP address on the slip, e.g. 192.168.1.87, and port 9100. In the router, reserve that IP for the printer so it never changes."],
  ["Check the print computer can reach it", "Use a computer at the venue that stays on and is on the same network. Windows: Test-NetConnection <printer-ip> -Port 9100. Mac / Linux: nc -vz <printer-ip> 9100. It must say succeeded."],
  ["Set up the print-bridge folder (once)", "Install Node.js 18+. Copy the print-bridge folder to that computer, copy src/server.js into it as print-server.js, then run npm install inside the folder."],
  ["Start the print server and print a test slip", "Run PRINTER_IP=<printer-ip> npm run print-server (Windows PowerShell: $env:PRINTER_IP=\"<printer-ip>\"; npm run print-server). Open http://localhost:9001/test-print: the printer must print \"Printer Connected\" and cut. Leave it running."],
  ["Copy this venue's connection details", "Press \"Show connection details\" above and copy the Restaurant, Venue ID and Token. A new token stops the old one working at once."],
  ["Start the print bridge", "In a second terminal in the same folder set DISHKY_API_URL (the server address the dashboard uses), DISHKY_RESTAURANT, DISHKY_VENUE_ID and DISHKY_PRINTER_TOKEN, then run npm start. You should see \"Registered as … Waiting for print jobs…\"."],
  ["Test from the dashboard", "Open Orders and press Print KOT or Print Bill on an order. The slip prints within a few seconds."],
  ["Keep it running", "Install pm2 (npm install -g pm2) and run: pm2 start print-server.js, pm2 start bridge.js, pm2 save, pm2 startup, so printing comes back after the computer restarts."],
];

const PrinterGuide = ({ bridge, onCopy }) => {
  const [open, setOpen] = useState(false);
  const cmd = bridge
    ? `DISHKY_API_URL=<your Dishky server address> DISHKY_RESTAURANT=${bridge.restaurant || getRestaurant()} DISHKY_VENUE_ID=${bridge.venueId} DISHKY_PRINTER_TOKEN=${bridge.token} npm start`
    : "";
  return (
    <div className="vn-guide">
      <button type="button" className="vn-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? "Hide" : "Show"} step-by-step: connect a printer
      </button>
      {open && (
        <>
          <ol className="vn-steps">
            {STEPS.map(([title, text]) => (
              <li key={title}><strong>{title}</strong><span>{text}</span></li>
            ))}
          </ol>
          {cmd && (
            <div className="vn-url-row">
              <code className="vn-url">{cmd}</code>
              <button type="button" className="vn-btn" onClick={() => onCopy(cmd, "Command")}>Copy</button>
            </div>
          )}
          <p className="vn-hint">The full guide with troubleshooting is in print-bridge/README.md.</p>
        </>
      )}
    </div>
  );
};

// Inside the venue edit modal: the venue's public web address, and the token
// its print bridge uses to connect (Super Admin only; shown on request).
const VenueConnect = ({ venueId, slug, onSlugChange, toast }) => {
  const [bridge, setBridge] = useState(null);
  const [busy, setBusy] = useState(false);

  const copy = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied.`);
    } catch {
      toast.error("Couldn't copy. Select and copy it manually.");
    }
  };

  const reveal = async (rotate) => {
    setBusy(true);
    try {
      const res = rotate
        ? await api.post(`/venues/${venueId}/printer-token/rotate`)
        : await api.get(`/venues/${venueId}/printer-token`);
      setBridge(res.data);
      if (rotate) toast.success("New token created. Update your print bridge.");
    } catch (err) {
      toast.error(err.response?.data?.error || "Couldn't load the print bridge token");
    } finally {
      setBusy(false);
    }
  };

  const url = customerUrl(slug || "your-venue");

  return (
    <div className="vn-box">
      <div className="mat">
        <input
          className="mat-input"
          placeholder=" "
          value={slug || ""}
          onChange={(e) => onSlugChange(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40))}
        />
        <label className="mat-label">Web address (URL name)</label>
        <span className="mat-bar" />
      </div>
      <div className="vn-url-row">
        <code className="vn-url">{url}</code>
        <button type="button" className="vn-btn" onClick={() => copy(url, "Link")}>Copy</button>
      </div>
      <div className="vn-url-row">
        <code className="vn-url">{`${url}/display`}</code>
        <button type="button" className="vn-btn" onClick={() => copy(`${url}/display`, "Display link")}>Copy</button>
      </div>
      <p className="vn-hint">
        Open the second link on a TV or tablet near the counter: it shows live order status (preparing / ready for pickup) for this venue.
      </p>
      <p className="vn-hint">
        Table QR codes use <code>{url}/&lt;table&gt;</code>. Changing the URL name breaks QR codes already printed.
      </p>

      {venueId && (
        <div className="vn-bridge">
          <div className="vn-bridge-head">
            <strong>Print bridge</strong>
            <span>
              {!bridge && (
                <button type="button" className="vn-btn" disabled={busy} onClick={() => reveal(false)}>Show connection details</button>
              )}
            </span>
          </div>
          {bridge && (
            <>
              <dl className="vn-dl">
                <dt>Restaurant</dt><dd>{bridge.restaurant || getRestaurant()}</dd>
                <dt>Venue ID</dt><dd>{bridge.venueId}</dd>
                <dt>Token</dt>
                <dd>
                  <code className="vn-token">{bridge.token}</code>
                  <button type="button" className="vn-btn" onClick={() => copy(bridge.token, "Token")}>Copy</button>
                </dd>
              </dl>
              <button type="button" className="vn-btn vn-danger" disabled={busy} onClick={() => reveal(true)}>
                Generate new token
              </button>
            </>
          )}
          <PrinterGuide bridge={bridge} onCopy={copy} />
        </div>
      )}
    </div>
  );
};

export default VenueConnect;
