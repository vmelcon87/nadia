# NadIA

NadIA is a small, installable mobile web app (PWA) for keeping a daily log of a baby's feeds, diapers, fever readings and baths, with a weekly report to take to the pediatrician. The interface is in Spanish.

The whole app is a single `index.html` (HTML, CSS and JS inline), with no build step and no dependencies.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | The complete app |
| `manifest.webmanifest` | PWA manifest (name, colors, icons) |
| `sw.js` | Cache-first service worker for offline use |
| `icons/` | App icons (SVG source, 192/512 PNG, maskable 512, Apple touch 180) |

All paths are relative, so the app works from a sub-path such as `https://<user>.github.io/nadia/`.

## Deploy

The app is served by GitHub Pages from the `main` branch, root folder (`/`). Any static HTTPS host works the same way: upload the files as they are.

To install it on a phone, open the URL and:

- iPhone (Safari): Share → Add to Home Screen.
- Android (Chrome): menu → Install app.

After the first load it works offline.

## Updating

The service worker serves files from its cache first. Whenever you change any file, bump the `VERSION` constant in `sw.js` (for example `nadia-v1` → `nadia-v2`) and push. Installed copies pick up the new version on the next visits, once the new service worker activates.

## Data and privacy

There is no backend and no account. All data lives only on the device, in the browser's `localStorage` under the key `diario-bebe:v1`. Clearing the browser data or uninstalling the app deletes it. Use the JSON backup in the "Informe" section to copy or restore the data.
