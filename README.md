# A1 Shop

A1 Shop is an e-commerce application for browsing products, managing a cart and wishlist, and placing orders. It has a React frontend and an Express API backed by PostgreSQL.

**Live site:** [https://a-one-shop.vercel.app/](https://a-one-shop.vercel.app/)

## Features

- Product catalog, categories, product details and reviews
- Cart and wishlist with signed-in user synchronization
- Checkout, coupons and order history
- User sign-in and profile with Clerk
- EmailJS integration for newsletter and order emails
- Responsive interface with theme support

## Tech stack

- **Frontend:** React, Vite, React Router, Tailwind CSS
- **Backend:** Node.js, Express, Prisma
- **Database:** PostgreSQL
- **Integrations:** Clerk, EmailJS

## Project structure

```text
A1-shop/
├── backend/
│   ├── prisma/schema.prisma  # Database models
│   ├── server.js             # Express API
│   └── seed.js               # Sample products
└── frontend/
    ├── public/               # Public assets
    └── src/
        ├── components/
        ├── context/
        ├── pages/
        └── utils/
```

## Getting started

### Prerequisites

- Node.js and npm (use a version supported by the installed Vite release)
- A PostgreSQL database and its connection URL
- A Clerk application and publishable key
- EmailJS account and templates if you want to use email features

Run the following commands from the `A1-shop` directory. Use separate terminals for the backend and frontend.

### 1. Configure and start the backend

Create `backend/.env`:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public"
PORT=5000
```

Install dependencies, synchronize the schema, and start the server:

```bash
cd backend
npm install
npx prisma db push
npm run dev
```

The API runs at `http://localhost:5000` by default. Opening its root URL provides a basic server status response.

To add the sample products, run `node seed.js` from `backend`. **This script deletes existing products before inserting sample data** and may fail if related records prevent deletion. Use it only with a database whose contents you are prepared to replace.

### 2. Configure and start the frontend

Create `frontend/.env`:

```env
VITE_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
VITE_API_URL=http://localhost:5000
VITE_EMAILJS_SERVICE_ID=your_emailjs_service_id
VITE_EMAILJS_TEMPLATE_ID=your_newsletter_template_id
VITE_EMAILJS_ORDER_TEMPLATE_ID=your_order_template_id
VITE_EMAILJS_PUBLIC_KEY=your_emailjs_public_key
```

The EmailJS values are needed for the corresponding email features. `VITE_API_URL` is optional during local development and defaults to `http://localhost:5000`. The repository also contains a Supabase client helper, configurable with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` if that helper is used.

```bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

Keep database credentials and other secrets out of version control. Vite variables prefixed with `VITE_` are included in client-side code, so only use keys intended to be public there.

## Commands

Run these commands in the relevant directory:

| Directory | Command | Purpose |
| --- | --- | --- |
| `backend` | `npm run dev` | Start the API with nodemon |
| `backend` | `npm start` | Start the API with Node.js |
| `frontend` | `npm run dev` | Start the Vite development server |
| `frontend` | `npm run build` | Create a production build |
| `frontend` | `npm run preview` | Preview the production build locally |
| `frontend` | `npm run lint` | Run ESLint |

## API overview

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/products` | List products |
| GET | `/api/products/:id` | Get a product by database ID |
| POST | `/api/users/sync` | Sync a user profile |
| GET | `/api/cart/:clerkUserId` | Get a user's cart |
| POST | `/api/cart/sync` | Sync cart items |
| GET | `/api/wishlist/:clerkUserId` | Get a user's wishlist |
| POST | `/api/wishlist/sync` | Sync wishlist items |
| POST | `/api/orders` | Create an order |
| GET | `/api/orders/:clerkUserId` | Get a user's orders |
| GET | `/api/coupons` | List coupons |
| POST | `/api/coupons/validate` | Validate a coupon |
| GET | `/api/products/:productId/reviews` | Get product reviews |
| POST | `/api/reviews` | Add or update a review |

The API currently accepts user IDs from requests without server-side Clerk token verification and allows requests from any origin. Add authentication, authorization, and an appropriate CORS policy before exposing it to production users.
