// Partage des coches "fait / pas fait" entre les téléphones de la cellule.
// À coller dans une Google Sheet : Extensions > Apps Script. Voir README, section Partage.
const FEUILLE = "etats";

function doGet() { return json_(lire_()); }

function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  if (!d.id) return json_({ erreur: "id manquant" });
  const verrou = LockService.getScriptLock();
  verrou.waitLock(10000);
  try {
    const sh = feuille_();
    const ids = sh.getLastRow() ? sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map((r) => r[0]) : [];
    const ligne = [String(d.id), d.fait === true, String(d.par || ""), d.quand || new Date().toISOString()];
    const i = ids.indexOf(String(d.id));
    if (i < 0) sh.appendRow(ligne); else sh.getRange(i + 1, 1, 1, 4).setValues([ligne]);
  } finally { verrou.releaseLock(); }
  return json_(lire_());
}

function feuille_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(FEUILLE) || ss.insertSheet(FEUILLE);
}

function lire_() {
  const sh = feuille_(), etats = {};
  if (!sh.getLastRow()) return { etats };
  sh.getRange(1, 1, sh.getLastRow(), 4).getValues().forEach((r) => {
    if (r[0]) etats[r[0]] = { fait: r[1] === true || r[1] === "TRUE", par: r[2], quand: r[3] instanceof Date ? r[3].toISOString() : r[3] };
  });
  return { etats };
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
