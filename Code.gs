/**
 * Reorder List (Lite) for Google Sheets
 * Free tool by Repeatless - MIT License. Not affiliated with Google.
 *
 * Fill a "Stock" sheet, then click Reorder > Build reorder list.
 * Every item at or below its reorder point is listed, grouped by supplier,
 * with the quantity needed to get back to its order-up-to level.
 *
 * @OnlyCurrentDoc
 */

var STOCK_SHEET = 'Stock';
var LIST_SHEET = 'Reorder List';
var STOCK_HEADERS = ['Item', 'Supplier', 'On hand', 'Reorder at', 'Order up to', 'Unit cost'];
var LIST_HEADERS = ['Supplier', 'Item', 'On hand', 'Order up to', 'Order qty', 'Unit cost', 'Line total'];
var NO_SUPPLIER = '(no supplier)';

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Reorder')
    .addItem('Build reorder list', 'buildReorderList')
    .addSeparator()
    .addItem('Set up Stock sheet (with sample rows)', 'setupStockSheet')
    .addToUi();
}

/** Creates the Stock sheet with headers and a few sample rows. Never overwrites data. */
function setupStockSheet() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(STOCK_SHEET);
  if (sh && sh.getLastRow() > 1) {
    ss.toast('The Stock sheet already has rows. Nothing was changed.', 'Reorder', 6);
    return;
  }
  if (!sh) sh = ss.insertSheet(STOCK_SHEET, 0);
  var sample = [
    STOCK_HEADERS,
    ['Paper cups 12oz', 'Northside Supply', 40, 100, 300, 0.12],
    ['Cup lids', 'Northside Supply', 250, 100, 300, 0.05],
    ['Coffee beans 1kg', 'Hilltop Roasters', 3, 4, 10, 18.5],
    ['Oat milk 1L', 'Fresh Dairy Co', 6, 6, 18, 2.4],
    ['Napkins (pack)', '', 2, 3, 8, 3.75]
  ];
  sh.getRange(1, 1, sample.length, STOCK_HEADERS.length).setValues(sample);
  sh.getRange(1, 1, 1, STOCK_HEADERS.length).setFontWeight('bold');
  sh.getRange(2, 6, sh.getMaxRows() - 1, 1).setNumberFormat('#,##0.00');
  sh.setFrozenRows(1);
  sh.autoResizeColumns(1, STOCK_HEADERS.length);
  ss.setActiveSheet(sh);
  ss.toast('Stock sheet is ready. Replace the sample rows with your items.', 'Reorder', 6);
}

/** Menu action: reads Stock, writes the Reorder List sheet. */
function buildReorderList() {
  var ss = SpreadsheetApp.getActive();
  var ui = SpreadsheetApp.getUi();
  var sh = ss.getSheetByName(STOCK_SHEET);
  if (!sh) {
    ui.alert('No "Stock" sheet found. Use Reorder > Set up Stock sheet first.');
    return;
  }
  var values = sh.getDataRange().getValues();
  var problem = checkHeaders_(values[0]);
  if (problem) {
    ui.alert(problem);
    return;
  }
  var plan = planOrders_(values.slice(1));
  var out = ss.getSheetByName(LIST_SHEET) || ss.insertSheet(LIST_SHEET);
  out.clear();
  var rows = layoutRows_(plan.lines);
  out.getRange(1, 1, rows.length, LIST_HEADERS.length).setValues(rows);
  out.getRange(1, 1, 1, LIST_HEADERS.length).setFontWeight('bold');
  if (rows.length > 1) {
    out.getRange(2, 6, rows.length - 1, 2).setNumberFormat('#,##0.00');
    for (var r = 1; r < rows.length; r++) {
      if (rows[r][1] === '' && rows[r][6] !== '') out.getRange(r + 1, 1, 1, LIST_HEADERS.length).setFontWeight('bold');
    }
  }
  out.setFrozenRows(1);
  out.autoResizeColumns(1, LIST_HEADERS.length);
  ss.setActiveSheet(out);

  var msg = plan.lines.length + ' item(s) to reorder.';
  if (plan.skipped.length) msg += ' Skipped Stock rows with missing or non-number values: ' + plan.skipped.join(', ') + '.';
  ss.toast(msg, 'Reorder', 8);
}

/** Returns an error message if the header row is not the expected one, else ''. */
function checkHeaders_(row) {
  for (var i = 0; i < STOCK_HEADERS.length; i++) {
    var got = String(row && row[i] !== undefined ? row[i] : '').trim().toLowerCase();
    if (got !== STOCK_HEADERS[i].toLowerCase()) {
      return 'Row 1 of the Stock sheet must be: ' + STOCK_HEADERS.join(' | ') +
        '. Column ' + (i + 1) + ' is "' + (row && row[i] !== undefined ? row[i] : '') + '".';
    }
  }
  return '';
}

/**
 * Pure planning step (no Sheets calls).
 * rows: Stock rows without the header. Row numbers in `skipped` are sheet rows (header = row 1).
 * An item is ordered when On hand <= Reorder at; quantity = Order up to - On hand, rounded up.
 */
function planOrders_(rows) {
  var lines = [], skipped = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var item = String(r[0] === undefined ? '' : r[0]).trim();
    if (!item) continue; // empty row
    var onHand = num_(r[2]), reorderAt = num_(r[3]), upTo = num_(r[4]);
    var costRaw = r[5], cost = (costRaw === '' || costRaw === null || costRaw === undefined) ? null : num_(costRaw);
    if (onHand === null || reorderAt === null || upTo === null || (cost === null && costRaw !== '' && costRaw !== null && costRaw !== undefined)) {
      skipped.push(i + 2);
      continue;
    }
    if (onHand > reorderAt) continue;
    var qty = Math.ceil(upTo - onHand - 1e-9);
    if (qty <= 0) continue;
    var supplier = String(r[1] === undefined ? '' : r[1]).trim() || NO_SUPPLIER;
    lines.push({
      supplier: supplier, item: item, onHand: onHand, upTo: upTo, qty: qty,
      cost: cost, total: cost === null ? null : Math.round(qty * cost * 100) / 100
    });
  }
  lines.sort(function (a, b) {
    var s = a.supplier.toLowerCase().localeCompare(b.supplier.toLowerCase());
    return s !== 0 ? s : a.item.toLowerCase().localeCompare(b.item.toLowerCase());
  });
  return { lines: lines, skipped: skipped };
}

/** Turns planned lines into sheet rows: header, lines per supplier, a subtotal per supplier, a grand total. */
function layoutRows_(lines) {
  var rows = [LIST_HEADERS.slice()];
  if (!lines.length) {
    rows.push(['Nothing to reorder', '', '', '', '', '', '']);
    return rows;
  }
  var grand = 0, i = 0;
  while (i < lines.length) {
    var sup = lines[i].supplier, key = sup.toLowerCase(), sub = 0, hasCost = false;
    while (i < lines.length && lines[i].supplier.toLowerCase() === key) {
      var l = lines[i];
      rows.push([l.supplier, l.item, l.onHand, l.upTo, l.qty, l.cost === null ? '' : l.cost, l.total === null ? '' : l.total]);
      if (l.total !== null) { sub += l.total; hasCost = true; }
      i++;
    }
    sub = Math.round(sub * 100) / 100;
    rows.push([sup + ' subtotal', '', '', '', '', '', hasCost ? sub : '']);
    grand += sub;
  }
  rows.push(['Total', '', '', '', '', '', Math.round(grand * 100) / 100]);
  return rows;
}

function num_(v) {
  if (typeof v === 'number') return isFinite(v) ? v : null;
  var s = String(v === undefined || v === null ? '' : v).replace(/,/g, '').trim();
  if (s === '') return null;
  var n = Number(s);
  return isFinite(n) ? n : null;
}

/** Run from the editor to check the planning logic without touching your sheets. */
function selfCheck() {
  var p = planOrders_([
    ['Cups', 'B Supply', 40, 100, 300, 0.12],   // 260 x 0.12 = 31.20
    ['Lids', 'B Supply', 250, 100, 300, 0.05],  // above reorder point: not ordered
    ['Beans', 'A Roast', 3, 4, 10, 18.5],       // 7 x 18.5 = 129.50
    ['Milk', 'A Roast', 6, 6, 18, 2.4],         // at reorder point: 12 x 2.4 = 28.80
    ['Napkins', '', 2.5, 3, 8, ''],             // 5.5 -> 6, no cost
    ['', 'x', 1, 2, 3, 4],                      // empty item: ignored
    ['Bad', 'x', 'lots', 2, 3, 4],              // non-number: skipped (sheet row 8)
    ['Full', 'x', 5, 5, 5, 1]                   // qty 0: not ordered
  ]);
  var got = p.lines.map(function (l) { return l.supplier + '/' + l.item + '/' + l.qty + '/' + l.total; }).join(';');
  var want = '(no supplier)/Napkins/6/null;A Roast/Beans/7/129.5;A Roast/Milk/12/28.8;B Supply/Cups/260/31.2';
  if (got !== want) throw new Error('planOrders_ mismatch:\n got  ' + got + '\n want ' + want);
  if (p.skipped.join(',') !== '8') throw new Error('skipped mismatch: ' + p.skipped.join(','));
  var rows = layoutRows_(p.lines);
  var last = rows[rows.length - 1];
  if (last[0] !== 'Total' || last[6] !== 189.5) throw new Error('total mismatch: ' + last);
  if (checkHeaders_(STOCK_HEADERS) !== '' || checkHeaders_(['Item']) === '') throw new Error('header check mismatch');
  console.log('selfCheck ok');
  return 'ok';
}
