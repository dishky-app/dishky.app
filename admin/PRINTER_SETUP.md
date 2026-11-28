# Connecting a venue's computer to its thermal printer

How printing works: **Dashboard → Dishky API → print bridge (`bridge.js`, on the venue PC) → local print server (`print-server.js`, same PC, port 9001) → printer (network, port 9100)**.
The venue PC only makes an outbound connection, so no router ports need opening.

You need: a Windows/Mac/Linux PC at the venue with Node.js 18+, an ESC/POS network (LAN/WiFi) thermal printer (32-character / 58 mm paper), and both on the same network.

## 1. Give the printer a fixed IP
1. Print the printer's self-test page (usually: hold the FEED button while powering on). It shows the current IP and port (normally **9100**).
2. In your router, reserve that IP for the printer (DHCP reservation), or set a static IP on the printer. If the IP changes later, printing stops.
3. From the venue PC check it is reachable: `ping <printer-ip>`.

## 2. Get the venue's connection details (Super Admin)
1. Dashboard → **Venues** → edit the venue → **Print bridge** → **Show connection details**.
2. Note the **Restaurant**, **Venue ID** and **Token** (Copy button). **Generate new token** replaces the old one; update the bridge afterwards.

## 3. Install the bridge on the venue PC
1. Install Node.js from nodejs.org.
2. Copy the `print-bridge` folder to the PC (e.g. `C:\dishky\print-bridge`).
3. In that folder run: `npm install`

## 4. Start the local print server
```
set PRINTER_IP=192.168.1.87
set PRINTER_PORT=9100
set BUSINESS_NAME=My Restaurant
npm run server
```
(macOS/Linux: `PRINTER_IP=192.168.1.87 BUSINESS_NAME="My Restaurant" npm run server`)
Leave the window open. Check it is working:
- Open `http://localhost:9001/printer/status` → should show `"connected": true`.
- Open `http://localhost:9001/test-print` → the printer should print "Printer Connected ✓".
If it says "Printer not reachable", re-check the IP, the cable/WiFi and that the PC and printer are on the same network.

## 5. Start the bridge (second window, same folder)
```
set DISHKY_API_URL=https://<your-api-url>
set DISHKY_RESTAURANT=<restaurant from step 2>
set DISHKY_VENUE_ID=<venue id from step 2>
set DISHKY_PRINTER_TOKEN=<token from step 2>
npm run bridge
```
Expected output: `Registered as <restaurant> / <venue>. Waiting for print jobs…`
`Registration refused` means one of the three values is wrong (or the token was regenerated).

## 6. Test from the dashboard
1. Log in on any device and pick the same venue.
2. Place or open an order and press **Print KOT** / **Print Bill**. A "sent to printer" toast confirms it.
3. "Printer bridge is offline" → the bridge window is closed or has no internet. "No response from server" → the print server (step 4) is not running.

## 7. Keep it running
Run both commands automatically at boot so printing survives restarts:
- Windows: install PM2 (`npm i -g pm2 pm2-windows-startup`), then `pm2 start print-server.js` and `pm2 start bridge.js`, `pm2 save` (set the environment variables first or use an ecosystem file); or create Task Scheduler tasks "At startup" for each command.
- macOS/Linux: PM2 (`pm2 startup`, `pm2 save`) or a systemd/launchd service.

## Troubleshooting
| Symptom | Fix |
|---|---|
| Test print fails, status `connected: false` | Wrong IP/port, printer off, different network/VLAN |
| Bridge: "Registration refused" | Wrong restaurant / venue ID / token — copy again from Venues |
| Dashboard: "Printer bridge is offline" | Bridge not running, or PC has no internet |
| Prints cut off or wrapped badly | Printer must be 58 mm / 32 characters per line |
| Works then stops | Printer IP changed — reserve it in the router (step 1) |
