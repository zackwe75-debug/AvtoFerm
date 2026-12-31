{
  "use strict";
  const F = window.FARM, W = F.water, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const n = (x, d = 0) => x.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });
  const hm = m => m < 60 ? `${Math.round(m)} мин` : `${Math.floor(Math.round(m) / 60)} ч ${Math.round(m) % 60} мин`;
  const zoneName = z => z < 3 ? `огород ${z + 1}` : `картофель ${z - 2}`;

  // ---------- Тексты и списки ----------
  $("sub").textContent = `${n(F.mini.area)} м² разных культур и ${n(F.field.area)} м² картофеля. Модель в масштабе, форма снята с ваших снимков.`;
  const fig = rows => `<dl class="fig">${rows.map(r => `<dt class="num">${r[0]}</dt><dd>${r[1]}</dd>`).join("")}</dl>`;
  const kg = F.mini.beds.reduce((s, b) => s + b.kg, 0);
  $("figs").innerHTML = `<div><h2>Средняя ферма</h2>${fig([
    [n(F.field.rows.length), `рядов через ${F.field.row * 100} см, длина ${n(F.field.row_len[0], 1)}–${n(F.field.row_len[1], 1)} м`],
    [n(F.field.plants), "кустов, 30 см в ряду"],
    [`${n(Math.ceil(F.field.seed_kg / 10) * 10)} кг`, "семенных клубней по 60 г"],
    [`${n(F.field.harvest_t[0], 1)}–${n(F.field.harvest_t[1], 1)} т`, "урожай на пресной воде, 550–900 г с куста"],
    [`${n(W.peak_pot, 1)} м³`, "воды в самый жаркий день"]])}</div>
  <div><h2>Мини-ферма</h2>${fig([
    [F.mini.beds.length, `грядок ${n(F.mini.bed[0], 1)} × ${n(F.mini.bed[1], 1)} м, проходы ${70} см`],
    [`${n(F.mini.bed_m2)} м²`, "под растениями"],
    ["11", "культур, томат на двух грядках"],
    [`≈ ${n(Math.round(kg / 10) * 10)} кг`, "овощей за сезон, если вода пресная"],
    [`${n(W.peak_gar, 1)} м³`, "воды в самый жаркий день"]])}</div>`;
  const lpm = Math.ceil(W.q * 1000 / 60), fieldMin = W.minutes.slice(3).reduce((a, b) => a + b, 0);
  $("needh").textContent = `Скважина должна давать ${lpm} литров в минуту`;
  $("needp").textContent = `Картофель пьёт прямо из скважины, ночью: в июле ${n(W.peak_pot, 1)} м³ за ${hm(fieldMin)}. Прохлада ему на пользу, поэтому греть эту воду не нужно. Огороду хватает ${n(W.peak_gar * 1000)} литров в день, их берём из баков, где вода нагрелась за день. Проверка простая: ведро 10 л должно наполняться не дольше ${Math.floor(600 / lpm)} секунд, и так несколько часов подряд. За сезон уйдёт около ${n(Math.round((W.total[0] + W.total[1]) / 10) * 10)} м³.`;

  // Урожай при солёной воде: порог и наклон Мааса-Граттана
  const left = (t, ec) => Math.max(0, Math.min(1, 1 - t[1] / 100 * Math.max(0, W.ece * ec - t[0])));
  const ecStore = { get() { try { return parseFloat(localStorage.getItem("ferma-ec")); } catch (e) { return NaN; } }, set(v) { try { localStorage.setItem("ferma-ec", v); } catch (e) { /* хранилище закрыто */ } } };
  const cropsS = [{ name: "Картофель", salt: F.field.salt }, ...F.mini.beds.filter(b => b.name !== "Томат черри").map(b => ({ name: ({ "Томат ранний": "Томат", "Перец сладкий": "Перец", "Салат, укроп, кинза": "Салат, зелень" })[b.name] || b.name, salt: b.salt }))]
    .sort((a, b) => left(b.salt, W.ec) - left(a.salt, W.ec) || b.salt[0] - a.salt[0]);
  $("salt").innerHTML = cropsS.map(c => `<li><span>${esc(c.name)}</span><i></i><span></span></li>`).join("");
  const showSalt = () => {
    const ec = +$("ec").value, pot = left(F.field.salt, ec), t = F.field.harvest_t.map(x => x * pot);
    $("ecout").textContent = `${n(ec, 1)} мСм/см, это ≈ ${n(ec * 0.64, 1)} г соли на литр`;
    [...$("salt").children].forEach((li, i) => { const k = left(cropsS[i].salt, ec); li.children[1].style.width = k * 100 + "%"; li.children[2].textContent = `${Math.round(k * 100)}%`; });
    const weak = cropsS.filter(c => left(c.salt, ec) < 0.7).map(c => c.name.toLowerCase());
    $("saltsum").textContent = pot < 0.5
      ? `Картофель даст ${n(t[0], 1)}–${n(t[1], 1)} т, меньше половины. На такой воде поле не окупится: её нужно разбавлять или искать другую.`
      : `Картофель даст ${n(t[0], 1)}–${n(t[1], 1)} т. За лето вода принесёт на поле около ${n(Math.round(W.total[0] * ec * 0.064) * 10)} кг соли. ` + (weak.length ? `Больше 30% урожая потеряют: ${weak.join(", ")}. Их лучше поливать дождевой водой или не сажать.` : "Сажать можно все культуры.");
  };
  const ecSaved = ecStore.get(); $("ec").value = ecSaved >= 0.3 && ecSaved <= 6 ? ecSaved : W.ec;
  $("ec").addEventListener("input", () => { ecStore.set($("ec").value); showSalt(); });
  showSalt();

  const zt = ["Зона 1, у дома", "Зона 2, середина", "Зона 3, дальний забор"];
  $("zones").innerHTML = zt.map((t, z) => `<div><h3>${t}</h3><p class="mute">от улицы к полю, до ${Math.round(W.minutes[z])} мин в день</p><ul class="beds">${F.mini.beds.filter(b => b.zone === z + 1).map(b =>
    `<li><i style="background:${esc(b.color)}"></i><b>${esc(b.name)}</b><em>≈ ${b.kg} кг</em><span>${esc(b.sow[0].toUpperCase() + b.sow.slice(1))}. Рядов: ${b.rows}, шаг ${Math.round(b.step * 100)} см.</span></li>`).join("")}</ul></div>`).join("");

  $("flow").innerHTML = [
    ["В 19:00 поливает огород", "Маленький насос берёт воду из баков. Если она холоднее 16 °C, полив переносится на завтра, но не дольше чем на день."],
    ["В 22:00 поливает картофель", `Глубинный насос подаёт воду сразу на поле, четыре зоны по очереди. В июле по ${Math.round(W.minutes[3])} минут, в мае втрое меньше.`],
    ["Под утро доливает баки", "Вода стоит на солнце весь день и к вечеру готова. Бегать и открывать кран раз в два дня больше не нужно."],
    ["Сначала проверяет землю", "Пять датчиков влажности: три в огороде, два в поле. Влажная зона пропускается. Замолчал датчик – зона поливается по норме."],
    ["Следит за солью", "Те же датчики показывают солёность почвы. Растёт от недели к неделе – прибавьте запас воды на промывку."],
    ["Ловит прорывы и засоры", "Сравнивает расход с нормой зоны. Минуту не сходится – выключает оба насоса и пишет, где беда."],
  ].map(x => `<li><b>${x[0]}</b><span class="mute">${x[1]}</span></li>`).join("");

  const store = { get() { try { return JSON.parse(localStorage.getItem("ferma-got") || "[]"); } catch (e) { return []; } }, set(v) { try { localStorage.setItem("ferma-got", JSON.stringify(v)); } catch (e) { /* хранилище закрыто */ } } };
  let got = new Set(store.get()), uid = 0;
  const item = it => {
    const id = "i" + uid++;
    return `<li class="${got.has(it.name) ? "got" : ""}"><label for="${id}"><input id="${id}" type="checkbox" data-name="${esc(it.name)}" ${got.has(it.name) ? "checked" : ""} aria-label="Куплено: ${esc(it.name)}"></label><div class="row"><b>${esc(it.name)}</b><span class="qty">${esc(it.qty)}</span><span class="look">${esc(it.look)}${it.cny ? `. ≈ ${it.cny[0]}–${it.cny[1]} ¥` : ""}</span>${it.q ? `<button class="copy" type="button" data-q="${esc(it.q)}"><span lang="zh">${esc(it.q)}</span><u>Копировать</u></button>` : ""}</div></li>`;
  };
  $("shop").innerHTML = F.shop.map(g => `<h3>${esc(g.title)}</h3>${g.note ? `<p class="note">${esc(g.note)}</p>` : ""}<ul>${g.items.map(item).join("")}</ul>`).join("");
  $("seeds").innerHTML = F.seeds.map(s => item(Object.assign({}, s, { name: "Семена: " + s.name.toLowerCase() }))).join("");
  const priced = F.shop.flatMap(g => g.items).filter(i => i.cny), sum = k => Math.round(priced.reduce((s, i) => s + i.cny[k], 0) / 100) * 100;
  $("sum").textContent = `Всё из Китая выйдет примерно в ${n(sum(0))}–${n(sum(1))} ¥ без доставки.`;
  $("tub").textContent = `${n(Math.ceil(F.field.seed_kg / 10) * 10)} кг`;
  document.addEventListener("change", e => {
    const k = e.target.dataset.name; if (!k) return;
    e.target.checked ? got.add(k) : got.delete(k);
    e.target.closest("li").classList.toggle("got", e.target.checked); store.set([...got]);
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
    ["Подача скважины.", `Нужно ${lpm} л/мин. Если меньше, поле придётся делить на 8 зон: насос будет работать дольше.`],
    ["Марка глубинного насоса.", "Вибрационный («Малыш», «Ручеёк») не рассчитан на шесть часов подряд. Нужен центробежный или винтовой."],
    ["Место скважины и баков.", "На модели они стоят примерно. Баки должны быть на солнце, в сумме 2 м³."],
    ["Паводок.", "Щит, насос и розетки ставьте выше отметки, до которой доходила вода. Трубы собирайте после паводка, оголовок скважины закройте герметично: иначе в неё попадёт грязная вода."],
    ["Свет.", "Есть ли 220 В у насосного узла и рабочее заземление."],
    ["Проход между участками.", `Между огородом и полем ${n(F.gap, 1)} м. Если это чужая земля или проезд, трубу и кабель нужно закопать в гильзе.`],
    ["Размеры рулеткой.", `Форма снята со спутника. Ошибка в полметра меняет крайние ряды и грядки. Уклон к дальнему краю поля около ${n(F.z.drop, 1)} м тоже сверьте.`],
    ["Wi-Fi.", "Телефон должен видеть сеть у насоса. Нет сети – плата раздаёт свою."],
  ].map(x => `<li><b>${x[0]}</b> ${x[1]}</li>`).join("");
  $("src").textContent = `Расчёт: испаряемость 3–5,6 мм в сутки по месяцам (допущение для степи Центрального Казахстана), коэффициенты картофеля 0,5 / 1,15 / 0,75 по ФАО-56, капельница 1,38 л/ч, на поле ${n(W.q, 1)} м³/ч при напоре ${n(W.head)} м на поверхности; к нему добавьте глубину до воды в скважине.`;

  // ---------- 3D ----------
  const t0 = Date.parse(W.season[0].d + "T00:00:00Z") / 864e5, slider = $("day");
  slider.min = 0; slider.max = W.season.length - 1; slider.value = W.season.findIndex(r => r.d.endsWith("07-05"));
  const rowOf = () => W.season[+slider.value];
  const minutes = z => { const r = rowOf(); return z < 3 ? W.minutes[z] * r.gar / W.peak_gar : W.minutes[z] * r.pot / W.peak_pot; };
  const readout = () => {
    const r = rowOf();
    $("dayname").textContent = new Date(r.d + "T00:00:00Z").toLocaleDateString("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" });
    const total = r.pot + r.gar;
    $("dayout").textContent = total ? `${n(total, 1)} м³ воды в сутки` : "полив не нужен";
    const sum = z => z.reduce((s, i) => s + minutes(i), 0), g = sum([0, 1, 2]), p = sum([3, 4, 5, 6]);
    if (!playing) $("now").textContent = total ? `Вечером огород: ${n(r.gar * 1000)} л из баков, ${hm(g)}. ` + (p ? `Ночью картофель: ${n(r.pot * 1000)} л из скважины, ${hm(p)}.` : "Картофель не поливается.") : "Полива нет.";
  };
  let playing = false, farm = null, draw = () => {};

  const boot = () => {
    const T = window.THREE, box = $("view");
    if (!T || !T.OrbitControls) throw new Error("библиотека 3D не загрузилась");
    const R = new T.WebGLRenderer({ antialias: true, alpha: true });
    R.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, 0.1, 400);
    farm = window.buildFarm(T, F); scene.add(farm.root); window.farmScene = { scene, farm, T };
    scene.add(new T.HemisphereLight("#dff0ff", "#a5875f", 0.75));
    // Утреннее солнце: азимут 120°, переведён в оси экрана через направление на север
    const sun = new T.DirectionalLight("#fff0d2", 1.9), az = (F.north + 120) * Math.PI / 180, k = Math.PI / 180;
    const aim = (c, r) => {
      sun.target.position.copy(c); sun.position.set(c.x + Math.sin(az) * 60, c.y + 62, c.z - Math.cos(az) * 60);
      Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 190 }); sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.normalBias = r / 700; R.shadowMap.needsUpdate = true;
    };
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; scene.add(sun, sun.target);
    const ctl = new T.OrbitControls(cam, R.domElement);
    ctl.maxPolarAngle = 86 * k; ctl.minDistance = 2; ctl.maxDistance = 130; ctl.zoomSpeed = 0.7;
    R.domElement.setAttribute("role", "img"); R.domElement.setAttribute("aria-label", "3D-модель огорода, поля и насосного узла"); R.domElement.tabIndex = 0;
    $("wait").remove(); box.prepend(R.domElement);

    // Подписи
    const A = farm.anchors, short = { "Салат, укроп, кинза": "Салат, зелень", "Перец сладкий": "Перец", "Томат ранний": "Томат", "Томат черри": "Томат" };
    const tags = [
      ...A.beds.map(b => ({ v: ["garden"], t: short[b.name] || b.name, p: b.p, z: b.zone - 1 })),
      ...A.zones.map((p, i) => ({ v: ["field", "top"], t: `Картофель ${i + 1}`, p, z: 3 + i })),
      { v: ["all"], t: "Огород", p: A.beds[5].p }, { v: ["all"], t: "Картофель", p: A.zones[1].clone().lerp(A.zones[2], 0.5) },
      { v: ["all", "garden", "top"], t: `Баки ${W.tank} × 1000 л`, p: A.tank }, { v: ["all", "top"], t: "Насос и щит", p: A.pump }, { v: ["all", "garden", "top"], t: "Скважина", p: A.well, below: 1 }, { v: ["field"], t: "Клапаны поля", p: A.nodeB },
      ...[["Насос огорода", -0.2, 0.6, -0.62], ["Из скважины", 0.75, 0.3, 0.2], ["Клапан баков", -0.05, 0.82, 0.62], ["Фильтр", 0.05, 0.3, -0.36], ["Удобрения", 0.05, 0.98, -0.12], ["Клапаны огорода", 0.2, 0.86, 0.5], ["Щит автоматики", -0.4, 1.74, 0.4], ["На поле", 0.42, 0.14, 1.06]].map(a => ({ v: ["pump"], t: a[0], p: A.pumpAt(a[1], a[2], a[3]) })),
    ].map(o => { o.el = document.createElement("div"); o.el.className = "tag"; o.el.textContent = o.t; box.append(o.el); return o; });

    let view = "all", zone = -1, queued = false, anim = null;
    const q = new T.Vector3();
    const render = now => {
      queued = false;
      if (anim) {
        const t = Math.min(1, (now - anim.t) / anim.ms), e = t * t * (3 - 2 * t);
        ctl.target.lerpVectors(anim.a, anim.b, e); cam.position.lerpVectors(anim.c, anim.d, e); if (t === 1) anim = null;
      }
      ctl.update(); R.render(scene, cam);
      const w = box.clientWidth, h = box.clientHeight, used = [];
      for (const o of zone < 0 ? tags : [...tags].sort((a, b) => (b.z === zone) - (a.z === zone))) {
        let on = o.v.includes(view); q.copy(o.p).project(cam);
        const x = (q.x + 1) / 2 * w, y = (1 - q.y) / 2 * h; o.w = o.w || o.el.offsetWidth;
        if (q.z > 1 || y < 4 || y > h - 20 || x < 8 || x > w - 8) on = false;
        const X = Math.max(4, Math.min(w - o.w - 4, x - o.w / 2)), Y = o.below ? y + 12 : y - 26;
        if (on && used.some(r => Math.abs(r[0] - X) < (r[0] < X ? r[2] : o.w) + 3 && Math.abs(r[1] - Y) < 25)) on = false;
        if (on) used.push([X, Y, o.w]);
        o.el.style.visibility = on ? "visible" : "hidden"; o.el.style.transform = `translate(${X}px,${Y}px)`;
        o.el.classList.toggle("on", zone >= 0 && o.z === zone);
      }
      const heading = Math.atan2(cam.position.x - ctl.target.x, cam.position.z - ctl.target.z) / k;
      const na = F.north + heading;
      $("needle").setAttribute("transform", `rotate(${na})`);
      $("nl").setAttribute("x", Math.sin(na * k) * 14); $("nl").setAttribute("y", -Math.cos(na * k) * 14 + 4);
      if (anim) draw();
    };
    draw = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };
    const front = A.pumpAt(1, 0.3, -0.5).sub(A.pumpAt(0, 0, 0)).toArray(); // насосный узел смотрим со стороны грядок
    // На широком экране участки лежат вдоль кадра, на телефоне - в глубину
    const dirs = w => ({ all: w ? [-0.8, 0.66, 0.5] : [-0.34, 0.75, 0.8], garden: w ? [-0.75, 0.85, 0.3] : [-0.3, 1, 0.8], field: [-0.45, 0.6, 0.85], pump: front, top: w ? [-0.001, 1, 0] : [0, 1, 0.001] });
    const go = (v, now) => {
      view = v; const [c, d] = farm.focus[v === "top" ? "all" : v], a = box.clientWidth / box.clientHeight;
      const fit = a < 1 ? Math.min(1.75, (v === "pump" ? 1 : v === "field" ? 1.34 : 1.18) / a) : v === "all" ? 1.1 : 1, dir = new T.Vector3(...dirs(a > 1)[v]).normalize();
      const to = c.clone().addScaledVector(dir, d * fit * (v === "all" ? 1.14 : v === "top" ? 1.3 : 1));
      const still = now || matchMedia("(prefers-reduced-motion:reduce)").matches;
      anim = { t: performance.now(), ms: still ? 1 : 900, a: ctl.target.clone(), b: c.clone(), c: cam.position.clone(), d: to };
      farm.rows.visible = v !== "pump";
      aim(c, v === "pump" ? 6 : v === "garden" ? 19 : v === "field" ? 25 : 44);
      document.querySelectorAll("#views button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === v)); draw();
    };
    $("views").innerHTML = [["all", "Обе фермы"], ["garden", "Огород"], ["field", "Картофель"], ["pump", "Насосный узел"], ["top", "Сверху"]].map(v => `<button type="button" id="v-${v[0]}" data-v="${v[0]}">${v[1]}</button>`).join("");
    $("views").addEventListener("click", e => { const b = e.target.closest("button"); if (b) go(b.dataset.v); });
    ctl.addEventListener("change", draw); ctl.addEventListener("start", () => { anim = null; });
    const size = () => { const w = box.clientWidth, h = box.clientHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); draw(); };
    const ro = new ResizeObserver(size); ro.observe(box);
    const season = () => { farm.setDay(t0 + +slider.value); R.shadowMap.needsUpdate = true; readout(); draw(); };
    slider.addEventListener("input", season);

    let timer = 0;
    const stop = () => { clearTimeout(timer); playing = false; zone = -1; farm.setZone(-1); $("play").textContent = "Показать полив"; readout(); draw(); };
    const step = z => {
      while (z < 7 && minutes(z) < 0.5) z++;
      if (z >= 7) return stop();
      zone = z; farm.setZone(z);
      $("now").textContent = `Сейчас ${zoneName(z)}: ${n(W.flow[z] / 60, 1)} л/мин, ${hm(minutes(z))}, всего ${n(W.flow[z] * minutes(z) / 60)} л.`;
      draw(); timer = setTimeout(step, 2200, z + 1);
    };
    $("play").addEventListener("click", () => { if (playing) return stop(); playing = true; $("play").textContent = "Остановить"; if (view === "pump") go("all"); step(0); });
    size(); go("all", true); season();
    R.domElement.addEventListener("webglcontextrestored", season);
  };
  readout();
  try { boot(); } catch (e) { const w = $("wait"); if (w) w.textContent = "3D-модель не открылась: " + e.message + ". Остальная страница работает."; $("play").hidden = true; }
}
