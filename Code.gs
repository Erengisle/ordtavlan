/**
 * ORDTAVLAN – backend (Google Apps Script)
 *
 * 1. Skapa ett nytt kalkylark, t.ex. "Ordtavlan – inskickade ord".
 * 2. Tillägg → Apps Script. Ta bort det som står där och klistra in hela den här filen.
 * 3. Distribuera → Ny distribution → Typ: Webbapp
 *      Kör som: Jag
 *      Vem har åtkomst: Alla
 * 4. Kopiera webbappens adress (slutar på /exec) och klistra in den i config.js.
 *
 * Varje pass (kod) får en egen flik: pass_<kod>. Där syns tid, förnamn, ord och ordklass.
 * Lärarens ändringar (förklarat, dolt, flyttat ord) sparas i skriptets egenskaper.
 */

const KLASSER = ['S', 'V', 'O'];

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action === 'text') {
    const s = normKod(p.s);
    return svar({ ok: true, ord: s ? textOrd(s) : [] });
  }
  if (p.action === 'get') {
    const s = normKod(p.s);
    if (!s) return svar({ ok: false, error: 'Ingen kod' });
    return svar(hamta(s, Math.max(1, parseInt(p.from, 10) || 1)));
  }
  return svar({ ok: true, info: 'Ordtavlan är igång.' });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); }
  catch (err) { return svar({ ok: false, error: 'Felaktig förfrågan' }); }
  const s = normKod(req.s);
  if (!s) return svar({ ok: false, error: 'Ingen kod' });
  if (req.action === 'send') return svar(skicka(s, req));
  if (req.action === 'state') return svar(sattStatus(s, req));
  if (req.action === 'text') return svar(sparaText(s, req));
  return svar({ ok: false, error: 'Okänd åtgärd' });
}

function svar(o) {
  return ContentService.createTextOutput(JSON.stringify(o))
    .setMimeType(ContentService.MimeType.JSON);
}

function normKod(s) {
  return String(s || '').trim().toLowerCase().replace(/[^a-z0-9åäö_-]/g, '').slice(0, 30);
}
function normOrd(w) {
  w = String(w || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!w || w.length > 40) return '';
  if (!/^\p{L}[\p{L}\- ]*$/u.test(w)) return '';
  return w;
}
function normNamn(n) {
  return String(n || '').trim().replace(/\s+/g, ' ').slice(0, 30);
}

function blad(s, skapa) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const namn = 'pass_' + s;
  let sh = ss.getSheetByName(namn);
  if (!sh && skapa) {
    sh = ss.insertSheet(namn);
    sh.appendRow(['Tid', 'Förnamn', 'Ord', 'Ordklass', 'Finns inte i texten']);
    sh.setFrozenRows(1);
  }
  return sh;
}

function skicka(s, req) {
  const namn = normNamn(req.name);
  if (!namn) return { ok: false, error: 'Förnamn saknas' };
  const ord = Array.isArray(req.words) ? req.words.slice(0, 20) : [];
  const nu = new Date();
  const rader = [];
  const lista = textOrd(s);
  const mangd = new Set(lista);
  ord.forEach(function (x) {
    const w = normOrd(x && x.w);
    const c = x && x.c;
    if (w && KLASSER.indexOf(c) >= 0) rader.push([nu, namn, w, c, lista.length && !finnsITexten(w, mangd, lista) ? 'x' : '']);
  });
  if (!rader.length) return { ok: false, error: 'Inga giltiga ord' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = blad(s, true);
    sh.getRange(sh.getLastRow() + 1, 1, rader.length, 5).setNumberFormat('@').setValues(
      rader.map(function (r) { return [Utilities.formatDate(r[0], 'Europe/Stockholm', 'yyyy-MM-dd HH:mm:ss'), r[1], r[2], r[3], r[4]]; })
    );
  } finally {
    lock.releaseLock();
  }
  return { ok: true, n: rader.length };
}

function hamta(s, from) {
  const sh = blad(s, false);
  let rader = [];
  let sista = 1;
  if (sh) {
    sista = sh.getLastRow();
    if (sista > from) {
      rader = sh.getRange(from + 1, 1, sista - from, 5).getValues().map(function (r) {
        const t = r[0] instanceof Date ? r[0].getTime() : tolkaTid(r[0]);
        return [t, String(r[1]), String(r[2]), String(r[3]), r[4] ? 1 : 0];
      });
    }
  }
  return { ok: true, next: Math.max(sista, 1), rader: rader, state: lasStatus(s) };
}

function tolkaTid(v) {
  // "yyyy-MM-dd HH:mm:ss" i svensk tid
  const m = String(v).match(/^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d)$/);
  if (!m) return 0;
  return Utilities.parseDate(String(v), 'Europe/Stockholm', 'yyyy-MM-dd HH:mm:ss').getTime();
}

function lasStatus(s) {
  const v = PropertiesService.getScriptProperties().getProperty('st_' + s);
  return v ? JSON.parse(v) : {};
}

function sattStatus(s, req) {
  const w = normOrd(req.w);
  if (!w) return { ok: false, error: 'Ogiltigt ord' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const st = lasStatus(s);
    const o = st[w] || {};
    if ('c' in req) { if (KLASSER.indexOf(req.c) >= 0) o.c = req.c; else delete o.c; }
    if ('st' in req) { if (req.st === 'klar' || req.st === 'dold' || req.st === 'visa') o.st = req.st; else delete o.st; }
    if (Object.keys(o).length) st[w] = o; else delete st[w];
    PropertiesService.getScriptProperties().setProperty('st_' + s, JSON.stringify(st));
    return { ok: true, state: st };
  } finally {
    lock.releaseLock();
  }
}

// ===== Texten som klassen läser =====
// Läraren klistrar in texten i lärarrutan. Den sparas i fliken text_<kod> (cell A1).

function textBlad(s, skapa) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('text_' + s);
  if (!sh && skapa) sh = ss.insertSheet('text_' + s);
  return sh;
}

function sparaText(s, req) {
  const text = String(req.text || '').slice(0, 45000);
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sh = textBlad(s, true);
    sh.getRange(1, 1).setNumberFormat('@').setValue(text);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, antal: textOrd(s).length };
}

function textOrd(s) {
  const sh = textBlad(s, false);
  if (!sh) return [];
  return delaOrd(String(sh.getRange(1, 1).getValue() || ''));
}

function delaOrd(text) {
  const ut = new Set();
  (text.toLowerCase().match(/\p{L}+(?:-\p{L}+)*/gu) || []).forEach(function (w) { ut.add(w); });
  return Array.from(ut);
}

// Godtar böjda former: "utvandra" hittas om texten har "utvandrade", "förhandlingarna" om texten har "förhandling".
// Flera ord ("ta hand om") godtas om alla delar finns i texten.
function finnsITexten(w, mangd, lista) {
  if (mangd.has(w)) return true;
  const delar = w.split(/[ -]/).filter(Boolean);
  if (delar.length > 1) return delar.every(function (d) { return finnsITexten(d, mangd, lista); });
  if (w.length < 4) return false;
  const stam = w.slice(0, Math.max(4, w.length - 2));
  return lista.some(function (t) {
    return t.indexOf(stam) === 0 || (t.length >= 4 && w.indexOf(t.slice(0, Math.max(4, t.length - 2))) === 0);
  });
}
