# :dollar: Kobo Price

Compare ebook and audiobook prices across all Kobo country stores.

![Every Kobo store, cheapest first: the Kobo Price panel](./store/chrome/1-cheapest-first.png)

## Installation

- [Firefox add-on](https://addons.mozilla.org/en-US/firefox/addon/kobo-price)
- [Chrome extension](https://chromewebstore.google.com/detail/kobo-price/gjiadglcgiidfphjijgeellagidbkiah)
- [Userscript](https://raw.githubusercontent.com/fotonmoton/koboprice/master/userscript/koboprice.user.js)

## Usage

Kobo shows different prices for the same book depending on your country.
This extension fetches prices from every Kobo store, converts them to
USD using today's exchange rate, and displays them sorted from cheapest
to most expensive.

1. Go to any ebook or audiobook page on kobo.com
2. Click the **Prices** button at the bottom right of the screen
3. Click **Load prices**. Every store is checked, and the button and the
   progress bar show how far it is
4. Stores appear as their prices arrive, cheapest first, with the price
   converted to USD and the store's own price under its name. A store that
   sells the book in several editions, or as an audiobook too, opens a list
   of them
5. Click a store to open that page of the book
6. Change your billing address to the cheapest country and check out

To search fewer stores, click the gear button and turn off the ones you don't
need. They're skipped on the next search, so prices load faster.

If a store can't be checked (Kobo sometimes limits lookups), its row says
why and has its own **Retry**. The **?** button explains why prices differ
by country and how to check a store by hand.

Needs Chrome 88 or Firefox 109 or newer.

## Build

All artifacts are produced from the `dist/index.js` bundle.

```sh
npm install
npm run bundle           # build dist/index.js
npm run build-ext        # build the web extension archive
npm run build-userscript # build the userscript
npm run build-all        # run all three above
```

While working on it:

```sh
npm test                 # run the tests
npm run typecheck        # check the types
npm run lint             # check and fix the code style
npm run watch            # rebuild on changes and run Firefox with the extension
```

## AI policy

This project is developed with the help of AI coding assistants. Every change is reviewed and committed by me, and the result is tested by hand against kobo.com. Contributions that were written with AI are welcome if you have read, understood and tested them, and say so in the pull request.

## Screenshots

### Desktop

When the search is done, the button shows the cheapest store and its price:

![The Prices button showing the cheapest store](./ui/exports/images/screens/desktop-collapsed.png)

The panel lists every store, cheapest first. A store with several editions
opens a list of them:

![The panel open with a store's editions listed](./ui/exports/images/screens/desktop-open.png)

The **?** button explains why prices differ by country:

![The help card](./ui/exports/images/screens/desktop-help.png)

The gear button chooses which stores to search:

![Stores to search, with some stores turned off](./ui/exports/images/screens/desktop-settings.png)

### Mobile

On small screens the panel takes the full height of the screen:

| Button | Prices | Help | Stores |
| :---: | :---: | :---: | :---: |
| <img src="./ui/exports/images/screens/mobile-collapsed.png" alt="The Prices button on mobile" width="200"> | <img src="./ui/exports/images/screens/mobile-open.png" alt="The prices panel on mobile" width="200"> | <img src="./ui/exports/images/screens/mobile-help.png" alt="The help card on mobile" width="200"> | <img src="./ui/exports/images/screens/mobile-settings.png" alt="Stores to search on mobile" width="200"> |
