# Coffee Cafey

Coffee Cafey is an existing static HTML, CSS, and JavaScript website (not a React, Vite, or Create React App project). Its original pages and styling remain in place. The local Express backend serves the website, menu data, checkout, and admin tools from one origin.

## Local setup

Requirements: Node.js 20 or newer and npm.

```sh
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` and set `JWT_SECRET` to a unique random value of at least 32 characters. On macOS, one can be generated with:

```sh
openssl rand -hex 32
```

Paste that value into `.env`; do not commit or share the file. The `.gitignore` excludes local environment secrets, the live database, backups, and dependencies.

Create the first admin account using a hidden password prompt:

```sh
npm run create-admin
```

Start the local backend and website:

```sh
npm start
```

Open [http://localhost:3001](http://localhost:3001). Keep this process running while taking orders. The menu and cart use the same-origin `/api` endpoint; do not open the HTML files directly from Finder. If using VS Code Live Server on port 5500, the frontend automatically uses the backend at `http://localhost:3001/api`. Other static hosts can set `window.CAFE_API_BASE_URL` before loading `j.script`. For backend development, `npm run dev` restarts the server when backend files change.

The backend binds to `127.0.0.1` and the database is created on first start at `backend/database/cafe.db`. Existing records are preserved on restart; the initial eight products are inserted only when their slugs are missing.

## Customer orders

The existing menu now loads available products and current prices from SQLite. The cart still persists in browser local storage. Checkout collects name, email, phone, and address and supports cash only. The backend validates product IDs and quantities, reads authoritative prices, calculates the 8% default tax, and saves the customer, order, and order items in a single transaction. It returns an order number; successful checkout clears the cart. Prices/totals sent by the browser are never used.

The tax rate can be changed with `TAX_RATE` in `.env`; the cart reads the configured rate from `/api/health`.

## Admin dashboard

After starting the server, visit [http://localhost:3001/admin.html](http://localhost:3001/admin.html) and sign in with the account created above. The dashboard provides order search and date/status filters, order details/status changes, customer search/order history, menu editing and availability controls, sales summaries, and local backups. Admin APIs require a JWT; the admin token is kept in the current browser session and cleared on sign-out.

## API overview

- `GET /api/health`
- `GET /api/products?category=Coffee` and `GET /api/products/:id` (public)
- `POST /api/customers` (customer registration/upsert)
- `POST /api/orders` (customer checkout)
- `POST /api/auth/login` and authenticated `GET /api/auth/me`
- Authenticated customer listing, detail, update, and order history at `/api/customers`
- Authenticated order listing, detail, and `PATCH /api/orders/:id/status`
- Authenticated product create/update/delete at `/api/products`
- Authenticated `GET /api/dashboard/stats`, `POST /api/backups`, and `GET /api/backups`

Example:

```sh
curl http://localhost:3001/api/products
curl -X POST http://localhost:3001/api/orders \
  -H 'Content-Type: application/json' \
  -d '{"customer":{"full_name":"Taylor Guest","email":"taylor@example.com","phone":"555-0101","address":"14 Coffee Lane"},"items":[{"product_id":"espresso","quantity":2}],"payment_method":"cash"}'
```

Admin endpoints require `Authorization: Bearer <token>` using the token returned by `/api/auth/login`. CORS allows the served site and the common local development origins configured in `.env`.

## Database and backups

Inspect the local SQLite database:

```sh
sqlite3 backend/database/cafe.db
```

Create a backup from the backend folder:

```sh
npm run backup
```

Backups are timestamped in `backend/backups/`. They can also be created and listed from the admin dashboard. To restore, stop the backend, preserve a copy of the current database, copy the selected backup to `backend/database/cafe.db`, then restart the backend. Do not copy a backup over the database while the server is running.

## Tests

Run the end-to-end API/database workflow test from the backend folder:

```sh
npm test
```

It verifies product loading, customer registration, server-side price/tax calculation, transaction rollback, persisted customer/order/items after reopening SQLite, admin authentication/order updates, and database backup creation.
