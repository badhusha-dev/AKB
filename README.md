# AKB Shawarma Spot

This Vue 3 storefront uses Vite, Tailwind CSS and Lucide. It runs entirely in the browser. A customer reviews the order and opens a prefilled WhatsApp message, then taps Send in WhatsApp. The restaurant confirms the order and any delivery charges. There is no payment service or order database.

## Run on this PC

The local preview is at [127.0.0.1:4173](http://127.0.0.1:4173/). It is only accessible from this computer. To restart the preview after a reboot, run this in PowerShell and keep the window open.

```powershell
Set-Location 'D:\product\AKB'
npm.cmd run preview -- --strictPort
```

Use Node.js 24. Run `npm.cmd ci` when installing from a fresh checkout. Use `npm.cmd run dev` for live development. After changing the site, run `npm.cmd run build` to update the production files in `dist`, then refresh the preview.

## Update the menu

Edit [src/menu.js](src/menu.js) to change prices, descriptions, combos, the order number, weekend hours and promotions. Keep product IDs stable to preserve saved carts. The browser stores only IDs and quantities. Prices always come from the active menu.

The gallery renders two zoomable menus from that data. To use the restaurant’s print posters, put the image files in `public/images/` and set `restaurant.posters.singles` and `restaurant.posters.combos` to their respective paths starting with `/images/`. Update the printed posters separately when prices change.

Food photos and the chef are generated illustrations. Replace `public/images/chef.webp` with a transparent restaurant logo and use the matching product filenames for real photos. See [asset notes](docs/images.md). Confirm the descriptions, prices, hours and images with the restaurant before public use.

## Verify

- `npm.cmd test` checks menu data, cart recovery, checkout validation and WhatsApp formatting.
- With the preview running and Chrome installed, run `node.exe tools/browser-test.mjs` for desktop and mobile order tests. It intercepts the WhatsApp handoff before any message leaves the browser.
- `node.exe tools/screenshots.mjs` captures the home and menu screens in `.screenshots/` at four sizes.
