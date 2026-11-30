// ===== ÄNDRA BARA DEN HÄR RADEN =====
// Klistra in webbappens adress från Apps Script (den slutar på /exec)
const SCRIPT_URL = 'https://script.google.com/a/macros/edu.huddinge.se/s/AKfycbwT8mY_wvF-4JJX_nXxKGIJ7afVQISxWpuaecy5yQQricIXwl3Q_Ea_XiNXHk5Ih1IJyQ/exec';
// ====================================

const INTERVALL = 3000; // hur ofta tavlan och lärarrutan hämtar nya ord (ms)
const KLASSNAMN = { S: 'Substantiv', V: 'Verb', O: 'Övrigt' };

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* privat läge e.d. */ } }
};

function normKod(s) { return String(s || '').trim().toLowerCase().replace(/[^a-z0-9åäö_-]/g, '').slice(0, 30); }
function normNamn(n) { return String(n || '').trim().replace(/\s+/g, ' ').slice(0, 30); }
function normOrd(w) {
  w = String(w || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!w || w.length > 40) return '';
  if (!/^\p{L}[\p{L}\- ]*$/u.test(w)) return '';
  return w;
}
function adressSaknas() { return !/^https:\/\/script\.google\.com\//.test(SCRIPT_URL); }

async function apiGet(s, from) {
  const url = SCRIPT_URL + '?action=get&s=' + encodeURIComponent(s) + '&from=' + from + '&t=' + Date.now();
  const r = await fetch(url);
  return r.json();
}
async function apiPost(obj) {
  const r = await fetch(SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(obj)
  });
  return r.json();
}

async function apiText(s) {
  const r = await fetch(SCRIPT_URL + '?action=text&s=' + encodeURIComponent(s) + '&t=' + Date.now());
  return r.json();
}

// Samma kontroll som i Code.gs: godtar böjda former och flerordsuttryck
function finnsITexten(w, mangd, lista) {
  if (mangd.has(w)) return true;
  const delar = w.split(/[ -]/).filter(Boolean);
  if (delar.length > 1) return delar.every(d => finnsITexten(d, mangd, lista));
  if (w.length < 4) return false;
  const stam = w.slice(0, Math.max(4, w.length - 2));
  return lista.some(t => t.startsWith(stam) || (t.length >= 4 && w.startsWith(t.slice(0, Math.max(4, t.length - 2)))));
}

// Hämtar nya rader med jämna mellanrum och håller reda på lärarens ändringar
function startaKlient(kod, onData, onFel) {
  const data = { rader: [], next: 1, state: {} };
  let version = 0, pagaende = 0;

  async function poll() {
    const v = version;
    try {
      const r = await apiGet(kod, data.next);
      if (r.ok) {
        if (r.rader && r.rader.length) data.rader.push(...r.rader);
        data.next = r.next;
        if (v === version && pagaende === 0) data.state = r.state || {};
        onFel('');
        onData(data);
      } else onFel(r.error || 'Fel från servern');
    } catch (e) {
      onFel('Ingen kontakt med servern – försöker igen …');
    }
    setTimeout(poll, INTERVALL);
  }

  async function andra(w, patch) {
    const o = Object.assign({}, data.state[w] || {});
    if ('c' in patch) { if (patch.c) o.c = patch.c; else delete o.c; }
    if ('st' in patch) { if (patch.st) o.st = patch.st; else delete o.st; }
    if (Object.keys(o).length) data.state[w] = o; else delete data.state[w];
    version++; pagaende++;
    onData(data);
    try {
      const r = await apiPost(Object.assign({ action: 'state', s: kod, w }, patch));
      if (r.ok && pagaende === 1) data.state = r.state || {};
      if (!r.ok) onFel(r.error || 'Ändringen kunde inte sparas');
    } catch (e) {
      onFel('Ändringen kunde inte sparas');
    } finally {
      pagaende--; version++;
      onData(data);
    }
  }

  poll();
  return { data, andra };
}

// Räknar ihop: varje ord räknas en gång per elev, ordklass = majoritetens val (om läraren inte flyttat ordet)
function aggregera(data) {
  const ord = new Map(), elever = new Map();
  for (const [ts, namn, w, c, utanfor] of data.rader) {
    const nk = namn.trim().toLowerCase();
    let o = ord.get(w);
    if (!o) { o = { w, val: new Map(), forst: ts, utanfor: false }; ord.set(w, o); }
    if (utanfor) o.utanfor = true;
    o.val.set(nk, c);
    let e = elever.get(nk);
    if (!e) { e = { namn: namn.trim(), ord: new Set(), senast: 0 }; elever.set(nk, e); }
    e.ord.add(w);
    e.senast = Math.max(e.senast, ts);
  }
  const lista = [];
  for (const o of ord.values()) {
    const st = data.state[o.w] || {};
    const rost = { S: 0, V: 0, O: 0 };
    for (const c of o.val.values()) if (c in rost) rost[c]++;
    let maj = 'S';
    for (const c of ['V', 'O']) if (rost[c] > rost[maj]) maj = c;
    const olika = Object.values(rost).filter(x => x > 0).length;
    lista.push({
      w: o.w, n: o.val.size, c: st.c || maj, flyttad: !!st.c,
      delad: !st.c && olika > 1, rost,
      klar: st.st === 'klar', forst: o.forst, utanfor: o.utanfor,
      // dold = syns inte på tavlan: borttaget av läraren, eller inte hittat i texten (tills läraren väljer "Visa på tavlan")
      bortagen: st.st === 'dold',
      dold: st.st === 'dold' || (o.utanfor && !st.st)
    });
  }
  return { lista, elever };
}
