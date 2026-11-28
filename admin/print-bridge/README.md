# Connecting a venue's printer to Dishky — step by step

Two small programs run on **one computer at the venue** (the "print computer"), next to the receipt printer:

```
Dashboard (browser) ──► Dishky server ──► print bridge (bridge.js) ──► print server (print-server.js, port 9001) ──► receipt printer (LAN, port 9100)
```

* **print server** (`src/server.js`, run here as `print-server.js`) talks to the printer over the network (ESC/POS, 80 mm, 32 characters wide).
* **print bridge** (`bridge.js`) connects *out* to Dishky (no ports to open on your router), proves which venue it belongs to, and hands every KOT / Bill / test print to the print server.

The print computer must stay **on and logged in** whenever the venue is open.

---

## Before you start

| You need | Notes |
|---|---|
| A computer at the venue (Windows, Mac or Linux) | Always on while the venue is open, on the **same Wi-Fi / LAN** as the printer |
| Node.js **18 or newer** | https://nodejs.org → check with `node -v` |
| A **network (LAN / Wi-Fi) ESC/POS thermal printer** | Port 9100 (the default on almost every model: Epson TM-T82/T88, Xprinter, TVS, Rongta…) |
| Super Admin login to the Dishky dashboard | To read the venue's connection token |

---

## Step 1 — Put the printer on the network

1. Plug the printer's LAN cable into the router / switch (or set up its Wi-Fi from the printer's manual), then switch it on.
2. Print the **self-test slip**: switch the printer off, hold the **FEED** button, switch it on, release when it starts printing. The slip shows the printer's **IP address** (for example `192.168.1.87`) and the port (normally `9100`).
3. Give the printer a **fixed IP**: in the router's admin page, add a *DHCP reservation* (or "static lease") for the printer, so its IP never changes. If the IP changes later, printing stops.

## Step 2 — Check the computer can reach the printer

Replace `192.168.1.87` with your printer's IP.

* Windows (PowerShell): `Test-NetConnection 192.168.1.87 -Port 9100` → `TcpTestSucceeded : True`
* Mac / Linux: `nc -vz 192.168.1.87 9100` → `succeeded`

If it fails: the computer and printer are on different networks (guest Wi-Fi?), the IP is wrong, or the printer is off.

## Step 3 — Set up the folder (once)

1. Copy the `print-bridge` folder to the print computer (e.g. `C:\dishky\print-bridge`).
2. Copy `src/server.js` from the admin project into that folder and rename it **`print-server.js`**.
3. Open a terminal in the folder and run: `npm install`

## Step 4 — Start the print server and test the printer

Open a terminal in the `print-bridge` folder.

Windows (PowerShell):
```powershell
$env:PRINTER_IP="192.168.1.87"; $env:PRINTER_PORT="9100"; $env:BUSINESS_NAME="Your Restaurant"
npm run print-server
```
Mac / Linux:
```bash
PRINTER_IP=192.168.1.87 PRINTER_PORT=9100 BUSINESS_NAME="Your Restaurant" npm run print-server
```
You should see the **"Dishky Print Server — http://localhost:9001"** box. Then, in a browser on the same computer:

* `http://localhost:9001/printer/status` → `{"connected":true, ...}`
* `http://localhost:9001/test-print` → the printer prints **"Printer Connected ✓"** and cuts the paper.

Do not continue until the test slip prints. Leave this terminal open.

## Step 5 — Get the venue's connection details from the dashboard

1. Dashboard → **Venues** → edit the venue → **Print bridge** → **Show connection details**.
2. Copy the **Restaurant**, **Venue ID** and **Token** (use the Copy buttons).

> **Generate new token** makes a new token and the old one stops working at once — update the bridge afterwards.
> Each venue has its own token; a venue's bridge only prints that venue's orders.

## Step 6 — Start the print bridge

Open a **second** terminal in the same folder.

Windows (PowerShell):
```powershell
$env:DISHKY_API_URL="https://YOUR-DISHKY-API-ADDRESS"
$env:DISHKY_RESTAURANT="your-restaurant"
$env:DISHKY_VENUE_ID="venue_1"
$env:DISHKY_PRINTER_TOKEN="paste-the-token-here"
npm start
```
Mac / Linux:
```bash
DISHKY_API_URL=https://YOUR-DISHKY-API-ADDRESS DISHKY_RESTAURANT=your-restaurant \
DISHKY_VENUE_ID=venue_1 DISHKY_PRINTER_TOKEN=paste-the-token-here npm start
```
`DISHKY_API_URL` is the server address the dashboard itself uses. Expected output:

```
Registered as your-restaurant / venue_1. Waiting for print jobs…
```

## Step 7 — Test from the dashboard

Open **Orders**, pick an order, and press **Print KOT** / **Print Bill**. The slip should print within a few seconds and the dashboard shows "sent to printer".

## Step 8 — Keep it running (recommended)

So printing survives a restart of the computer, run both programs with **pm2** (set the same environment variables first):

```
npm install -g pm2
pm2 start print-server.js --name dishky-print-server
pm2 start bridge.js --name dishky-print-bridge
pm2 save
pm2 startup        # follow the one-line command it prints
```
(On Windows, `pm2-windows-startup`, or Task Scheduler "At log on" running the two `npm` commands, does the same.)

---

## Troubleshooting

| What you see | Cause / fix |
|---|---|
| `Set DISHKY_RESTAURANT, DISHKY_VENUE_ID and DISHKY_PRINTER_TOKEN…` | One of the three variables is missing in this terminal — environment variables only last for that terminal window. |
| `Registration refused: Invalid restaurant, venue or token` | Wrong Restaurant / Venue ID / Token, or the token was regenerated. Copy the details again from Venues → Print bridge. |
| Bridge connects but nothing prints, dashboard says "No response" | The print server (Step 4) is not running, or `LOCAL_PRINT_SERVER` points somewhere else (default `http://localhost:9001`). |
| `/printer/status` says "Printer not connected" | Wrong `PRINTER_IP` / `PRINTER_PORT`, printer off, or different network. Repeat Step 2. |
| Dashboard says "Not connected to server" | The browser lost its connection to Dishky — refresh the page. |
| Test slip prints but KOT / Bill text is cut or garbled | The printer must be an 80 mm, 32-character ESC/POS model; check the paper width and code page in the printer's settings. |
| It worked yesterday, not today | The computer restarted (use Step 8) or the printer's IP changed (use the fixed IP from Step 1). |
