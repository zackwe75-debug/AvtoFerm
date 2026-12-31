{
  "use strict";
  const F = window.FARM, W = F.water, M = F.sim, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const n = (x, d = 0) => x.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });
  const hm = m => { m = Math.round(m); return m < 60 ? `${m} мин` : `${Math.floor(m / 60)} ч${m % 60 ? ` ${m % 60} мин` : ""}`; };
  const clock = h => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; };
  const deg = x => (Math.round(x) > 0 ? "+" : Math.round(x) < 0 ? "−" : "") + Math.abs(Math.round(x)) + "°";
  const date = d => new Date(d + "T00:00:00Z").toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" });
  const span = (a, b) => { const [x, m] = date(a).split(" "), [y, k] = date(b).split(" "); return m === k ? `${x}–${y} ${k}` : `${x} ${m} – ${y} ${k}`; };
  const cl = (x, a, b) => Math.max(a, Math.min(b, x)), cap = s => s[0].toUpperCase() + s.slice(1);
  const keep = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* хранилище закрыто */ } } };
  const press = (box, key, v) => box.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset[key] === String(v)));
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const fig = rows => `<dl class="fig">${rows.map(r => `<dt class="num">${r[0]}</dt><dd>${r[1]}</dd>`).join("")}</dl>`;
  const LPM = Math.ceil(W.q * 1000 / 60), NEED = W.q * 1000 / 60, crop = name => M.crops.find(c => c.name === name);
  let ec = cl(+keep.get("ferma-ec", W.ec) || W.ec, 0.3, 6), start = keep.get("ferma-start", 6) === 9 ? 9 : 6;

  $("sub").textContent = `Огород ${n(F.mini.area)} м² поливается из баков, картофель ${n(F.field.area)} м² прямо от насоса. Модель в масштабе, с 15 апреля по 30 сентября.`;

  // ---------- Прогноз ----------
  const pot = crop("Картофель ранний"), P = M.potato;
  $("fch").textContent = `Прогноз на 2027: картофель сажать ${span(...pot.when)}`;
  $("fcfig").innerHTML = fig([
    [date(M.last).replace(" мая", ".05"), `последний заморозок весной. В одном сезоне из десяти он позже ${date(M.last90)}`],
    [date(M.first).replace(" сентября", ".09"), `первый заморозок осенью. В одном сезоне из десяти раньше ${date(M.first10)}`],
    [n(P.hot[1]), `дней жарче +30 °C, пока растут клубни: от ${n(P.hot[0])} до ${n(P.hot[2])}`],
    [n(P.dry[1]), `дней подряд почти без дождя: от ${n(P.dry[0])} до ${n(P.dry[2])}`]]);
  const july = M.decades.find(x => x.m === 7 && x.k === 0), sw = july.day[1] - july.night[1];
  $("swing").textContent = `В июле днём около ${deg(july.day[1])}, ночью ${deg(july.night[1])}: разница ${n(sw)} градусов за сутки. Картофелю это на пользу, клубни растут в прохладе. Томату, огурцу и перцу нужна плёнка. Мотор поднимает её при +25 °C, опускает при +17 °C и держит закрытой, если ночью обещают +3 °C и ниже.`;
  const mon = ["", "", "", "", "апреля", "мая", "июня", "июля", "августа", "сентября"], short = ["", "", "", "", "апр", "мая", "июн", "июл", "авг", "сен"], ends = [0, 0, 0, 0, 30, 31, 30, 31, 31, 30];
  const X = t => (t + 5) / 40 * 100, days = x => ["1–10", "11–20", `21–${ends[x.m]}`][x.k];
  const tick = [0, 10, 20, 30];
  $("fc").innerHTML = `<div class="hd"><span>Дни</span><span class="axis"><svg>${tick.map(t => `<text x="${X(t)}%" y="13" text-anchor="middle" font-size="13" fill="currentColor">${deg(t) || 0}</text>`).join("")}</svg></span><span class="r">замо-<br>розок</span><span class="r">дождь,<br>мм</span></div>` +
    M.decades.map((x, i) => `<button type="button" data-i="${i}" aria-pressed="false"><span>${days(x)} ${short[x.m]}</span><svg aria-hidden="true">${tick.map(t => `<line x1="${X(t)}%" x2="${X(t)}%" y1="-6" y2="28" stroke="var(--line)" stroke-width="${t ? 1 : 2}"/>`).join("")}${[["night", "--night", 13], ["day", "--day", 3]].map(([k, c, y]) => `<rect x="${X(x[k][0])}%" width="${X(x[k][2]) - X(x[k][0])}%" y="${y}" height="7" rx="3.5" fill="var(${c})" opacity=".45"/><rect x="calc(${X(x[k][1])}% - 2px)" width="4" y="${y - 2}" height="11" rx="2" fill="var(${c})"/>`).join("")}</svg><span class="r">${Math.round(x.frost * 100)}%</span><span class="r">${n(x.rain[1])}</span></button>`).join("");
  const showDec = i => { const x = M.decades[i]; press($("fc"), "i", i); $("fcd").textContent = `${days(x)} ${mon[x.m]}: ночью ${deg(x.night[1])} (от ${deg(x.night[0])} до ${deg(x.night[2])}), днём ${deg(x.day[1])} (от ${deg(x.day[0])} до ${deg(x.day[2])}). Самая холодная ночь ${deg(x.cold)}, дождя от ${n(x.rain[0])} до ${n(x.rain[2])} мм, земля на глубине 10 см ${deg(x.soil)}.`; };
  for (const ev of ["click", "pointerover", "focusin"]) $("fc").addEventListener(ev, e => { const b = e.target.closest("button"); if (b) showDec(+b.dataset.i); });
  showDec(2);
  const months = ["", "", "", "", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь"];
  $("proofp").textContent = `Каждый из ${M.years} сезонов сгенерирован день за днём: температура с инерцией, ночные минимумы, дожди сериями, прогрев земли, влага и соль в почве. В среднем они должны повторять климат Караганды, и повторяют. Без заморозков у модели выходит ${n(M.norm)} дней, по справочнику 111. Для 2027 года к норме добавлено ${n(M.warm, 1)} °C за потепление и 10% дождя весной за Эль-Ниньо.`;
  $("proof").innerHTML = `<tr><th>Месяц</th><th>Средняя, °C:<br>норма / модель</th><th>Ночь, °C:<br>норма / модель</th><th>Дождь, мм:<br>норма / модель</th></tr>` + M.proof.map(x => `<tr><td>${months[x[0]]}</td>${[1, 3, 5].map(i => `<td>${n(x[i], i < 5 ? 1 : 0)} / ${n(x[i + 1], i < 5 ? 1 : 0)}</td>`).join("")}</tr>`).join("");

  // ---------- Что сажать ----------
  const saltK = (c, e) => cl(1 - c.salt[1] / 100 * Math.max(0, c.ec5[0] + c.ec5[1] * e - c.salt[0]), 0, 1);
  const rate = (c, e) => { const k = saltK(c, e), q = c.q.map(x => x * k); return { a: q.reduce((s, x) => s + x, 0) / q.length, b: q.filter(x => x >= 0.6).length }; };
  const verdict = (r, c) => c.ripe < 0.4 || r.a < 0.65 || r.b < 7 ? ["Не стоит", "--bad"] : r.a >= 0.85 && r.b >= 9 ? ["Сажать", "--ok"] : ["Можно", "--mid"];
  const order = M.crops.slice().sort((a, b) => rate(b, W.ec).a - rate(a, W.ec).a);
  $("crops").innerHTML = order.map(c => `<li><b>${esc(c.name)}</b><span class="when">сажать ${span(...c.when)}<br><span class="mute">созревает в ${Math.round(c.ripe * 10)} сезонах из 10</span></span><span class="bar"><i></i><span></span></span><span class="v"></span></li>`).join("");
  const plants = F.field.plants, tonnes = (q, e) => { const L = P.plant, x = q * L.length - 0.5, i = cl(Math.floor(x), 0, L.length - 1), j = Math.min(L.length - 1, i + 1); return (L[i] + (L[j] - L[i]) * cl(x - i, 0, 1)) * plants / 1000 * saltK(pot, e); };
  const showSalt = () => {
    $("ecout").textContent = `${n(ec, 1)} мСм/см, это ≈ ${n(ec * 0.64, 1)} г соли на литр`;
    const bad = [];
    [...$("crops").children].forEach((li, i) => { const r = rate(order[i], ec), v = verdict(r, order[i]), [, , bar, w] = li.children; bar.children[0].style.width = r.a * 100 + "%"; bar.children[1].textContent = Math.round(r.a * 100) + "%"; w.textContent = v[0]; w.style.setProperty("--c", `var(${v[1]})`); if (v[0] === "Не стоит") bad.push(order[i].name.toLowerCase().replace(", под", " под").replace(", без", " без").replace("салат, укроп, кинза", "зелень")); });
    const k = rate(pot, ec).a, lo = tonnes(0.1, ec), hi = tonnes(0.9, ec), mid = tonnes(0.5, ec);
    $("saltsum").textContent = (k < 0.5 ? "На такой воде поле не окупится: её нужно разбавлять или искать другую. " : `За лето вода принесёт на поле около ${n(Math.round(W.total[0] * ec * 0.064) * 10)} кг соли. `) + (bad.length > 7 ? "Хорошо вырастут только немногие культуры, они вверху списка." : bad.length ? `Не стоит сажать: ${bad.join(", ")}.` : "Сажать можно всё.");
    $("potp").textContent = `Скорее всего около ${n(mid, 1)} т с поля. В восьми сезонах из десяти выйдет от ${n(lo, 1)} до ${n(hi, 1)} т, если посадить ранний сорт и вовремя поливать.`;
    // 20 точек: каждая - 5% вероятности
    const svg = $("dots"), w = svg.clientWidth || 600, H = 150, T = Array.from({ length: 20 }, (_, i) => tonnes((i + 0.5) / 20, ec)), a = 0, b = 3.2, sx = t => 12 + (t - a) / (b - a) * (w - 24), step = 0.2, r = Math.min(8.5, step / (b - a) * (w - 24) / 2 - 1), bins = {};
    let out = `<line x1="0" x2="${w}" y1="${H - 24}" y2="${H - 24}" stroke="var(--line)"/>`;
    for (let t = 0; t <= 3; t += 0.5) out += `<text x="${sx(t)}" y="${H - 6}" text-anchor="middle" font-size="13" fill="currentColor">${n(t, t % 1 ? 1 : 0)}${t === 3 ? " т" : ""}</text>`;
    T.forEach(t => { const k = Math.round(t / step), y = bins[k] = (bins[k] || 0) + 1; out += `<circle cx="${sx(k * step)}" cy="${H - 24 - (y - 0.5) * (2 * r + 2)}" r="${r}" fill="var(--water)"><title>${n(t, 1)} т</title></circle>`; });
    svg.setAttribute("viewBox", `0 0 ${w} ${H}`); svg.innerHTML = out; svg.setAttribute("aria-label", `Урожай картофеля: от ${n(lo, 1)} до ${n(hi, 1)} т в восьми сезонах из десяти`);
  };
  $("ec").value = ec; $("ec").addEventListener("input", () => { ec = +$("ec").value; keep.set("ferma-ec", ec); showSalt(); sim.poke(); });
  addEventListener("resize", () => showSalt());

  // ---------- Скважина ----------
  $("needh").textContent = `Хватит ли скважины: нужно ${LPM} литров в минуту`;
  $("needp").textContent = `В самый жаркий день картофель выпивает ${n(W.peak_pot, 1)} м³, огород ${n(W.peak_gar, 1)} м³. За сезон это около ${n(Math.round((W.total[0] + W.total[1]) / 10) * 10)} м³. Засеките ведро через час работы насоса: к этому времени вода в скважине просядет.`;
  const plan1 = h => { const m = W.minutes.slice(3).reduce((a, b) => a + b, 0) / 60, g = W.minutes[0] * 3 / 60, end = h + m, gs = Math.max(19, end); return { m, end, gs, ge: gs + g, fe: gs + g + W.peak_gar * 1000 / NEED / 60 + 0.05 }; };
  const showWell = () => {
    const s = +$("bucket").value, q = 600 / s, d = +$("deep").value, head = W.head + d, use = Math.min(q, 50), h = W.peak_pot * 1000 / 60 / (q >= NEED * 1.95 ? NEED * 2 : Math.min(NEED, use)), win = 22 - start - 1.2;
    $("bucketout").textContent = `${s} с, это ${n(q)} л/мин`; $("deepout").textContent = `${d} м, нужен напор ${n(head)} м`;
    $("verdict").textContent = (q >= NEED * 1.95 ? `Воды с запасом: можно поливать по две зоны сразу и закончить картофель за ${hm(h * 60)}.` : q >= NEED ? `Воды хватает: картофель поливается за ${hm(h * 60)}, четыре зоны по очереди.` : `Воды мало: поле нужно делить на ${Math.min(12, Math.ceil(4 * NEED / q))} зон вместо четырёх, полив займёт ${hm(h * 60)}.` + (h > win ? " За день не успеть: сажайте меньше картофеля или копите воду ещё в одном баке." : ""))
      + (head <= 48 ? " Насос из списка по напору подходит." : ` Насосу из списка напора может не хватить: на полной подаче у него 48 м. Берите модель от ${Math.ceil(head / 10) * 10} м.`);
  };
  $("bucket").value = keep.get("ferma-bucket", 28); $("deep").value = keep.get("ferma-deep", 12);
  for (const k of ["bucket", "deep"]) $(k).addEventListener("input", () => { keep.set("ferma-" + k, +$(k).value); showWell(); });

  const loss = d => n(W.hoses.find(x => x[0] === d)[1], 1), ev = h => { const e = W.even.find(x => x[0] === h); return n(Math.round(Math.max(1 - e[1], e[2] - 1) * 100)); };
  $("linep").textContent = `Плоский шланг 32 мм один раз кладут от скважины до верхнего края поля, ${n(F.hose ? W.hose_len : 0)} м. Дальше вода сама расходится по ${F.field.rows.length} рядам через капельную ленту, а четыре клапана включаются по очереди. Обычный шланг 19 мм съел бы ${loss(19)} м напора, 32 мм – ${loss(32)} м.`;
  $("tankp").textContent = `Насос сам доливает баки вечером, вода греется весь следующий день и к 19 часам прогревается примерно до ${deg(M.tank.july)}. Огороду нужно до ${n(W.peak_gar * 1000)} л в день, двух баков хватает на несколько дней.`;
  $("hillp").textContent = `При бугре или яме в 0,5 м растения получают воду с разницей ±${ev(0.5)}%, при метре ±${ev(1)}%, при двух метрах ±${ev(2)}%. Это в пределах нормы для капельного полива, ровнять поле не нужно. На самых высоких точках ставят воздушные клапаны.`;
  const gantt = () => {
    const p = plan1(start), pc = h => h / 24 * 100, bar = (a, b, t) => `<i style="left:${pc(a)}%;width:max(3px,${pc(b - a)}%)"></i><span style="${b > 15 ? `right:${100 - pc(a)}%` : `left:${pc(b)}%`}">${t}</span>`;
    $("gantt").innerHTML = `<div><span></span><div class="t h">${[0, 6, 12, 18, 24].map(h => `<span style="left:${pc(h)}%">${h}</span>`).join("")}</div></div>` + [["Картофель", start, p.end, `${start}:00–${clock(p.end)}`], ["Огород", p.gs, p.ge, `${clock(p.gs)}–${clock(p.ge)}`], ["Баки", p.ge, p.fe, `до ${clock(p.fe)}`]].map(r => `<div><span>${r[0]}</span><div class="t">${bar(r[1], r[2], r[3])}</div></div>`).join("");
    $("ganttp").textContent = `После 22:00 всё закрыто. В обычный день полив короче, в мае втрое. Не успел днём – зона, до которой не дошла очередь, завтра будет первой.`; press($("starts"), "h", start);
  };
  $("starts").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; start = +b.dataset.h; keep.set("ferma-start", start); gantt(); showWell(); sim.setStart(); });

  // ---------- Насос ----------
  $("pumpp").textContent = `Dayuan 90QJD3-48/13-0.75YF: 3 м³/ч на высоту 48 м, 220 В, 14,7 кг. Полю нужно ${n(W.q, 1)} м³/ч и ${n(W.head)} м плюс глубина до воды. Мощность с запасом, лишний напор снимает регулятор.`;
  $("pump").innerHTML = [
    ["Почему не сгниёт", "Корпус из стали 304. В солёной воде чугун и сталь 201 ржавеют за сезон-два. Если лаборатория найдёт в воде много хлоридов, берите сталь 316L."],
    ["Как не купить подделку", "Магазин с пометкой 官方旗舰店 (официальный) и правилом 假一赔十 (возврат в десять раз за подделку). Попросите фото шильдика. Дома капните на корпус проверочную жидкость: красный след – сталь 201."],
    ["Сначала измерьте скважину", "Внутренний диаметр от 100 мм, глубину до воды и до дна. Не проходит 90 мм – ищите модель 75QJD."],
    ["Весной опустить", "На стальном тросе, не на кабеле: на 3–5 м ниже воды и не ближе метра ко дну. Кабель притянуть к трубе хомутами через 2 м."],
    ["Осенью достать", "Отключить автомат, расстегнуть быстросъём, поднять за трос вдвоём. Прокачать ведро пресной воды, высушить, хранить стоя в тепле. Скважину закрыть крышкой."],
    ["Что его бережёт", "Тепловое реле на 5,5–8 А, диффавтомат и остановка, если вода не пошла за минуту: насухую он не поработает."],
  ].map(x => `<li><b>${x[0]}</b><span class="mute">${x[1]}</span></li>`).join("");

  // ---------- Удобрения ----------
  const fr = F.fert.rows, kg = fr.map(r => Math.ceil(r.field + r.garden)), money = k => Math.round(fr.reduce((s, r, i) => s + r.kzt[k] * kg[i], 0) / 1000) * 1000;
  $("fertp").textContent = `Четыре минеральных удобрения, всего ${n(kg.reduce((a, b) => a + b, 0))} кг примерно на ${n(money(0))}–${n(money(1))} ₸. Норма для поля: азот 120, фосфор 90, калий 120 кг на гектар, без анализа почвы это середина.`;
  const copy = q => q ? `<button class="copy" type="button" data-q="${esc(q)}"><span lang="zh">${esc(q)}</span><u>Копировать</u></button>` : "";
  $("fert").innerHTML = fr.map((r, i) => `<li><b>${esc(r.name)}</b><span class="n"><small>поле</small>${n(r.field, 1)} кг</span><span class="n"><small>огород</small>${r.garden ? n(r.garden, 1) + " кг" : "не нужен"}</span><span class="n"><small>цена, ₸/кг</small>${r.kzt[0]}–${r.kzt[1]}</span><span class="w">${esc(cap(r.when))}</span>${copy(r.q)}</li>`).join("");
  $("fertq").textContent = `Карбамид – единственное, что идёт через воду: раз в неделю ${n(Math.round(F.fert.urea_zone / 5) * 5)} г на каждую зону поля и ${n(Math.round(F.fert.urea_tank / 5) * 5)} г в баки. Берите удобрения дома: только доставка из Китая стоит ${n(F.budget.cargo[0] * F.budget.usd / 10) * 1}0–${n(F.budget.cargo[1] * F.budget.usd / 10) * 1}0 ₸ за килограмм, дороже самого мешка. С Pinduoduo есть смысл везти лёгкие пакеты: микроэлементы, монофосфат калия, сульфат магния.`;

  // ---------- Стройка, грядки, автоматика ----------
  $("build").innerHTML = F.build.map((s, i) => `<li><span class="num">${i + 1}</span><div><b>${esc(s.t)}</b> <span class="mute">${esc(s.time)}</span><p>${esc(s.do)}</p><p class="ok"><span class="mute">Готово, если:</span> ${esc(s.ok)}</p><button type="button" data-step="${i + 1}">Показать на модели</button></div></li>`).join("");
  const zt = ["Зона 1, у дома, под дугами", "Зона 2, середина", "Зона 3, дальний забор"];
  $("zones").innerHTML = zt.map((t, z) => `<div><h3>${t}</h3><p class="mute">от улицы к полю, до ${Math.round(W.minutes[z])} мин в день</p><ul class="beds">${F.mini.beds.filter(b => b.zone === z + 1).map(b =>
    `<li><i style="background:${esc(b.color)}"></i><b>${esc(b.name)}</b><em>≈ ${b.kg} кг</em><span>${esc(cap(b.sow))}. Рядов: ${b.rows}, шаг ${Math.round(b.step * 100)} см.</span></li>`).join("")}</ul></div>`).join("");
  $("flow").innerHTML = [
    ["С 6:00 картофель", `Четыре зоны по очереди, в июле по ${Math.round(W.minutes[3])} минут. Начало можно сдвинуть на 9:00 в телефоне.`],
    ["В 19:00 огород", "Маленький насос берёт тёплую воду из баков. Если она холоднее 16 °C, полив переносится на завтра, но не дольше чем на день."],
    ["После огорода баки", "Наполняются на завтра и сами останавливаются. В 22:00 всё закрыто."],
    ["Сначала проверяет землю", "Пять датчиков влажности: три в огороде, два в поле. Влажная зона пропускается. Замолчал датчик – зона поливается по норме."],
    ["Смотрит прогноз", "Обещают 8 мм дождя и больше – картофель ждёт, но не дольше двух дней. Холоднее +3 °C не поливает: вода в ленте может замёрзнуть."],
    ["Двигает плёнку", "Датчик под дугами поднимает бок в жару и закрывает на холодную ночь."],
    ["Следит за солью", "Те же датчики показывают солёность почвы. Растёт от недели к неделе – прибавьте запас воды на промывку."],
    ["Ловит прорывы и засоры", "Сравнивает расход с нормой зоны. Минуту не сходится – выключает насосы и пишет, где беда."],
  ].map(x => `<li><b>${x[0]}</b><span class="mute">${x[1]}</span></li>`).join("");

  // ---------- Покупки ----------
  let got = new Set(keep.get("ferma-got", [])), uid = 0;
  const item = it => {
    const id = "i" + uid++, price = it.cny ? `. ≈ ${it.cny[0]}–${it.cny[1]} ¥` : it.kzt ? `. ≈ ${n(it.kzt[0])}–${n(it.kzt[1])} ₸` : "";
    return `<li class="${got.has(it.name) ? "got" : ""}"><label for="${id}"><input id="${id}" type="checkbox" data-name="${esc(it.name)}" ${got.has(it.name) ? "checked" : ""} aria-label="Куплено: ${esc(it.name)}"></label><div class="row"><b>${esc(it.name)}</b><span class="qty">${esc(it.qty)}</span><span class="look">${esc(it.look)}${price}</span>${copy(it.q)}</div></li>`;
  };
  $("shop").innerHTML = F.shop.map(g => `<h3>${esc(g.title)}</h3>${g.note ? `<p class="note">${esc(g.note)}</p>` : ""}<ul>${g.items.map(item).join("")}</ul>`).join("");
  $("seeds").innerHTML = F.seeds.map(s => item(Object.assign({}, s, { name: "Семена: " + s.name.toLowerCase() }))).join("");
  const B = F.budget, k3 = x => n(Math.round(x / 1000)) + " тыс.", goods = B.cny.map(x => x * B.rate), cargo = B.cargo.map(x => x * B.kg * B.usd);
  $("budget").innerHTML = `<tr><th>Примерно</th><th>от</th><th>до</th></tr>` + [[`Товары из Китая, ${n(B.cny[0])}–${n(B.cny[1])} ¥`, goods], [`Доставка карго, ${n(B.kg)} кг`, cargo], ["Местные покупки: трубы, клубни, удобрения", B.home], ["<b>Всего, ₸</b>", [0, 1].map(i => goods[i] + cargo[i] + B.home[i])]].map((r, i) => `<tr><td>${r[0]}</td><td>${k3(r[1][0])}</td><td>${k3(r[1][1])}</td></tr>`).join("");
  $("tub").textContent = `${n(Math.ceil(F.field.seed_kg / 10) * 10)} кг`;
  document.addEventListener("change", e => {
    const k = e.target.dataset.name; if (!k) return;
    e.target.checked ? got.add(k) : got.delete(k);
    e.target.closest("li").classList.toggle("got", e.target.checked); keep.set("ferma-got", [...got]);
  });
  document.addEventListener("click", async e => {
    const b = e.target.closest(".copy"); if (!b) return;
    const u = b.querySelector("u");
    try { await navigator.clipboard.writeText(b.dataset.q); u.textContent = "Скопировано"; }
    catch (err) { const r = document.createRange(); r.selectNodeContents(b.querySelector("span")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); u.textContent = "Выделено, скопируйте"; }
    setTimeout(() => { u.textContent = "Копировать"; }, 1800);
  });
  $("steps").innerHTML = F.steps.map(s => `<li><span class="num">${esc(s.m)}</span><b>${esc(s.t)}</b><span class="mute">${esc(s.d)}</span></li>`).join("");
  $("check").innerHTML = [
    ["Скважина.", `Подача ${LPM} л/мин, внутренний диаметр трубы, глубина до воды и до дна.`],
    ["Вода.", "Прибор EC и лаборатория: полный солевой состав, хлориды, натрий, бор."],
    ["Место скважины и баков.", "На модели они стоят примерно. Баки должны быть на солнце, в сумме 2 м³."],
    ["Паводок.", "Щит и розетки ставьте выше отметки, до которой доходила вода. Трубы собирайте после паводка, оголовок скважины закройте герметично."],
    ["Свет.", "220 В у скважины и рабочее заземление."],
    ["Проход между участками.", `Между огородом и полем ${n(F.gap, 1)} м. Если это проезд, шланг нужно провести в трубе под землёй.`],
    ["Размеры рулеткой.", "Форма снята со спутника. Ошибка в полметра меняет крайние ряды и грядки."],
    ["Wi-Fi.", "Телефон должен видеть сеть у щита. Нет сети – плата раздаёт свою, но прогноза не будет."],
  ].map(x => `<li><b>${x[0]}</b> ${x[1]}</li>`).join("");
  $("src").textContent = `Полив: ФАО-56, капельница 1,38 л/ч, ${n(W.q, 1)} м³/ч при напоре ${n(W.head)} м на поверхности. Соль: пороги Мааса и Граттана. Урожайность и суммы тепла – справочные оценки: сравнивать культуры между собой можно, обещать килограммы нельзя.`;
  $("links").innerHTML = [
    ["Эль-Ниньо зимой 2026–27 и его затухание к лету, NOAA", "https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_advisory/ensodisc.shtml"],
    ["Потепление по областям, Казгидромет, обзор за 2024 год", "https://www.kazhydromet.kz/uploads/calendar/280/year_file_en/682ca255cbcd6obzor-osobennostey-klimata_kazahstan-za-2024_rus.pdf"],
    ["Климатические нормы Караганды", "https://ru.wikipedia.org/wiki/Караганда"],
    ["Насос Dayuan 90QJD, страница завода", "https://www.dayuan.com/ProductCenter/info.aspx?itemid=124"],
    ["При какой температуре земли сажать картофель", "https://www.botanichka.ru/article/sekret-krupnoj-i-rassypchatoj-kartoshki-pravilnaya-posadka-i-balans-udobrenij"],
  ].map(x => `<li><a href="${esc(x[1])}" target="_blank" rel="noopener">${esc(x[0])}</a></li>`).join("");

  // ---------- Симуляция ----------
  const DAY0 = Date.parse(W.season[0].d + "T00:00:00Z"), LAST = M.scenes[0].t.length - 1, iso = d => new Date(DAY0 + d * 864e5).toISOString().slice(0, 10);
  const sim = { poke() {}, setStart() {} };
  const note = { "Обычный": "ближе всего к середине", "Холодный": "поздние заморозки и прохладное лето", "Жаркий": "рано тепло, мало дождя" };
  let mode = "season", sc = 0, day = 76, hour = 7, step = 1, playing = false, T = 76, view = "all";

  const SCN = () => M.scenes[sc], hiT = d => (2 * SCN().t[d] - SCN().lo[d]) / 10, loT = d => SCN().lo[d] / 10;
  const kgOf = (life, t) => { let g = 0; for (const b of F.mini.beds) g += b.kg * life.share(b.sim, t) * saltK(crop(b.sim), ec); return [pot.kg * F.field.crop_m2 * life.share(pot.name, t) * saltK(pot, ec), g]; };
  // Что происходит в каждый день выбранного сценария
  const events = M.scenes.map(S => {
    const L = [], put = (d, t, w, k) => L.push({ d, t, w, n: k }), low = s => s.replace(/, под дугами$/, "").replace("из севка", "").trim().toLowerCase(), by = {};
    const at = (c, f) => { const i = c.f.findIndex(x => x >= f); return i < 0 ? 999 : c.s + i; };
    for (const name of new Set(F.mini.beds.map(b => b.sim))) { const c = S.crops[name]; (by[c.s] = by[c.s] || []).push(low(name)); if (/Томат|Огурец|Перец|Кабачок/.test(name)) put(at(c, c.a), `Первый урожай: ${low(name)}`, 2); else put(c.e, `Убираем: ${low(name)}`, 2); }
    for (const d in by) put(+d, `Сажаем: ${by[d].join(", ")}`, 2);
    const p = S.crops[pot.name]; put(p.s, `Сажаем картофель: земля прогрелась до ${deg(S.soil[p.s] / 10)}`, 3); put(at(p, 15), "Картофель взошёл", 3); put(at(p, 28), "Ботва 15 см: окучить, внести сульфат аммония", 3); put(at(p, 45), "Картофель цветёт, под землёй растут клубни", 3); put(at(p, 88), "Ботва желтеет: полив поля выключить", 3); put(p.e, "Копаем картофель", 4);
    put(41, "Ставим плёнку на дуги", 1); put(155, "Плёнку снимаем", 1); put(0, "Готовим участок", 1);
    S.lo.forEach((x, d) => { if (x <= 0) put(d, `${date(iso(d))}: заморозок ${n(x / 10, 1).replace("-", "−")}°` + (d > 40 && d < 155 ? ", плёнка закрыта" : ""), d > p.s ? 5 : 0, 2.5); });
    S.rain.forEach((x, d) => { if (x >= 80) put(d, `Дождь ${n(x / 10)} мм` + (S.pot[d] ? "" : ", полив не нужен"), 1, 1.5); });
    for (let w = 0; w < F.fert.weeks; w++) put(56 + 7 * w, "Карбамид через шланг, раз в неделю", 0);
    return L.sort((a, b) => a.d - b.d || a.w - b.w);
  });
  const eventAt = d => { let best = null; for (const e of events[sc]) if (e.d <= d && e.d > d - (e.n || 4) && (!best || e.w + (e.d - d) * 0.8 >= best.w + (best.d - d) * 0.8)) best = e; return best ? best.t : ""; };

  const strip = () => {
    const S = SCN(), N = LAST + 1, y = t => 40 - (t + 6) / 46 * 38; let up = "", dn = "", o = "";
    for (let d = 0; d < N; d++) { up += `${d ? "L" : "M"}${d} ${y(hiT(d)).toFixed(1)}`; dn = `L${d} ${y(loT(d)).toFixed(1)}` + dn; }
    o = `<line x1="0" x2="${N - 1}" y1="${y(0)}" y2="${y(0)}" stroke="currentColor" stroke-opacity=".5" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/><path d="${up}${dn}Z" fill="currentColor" fill-opacity=".34"/>`;
    S.lo.forEach((x, d) => { if (x <= 0) o += `<rect x="${d - 0.45}" width=".9" y="${y(0)}" height="${Math.max(3, 46 - y(0))}" fill="var(--water)"/>`; });
    $("strip").setAttribute("viewBox", `0 0 ${N - 1} 46`); $("strip").innerHTML = o;
  };

  const readout = life => {
    const d = cl(Math.floor(mode === "season" ? T : day), 0, LAST), S = SCN(), p = S.pot[d] / 100, g = S.gar[d], pl = life && life.plan(d);
    $("dayname").textContent = date(iso(d)); $("dayout").textContent = `ночью ${deg(loT(d))}, днём ${deg(hiT(d))}`;
    if (mode === "season") {
      const h = life ? kgOf(life, T) : [0, 0], w = p || g ? `Полив: ${[p ? `картофель ${n(p, 1)} м³` : "", g ? `огород ${n(g)} л` : ""].filter(Boolean).join(", ")}.` : "Полив не нужен.";
      $("now").textContent = `${w} Собрано: картофель ${h[0] >= 1000 ? n(h[0] / 1000, 1) + " т" : n(Math.round(h[0] / 10) * 10) + " кг"}, огород ${n(Math.round(h[1]))} кг.`;
      return life && T >= LAST ? `Сезон окончен: картофель ${n(h[0] / 1000, 1)} т, огород ${n(h[1])} кг` : eventAt(d);
    }
    if (mode === "day") {
      $("hourname").textContent = clock(hour); const names = z => z < 3 ? `Огород, зона ${z + 1}` : z < 7 ? `Картофель, зона ${z - 2}` : "Баки наполняются";
      const z = pl ? pl.findIndex(r => r && hour >= r[0] && hour < r[1]) : -1, next = pl ? pl.map((r, i) => [r, i]).filter(x => x[0] && x[0][0] > hour).sort((a, b) => a[0][0] - b[0][0])[0] : null;
      $("hourout").textContent = life ? `сейчас ${deg(life.now.air === undefined ? life.temp(day + hour / 24) : life.now.air)}` : "";
      $("now").textContent = z >= 0 ? `${names(z)}: до ${clock(pl[z][1])}, ${n(z < 7 ? W.flow[z] / 60 : NEED)} л/мин. ${z < 3 ? "Вода тёплая, из баков." : "Вода прямо из скважины."}` : next ? `Клапаны закрыты. Дальше ${names(next[1]).toLowerCase()} в ${clock(next[0][0])}.` : p || g ? "На сегодня полив закончен." : "Земля влажная: сегодня полив не нужен.";
      return z >= 0 ? names(z) : life && life.now.wet > 0.1 ? "Идёт дождь" : life && life.now.e < -4 ? "Ночь: клапаны закрыты" : life && life.film.m.visible ? (life.now.open ? "Плёнка открыта, грядки проветриваются" : "Плёнка закрыта, под ней теплее") : "";
    }
    const b = F.build[step - 1]; $("stepname").textContent = `${step} из ${F.build.length}`; $("stepout").textContent = b.time; $("now").textContent = b.do;
    return b.t;
  };
  const tips = { season: () => `${SCN().name} год: ${note[SCN().name]}. Это пример возможной погоды, а не предсказание по дням. Под шкалой синие черты – заморозки.`, day: () => "Полив, плёнка и солнце идут по тому же расписанию, что заложено в контроллер. Дата выбирается на верхней шкале.", build: () => "Каждый шаг добавляет на участок новый слой. Подробности ниже, в разделе «Как построить»." };

  const boot = () => {
    const T3 = window.THREE, box = $("view");
    if (!T3 || !T3.OrbitControls) throw new Error("библиотека 3D не загрузилась");
    const R = new T3.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    const maxR = Math.min(devicePixelRatio || 1, 2); let ratio = Math.min(maxR, 1.5), low = 0;
    R.setPixelRatio(ratio); R.outputEncoding = T3.sRGBEncoding; R.toneMapping = T3.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    R.shadowMap.enabled = true; R.shadowMap.type = T3.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
    const scene = new T3.Scene(), cam = new T3.PerspectiveCamera(36, 1, 0.1, 900), k = Math.PI / 180;
    const farm = window.buildFarm(T3, F); farm.merge(); scene.add(farm.root);
    const life = window.liveFarm(T3, F, farm, scene), sunL = scene.children.find(x => x.isDirectionalLight); sunL.shadow.mapSize.set(2048, 2048);
    const ctl = new T3.OrbitControls(cam, R.domElement); ctl.maxPolarAngle = 87 * k; ctl.minDistance = 1.3; ctl.maxDistance = 140; ctl.zoomSpeed = 0.7; ctl.enablePan = false; ctl.enableDamping = !calm; ctl.dampingFactor = 0.08; ctl.autoRotateSpeed = 0.35;
    // Страницу листают пальцем по вертикали, модель крутят по горизонтали; два пальца - масштаб
    // Колесо мыши листает страницу, пока модель не выбрана щелчком
    box.addEventListener("wheel", e => { if (!e.ctrlKey && document.activeElement !== R.domElement) e.stopPropagation(); }, { capture: true });
    R.domElement.setAttribute("role", "img"); R.domElement.setAttribute("aria-label", "3D-модель огорода, поля, скважины и баков"); R.domElement.tabIndex = 0;
    $("wait").remove(); $("hud").hidden = false; box.prepend(R.domElement); R.domElement.style.touchAction = "pan-y";

    // ---------- Подписи ----------
    const A = farm.anchors, L = life.anchors, nick = { "Салат, укроп, кинза": "Салат, зелень", "Перец сладкий": "Перец", "Томат ранний": "Томат", "Томат черри": "Томат" }, on = (g, x, y, z) => farm.loc(g, x, y, z);
    const tags = [
      ...A.beds.map(b => ({ v: ["garden"], t: nick[b.name] || b.name, p: () => b.p, z: b.zone - 1, s: 7 })), ...A.zones.map((p, i) => ({ v: ["field", "top"], t: `Картофель ${i + 1}`, p: () => p, z: 3 + i, s: 3 })),
      { v: ["all"], t: "Огород", p: () => A.beds[5].p, s: 6 }, { v: ["all"], t: "Картофель", p: () => A.zones[1].clone().lerp(A.zones[2], 0.5), s: 3 },
      { v: ["all", "garden", "top"], t: "Баки", p: () => A.tank, s: 5, z: 7 }, { v: ["all", "field", "top"], t: "Скважина", p: () => A.well, s: 1 }, { v: ["field", "top"], t: "Шланг 32 мм", p: () => A.hose, s: 2 }, { v: ["field"], t: "Клапаны поля", p: () => A.nodeB, s: 2 }, { v: ["garden"], t: "Плёнка", p: () => A.tunnel, s: 7 },
      ...[["Насос внутри", 0.08, 0.45, 0, 1], ["Обратный клапан", -0.18, 0.88, 0, 1], ["Фильтр и манометр", -0.5, 0.98, 0, -1], ["Регулятор", -0.75, 0.55, 0, -1]].map(a => ({ v: ["well"], t: a[0], p: () => on(F.well, a[1], a[2], a[3]), s: 1, side: a[4] })), { v: ["well"], t: "Щит", p: () => A.shield, s: 1 },
      { v: ["pump"], t: "Баки, 2 м³", p: () => A.tank, s: 5, z: 7 }, ...[["Насос 24 В", -0.32, 0.25, -0.45, -1], ["Фильтр", 0.05, 0.62, -0.26, 1], ["Клапаны огорода", 0.2, 0.2, 0.6, 1]].map(a => ({ v: ["pump"], t: a[0], p: () => on(F.node_a, a[1], a[2], a[3]), s: 5, side: a[4] })),
      { v: ["cut"], t: "Капельная лента", p: L.cutTube, side: 1 }, { v: ["cut"], t: "Клубни", p: L.cutTuber, side: 1 }, { v: ["cut"], t: "Соль уходит к краю", p: L.cutWet, side: -1 }, { v: ["cut"], t: "Глубина 45 см", p: L.cutLow, below: 1 },
      { v: ["crop"], t: "Картофель", p: L.potato }, { v: ["crop"], t: "Огород", p: L.veg },
    ].map(o => { o.el = document.createElement("div"); o.el.className = "tag"; o.el.textContent = o.t; box.append(o.el); return o; });

    // ---------- Камера ----------
    const wide = () => box.clientWidth > box.clientHeight, focus = Object.assign({}, farm.focus, life.focus);
    const dirs = w => ({ all: w ? [-0.8, 0.4, 0.5] : [-0.34, 0.62, 0.8], garden: w ? [-0.75, 0.62, 0.3] : [-0.3, 0.85, 0.8], field: w ? [-0.45, 0.42, 0.85] : [-0.35, 0.6, 0.9], well: [-0.9, 0.42, 0.5], pump: [-0.85, 0.5, -0.4], cut: [0.3, 0.2, -0.95], crop: [-0.7, 0.62, 0.55], top: w ? [-0.001, 1, 0] : [0, 1, 0.001] });
    const fitK = { all: 1.24, garden: 1.18, field: 1.3, well: 0.95, pump: 0.95, cut: 1.12, crop: 1, top: 1.2 };
    let anim = null, auto = true, visible = true, last = performance.now(), queued = 0, frames = 40, zoneNow = -1, idle = 0;
    const go = (v, now) => {
      view = v; const [c, d] = focus[v === "top" ? "all" : v], a = box.clientWidth / box.clientHeight, fit = a < 1 ? Math.min(1.9, (v === "pump" ? 1.3 : v === "garden" ? 1.55 : fitK[v]) / a) : v === "all" ? 1.04 : 1;
      const to = c.clone().addScaledVector(new T3.Vector3(...dirs(wide())[v]).normalize(), d * fit * (v === "top" ? 1.3 : 1));
      anim = { t: performance.now(), ms: now || calm ? 1 : 1100, a: ctl.target.clone(), b: c.clone(), c: cam.position.clone(), d: to };
      farm.rows.visible = v !== "pump"; life.cut.visible = v === "cut"; shadeAt = 0; press($("views"), "v", v); poke();
    };
    const box3 = { pump: 6, well: 5, cut: 3.5, crop: 4, garden: 19, field: 25 };
    const directors = { season: [[0, "all"], [21, "garden"], [29, "field"], [45, "garden"], [58, "field"], [70, "cut"], [84, "all"], [96, "garden"], [108, "cut"], [118, "crop"], [131, "garden"], [146, "crop"], [161, "all"]], day: [[0, "all"], [5.3, "well"], [6.6, "field"], [8.4, "cut"], [10.5, "garden"], [13.2, "all"], [18.4, "pump"], [19.6, "garden"], [20.4, "pump"], [21, "garden"], [22.3, "all"]] };
    const direct = () => { if (!auto || !playing || mode === "build") return; const x = mode === "season" ? T : hour, L = directors[mode]; let v = "all"; for (const [a, b] of L) if (x >= a) v = b; if (v !== view) go(v); };

    // ---------- Кадр ----------
    const q = new T3.Vector3(); let shadeAt = 0, dirty = true, grown = -9, hudAt = 0, slow = 0, fast = 0;
    const hud = msg => {
      const s = life.now, d = s.d;
      $("hud").innerHTML = mode === "build" ? `<b>Шаг ${step}</b><span>из ${F.build.length}</span>` : mode === "season" ? `<b>${esc(date(iso(d)))}</b><span>ночью ${deg(s.lo)}, днём ${deg(s.hi)}</span><span>земля ${deg(s.soil)}${s.rain >= 0.5 ? `, дождь ${n(s.rain)} мм` : ""}</span>` : `<b>${clock(hour)}</b><span>${esc(date(iso(d)))}, ${deg(s.air)}</span>${life.film.m.visible || (d > 40 && d < 155) ? `<span>под плёнкой ${deg(s.inside)}</span>` : ""}<span>вода в баках ${deg(s.tank)}</span>`;
      if ($("evt").textContent !== msg) $("evt").textContent = msg;
    };
    const place = () => {
      const w = box.clientWidth, h = box.clientHeight, used = [[Math.max(16, w / 2 - 590), 0, 190, 98]];
      for (const o of zoneNow < 0 ? tags : [...tags].sort((a, b) => (b.z === zoneNow) - (a.z === zoneNow))) {
        let show = o.v.includes(view) && (mode !== "build" || o.s === undefined || o.s <= step - 1);
        if (show) {
          q.copy(o.p()).project(cam); const x = (q.x + 1) / 2 * w, y = (1 - q.y) / 2 * h; o.w = o.w || o.el.offsetWidth;
          if (q.z > 1 || y < 4 || y > h - 60 || x < 8 || x > w - 8) show = false;
          const X = cl(o.side ? (o.side > 0 ? x + 14 : x - o.w - 14) : x - o.w / 2, 4, w - o.w - 4), Y = o.side ? y - 12 : o.below ? y + 12 : y - 26;
          if (show && used.some(r => X < r[0] + r[2] + 3 && r[0] < X + o.w + 3 && Y < r[1] + r[3] && r[1] < Y + 25)) show = false;
          if (show) { used.push([X, Y, o.w, 25]); o.el.style.transform = `translate(${X}px,${Y}px)`; }
        }
        o.el.style.visibility = show ? "visible" : "hidden"; o.el.classList.toggle("on", zoneNow >= 0 && o.z === zoneNow);
      }
      const na = F.north + Math.atan2(cam.position.x - ctl.target.x, cam.position.z - ctl.target.z) / k;
      $("needle").setAttribute("transform", `rotate(${na})`); $("nl").setAttribute("x", Math.sin(na * k) * 14); $("nl").setAttribute("y", -Math.cos(na * k) * 14 + 4);
    };
    const dry = d => { while (SCN().rain[d] > 5) d++; return d; }; // стройку показываем в ясный день
    const frame = now => {
      queued = 0; if (!visible || document.hidden) return;
      if (!playing && !anim && idle > 200 && now - last < 45) return loop(); // стоим - бережём батарею
      const real = Math.min(0.25, (now - last) / 1000), dt = calm ? 0.033 : Math.min(0.08, real); last = now; idle++;
      if (playing) {
        if (mode === "season") { T += real * 2.7; if (T >= LAST) { T = LAST; stop(); } $("day").value = Math.round(T); day = Math.floor(T); }
        else if (mode === "day") { hour += real * 0.62; if (hour >= 24) { hour = 24; stop(); } $("hour").value = hour; }
        direct();
      }
      if (anim) { const t = Math.min(1, (now - anim.t) / anim.ms), e = t * t * (3 - 2 * t); ctl.target.lerpVectors(anim.a, anim.b, e); cam.position.lerpVectors(anim.c, anim.d, e); if (t === 1) anim = null; }
      ctl.autoRotate = playing && auto && !anim && !calm && view !== "cut"; ctl.update();
      const t = mode === "season" ? T : mode === "day" ? day + Math.min(hour, 23.99) / 24 : dry(step > 7 ? 60 : step > 3 ? 31 : 20), quick = mode !== "day";
      if (Math.abs(t - grown) > 0.2) { dirty = farm.setDay(Math.min(LAST, t), sc) || dirty; grown = t; }
      const s = life.frame(Math.min(LAST + 0.99, t), dt, quick, view, ctl.target); zoneNow = s.fill && !quick ? 7 : s.zone;
      if (mode === "build") life.film.m.visible = life.film.bar.visible = life.film.motor.visible = step > 7 && farm.rows.visible;
      if (now - shadeAt > (low > 1 ? 500 : low ? 250 : 120)) { const m = life.aim(R, focus[view === "top" ? "all" : view][0], box3[view] || 44, dirty || playing); if (m) { R.shadowMap.needsUpdate = true; shadeAt = now; dirty = false; } }
      R.render(scene, cam); place();
      if (now - hudAt > 90 || calm) { hudAt = now; hud(readout(life) || ""); }
      // Подстройка под телефон: сначала меньше точек, потом проще тени и реже трава
      if (real > 0.045) slow++; else if (real < 0.022) fast++;
      if (slow > 24) { slow = fast = 0; if (ratio > 0.8) { ratio = Math.max(0.75, ratio * 0.8); size(); } else if (low < 2) { low++; sunL.shadow.mapSize.set(1024, 1024); if (sunL.shadow.map) { sunL.shadow.map.dispose(); sunL.shadow.map = null; } farm.M.tufts.count = Math.round(farm.M.tufts.count * 0.45); R.shadowMap.needsUpdate = true; } }
      if (fast > 240) { slow = fast = 0; if (ratio < maxR && !low) { ratio = Math.min(maxR, ratio * 1.2); size(); } }
      if (!calm || playing || anim || --frames > 0) loop();
    };
    const loop = () => { if (!queued) queued = requestAnimationFrame(frame); }, poke = () => { frames = 45; idle = 0; if (!queued) last = performance.now(); loop(); };
    const size = () => { const w = box.clientWidth, h = box.clientHeight; R.setPixelRatio(ratio); R.setSize(w, h, false); cam.aspect = w / h; if (w < h) cam.setViewOffset(w, h, 0, -h * 0.05, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); poke(); }; // на телефоне сцена чуть ниже: сверху табличка с датой
    const stop = () => { playing = false; label(); poke(); };
    const label = () => { $("play").textContent = mode === "build" ? (step < F.build.length ? "Следующий шаг" : "Сначала") : playing ? "Пауза" : mode === "season" ? (T >= LAST ? "Сезон заново" : "Запустить сезон") : hour >= 24 ? "Сутки заново" : "Запустить сутки"; };
    const setStep = i => { step = i; $("step").value = i; farm.setStage(i - 1); grown = -9; dirty = true; label(); go(F.build[i - 1].show); };
    const setMode = m => {
      const was = mode; mode = m; playing = false; press($("modes"), "m", m); $("t-day").hidden = m === "build"; $("t-hour").hidden = m !== "day"; $("t-build").hidden = m !== "build"; $("weather").hidden = m === "build"; $("tip").textContent = tips[m](); life.crate.visible = m !== "build";
      if (m === "build") return setStep(step);
      if (was === "build") farm.setStage(9);
      if (m === "day") { const S = SCN(); day = Math.floor(T); if (!S.pot[day]) { day = S.pot.reduce((b, x, i) => x > S.pot[b] ? i : b, 0); } $("day").value = day; } else T = +$("day").value;
      auto = true; grown = -9; dirty = true; life.bodiesReset(); label(); poke();
    };

    // ---------- Управление ----------
    $("views").innerHTML = [["all", "Обе фермы"], ["garden", "Огород"], ["field", "Картофель"], ["cut", "Под землёй"], ["crop", "Урожай"], ["well", "Скважина"], ["pump", "Баки"], ["top", "Сверху"]].map(v => `<button type="button" id="v-${v[0]}" data-v="${v[0]}">${v[1]}</button>`).join("");
    $("views").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { auto = false; go(b.dataset.v); } });
    $("scenes").innerHTML = M.scenes.map((s, i) => `<button type="button" data-s="${i}">${esc(s.name)}</button>`).join("");
    $("scenes").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; sc = +b.dataset.s; life.setScene(sc); press($("scenes"), "s", sc); strip(); $("tip").textContent = tips[mode](); grown = -9; dirty = true; poke(); });
    $("modes").addEventListener("click", e => { const b = e.target.closest("button"); if (b) setMode(b.dataset.m); });
    $("day").max = LAST; $("day").value = T; $("step").max = F.build.length;
    $("day").addEventListener("input", () => { day = +$("day").value; T = day; if (mode === "season") { playing = false; label(); } poke(); });
    $("hour").addEventListener("input", () => { hour = +$("hour").value; playing = false; label(); poke(); });
    $("step").addEventListener("input", () => setStep(+$("step").value));
    $("play").addEventListener("click", () => {
      if (mode === "build") return setStep(step < F.build.length ? step + 1 : 1);
      playing = !playing; if (playing) { auto = true; if (mode === "season" && T >= LAST - 0.01) T = 0; if (mode === "day" && hour >= 23.99) hour = 0; } label(); poke();
    });
    $("build").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; step = +b.dataset.step; setMode("build"); const h = box.previousElementSibling; scrollTo({ top: h.offsetTop + h.offsetHeight, behavior: calm ? "auto" : "smooth" }); });
    ctl.addEventListener("start", () => { anim = null; auto = false; idle = 0; }); ctl.addEventListener("change", () => { if (calm) loop(); });
    sim.poke = poke; sim.setStart = () => { life.setStart(start); poke(); };
    new ResizeObserver(size).observe(box);
    new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) poke(); }).observe(box);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) poke(); });
    R.domElement.addEventListener("webglcontextrestored", () => { dirty = true; poke(); });
    life.setStart(start); press($("scenes"), "s", 0); size(); setMode("season"); go("all", true);
    window.farmSim = { R, life, farm, get ratio() { return ratio; }, get low() { return low; } };
    if (!calm) { T = 0; $("day").value = 0; playing = true; label(); }
  };
  showSalt(); showWell(); gantt(); strip(); readout(null);
  try { boot(); } catch (e) { const w = $("wait"); if (w) w.textContent = "3D-модель не открылась: " + e.message + ". Остальная страница работает."; for (const x of [$("play"), $("views"), $("modes"), $("hud"), $("t-day"), $("weather")]) x.hidden = true; $("now").textContent = ""; }
}
