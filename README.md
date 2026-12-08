# Qafila Transport Owner Portal

A complete, independent website for transport owners. It needs only the Qafila backend API. It has nothing to do with the other two sites and can be hosted separately.

## What is inside
owner signup with CNIC and license pictures and email OTP, dashboard with charts, quote requests with a suggested price from the rate card, add and edit vehicles, rate card, fleet schedule, drivers and salary, earnings, payouts and commission, chat, live map, notifications.

## Run it on your computer
1. Start the backend (port 4000). In the backend `.env`, `CLIENT_ORIGIN` must include `http://localhost:3001`.
2. In this folder run: `npm run dev` (needs only Node.js, no `npm install`).
3. Open http://localhost:3001
4. No backend yet? Run `node tools/mock-api.js` in another terminal (sample data; logins client@demo.pk, owner@demo.pk, admin@demo.pk, password 1234).

## Put it online
1. Open `config.js` and set `API_URL` to your backend address (https).
2. Upload this whole folder to any static hosting (Netlify, Vercel, Cloudflare Pages, Nginx). There is no build step. Example address: owners.qafila.pk.
3. On the backend, add this site's address to `CLIENT_ORIGIN`.

`CLIENT_SITE_URL` in config.js is only a link to the client website. Leave it empty if you do not need it.

## Folders
- `index.html` and `config.js`: the page and its settings
- `css/base.css`: the design
- `js/core/`: login, API calls, router, shared pages (booking, notifications, profile)
- `js/pages/`: this site's own pages
- `tools/mock-api.js`: fake backend for trying the site without a database

## Honest limits
Tested in a real browser against the mock API only, not against the live backend. Fonts, the map (Leaflet) and Socket.io load from the internet. The token is kept in the browser, so use HTTPS in production.
