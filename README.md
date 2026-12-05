# Reorder List (Lite) for Google Sheets

A free Apps Script menu for Google Sheets. Keep a simple stock list, click **Reorder > Build reorder list**, and get every item that is at or below its reorder point, grouped by supplier, with the quantity to order and a cost subtotal for each supplier.

![Reorder List result: items grouped by supplier with order quantities, subtotals and a total](reorder-list.png)

- One file of plain Apps Script. Nothing to install from outside your sheet.
- Works only on the spreadsheet you add it to. It makes no web requests and sends your data nowhere.
- MIT licensed. Use it, change it, share it.

## Install (about 2 minutes)

1. Open the Google Sheet you want to use. Click **Extensions > Apps Script**.
2. Delete what is in `Code.gs`, paste in [`Code.gs`](Code.gs) from this repository, and click **Save**.
3. Recommended: limit the script to this one spreadsheet.
   - In Apps Script, open **Project Settings** (the gear icon) and tick **Show "appsscript.json" manifest file in editor**.
   - Go back to the **Editor**, open `appsscript.json`, replace its contents with [`appsscript.json`](appsscript.json), and click **Save**.
4. Reload the spreadsheet. A **Reorder** menu appears in the menu bar.
5. Click **Reorder > Set up Stock sheet (with sample rows)**. The first time, Google asks you to allow the script. With step 3 done, the only permission is to see and edit the spreadsheet the script is in.
6. Click **Reorder > Build reorder list**.

## The Stock sheet

Row 1 must have these headers, in this order:

| Item | Supplier | On hand | Reorder at | Order up to | Unit cost |
|---|---|---|---|---|---|
| Paper cups 12oz | Northside Supply | 40 | 100 | 300 | 0.12 |
| Coffee beans 1kg | Hilltop Roasters | 3 | 4 | 10 | 18.50 |

- **On hand**: how many you have now. You update this number yourself.
- **Reorder at**: when *On hand* is at or below this number, the item goes on the list.
- **Order up to**: the level you want to get back to. Order quantity = *Order up to* minus *On hand*, rounded up to a whole unit.
- **Unit cost** is optional. Leave it blank and the item is still listed, without a line total.
- **Supplier** is optional. Items without one are listed under `(no supplier)`.
- Empty rows are ignored. A row with text where a number should be is skipped, and the message after each run tells you its row number.

## What you get

The **Reorder List** sheet is rewritten each time you build the list:

- one line per item to order: supplier, item, on hand, order up to, order quantity, unit cost, line total
- a subtotal line for each supplier, and a grand total at the bottom
- suppliers in A–Z order, and items in A–Z order within each supplier

If nothing is at or below its reorder point, the sheet says **Nothing to reorder**.

## Limits

- *On hand* is a number you keep up to date by hand. There is no log of deliveries and usage.
- Quantities round up to whole units. There is no rounding to case or pack sizes.
- It does not track orders you have placed but not yet received, so building the list again lists the same items again.
- The Reorder List sheet is replaced on every run. Keep your notes on another sheet.
- It does not send anything to suppliers. You place the orders yourself.

## Want those limits gone?

**Stock & Reorder Tracker** is the full template from Repeatless:

- current stock that updates itself from your In / Out / Adjust lines
- orders rounded up to each supplier's pack size
- receive ticked rows, including partial deliveries, with the rest kept on the list as still owed
- making the list again does not add items you have already ordered
- checks for unknown or duplicate item codes before anything is changed

It is a paid template ($15, one-time payment): **[Get Stock & Reorder Tracker](https://buy.polar.sh/polar_cl_7RRy0kaLlL7QhVMCWNAwH5rYEaTdS4xTnq25b4Rs2Uo)**. Checkout and tax are handled by Polar.

## Check it yourself

In Apps Script, choose `selfCheck` in the function list and click **Run**. It tests the ordering and total logic on made-up rows without touching your sheets, and logs `selfCheck ok`.

## How this was made

The code and this page were written with AI assistance. Before release, each menu action was run in a real Google Sheet: setting up the sample rows, building the list (result shown in the image above), running setup again on a sheet that already has rows, a text value in a number column, and a wrong header row.

## License

[MIT](LICENSE). Not affiliated with or endorsed by Google. Google Sheets is a trademark of Google LLC.
