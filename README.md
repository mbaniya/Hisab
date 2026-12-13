# Hisab

Cross-platform business and financial management system

A single-shop prototype for purchasing, processing and selling chicken and goat meat. All starter transactions, prices and contacts are fictional. Prices are in Nepalese rupees per kilogram. The business day follows Kathmandu time.

## Run in VS Code

1. Install Node.js 24 LTS with npm. Extract the complete folder including the hidden `.openai` directory.
2. Choose **File > Open Folder** in VS Code and select the folder containing `package.json`. Open **Terminal > New Terminal**. On Windows, Command Prompt also works.
3. Run these commands in order. The build produces the local database configuration used by the next command.

```sh
npm run install:ci
npm run build
npm run db:init
npm run dev
```

Open the local address printed in the terminal. Use `npm run dev` on subsequent visits. Stop with Ctrl+C. To run the compiled version locally use `npm run build` followed by `npm start`. The starter uses React, TypeScript, Vinext, Vite, Cloudflare Workers and D1. Local development uses SQLite through Wrangler. No hosting credentials are needed. Local data under `.wrangler/state` is independent of the private website.

## Language, date and page settings

Open **Settings** from the sidebar or the gear on mobile. Choose English or नेपाली independently of Gregorian (AD) or Bikram Sambat (BS). The settings menu previews the same day in both calendars. The date picker, charts, transaction details and daily CSV reflect your selection. Stored dates remain ISO Gregorian dates based on Kathmandu time. Notes, contact names and newly entered product names stay as entered. Numeric inputs accept standard digits.

Switch any of the eight pages on or off. The first visible page becomes the default. Settings remains accessible even when all pages are hidden. Use **Show all** to restore them. These are navigation preferences. They do not grant or deny permissions or remove transactions.

Settings save independently in the display_preferences table for the signed-in owner. The local preview uses a separate local profile. After upgrading an older development folder, run the build and database setup commands again to add the preferences table. The BS month table runs through 2090 BS. Refresh the table before that time. Outside its range, the app uses AD.

## Try the shop

- **New transaction** opens Sale, Purchase, Process and Stock count. Entries post to the current Kathmandu day. The date selector changes the report or history being viewed.
- **Products** sets default purchase, wholesale and retail prices per kg. A product can track pieces as well as weight. Live stock always tracks heads and weight. Create a new product for a different counting unit once the original product has transactions.
- **Suppliers** and **Customers** set each contact's rates. A blank rate uses the product default. You can type a different price for an individual transaction. Previous entries retain their original rates.
- **Processing** turns live chicken into prepared meat and cuts, prepared meat into cuts, or live goats into goat meat. Enter mutually exclusive output weights. If you cut up a chicken after recording it as prepared, use prepared chicken as the input for that second batch. Unsold prepared meat stays in stock.
- **Inventory > Reconcile** records the counted quantity and weight with a reason. It posts only the difference from expected stock. **Reports** shows the daily calculation and exports CSV. Click a transaction for details.
- **Settings > Shop data** offers a JSON export and two confirmed resets. Each reset replaces the entire shop, including any changes you made to contacts or products. Both restore the fictional catalog. **Start with zero stock** leaves the transaction ledger empty. **Restore sample data** rebuilds the last 30 days. The JSON export is available for inspection and development. The prototype has no import screen.

## Check the sample workflow

Run `npm test` for the automated tests, including SQLite writes, or use this example in a fresh local shop with zero stock. Run `npm run check` to type-check changes.

| Action | Stock change | Stock on hand |
| --- | --- | --- |
| Receive 10 live chickens weighing 20 kg from Hillview Poultry at Rs 220/kg | +20 kg | 20 kg |
| Sell 4 live chickens weighing 8 kg to Evergreen Cold Store at Rs 260/kg wholesale | −8 kg | 12 kg |
| Process the remaining 6 birds into 6 kg prepared, 2 kg leg pieces and 1 kg boneless breast | −3 kg loss | 9 kg |
| Turn 2 kg of the prepared stock into 0.8 kg wings and 1.2 kg leg pieces | 0 kg | 9 kg |
| Sell 1 kg prepared and 0.5 kg leg pieces at default retail prices | −1.5 kg | 7.5 kg |
| Receive 10 kg of goat meat from Valley Meat Supply at Rs 940/kg | +10 kg | 17.5 kg |
| Sell 1.5 kg of goat meat at Rs 1,250/kg | −1.5 kg | 16 kg |
| Count 2.5 kg of leg pieces against 2.7 kg expected | −0.2 kg | 15.8 kg |

Expected totals are Rs 13,800 in purchases and Rs 4,595 in sales. Wholesale contributes Rs 2,080 and retail contributes Rs 2,515. Stock counts and processing have no effect on revenue.

## Code map

| File | Responsibility |
| --- | --- |
| `lib/ledger.ts` | Validation, movements, price resolution, daily totals and reconciliation |
| `lib/sample.ts` | Fictional catalog and activity generated through the same posting rules |
| `lib/store.ts` | Revision checks and atomic D1 batches |
| `drizzle/0000_ledger.sql` | Database schema |
| `app/api/shop/route.ts` | Read and save operations |
| `app/page.tsx` and `components/` | Navigation, dashboard, reports, editors and transaction forms |
| `app/globals.css` | Responsive layout and theme |
| `tests/ledger.test.mjs` | Reproducible workflow and failure tests |

### Inventory invariants

Quantities use integers. Weights use grams. Money uses paisa, rounded per line. A batch consumes one input once and posts all outputs together. The server rejects duplicate product lines, negative balances, invalid category conversions, outputs heavier than the input and counted products whose weight and count would reach zero separately. Each product closes at opening balance plus receipts plus net processing minus sales plus count adjustments.

Every save checks the revision shown to the operator. An outdated form must be refreshed before resubmitting. Save operations run in one database batch. The server validates against the saved ledger even if browser checks are bypassed.

### Prototype boundaries

The hosted site uses owner-only platform access. The application models one shared shop and relies on that boundary. Keep the local server on loopback. Add server-side user authorization and separate shop ownership before sharing with staff or exposing a deployment to the public. The source download does not contain credentials, hosted data or a remote deployment identity.

The prototype reads the complete transaction history. For a large shop, add indexed movement rows, paginated history and opening-balance snapshots before scaling. Sales are gross transaction values. The prototype has no credit ledger, payment collection, margin calculation, returns or automated backup service. Use fictional data for evaluation.

The Inter font is bundled under the SIL Open Font License in `public/Inter-OFL.txt`. The Vite hosting plugin license is in `scripts/vite/`.


Noto Sans Devanagari Variable is included under the SIL Open Font License in `public/Devanagari-OFL.txt`. BS month lengths come from `nepali-date-converter` 3.4.2, under the MIT license in `public/Nepali-Date-LICENSE.txt`.
