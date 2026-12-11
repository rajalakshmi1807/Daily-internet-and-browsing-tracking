# NovaSearch Activity Tracker (Browser Extension)

This Manifest V3 extension captures your real browsing activity—active screen-time heartbeats, search queries, and article reading depth—and sends them to your local Node.js backend (`http://localhost:3001/api/analytics/*`).

## How to Install (Chrome / Edge)
1. Start the NovaSearch backend server (`server/` -> `npm.cmd run dev`) and frontend (`client/` -> `npm.cmd run dev`).
2. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and select this `extension/` folder.
4. Browse, search, and read as usual—your real activity will appear in `http://localhost:5173/dashboard` under `Tracked`!
