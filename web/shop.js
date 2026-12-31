// Каталог плитками: картинка, китайский запрос одной кнопкой, отметка «куплено», карточка с подробностями.
{
  "use strict";
  const { F, $, esc, n, many, icon, calm, store, goods, good, say, enter, grow, ease, hooks } = window.Ferma;
  const OK = '<path d="M5 12.5 10 17.5 19.5 7"/>', X = '<path d="M6 6 18 18M18 6 6 18"/>', NOTE = '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>', SEEDS = F.shop.length;
  const groups = [...F.shop.map(g => ({ t: g.title, s: g.short, note: g.note || "" })), { t: "Семена для огорода", s: "Семена", note: "Количество с запасом на один сезон. Берите продавца с фитосанитарным сертификатом (植物检疫证书): без него посылку могут задержать. Картофель семенами (土豆种子) не заказывайте." }];
  const th = x => n(Math.round(x / 1000)), price = x => x.cny ? `≈ ${n(x.cny[0])}–${n(x.cny[1])} ¥` : x.kzt ? (x.kzt[1] < 5000 ? `≈ ${n(x.kzt[0])}–${n(x.kzt[1])} ₸` : `≈ ${th(x.kzt[0])}–${th(x.kzt[1])} тыс. ₸`) : "";
  const near = x => groups[x.g].s === "На месте", asks = x => near(x) ? [x.find] : x.q, said = x => near(x) ? "Скопировано. Вставьте в поиск Kaspi, OLX или Satu." : "Скопировано. Вставьте в поиск Pinduoduo.";
  const copies = (x, long) => asks(x).map((q, i, L) => `<button class="copy" type="button" data-copy="${esc(q)}" data-said="${said(x)}"><span>${L.length > 1 ? (long ? `Копировать запрос ${i + 1}` : `Запрос ${i + 1}`) : long ? "Копировать запрос" : "Копировать"}</span></button>`).join("");
  const tile = x => `<li class="tile" id="buy-${x.id}" data-id="${x.id}"><button class="pic" type="button" data-open="${x.id}" tabindex="-1" aria-hidden="true"><img src="goods/${x.id}.webp" width="440" height="440" alt="" loading="lazy" decoding="async"></button><h3><button type="button" data-open="${x.id}">${esc(x.name.replace("Семена: ", "").replace(/^./, c => c.toUpperCase()))}</button></h3><p class="qty">${esc(x.qty)}${price(x) ? `<br><b>${price(x)}</b>` : ""}</p><p class="q src-text"${near(x) ? "" : ' lang="zh-CN"'}>${asks(x).map(esc).join("<br>")}</p><div class="cp">${copies(x)}</div><button class="got" type="button" aria-pressed="false" data-got="${x.id}" aria-label="Куплено: ${esc(x.name)}">${icon(OK, 20)}Куплено</button></li>`;
  $("shop").innerHTML = groups.map((g, i) => `<section class="grp" data-g="${i}"><h2>${esc(g.t)}</h2>${g.note ? `<p class="note">${esc(g.note)}</p>` : ""}<ul class="tiles">${goods.filter(x => x.g === i).map(tile).join("")}</ul></section>`).join("");

  // ---------- Счёт и деньги ----------
  const B = F.budget, rub = B.cny.map(x => x * B.rate), cargo = B.cargo.map(x => x * B.kg * B.usd), sum = [0, 1].map(i => rub[i] + cargo[i] + B.home[i]), top = Math.ceil(sum[1] / 1e5) * 1e5;
  $("money").innerHTML = [[`Товары из Китая: ${n(B.cny[0])}–${n(B.cny[1])} ¥`, rub], [`Доставка карго, ${n(B.kg)} кг`, cargo], ["Местные покупки: трубы, клубни, удобрения", B.home], ["Всего", sum]].map(([t, v], i) => `<li${i === 3 ? ' class="all"' : ""}><span>${t}</span><b>${th(v[0])}–${th(v[1])} тыс. ₸</b><i style="margin-left:${v[0] / top * 100}%;width:${(v[1] - v[0]) / top * 100}%"></i></li>`).join("");
  $("moneysum").textContent = `Всё вместе примерно ${th(sum[0])}–${th(sum[1])} тыс. ₸`;
  $("money").closest("details").addEventListener("toggle", e => { if (e.target.open && !calm) grow($("money").querySelectorAll("i"), "X", 70); });
  const count = () => {
    const k = goods.filter(x => store.is(x.id)).length; $("bought").textContent = k; $("boughtof").textContent = ` из ${goods.length}`; $("pipe").style.setProperty("--k", k / goods.length); $("pipe").setAttribute("aria-valuemax", goods.length); $("pipe").setAttribute("aria-valuenow", k);
    document.querySelectorAll("#chips [data-g]").forEach(b => { const g = b.dataset.g, L = g === "all" ? goods : g === "left" ? goods.filter(x => !store.is(x.id)) : goods.filter(x => x.g === +g); b.querySelector("small").textContent = g === "all" || g === "left" ? L.length : `${L.filter(x => store.is(x.id)).length}/${L.length}`; });
    const next = goods.find(x => !store.is(x.id)); $("nextbuy").innerHTML = next ? `Дальше: <a href="#buy-${next.id}">${esc(next.name)}</a>` : "Куплено всё из списка."; const m = document.querySelector('.tabs a[data-v="buy"] small'); if (m) m.textContent = k ? `${k}/${goods.length}` : "";
  };
  const paint = (id, fresh) => {
    const li = $("buy-" + id); if (!li) return; const on = store.is(id), b = li.querySelector(".got"); li.classList.toggle("done", on); b.setAttribute("aria-pressed", on);
    if (fresh && on && !calm) { li.querySelector("img").animate([{ transform: "none" }, { transform: "scale(.86) rotate(-3deg)" }, { transform: "scale(1.05) rotate(1.5deg)" }, { transform: "none" }], { duration: 520, easing: "ease-out" }); b.querySelector("path").animate([{ strokeDasharray: 24, strokeDashoffset: 24 }, { strokeDasharray: 24, strokeDashoffset: 0 }], { duration: 380, easing: "ease-out" }); }
    if (sheet.open && sheet.dataset.id === id) sheet.querySelector(".got").setAttribute("aria-pressed", on);
  };
  const flip = id => { const on = !store.is(id); store.mark(id, on); if (on && filter === "left") say(`Куплено: ${good[id].name}`, () => store.mark(id, false)); };

  // ---------- Отбор ----------
  let filter = "all", text = "";
  $("chips").innerHTML = [["all", "Все"], ["left", "Осталось"], ...groups.map((g, i) => [i, g.s])].map(([g, t]) => `<button type="button" data-g="${g}">${esc(t)} <small></small></button>`).join("");
  const sift = () => {
    const w = text.trim().toLowerCase(); let k = 0;
    for (const x of goods) { const ok = (filter === "all" || (filter === "left" ? !store.is(x.id) : x.g === +filter)) && (!w || [x.name, x.look, x.find, groups[x.g].t, ...(x.q || [])].join(" ").toLowerCase().includes(w)); $("buy-" + x.id).hidden = !ok; k += ok; }
    document.querySelectorAll(".grp").forEach(s => { s.hidden = !s.querySelector(".tile:not([hidden])"); });
    document.querySelectorAll("#chips button").forEach(b => b.setAttribute("aria-pressed", b.dataset.g === String(filter))); $("nogoods").hidden = k > 0; $("nogoods").textContent = filter === "left" && !w ? "Всё куплено." : `По слову «${text.trim()}» ничего нет. Попробуйте «шланг», «датчик» или название культуры.`;
  };
  $("chips").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; filter = b.dataset.g; sift(); const bar = $("bar"), y = $("shop").getBoundingClientRect().top + scrollY - bar.offsetHeight - 12; if (scrollY > y) scrollTo({ top: y, behavior: "auto" }); if (!calm) document.querySelectorAll(".tile:not([hidden])").forEach((t, i) => i < 12 && t.animate([{ transform: "translateY(26px)" }, { transform: "none" }], { duration: 420, delay: i * 26, easing: ease, fill: "backwards" })); b.scrollIntoView({ block: "nearest", inline: "center", behavior: calm ? "auto" : "smooth" }); });
  $("find").addEventListener("input", () => { text = $("find").value; if (text && filter !== "left") filter = "all"; sift(); });

  // ---------- Карточка товара ----------
  const sheet = $("sheet");
  const memo = id => store.notes(id).map(x => `<li><p>${esc(x.x)}</p><button type="button" data-drop="${x.id}" aria-label="Удалить заметку">${icon(X, 20)}</button></li>`).join("");
  const open = id => {
    const x = good[id], i = goods.indexOf(x), zh = !near(x); sheet.dataset.id = id;
    sheet.innerHTML = `<div class="sh"><div class="pic"><img src="goods/${id}.webp" width="440" height="440" alt="Рисунок: ${esc(x.name)}"></div><div class="in"><h2 id="sheet-t">${esc(x.name)}</h2><p class="qty"><b>${esc(x.qty)}</b>${price(x) ? `, ${price(x)}` : ""}</p><p>${esc(x.look.replace(/^./, c => c.toUpperCase()))}.</p>
      <div class="say"><h3>${zh ? "Запрос для Pinduoduo" : "Искать рядом: Kaspi, OLX, Satu"}</h3>${asks(x).map((q, k, L) => `<div><p class="src-text"${zh ? ' lang="zh-CN"' : ""}>${esc(q)}</p><button class="copy" type="button" data-copy="${esc(q)}" data-said="${said(x)}"><span>Копировать${L.length > 1 ? " " + (k + 1) : ""}</span></button></div>`).join("")}</div>
      ${x.ask ? `<div class="say"><h3>Вопрос продавцу</h3><div><p class="src-text" lang="zh-CN">${esc(x.ask[0])}</p><p class="tr">${esc(x.ask[1])}</p><button class="copy ask" type="button" data-copy="${esc(x.ask[0])}" data-said="Скопировано. Вставьте в чат магазина."><span>Копировать вопрос</span></button></div></div>` : ""}
      ${near(x) && x.q ? `<div class="say"><h3>Если всё же заказывать в Китае</h3><div><p class="src-text" lang="zh-CN">${esc(x.q[0])}</p><button class="copy ask" type="button" data-copy="${esc(x.q[0])}"><span>Копировать</span></button></div></div>` : ""}
      <button class="got" type="button" aria-pressed="${store.is(id)}" data-got="${id}">${icon(OK, 20)}Куплено</button>
      <div class="say"><h3><label for="memo">Заметка: цена, магазин, номер заказа</label></h3><ul class="memo">${memo(id)}</ul><textarea id="memo" rows="2" maxlength="2000"></textarea><button class="copy ask" type="button" id="memo-add"><span>Сохранить заметку</span></button></div>
      <p class="sm">Картинка – рисунок, а не фото продавца. Цена – мой ориентир, на площадке не проверялась.</p></div></div>
      <div class="ft"><button type="button" data-open="${goods[(i + goods.length - 1) % goods.length].id}">Назад</button><button type="button" id="sheet-x">Закрыть</button><button type="button" data-open="${goods[(i + 1) % goods.length].id}">Дальше</button></div>`;
    sheet.setAttribute("aria-labelledby", "sheet-t"); const d = store.local.get("ferma-memo", null); if (d && d.id === id) $("memo").value = d.x; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; sheet.querySelector(".sh").scrollTop = 0;
    if (!calm) sheet.querySelector(".pic img").animate([{ transform: "translateY(18px) scale(.9)" }, { transform: "none" }], { duration: 520, easing: ease });
  };
  store.local = window.Ferma.local;
  const back = id => { const b = document.querySelector(`#buy-${id} h3 button`); if (b) b.focus({ preventScroll: true }); };
  sheet.addEventListener("click", e => {
    if (e.target === sheet || e.target.closest("#sheet-x")) { sheet.close(); return back(sheet.dataset.id); }
    const d = e.target.closest("[data-drop]"), id = sheet.dataset.id; if (d) { const v = store.dropNote(d.dataset.drop); say("Заметка удалена", () => store.backNote(d.dataset.drop, v)); }
    if (e.target.closest("#memo-add")) { const v = $("memo").value.trim(); if (!v) return $("memo").focus(); store.addNote(v, id); $("memo").value = ""; store.local.set("ferma-memo", null); say("Заметка сохранена"); }
  });
  sheet.addEventListener("input", e => { if (e.target.id === "memo") store.local.set("ferma-memo", { id: sheet.dataset.id, x: e.target.value }); });
  document.addEventListener("click", e => { const o = e.target.closest("[data-open]"), g = e.target.closest("[data-got]"); if (o) open(o.dataset.open); else if (g) flip(g.dataset.got); });

  store.on((kind, id) => { if (kind === "marks" && good[id]) { paint(id, true); count(); if (filter === "left") sift(); } if (kind === "notes" && sheet.open) { const m = sheet.querySelector(".memo"); if (m) m.innerHTML = memo(sheet.dataset.id); } });
  for (const x of goods) paint(x.id); count(); sift();
  $("shop").querySelectorAll(".tiles").forEach(u => enter(u, () => [...u.children].slice(0, 8).forEach((t, i) => t.animate([{ transform: "translateY(34px)" }, { transform: "none" }], { duration: 560, delay: i * 45, easing: ease, fill: "backwards" }))));
  hooks.buy = { reveal: el => { if (el.hidden) { filter = "all"; text = $("find").value = ""; sift(); } } };
}
