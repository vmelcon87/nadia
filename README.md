# NadIA

NadIA is a small mobile web app (PWA) for keeping a daily log of a baby's feeds, diapers, fever readings and baths, with photos and a weekly report to take to the pediatrician. The interface is in Spanish.

It can run in two ways:

- **On a home server** (for example a Raspberry Pi with Docker). Several phones share the same data, and photos are kept on the server.
- **As a static site** (GitHub Pages or any static host). Each phone keeps its own data and nothing is shared.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | The complete app (HTML, CSS and JS inline, no build step) |
| `server.js` | Home server: serves the app and stores the shared data (Node, no dependencies) |
| `Dockerfile`, `docker-compose.yml` | Run the home server with Docker |
| `manifest.webmanifest` | PWA manifest (name, colors, icons) |
| `sw.js` | Cache-first service worker for offline use (only active over HTTPS or on localhost) |
| `icons/` | App icons (SVG source, 192/512 PNG, maskable 512, Apple touch 180) |

## Home server (Raspberry Pi)

Requirements: Docker with the Compose plugin.

```sh
git clone https://github.com/vmelcon87/nadia.git
cd nadia
docker compose up -d --build
```

The app is then at `http://<raspberry-ip>:8080`. Open that address on each phone, from home or through the home VPN, and add it to the home screen. Give the Raspberry Pi a fixed IP on the local network so the address does not change.

### How syncing works

- Every change is saved on the phone first, so the app keeps working when the server cannot be reached.
- When the server answers, the phone sends its pending changes and receives the other phones' changes. This happens when the app opens, when it comes back to the foreground, after each change, when the network returns and every 30 seconds.
- If two phones change the same entry, the most recent change wins. Deleted entries are kept on the server as deletion marks so the deletion reaches every phone.
- Photos are resized on the phone (1600 px, JPEG) and wait on the phone until they can be uploaded.
- The date line shows "sin conexión" while the server cannot be reached. The backup card in "Informe" shows whether everything has been sent.
- The first time a phone that already has entries connects, those entries are uploaded.

Over plain HTTP the browser does not enable the service worker, so the app needs to reach the server to open. Once it is open, entries can be added without connection and are sent later.

### Data and backups

All shared data lives in the `data/` folder next to `docker-compose.yml`:

- `data/nadia.json`: all entries and the baby's name. `nadia.json.bak` is the previous version.
- `data/photos/`: one JPEG per photo.

To back up, copy the whole `data/` folder somewhere else (a USB drive, another computer). To restore, put it back and restart the container. Keeping `data/` on a USB drive or SSD is safer than on the SD card.

There are no accounts: anyone who can reach the server on the network can use the app. Do not expose port 8080 to the internet; use the home VPN to connect from outside.

### Updating

```sh
git pull
docker compose up -d --build
```

When `index.html` or other app files change, bump the `VERSION` constant in `sw.js` (for example `nadia-v2` → `nadia-v3`) so browsers that use the service worker pick up the new files.

## Static site (GitHub Pages)

The same files also work as a static site: GitHub Pages serves this repository from the `main` branch, root folder (`/`). There, without `server.js`, the app detects that there is no server and keeps all data only on the phone, in the browser's `localStorage` under the key `diario-bebe:v1`. Use the JSON backup in "Informe" to copy data between phones.

To move data from the static site to the home server, copy the backup on the static site and restore it in the app served by the home server.
