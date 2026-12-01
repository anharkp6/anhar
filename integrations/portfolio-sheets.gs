/** Run once from the Apps Script editor attached to the Portfolio Leads sheet. */
function setupPortfolio() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  if (!book || !book.getSheetByName("Leads")) throw new Error("Open Apps Script from Portfolio Leads.");
  PropertiesService.getScriptProperties().setProperty("PORTFOLIO_SHEET_ID", book.getId());
  const pages = book.getSheetByName("Page views") || book.insertSheet("Page views");
  if (!pages.getLastRow()) {
    pages.appendRow(["Page view ID", "Session ID", "Started at (UTC)", "Site", "Page", "Visible seconds", "Inquiry"]);
    pages.setFrozenRows(1);
  }
  const sessions = book.getSheetByName("Sessions") || book.insertSheet("Sessions");
  if (!sessions.getLastRow()) {
    sessions.getRange("A1").setFormula('=IFERROR(QUERY(\'Page views\'!A2:G,"select B, count(A), sum(F), max(G) where B is not null group by B label B \'Session ID\', count(A) \'Page views\', sum(F) \'Visible seconds\', max(G) \'Inquiry\'",0),{"Session ID","Page views","Visible seconds","Inquiry"})');
    sessions.setFrozenRows(1);
  }
  const stats = book.getSheetByName("Traffic") || book.insertSheet("Traffic");
  if (!stats.getLastRow()) {
    stats.getRange("A1:B6").setValues([
      ["Metric", "All time"],
      ["Page views", "=COUNTA('Page views'!A2:A)"],
      ["Sessions", "=COUNTA(Sessions!A2:A)"],
      ["Average visible session time (seconds)", "=IFERROR(AVERAGE(Sessions!C2:C),0)"],
      ["Bounce rate", '=IFERROR(COUNTIFS(Sessions!B2:B,1,Sessions!C2:C,"<10",Sessions!D2:D,0)/B3,0)'],
      ["Inquiries", "=COUNTA(Leads!M2:M)"]
    ]);
    stats.getRange("B4").setNumberFormat("0.0");
    stats.getRange("B5").setNumberFormat("0.0%");
    stats.getRange("A1:B1").setFontWeight("bold").setBackground("#eceff1");
    stats.setFrozenRows(1);
    stats.setColumnWidth(1, 295);
    stats.setColumnWidth(2, 110);
  }
}

function doGet() {
  return portfolioResponse({ ok: true, service: "portfolio-sheets" });
}

function doPost(event) {
  const request = event && event.parameter || {};
  if (Number(event && event.contentLength) > 12000) return portfolioResponse({ ok: false, code: "invalid" });
  const bookId = PropertiesService.getScriptProperties().getProperty("PORTFOLIO_SHEET_ID");
  if (!bookId) return portfolioResponse({ ok: false, code: "unconfigured" });
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return portfolioResponse({ ok: false, code: "busy" });
  try {
    const book = SpreadsheetApp.openById(bookId);
    if (request.kind === "inquiry") return portfolioResponse(saveInquiry(book, request));
    if (request.kind === "view") return portfolioResponse(savePageView(book, request));
    return portfolioResponse({ ok: false, code: "invalid" });
  } catch (error) {
    console.error(error.message);
    return portfolioResponse({ ok: false, code: "unavailable" });
  } finally {
    lock.releaseLock();
  }
}

function portfolioResponse(result) {
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

function clean(value, max) {
  return String(value || "").trim().slice(0, max);
}

function plain(value) {
  return /^[=+\-@]/.test(value) ? "'" + value : value;
}

function rowFor(sheet, column, id) {
  const rows = sheet.getLastRow() - 1;
  if (rows < 1) return 0;
  const found = sheet.getRange(2, column, rows, 1).createTextFinder(id).matchEntireCell(true).findNext();
  return found ? found.getRow() : 0;
}

function validId(value) {
  return /^[a-f0-9-]{36}$/.test(value || "");
}

function saveInquiry(book, request) {
  const id = request.id;
  const name = clean(request.name, 100);
  const email = clean(request.email, 160);
  const company = clean(request.company, 100);
  const service = clean(request.service, 100);
  const details = clean(request.details, 1500);
  if (!validId(id) || request.website || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !service || !details) {
    return { ok: false, code: "invalid" };
  }
  const leads = book.getSheetByName("Leads");
  if (!rowFor(leads, 13, id)) {
    const attribution = [clean(request.source, 100) || "Portfolio", clean(request.medium, 100), clean(request.campaign, 100)];
    leads.appendRow([new Date().toISOString(), ...[name, email, company, service, details, ...attribution].map(plain), "New", "", "", id]);
  }
  if (validId(request.view)) {
    const pages = book.getSheetByName("Page views");
    const row = rowFor(pages, 1, request.view);
    if (row) pages.getRange(row, 7).setValue(1);
  }
  return { ok: true };
}

function savePageView(book, request) {
  const sites = ["anharkp6.github.io", "form-and-field-portfolio.widebean3.chatgpt.site"];
  if (!validId(request.id) || !validId(request.session) || !sites.includes(request.site)) {
    return { ok: false, code: "invalid" };
  }
  const seconds = Math.max(0, Math.min(1800, Math.floor(Number(request.seconds) || 0)));
  const pages = book.getSheetByName("Page views");
  const row = rowFor(pages, 1, request.id);
  if (row) {
    const cell = pages.getRange(row, 6);
    cell.setValue(Math.max(Number(cell.getValue()), seconds));
  } else {
    const converted = Number(Boolean(rowFor(book.getSheetByName("Leads"), 13, request.conversion || "none")));
    pages.appendRow([request.id, request.session, new Date().toISOString(), request.site, plain(clean(request.page, 150)), seconds, converted]);
  }
  return { ok: true };
}
