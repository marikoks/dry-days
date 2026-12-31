# Dry Days

Private local-first PWA. No build, login, analytics, remote database or runtime dependencies. The repository is source storage only. Leave GitHub Pages disabled.

## Local use

With Node.js 24.2 or later, run `node preview.mjs` in this folder. Open http://127.0.0.1:8789/dry-days/ on this Mac. The server only listens on loopback. Use the same browser profile and URL each time. Wait for **Ready offline** under Settings & data before disconnecting.

## Phone use

The Mac preview address cannot reach the Mac from an iPhone. Installation requires a private HTTPS address trusted by the phone. Use an isolated origin that you control. Other apps on the same origin can access the same browser storage. Serve only the files listed in preview.mjs with JavaScript MIME types for .mjs and .js, including the service worker. Keep the directory URL stable with a trailing slash. Avoid long-lived HTTP caching for sw.js.

In Safari, open the private URL, use Share, choose Add to Home Screen, enable Open as Web App if offered and tap Add. Launch from the icon while connected. Wait for Ready offline and check reopening in Airplane Mode. Begin recording inside the installed app. Safari, the Home Screen app, and different devices may use separate storage.

## Daily use

New York calendar dates are authoritative. Only recorded alcohol-free dates earn credit. Today may remain pending until midnight. An earlier blank breaks continuity. Tap a date to correct or clear it. Use the month heading to jump to another month. Monthly unrecorded totals include today if blank. History covers periods with recorded entries.

## Protect your data

Settings & data → Export JSON backup. Save the file privately outside this project. On iPhone choose On My iPhone for device-only storage. Verify the saved file exists. The timestamp reflects a download request. The browser cannot confirm that the file was retained. Keep a separate secure copy before clearing storage, uninstalling, changing URL or replacing devices.

Restore JSON backup validates format, version, theme, dates, uniqueness and status before asking to replace entries. It replaces rather than merges. The last nonempty state before replacement is available through Download pre-restore backup. Restore that file to reverse an import. Delete all records also erases that recovery copy. CSV is for review only. No export is encrypted by this app.

## Testing and maintenance

- Run `node --test core.test.mjs`.
- For optional browser tests install Playwright locally with `npm install --no-save --no-package-lock playwright`. Run `node browser.test.mjs` with Chrome installed. For WebKit run `npx playwright install webkit` and `WEBKIT=1 node browser.test.mjs`. Tests run an isolated localhost origin, use temporary synthetic data and write ignored screenshots.
- Keep daily calculations in core.mjs, transactions in store.mjs and UI logic in app.mjs. Preserve database names and migrate any schema changes. Export a backup before updating.
- For each release increment the shell version in sw.js and update its asset list. Update the simulated next version in preview.mjs and the corresponding browser test expectation. Retest and commit only source files to the private repository. Keep JSON, CSV, screenshots and secrets out of Git.
- For a private installation update the static files on the same origin, publishing sw.js last. Open online, close all tabs and app windows, then reopen. The new cache activates only after the old clients exit. Never clear website data to update.
