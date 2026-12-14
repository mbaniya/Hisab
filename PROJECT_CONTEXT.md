# Hisab project context

## Purpose and scale

Manoj is building a bilingual accounting and stock system for one meat shop in Nepal. The priority is accurate daily retail and wholesale sales, purchases and stock, followed by tracking who owes whom and how much.

Planning estimates per day are 100–150 retail sales, 30–60 wholesale sales and 5–10 supplier transactions, typically with 1–5 distinct items per transaction. Confirm these estimates before capacity testing. They are not limits.

## How the shop works

1. The shop collects live chickens from farmers or suppliers in its own vehicle. Some birds go directly to wholesale cold stores. Others enter the shop for live sale or processing. Account for direct deliveries without duplicating receipts.
2. Prepared chicken may be sold whole, kept in display stock or cut into products such as liver, head, feet, thigh, leg pieces and boneless meat. When cutting already prepared chicken, consume prepared stock. Recording the live birds again would understate stock.
3. Goat meat can arrive prepared from another shop or come from processing live goats. Keep those paths distinct.
4. Rates vary by contact. A transaction override takes precedence over the contact rate, then the product default for the applicable channel. Later price changes leave old entries intact.

## Phase 1 baseline

- Sales, purchases, processing, counts with reasons, stock reconciliation, daily CSV and transaction details. See the [worked example](README.md#check-the-sample-workflow) for expected totals.
- English and Nepali, independent AD and BS display choices and per-user page visibility. Dates are stored in ISO Gregorian form using Kathmandu business days. Current and previous BS fiscal years run from Shrawan through Ashadh. Older records remain available for calculations.
- Super Admin controls the shop profile, team, full JSON export and resets. Admin handles ordinary operations. Staff access is configurable by module. Hiding pages is a display preference. Permissions are enforced by the server.
- Standalone uses React, TypeScript, Vite, Node.js and SQLite. The first user sets the Super Admin credentials. Hosted mode uses platform identity, Workers and D1. The two databases are independent.

## Next decisions

Gross sales alone cannot establish cash collected, outstanding debt or profit. Before implementing credit and settlement, agree how to record opening dues, partial payments, customer receipts, supplier payments, returns and corrections. Decide how a payment applies across bills and fiscal years. Keep these decisions here once agreed.

Later candidates include printed bills, payroll, closing and OCR. The full ledger is currently loaded for calculations. Measure realistic volumes before choosing pagination, indexed movements or opening snapshots.

## Before live use

Use fictional data during evaluation. The local database is .hisab/shop.sqlite. Git ignores it, but a OneDrive Desktop folder may still sync it. Prefer a local folder outside sync services. Stop the server before copying the entire .hisab directory. Protect backups and test recovery on a separate copy. JSON export has no built-in import screen. Review access, password recovery, backup automation, performance and failure handling before entering real records.
