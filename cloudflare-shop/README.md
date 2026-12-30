# Iren Belt — Cloudflare storefront

A complete, self-contained e-commerce storefront that runs **entirely on Cloudflare**.
There is no WordPress, no PHP, no external API — the React application is served as
Worker static assets and every endpoint is served by the Worker itself. Catalogue,
accounts, addresses, orders, coupons and comments live in **D1** (SQLite).

## What is in the box

| Piece | Technology | Where |
|---|---|---|
| Storefront | React 19 + Vite 6 + react-router 7 | `src/` |
| API + static host | Cloudflare Worker (module worker) | `worker/index.js` |
| Database | Cloudflare D1 (SQLite) | `migrations/`, `seed/` |
| Authentication | PBKDF2-SHA256 (Web Crypto) + signed session cookie | `worker/auth.js` |
| Fonts | Self-hosted Vazirmatn subsets | `public/fonts/` |
| Assets | Static files bundled with the Worker | `public/` |

The design language is the existing Iren Belt identity — cream, black, gold and
brown — with the same type system and the same Persian RTL behaviour.

## 1. Local development

```bash
npm install
npm run db:migrate:local      # create the local SQLite database
npm run db:seed:local         # load the catalogue
npm run worker:dev            # http://127.0.0.1:8787
```

`wrangler dev` serves the Worker API **and** proxies the Vite dev server, so the
whole shop runs on one origin. For a pure frontend loop:

```bash
npm run dev                   # http://127.0.0.1:5174 (proxies /api to :8787)
```

## 2. Deploy to Cloudflare

```bash
npm run db:migrate:remote     # create the D1 database schema
npm run db:seed:remote        # load the catalogue
npm run deploy                # build + wrangler deploy
```

Then in the dashboard: **Workers & Pages → `iren-belt-shop` → Settings → Builds**

| Field | Value |
|---|---|
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Root directory | `cloudflare-shop` |
| Git branch | `main` |

## 3. The API

All endpoints live under `/api` and answer JSON. Authentication uses the
`iren_session` cookie (HttpOnly, SameSite=Lax, Secure).

### Public

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/bootstrap` | Categories, brands, banners, site settings — one call on boot |
| `GET` | `/api/products` | Filtering, sorting and pagination |
| `GET` | `/api/products/:slug` | One product with its gallery and specifications |
| `GET` | `/api/products/:slug/related` | "Similar products" |
| `GET` | `/api/comments?product=<id>` | Product reviews |
| `POST` | `/api/comments` | Add a review (signed-in users) |
| `POST` | `/api/auth/register` | Create an account |
| `POST` | `/api/auth/login` | Sign in |
| `POST` | `/api/auth/logout` | Sign out |
| `GET` | `/api/auth/me` | Current session |
| `GET` | `/api/coupons/:code` | Validate a discount code |
| `POST` | `/api/orders` | Place an order (prices are re-checked server side) |
| `GET` | `/api/orders` | Order history of the signed-in user |
| `GET` | `/api/orders/:orderNo` | One order |
| `GET` | `/api/addresses` | Saved addresses |
| `POST` | `/api/addresses` | Save an address |
| `PUT` | `/api/addresses/:id` | Update an address |
| `DELETE` | `/api/addresses/:id` | Delete an address |
| `GET` | `/api/favorites` | Wishlist |
| `POST` | `/api/favorites` | Add to the wishlist |
| `DELETE` | `/api/favorites/:productId` | Remove from the wishlist |

### Admin (role `admin`)

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/admin/stats` | Dashboard counters and revenue |
| `GET` | `/api/admin/products` | Catalogue management |
| `POST` | `/api/admin/products` | Create a product |
| `PUT` | `/api/admin/products/:id` | Update a product |
| `DELETE` | `/api/admin/products/:id` | Delete a product |
| `GET` | `/api/admin/orders` | All orders |
| `PATCH` | `/api/admin/orders/:id` | Change the order status |
| `GET` | `/api/admin/coupons` | Discount codes |
| `POST` | `/api/admin/coupons` | Create a discount code |
| `DELETE` | `/api/admin/coupons/:code` | Delete a discount code |
| `GET` | `/api/admin/comments` | All reviews |
| `DELETE` | `/api/admin/comments/:id` | Delete a review |

### Query parameters for `/api/products`

| Parameter | Values |
|---|---|
| `category` | category slug |
| `brand` | brand slug (repeatable with `,`) |
| `q` | free-text search over title, brand and category |
| `min`, `max` | price bounds in Toman |
| `rating` | minimum rating, `1`–`5` |
| `inStock` | `1` to hide sold-out products |
| `onSale` | `1` for discounted products only |
| `featured` | `1` for the homepage carousel |
| `sort` | `newest`, `cheapest`, `expensive`, `popular`, `rating`, `discount` |
| `page` | 1-based page number |
| `limit` | 1–60 items per page |

## 4. Roles

| Role | Can do |
|---|---|
| `customer` | Browse, review, save addresses, place orders |
| `admin` | Everything above plus the `/admin` panel |

The seeded administrator is `admin@irenbelt.ir` / `Admin@1234`. **Change the
password before going live.**

## 5. Payments

The storefront implements card-to-card (offline) payment: the customer picks a
bank account, copies the card number, transfers the amount and then uploads the
receipt. The receipt is stored as a data URL on the order and the admin approves
or rejects it from `/admin`. This matches how the shop already operates and needs
no payment gateway.

## 6. Security notes

- Passwords are hashed with PBKDF2-SHA256, 210 000 iterations, 16-byte random salt.
- Session cookies are `HttpOnly; Secure; SameSite=Lax` and expire after 30 days.
- Every write endpoint validates its input and never trusts a price sent by the
  browser — the Worker reads prices from D1.
- The admin area requires the `admin` role on the Worker side, not just in the UI.
