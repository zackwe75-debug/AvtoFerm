// Режиссура: буквы на небе и точки съёмки. Одни и те же для сайта и для видео.
// window.farmCine(THREE, farm, life) -> { say(текст), tick(dt), box(камера, отступ, ширина), at(глава, вертикально ли), shoot(камера, кадр, w, h) }
window.farmCine = function (THREE, farm, life) {
  "use strict";
  const V = (x, y, z) => new THREE.Vector3(x, y, z), FONT = '"Sofia Sans Extra Condensed","Arial Narrow",sans-serif';
  const c = document.createElement("canvas"), g = c.getContext("2d"), W = c.width = 1536, H = c.height = 512;
  c.lang = "ru"; c.setAttribute("aria-hidden", "true"); c.style.cssText = "position:absolute;width:0;height:0;visibility:hidden"; document.body.append(c); // язык нужен шрифту: без него «т» рисуется как «m»
  const tex = new THREE.CanvasTexture(c), u = life.sky; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.encoding = THREE.LinearEncoding; u.uText.value = tex;
  // Буквы вырастают от линии земли: у каждой своя пружина, поэтому слово всходит волной
  let now = "", old = [], glyphs = [], live = 0, size = 0;
  const spring = t => t <= 0 ? 0 : 1 - Math.exp(-7 * t) * Math.cos(9 * t);
  const layout = s => { g.font = `800 ${H * 0.98}px ${FONT}`; const w = g.measureText(s).width, k = Math.min(1, (W - 24) / w); size = H * 0.98 * k; g.font = `800 ${size}px ${FONT}`; let x = (W - g.measureText(s).width) / 2; const all = x; return [...s].map((ch, i) => { const q = { ch, x: all + g.measureText(s.slice(0, i)).width, t: 0 }; return q; }); };
  const paint = () => { g.clearRect(0, 0, W, H); g.fillStyle = "#fff"; g.textBaseline = "alphabetic"; const base = H * 0.86; for (const q of glyphs) { const k = spring(q.t); if (k <= 0.01) continue; g.save(); g.translate(q.x, base); g.scale(1, k); g.fillText(q.ch, 0, 0); g.restore(); } tex.needsUpdate = true; };
  // Меняются только те буквы, которые стали другими: «12 мая» -> «13 мая» двигает одну цифру
  const say = (s, still) => { if (s === now) return; const L = layout(s), was = glyphs, same = was.length === L.length; glyphs = L.map((q, i) => { const p = same ? was[i] : null; q.t = still ? 9 : p && p.ch === q.ch ? p.t : same ? 0.12 : -0.045 * i; return q; }); now = s; live = 2; paint(); };
  const tick = dt => { if (live <= 0) return; live -= dt; for (const q of glyphs) q.t += dt; paint(); };
  // Надпись стоит на горизонте. Сопка закрывает только хвостики букв, дом и деревья - не больше трети.
  // x, k - отступ слева и ширина в долях экрана
  const p = V(), q = V(), FAR = [50, 75, 105, 145, 200, 270, 360]; let base = null;
  const box = (cam, x, k, soft) => {
    const x0 = -1 + x * 2, bw = k * 2, bh = bw * cam.aspect * (H / W), cap = bh * size * 0.7 / H; let hill = -9, tall = -9, n = 0;
    for (let i = 0; i <= 16; i++) { p.set(x0 + bw * i / 16, 0, 0.5).unproject(cam).sub(cam.position); p.y = 0; p.normalize(); for (const d of FAR) { q.copy(cam.position).addScaledVector(p, d); q.y = farm.h(q.x, q.z); q.project(cam); if (q.z < 1) hill = Math.max(hill, q.y); } }
    for (const t of farm.peaks) { q.copy(t).project(cam); if (q.z < 1 && q.x > x0 && q.x < x0 + bw) { tall = Math.max(tall, q.y); n++; } }
    const y = Math.min(0.94 - cap, Math.max(hill, tall - (n > 3 ? -0.05 : 0.34) * cap)); // целый ряд деревьев закрыл бы надпись, одно дерево её украшает
    base = base === null || !soft ? y : base + (y - base) * soft;
    u.uBox.value.set(x0, base - bh * 0.14, x0 + bw, base + bh * 0.86); return base;
  };
  // Точки съёмки: откуда, куда по сторонам света (x, z), угол обзора, на какой высоте экрана горизонт (0 - верх).
  // tall - телефон вертикально, wide - экран компьютера; r - радиус теней
  const poses = {
    hero: { tall: [[-27, 12, 42], [-1, -14], 36, 0.27], wide: [[-44, 10, 26], [4, -14], 30, 0.42], r: 44 },
    site: { tall: [[-31, 13, 30], [-1, -16], 38, 0.27], wide: [[-46, 11, 14], [4, -18], 30, 0.42], r: 44 },
    rows0: { tall: [[-15.5, 3.4, 25], [-1, -10], 38, 0.3], wide: [[-22, 3.6, 22], [2, -8], 32, 0.42], r: 25 },
    rows1: { tall: [[-14.5, 2.8, 16], [-1, -14], 38, 0.3], wide: [[-20, 2.8, 14], [2, -14], 32, 0.42], r: 25 },
    film0: { tall: [[-15, 6.4, -3], [-0.8, -30], 40, 0.25], wide: [[-21, 6, -13], [0, -32], 34, 0.38], r: 20 },
    film1: { tall: [[-12, 5, -7], [-0.8, -31], 40, 0.25], wide: [[-18, 5, -17], [0, -32.5], 34, 0.38], r: 20 },
    down: { tall: [[-7.5, 2.2, -25.4], [-5.4, -17], 44, 0.24], wide: [[-8.5, 2.2, -26], [-5.2, -17], 34, 0.42], r: 8 },
    cut0: { tall: [[-5.2, 1.2, -23.8], [-5.75, -18.6], 44, 0.25], wide: [[-5, 0.98, -24.2], [-5.2, -18.6], 32, 0.41], r: 5, view: "cut" },
    cut1: { tall: [[-5.7, 1.05, -23], [-5.75, -18.6], 44, 0.25], wide: [[-6, 0.88, -23.4], [-5.4, -18.6], 32, 0.41], r: 5, view: "cut" },
    micro0: { tall: [[-4, 5.6, -58], [9.8, -41.4], 37, 0.28], wide: [[-8, 5, -54], [7.5, -40.5], 32, 0.4], r: 11, view: "micro" },
    micro1: { tall: [[1.5, 5.2, -57.5], [9.6, -41.4], 36, 0.28], wide: [[-4, 4.6, -56], [7.6, -40.5], 32, 0.4], r: 11, view: "micro" },
    day0: { tall: [[-23, 10, 38], [-1, -14], 36, 0.27], wide: [[-42, 9, 24], [4, -14], 30, 0.42], r: 44 },
    day1: { tall: [[-17, 7, 0], [-0.8, -30], 40, 0.25], wide: [[-25, 7, -9], [0, -31], 34, 0.38], r: 24 },
    dig0: { tall: [[-7.2, 1.7, -14.2], [-9.4, -21.6], 40, 0.27], wide: [[-16.3, 2.05, -28.4], [-6.6, -18], 34, 0.41], r: 8 },
    dig1: { tall: [[-7.8, 1.4, -15.6], [-9.5, -21.6], 40, 0.27], wide: [[-14.7, 1.75, -27.5], [-7.2, -20], 34, 0.41], r: 6 },
    end: { tall: [[-30, 11, 34], [-1, -14], 36, 0.27], wide: [[-46, 9, 20], [4, -14], 30, 0.42], r: 44 },
  };
  // Сценарий прокрутки. u - глава (0 - заставка, 1 - стройка и так далее), T - день сезона, x - сколько слоёв собрано, h - час света; day - идут настоящие сутки
  const film = [
    [0, 91, 10, 8.6, "hero"], [0.3, 91, 10, 8.6, "hero"], [0.95, 8, 0, 9, "site"],
    [1.1, 9, 0, 9, "site"], [1.9, 28, 10, 9.6, "hero"],
    [2.2, 29, 10, 8.8, "rows0"], [2.95, 39, 10, 8.8, "rows1"],
    [3.25, 42, 10, 9, "film0"], [3.9, 60, 10, 9, "film1"],
    [4.12, 63, 10, 9.4, "down"], [4.28, 66, 10, 10, "cut0"], [4.9, 84, 10, 10, "cut1"],
    [5.15, 86, 10, 9.6, "micro0"], [5.9, 91, 10, 9.6, "micro1"],
    [6.02, 91 + 4.6 / 24, 10, 0, "day0", 1], [6.42, 91 + 11 / 24, 10, 0, "day0", 1], [6.6, 91 + 17.5 / 24, 10, 0, "day1", 1], [6.85, 91 + 21.2 / 24, 10, 0, "day1", 1], [6.98, 91 + 23.9 / 24, 10, 0, "day0", 1],
    [7.02, 116, 10, 9, "dig0"], [7.2, 121, 10, 9, "dig0"], [7.9, 136, 10, 9, "dig1"],
    [8.25, 148, 10, 16, "end"], [8.9, 168, 10, 17.3, "end"], [10, 168, 10, 17.3, "end"],
  ].map(([u, T, x, h, p, day]) => ({ u, T, x, h, p, day: !!day }));
  const ss = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t, mv = (a, b, t) => a.map((q, i) => mix(q, b[i], t));
  const at = (u, tall) => {
    let i = 0; while (i < film.length - 2 && film[i + 1].u <= u) i++; const a = film[i], b = film[i + 1], t = Math.max(0, Math.min(1, (u - a.u) / (b.u - a.u))), jump = a.day !== b.day, k = jump ? (t < 0.5 ? 0 : 1) : t, e = jump ? k : ss(t), A = poses[a.p], B = poses[b.p], w = tall ? "tall" : "wide";
    return { T: mix(a.T, b.T, k), x: mix(a.x, b.x, k), h: mix(a.h, b.h, e), day: jump ? (k ? b.day : a.day) : a.day, cam: mv(A[w][0], B[w][0], e), to: mv(A[w][1], B[w][1], e), fov: mix(A[w][2], B[w][2], e), hz: mix(A[w][3], B[w][3], e), r: (e < 0.5 ? A : B).r, foot: (e < 0.5 ? A : B)[w][1], view: (e < 0.5 ? A : B).view || "all", cut: A.view === "cut" || B.view === "cut" };
  };
  // Ставит камеру по сценарию. Внизу телефона и слева на компьютере лежит карточка с текстом, поэтому сцена сдвинута от неё
  const LIFT = 0.05, aimed = V();
  const shoot = (cam, q, w, h) => {
    const tall = w < h, up = tall ? LIFT : 0, d = Math.hypot(q.to[0] - q.cam[0], q.to[1] - q.cam[2]), pitch = Math.atan((0.5 - up - q.hz) * 2 * Math.tan(q.fov * Math.PI / 360));
    cam.fov = q.fov; cam.aspect = w / h; cam.setViewOffset(w, h, tall ? 0 : -w * 0.1, up * h, w, h); cam.updateProjectionMatrix();
    cam.position.set(...q.cam); aimed.set(q.to[0], q.cam[1] - d * Math.tan(pitch), q.to[1]); cam.lookAt(aimed); cam.updateMatrixWorld(); return aimed;
  };
  const place = w => w ? [0.05, 0.9] : [0.43, 0.52];
  return { say, tick, box, poses, film, at, shoot, place, V, get text() { return now; } };
};
