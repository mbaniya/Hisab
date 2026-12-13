# Hisab

Cross-platform business and financial management system

Hisab is a bilingual prototype for one meat shop in Nepal. The catalog, contacts and 30 days of sample activity are fictional. Use the demo for evaluation only. It records amounts in paisa, weights in grams and the business day in Nepal time.

## Run the standalone version in VS Code

Install Node.js 24 LTS with npm. In VS Code open the folder containing `package.json`. Open a new terminal and run the following commands from that folder.

```sh
npm ci
npm run local
```

Open [Hisab on this computer](http://127.0.0.1:4317). On the first visit, create the Super Admin username and password. There is no preset password. Keep your passphrase safe as this build has no email recovery. To stop, press Ctrl+C. Next time run `npm run local` to rebuild the interface and reopen the same database. No hosted account, API key or card is needed for the standalone version.

Local mode serves only the loopback address. Do not expose this development server to a network. Its database lives in `.hisab/shop.sqlite` under the project and does not sync with GitHub, the hosted site, other computers or Google Drive. Stop the process before making a local copy of the whole `.hisab` directory. Protect that copy like the shop database.

## Phase 1

1. Open **Settings** to set the shop name, address, phone and PAN/VAT. Switch language, date display and individual menu pages independently.
2. Open **Users & access** as Super Admin. Choose **Add user** and select Admin or Staff. Each staff module supports no access, view or view and edit. Reports are read-only. The Admin role has all ordinary shop operations. Only Super Admin can manage team access, edit the shop profile, download the full shop JSON and reset shop data.
3. Use **Preview** on a user row to inspect the permitted view. The server blocks saves in preview. Exit to return to the team list. **Activity log** shows the latest 80 recorded changes. Disabling a user stops subsequent authorized requests and retains historical entries.
4. In the standalone version give the staff member their temporary password securely. It expires in 24 hours and must be changed at first sign-in. Test with a separate browser profile. Local access uses salted scrypt password verification, login throttling, a server-side 15-minute idle limit and an eight-hour absolute session limit. Changing credentials or permissions invalidates existing sessions. Settings also lets a signed-in user change their password.
5. In **Reports**, choose Daily or either of the two BS fiscal years. Years run from Shrawan 1 through the last day of Ashadh. Opening stock is calculated from prior movements. The opening balance is never posted as another purchase. Monthly totals follow BS even in AD display mode. Transaction details show both dates and Nepal time.
6. To exercise a sale-only role, enable **Sales** with edit access and leave all other modules off. That account receives current quantities and sales prices needed for checkout, with purchase history and supplier rates excluded. Catalog access includes both supplier and customer prices. Report access includes financial and stock totals but does not by itself disclose individual bills.

### Hosted and standalone identities

The private hosted build uses the platform sign-in. The first visit during owner-only access binds the sole owner to Super Admin. Keep the site owner-only during initialization. Additional accounts require both site access and a one-time, 24-hour membership code. A code cannot invite someone to the site. There is no second hosted password prompt. The standalone build instead uses local credentials. No account details, invitation codes, cookies, shop database or live deployment ID are included in the GitHub source.

## Development

```sh
npm run check
npm test
npm run local:verify
```

The tests exercise both identity paths and the shop API using throwaway SQLite databases, including a restart, stale writes, password changes, protected actions, role preview, migration safety and BS year boundaries. The last command builds the standalone client and checks its assets through the local handler without starting a listener.

The separate hosted build uses Vinext, React, TypeScript, Cloudflare Workers and D1. The hosted checkout runs `npm run build` and `npm run db:init` for its local D1 simulation. The hosted routes require trusted platform identity headers. For ordinary VS Code use choose `npm run local`. Do not point plain web traffic at the hosted Worker or trust client-supplied identity headers. SQL migrations in `drizzle/` run automatically on standalone startup. Append migrations and keep earlier files unchanged.

## Language, date and page settings

Open **Settings** from the sidebar or the gear on mobile. Choose English or नेपाली independently of Gregorian (AD) or Bikram Sambat (BS). The settings menu previews the same day in both calendars. The date picker, charts, transaction details and daily CSV reflect your selection. Stored dates remain ISO Gregorian dates based on Kathmandu time. Notes, contact names and newly entered product names stay as entered. Numeric inputs accept standard digits.

Switch any of the eight pages on or off. The first visible page becomes the default. Settings remains accessible even when all pages are hidden. Use **Show all** to restore them. These are navigation preferences. They do not grant or deny permissions or remove transactions.

Settings save in display_preferences for each member. New profiles default to BS. Existing display choices survive upgrades. The BS month table runs through 2090 BS. Refresh the table before that time. The picker has an AD fallback. Fiscal reports require complete years in the BS table.

## Try the shop

- **New transaction** opens Sale, Purchase, Process and Stock count. Entries post to the current Kathmandu day. The date selector changes the report or history being viewed.
- **Products** sets default purchase, wholesale and retail prices per kg. A product can track pieces as well as weight. Live stock always tracks heads and weight. Create a new product for a different counting unit once the original product has transactions.
- **Suppliers** and **Customers** set each contact's rates. A blank rate uses the product default. You can type a different price for an individual transaction. Previous entries retain their original rates.
- **Processing** turns live chicken into prepared meat and cuts, prepared meat into cuts, or live goats into goat meat. Enter mutually exclusive output weights. If you cut up a chicken after recording it as prepared, use prepared chicken as the input for that second batch. Unsold prepared meat stays in stock.
- **Inventory > Reconcile** records the counted quantity and weight with a reason. It posts only the difference from expected stock. **Reports** shows the daily calculation and exports CSV. Click a transaction for details.
- **Settings > Shop data** offers a JSON export and two confirmed resets. Each reset replaces the transaction ledger, products and contacts. It preserves the shop profile, members, activity log and preferences. Both restore the fictional catalog. **Start with zero stock** leaves the transaction ledger empty. **Restore sample data** rebuilds the last 30 days. The JSON export is available for inspection and development. The prototype has no import screen.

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
| `lib/api.ts`, `lib/access.ts` | Server permissions, response filtering and shop actions |
| `lib/identity.ts`, `lib/members.ts` | Hosted identity binding and team management |
| `standalone/` | Local browser bundle, HTTP server, SQLite and password authentication |
| `lib/calendar.ts`, `lib/reports.ts` | Calendar conversion, daily reconciliation and BS reporting |
| `drizzle/0002_access.sql` | Team, profile and activity tables |
| `app/page.tsx` and `components/` | Navigation, dashboard, reports, editors and transaction forms |
| `app/globals.css` | Responsive layout and theme |
| `tests/ledger.test.mjs` | Reproducible workflow and failure tests |

### Inventory invariants

Quantities use integers. Weights use grams. Money uses paisa, rounded per line. A batch consumes one input once and posts all outputs together. The server rejects duplicate product lines, negative balances, invalid category conversions, outputs heavier than the input and counted products whose weight and count would reach zero separately. Each product closes at opening balance plus receipts plus net processing minus sales plus count adjustments.

Every save checks the revision shown to the operator. An outdated form must be refreshed before resubmitting. Save operations run in one database batch. The server validates against the saved ledger even if browser checks are bypassed.

### Prototype boundaries

This release is for evaluating a single fictional shop. The hosted version remains private. The standalone server has no public hosting, managed device enrollment, built-in MFA or automatic backups. Use only fictional information. Before operational use, review security, add recovery and test realistic traffic and failure conditions.

The prototype reads the full ledger into the service. Access filtering happens on the server. Current and previous fiscal-year summaries use the retained ledger. No automatic deletion or archiving occurs. For high volumes, add indexed movement rows, paginated history and opening snapshots. Sales are gross transaction values. Customer credit, payments, payroll, financial closing, printed bills and OCR are later phases.

The Inter font is bundled under the SIL Open Font License in `public/Inter-OFL.txt`. The Vite hosting plugin license is in `scripts/vite/`.


Noto Sans Devanagari Variable is included under the SIL Open Font License in `public/Devanagari-OFL.txt`. BS month lengths come from `nepali-date-converter` 3.4.2, under the MIT license in `public/Nepali-Date-LICENSE.txt`.
