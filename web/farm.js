// Трёхмерная сцена: сезон по прокрутке, пульт «Покрутите сами» и стройка по шагам. Сцена одна, она переезжает между разделами.
{
  "use strict";
  const { F, $, esc, n, clock, deg, date, span, cl, press, calm, hooks, data } = window.Ferma;
  const W = F.water, M = F.sim, SC = M.scenes, crop = name => M.crops.find(c => c.name === name), pot = crop("Картофель ранний"), NEED = W.q * 1000 / 60;
  const DAY0 = Date.parse(W.season[0].d + "T00:00:00Z"), LAST = SC[0].t.length - 1, iso = d => new Date(DAY0 + cl(Math.floor(d), 0, LAST) * 864e5).toISOString().slice(0, 10), named = d => date(iso(d));
  const film = $("film"), stage = $("stage"), bstage = $("bstage"), chaps = [...film.querySelectorAll(".chap")], LAB = chaps.length - 1, panel = chaps[LAB].firstElementChild, steps = [...$("steps").children];

  // ---------- Подписи к главам: все числа из расчёта ----------
  const put = (id, s) => { $(id).textContent = s; }, tn = q => n(data.tonnes(q, W.ec), 1);
  put("herop", `Огород ${n(F.mini.area)} м², микро ферма ${n(F.micro.area)} м² и картофель ${n(F.field.area)} м²: полив, плёнка и баки работают по расписанию. Листайте вниз, и пройдёт сезон 2027 года.`);
  put("c-plant", `Картофель сажаем ${span(...pot.when)}`);
  put("c-plantp", `К этим дням земля на глубине 10 см прогревается до +8 °C. ${n(F.field.plants)} кустов в ${F.field.rows.length} рядах, на каждом ряду своя капельная лента.`);
  put("c-filmp", `Последний заморозок весной обычно около ${date(M.last)}, а в одном сезоне из десяти позже ${date(M.last90)}. Мотор поднимает плёнку, когда под ней +25 °C, и опускает при +17 °C.`);
  put("c-cutp", "Капельница даёт 1,38 литра в час прямо под куст. Проходы остаются сухими, а соль уходит от корней к краям влажного пятна.");
  put("c-microp", `${n(F.micro.area)} м² между улицей и домом: чеснок, редис, а после него фасоль, баклажан под дугами, сахарная кукуруза и тыква. Вода из тех же тёплых баков, свой клапан и свой датчик, до ${n(F.micro.min)} минут в день.`);
  put("c-dayp", `С 6:00 поле пьёт прямо из скважины: четыре зоны по очереди, по ${n(W.minutes[3])} минут. В 19:00 огород, а за ним микро ферма получают согретую воду из баков, потом баки наполняются на завтра. В 22:00 всё закрыто.`);
  put("c-digp", `По расчёту ${tn(0.5)} т с поля, в восьми сезонах из десяти от ${tn(0.1)} до ${tn(0.9)} т. Томаты, огурцы и перец в это время ещё дают урожай.`);
  put("c-fall", `Насос достать до ${date(M.first)}`);
  put("c-fallp", `Около этого дня бывает первый заморозок, а в одном сезоне из десяти он приходит раньше ${date(M.first10)}. Насос поднять, воду из шлангов слить, ленту свернуть, баки опустошить.`);

  // ---------- Что происходит в каждый день выбранного примера погоды ----------
  let sc = 0; // пример погоды на пульте; в прокрутке всегда обычный
  const hiT = (d, s) => (2 * SC[s].t[d] - SC[s].lo[d]) / 10, loT = (d, s) => SC[s].lo[d] / 10;
  const events = SC.map(S => {
    const L = [], add = (d, t, w, k) => L.push({ d, t, w, n: k }), low = s => s.replace(/, под дугами$/, "").replace(/из севка|яровой|сахарная/, "").trim().toLowerCase(), by = {}, p = S.crops[pot.name];
    const at = (c, f) => { const i = c.f.findIndex(x => x >= f); return i < 0 ? 999 : c.s + i; };
    for (const name of new Set([...F.mini.beds, ...F.micro.beds].map(b => b.sim))) { const c = S.crops[name]; (by[c.s] = by[c.s] || []).push(low(name)); if (/Томат|Огурец|Перец|Кабачок|Баклажан/.test(name)) add(at(c, c.a), `Первый урожай: ${low(name)}`, 2); else add(c.e, `Убираем: ${low(name)}`, 2); }
    for (const d in by) add(+d, `Сажаем: ${by[d].join(", ")}`, 2);
    add(p.s, `Сажаем картофель, земля ${deg(S.soil[p.s] / 10)}`, 3); add(at(p, 15), "Картофель взошёл", 3); add(at(p, 28), "Ботва 15 см: окучить", 3); add(at(p, 45), "Картофель цветёт", 3); add(at(p, 88), "Ботва желтеет: полив поля выключить", 3); add(p.e, "Копаем картофель", 4);
    add(41, "Ставим плёнку на дуги", 1); add(155, "Плёнку снимаем", 1); add(0, "Готовим участок", 1);
    S.lo.forEach((x, d) => { if (x <= 0) add(d, `Заморозок ${n(x / 10, 1).replace("-", "−")}°` + (d > 40 && d < 155 ? ", плёнка закрыта" : ""), d > p.s ? 5 : 0, 2.5); });
    S.rain.forEach((x, d) => { if (x >= 80) add(d, `Дождь ${n(x / 10)} мм` + (S.pot[d] ? "" : ", полив не нужен"), 1, 1.5); });
    for (let w = 0; w < F.fert.weeks; w++) add(56 + 7 * w, "Карбамид через шланг, раз в неделю", 0);
    return L.sort((a, b) => a.d - b.d || a.w - b.w);
  });
  const eventAt = (d, s) => { let best = null; for (const e of events[s]) if (e.d <= d && e.d > d - (e.n || 4) && (!best || e.w + (e.d - d) * 0.8 >= best.w + (best.d - d) * 0.8)) best = e; return best ? best.t : ""; };
  const zoneName = z => z < 3 ? `Огород, зона ${z + 1}` : z === 8 ? "Микро ферма" : z < 7 ? `Картофель, зона ${z - 2}` : "Баки наполняются";
  const fromTanks = z => z < 3 || z === 8, lpm = z => z === 8 ? F.micro.flow / 60 : z < 7 ? W.flow[z] / 60 : NEED;
  const nowOn = (plan, h) => plan ? plan.findIndex(r => r && h >= r[0] && h < r[1]) : -1;
  const dayEvent = (life, h) => { const z = nowOn(life.plan(life.now.d), h); return z >= 0 ? zoneName(z) : life.now.wet > 0.1 ? "Идёт дождь" : life.now.e < -4 ? "Ночь: клапаны закрыты" : life.now.d > 40 && life.now.d < 155 ? (life.now.open ? "Плёнка открыта, грядки проветриваются" : "Плёнка закрыта, под ней теплее") : ""; };

  // ---------- Пульт ----------
  const note = { "Обычный": "ближе всего к середине", "Холодный": "поздние заморозки и прохладное лето", "Жаркий": "рано тепло, мало дождя" };
  let mode = "season", day = 91, hour = 7, T = 91, view = "all", playing = false;
  const kgOf = (life, t) => { let g = 0; for (const b of [...F.mini.beds, ...F.micro.beds]) g += b.kg * life.share(b.sim, t) * data.saltK(crop(b.sim), data.ec()); return [pot.kg * F.field.crop_m2 * life.share(pot.name, t) * data.saltK(pot, data.ec()), g]; };
  const strip = () => {
    const S = SC[sc], N = LAST + 1, y = t => 40 - (t + 6) / 46 * 38; let up = "", dn = "", o = "";
    for (let d = 0; d < N; d++) { up += `${d ? "L" : "M"}${d} ${y(hiT(d, sc)).toFixed(1)}`; dn = `L${d} ${y(loT(d, sc)).toFixed(1)}` + dn; }
    o = `<line x1="0" x2="${N - 1}" y1="${y(0)}" y2="${y(0)}" stroke="currentColor" stroke-opacity=".5" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/><path d="${up}${dn}Z" fill="currentColor" fill-opacity=".34"/>`;
    S.lo.forEach((x, d) => { if (x <= 0) o += `<rect x="${d - 0.45}" width=".9" y="${y(0)}" height="${Math.max(3, 46 - y(0))}" fill="var(--water)"/>`; });
    $("strip").setAttribute("viewBox", `0 0 ${N - 1} 46`); $("strip").innerHTML = o;
  };
  // Строки под ползунками; возвращает короткую подпись события
  const readout = life => {
    const d = cl(Math.floor(mode === "season" ? T : day), 0, LAST), S = SC[sc], p = S.pot[d] / 100, g = S.gar[d] + S.mic[d], pl = life && life.plan(d);
    $("dayname").textContent = named(d); $("dayout").textContent = `ночью ${deg(loT(d, sc))}, днём ${deg(hiT(d, sc))}`;
    if (mode === "season") {
      const h = life ? kgOf(life, T) : [0, 0], w = p || g ? `Полив: ${[p ? `картофель ${n(p, 1)} м³` : "", g ? `грядки ${n(g)} л` : ""].filter(Boolean).join(", ")}.` : "Полив не нужен.";
      $("now").textContent = `${w} Собрано: картофель ${h[0] >= 1000 ? n(h[0] / 1000, 1) + " т" : n(Math.round(h[0] / 10) * 10) + " кг"}, с грядок ${n(Math.round(h[1]))} кг.`;
      return life && T >= LAST ? `Сезон окончен: картофель ${n(h[0] / 1000, 1)} т, с грядок ${n(h[1])} кг` : eventAt(d, sc);
    }
    $("hourname").textContent = clock(hour); $("hourout").textContent = life ? `сейчас ${deg(life.now.air === undefined ? life.temp(day + hour / 24) : life.now.air)}` : "";
    const z = nowOn(pl, hour), next = pl ? pl.map((r, i) => [r, i]).filter(x => x[0] && x[0][0] > hour).sort((a, b) => a[0][0] - b[0][0])[0] : null;
    $("now").textContent = z >= 0 ? `${zoneName(z)}: до ${clock(pl[z][1])}, ${n(lpm(z))} л/мин. ${fromTanks(z) ? "Вода тёплая, из баков." : "Вода прямо из скважины."}` : next ? `Клапаны закрыты. Дальше ${zoneName(next[1]).toLowerCase()} в ${clock(next[0][0])}.` : p || g ? "На сегодня полив закончен." : "Земля влажная: сегодня полив не нужен.";
    return life ? dayEvent(life, hour) : "";
  };
  const tip = () => { $("tip").textContent = mode === "season" ? `${SC[sc].name} год: ${note[SC[sc].name]}. Это пример, а не прогноз по дням. Синие черты под шкалой – заморозки.` : "Расписание то же, что заложено в контроллер."; };

  // ---------- Прокрутка: на какой главе стоит страница ----------
  let tops = [], heights = [], vh = 1, base = 0, cover = 0;
  const measure = () => { vh = stage.clientHeight || innerHeight; base = film.getBoundingClientRect().top + scrollY; chaps.forEach((c, i) => { const r = c.getBoundingClientRect(); tops[i] = r.top + scrollY - base; heights[i] = r.height; }); cover = panel.offsetHeight; stage.style.setProperty("--panel", cover + "px"); };
  const spot = () => { const y = scrollY - base, p = y + 0.75 * vh; if (p < tops[1]) return cl(y / Math.max(1, tops[1] - 0.75 * vh), 0, 1); let i = 1; while (i < LAB && p >= tops[i + 1]) i++; return i + cl((p - tops[i]) / heights[i], 0, 0.999); };
  // Карточка прошлой главы тает, когда её глава кончилась: сцена остаётся чистой до следующей
  const cards = chaps.slice(0, LAB).map(c => c.firstElementChild), fade = () => { const y = scrollY - base + vh; cards.forEach((c, i) => { const o = calm ? 1 : cl(1 - (y - tops[i] - heights[i]) / (0.2 * vh), 0, 1); if (c.shown !== o) { c.shown = o; c.style.opacity = o; c.style.visibility = o ? "" : "hidden"; } }); };
  const covered = () => cl(scrollY - base + vh - (tops[LAB] + heights[LAB] - cover), 0, cover); // сколько пикселей экрана закрыл пульт
  // «Показать сезон»: страница листается сама, любое касание её останавливает
  let rolling = 0; const halt = () => { cancelAnimationFrame(rolling); rolling = 0; };
  $("roll").addEventListener("click", () => {
    measure(); if (calm) return chaps[1].scrollIntoView({ block: "center" });
    const end = base + tops[LAB] - 0.2 * vh, v = (end - scrollY) / 72; let y = scrollY, was = performance.now(), k = 0;
    const go = now => { const dt = Math.min(0.05, (now - was) / 1000); was = now; k = Math.min(1, k + dt / 0.8); y += v * dt * k; scrollTo(0, y); rolling = y < end ? requestAnimationFrame(go) : 0; }; halt(); rolling = requestAnimationFrame(go);
  });
  for (const e of ["wheel", "touchstart", "mousedown", "keydown"]) addEventListener(e, halt, { passive: true, capture: true });

  // ---------- Сцена ----------
  let mount = () => {}, booted = false;
  const boot = () => {
    const T3 = window.THREE; if (!T3 || !T3.OrbitControls) throw new Error("библиотека 3D не загрузилась");
    const box = document.createElement("div"); box.className = "three";
    const R = new T3.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }), el = R.domElement;
    const maxR = Math.min(devicePixelRatio || 1, 2); let ratio = Math.min(maxR, 1.5), low = 0, w = 1, h = 1;
    R.outputEncoding = T3.sRGBEncoding; R.toneMapping = T3.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = T3.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
    const scene = new T3.Scene(), cam = new T3.PerspectiveCamera(36, 1, 0.1, 900), k = Math.PI / 180, V = (x, y, z) => new T3.Vector3(x, y, z);
    const farm = window.buildFarm(T3, F); farm.merge(); scene.add(farm.root);
    const life = window.liveFarm(T3, F, farm, scene), cine = window.farmCine(T3, farm, life), sunL = scene.children.find(x => x.isDirectionalLight); sunL.shadow.mapSize.set(2048, 2048);
    const ctl = new T3.OrbitControls(cam, el); ctl.maxPolarAngle = 87 * k; ctl.minDistance = 1.3; ctl.maxDistance = 140; ctl.zoomSpeed = 0.7; ctl.enablePan = false; ctl.enableDamping = !calm; ctl.dampingFactor = 0.08; ctl.autoRotateSpeed = 0.35; ctl.enabled = false;
    // Страницу листают пальцем по вертикали, модель крутят по горизонтали, два пальца меняют масштаб. Колесо листает страницу, пока модель не выбрана щелчком
    box.addEventListener("wheel", e => { if (!e.ctrlKey && document.activeElement !== el) e.stopPropagation(); }, { capture: true });
    el.setAttribute("role", "img"); el.setAttribute("aria-label", "Трёхмерная модель огорода, микро фермы, картофельного поля, скважины и баков"); el.tabIndex = 0; el.style.touchAction = "pan-y"; box.append(el);

    // ---------- Подписи на модели ----------
    const A = farm.anchors, L = life.anchors, nick = { "Салат, укроп, кинза": "Салат, зелень", "Перец сладкий": "Перец", "Томат ранний": "Томат", "Томат черри": "Томат" }, on = (g, x, y, z) => farm.loc(g, x, y, z);
    const tags = [
      ...A.beds.map(b => ({ v: ["garden"], t: nick[b.name] || b.name, p: () => b.p, z: b.zone - 1, s: 7 })), ...A.micro.map(b => ({ v: ["micro"], t: b.name, p: () => b.p, z: 8, s: 8, when: b.crop })), ...A.zones.map((p, i) => ({ v: ["field", "top"], t: `Картофель ${i + 1}`, p: () => p, z: 3 + i, s: 3 })),
      { v: ["all"], t: "Огород", p: () => A.beds[5].p, s: 6 }, { v: ["all"], t: "Картофель", p: () => A.zones[1].clone().lerp(A.zones[2], 0.5), s: 3 },
      { v: ["all", "garden", "top"], t: "Баки", p: () => A.tank, s: 5, z: 7 }, { v: ["all", "top"], t: "Микро ферма", p: () => A.microC, s: 8, z: 8 }, { v: ["all", "field", "top"], t: "Скважина", p: () => A.well, s: 1 }, { v: ["field", "top"], t: "Шланг 32 мм", p: () => A.hose, s: 2 }, { v: ["field"], t: "Клапаны поля", p: () => A.nodeB, s: 2 }, { v: ["garden"], t: "Плёнка", p: () => A.tunnel, s: 7 },
      ...[["Насос внутри", 0.08, 0.45, 0, 1], ["Обратный клапан", -0.18, 0.88, 0, 1], ["Фильтр и манометр", -0.5, 0.98, 0, -1], ["Регулятор", -0.75, 0.55, 0, -1]].map(a => ({ v: ["well"], t: a[0], p: () => on(F.well, a[1], a[2], a[3]), s: 1, side: a[4] })), { v: ["well"], t: "Щит", p: () => A.shield, s: 1 },
      { v: ["pump"], t: "Баки, 2 м³", p: () => A.tank, s: 5, z: 7 }, ...[["Насос 24 В", -0.32, 0.25, -0.45, -1], ["Фильтр", 0.05, 0.62, -0.26, 1], ["Клапаны огорода", 0.2, 0.2, 0.6, 1]].map(a => ({ v: ["pump"], t: a[0], p: () => on(F.node_a, a[1], a[2], a[3]), s: 5, side: a[4] })),
      { v: ["cut"], t: "Капельная лента", p: L.cutTube, side: 1 }, { v: ["cut"], t: "Клубни", p: L.cutTuber, side: 1 }, { v: ["cut"], t: "Соль уходит к краю", p: L.cutWet, side: -1 }, { v: ["cut"], t: "Глубина 45 см", p: L.cutLow, below: 1 },
      { v: ["crop"], t: "Картофель", p: L.potato }, { v: ["crop"], t: "Огород", p: L.veg },
    ].map(o => { o.el = document.createElement("div"); o.el.className = "tag"; o.el.textContent = o.t; o.el.style.visibility = "hidden"; box.append(o.el); return o; });
    const q = V(); let zoneNow = -1, tagged = true;
    const place = (free, built) => {
      tagged = true; const used = [[0, 0, 200, free.top]];
      for (const o of zoneNow < 0 ? tags : [...tags].sort((a, b) => (b.z === zoneNow) - (a.z === zoneNow))) {
        let show = o.v.includes(view) && (o.s === undefined || o.s < built);
        if (show && o.when && where === "lab") { const c = SC[scNow].crops[o.when], t = mode === "season" ? T : day; show = t >= c.s - 3 && t <= c.e + 6; } // редис и фасоль растут на одном месте по очереди
        if (show) {
          q.copy(o.p()).project(cam); const x = (q.x + 1) / 2 * w, y = (1 - q.y) / 2 * h; o.w = o.w || o.el.offsetWidth;
          if (q.z > 1 || y < free.y0 || y > free.y1 || x < (free.x0 || 0) + 8 || x > w - 8) show = false;
          const X = cl(o.side ? (o.side > 0 ? x + 14 : x - o.w - 14) : x - o.w / 2, 4, w - o.w - 4), Y = o.side ? y - 12 : o.below ? y + 12 : y - 26;
          if (show && used.some(r => X < r[0] + r[2] + 3 && r[0] < X + o.w + 3 && Y < r[1] + r[3] && r[1] < Y + 26)) show = false;
          if (show) { used.push([X, Y, o.w, 26]); o.el.style.transform = `translate(${X}px,${Y}px)`; }
        }
        o.el.style.visibility = show ? "visible" : "hidden"; o.el.classList.toggle("on", zoneNow >= 0 && o.z === zoneNow);
      }
    };
    const untag = () => { if (!tagged) return; tagged = false; for (const o of tags) o.el.style.visibility = "hidden"; };

    // ---------- Камера пульта и стройки ----------
    const focus = Object.assign({}, farm.focus, life.focus), fitK = { all: 1.24, garden: 1.18, micro: 1.12, field: 1.3, well: 0.95, pump: 0.95, cut: 1.12, crop: 1, top: 1.2 }, sunR = { pump: 6, well: 5, cut: 3.5, crop: 4, garden: 19, micro: 10, field: 25 };
    const dirs = wide => ({ all: wide ? [-0.8, 0.4, 0.5] : [-0.34, 0.62, 0.8], garden: wide ? [-0.75, 0.62, 0.3] : [-0.3, 0.85, 0.8], micro: wide ? [-0.62, 0.62, -0.75] : [-0.3, 0.8, -0.8], field: wide ? [-0.45, 0.42, 0.85] : [-0.35, 0.6, 0.9], well: [-0.9, 0.42, 0.5], pump: [-0.85, 0.5, -0.4], cut: [0.3, 0.2, -0.95], crop: [-0.7, 0.62, 0.55], top: wide ? [-0.001, 1, 0] : [0, 1, 0.001] });
    let where = "film", anim = null, auto = true, lift = 0, U = 0, X = 0, blend = null, dirty = true, grown = -9, scNow = 0, shadeAt = 0, hudAt = 0, slow = 0, fast = 0, resized = true, last = performance.now(), queued = 0, frames = 40, idle = 0, shown = false, first = true;
    const side = () => innerWidth >= 900, room = () => Math.max(120, h - lift * 2 * h), go = (v, now) => {
      view = v; const [c, d] = focus[v === "top" ? "all" : v], a = w / room(), fit = (a < 1 ? Math.min(1.9, (v === "pump" ? 1.3 : v === "garden" ? 1.55 : fitK[v]) / a) : v === "all" ? 1.04 : 1) * h / room() * (where === "lab" && !side() ? 0.86 : 1);
      const to = c.clone().addScaledVector(V(...dirs(a > 1)[v]).normalize(), d * fit * (v === "top" ? 1.3 : 1));
      anim = { t: performance.now(), ms: now || calm ? 1 : 1100, a: ctl.target.clone(), b: c.clone(), c: cam.position.clone(), d: to, f: cam.fov }; farm.rows.visible = v !== "pump"; life.cut.visible = v === "cut"; shadeAt = 0; press($("views"), "v", v); poke();
    };
    const fly = now => { if (!anim) return; const t = Math.min(1, (now - anim.t) / anim.ms), e = t * t * (3 - 2 * t); ctl.target.lerpVectors(anim.a, anim.b, e); cam.position.lerpVectors(anim.c, anim.d, e); cam.fov = anim.f + (36 - anim.f) * e; if (t === 1) anim = null; };
    const setScene = i => { if (i === scNow) return; scNow = i; life.setScene(i); grown = -9; dirty = true; };
    const directors = { season: [[0, "all"], [21, "garden"], [29, "field"], [45, "garden"], [58, "field"], [70, "cut"], [84, "all"], [96, "garden"], [102, "micro"], [108, "cut"], [118, "crop"], [131, "garden"], [146, "crop"], [161, "all"]], day: [[0, "all"], [5.3, "well"], [6.6, "field"], [8.4, "cut"], [10.5, "garden"], [13.2, "all"], [18.4, "pump"], [19.6, "garden"], [20.35, "micro"], [20.8, "pump"], [21.4, "garden"], [22.3, "all"]] };
    const direct = () => { if (!auto || !playing) return; const x = mode === "season" ? T : hour; let v = "all"; for (const [a, b] of directors[mode]) if (x >= a) v = b; if (v !== view) go(v); };

    // ---------- Три способа показать сцену ----------
    const text = k => { const s = life.sky.uTextK; s.value += (k * 0.95 - s.value) * (calm ? 1 : 0.12); if (s.value < 0.004) s.value = 0; };
    const shoot = {
      film(dt) {
        const u = Math.min(spot(), LAB - 0.001); U += (u - U) * (calm || Math.abs(u - U) > 1.3 ? 1 : 1 - Math.exp(-dt * 7)); const s = cine.at(U, w < h), t = cine.shoot(cam, s, w, h);
        if (blend) { blend.k = Math.min(1, blend.k + dt / 0.9); const e = blend.k * blend.k * (3 - 2 * blend.k); cam.position.lerpVectors(blend.p, cam.position, e); t.lerpVectors(blend.t, t, e); cam.lookAt(t); cam.updateMatrixWorld(); if (blend.k === 1) blend = null; }
        if (farm.assemble(s.x)) { dirty = true; grown = -9; } view = s.view; farm.rows.visible = true; life.cut.visible = s.cut; life.crate.visible = s.x >= 10;
        cine.box(cam, ...cine.place(w < h), calm ? 0 : 0.25); cine.say(U < 0.28 ? "Автоферма" : s.day ? (x => `${Math.floor(x)}:${x % 1 ? "30" : "00"}`)(Math.floor((s.T % 1) * 48 + 0.02) / 2) : named(s.T), first || calm); cine.tick(dt); text(1);
        return { t: s.T, quick: !s.day, target: t, noon: s.h, r: s.r, at: V(s.foot[0], 0, s.foot[1]), msg: () => U < 0.28 || (U > LAB - 0.05) ? "" : s.day ? dayEvent(life, (s.T % 1) * 24) : eventAt(Math.floor(s.T), 0) };
      },
      lab(dt, now, real) {
        if (playing) {
          if (mode === "season") { T += real * 2.7; if (T >= LAST) { T = LAST; stop(); } $("day").value = Math.round(T); day = Math.floor(T); }
          else { hour += real * 0.62; if (hour >= 24) { hour = 24; stop(); } $("hour").value = hour; }
          direct();
        }
        const aside = side(); lift += ((aside ? 0 : covered() / h / 2) - lift) * (calm ? 1 : 0.2); fly(now); ctl.autoRotate = playing && auto && !anim && !calm && view !== "cut"; ctl.update(); cam.aspect = w / h; cam.setViewOffset(w, h, aside ? -Math.min(0.2 * w, 250) : 0, lift * h, w, h); cam.updateMatrixWorld(); text(0);
        return { t: mode === "season" ? T : day + Math.min(hour, 23.99) / 24, quick: mode === "season", target: ctl.target, r: sunR[view] || 44, at: focus[view === "top" ? "all" : view][0], tags: 10, free: { top: aside ? 180 : 70, y0: aside ? 70 : 4, y1: aside ? h - 20 : h - covered() - 40, x0: aside ? panel.getBoundingClientRect().right : 0 }, msg: () => readout(life) };
      },
      build(dt, now) {
        const line = innerWidth < 900 ? bstage.getBoundingClientRect().bottom + 110 : innerHeight * 0.5; let x = 0; steps.forEach((li, i) => { const r = li.getBoundingClientRect(); if (r.top < line) x = i + cl((line - r.top) / Math.min(r.height, 280), 0, 1); });
        X += (x - X) * (calm || Math.abs(x - X) > 2.5 ? 1 : 1 - Math.exp(-dt * 6)); if (Math.abs(x - X) > 0.002) idle = 0;
        const i = Math.min(steps.length - 1, Math.floor(x)); if (steps.at !== i) { if (steps.at >= 0) steps[steps.at].classList.remove("at"); steps[steps.at = i].classList.add("at"); go(F.build[i].show, first); }
        if (farm.assemble(X)) { dirty = true; grown = -9; } lift = 0; fly(now); ctl.autoRotate = false; ctl.update(); cam.aspect = w / h; cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); text(0); life.crate.visible = false;
        let d = X >= 7.4 ? 60 : X >= 3.02 ? 31 : 20; while (SC[0].rain[d] > 5) d++; // стройку показываем в ясный день
        return { t: d, quick: true, target: ctl.target, r: sunR[view] || 44, at: focus[view === "top" ? "all" : view][0], tags: X + 0.12, free: { top: 0, y0: 4, y1: h - 8 }, film: X > 7.95 };
      },
    };

    // ---------- Кадр ----------
    const hud = (s, msg) => {
      if (where === "lab") $("hud").innerHTML = mode === "season" ? `<b>${esc(named(s.d))}</b><span class="dup">ночью ${deg(s.lo)}, днём ${deg(s.hi)}</span><span>земля ${deg(s.soil)}${s.rain >= 0.5 ? `, дождь ${n(s.rain)} мм` : ""}</span>` : `<b>${clock(hour)}</b><span class="dup">${esc(named(s.d))}, ${deg(s.air)}</span>${s.d > 40 && s.d < 155 ? `<span>под плёнкой ${deg(s.inside)}</span>` : ""}<span>вода в баках ${deg(s.tank)}</span>`;
      if ($("evt").textContent !== msg) $("evt").textContent = msg;
    };
    const turn = to => { // смена режима: камера перелетает, а не прыгает
      if (to === where) return; const was = where; where = to; ctl.enabled = to !== "film"; $("hud").hidden = to !== "lab"; untag(); grown = -9; dirty = true; anim = null;
      if (to === "film") { playing = false; label(); blend = was === "lab" ? { k: 0, p: cam.position.clone(), t: ctl.target.clone() } : null; setScene(0); farm.rows.visible = true; }
      else { const s = cine.at(U, w < h); if (was === "film") { const d = cam.position.distanceTo(focus.all[0]); ctl.target.copy(cam.position).add(cam.getWorldDirection(q).multiplyScalar(Math.min(d, 60))); } if (to === "lab") { farm.assemble(10); life.crate.visible = true; setScene(sc); lift = side() ? 0 : covered() / h / 2; go("all"); } else { setScene(0); steps.at = -1; X = 0; } }
    };
    const frame = now => {
      queued = 0; if (!shown || document.hidden) return;
      if (!playing && !anim && !rolling && !blend && idle > 200 && now - last < 45) return loop(); // стоим - бережём батарею
      const real = Math.min(0.25, (now - last) / 1000), dt = calm ? 0.033 : Math.min(0.08, real); last = now; idle++; if (resized && !fit()) return;
      if (where !== "build") turn(covered() > cover * 0.3 ? "lab" : "film");
      const s = shoot[where](dt, now, real);
      if (Math.abs(s.t - grown) > 0.2) { dirty = farm.setDay(Math.min(LAST, s.t), scNow) || dirty; grown = s.t; }
      const L = life.frame(Math.min(LAST + 0.99, s.t), dt, s.quick, view, s.target, s.noon); zoneNow = L.fill && !s.quick ? 7 : L.zone;
      if (s.film !== undefined) life.film.m.visible = life.film.bar.visible = life.film.motor.visible = s.film && farm.rows.visible;
      if (now - shadeAt > (low > 1 ? 500 : low ? 250 : 120) && life.aim(R, s.at, s.r, dirty || playing)) { R.shadowMap.needsUpdate = true; shadeAt = now; dirty = false; }
      R.render(scene, cam); if (s.tags) place(s.free, s.tags);
      if (now - hudAt > 90 || calm) { hudAt = now; if (s.msg) hud(L, s.msg() || ""); }
      if (first) { first = false; const p = $("poster"); p.classList.add("off"); setTimeout(() => { p.hidden = true; }, 900); const m = bstage.querySelector(".wait"); if (m) m.remove(); }
      // Подстройка под телефон: сначала меньше точек, потом проще тени и реже трава
      if (real > 0.045) slow++; else if (real < 0.022) fast++;
      if (slow > 24) { slow = fast = 0; if (ratio > 0.8) { ratio = Math.max(0.75, ratio * 0.8); size(); } else if (low < 2) { low++; sunL.shadow.mapSize.set(1024, 1024); if (sunL.shadow.map) { sunL.shadow.map.dispose(); sunL.shadow.map = null; } farm.M.tufts.count = Math.round(farm.M.tufts.count * 0.45); R.shadowMap.needsUpdate = true; } }
      if (fast > 240) { slow = fast = 0; if (ratio < maxR && !low) { ratio = Math.min(maxR, ratio * 1.2); size(); } }
      if (!calm || playing || anim || --frames > 0) loop();
    };
    const loop = () => { if (!queued) queued = requestAnimationFrame(frame); }, poke = () => { if (!shown) return; frames = 45; idle = 0; if (!queued) last = performance.now(); loop(); };
    const size = () => { resized = true; measure(); poke(); }, fit = () => { resized = false; const a = box.clientWidth, b = box.clientHeight; if (!a || !b) return false; w = a; h = b; R.setPixelRatio(ratio); R.setSize(w, h, false); return true; }; // холст при смене размера гаснет, поэтому меняем его прямо перед отрисовкой
    const stop = () => { playing = false; label(); poke(); };
    const label = () => { $("play").textContent = playing ? "Пауза" : mode === "season" ? (T >= LAST ? "Сезон заново" : "Запустить сезон") : hour >= 24 ? "Сутки заново" : "Запустить сутки"; };
    const setMode = m => {
      mode = m; playing = false; press($("modes"), "m", m); $("t-hour").hidden = m !== "day"; tip();
      if (m === "day") { const S = SC[sc]; day = Math.floor(T); if (!S.pot[day]) day = S.pot.reduce((b, x, i) => x > S.pot[b] ? i : b, 0); $("day").value = day; } else T = +$("day").value;
      auto = true; grown = -9; dirty = true; life.bodiesReset(); label(); readout(life); poke();
    };

    // ---------- Кнопки пульта ----------
    $("views").innerHTML = [["all", "Все участки"], ["garden", "Огород"], ["micro", "Микро ферма"], ["field", "Картофель"], ["cut", "Под землёй"], ["crop", "Урожай"], ["well", "Скважина"], ["pump", "Баки"], ["top", "Сверху"]].map(v => `<button type="button" data-v="${v[0]}">${v[1]}</button>`).join("");
    $("views").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { auto = false; go(b.dataset.v); } });
    $("scenes").innerHTML = SC.map((s, i) => `<button type="button" data-s="${i}">${esc(s.name)}</button>`).join("");
    $("scenes").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; sc = +b.dataset.s; if (where === "lab") setScene(sc); press($("scenes"), "s", sc); strip(); tip(); readout(life); poke(); });
    $("modes").addEventListener("click", e => { const b = e.target.closest("button"); if (b) setMode(b.dataset.m); });
    $("day").max = LAST; $("day").value = T;
    $("day").addEventListener("input", () => { day = +$("day").value; T = day; if (mode === "season") { playing = false; label(); } readout(life); poke(); });
    $("hour").addEventListener("input", () => { hour = +$("hour").value; playing = false; label(); readout(life); poke(); });
    $("play").addEventListener("click", () => { playing = !playing; if (playing) { auto = true; if (mode === "season" && T >= LAST - 0.01) T = 0; if (mode === "day" && hour >= 23.99) hour = 0; } label(); poke(); });
    ctl.addEventListener("start", () => { anim = null; auto = false; idle = 0; }); ctl.addEventListener("change", () => { if (calm) loop(); });
    data.poke = poke; data.onStart.push(() => { life.setStart(data.start); poke(); }); life.setStart(data.start);

    new ResizeObserver(size).observe(box); new ResizeObserver(() => { measure(); poke(); }).observe(film);
    new IntersectionObserver(e => { shown = e[e.length - 1].isIntersecting; if (shown) poke(); }).observe(box);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) poke(); });
    el.addEventListener("webglcontextrestored", () => { dirty = true; poke(); });
    mount = host => { if (box.parentNode === host) return; host.prepend(box); turn(host === bstage ? "build" : "film"); size(); };
    life.setScene(0); press($("scenes"), "s", 0); setMode("season"); mount(window.Ferma.view === "build" ? bstage : stage);
    window.farmSim = { R, life, farm, cine, cam, ctl, get where() { return where; }, get u() { return U; }, get ratio() { return ratio; }, get low() { return low; }, eventAt, dayEvent }; // этим же пользуется tools/render_video.js
  };

  // Сцена собирается, когда её впервые открыли, и после первого кадра страницы: до этого на экране готовый снимок
  const lost = e => { const t = `3D-модель не открылась: ${e.message}. Остальной сайт работает, а сезон можно посмотреть на видео ниже.`, m = bstage.querySelector(".wait"); if (m) m.textContent = t; for (const x of panel.children) x.hidden = x.id !== "tip"; $("tip").textContent = t; $("roll").hidden = true; };
  const need = () => {
    if (booted) return; booted = true; const f = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('800 80px "Sofia Sans Extra Condensed"', "Автоферма 0123"), new Promise(r => setTimeout(r, 2500))]).catch(() => 0) : Promise.resolve();
    f.then(() => new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)))).then(boot).catch(lost);
  };
  addEventListener("scroll", () => { if (window.Ferma.view === "farm") fade(); if (data.poke) data.poke(); }, { passive: true });
  strip(); press($("modes"), "m", "season"); readout(null); tip(); measure();
  hooks.farm = { enter: () => { measure(); mount(stage); need(); }, leave: halt }; hooks.build = { enter: () => { mount(bstage); need(); } };
  window.Ferma.start();
}
