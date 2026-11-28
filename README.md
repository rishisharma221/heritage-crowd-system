# Heritage Site Crowd Management System: React and Next.js versions

Two versions of the same project. Use whichever your teacher or client asked for.
Both use the same screen (`HeritageApp.jsx`), so they look and behave the same.
Install Node.js 18 or newer first (https://nodejs.org).

## 1. Next.js version (frontend and backend in one project)
```
cd nextjs-app
npm install
npm run dev
```
Open http://localhost:3000
- Pages: `app/page.js`, `app/layout.js`
- Screen: `components/HeritageApp.jsx`
- Backend API routes: `app/api/*/route.js`, logic in `lib/store.js`
- For production: `npm run build` then `npm start`
- Data is kept in memory and resets when the server restarts.

## 2. React.js version (Vite frontend and a separate Node backend)
Open two terminals in `react-app`.

Terminal 1, the backend (no install needed):
```
cd react-app
node backend/server.js
```
Terminal 2, the frontend:
```
cd react-app
npm install
npm run dev
```
Open http://localhost:5173 (it forwards /api calls to the backend on port 3000).
- Screen: `src/HeritageApp.jsx`, entry `src/main.jsx`
- Backend: `backend/server.js` (saves bookings in `backend/data.json`)
- For production: `npm run build` creates the `dist` folder.

## Features
Visitor: site info, live crowd level, hourly forecast, slot booking with seat limits, booking ID and QR-style code.
Authority: live occupancy, 80% and 100% alerts, slot table, revenue, gate scanner by booking ID, editable capacity.

## Customise
- Sites, prices and capacity: top of `lib/store.js` (Next.js) or `backend/server.js` (React).
- Colours: `app/globals.css` (Next.js) or `src/styles.css` (React).
- Live visitor count is simulated. Replace it with real gate sensor data.
- The QR is a visual placeholder. Use a library such as `qrcode.react` for scannable codes.
- No payment gateway yet. Add Razorpay or Stripe in the book route.
