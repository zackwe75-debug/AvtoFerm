// 3D для страницы «Что растить на продажу»: столбики из ящиков, овощ крупно, лестница вложений, теплица и стеллаж.
// Овощи и товары - те же модели, что в tools/goods.js. Один canvas переезжает между сценами страницы.
// window.market3d(THREE, MARKET, {calm}) -> { stage(имя, элемент), crop(id), plan(n), house("mini"|"micro", шаг), frame(now) }
window.market3d = function (THREE, D, opt) {
  "use strict";
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), TAU = Math.PI * 2;
  const calm = opt.calm, O = new T.Object3D(), ease = t => { t = cl(t); return 1 - Math.pow(1 - t, 3); };
  const bounce = t => { t = cl(t); const n = 7.5625, d = 2.75; return t < 1 / d ? n * t * t : t < 2 / d ? n * (t -= 1.5 / d) * t + 0.75 : t < 2.5 / d ? n * (t -= 2.25 / d) * t + 0.9375 : n * (t -= 2.625 / d) * t + 0.984375; };
  let seed = 5; const rnd = (a = 0, b = 1) => a + (b - a) * (seed = seed * 16807 % 2147483647) / 2147483647;

  const canvas = document.createElement("canvas"), R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 0.8; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.setClearColor(0, 0);
  canvas.setAttribute("aria-hidden", "true");

  // Лёгкие копии моделей: те же формы, но граней впятеро меньше.
  // Трубку радиуса 1 не трогать: это огурец, его форму считают по точным номерам точек
  const less = (n, k, lo) => Math.max(lo, Math.round((n || 32) * k)), low = Object.assign({}, T, {
    SphereGeometry: class extends T.SphereGeometry { constructor(r, w, h, ...a) { super(r, less(w, 0.34, 10), less(h, 0.34, 8), ...a); } },
    LatheGeometry: class extends T.LatheGeometry { constructor(p, s) { super(p.length > 40 ? p.filter((_, i) => i % 5 === 0 || i === p.length - 1) : p, less(s, 0.26, 10)); } },
    TubeGeometry: class extends T.TubeGeometry { constructor(c, a, r, b) { r === 1 ? super(c, a, r, b) : super(c, less(a, 0.3, 4), r, less(b, 0.45, 5)); } },
    IcosahedronGeometry: class extends T.IcosahedronGeometry { constructor(r, d) { super(r, Math.min(1, d || 0)); } },
    CapsuleGeometry: class extends T.CapsuleGeometry { constructor(r, l) { super(r, l, 5, 12); } },
  });
  const big = window.buildGoods(T), small = window.buildGoods(low);
  const potato = B => { const g = B.kit(); g.put(B.skin(new B.T.SphereGeometry(0.8, 44, 32), v => { v.x *= 1.32; v.y *= 0.82; v.multiplyScalar(1 + 0.05 * Math.sin(v.x * 3.1 + 1) * Math.cos(v.z * 4 + v.y * 3) + 0.025 * Math.sin(v.y * 8 + v.x * 5)); }), B.mt("#d6ae72", 0.7), [0, 0.7, 0]); for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 0.25 + (i % 4) * 0.27, r = 0.78 * Math.sqrt(1 - Math.pow((y - 0.7) / 0.72, 2)); g.put(new B.T.SphereGeometry(0.05, 10, 8), B.mt("#a77f49", 0.8), [Math.cos(a) * r * 1.3, y, Math.sin(a) * r], null, [1.4, 0.7, 1]); } return g; };
  const cherry = (B, solo) => { const g = B.kit(), one = (x, y, z, c) => g.put(B.veg.tomato(c, 0.95), null, [x, y, z], [0, x * 3, 0.1 * x], 0.42); if (solo) { one(0, 0, 0, "#e23020"); return g; } const st = B.mt("#5c8f35", 0.6); g.put(B.tube([[-1.9, 1.3, 0], [-0.8, 1.22, 0.05], [0.6, 1.12, 0], [1.9, 0.7, -0.05]], 0.05, 24), st); [[-1.55, 0.55, 0.25], [-0.8, 0.45, -0.3], [-0.1, 0.4, 0.35], [0.62, 0.35, -0.25], [1.2, 0.2, 0.25], [1.75, 0.1, -0.2]].forEach((p, i) => { g.put(B.tube([[p[0], p[1] + 0.3, p[2]], [p[0] - 0.08, p[1] + 0.62, p[2] * 0.7], [p[0] - 0.14, 1.27 - Math.max(0, p[0] + 1) * 0.17, 0]], 0.035, 10), st); one(p[0], p[1], p[2], ["#e23020", "#e8402a", "#d92a1c", "#e8502c", "#e88a2a", "#a9b83a"][i]); }); return g; };
  const herb = B => { const g = B.kit(); for (let i = 0; i < 3; i++) { const d = B.veg.dill(); g.put(d, null, [(i - 1) * 0.5, 0, (i % 2) * 0.3], [0, i * 2, (1 - i) * 0.1]); } return g; };
  const make = (B, id, solo) => id === "potato" ? potato(B) : id === "cherry" ? cherry(B, solo) : id === "dill" ? (solo ? B.veg.dill() : herb(B)) : B.veg[id]();

  // Слить группу по материалам: вместо сотни мешей несколько
  const merge = g => {
    g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), bins = new Map();
    g.traverse(o => { if (!o.isMesh) return; const push = m => { const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); q.applyMatrix4(m); if (!q.attributes.normal) q.computeVertexNormals(); const k = o.material; if (!bins.has(k)) bins.set(k, []); bins.get(k).push(q); }; const w = inv.clone().multiply(o.matrixWorld); if (o.isInstancedMesh) { const m = new T.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); push(w.clone().multiply(m)); } } else push(w); });
    return [...bins].map(([mat, L]) => { const names = ["position", "normal"].concat(mat.map ? ["uv"] : [], mat.vertexColors ? ["color"] : []), out = new T.BufferGeometry(); for (const n of names) { const s = n === "uv" ? 2 : 3, a = new Float32Array(L.reduce((t, q) => t + q.attributes.position.count * s, 0)); let i = 0; for (const q of L) { if (q.attributes[n]) a.set(q.attributes[n].array, i); i += q.attributes.position.count * s; } out.setAttribute(n, new T.BufferAttribute(a, s)); } return { mat, geo: out }; });
  };
  const box = parts => { const b = new T.Box3(); for (const p of parts) { p.geo.computeBoundingBox(); b.union(p.geo.boundingBox); } return b; };
  // Поставить на пол, вписать самую длинную сторону в size
  const fit = (parts, size, mid) => { const b = box(parts), s = b.getSize(V()), c = b.getCenter(V()), k = size / Math.max(s.x, s.y, s.z); for (const p of parts) p.geo.translate(-c.x, mid ? -c.y : -b.min.y, -c.z).scale(k, k, k); return s.multiplyScalar(k); };
  const solid = (parts, g) => { for (const p of parts) { const m = new T.Mesh(p.geo, p.mat), clear = p.mat.transparent; m.castShadow = !clear; m.receiveShadow = !clear; g.add(m); } return g; };

  // ---------- Свет ----------
  const env = (() => { const s = new T.Scene(), add = (x, y, z, w, h, k, c) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c || "#fff").multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }; s.add(new T.Mesh(new T.SphereGeometry(20, 24, 12), new T.MeshBasicMaterial({ color: "#8f7f88", side: T.BackSide }))); add(0, 9, 2, 12, 8, 4.4); add(-9, 4, 5, 5, 8, 3, "#fff1dc"); add(9, 3, 2, 3, 8, 2, "#ffdbe6"); add(0, -8, 0, 20, 20, 0.35, "#8a3a5c"); return new T.PMREMGenerator(R).fromScene(s, 0.03).texture; })();
  const world = () => { const s = new T.Scene(), sun = new T.DirectionalLight("#fff0d8", 2.1), floor = new T.Mesh(new T.PlaneGeometry(80, 40).rotateX(-Math.PI / 2), new T.ShadowMaterial({ color: "#1d0211", opacity: 0.42 })); s.environment = env; sun.castShadow = true; sun.shadow.mapSize.set(2048, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 5; floor.receiveShadow = true; s.add(sun, sun.target, floor); s.sun = sun; s.light = (p, t, w, h) => { sun.position.copy(p); sun.target.position.copy(t); const c = sun.shadow.camera; c.left = -w; c.right = w; c.top = h; c.bottom = -h; c.near = 1; c.far = 40; c.updateProjectionMatrix(); }; return s; };

  // Горка в ящике: слои со сдвигом на полшага, каждый овощ падает на своё место
  class Heap {
    constructor(scene, parts, size, n, a, long, r) {
      this.t = 0; this.a = a; this.L = []; const nx = long ? 1 : Math.max(1, Math.floor(a.w / (2 * r) + 0.15)), nz = Math.max(1, Math.floor(a.d / (2 * r) + 0.15));
      for (let l = 0; l < 4; l++) { const X = long ? 1 : nx - l, Z = nz - l; if (X < 1 || Z < 1) break; for (let i = 0; i < X; i++) for (let j = 0; j < Z; j++) if (this.L.length < n) this.L.push({ x: a.x + (i - (X - 1) / 2) * a.w / Math.max(1, nx) + rnd(-0.015, 0.015), z: (j - (Z - 1) / 2) * a.d / nz + rnd(-0.01, 0.01), y: a.y + r + l * r * 1.5, q: new T.Quaternion().setFromEuler(long ? new T.Euler(rnd(0, TAU), rnd(-0.12, 0.12), rnd(-0.05, 0.05)) : new T.Euler(rnd(-0.7, 0.7), rnd(0, TAU), rnd(-0.7, 0.7))), k: rnd(0.93, 1.05) }); }
      this.m = parts.map(x => { const m = new T.InstancedMesh(x.geo, x.mat, this.L.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return m; });
    }
    step(dt) { const end = this.L.length * 0.045 + 0.75; if (this.t > end) return false; this.t += dt; const e = new T.Quaternion(), X = V(1, 0, 0.4).normalize(); this.L.forEach((p, i) => { const u = (this.t - i * 0.045) / 0.7, k = bounce(u); O.position.set(p.x, p.y + (1 - k) * 2.6, p.z); O.quaternion.copy(p.q).multiply(e.setFromAxisAngle(X, (1 - cl(u)) * 3)); O.scale.setScalar(u > 0 ? p.k : 0.0001); O.updateMatrix(); for (const m of this.m) m.setMatrixAt(i, O.matrix); }); for (const m of this.m) { m.count = this.L.length; m.instanceMatrix.needsUpdate = true; } return true; }
    settle() { this.t = this.L.length * 0.045 + 0.74; this.step(0.005); }
  }
  // ---------- Физика: шары и цепочки шаров, которые падают и катятся по полу ----------
  // Круглый овощ - одна точка, длинный - три на жёсткой оси. Метод связей: сдвинуть, исправить, повторить
  class Pile {
    constructor(scene, parts, size, n, area, long, rad) {
      this.n = n; this.k = long ? 3 : 1; this.r = rad; this.half = long ? size.x / 2 - rad : 0; this.area = area; this.t = 0; this.rest = 0;
      this.p = Array.from({ length: n * this.k }, () => V()); this.q = this.p.map(p => p.clone()); this.on = 0; this.rot = Array.from({ length: n }, () => new T.Quaternion().setFromEuler(new T.Euler(rnd(0, TAU), rnd(0, TAU), rnd(0, TAU))));
      this.m = parts.map(x => { const m = new T.InstancedMesh(x.geo, x.mat, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); return m; });
    }
    spawn(i) { const a = this.area, x = a.x + rnd(-0.5, 0.5) * a.w * 0.5, z = a.z + rnd(-0.5, 0.5) * a.d * 0.5, y = a.y + 1.5 + rnd(0, 0.4), an = rnd(-0.5, 0.5); for (let j = 0; j < this.k; j++) { const s = (j - (this.k - 1) / 2) * this.half; this.p[i * this.k + j].set(x + Math.cos(an) * s, y + s * 0.4, z + Math.sin(an) * s); this.q[i * this.k + j].copy(this.p[i * this.k + j]); } }
    step(dt, now) {
      if (this.rest > 40) return false; const { p, q, k, r, area: a } = this, v = V(); this.t += dt;
      while (this.on < this.n && this.t > this.on * 0.055) this.spawn(this.on++);
      const N = this.on * k; let move = 0;
      for (let i = 0; i < N; i++) { v.copy(p[i]).sub(q[i]).multiplyScalar(0.985); q[i].copy(p[i]); p[i].add(v); p[i].y -= 9.8 * dt * dt; }
      for (let it = 0; it < 5; it++) {
        for (let i = 0; i < N; i++) for (let j = (Math.floor(i / k) + 1) * k; j < N; j++) { v.copy(p[j]).sub(p[i]); const d = v.length(), g = 2 * r * 0.97 - d; if (g > 0 && d > 1e-5) { v.multiplyScalar(g / d / 2); p[i].sub(v); p[j].add(v); } }
        if (k === 3) for (let i = 0; i < this.on; i++) { const A = p[i * 3], M = p[i * 3 + 1], B = p[i * 3 + 2]; v.copy(B).sub(A); const d = v.length() || 1; v.multiplyScalar((d - 2 * this.half) / d / 2); A.add(v); B.sub(v); v.copy(A).add(B).multiplyScalar(0.5); M.lerp(v, 0.7); }
        for (let i = 0; i < N; i++) { const s = p[i]; if (s.y < a.y + r) { s.y = a.y + r; s.x += (q[i].x - s.x) * 0.25; s.z += (q[i].z - s.z) * 0.25; }  }
      }
      for (let i = 0; i < N; i++) move = Math.max(move, p[i].distanceToSquared(q[i])); this.rest = this.on === this.n && (move < 2e-7 || this.t > 5) ? this.rest + 1 : 0; this.draw(); return true;
    }
    draw() {
      const v = V(), e = new T.Quaternion(), X = V(1, 0, 0);
      for (let i = 0; i < this.on; i++) {
        if (this.k === 1) { v.copy(this.p[i]).sub(this.q[i]); const L = Math.hypot(v.x, v.z); if (L > 1e-4) { e.setFromAxisAngle(V(v.z / L, 0, -v.x / L), L / this.r); this.rot[i].premultiply(e); } O.quaternion.copy(this.rot[i]); O.position.copy(this.p[i]); }
        else { O.quaternion.setFromUnitVectors(X, v.copy(this.p[i * 3 + 2]).sub(this.p[i * 3]).normalize()); O.position.copy(this.p[i * 3 + 1]); }
        O.scale.setScalar(1); O.updateMatrix(); for (const m of this.m) m.setMatrixAt(i, O.matrix);
      }
      for (const m of this.m) { m.count = this.on; m.instanceMatrix.needsUpdate = true; }
    }
    settle() { for (let i = 0; i < 420; i++) this.step(1 / 90); }
  }
  // size: длина овоща в ящике шириной 1; n: сколько насыпать; long: катится на боку
  const LOOK = { dill: { s: 0.86, n: 7 }, cherry: { s: 0.235, n: 32 }, tomato: { s: 0.33, n: 12 }, cucumber: { s: 0.66, n: 16, long: 1 }, zucchini: { s: 0.8, n: 6, long: 1 }, broccoli: { s: 0.42, n: 7 }, pepper: { s: 0.36, n: 9 }, eggplant: { s: 0.58, n: 7, long: 1 }, radish: { s: 0.42, n: 11 }, cabbage: { s: 0.46, n: 5 }, garlic: { s: 0.34, n: 12 }, beet: { s: 0.5, n: 7 }, potato: { s: 0.34, n: 15 } };
  const lay = new T.Quaternion();
  const pieces = id => { const L = LOOK[id], g = make(small, id, true), parts = merge(g); const s = box(parts).getSize(V()); if (L.long && s.x < Math.max(s.y, s.z)) for (const p of parts) s.y > s.z ? p.geo.rotateZ(Math.PI / 2) : p.geo.rotateY(Math.PI / 2); const size = fit(parts, L.s, true); return { parts, size, rad: L.long ? Math.max(0.05, Math.min(size.y, size.z) / 2) : Math.min((size.x + size.z) / 4, L.s / 2) * (id === "radish" || id === "beet" ? 1.15 : 1) }; };
  const crateGeo = (() => { const g = new T.Group(), m = small.m.wood, b = (x, y, z, X, Y, Z) => { const q = new T.Mesh(new T.BoxGeometry(x, y, z), m); q.position.set(X, Y, Z); g.add(q); }; for (const y of [0.14, 0.5, 0.86]) { for (const s of [-1, 1]) { b(1, 0.27, 0.03, 0, y, s * 0.385); b(0.03, 0.27, 0.74, s * 0.485, y, 0); } } for (const x of [-1, 1]) for (const z of [-1, 1]) b(0.07, 1, 0.07, x * 0.44, 0.5, z * 0.34); return merge(g)[0].geo; })();

  // ---------- Сцена 1: столбики из ящиков ----------
  const H = 0.62, GAP = 1.17, S1 = world(), rows = D.crops.slice().sort((a, b) => a.m2[2] - b.m2[2]), cols = [];
  {
    const list = []; rows.forEach((c, i) => { const x = (i - (rows.length - 1) / 2) * GAP, v = c.m2[2] / 1000, n = Math.max(1, Math.ceil(v - 0.12)), top = v * H; let y = 0; for (let j = 0; j < n; j++) { const h = j === n - 1 ? Math.max(0.16, top - y) : H; list.push({ x, y, h, i, j, c }); y += h; } cols.push({ c, x, top: y, n, base: y - list[list.length - 1].h, wait: (rows.length - 1 - i) * 0.09 + n * 0.09 + 0.55 }); });
    const wood = new T.InstancedMesh(crateGeo, small.m.wood, list.length), fill = new T.InstancedMesh(new T.BoxGeometry(0.92, 0.9, 0.72).translate(0, 0.45, 0), new T.MeshStandardMaterial({ roughness: 0.8 }), list.length), q = new T.Color(), C = { dill: "#3d7d2c", cherry: "#b3200f", tomato: "#b3200f", cucumber: "#2f6b22", zucchini: "#4d8a30", broccoli: "#2f6b34", pepper: "#c98a08", eggplant: "#2c1236", radish: "#a81a40", cabbage: "#7fae62", garlic: "#c9bcb8", beet: "#5c1230", potato: "#a97f45" };
    wood.castShadow = wood.receiveShadow = fill.receiveShadow = true; wood.frustumCulled = fill.frustumCulled = false; list.forEach((b, i) => { fill.setColorAt(i, q.set(C[b.c.id]).convertSRGBToLinear()); const k = 0.92 + rnd(0, 0.16); wood.setColorAt(i, q.setRGB(k, k, k)); }); S1.add(wood, fill);
    S1.place = t => { let run = false; list.forEach((b, i) => { const s = (t - (rows.length - 1 - b.i) * 0.09 - b.j * 0.09) / 0.55, up = calm ? 0 : (1 - bounce(s)) * 5; if (s < 1) run = true; O.position.set(b.x, b.y + up, 0); O.rotation.set(0, (b.i * 7 + b.j * 5) % 3 * 0.016 - 0.016, 0); O.scale.set(s < 0 && !calm ? 0.0001 : 1, b.h * 0.985, 1); O.updateMatrix(); wood.setMatrixAt(i, O.matrix); O.scale.y = Math.max(0.05, b.h - (b.j === cols[b.i].n - 1 ? 0.12 : 0)); O.scale.x *= 1; O.updateMatrix(); fill.setMatrixAt(i, O.matrix); }); wood.instanceMatrix.needsUpdate = fill.instanceMatrix.needsUpdate = true; return run; };
    for (const c of cols) { const P = pieces(c.c.id), L = LOOK[c.c.id]; c.pile = new Heap(S1, P.parts, P.size, L.n, { x: c.x, y: c.top - (LOOK[c.c.id].long ? 0.03 : 0.11), z: 0, w: 0.92, d: 0.72 }, L.long, P.rad); }
    // Зелень стоит пучками, а не катается
    const d = cols.find(c => c.c.id === "dill"), pile = d.pile, N = pile.L.length; pile.settle = function () { this.step(9); }; pile.step = function (dt) { if (this.t > 1.2) return false; this.t += dt; for (let i = 0; i < N; i++) { const k = calm ? 1 : bounce((this.t - i * 0.06) / 0.6), a = i * 2.4, r = i ? 0.25 : 0; O.position.set(this.a.x + Math.cos(a) * r * 1.2, this.a.y + 0.34 + (1 - k) * 2.6, Math.sin(a) * r * 0.75); O.rotation.set(Math.sin(a) * 0.22, a, -Math.cos(a) * 0.2 + 0.25); O.scale.setScalar(k > 0 ? 1 : 0.0001); O.updateMatrix(); for (const m of this.m) m.setMatrixAt(i, O.matrix); } for (const m of this.m) { m.count = N; m.instanceMatrix.needsUpdate = true; } return true; };
  }
  S1.light(V(5, 11, 9), V(0, 1, 0), 10.5, 6);

  // ---------- Сцена 2: овощ крупно ----------
  const S2 = world(), turn = new T.Group(), made = {}; S2.add(turn); S2.light(V(3.5, 8, 5), V(0, 0.6, 0), 4.6, 4.6);
  { const t = big.kit(); for (let i = 0; i < 5; i++) t.put(big.rbox(2.7, 0.14, 0.5, 0.03), i % 2 ? big.m.wood : big.mt("#bd8d55", 0.8), [0, -0.07, (i - 2) * 0.52]); for (const x of [-1, 1]) t.put(big.rbox(0.2, 0.16, 2.5, 0.03), big.m.woodD, [x, -0.22, 0]); t.position.y = 0.3; S2.add(solid(merge(t), new T.Group())); S2.children[S2.children.length - 1].position.y = 0.3; }
  let cur = null, curT = 0, spin = 0.5, drag = 0;
  const hero = id => made[id] || (made[id] = (() => { const g = new T.Group(), parts = merge(make(big, id)); fit(parts, { dill: 2.3, cherry: 2.7, cucumber: 2.6, zucchini: 2.6, eggplant: 2.4, potato: 2.2 }[id] || 1.95); solid(parts, g); const P = pieces(id), L = LOOK[id], few = id === "dill" ? 0 : 6, k = 0.95; for (const p of P.parts) p.geo.scale(k, k, k); P.size.multiplyScalar(k); g.pile = few ? { few, P, L } : null; return g; })());
  const show = id => { if (cur && cur.id === id) return; if (cur) { turn.remove(cur.g); if (cur.pile) for (const m of cur.pile.m) S2.remove(m); } const g = hero(id); turn.add(g); cur = { id, g }; if (g.pile) { const { few, P, L } = g.pile; cur.pile = new Pile(S2, P.parts, P.size, few, { x: 0, y: 0, z: 0.4, w: 5, d: 4.4 }, L.long, P.rad * 0.95); cur.pile.spawn = function (i) { const a = i / few * TAU + 0.5, r = 1.95 + (i % 2) * 0.22; for (let j = 0; j < this.k; j++) { const s = (j - (this.k - 1) / 2) * this.half; this.p[i * this.k + j].set(Math.cos(a) * r * 1.02 + s, 1.6 + i * 0.12, Math.sin(a) * r * 0.92 + s * 0.3); this.q[i * this.k + j].copy(this.p[i * this.k + j]); } }; if (calm) cur.pile.settle(); } curT = 0; idle = 0; };

  // ---------- Сцена 3: лестница вложений ----------
  const S3 = world(), STEP = [], W3 = 7.4; let plan = 0, planT = 9, zoom = 0;
  const SHOW = [["ec", "s-tomato", "k2so4", "tape20", "pump24", "tubers"], ["valve", "esp8", "pump", "ibc", "hose32", "rack"], ["soil", "filmmotor", "boards", "house", "xymd02", "cable4"]];
  const rack = () => { const g = big.kit(), leaf = big.mt("#5fae3a", 0.6), cup = big.mt("#e8e3da", 0.6), soil = big.mt("#4a3426", 0.9); for (const x of [-1.2, 1.2]) for (const z of [-0.45, 0.45]) g.put(big.rbox(0.08, 2.9, 0.08, 0.02), big.m.steel, [x, 1.45, z]); for (const y of [0.25, 1.35]) { g.put(big.rbox(2.5, 0.07, 1, 0.02), big.m.light, [0, y, 0]); g.put(big.rbox(2.3, 0.07, 0.2, 0.02), big.mt("#ffffff", 0.3, 0, { emissive: "#ffe9b0", emissiveIntensity: 1.4 }), [0, y + 1.02, 0]); for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const x = (i - 2.5) * 0.38, z = (j - 0.5) * 0.44; g.put(big.cyl(0.12, 0.24, 14, 0.15), cup, [x, y + 0.16, z]); g.put(big.cyl(0.13, 0.02, 14), soil, [x, y + 0.28, z]); g.put(big.cyl(0.012, 0.26, 6), leaf, [x, y + 0.4, z]); for (let k = 0; k < 4; k++) g.put(new T.SphereGeometry(0.11, 10, 6), leaf, [x + Math.cos(k * 1.57 + i) * 0.1, y + 0.46 + (k % 2) * 0.1, z + Math.sin(k * 1.57 + i) * 0.1], [0, -k * 1.57 - i, 0.3], [1, 0.18, 0.55]); } } return g; };
  const glasshouse = () => { const g = big.kit(), pc = big.mt("#dff3ff", 0.12, 0, { transparent: true, opacity: 0.34, side: T.DoubleSide, depthWrite: false }), st = big.m.steel, A = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; A.push([Math.cos(a) * 1.05, Math.sin(a) * 1.35]); } for (let k = 0; k < 6; k++) g.put(big.tube(A.map(p => [p[0], p[1], (k - 2.5) * 0.72]), 0.035, 26, 8), st); for (const i of [3, 7, 11]) g.put(big.cyl(0.03, 3.6, 8), st, [A[i][0], A[i][1], 0], [Math.PI / 2, 0, 0]); const s = new T.Mesh(new T.CylinderGeometry(1, 1, 3.6, 28, 1, true, -Math.PI / 2, Math.PI), pc); s.rotation.x = -Math.PI / 2; s.scale.set(1.05, 1, 1.35); g.add(s); for (const x of [-1.05, 1.05]) g.put(big.rbox(0.1, 0.16, 3.7, 0.02), big.m.wood, [x, 0.05, 0]); for (let i = 0; i < 6; i++) for (const x of [-0.55, 0.55]) { g.put(new T.SphereGeometry(0.3, 12, 9), big.mt("#4b9a34", 0.7), [x, 0.4, (i - 2.5) * 0.56], null, [0.9, 1.3, 0.8]); g.put(new T.SphereGeometry(0.08, 10, 8), big.mt("#e23020", 0.3), [x + (x > 0 ? 0.22 : 0.22), 0.45, (i - 2.4) * 0.56]); } return g; };
  let ready3 = false;
  const build3 = () => {
    if (ready3) return; ready3 = true; const items = window.goodsItems(big), tone = ["#ffc81e", "#f7a9bd", "#ffffff"];
    SHOW.forEach((ids, l) => {
      const g = new T.Group(), y = l * 1.0, z = -l * 1.75; g.position.set(0, 0, z); S3.add(g); const base = new T.Mesh(big.rbox(W3, y + 0.5, 1.72, 0.06), big.mt(tone[l], 0.55)); base.position.y = (y + 0.5) / 2; base.castShadow = base.receiveShadow = true; g.add(base);
      const list = ids.map((id, i) => { const o = new T.Group(), src = id === "rack" ? rack() : id === "house" ? glasshouse() : items[id].make(), parts = merge(src); const s = fit(parts, { rack: 1.5, house: 1.62, ibc: 1.2, pump: 1.4, tubers: 1.2, boards: 1.25, ec: 1.1 }[id] || 1.16), k = Math.min(1, 1.2 / Math.max(s.x, 0.01)); o.scale.setScalar(k); solid(parts, o); o.rotation.y = id === "house" ? 0.75 : id === "rack" ? 0.12 : (items[id] ? -items[id].az * Math.PI / 180 * 0.8 : 0); o.position.set((i - 2.5) * 1.2, y + 0.5, 0); o.y0 = y + 0.5; g.add(o); return o; });
      STEP.push({ g, base, list, on: l === 0 ? 1 : 0, y });
    });
  };
  S3.light(V(5, 12, 8), V(0, 1, -1.6), 6.4, 5.4);
  const setPlan = n => { build3(); if (n === plan && planT < 5) return; plan = n; planT = calm ? 9 : 0; STEP.forEach((s, l) => { s.from = s.on; s.to = l <= n ? 1 : 0; }); idle = 0; };
  const move3 = () => { let run = false; STEP.forEach((s, l) => { const a = s.from === undefined ? s.on : s.from, b = s.to === undefined ? s.on : s.to, t = (planT - (b > a ? l * 0.12 : 0)) / 0.7; s.on = calm ? b : a + (b - a) * ease(t); if (t < 1) run = true; const h = s.y + 0.5; s.g.visible = s.on > 0.001; s.base.position.y = h / 2 - (1 - s.on) * (h + 0.1); s.list.forEach((o, i) => { const q = b > a ? (planT - 0.35 - l * 0.12 - i * 0.07) / 0.6 : 1; if (q < 1) run = true; o.position.y = o.y0 - (1 - s.on) * (h + 0.1) + (b > a && !calm ? (1 - bounce(q)) * 3.4 : 0); o.visible = b > a ? q > 0 : s.on > 0.3; }); }); return run; };

  // ---------- Сцена 4: теплица по шагам, размеры в метрах из расчёта ----------
  const S4 = world(), HT = [1.3, 2.7, 4.1, 5.5, 7.6]; let hs = null, ht = 0, hGoal = 0; const cube = new T.BoxGeometry(1, 1, 1);
  S4.light(V(7, 14, 9), V(0, 0, 0), 13, 9);
  const buildHouse = k => {
    const h = D.two.houses[k], g = new T.Group(), P = [], X = h.l / 2, Z = h.w / 2, rise = h.top - h.h, ang = Math.atan2(rise, Z), sl = Math.hypot(Z, rise), at = [0, 0, 0, 0, 0];
    // деталь: шаг сборки, центр, размеры, поворот
    const add = (st, p, s, r) => P.push({ t: (st ? HT[st - 1] : 0) + at[st]++ * 0.022, p, s, r: r || [0, 0, 0] });
    for (let i = 0; i <= h.bays; i++) { const x = -X + i * h.l / h.bays; for (const z of [-Z, Z]) add(0, [x, h.h / 2, z], [0.1, h.h, 0.1]); add(0, [x, h.top / 2, 0], [0.1, h.top, 0.1]); }
    for (const z of [-Z, 0, Z]) add(1, [0, z ? h.h : h.top - 0.05, z], [h.l + 0.1, 0.15, 0.06]);
    for (const z of [-Z, Z]) add(1, [0, 0.12, z], [h.l + 0.1, 0.18, 0.04]); for (const x of [-X, X]) { add(1, [x, 0.12, 0], [0.04, 0.18, h.w]); for (const z of [-0.45, 0.45]) add(1, [x, 1, z], [0.08, 2, 0.06]); add(1, [x, 2, 0], [0.06, 0.08, 1]); }
    for (const z of [-Z, Z]) for (const s of [-1, 1]) for (const q of [X - 1.1, 0.95]) add(1, [s * q, h.h / 2, z], [2.5, 0.12, 0.03], [0, 0, s * (q > 1 ? 0.82 : -0.82)]);
    for (let i = 0; i < h.pairs; i++) { const x = -X + i * h.l / (h.pairs - 1); for (const s of [-1, 1]) add(2, [x, h.h + rise / 2 + 0.05, s * Z / 2], [0.05, 0.1, sl + 0.2], [s * ang, 0, 0]); add(2, [x, h.h + rise * 0.45, 0], [0.03, 0.13, h.w * 0.55]); }
    for (const s of [-1, 1]) for (const q of [0.33, 0.7]) add(2, [0, h.h + rise * (1 - q) + 0.12, s * Z * q], [h.l, 0.025, 0.1], [s * ang, 0, 0]);
    const m = new T.InstancedMesh(cube, big.mt("#ddb57c", 0.75), P.length), c = new T.Color(); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; P.forEach((_, i) => { const q = 0.86 + rnd(0, 0.2); m.setColorAt(i, c.setRGB(q, q, q)); }); g.add(m);
    const film = new T.MeshPhysicalMaterial({ color: "#e9f6ff", roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.3, side: T.DoubleSide, depthWrite: false }), F = new T.Group(), quad = (...v) => { const b = new T.BufferGeometry(); b.setAttribute("position", new T.Float32BufferAttribute([0, 1, 2, 0, 2, 3].slice(0, v.length === 3 ? 3 : 6).flatMap(i => v[i]), 3)); b.computeVertexNormals(); F.add(new T.Mesh(b, film)); }, e = 0.13;
    for (const s of [-1, 1]) { const z = s * (Z + e / 2); quad([-X, 0.62, z], [X, 0.62, z], [X, h.h + e, z], [-X, h.h + e, z]); quad([-X, h.h + e, z], [X, h.h + e, z], [X, h.top + e, 0], [-X, h.top + e, 0]); const x = s * (X + 0.07); quad([x, 0, -Z], [x, 0, Z], [x, h.h, Z], [x, h.h, -Z]); quad([x, h.h, -Z], [x, h.h, Z], [x, h.top + e, 0]); const roll = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, h.l, 12).rotateZ(Math.PI / 2), big.mt("#f4fbff", 0.4)); roll.position.set(0, 0.62, z); F.add(roll); } g.add(F);
    // Грядки, капельная лента, растения и бак
    const B = new T.Group(), dirt = big.mt("#4b3020", 0.95), tape = big.mt("#17181a", 0.6), beds = k === "mini" ? [-1.9, 0, 1.9].flatMap(z => [-7.05, -2.35, 2.35, 7.05].map(x => [x, z, 4.2, 1.2])) : [-1.6, 0, 1.6].flatMap(z => [-2.15, 2.15].map(x => [x, z, 4, 1])), spots = [];
    const K = k === "mini" ? ["dill", "dill", "dill", "dill", "tomato", "cucumber", "cucumber", "own", "cherry", "cherry", "cherry", "cherry"] : ["dill", "dill", "pepper", "own", "cherry", "cucumber"];
    beds.forEach(([x, z, l, w], i) => { const b = new T.Mesh(new T.BoxGeometry(l, 0.2, w), dirt); b.position.set(x, 0.1, z); b.receiveShadow = true; B.add(b); for (const o of [-1, 0, 1]) { const q = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, l + 0.4, 6).rotateZ(Math.PI / 2), tape); q.position.set(x, 0.22, z + o * w * 0.32); B.add(q); } const tall = ["cherry", "tomato", "cucumber"].includes(K[i]), low = K[i] === "dill" || K[i] === "own", n = low ? 11 : 8; for (let a = 0; a < n; a++) for (const o of low ? [-1, 0, 1] : [-1, 1]) spots.push({ k: K[i], x: x - l / 2 + (a + 0.5) * l / n, z: z + o * w * (low ? 0.3 : 0.25), h: tall ? 1.45 : low ? 0.3 : 0.6 }); });
    const leaf = new T.InstancedMesh(new T.IcosahedronGeometry(0.5, 1), new T.MeshStandardMaterial({ color: "#fff", roughness: 0.75, flatShading: true }), spots.length * 3), fruit = new T.InstancedMesh(new T.SphereGeometry(0.05, 8, 6), new T.MeshStandardMaterial({ color: "#fff", roughness: 0.35 }), spots.length * 4), GR = { dill: "#58a83a", own: "#8fc256", pepper: "#3f8a35", cherry: "#3f8b38", tomato: "#468f3a", cucumber: "#2f7d33" }, FR = { cherry: "#f03a22", tomato: "#d92a1c", cucumber: "#7fb53a", pepper: "#f2b01e" }; let li = 0, fi = 0; O.rotation.set(0, 0, 0);
    for (const s of spots) { const n = s.h > 1 ? 3 : 1; for (let i = 0; i < n; i++) { O.position.set(s.x + rnd(-0.04, 0.04), 0.2 + s.h * (i + 0.5) / n, s.z + rnd(-0.04, 0.04)); O.rotation.set(rnd(0, 3), rnd(0, 6), 0); O.scale.set(s.h > 1 ? 0.42 : 0.36, s.h / n * 1.15, 0.38); O.updateMatrix(); leaf.setMatrixAt(li, O.matrix); leaf.setColorAt(li++, c.set(GR[s.k]).multiplyScalar(rnd(0.85, 1.15)).convertSRGBToLinear()); } if (FR[s.k]) for (let i = 0; i < 4; i++) { const a = rnd(0, 6.28); O.position.set(s.x + Math.cos(a) * 0.2, 0.25 + s.h * rnd(0.15, 0.8), s.z + Math.sin(a) * 0.2); O.rotation.set(0, 0, 0); O.scale.set(1, s.k === "cucumber" ? 2.6 : 1, 1); O.updateMatrix(); fruit.setMatrixAt(fi, O.matrix); fruit.setColorAt(fi++, c.set(FR[s.k]).convertSRGBToLinear()); } }
    leaf.count = li; fruit.count = fi; leaf.castShadow = true; leaf.frustumCulled = fruit.frustumCulled = false; B.add(leaf, fruit);
    const tank = merge(window.goodsItems(big).ibc.make()); fit(tank, 1.25); const tg = solid(tank, new T.Group()), pipe = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V(X + 1.5, 0.25, 1.2), V(X + 0.8, 0.08, 0.9), V(X + 0.3, 0.08, 0), V(X - 0.1, 0.24, 0)]), 30, 0.05, 8), big.mt("#2a6fd0", 0.5)); tg.position.set(X + 1.6, 0, 1.4); const head = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, h.w - 0.8, 8).rotateX(Math.PI / 2), tape); head.position.set(X - 0.12, 0.25, 0); B.add(tg, pipe, head); g.add(B);
    const soil = new T.Mesh(new T.BoxGeometry(h.l + 5.4, 0.1, h.w + 3), big.mt("#8a6a48", 0.95)); soil.position.set(0.4, -0.05, 0); soil.receiveShadow = true; g.add(soil);
    return { g, m, P, film, F, B, h };
  };
  const houses = {}, setHouse = (k, st) => { if (!hs || hs.k !== k) { if (hs) S4.remove(hs.g); hs = houses[k] || (houses[k] = Object.assign(buildHouse(k), { k })); S4.add(hs.g); ht = 0; } hGoal = HT[st]; if (calm || ht > hGoal) ht = hGoal; idle = 0; };
  const moveHouse = dt => { if (!hs) return false; const was = ht; ht = calm ? hGoal : Math.min(hGoal, ht + dt); hs.P.forEach((q, i) => { const u = (ht - q.t) / 0.45, k = calm ? (u > 0 ? 1 : 0) : bounce(u); O.position.set(q.p[0], q.p[1] + (1 - k) * 3, q.p[2]); O.rotation.set(...q.r); O.scale.set(...(u > 0 ? q.s : [0.0001, 0.0001, 0.0001])); O.updateMatrix(); hs.m.setMatrixAt(i, O.matrix); }); hs.m.instanceMatrix.needsUpdate = true; const f = ease((ht - HT[2]) / 1.1), b = ease((ht - HT[3]) / 1.4); hs.F.visible = f > 0; hs.film.opacity = 0.3 * f; hs.F.position.y = (1 - f) * 1.4; hs.B.visible = b > 0; hs.B.scale.y = Math.max(0.001, b); return was !== ht; };

  // ---------- Сцена 5: стеллаж с микрозеленью, лотки растут по кругу ----------
  const S5 = world(); let rk = null, rt = 0; S5.light(V(4, 7, 6), V(0, 1, 0), 3.4, 3.4);
  const buildRack = () => {
    const g = big.kit(), white = big.mt("#ffffff", 0.3, 0, { emissive: "#fff1d0", emissiveIntensity: 1.5 }), black = big.mt("#22252a", 0.6), cup = big.mt("#e9e4dc", 0.5), soil = big.mt("#4a3426", 0.95), Y = [0.12, 0.52, 0.92, 1.32, 1.72], W = 1.7;
    for (const x of [-W / 2, W / 2]) for (const z of [-0.36, 0.36]) g.put(big.rbox(0.045, 2.12, 0.045, 0.01), big.m.steel, [x, 1.06, z]);
    for (const y of Y) g.put(big.rbox(W + 0.06, 0.035, 0.78, 0.01), big.m.light, [0, y, 0]);
    Y.slice(1).forEach(y => { for (const z of [-0.17, 0.17]) g.put(big.rbox(W - 0.1, 0.025, 0.05, 0.008), white, [0, y + (y > 1.6 ? 0.36 : 0.365), z]); for (let i = 0; i < 4; i++) { g.put(big.rbox(0.38, 0.05, 0.68, 0.015), black, [(i - 1.5) * 0.415, y + 0.045, 0]); g.put(big.rbox(0.35, 0.02, 0.65, 0.008), soil, [(i - 1.5) * 0.415, y + 0.07, 0]); } });
    for (let i = 0; i < 4; i++) g.put(big.rbox(0.38, 0.1, 0.68, 0.02), black, [(i - 1.5) * 0.415, 0.19, 0]);
    // Стаканы с рассадой и готовые коробочки рядом
    for (let i = 0; i < 9; i++) { const x = 1.22 + (i % 3) * 0.2, z = -0.2 + Math.floor(i / 3) * 0.22; g.put(big.cyl(0.07, 0.17, 18, 0.09), cup, [x, 0.085, z]); g.put(big.cyl(0.082, 0.01, 18), soil, [x, 0.165, z]); g.put(big.cyl(0.008, 0.2, 6), big.mt("#5fae3a", 0.6), [x, 0.26, z]); for (let k = 0; k < 5; k++) g.put(new T.SphereGeometry(0.075, 10, 6), big.mt("#4c9a34", 0.65), [x + Math.cos(k * 1.26 + i) * 0.07, 0.29 + (k % 2) * 0.07, z + Math.sin(k * 1.26 + i) * 0.07], [0, -k * 1.26 - i, 0.35], [1, 0.16, 0.5]); }
    const all = new T.Group(); solid(merge(g), all); const box = new T.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.08, transparent: true, opacity: 0.35, depthWrite: false });
    const stem = B => { const k = B.kit(), a = B.mt("#d6efb4", 0.6), l = B.mt("#5cb53c", 0.55); k.put(new T.CylinderGeometry(0.0045, 0.0045, 0.2, 4).translate(0, 0.1, 0), a); for (const s of [-1, 1]) k.put(new T.SphereGeometry(0.02, 6, 4), l, [s * 0.017, 0.2, 0], [0, 0, s * 0.35], [1, 0.3, 0.7]); return merge(k); };
    const N = 130, seeds = []; for (let s = 0; s < 4; s++) for (let i = 0; i < 4; i++) for (let n = 0; n < N; n++) seeds.push({ s, i, x: (i - 1.5) * 0.415 + rnd(-0.165, 0.165), z: rnd(-0.31, 0.31), y: Y[s + 1] + 0.08, k: rnd(0.8, 1.1), a: rnd(0, 6), b: rnd(-0.12, 0.12) });
    for (let b = 0; b < 4; b++) { const m = new T.Mesh(big.rbox(0.26, 0.15, 0.2, 0.02), box); m.position.set(-1.35 + (b % 2) * 0.02, 0.08 + Math.floor(b / 2) * 0.16, 0.05 + (b % 2) * 0.24); all.add(m); for (let n = 0; n < 40; n++) seeds.push({ s: -1, x: m.position.x + rnd(-0.1, 0.1), z: m.position.z + rnd(-0.07, 0.07), y: m.position.y - 0.06, k: 0.5, a: rnd(0, 6), b: rnd(-0.7, 0.7) }); }
    const ms = stem(big).map(p => { const m = new T.InstancedMesh(p.geo, p.mat, seeds.length); m.frustumCulled = false; m.castShadow = true; all.add(m); return m; }), tint = new T.Color(), COL = ["#ffffff", "#f3b7dd", "#ffffff", "#d8ff9a"]; ms.forEach(m => seeds.forEach((q, i) => m.setColorAt(i, tint.set(q.s < 0 ? "#ffffff" : COL[q.s]))));
    S5.add(all); rk = { all, ms, seeds };
  };
  const moveRack = dt => { rt += calm ? 0 : dt; const q = new T.Quaternion(); rk.seeds.forEach((s, i) => { const f = s.s < 0 ? 1 : calm ? 0.35 + 0.65 * ((s.i + s.s) % 4) / 3 : cl(((rt / 9 + (s.i * 0.25 + s.s * 0.13) + 0.3) % 1) * 1.25); O.position.set(s.x, s.y, s.z); O.rotation.set(s.b, s.a, s.b); O.scale.set(s.k * (0.5 + f / 2), Math.max(0.02, s.k * f), s.k * (0.5 + f / 2)); O.updateMatrix(); for (const m of rk.ms) m.setMatrixAt(i, O.matrix); }); for (const m of rk.ms) m.instanceMatrix.needsUpdate = true; };

  // ---------- Камеры ----------
  const SC = { rank: S1, crop: S2, plan: S3, house: S4, rack: S5 };
  const cam = new T.PerspectiveCamera(20, 1, 0.5, 120), P = V(); let drag2 = 0, w = 1, h = 1, el = null, name = "", t1 = 0, last = 0, idle = 0, pan = 0, tags = null, seen = 0;
  const look = (tx, ty, tz, yaw, pitch, dist) => { cam.position.set(tx + Math.sin(yaw) * Math.cos(pitch) * dist, ty + Math.sin(pitch) * dist, tz + Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(tx, ty, tz); };
  const fitCam = (needW, needH) => { const f = Math.tan(cam.fov * Math.PI / 360); return Math.max(needH / 2 / f, needW / 2 / f / cam.aspect); };
  const view = () => {
    cam.aspect = w / h; cam.clearViewOffset();
    if (name === "rank") {
      const all = rows.length * GAP + 1.5, show = Math.min(all, w / 92 * GAP), wide = show >= all - 0.01, end = (all - show) / 2, x = wide ? 0 : end - 2 * end * pan, d = fitCam(show, 1); cam.fov = 20; const hh = show / cam.aspect; look(x, 0, 0, wide ? (pan - 0.5) * 0.16 : 0.1 - pan * 0.2, 0.17 + (wide ? pan * 0.1 : 0), d);
      const up = Math.min(hh * 0.5 - 0.55, 9); cam.setViewOffset(w, h, 0, -h * cl(up / hh, 0, 0.44), w, h); // пол у нижнего края
    } else if (name === "crop") { cam.fov = 24; look(0, 0.98, 0, 0.35, 0.34, fitCam(4.3, 3.5)); }
    else if (name === "plan") { cam.fov = 22; const k = zoom; look(0, 0.75 + k * 0.42, -k * 0.85, 0.16 + Math.sin(seen * 0.25) * (calm ? 0 : 0.05), 0.34 + k * 0.03, fitCam(W3 + 0.7 + k * 0.35, 3.2 + k * 1.3) + k * 0.8); }
    else if (name === "house" && hs) { cam.fov = 24; const h = hs.h, a = 0.62 + drag2 + Math.sin(seen * 0.2) * (calm ? 0 : 0.06), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); look(1, h.top * 0.2, 0, a, 0.42, fitCam(c * (h.l + 4.6) + s * (h.w + 1), 3.6 + s * (h.l + 3) * 0.5 + c * h.w * 0.45) + s * h.l * 0.22); }
    else if (name === "rack") { cam.fov = 22; look(0.12, 1.0, 0, 0.42 + drag2 + Math.sin(seen * 0.3) * (calm ? 0 : 0.08), 0.16, fitCam(3.6, 2.7)); }
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  };
  const label = () => { if (!tags) return; cols.forEach(c => { const e = tags[c.c.id]; if (!e) return; P.set(c.x, c.top + (c.c.id === "dill" ? 0.78 : 0.4), 0).project(cam); const on = calm || t1 > c.wait + 0.25; e.style.transform = `translate(${((P.x + 1) / 2 * w).toFixed(1)}px,${((1 - P.y) / 2 * h).toFixed(1)}px) translate(-50%,-100%) scale(${on ? 1 : 0.4})`; e.style.opacity = on && Math.abs(P.x) < 1.05 ? 1 : 0; }); };

  const api = {
    canvas, cols,
    tags(x) { tags = x; },
    stage(n, e) {
      if (el === e) return; if (el && canvas.width > 1) { let c = el.querySelector("canvas.still"); if (!c) { c = document.createElement("canvas"); c.className = "still"; el.prepend(c); } c.width = canvas.width; c.height = canvas.height; R.render(SC[name], cam); c.getContext("2d").drawImage(canvas, 0, 0); }
      const old = e.querySelector("canvas.still"); if (old) old.remove(); el = e; name = n; e.prepend(canvas); if (n === "plan") build3(); if (n === "rack" && !rk) buildRack(); api.size(); idle = 0;
    },
    size() { if (!el) return; w = Math.max(1, el.clientWidth); h = Math.max(1, el.clientHeight); R.setPixelRatio(Math.min(devicePixelRatio || 1, w * h > 7e5 ? 1.6 : 2)); R.setSize(w, h, false); idle = 0; },
    crop: show, plan: setPlan, pan(x) { if (Math.abs(x - pan) > 0.0005) { pan = x; idle = 0; } }, drag(dx) { drag += dx * 0.01; drag2 -= dx * 0.006; idle = 0; }, house: setHouse,
    frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; seen += dt; let run = false;
      if (name === "rank") { t1 += dt; run = S1.place(calm ? 99 : t1); for (const c of cols) if (calm || t1 > c.wait) { if (calm && !c.done) { c.done = 1; c.pile.settle(); } else run = c.pile.step(dt) || run; } else run = true; if (t1 < 4) run = true; }
      else if (name === "crop" && cur) { curT += dt; if (cur.pile && curT > 0.3) for (let i = 0; i < Math.round(dt * 90); i++) cur.pile.step(1 / 90); const k = calm ? 1 : bounce(curT / 0.75), sq = calm ? 0 : Math.max(0, 0.16 * Math.sin(cl((curT - 0.27) / 0.3) * Math.PI)); turn.position.y = 0.3 + (1 - k) * 3; turn.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6); spin += (calm ? 0 : dt * 0.4) + drag; drag *= 0.86; turn.rotation.y = spin; run = !calm || curT < 1; }
      else if (name === "plan") { planT += dt; zoom = calm ? plan : zoom + (plan - zoom) * (1 - Math.exp(-dt * 4)); run = move3() || !calm; }
      else if (name === "house") run = moveHouse(dt) || !calm;
      else if (name === "rack") { moveRack(dt); run = !calm; }
      if (run) idle = 0; if (idle++ > 3) return; view(); R.render(SC[name], cam); if (name === "rank") label();
    },
    info: () => R.info.render,
  };
  return api;
};
