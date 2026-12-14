# Working on Hisab

Read [Project context](PROJECT_CONTEXT.md) and the latest [changelog](CHANGELOG.md) before making changes. Use [README](README.md) for setup, the code map and sample transactions. Check the current code and git status first. Preserve unrelated local edits.

## Working with Manoj

- Give short, practical replies. During interactive setup, explain one step at a time. For implementation, complete the requested work and verify it.
- Ask about unresolved accounting rules before encoding assumptions that change balances. Keep future work separate from the current request.
- Summarise changes, checks, remaining risks and the next step in a form Manoj can paste into the Hisab ChatGPT project. Include the commit if applicable. Do not assume access to earlier chats.
- Keep project decisions in PROJECT_CONTEXT.md and record meaningful completed changes under Unreleased in CHANGELOG.md. Update README.md when setup or usage changes. Keep secrets and personal data out of handoffs.

## Development

Use Node.js 24 LTS from the repository root. In Windows PowerShell use npm.cmd. On other platforms use npm.

- Install locked dependencies with `npm.cmd ci` on first setup or after lockfile changes.
- Start the standalone app with `npm.cmd run local` at http://127.0.0.1:4317. Restart after changes to rebuild. Keep it on loopback.
- For code changes run `npm.cmd run check`, `npm.cmd test` and `npm.cmd run local:verify`. Report failures and skipped checks. Add regression tests for changed business rules. Check both languages and narrow screens for UI work.
- Use disposable databases and fictional records for tests. Never reset a user's shop to run the README example. Keep .hisab/, credentials, exports and generated builds out of Git.
- Append SQL migrations in drizzle/. Preserve existing migrations and data. Check both standalone SQLite and hosted D1 paths when storage changes. Keep local passwords and hosted identity handling separate.
- Review the diff before committing. Honour the requested Git workflow. Never force-push or discard local work as a shortcut. A GitHub push does not update the running local app or deploy the hosted site.

## Rules to protect

- Store grams, integer counts and paisa. Round money per line. Preserve posted prices. Consume each processing input once and save the outputs atomically.
- Validate on the server, including permissions, stale revisions and stock availability. Keep preview read-only. A sales-only account must not receive supplier rates or purchase history.
- Use Kathmandu business dates. Keep BS fiscal boundaries independent of display settings. Carry opening stock forward without creating purchases.
