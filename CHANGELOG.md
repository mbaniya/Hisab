# Hisab changelog

Record completed changes here. Keep planned work in [project context](PROJECT_CONTEXT.md).

## Unreleased

### 2026-12-14

- Added repository instructions for Codex, shop workflows, accounting decisions still open and this changelog.
- Confirmed on Manoj's Windows setup that the standalone app builds, starts and accepts Super Admin sign-in. PowerShell used npm.cmd with Node.js 24.22.3 and npm 11.19.1.

## Phase 1 prototype

Baseline at [dc3281e](https://github.com/mbaniya/Hisab/commit/dc3281ecc4e20fe9313f58813fedf22dfcc5853b). This is a summary of existing functionality.

- Recorded purchases, wholesale and retail sales, processing and stock counts with contact-specific pricing and reconciliation.
- Added English and Nepali views, AD and BS dates, daily reports and current and previous BS fiscal-year summaries.
- Added shop profiles, role permissions, read-only preview and activity history.
- Supported local SQLite and password sign-in alongside the separate hosted identity and D1 path.
