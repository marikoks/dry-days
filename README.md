# Dry Days

[Open Dry Days](https://marikoks.github.io/dry-days/) · Local-first PWA. No build, login, analytics, remote database or runtime dependencies. GitHub Pages serves the public app. Entries stay in IndexedDB on the device.

## Local use

With Node.js 24.2 or later, run `node preview.mjs` in this folder. Open http://127.0.0.1:8789/dry-days/ on this Mac. The server only listens on loopback. Use the same browser profile and URL each time. Wait for **Ready offline** under Settings & data before disconnecting.

## Phone use

The public site and local preview use separate storage. Other sites on the same marikoks.github.io origin can access shared browser storage, so only publish trusted code on this origin.

In Safari, open [Dry Days](https://marikoks.github.io/dry-days/), use Share, choose Add to Home Screen, enable Open as Web App if offered and tap Add. Launch from the icon while connected. Wait for Ready offline and check reopening in Airplane Mode. Begin recording inside the installed app. Safari, the Home Screen app, and different devices may use separate storage.

## Daily use

New York calendar dates are authoritative. Only recorded alcohol-free dates earn credit. Today may remain pending until midnight. An earlier blank breaks continuity. Tap a date to correct or clear it. Swipe or use the arrows to browse across years. Tap the month heading to jump to any month, including future months. Future dates stay locked until they arrive in New York. Tap Today to return to the current month. Monthly unrecorded totals include today if blank. History covers periods with recorded entries.

## Protect your data

Settings & data → Export JSON backup. Save the file privately outside this project. On iPhone choose On My iPhone for device-only storage. Verify the saved file exists. The timestamp reflects a download request. The browser cannot confirm that the file was retained. Keep a separate secure copy before clearing storage, uninstalling, changing URL or replacing devices.

Restore JSON backup validates format, version, theme, dates, uniqueness and status before asking to replace entries. It replaces rather than merges. The last nonempty state before replacement is available through Download pre-restore backup. Restore that file to reverse an import. Delete all records also erases that recovery copy. CSV is for review only. No export is encrypted by this app.

## Testing and maintenance

- Run `node --test core.test.mjs`.
- For optional browser tests install Playwright locally with `npm install --no-save --no-package-lock playwright`. Run `node browser.test.mjs` with Chrome installed. For WebKit run `npx playwright install webkit` and `WEBKIT=1 node browser.test.mjs`. Tests run an isolated localhost origin, use temporary synthetic data and write ignored screenshots.
- Keep daily calculations in core.mjs, transactions in store.mjs and UI logic in app.mjs. Preserve database names and migrate any schema changes. Export a backup before updating.
- For each release increment the shell version in sw.js and update its asset list. Update the simulated next version in preview.mjs and the corresponding browser test expectation. Retest and commit only source files to the public repository. Keep JSON, CSV, screenshots and secrets out of Git.
- GitHub Pages publishes from the root of main. Check the Pages deployment before testing a release. Open online, close all tabs and app windows, then reopen. The new cache activates only after the old clients exit. Never clear website data to update.
