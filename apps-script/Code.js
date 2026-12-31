const FIRST_DATA_ROW = 4;
const USER_COLUMN = 2;
const EVENT_FIRST_COLUMN = 5;
const EVENT_LAST_COLUMN = 13;

function jsonResponse(body) {
  return ContentService.createTextOutput(JSON.stringify(body))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  let payload;
  try {
    payload = JSON.parse(e.postData.contents);
  } catch {
    return jsonResponse({ ok: false, error: "Invalid JSON" });
  }

  const expectedSecret = PropertiesService.getScriptProperties().getProperty("WEBHOOK_SECRET");
  if (!expectedSecret || payload.secret !== expectedSecret) {
    return jsonResponse({ ok: false, error: "Unauthorized" });
  }

  const displayName = typeof payload.displayName === "string" ? payload.displayName.trim() : "";
  const eventColumn = typeof payload.eventColumn === "string"
    ? payload.eventColumn.charCodeAt(0) - 64
    : NaN;
  if (!displayName || !/^[E-M]$/.test(payload.eventColumn) ||
      eventColumn < EVENT_FIRST_COLUMN || eventColumn > EVENT_LAST_COLUMN) {
    return jsonResponse({ ok: false, error: "Invalid certification data" });
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    if (!spreadsheet) throw new Error("No active spreadsheet is available");
    const sheet = spreadsheet.getActiveSheet();
    if (!sheet) throw new Error("No active sheet is available");

    const lastRow = Math.max(sheet.getLastRow(), FIRST_DATA_ROW);
    const names = sheet.getRange(FIRST_DATA_ROW, USER_COLUMN, lastRow - FIRST_DATA_ROW + 1, 1)
      .getValues();
    const normalizedName = displayName.toLocaleLowerCase().trim();
    let row = names.findIndex(([name]) =>
      typeof name === "string" && name.toLocaleLowerCase().trim() === normalizedName
    );
    let action = "updated";

    if (row >= 0) {
      row += FIRST_DATA_ROW;
    } else {
      row = names.findIndex(([name]) => name === "" || name === null);
      row = row >= 0 ? FIRST_DATA_ROW + row : lastRow + 1;
      sheet.getRange(row, USER_COLUMN).setValue(displayName);
      const source = sheet.getRange(FIRST_DATA_ROW, EVENT_FIRST_COLUMN, 1,
        EVENT_LAST_COLUMN - EVENT_FIRST_COLUMN + 1);
      const target = sheet.getRange(row, EVENT_FIRST_COLUMN, 1,
        EVENT_LAST_COLUMN - EVENT_FIRST_COLUMN + 1);
      source.copyTo(target, SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION, false);
      target.setValues([Array(EVENT_LAST_COLUMN - EVENT_FIRST_COLUMN + 1).fill(false)]);
      action = "created";
    }

    const cell = sheet.getRange(row, eventColumn).getA1Notation();
    sheet.getRange(row, eventColumn).setValue(true);
    return jsonResponse({ ok: true, action, username: displayName, cell });
  } catch (error) {
    return jsonResponse({ ok: false, error: String(error.message || error) });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}
