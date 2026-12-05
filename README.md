# eh-pos — نظام الكاشير

Angular 22 demo system, Arabic RTL. cashier screen, sales log, inventory, reports - fictional sample data

**Live demo:** https://eh-pos.pages.dev

All data is fictional sample data. The demo is meant to show the UI and the flows, not real records.

## Features

- Cashier screen: product grid, cart, totals, checkout
- Sales log with receipts
- Inventory with stock levels
- Reports with charts

## Tech

- Angular 22 (standalone components, signals, lazy routes), SCSS with RTL layout
- Firebase Firestore (free Spark plan) for storage, Anonymous Auth for writes
- Falls back to a local cache (localStorage) with an offline notice when Firestore is unreachable
- Builds to static files; hash routing, so no server rewrite rules are needed

## Backend

- Firestore collections: `pos_items`, `pos_sales`, one document per row, document id = row id.
- Anonymous Auth is used so edits can be written. `firestore.rules`: anyone can read, only signed-in users can write.
  This is a public demo, so anyone can edit its demo data. Use "reset demo" in the app or `npm run seed` to restore it.
- The Firebase web config in `shared/firebase-config.ts` is public by design. It is not a secret.
- `shared/cloud.ts` (`CloudSync`) loads and saves the app's signals to Firestore (diff writes, debounced), and `<sync-badge>` shows the connection state.
- `scripts/seed.ts` writes the sample data to Firestore.

## Run

```bash
npm install
npx ng serve pos
npx ng build pos     # output: dist/pos/browser
npm run seed           # reset the demo data in Firestore
```

To use your own Firebase project: create a project (Spark plan), enable Firestore and Anonymous sign-in,
paste the web config in `shared/firebase-config.ts`, publish `firestore.rules`, then run `npm run seed`.

## Deploy

Upload `dist/pos/browser` to Cloudflare Pages or any static host.
