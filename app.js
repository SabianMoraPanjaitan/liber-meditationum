"use strict";

/* ===== data ===== */
const KEY = "liber.v1";
const PROMPTS = [
  ["Oggi ringrazio Dio per…", "Today I thank God for…"],
  ["Oggi voglio essere più…", "Today I want to be more…"],
  ["Signore, ti chiedo…", "Lord, I ask you…"],
  ["Prego per…", "I pray for…"],
  ["Una cosa bella di oggi è…", "One beautiful thing about today is…"],
  ["Maria, aiutami a…", "Mary, help me to…"],
  ["Gesù, io credo che…", "Jesus, I believe that…"],
  ["Oggi vedo Dio in…", "Today I see God in…"],
  ["Sono felice quando…", "I am happy when…"],
  ["Chiedo perdono per…", "I ask forgiveness for…"],
  ["Una persona che amo è… perché…", "A person I love is… because…"],
  ["Domani voglio…", "Tomorrow I want to…"],
  ["Ho paura di…, ma Dio…", "I am afraid of…, but God…"],
  ["La pace per me è…", "Peace for me is…"],
  ["Oggi posso aiutare… così:", "Today I can help… like this:"],
  ["Il mio santo preferito è… perché…", "My favourite saint is… because…"],
  ["Una parola del Vangelo che oggi mi tocca è…", "A word from the Gospel that touches me today is…"],
  ["La mia famiglia è…", "My family is…"],
  ["Per essere cattolico, io voglio…", "To be Catholic, I want to…"],
  ["Stasera dico a Dio…", "Tonight I say to God…"],
];
const MONTHS_LA = ["Ianuarii","Februarii","Martii","Aprilis","Maii","Iunii","Iulii","Augusti","Septembris","Octobris","Novembris","Decembris"];

let book = load();
let spread = 0;          // 0 = frontispiece + index, n = entry n-1
let busy = false;

function load() {
  try { const b = JSON.parse(localStorage.getItem(KEY)); if (b && Array.isArray(b.entries)) return b; } catch (e) {}
  return { owner: "", entries: [] };
}
let saveTimer;
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(() => localStorage.setItem(KEY, JSON.stringify(book)), 250); }
function saveNow() { clearTimeout(saveTimer); localStorage.setItem(KEY, JSON.stringify(book)); }

/* ===== dates ===== */
function isoToday() { const d = new Date(); return ymd(d); }
function ymd(d) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function parse(iso) { const [y,m,d] = iso.split("-").map(Number); return new Date(y, m-1, d); }
function roman(n) {
  const t = [[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]];
  let s = ""; for (const [v, r] of t) while (n >= v) { s += r; n -= v; } return s;
}
function latinDate(iso) { const d = parse(iso); return `Die ${roman(d.getDate())} ${MONTHS_LA[d.getMonth()]} ${roman(d.getFullYear())}`; }
function italianDate(iso) { return parse(iso).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); }
function promptFor(iso) {
  const d = parse(iso), start = new Date(d.getFullYear(), 0, 0);
  return PROMPTS[Math.floor((d - start) / 864e5) % PROMPTS.length];
}

function sortEntries() { book.entries.sort((a, b) => a.date.localeCompare(b.date)); }
function ensureToday() {
  const t = isoToday();
  let i = book.entries.findIndex(e => e.date === t);
  if (i < 0) {
    const [p, h] = promptFor(t);
    book.entries.push({ date: t, prompt: p, hint: h, text: "", corrections: "", vocab: "", shared: false });
    sortEntries(); saveNow();
    i = book.entries.findIndex(e => e.date === t);
  }
  return i + 1;
}

/* ===== rendering ===== */
const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]));

function fillLeft(page, s) {
  page.innerHTML = ""; page.className = "page left";
  if (s === 0) {
    page.classList.add("front");
    page.append(
      el("div", "cross", "✠"),
      el("h1", null, "Liber<br>Meditationum"),
      el("div", "sub", "Riflessioni quotidiane in lingua italiana"),
      el("div", "exlibris", "EX LIBRIS"),
    );
    const name = el("input"); name.placeholder = "il tuo nome"; name.value = book.owner || "";
    name.addEventListener("input", () => { book.owner = name.value; save(); });
    page.append(name, el("div", "verse", "<b>℣.</b> Signore, insegnaci a pregare.<br><b>℟.</b> Amen."));
    return;
  }
  const e = book.entries[s - 1];
  page.append(el("div", "latin-date", esc(latinDate(e.date).toUpperCase())), el("div", "it-date", esc(italianDate(e.date))));
  const p = el("div", "prompt"); p.append(el("span", "cap", esc(e.prompt[0])), document.createTextNode(e.prompt.slice(1)));
  page.append(p, el("div", "hint", esc(e.hint)));
  const ta = el("textarea", "write"); ta.placeholder = "Scrivi qui… (write here)"; ta.value = e.text; ta.spellcheck = false;
  ta.addEventListener("input", () => { e.text = ta.value; save(); });
  page.append(ta, accentBar());
  const foot = el("div", "foot");
  const copy = el("button", "ghostbtn claude", SPARK); copy.title = "Copia per Claude: copy this page to paste into Claude for corrections";
  copy.setAttribute("aria-label", "Copia per Claude");
  copy.onclick = () => copyForClaude(e);
  const share = el("button", "ghostbtn share" + (e.shared ? " on" : ""), e.shared ? "✠ Condivisa" : "Condividi");
  share.title = "Mark this page to include in your public shared notes";
  share.onclick = () => { e.shared = !e.shared; saveNow(); share.classList.toggle("on", e.shared); share.textContent = e.shared ? "✠ Condivisa" : "Condividi"; toast(e.shared ? "Pagina condivisa (will be shared)" : "Pagina privata (private)"); };
  foot.append(copy, el("span", "folio", roman(2 * s - 1)), share);
  page.append(foot);
}

function fillRight(page, s) {
  page.innerHTML = ""; page.className = "page right";
  if (s === 0) {
    page.append(el("div", "rubric-h", "INDICE <small>· contents</small>"));
    const ul = el("ul", "toc");
    if (!book.entries.length) ul.append(el("li", "empty", "Il libro è ancora vuoto. Tocca «Oggi» per cominciare."));
    book.entries.forEach((e, i) => {
      const li = el("li");
      const d = parse(e.date);
      li.append(el("span", "d", `${roman(d.getDate())}·${roman(d.getMonth()+1)}`),
                el("span", "t", esc(e.text.trim().split("\n")[0] || e.prompt)),
                el("span", "n", roman(2 * (i + 1) - 1)));
      li.onclick = () => goTo(i + 1);
      ul.append(li);
    });
    page.append(ul, Object.assign(el("div", "foot"), { innerHTML: `<span></span><span class="folio">✠</span><span></span>` }));
    return;
  }
  const e = book.entries[s - 1];
  page.append(el("div", "rubric-h", "℟. CORREZIONI <small>· corrections</small>"));
  const c = el("textarea", "write corr"); c.placeholder = "Incolla qui le correzioni… (paste corrections here)"; c.value = e.corrections; c.spellcheck = false;
  c.addEventListener("input", () => { e.corrections = c.value; save(); });
  page.append(c, el("div", "rubric-h", "PAROLE NUOVE <small>· new words</small>"));
  const v = el("textarea", "write vocab"); v.placeholder = "grazia — grace"; v.value = e.vocab; v.spellcheck = false;
  v.addEventListener("input", () => { e.vocab = v.value; save(); });
  page.append(v);
  const foot = el("div", "foot"); foot.append(el("span"), el("span", "folio", roman(2 * s)), el("span"));
  page.append(foot);
}

/* Claude-style spark: rays of uneven length around a centre */
const SPARK = (() => {
  const L = [10, 7.5, 9.5, 8, 10, 7, 9.5, 8.5, 10, 7.5, 9, 8];
  const rays = L.map((len, i) => {
    const a = (i * 30 + (i % 2 ? 6 : -4)) * Math.PI / 180, r0 = 1.6;
    const p = (r) => `${(12 + Math.cos(a) * r).toFixed(2)} ${(12 + Math.sin(a) * r).toFixed(2)}`;
    return `<path d="M${p(r0)}L${p(len)}"/>`;
  }).join("");
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">${rays}</svg>`;
})();

/* ===== accent keys (like Duolingo) ===== */
const ACCENTS = ["à","á","è","é","ì","í","ò","ó","ù","ú"];
let lastField = null, upper = false;
document.addEventListener("focusin", ev => { if (ev.target.matches?.("textarea.write")) lastField = ev.target; });

function accentBar() {
  const bar = el("div", "accents");
  const shift = el("button", "key shift", "↓"); shift.title = "Maiuscole / minuscole (upper / lower case)";
  bar.append(shift);
  const keys = ACCENTS.map(ch => { const k = el("button", "key", upper ? ch.toUpperCase() : ch); k.dataset.ch = ch; bar.append(k); return k; });
  const paint = () => { shift.textContent = upper ? "↑" : "↓"; shift.classList.toggle("on", upper); keys.forEach(k => k.textContent = upper ? k.dataset.ch.toUpperCase() : k.dataset.ch); };
  paint();
  bar.addEventListener("mousedown", ev => ev.preventDefault());   // keep the cursor in the text
  bar.addEventListener("click", ev => {
    const b = ev.target.closest("button"); if (!b) return;
    if (b === shift) { upper = !upper; paint(); return; }
    const ta = lastField && document.body.contains(lastField) ? lastField : bar.previousElementSibling;
    const ch = upper ? b.dataset.ch.toUpperCase() : b.dataset.ch;
    ta.focus();
    ta.setRangeText(ch, ta.selectionStart, ta.selectionEnd, "end");
    ta.dispatchEvent(new Event("input"));
  });
  return bar;
}

function render() { fillLeft($("#leftPage"), spread); fillRight($("#rightPage"), spread); }

/* ===== page turning ===== */
const isMobile = () => matchMedia("(max-width: 820px), (orientation: portrait)").matches;
const ghost = (fn, s) => { const p = document.createElement("section"); fn(p, s); return p; };

function goTo(target) {
  const max = book.entries.length;
  target = Math.max(0, Math.min(max, target));
  if (target === spread || busy) return;
  const book$ = $("#book");
  if (isMobile()) { spread = target; book$.classList.remove("show-right"); updateSideBtn(); render(); return; }

  busy = true;
  const fwd = target > spread, leaf = $("#leaf"), from = spread;
  const lf = leaf.querySelector(".leaf-front"), lb = leaf.querySelector(".leaf-back");
  lf.innerHTML = ""; lb.innerHTML = "";
  if (fwd) {
    lf.append(ghost(fillRight, from)); lb.append(ghost(fillLeft, target));
    fillRight($("#rightPage"), target);
  } else {
    lf.append(ghost(fillLeft, from)); lb.append(ghost(fillRight, target));
    fillLeft($("#leftPage"), target);
  }
  leaf.className = "leaf " + (fwd ? "fwd" : "back");
  void leaf.offsetWidth;
  leaf.classList.add("go");
  spread = target;
  setTimeout(() => {
    if (fwd) fillLeft($("#leftPage"), target); else fillRight($("#rightPage"), target);
    leaf.className = "leaf"; busy = false;
  }, 780);
}

/* ===== open / close ===== */
function openBook(to) {
  const b = $("#book"), cover = $("#cover");
  spread = to; render();
  cover.classList.remove("gone");
  b.classList.remove("closed"); b.classList.add("open");
  document.body.classList.add("is-open");
  setTimeout(() => cover.classList.add("gone"), 900);
}
function closeBook() {
  const b = $("#book"), cover = $("#cover");
  saveNow();
  cover.classList.remove("gone");
  requestAnimationFrame(() => { b.classList.remove("open"); b.classList.add("closed", ); b.classList.remove("show-right"); });
  document.body.classList.remove("is-open");
}

/* ===== actions ===== */
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 2200); }

function copyForClaude(e) {
  const txt = `Liber Meditationum — ${italianDate(e.date)}\nPrompt: ${e.prompt}\n\n${e.text.trim() || "(vuoto)"}\n\nPlease correct my Italian, explain 1–2 grammar points, and give me a few new words.`;
  navigator.clipboard.writeText(txt).then(() => toast("Copiato! Paste it to Claude."), () => toast("Copy failed — select the text manually."));
}

function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exportBook() { saveNow(); download(`liber-meditationum-${isoToday()}.json`, JSON.stringify(book, null, 2), "application/json"); toast("Backup salvato"); }
function importBook(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const b = JSON.parse(r.result);
      if (!b || !Array.isArray(b.entries)) throw 0;
      if (!confirm(`Load this backup? It has ${b.entries.length} pages and will replace the book in this browser.`)) return;
      book = { owner: b.owner || "", entries: b.entries }; sortEntries(); saveNow(); spread = 0; render(); toast("Libro caricato");
    } catch { toast("That file isn't a Liber backup."); }
  };
  r.readAsText(file);
}
function exportShared() {
  saveNow();
  const list = book.entries.filter(e => e.shared);
  if (!list.length) { toast("No shared pages yet — tap «Condividi» on a page."); return; }
  for (const e of list) {
    const md = `---\ndate: ${e.date}\nprompt: "${e.prompt.replace(/"/g, '\\"')}"\n---\n\n# ${latinDate(e.date)}\n\n*${italianDate(e.date)}*\n\n**${e.prompt}**\n\n${e.text.trim()}\n` +
      (e.corrections.trim() ? `\n## Correzioni\n\n${e.corrections.trim()}\n` : "") +
      (e.vocab.trim() ? `\n## Parole nuove\n\n${e.vocab.trim()}\n` : "");
    download(`${e.date}.md`, md, "text/markdown");
  }
  toast(`${list.length} note scaricate (downloaded)`);
}
function updateSideBtn() { $("#sideBtn").textContent = $("#book").classList.contains("show-right") ? "Riflessione" : (spread === 0 ? "Indice" : "Correzioni"); }

$("#cover").addEventListener("click", () => openBook(ensureToday()));
$("#toolbar").addEventListener("click", ev => {
  const act = ev.target.closest("button")?.dataset.act; if (!act) return;
  ({
    close: closeBook,
    index: () => goTo(0),
    prev: () => goTo(spread - 1),
    next: () => spread >= book.entries.length ? toast("Fine del libro. Tocca «Oggi».") : goTo(spread + 1),
    today: () => { const t = ensureToday(); if (t === spread) { render(); return; } goTo(t); },
    mobileSide: () => { $("#book").classList.toggle("show-right"); updateSideBtn(); },
    export: exportBook,
    import: () => $("#importFile").click(),
    shared: exportShared,
  })[act]?.();
});
$("#importFile").addEventListener("change", ev => { if (ev.target.files[0]) importBook(ev.target.files[0]); ev.target.value = ""; });
document.addEventListener("keydown", ev => {
  if (!document.body.classList.contains("is-open") || /TEXTAREA|INPUT/.test(document.activeElement.tagName)) return;
  if (ev.key === "ArrowRight") goTo(spread + 1);
  if (ev.key === "ArrowLeft") goTo(spread - 1);
});
window.addEventListener("beforeunload", saveNow);
$("#coverYear").textContent = "A·D· " + roman(new Date().getFullYear());

if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js");
