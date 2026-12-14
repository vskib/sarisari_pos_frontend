# TindaFlow frontend

## Local setup

1. Install Node.js 20 or newer.
2. Create a file named `.env.local` with `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (the Supabase **anon/public** key), and `VITE_API_URL`.
3. Start the backend from `../tindahan_backend` so it is available at the API URL. The default local API URL is `http://localhost:3000`.
4. Run `npm ci`, then `npm run dev` in this folder.

The Supabase service role key belongs only in the backend environment. Never put it in a `VITE_*` variable; Vite includes those values in the browser build.

## Product images

Apply `../supabase/migrations/002_add_product_images.sql` to the Supabase project before using product images. It adds the `image_path` column, creates the public `product-images` bucket (5 MB maximum; JPG, PNG, and WebP), and restricts uploads and deletes to active owners. Photos are shrunk to 800 pixels in the browser before they are uploaded.

## Website security

`npm run build` adds a Content-Security-Policy to `index.html`, so the website runs only its own code and talks only to `VITE_API_URL` and `VITE_SUPABASE_URL`. A new outside service must be added to `contentPolicy` in `vite.config.js`. `vercel.json` adds the headers that a page cannot set for itself, such as refusing to open inside another website; another host needs the same headers.

## Public demo

**Try the demo** on the landing page opens `/?demo=owner` or `/?demo=cashier`. It shows a made-up store from `src/demo/data.js`, never contacts the API or Supabase, and refuses every change. When an API response changes shape, change the demo data too.

## Inquiries from other stores

On the main website, set `VITE_CONTACT_MESSENGER` (the part after `m.me/` in your Messenger link), `VITE_CONTACT_EMAIL`, or both. Visitors then see **Gusto ko nito sa tindahan ko** on the landing page and in the demo. Both values are public. Leave them out on the website of a store that already uses the app. To set up a new store, follow `../supabase/new-store/README.md`.

## Reports and backup

The sales report is described once in `src/lib/salesReport.js` and used for the screen, the printout, the PDF and the Excel file. **My account → Download backup** (owner only) saves every record in one Excel file. It is a copy for safekeeping; there is no restore button.

## Store roles

The owner manages products, stock, staff accounts, and store-wide reporting. Cashiers can sell, browse active products, review their own sales, and manage customer Utang balances and payments. Apply all backend migrations before enabling GCash/Maya, custom-price checkout, or Utang, then create cashier accounts from **My account → Manage cashiers**.

Once a day, before a cashier’s first sale, the POS asks them to tap **Notify owner and start selling**. The backend emails the active owners, and **My account → Manage cashiers** shows who is active. Selling opens at once, even when the email fails or there is no internet. The email needs the `SMTP_*` settings in the backend README.

Next, the POS asks whoever sells first that day, the owner too, for the **opening cash (panukli)**. It is asked once for the whole store and can be skipped; until it is recorded, a reminder stays on the POS and on the owner’s dashboard. Nobody is made to wait when the connection is slow or down. For the end-of-day count on the Cash page, **Count coins and bills** can add up the drawer by piece or by worth. It is optional: the total can also just be typed. Only the total is saved to the server.

Cashier accounts work from 5:00 AM to midnight, Philippine time (`CASHIER_HOURS` in the backend). After that the owner’s PIN opens a cashier’s account for one hour on that device.

The owner’s bell lists the last 7 days: cashiers who started, voids by others, cash counts that do not match, products that ran out, 3 or more wrong PIN tries in a day, cashier accounts opened after hours, and sales made without internet that are below the list price or over the Utang limit (`/api/notifications`). Which ones were seen is remembered on each device.

**Forgot password** needs three settings in Supabase under Authentication: the website address as Site URL (URL Configuration), a custom SMTP sender, and the "Reset password" email template from `supabase/email/reset-password.html`. Selling without internet uses the service worker that `npm run build` writes to `dist/sw.js`; it is not active in `npm run dev`.

The POS records favorites and fast-moving item counts in the current cashier's browser storage. Favorites are starred manually; fast-moving items rank products sold on that device. Products in stock that expire within 30 days come first, soonest on top, and **Expiring soon** shows only those. Expired stock is never moved up.

## Utang and deliveries

Utang payments for everything a customer owes also work without internet. They wait on the device like sales and upload after them (`src/lib/offlineSales.js`). “Pay only this sale” and old balances need internet.

**Total paid** on a new delivery sets the product’s cost to what one piece of that delivery cost. Past sales keep the cost they had. A profit under 10% of the price is marked as small (`src/lib/delivery.js`).

## Sign-in and user agreement

Selecting **Remember me** keeps the sign-in session in browser storage across restarts. Without it, the session is limited to the current browser tab. Sign-in requires accepting the User Agreement draft shown in the app; the store operator should review and customize the draft before treating it as final terms.

## Printing and scanning

Use a secure HTTPS address for camera scanning outside localhost. Printing uses the browser’s print dialog, so select the connected receipt printer there.