# What's Flying Over Me?

Angular 21 web app (Node 20.19+ or 22.12+) that shows the aircraft overhead and nearby right now — airline, model, altitude,
direction, distance, "where to look" in the sky, and alerts for interesting aircraft.

## Run it

```bash
npm install
npm start            # dev server at http://localhost:4200 (proxy.conf.json forwards /api/*)
```

Production (single Node process, no extra dependencies):

```bash
npm run build
node server.js       # http://localhost:4300   (PORT=8080 node server.js to change)
```

Open with a location in the URL to skip geolocation: `http://localhost:4200/?lat=20.55&lon=84.03`.
In Settings you can also paste a Flightradar24 map link such as `https://www.flightradar24.com/20.55,84.03/6`.

## Data sources (Settings → Data source)

| Source | Endpoint (via `/api/*` proxy) | Notes |
| --- | --- | --- |
| **Auto** (default) | FR24 first, falls back to adsb.lol | A banner tells you when it fell back |
| **Flightradar24** | `data-cloud.flightradar24.com/zones/fcgi/feed.js` + `data-live.flightradar24.com/clickhandler/` | Routes, airline names, photos. Unofficial web-map endpoints — they can change or rate-limit without notice, and FR24's terms restrict reuse of its data. For anything commercial use their paid API (fr24api.flightradar24.com). |
| **adsb.lol** | `api.adsb.lol/v2/point/{lat}/{lon}/{nm}` | Open community ADS-B data (ODbL). No routes/photos. |
| **Demo** | none | Simulated traffic around you — works offline, good for testing alerts. |

The browser can't call these hosts directly (CORS), which is why both `ng serve` and `server.js` proxy them.

## Features

- Browser geolocation (falls back to saved/manual location, default = the FR24 link centre 20.55, 84.03)
- North-up sky radar (SVG), aircraft coloured by altitude, rotated by heading, dead-reckoned between polls
- Nearest-first list: flight, route, airline, model, distance, compass bearing, altitude
- Detail sheet: photo + route (FR24), compass "face NNE and look 34° up", speed, vertical rate, squawk,
  closest-approach estimate (assumes current course/speed)
- Alerts (in-app toast, optional sound, system notification when the tab is in the background):
  rare/giant types (A380, 747, An-124, Beluga, MD-11…), military, emergency squawks 7500/7600/7700,
  anything overhead, low flyers, and your own watchlist (callsign / flight no / reg / type / airline code).
  Each aircraft+reason alerts at most once per 30 min.

## Code map

```
src/app/core/   models, geo math (haversine, bearing, elevation, CPA), lookup tables,
                flight-data.service (FR24 / adsb.lol / demo parsers), tracker.service (polling + derived state),
                location, settings (localStorage), notify
src/app/ui/     radar, aircraft-list, detail, settings-panel, toasts, fmt helpers
src/styles.scss all styling (global tokens)
proxy.conf.json dev proxy · server.js production server + proxy
```
