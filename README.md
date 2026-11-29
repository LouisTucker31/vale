# Vale

A React + Vite + TypeScript weather PWA. Uses [Open-Meteo](https://open-meteo.com/), which is free and doesn't need an API key. You can install it to your iPhone home screen, and it works offline.

## Features
- Animated sky that changes with the conditions: clear, partly cloudy, cloudy, fog, rain, storm and snow, with separate day and night versions
- Current conditions, a 24-hour strip, a 10-day forecast, and tiles for wind, humidity, UV, rain chance, sunrise/sunset and pressure
- Location search. The input is 16px so iOS Safari doesn't zoom in. Search also offers "use current location" (GPS)
- Saved places (heart button). Swipe left or right on the temperature to switch between them
- Pull to refresh, haptic taps (iOS 18+ and Android), share sheet, and swipe-down to close sheets
- No pinch or double-tap zoom. Content stays inside the notch and home-indicator areas (safe areas)
- **Offline:** the app shell is precached, so the app always opens. Each place's last forecast is cached and shown with an "Offline" banner. If a place has no cached forecast, a dedicated offline page lists the places that do
- **Auto-update:** the app checks for a new deploy on launch, every 30 minutes, and whenever it comes back to the foreground or reconnects. A new build replaces the old cache, the app reloads, and a toast says "Updated to the latest version". The weather data refreshes when you come back online and whenever it's more than 10 minutes old

## Run locally
```bash
npm install
npm run dev        # http://localhost:5173 (also shown on your LAN IP for testing on the phone)
npm run build && npm run preview   # to test the service worker / offline mode
```

## Project layout
Every file sits in the project root; there are no subfolders. The build output in `dist/` is flat too. `vite.config.ts` copies the icons into the build, and the base path is relative (`./`), so the app works at any URL without any repo-name config.

## Deploy to GitHub Pages
1. Push this folder to a GitHub repo.
2. Run `npm run deploy`. This builds the app and publishes `dist/` to a `gh-pages` branch.
3. In the repo, go to **Settings → Pages → Deploy from a branch**, then choose **gh-pages** and **/ (root)**.
4. Open `https://<username>.github.io/<repo-name>/` in Safari, then tap **Share → Add to Home Screen**. Open the app once while you're online so it caches itself.

To ship an update, run `npm run deploy` again. Installed copies update themselves.

## Icons
To regenerate the icons, run `python3 make-icons.py`. It needs Pillow.

Weather data by Open-Meteo.com (CC BY 4.0). It's free for non-commercial use.
