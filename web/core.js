// Общее для всех разделов: числа и даты, копирование, хранение отметок и заметок, переходы.
window.Ferma = (() => {
  "use strict";
  const F = window.FARM, $ = id => document.getElementById(id), calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const n = (x, d = 0) => x.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });
  const hm = m => { m = Math.round(m); return m < 60 ? `${m} мин` : `${Math.floor(m / 60)} ч${m % 60 ? ` ${m % 60} мин` : ""}`; };
  const clock = h => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; };
  const deg = x => (Math.round(x) > 0 ? "+" : Math.round(x) < 0 ? "−" : "") + Math.abs(Math.round(x)) + "°";
  const date = d => new Date(d + "T00:00:00Z").toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" });
  const span = (a, b) => { const [x, m] = date(a).split(" "), [y, k] = date(b).split(" "); return m === k ? `${x}–${y} ${k}` : `${x} ${m} – ${y} ${k}`; };
  const cl = (x, a, b) => Math.max(a, Math.min(b, x)), cap = s => s[0].toUpperCase() + s.slice(1), many = (k, a, b, c) => { const d = k % 10, e = k % 100; return d === 1 && e !== 11 ? a : d > 1 && d < 5 && (e < 12 || e > 14) ? b : c; };
  const press = (box, key, v) => box.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset[key] === String(v)));
  const icon = (p, s = 24) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;

  // ---------- Хранение: сначала браузер, потом база сайта, если она доступна ----------
  const KEY = "ferma-2", read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const goods = [...F.shop.flatMap((g, i) => g.items.map(x => Object.assign({ g: i }, x))), ...F.seeds.map(x => Object.assign({ g: F.shop.length, seed: 1 }, x, { name: "Семена: " + x.name.toLowerCase(), ask: F.seed_ask }))], good = Object.fromEntries(goods.map(x => [x.id, x]));
  // Отметки прошлой версии сайта хранились по названиям товаров
  const old = () => {
    const s = { marks: {}, notes: {}, meas: {}, dirty: {} }, got = read("ferma-got", []), by = Object.fromEntries(goods.map(x => [x.name, x.id])), t = Date.now();
    if (Array.isArray(got)) for (const x of got) if (by[x]) { s.marks[by[x]] = { on: 1, t }; s.dirty["marks/" + by[x]] = 1; }
    return s;
  };
  const S = Object.assign({ marks: {}, notes: {}, meas: {}, dirty: {} }, read(KEY, null) || old()), subs = [];
  let place = "device", db = null, busy = false, again = 0;
  const save = () => { if (!write(KEY, S) && place === "device") place = "none"; }, tell = (kind, id) => { for (const f of subs) f(kind, id); };
  const touch = (kind, id, v) => { v.t = Math.max(Date.now(), ((S[kind][id] || {}).t || 0) + 1); S[kind][id] = v; S.dirty[kind + "/" + id] = 1; save(); tell(kind, id); clearTimeout(again); again = setTimeout(flush, 250); };
  // Запись в базу по одной, повтор при сбое связи; что не ушло, останется в очереди до следующего раза
  const flush = async (left = 3) => {
    if (!db || busy) return; busy = true;
    try {
      for (const key of Object.keys(S.dirty)) {
        const [kind, id] = key.split("/"), v = S[kind][id]; if (!v) { delete S.dirty[key]; continue; }
        await db.doc(key).set(JSON.parse(JSON.stringify(v))); if (S[kind][id] === v) delete S.dirty[key]; save();
      }
      place = "account"; tell("place");
    } catch (e) {
      if (/invalid_argument|quota_exceeded|revoked|not_granted|capability/.test(e && e.code)) { db = null; place = "device"; tell("place"); }
      else { place = "wait"; tell("place"); if (left > 0) again = setTimeout(() => flush(left - 1), 4000 + Math.random() * 3000); }
    }
    busy = false; if (db && place === "account" && Object.keys(S.dirty).length) flush();
  };
  const take = (kind, id, v) => { const m = S[kind][id]; if (!v || typeof v.t !== "number" || (m && m.t >= v.t)) return false; S[kind][id] = Object.assign({}, v); delete S.dirty[kind + "/" + id]; return true; };
  (async () => {
    let d = null; try { d = window.claude && window.claude.use ? await window.claude.use("db") : null; } catch (e) { d = null; }
    if (!d) return; db = d; let seen = 0; const wait = setTimeout(() => { if (!seen) { place = "wait"; tell("place"); } }, 10000);
    for (const kind of ["marks", "notes", "meas"]) db.collection(kind).onSnapshot(snap => {
      const ch = snap.docChanges().filter(c => c.type !== "removed" && take(kind, c.doc.id, c.doc.data())).map(c => c.doc.id);
      if (ch.length) { save(); for (const id of ch) tell(kind, id); }
      if (!snap.metadata.fromCache && ++seen === 1) { clearTimeout(wait); place = "account"; tell("place"); flush(); }
    }, () => { place = "device"; db = null; clearTimeout(wait); tell("place"); });
  })();
  addEventListener("online", () => flush());
  addEventListener("storage", e => { if (e.key !== KEY || !e.newValue) return; let v; try { v = JSON.parse(e.newValue); } catch (x) { return; } for (const kind of ["marks", "notes", "meas"]) for (const id in v[kind] || {}) if (take(kind, id, v[kind][id])) tell(kind, id); });
  const store = {
    on: f => { subs.push(f); }, get place() { return place; },
    is: id => !!(S.marks[id] && S.marks[id].on), mark: (id, on) => touch("marks", id, { on: on ? 1 : 0 }), when: id => (S.marks[id] || {}).t,
    meas: k => (S.meas.all || {})[k], setMeas: (k, v) => { const m = Object.assign({}, S.meas.all); if (v === null) delete m[k]; else m[k] = v; touch("meas", "all", m); },
    notes: ref => Object.entries(S.notes).filter(([, x]) => !x.del && (ref === undefined || x.ref === ref)).map(([id, x]) => Object.assign({ id }, x)).sort((a, b) => b.c - a.c),
    addNote: (x, ref) => { const id = "n" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), v = { x, c: Date.now() }; if (ref) v.ref = ref; touch("notes", id, v); return id; },
    editNote: (id, x) => { const v = Object.assign({}, S.notes[id], { x }); touch("notes", id, v); },
    dropNote: id => { const v = S.notes[id]; touch("notes", id, { del: 1, c: v.c }); return v; }, backNote: (id, v) => touch("notes", id, Object.assign({}, v)),
  };
  const local = { get: read, set: write };

  // ---------- Копирование ----------
  const toClip = async text => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* запрещено или открыто с диска: пробуем старый способ */ }
    const t = document.createElement("textarea"); t.value = text; t.readOnly = true; t.style.cssText = "position:fixed;left:0;top:0;width:2em;height:2em;opacity:0;font-size:16px"; document.body.append(t); const f = document.activeElement; t.focus({ preventScroll: true }); t.setSelectionRange(0, text.length);
    let ok = false; try { ok = document.execCommand("copy"); } catch (e) { ok = false; } t.remove(); if (f && f.focus) f.focus({ preventScroll: true }); return ok;
  };
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-copy]"); if (!b) return; const u = b.querySelector("span") || b, was = b.dataset.was || (b.dataset.was = u.textContent), ok = await toClip(b.dataset.copy);
    if (!ok) { const src = b.parentElement.querySelector("[lang^=zh],.src-text"); if (src) { const r = document.createRange(), s = getSelection(); r.selectNodeContents(src); s.removeAllRanges(); s.addRange(r); } }
    u.textContent = ok ? "Скопировано" : "Выделено, скопируйте"; b.classList.remove("wet"); void b.offsetWidth; b.classList.toggle("wet", ok); clearTimeout(b.back); b.back = setTimeout(() => { u.textContent = was; b.classList.remove("wet"); }, 2200);
    if (ok) say(b.dataset.said || "Скопировано. Вставьте в поиск Pinduoduo.");
  });

  // ---------- Сообщение внизу, с отменой ----------
  let hush = 0;
  const say = (text, undo) => {
    const t = $("toast"); t.replaceChildren(Object.assign(document.createElement("span"), { textContent: text }));
    if (undo) { const b = Object.assign(document.createElement("button"), { type: "button", textContent: "Отменить" }); b.onclick = () => { t.classList.remove("on"); undo(); }; t.append(b); }
    t.classList.add("on"); clearTimeout(hush); hush = setTimeout(() => t.classList.remove("on"), undo ? 7000 : 2600);
  };

  // ---------- Движение ----------
  const ease = "cubic-bezier(.2,.8,.2,1)";
  // Заголовок всходит по буквам, как надпись на небе
  const split = h => { if (h.dataset.cut) return; h.dataset.cut = 1; const s = h.textContent; h.setAttribute("aria-label", s); h.setAttribute("role", h.getAttribute("role") || "heading"); h.setAttribute("aria-level", h.tagName[1]); h.replaceChildren(...s.split(" ").flatMap((w, i) => { const o = document.createElement("span"); o.className = "w"; o.setAttribute("aria-hidden", "true"); for (const ch of w) { const l = document.createElement("i"); l.textContent = ch; o.append(l); } return i ? [" ", o] : [o]; })); };
  const sprout = h => { if (calm || !h.animate) return; split(h); [...h.querySelectorAll("i")].forEach((l, i) => l.animate([{ transform: "translateY(105%) scaleY(.4)" }, { transform: "translateY(-6%) scaleY(1.05)", offset: 0.7 }, { transform: "none" }], { duration: 620, delay: Math.min(i * 16, 560), easing: ease, fill: "backwards" })); };
  // Содержимое готово сразу, а при первом появлении на экране один раз оживает
  const seen = new IntersectionObserver(L => L.forEach(x => { if (x.isIntersecting && x.target.live) { const f = x.target.live; x.target.live = null; seen.unobserve(x.target); f(x.target); } }), { rootMargin: "0px 0px -12% 0px" });
  const enter = (el, f) => { if (calm || !el.animate) return; el.live = f; seen.observe(el); };
  const grow = (list, axis = "X", step = 28) => [...list].forEach((b, i) => b.animate([{ transform: `scale${axis}(0)` }, { transform: `scale${axis}(1)` }], { duration: 700, delay: i * step, easing: ease, fill: "backwards" }));

  // ---------- Разделы ----------
  const views = ["farm", "data", "buy", "build", "notes"], hooks = {}, tops = {}; let view = "";
  const show = () => {
    const h = location.hash.slice(1), v = views.find(x => h === x || h.startsWith(x + "-")) || "farm", was = view, sub = h !== v && document.getElementById(h);
    if (was && was !== v) tops[was] = scrollY;
    view = v; document.documentElement.dataset.view = v; for (const x of views) $("v-" + x).hidden = x !== v;
    document.querySelectorAll(".tabs a").forEach(a => a.dataset.v === v ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
    if (was !== v) { scrollTo(0, sub ? 0 : was ? tops[v] || 0 : scrollY); if (was && hooks[was] && hooks[was].leave) hooks[was].leave(); if (hooks[v] && hooks[v].enter) hooks[v].enter(); const t = $("v-" + v).querySelector("h1.big"); if (t && !(tops[v] > 200) && !sub) sprout(t); }
    if (sub) { const go = () => { sub.scrollIntoView({ block: "start", behavior: was === v && !calm ? "smooth" : "auto" }); sub.classList.remove("lit"); void sub.offsetWidth; sub.classList.add("lit"); }; if (hooks[v] && hooks[v].reveal) hooks[v].reveal(sub); requestAnimationFrame(go); }
  };
  document.addEventListener("click", e => { const a = e.target.closest('a[href^="#"]'); if (a && a.getAttribute("href") === location.hash) { const v = a.getAttribute("href").slice(1); if (views.includes(v)) { e.preventDefault(); scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); } else { e.preventDefault(); show(); } } });
  const start = () => { addEventListener("hashchange", show); show(); };

  return { F, $, esc, n, hm, clock, deg, date, span, cl, cap, many, press, icon, calm, store, local, goods, good, toClip, say, sprout, split, enter, grow, ease, hooks, start, get view() { return view; } };
})();
