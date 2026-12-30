/**
 * WorthIt Gmail receipt sync
 *
 * SETUP
 * 1) Set FIREBASE_PROJECT_ID and FIREBASE_USER_ID below.
 * 2) Run syncWorthItReceipts once from the Apps Script editor and grant Gmail + Firestore access.
 * 3) The Google account running this script must have permission to write Firestore documents in
 *    users/{FIREBASE_USER_ID}/inbox. Use a least-privilege Firebase service account / IAM binding.
 * 4) Run installWorthItDailyTrigger once to create a daily trigger.
 *
 * The script uses ScriptApp.getOAuthToken(); no Firestore key is stored in this file.
 */
const FIREBASE_PROJECT_ID = 'YOUR_FIREBASE_PROJECT_ID';
const FIREBASE_USER_ID = 'YOUR_FIREBASE_AUTH_UID';
const FIRESTORE_ROOT = 'https://firestore.googleapis.com/v1/projects/';

function syncWorthItReceipts() {
  if (FIREBASE_PROJECT_ID.indexOf('YOUR_') === 0 || FIREBASE_USER_ID.indexOf('YOUR_') === 0) {
    throw new Error('Set FIREBASE_PROJECT_ID and FIREBASE_USER_ID before running the receipt sync.');
  }
  const query = 'newer_than:30d {from:amazon.in from:flipkart.com from:myntra.com from:(billing) from:(receipt) subject:invoice subject:receipt subject:subscription}';
  const threads = GmailApp.search(query, 0, 100);
  const known = getInboxDocumentIds();
  let written = 0;
  threads.forEach(function(thread) {
    thread.getMessages().forEach(function(message) {
      const email = message.getFrom().toLowerCase();
      const vendor = detectVendor(email, message.getSubject());
      if (!vendor) return;
      const parsed = parseReceipt(message, vendor);
      parsed.forEach(function(entry, index) {
        const docId = Utilities.base64EncodeWebSafe(message.getId() + '-' + index).replace(/=+$/g, '');
        if (known[docId]) return;
        writeInboxDocument(docId, entry);
        known[docId] = true;
        written += 1;
      });
    });
  });
  Logger.log('WorthIt receipt sync created ' + written + ' inbox item(s).');
}

function installWorthItDailyTrigger() {
  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    if (trigger.getHandlerFunction() === 'syncWorthItReceipts') ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger('syncWorthItReceipts').timeBased().everyDays(1).atHour(7).create();
}

function detectVendor(fromAddress, subject) {
  if (fromAddress.indexOf('amazon.') >= 0) return 'Amazon';
  if (fromAddress.indexOf('flipkart.') >= 0) return 'Flipkart';
  if (fromAddress.indexOf('myntra.') >= 0) return 'Myntra';
  if (/billing|invoice|receipt|subscription/.test(fromAddress) || /invoice|receipt|subscription/i.test(subject)) return 'Subscription';
  return '';
}

function parseReceipt(message, vendor) {
  const subject = message.getSubject();
  const body = message.getPlainBody();
  const combined = subject + '\n' + body;
  const priceMatch = combined.match(/(?:₹|INR\s*|Rs\.?\s*)([\d,]+(?:\.\d{1,2})?)/i);
  if (!priceMatch) return [];
  const price = Number(priceMatch[1].replace(/,/g, ''));
  if (!isFinite(price) || price <= 0) return [];
  const titleMatch = body.match(/(?:item|product|order item|description)\s*[:\-]\s*([^\r\n]+)/i)
    || subject.match(/(?:order|purchase|invoice|receipt)\s*(?:for|of|:|-)?\s*(.+)/i);
  const rawTitle = (titleMatch && titleMatch[1] ? titleMatch[1] : subject).trim().slice(0, 180);
  if (!rawTitle) return [];
  return [{ rawTitle: rawTitle, price: price, purchaseDate: message.getDate().toISOString().slice(0, 10), vendor: vendor, status: 'pending', createdAt: new Date().toISOString() }];
}

function getInboxDocumentIds() {
  const url = FIRESTORE_ROOT + encodeURIComponent(FIREBASE_PROJECT_ID) + '/databases/(default)/documents/users/'
    + encodeURIComponent(FIREBASE_USER_ID) + '/inbox';
  const response = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
  const code = response.getResponseCode();
  if (code === 404) return {};
  if (code < 200 || code >= 300) throw new Error('Firestore inbox read failed: ' + response.getContentText());
  const data = JSON.parse(response.getContentText());
  const ids = {};
  (data.documents || []).forEach(function(document) { ids[document.name.split('/').pop()] = true; });
  return ids;
}

function writeInboxDocument(documentId, entry) {
  const url = FIRESTORE_ROOT + encodeURIComponent(FIREBASE_PROJECT_ID) + '/databases/(default)/documents/users/'
    + encodeURIComponent(FIREBASE_USER_ID) + '/inbox/' + encodeURIComponent(documentId);
  const fields = {
    id: { stringValue: documentId },
    rawTitle: { stringValue: entry.rawTitle },
    price: { doubleValue: entry.price },
    purchaseDate: { stringValue: entry.purchaseDate },
    vendor: { stringValue: entry.vendor },
    status: { stringValue: entry.status },
    createdAt: { stringValue: entry.createdAt }
  };
  const response = UrlFetchApp.fetch(url, {
    method: 'patch',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    payload: JSON.stringify({ fields: fields }),
    muteHttpExceptions: true
  });
  const code = response.getResponseCode();
  if (code < 200 || code >= 300) throw new Error('Firestore inbox write failed: ' + response.getContentText());
}
