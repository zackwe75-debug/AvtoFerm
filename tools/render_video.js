// Видео симуляции: проходит сценарий из web/cine.js кадр за кадром и пишет вертикальный MP4, 66 секунд.
//   node tools/render_video.js часть.mp4 [с какой секунды] [по какую]
// Нужны playwright и ffmpeg. THREE_DIR - папка пакета three 0.147, FONTS - css со шрифтами, если сети нет.
// Части считаются отдельно и склеиваются: ffmpeg -f concat -i список.txt -c copy film.mp4
const { chromium } = require("playwright"), { spawn } = require("child_process"), fs = require("fs"), path = require("path"), http = require("http");
const [OUT, FROM = 0, TO = 66] = process.argv.slice(2), FPS = +process.env.FPS || 30, W = +process.env.WIDTH || 1080, H = Math.round(W * 16 / 9), WEB = path.join(__dirname, "../web/"), TD = process.env.THREE_DIR;

// Секунда -> глава прокрутки
const KEYS = [[0, 0], [3, 0.3], [5, 0.95], [5.4, 1.1], [13.4, 1.9], [14, 2.2], [18.5, 2.95], [19.1, 3.25], [24.1, 3.9], [24.9, 4.12], [25.5, 4.28], [31.5, 4.9], [32.1, 5.17], [37.3, 5.88], [37.8, 6.02], [49.8, 6.98], [50.2, 7.02], [51, 7.2], [56, 7.9], [56.8, 8.25], [60.8, 8.9], [66, 10]];

// Выполняется в странице сайта: берёт готовую сцену, останавливает её цикл и рисует свои кадры
function setup({ W, H, FPS, KEYS }) {
  window.requestAnimationFrame = () => 0;
  const { R, life, farm, cine, cam, eventAt, dayEvent } = window.farmSim, { F, n, date, span, cl, data } = window.Ferma, scene = farm.root.parent, sunL = scene.children.find(x => x.isDirectionalLight), P = F.sim.crops.find(c => c.name === "Картофель ранний"), S = F.sim, EC = F.water.ec, t1 = q => n(data.tonnes(q, EC), 1);
  R.setPixelRatio(1); R.setSize(W, H, false); if (sunL.shadow.map) { sunL.shadow.map.dispose(); sunL.shadow.map = null; } sunL.shadow.mapSize.set(2048, 2048);
  const c = document.createElement("canvas"), g = c.getContext("2d"), k = W / 1080; c.width = W; c.height = H; c.lang = "ru"; c.style.cssText = "position:absolute;visibility:hidden"; document.body.append(c);
  const DAY0 = Date.parse(F.water.season[0].d + "T00:00:00Z"), iso = d => new Date(DAY0 + cl(Math.floor(d), 0, 168) * 864e5).toISOString().slice(0, 10), named = d => date(iso(d));
  const HEAD = px => { g.font = `800 ${px}px "Sofia Sans Extra Condensed","Arial Narrow",sans-serif`; }, TEXT = (px, w = 400) => { g.font = `${w} ${px}px "Golos Text",sans-serif`; };
  const zone = l => { const h = (l.T % 1) * 24, z = life.plan(Math.floor(l.T)).findIndex(r => r && h >= r[0] && h < r[1]); return z < 0 ? dayEvent(life, h) : z === 8 ? "Микро ферма пьёт ту же тёплую воду" : z < 3 ? `Огород пьёт тёплую воду, зона ${z + 1} из 3` : z < 7 ? `Картофель пьёт из скважины, зона ${z - 2} из 4` : "Скважина наполняет баки на завтра"; };
  // Подписи: с какой секунды, по какую, заголовок, строка под ним, показывать ли событие дня
  const CAP = [
    [0.5, 3.1, "Три участка на автополиве", () => "Симуляция сезона 2027 года"],
    [5.3, 13.5, "Собираем за десять шагов", l => { const i = Math.min(F.build.length - 1, Math.floor(l.x)); return `${i + 1}. ${F.build[i].t}`; }],
    [14, 18.7, `Картофель сажаем ${span(...P.when)}`, () => `${n(F.field.plants)} кустов в ${F.field.rows.length} рядах, земля прогрелась до +8 °C`, 1],
    [19.1, 24.3, "Плёнка бережёт от заморозков", () => `Последний обычно около ${date(S.last)}, в одном сезоне из десяти позже ${date(S.last90)}`, 1],
    [25, 31.6, "Вода идёт прямо к корням", () => "Каждая капельница даёт 1,38 литра в час", 1],
    [32.2, 37.4, "Микро ферма у дома", () => `${n(F.micro.area)} м²: чеснок, фасоль, баклажан, кукуруза и тыква, вода из тех же баков`, 1],
    [37.8, 49.9, "Один день в июле", zone],
    [50.3, 56.2, "Копаем картофель", () => `По расчёту ${t1(0.5)} т с поля, в восьми сезонах из десяти от ${t1(0.1)} до ${t1(0.9)} т`, 1],
    [56.7, 60.9, "Осенью насос достать", () => `Первый заморозок обычно около ${date(S.first)}`, 1],
  ];
  const SUM = [[data.tonnes(0.5, EC), v => n(v, 1) + " т", "картофеля с поля"], [Math.round((F.water.total.reduce((a, b) => a + b)) / 10) * 10, v => n(Math.round(v / 10) * 10) + " м³", "воды за сезон"], [Math.ceil(F.water.q * 1000 / 60), v => n(v) + " л/мин", "нужно от скважины"]];
  const lines = (s, w) => { const o = [""]; for (const x of s.replace(/(\d|^|\s)(из|до|от|в|на|и|не|к) (?=\S)/g, "$1$2\u00a0").replace(/(\d) (?=[а-яА-Я+°%])/g, "$1\u00a0").split(" ")) { const a = o[o.length - 1], b = a ? a + " " + x : x; if (g.measureText(b).width > w && a) o.push(x); else o[o.length - 1] = b; } return o; };
  const rise = t => t <= 0 ? 0 : 1 - Math.exp(-7.5 * t) * Math.cos(6.5 * t), smooth = t => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); };
  const plate = (x, y, w, h, r, col) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = col; g.fill(); };
  const box = (x, y, w, h, r, col) => { g.save(); g.shadowColor = "rgba(20,30,20,.32)"; g.shadowBlur = 46 * k; g.shadowOffsetY = 14 * k; plate(x, y, w, h, r, col); g.restore(); };
  // Строка, которая меняется по ходу: старая уходит вверх, новая приходит снизу
  const roll = () => { const o = { a: "", b: "", t: 9 }; return s => { if (s !== o.b) { o.a = o.b; o.b = s; o.t = 0; } else o.t += 1 / FPS; return o; }; }, sub = CAP.map(roll), pill = roll();
  const X = 44 * k, CW = W - 2 * X, PAD = 44 * k, BOTTOM = H - 116 * k;
  const captions = (t, l) => {
    const i = CAP.findIndex(q => t >= q[0] && t < q[1]);
    if (i >= 0) {
      const [a, b, title, line, ev] = CAP[i], inn = rise(t - a), out = smooth((t - b + 0.28) / 0.28), st = sub[i](line(l)); HEAD(100 * k); const T = lines(title, CW - 2 * PAD); TEXT(41 * k); const L = lines(st.b, CW - 2 * PAD), A = lines(st.a, CW - 2 * PAD), two = i === 6 || i === 1 ? 1 : 2, rows = Math.max(two, L.length), h = PAD * 1.8 + T.length * 98 * k + 16 * k + rows * 55 * k, y = BOTTOM - h + (1 - inn + out) * (h + 180 * k);
      box(X, y, CW, h, 40 * k, "#fff"); g.textBaseline = "alphabetic"; g.fillStyle = "#24170f"; HEAD(100 * k); T.forEach((s, j) => g.fillText(s, X + PAD, y + PAD * 0.9 + (j * 98 + 78) * k));
      const y1 = y + PAD * 0.9 + T.length * 98 * k + 16 * k, e = smooth(st.t / 0.3); g.save(); g.beginPath(); g.rect(X, y1 - 6 * k, CW, rows * 55 * k + 14 * k); g.clip(); TEXT(41 * k); g.fillStyle = "#4f4036"; if (e < 1 && st.a) { g.globalAlpha = 1 - e; A.forEach((s, j) => g.fillText(s, X + PAD, y1 + (j * 55 + 40) * k - e * 40 * k)); } g.globalAlpha = st.a ? e : 1; L.forEach((s, j) => g.fillText(s, X + PAD, y1 + (j * 55 + 40) * k + (st.a ? (1 - e) * 40 * k : 0))); g.restore();
      const ps = pill(ev ? eventAt(Math.floor(l.T), 0) : ""), pe = rise(ps.t * 1.4), s = ps.b || ps.a, show = (ps.b ? pe : 1 - smooth(ps.t / 0.25)) * inn * (1 - out);
      if (s && show > 0.01) { TEXT(36 * k, 500); let q = s; while (g.measureText(q).width > CW - 64 * k) q = q.replace(/,? [^ ]+$/, ""); const w = g.measureText(q).width + 60 * k, ph = 78 * k, py = y - ph - 20 * k + (1 - show) * 30 * k; g.globalAlpha = cl(show, 0, 1); plate(X, py, w, ph, 26 * k, "#2c1b12"); g.fillStyle = "#ffe7ad"; g.fillText(q, X + 30 * k, py + 51 * k); g.globalAlpha = 1; }
    } else pill("");
    if (t > 61.2) { // Итог сезона
      const u = t - 61.2, h = 880 * k, y = BOTTOM - h + (1 - rise(u)) * (h + 200 * k); box(X, y, CW, h, 44 * k, "#fff"); g.fillStyle = "#24170f"; HEAD(100 * k); g.fillText("Итог сезона по расчёту", X + PAD, y + 118 * k);
      SUM.forEach(([v, f, t2], j) => { const e = 1 - (1 - cl((u - 0.25 - j * 0.22) / 1.1, 0, 1)) ** 3, yy = y + (190 + j * 196) * k; plate(X + PAD, yy - 24 * k, CW - 2 * PAD, 2 * k, "#e2d8ce"); HEAD(168 * k); g.fillStyle = "#0062c4"; g.fillText(f(v * e), X + PAD, yy + 128 * k); TEXT(41 * k); g.fillStyle = "#24170f"; g.textAlign = "right"; g.fillText(t2, X + CW - PAD, yy + 124 * k); g.textAlign = "left"; });
      TEXT(35 * k); g.fillStyle = "#66574b"; lines("Это вероятности по климату и воде 2,3 мСм/см, а не обещание урожая.", CW - 2 * PAD).forEach((s, j) => g.fillText(s, X + PAD, y + (800 + j * 46) * k));
    }
  };
  const at = t => { let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= t) i++; const [a, u] = KEYS[i], [b, v] = KEYS[i + 1]; return u + (v - u) * cl((t - a) / (b - a), 0, 1); };
  life.setScene(0); life.setStart(6); let grown = -9, still = true;
  window.videoFrame = (f, draw) => {
    const t = f / FPS, u = at(t), s = cine.at(u, true), T = Math.min(168.99, s.T), tg = cine.shoot(cam, s, W, H), dt = 1 / FPS; if (still) farm.u.t.value = t;
    if (farm.assemble(s.x)) grown = -9; farm.rows.visible = true; life.cut.visible = s.cut; life.crate.visible = s.x >= 10; if (Math.abs(T - grown) > 0.2) { farm.setDay(Math.min(168, T), 0); grown = T; }
    cine.box(cam, ...cine.place(true), still ? 0 : 0.25); cine.say(u < 0.28 ? "Автоферма" : s.day ? (x => `${Math.floor(x)}:${x % 1 ? "30" : "00"}`)(Math.floor((s.T % 1) * 48 + 0.02) / 2) : named(s.T), still && f > 0); cine.tick(dt); life.sky.uTextK.value = 0.95;
    life.frame(T, dt, !s.day, s.view, tg, s.h); still = false; g.clearRect(0, 0, W, H); captions(t, { T, x: s.x }); if (!draw) return null;
    life.aim(R, { x: s.foot[0], y: 0, z: s.foot[1] }, s.r, true); R.shadowMap.needsUpdate = true; R.render(scene, cam);
    g.save(); g.globalCompositeOperation = "destination-over"; g.drawImage(R.domElement, 0, 0, W, H); g.restore(); return c.toDataURL("image/jpeg", 0.94).slice(23);
  };
}

(async () => {
  const type = { html: "text/html", js: "text/javascript", css: "text/css", webp: "image/webp" }, srv = http.createServer((q, r) => { const f = path.join(WEB, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(WEB) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": type[f.split(".").pop()] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); }).listen(0);
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] }), pg = await b.newPage({ viewport: { width: 360, height: 640 }, colorScheme: "light" });
  pg.on("pageerror", e => { console.error("ошибка страницы:", e.message, e.stack); process.exitCode = 1; });
  if (TD) await pg.route(/cdn\.jsdelivr/, r => r.fulfill({ contentType: "text/javascript", body: fs.readFileSync(path.join(TD, r.request().url().includes("OrbitControls") ? "examples/js/controls/OrbitControls.js" : "build/three.min.js")) }));
  if (process.env.FONTS) await pg.route(/fonts\.googleapis/, r => r.fulfill({ contentType: "text/css", body: fs.readFileSync(process.env.FONTS, "utf8") }));
  await pg.goto(`http://localhost:${srv.address().port}/index.html`); await pg.waitForFunction(() => window.farmSim && document.getElementById("poster").classList.contains("off"), null, { timeout: 90000 });
  await pg.evaluate(() => Promise.all(['800 90px "Sofia Sans Extra Condensed"', '400 40px "Golos Text"', '500 40px "Golos Text"'].map(f => document.fonts.load(f, "Аяё 0123 AZ"))));
  await pg.evaluate(setup, { W, H, FPS, KEYS });
  const a = Math.round(FROM * FPS), z = Math.round(TO * FPS), warm = Math.max(0, a - Math.round(1.6 * FPS)), t0 = Date.now(); for (let f = warm; f < a; f++) await pg.evaluate(f => window.videoFrame(f, false), f);
  const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-vf", "scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", process.env.CRF || "12", "-g", String(FPS), "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", OUT], { stdio: ["pipe", "inherit", "inherit"] });
  for (let f = a; f < z; f++) { const jpg = Buffer.from(await pg.evaluate(f => window.videoFrame(f, true), f), "base64"); if (process.env.STILL) fs.writeFileSync(`${OUT}.${f}.jpg`, jpg); if (!ff.stdin.write(jpg)) await new Promise(r => ff.stdin.once("drain", r)); if (f % 60 === 0 && f > a) console.log(`${path.basename(OUT)}: кадр ${f} из ${z}, ${((Date.now() - t0) / (f - a) / 1000).toFixed(2)} с на кадр`); }
  ff.stdin.end(); await new Promise(r => ff.on("close", r)); await b.close(); srv.close(); console.log(`${path.basename(OUT)} готов: ${z - a} кадров за ${Math.round((Date.now() - t0) / 1000)} с`);
})();
