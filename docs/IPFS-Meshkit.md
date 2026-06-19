# IPFS Meshkit Integration

This app saves and retrieves invoices on IPFS using **[IPFS Meshkit](https://github.com/seetadev/IPFS-meshkit)** with a **local Kubo** node. Pinata was replaced with this SDK.

## Architecture

The Ionic app does **not** talk to Kubo RPC directly (browsers block cross-origin requests to port 5001). Instead:

```
┌─────────────────────┐     HTTP       ┌──────────────────────────┐
│  Invoice app        │  /health       │  server/ipfs-server.js   │
│  (Vite / Capacitor) │  /pin          │  @ipfs-meshkit/meshkit   │
│                     │  /retrieve/:cid│                          │
└─────────────────────┘ ─────────────► └────────────┬─────────────┘
         │ dev: /meshkit proxy                       │ upload · pin · retrieve
         │ (Vite → :4100)                            ▼
         │                              ┌──────────────────────────┐
         │  gateway fallback            │  Kubo (go-ipfs)           │
         └────────────────────────────► │  ./.ipfs · :5001 · :8080 │
                                        └──────────────────────────┘
```


| Layer      | Package / file                                                | Role                                                     |
| ---------- | ------------------------------------------------------------- | -------------------------------------------------------- |
| UI         | `src/pages/InvoicePage.tsx`, `src/components/Files/Files.tsx` | Save to IPFS, pin from file manager                      |
| Client API | `src/services/ipfs-service.ts`                                | `fetch` to Meshkit HTTP API                              |
| Settings   | `src/utils/settings.ts`                                       | Meshkit server URL, gateway URL                          |
| Server     | `server/ipfs-server.js`                                       | Starts Kubo via Meshkit, exposes REST API                |
| SDK        | `@ipfs-meshkit/meshkit`                                       | `init({ localNode: true })`, `upload`, `pin`, `retrieve` |


## Prerequisites

1. **Kubo** — install [Kubo](https://docs.ipfs.tech/install/) so `ipfs` is on your PATH.
2. **IPFS Meshkit** — this app links the local Meshkit repo:
  ```bash
   cd ../../IPFS-meshkit
   npm install && npm run build
  ```
3. **App dependencies**:
  ```bash
   cd ../GovtInvoice/Govt-Invoice-Ipfs
   npm install
  ```

The dependency is declared as a file link in `package.json`:

```json
"@ipfs-meshkit/meshkit": "file:../../IPFS-meshkit/packages/meshkit"
```

## Running locally

Use **two terminals**:

**Terminal 1 — Meshkit + Kubo**

```bash
npm run ipfs:server
```

Expected output:

```
IPFS Meshkit — ready
  Meshkit API: http://127.0.0.1:4100
  Kubo RPC:    http://127.0.0.1:5001
  Gateway:     http://127.0.0.1:8080/ipfs/<cid>
```

**Terminal 2 — app**

```bash
npm run dev
```

Open the app at `http://127.0.0.1:3000` (or `http://localhost:3000`).

Pinned blocks are stored in `./.ipfs` (gitignored).

## Configuration

Set these under **Settings → IPFS** or in the **IPFS Cloud** modal:


| Setting                | Default (dev)                 | Description                                                                                                                               |
| ---------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Meshkit Server URL** | *(empty)*                     | Empty in dev uses the Vite proxy (`/meshkit` → port 4100). For production or mobile use `http://127.0.0.1:4100` or your machine's LAN IP. |
| **IPFS Gateway URL**   | `http://127.0.0.1:8080/ipfs/` | Kubo gateway — used as fallback when retrieving by CID.                                                                                   |


> **Do not** point the app at `http://127.0.0.1:5001`. That is Kubo's RPC port; the browser cannot use it directly.

### Clear old Pinata / Kubo settings

If you previously saved a Kubo API URL, reset in the browser console:

```javascript
const s = JSON.parse(localStorage.getItem('app_settings') || '{}');
delete s.ipfsKuboApiUrl;
s.ipfsMeshkitServerUrl = '';
localStorage.setItem('app_settings', JSON.stringify(s));
location.reload();
```

## Meshkit HTTP API

`server/ipfs-server.js` exposes:


| Method | Path             | Description                                            |
| ------ | ---------------- | ------------------------------------------------------ |
| `GET`  | `/health`        | Connection test — returns `{ ok: true, nodes: [...] }` |
| `POST` | `/pin`           | JSON invoice body → `{ IpfsHash, PinSize, Timestamp }` |
| `GET`  | `/retrieve/:cid` | Returns invoice JSON                                   |


Default port: **4100** (override with `MESHKIT_SERVER_PORT`).

In dev, Vite proxies `/meshkit/`* to `http://127.0.0.1:4100` (see `vite.config.ts`).

## User operations

### Save to IPFS

- **Editor** → **More Actions** → **Save to IPFS**
- **File Manager** → green **Pin to IPFS** on a row

The invoice JSON is uploaded and pinned via Meshkit. On success the CID is shown and copied to the clipboard.

### Retrieve from IPFS

- **File Manager** → **Import IPFS** → enter CID

Retrieval tries the Meshkit server first, then the configured gateway.

## Key source files

```
server/ipfs-server.js          # Meshkit bootstrap + HTTP API
src/services/ipfs-service.ts   # Client calls to /health, /pin, /retrieve
src/utils/settings.ts          # URL normalization and storage
src/pages/SettingsPage.tsx     # IPFS settings UI
src/components/IpfsCloudModal.tsx
vite.config.ts                 # /meshkit dev proxy
```

## Troubleshooting


| Problem                                             | Fix                                                                                                                  |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `No reachable nodes (tried: http://127.0.0.1:5001)` | Old setting — clear `ipfsKuboApiUrl` (see above). Use empty Meshkit URL in dev.                                      |
| `IPFS Upload Failed` / connection refused           | Run `npm run ipfs:server` and confirm port 4100 is listening.                                                        |
| `EADDRINUSE` on 4100                                | Another process is using the port. Stop it or set `MESHKIT_SERVER_PORT=4101`.                                        |
| Kubo already running (`Managed: false`)             | Fine — Meshkit attaches to the existing daemon. Restart with `ipfs shutdown && npm run ipfs:server` if uploads fail. |
| Dev server proxy not working                        | Restart `npm run dev` after changing `vite.config.ts`.                                                               |


## Mobile (Capacitor)

Point **Meshkit Server URL** to your dev machine's LAN address, e.g. `http://192.168.1.42:4100`. Ensure:

- `npm run ipfs:server` is running on that machine
- The device can reach port 4100 on the LAN
- Android cleartext HTTP is allowed for local dev if needed

## Related

- [IPFS Meshkit README](../../IPFS-meshkit/README.md) — SDK docs, Helia comparison, API reference
- [Meshkit × Kubo integration notes](../../IPFS-meshkit/docs/Meshkit-Kubo-Integration.md)

