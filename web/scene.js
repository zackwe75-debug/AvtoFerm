// Модель трёх участков: земля, дом, грядки, поле, трубы и растения. Размеры в метрах из data.js.
// Здесь всё, что можно выгрузить в GLB. Небо, погода и физика живут в life.js.
// window.buildFarm(THREE, FARM) -> { root, groups, setDay(день сезона, сценарий), ... }
window.buildFarm = function (THREE, F) {
  "use strict";
  THREE.ColorManagement.legacyMode = false; // цвета ниже заданы в sRGB
  const V = (x, y, z) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c);
  const web = typeof document !== "undefined";
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(20270515);
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

  // ---------- Рельеф: уклон от улицы к полю, вдали пологие сопки ----------
  const S = F.z, U = F.mini.u, W = F.mini.v;
  const h = (x, y) => {
    const t = ((x - S.origin[0]) * S.dir[0] + (y - S.origin[1]) * S.dir[1]) / S.length;
    const r = Math.hypot(x, y + 14), far = ease((r - 60) / 240);
    const hill = far * (9 * Math.sin(x * 0.011 + 1.3) * Math.cos(y * 0.009 - 0.6) + 6 * Math.sin(x * 0.021 - y * 0.017) + 7);
    return -S.drop * Math.max(-0.6, Math.min(1.5, t)) + hill;
  };
  const P = (p, up) => V(p[0], h(p[0], p[1]) + (up || 0), p[1]);
  const at = (u, v) => [S.origin[0] + U[0] * u + W[0] * v, S.origin[1] + U[1] * u + W[1] * v];
  const uAng = -Math.atan2(U[1], U[0]);

  // ---------- Рисованные текстуры ----------
  const tex = (size, base, draw) => {
    if (!web) return null;
    const c = document.createElement("canvas"); c.width = c.height = size;
    const g = c.getContext("2d"); g.fillStyle = base; g.fillRect(0, 0, size, size); draw(g, size);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  };
  const speck = (g, n, size, cols, r0, r1, al) => { for (let i = 0; i < n; i++) { g.globalAlpha = al * (0.4 + rnd() * 0.6); g.fillStyle = cols[Math.floor(rnd() * cols.length)]; const r = r0 + rnd() * (r1 - r0), x = rnd() * size, y = rnd() * size; for (const [a, b] of [[0, 0], [size, 0], [0, size], [-size, 0], [0, -size]]) { g.beginPath(); g.ellipse(x + a, y + b, r, r * (0.5 + rnd() * 0.5), rnd() * 3, 0, 7); g.fill(); } } g.globalAlpha = 1; };
  const T = {
    soil: tex(256, "#c9b5a2", (g, n) => { speck(g, 700, n, ["#a68d78", "#dccab8", "#b39a85"], 2, 9, 0.22); speck(g, 1300, n, ["#8d7663", "#e9dac9", "#77604f"], 0.6, 2.2, 0.5); speck(g, 1500, n, ["#5e4a3c", "#f5ebdf"], 0.3, 1, 0.6); }),
    grass: tex(256, "#d6d3b2", (g, n) => { for (let i = 0; i < 2600; i++) { g.globalAlpha = 0.25 + rnd() * 0.4; g.strokeStyle = ["#8f9a62", "#efe6bd", "#b5a873", "#6f7f48"][Math.floor(rnd() * 4)]; g.lineWidth = 0.6 + rnd(); const x = rnd() * n, y = rnd() * n; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 6, y - 4 - rnd() * 9); g.stroke(); } g.globalAlpha = 1; }),
    wood: tex(128, "#e6d3ba", (g, n) => { for (let i = 0; i < 60; i++) { g.globalAlpha = 0.12 + rnd() * 0.25; g.fillStyle = rnd() < 0.5 ? "#8a6a48" : "#fff3df"; g.fillRect(0, rnd() * n, n, 0.6 + rnd() * 2.4); } g.globalAlpha = 1; }),
    roof: tex(128, "#ffffff", (g, n) => { for (let i = 0; i < 8; i++) { const q = g.createLinearGradient(i * 16, 0, i * 16 + 16, 0); q.addColorStop(0, "#8b8b8b"); q.addColorStop(0.5, "#ffffff"); q.addColorStop(1, "#8b8b8b"); g.fillStyle = q; g.fillRect(i * 16, 0, 16, n); } }),
  };

  // ---------- Материалы ----------
  const mat = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.9 }, o));
  const M = {
    wood: mat("#c89a63", { map: T.wood }), woodDark: mat("#8d6844", { map: T.wood }), crate: mat("#d8ad74", { map: T.wood }),
    tape: mat("#141516", { roughness: 0.55 }), pipe: mat("#22262b", { roughness: 0.5 }), steel: mat("#c9ced2", { metalness: 0.65, roughness: 0.32 }),
    blue: mat("#1668c7", { roughness: 0.4 }), grey: mat("#8d949a", { roughness: 0.6 }), black: mat("#1d1f22", { roughness: 0.55 }),
    white: mat("#f1f2ee", { roughness: 0.55 }), red: mat("#cf3426", { roughness: 0.45 }), green: mat("#2f7d3b", { roughness: 0.6 }), orange: mat("#e07a1f", { roughness: 0.5 }),
    wall: mat("#f3efe4"), trim: mat("#2f78b8", { roughness: 0.6 }), roof: mat("#8fa3b0", { map: T.roof, roughness: 0.5, metalness: 0.35 }), base: mat("#8a8680"),
    glass: mat("#9fc4d8", { roughness: 0.12, metalness: 0.2 }), bark: mat("#75573d"), net: mat("#e8e2cf"),
    tank: mat("#26323b", { roughness: 0.35, transparent: true, opacity: 0.5, depthWrite: false }), water: mat("#2f8fd0", { roughness: 0.08, transparent: true, opacity: 0.86 }),
  };
  M.glass.emissive = C("#ffb95e"); M.glass.emissiveIntensity = 0;

  const root = new THREE.Group(), groups = {};
  for (const k of ["far", "land", "garden", "micro", "field", "pump"]) { groups[k] = new THREE.Group(); groups[k].name = k; root.add(groups[k]); }
  let stage = -1; // шаг стройки, на котором появляется деталь; -1 стоит на участке уже сейчас
  const add = (g, geo, m, pos, o) => {
    const x = new THREE.Mesh(geo, m); o = o || {}; x.userData.stage = stage;
    if (pos) x.position.copy(pos);
    x.castShadow = !o.flat; x.receiveShadow = true; x.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); g.add(x); return x;
  };
  const Box = (x, y, z) => new THREE.BoxGeometry(x, y, z), Cyl = (r, l, n, r2) => new THREE.CylinderGeometry(r2 === undefined ? r : r2, r, l, n || 12);
  const link = (geo, a, b) => { const d = b.clone().sub(a), m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)); return geo.applyMatrix4(m); };
  const beam = (g, a, b, w, t, m, o) => add(g, link(Box(w, a.distanceTo(b), t), a, b), m, null, o);

  // Трубы. По ним видно воду: пока линия работает, по трубе бегут светлые волны. uv.x - метры вдоль
  const flowM = {}, uT = { value: 0 }, LATER = 100; // лента укладывается позже раздачи: её метры считаются с сотни
  const flow = key => flowM[key] || (flowM[key] = (() => {
    const m = mat(key === "hose" || key === "tank" ? "#1f66b5" : "#22262b", { roughness: 0.5 }), on = { value: 0 }, cut = { value: 1e6 };
    m.userData.on = on; m.userData.cut = cut;
    m.onBeforeCompile = s => {
      s.uniforms.uOn = on; s.uniforms.uT = uT; s.uniforms.uCut = cut;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float len;varying float vL;uniform float uOn;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvL=len;" + (key === "hose" || key === "tank" ? "transformed-=normal*.011*(1.-uOn)*step(0.,normal.y)*normal.y;" : ""));
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vL;uniform float uOn,uT,uCut;").replace("#include <clipping_planes_fragment>", "if(vL>uCut)discard;\n#include <clipping_planes_fragment>").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nfloat w=pow(.5+.5*sin(vL*5.-uT*6.),6.);totalEmissiveRadiance+=uOn*(vec3(.0,.13,.3)+vec3(.12,.5,.85)*w);");
    };
    m.customProgramCacheKey = () => "flow" + (key === "hose" || key === "tank"); return m;
  })());
  const line = (g, pts, r, key, o) => {
    const k = new THREE.CurvePath(); for (let i = 1; i < pts.length; i++) k.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
    const L = k.getLength(), n = Math.max(1, Math.round(L / (o && o.fine || 0.9))) * 1 + pts.length * 3, geo = new THREE.TubeGeometry(k, n, r, 7), uv = geo.attributes.uv, a = new Float32Array(uv.count);
    for (let i = 0; i < uv.count; i++) a[i] = uv.getX(i) * L + (o && o.from || 0);
    geo.setAttribute("len", new THREE.BufferAttribute(a, 1)); return add(g, geo, flow(key), null, o);
  };

  // Земля под капельницами. Мокрое пятно растёт от каждой капельницы, как в настоящем гребне
  const soilM = [], uRain = { value: 0 };
  const soil = (color, step, across) => {
    const m = mat(color, { map: T.soil, roughness: 1 }), front = { value: 0 }, moist = { value: 0 }; m.userData = { front, moist };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uFront: front, uMoist: moist, uRain, uStep: { value: V(step, across, 0) } });
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 drip;varying vec2 vD;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvD=drip;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vD;uniform float uFront,uMoist,uRain;uniform vec3 uStep;float wetK;")
        .replace("#include <map_fragment>", `#include <map_fragment>
          float dx=abs(mod(vD.x+.5*uStep.x,uStep.x)-.5*uStep.x),dy=uStep.y>0.?abs(mod(vD.y+.5*uStep.y,uStep.y)-.5*uStep.y):abs(vD.y);
          float dd=length(vec2(dx,dy))+.018*sin(vD.x*31.)*sin(vD.y*47.+vD.x*13.);
          wetK=uFront>.01?1.-smoothstep(uFront*.72,uFront*1.02,dd):0.;wetK=clamp(max(wetK,uRain)+uMoist*.25,0.,1.);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.38,.36),wetK);`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.62,wetK);");
    };
    m.customProgramCacheKey = () => "soil"; soilM.push(m); return m;
  };
  const yardM = mat("#b89a72", { map: T.soil }), fieldM = soil("#a07450", 0.3, 0);
  const poly = (g, pts, m, up, k) => {
    // Участок дробится, чтобы лечь на рельеф без щелей
    const N = 10, pos = [], uv = [], dr = [], A = pts;
    const q = (i, j) => { const a = mix(A[0], A[1], i / N), b = mix(A[3], A[2], i / N); return mix(a, b, j / N); };
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = q(i, j), b = q(i + 1, j), c = q(i + 1, j + 1), d = q(i, j + 1); for (const p of [a, c, b, a, d, c]) { const v = P(p, up); pos.push(v.x, v.y, v.z); uv.push(p[0] / k, p[1] / k); dr.push(9, 9); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute("drip", new THREE.Float32BufferAttribute(dr, 2)); geo.computeVertexNormals();
    if (geo.attributes.normal.getY(0) < 0) { for (let i = 0; i < pos.length; i += 9) for (let a = 0; a < 3; a++) { const x = pos[i + 3 + a]; pos[i + 3 + a] = pos[i + 6 + a]; pos[i + 6 + a] = x; } geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals(); }
    return add(g, geo, m, null, { flat: 1 });
  };

  // ---------- Степь ----------
  const steppe = mat("#ffffff", { map: T.grass, vertexColors: true, roughness: 1 });
  {
    const rings = 44, seg = 96, pos = [], uv = [], col = [], idx = [], a = C("#a89c6e"), b = C("#8b9560"), c = C("#bfad80"), q = C();
    for (let i = 0; i <= rings; i++) { const r = 1.2 * i + 430 * Math.pow(i / rings, 3.2); for (let j = 0; j <= seg; j++) { const t = j / seg * Math.PI * 2, x = Math.cos(t) * r, y = Math.sin(t) * r - 14; pos.push(x, h(x, y) - 0.05, y); uv.push(x / 5, y / 5); const n = 0.5 + 0.5 * Math.sin(x * 0.07 + 2 * Math.sin(y * 0.05)) * Math.cos(y * 0.06); q.copy(a).lerp(n > 0.5 ? b : c, Math.abs(n - 0.5) * 1.5); col.push(q.r, q.g, q.b); } }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const k = i * (seg + 1) + j; idx.push(k, k + 1, k + seg + 1, k + 1, k + seg + 2, k + seg + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
    add(groups.far, g, steppe, null, { flat: 1 }).name = "ground";
    // Двор и дорога вдоль улицы
    poly(groups.land, [at(-0.4, -5.4), at(-0.4, 16), at(18.6, 16), at(18.6, 3.6)], yardM, -0.015, 3);
    poly(groups.land, [at(-5.6, -40), at(-5.6, 46), at(-1.6, 46), at(-1.6, -40)], mat("#cdb78f", { map: T.soil }), 0.0, 4);
  }

  // ---------- Листья ----------
  // Форма растения копится в массивах: p - точки, n - нормали, c - цвет. Нормали округлены, поэтому ботва выглядит мягкой
  const bag = () => ({ p: [], n: [], c: [] });
  const leaf = (o, b, yaw, pitch, len, wid, droop, c0, c1, mid) => {
    const cp = Math.cos(pitch), d = V(Math.cos(yaw) * cp, Math.sin(pitch), Math.sin(yaw) * cp), s = V(-Math.sin(yaw), 0, Math.cos(yaw)), u = V().crossVectors(s, d).negate(); if (u.y < 0) u.negate();
    const m = b.clone().addScaledVector(d, len * (mid || 0.5)), t = b.clone().addScaledVector(d, len); t.y -= droop * len;
    const l = m.clone().addScaledVector(s, wid / 2).addScaledVector(u, wid * 0.16), r = m.clone().addScaledVector(s, -wid / 2).addScaledVector(u, wid * 0.16);
    const a = C(c0), z = C(c1), w = a.clone().lerp(z, 0.6), out = [[b, a], [m, w], [l, z], [b, a], [r, z], [m, w], [l, z], [m, w], [t, z], [m, w], [r, z], [t, z]];
    for (const [q, k] of out) { const n = u.clone().multiplyScalar(0.8).add(V(q.x, q.y * 0.6, q.z).normalize().multiplyScalar(0.55)).add(V(0, 0.35, 0)).normalize(); o.p.push(q.x, q.y, q.z); o.n.push(n.x, n.y, n.z); o.c.push(k.r, k.g, k.b); }
  };
  const solid = (o, geo, color, f) => { const g = geo.index ? geo.toNonIndexed() : geo; g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, c = C(color); if (f) { const s = geo.attributes.position; for (let i = 0; i < p.count; i++) n.setXYZ(i, ...V(p.getX(i) - f[0], p.getY(i) - f[1], p.getZ(i) - f[2]).normalize().toArray()); void s; } o.p.push(...p.array); o.n.push(...n.array); for (let i = 0; i < p.count; i++) { const k = 0.98 + 0.06 * Math.sin(p.getX(i) * 91 + p.getY(i) * 57 + p.getZ(i) * 73); o.c.push(c.r * k, c.g * k, c.b * k); } };
  const ball = (o, r, x, y, z, color, sy, d) => solid(o, new THREE.IcosahedronGeometry(r, d === undefined ? 1 : d).scale(1, sy || 1, 1).translate(x, y, z), color, [x, y, z]);
  const rod = (o, a, b, r, color) => solid(o, link(Cyl(r, a.distanceTo(b), 4, r * 0.7), a, b), color);
  // Одинаковые вершины складываются в одну: телефону вдвое меньше работы на каждый куст
  const geom = o => {
    const p = [], n = [], c = [], idx = [], seen = new Map(), g = new THREE.BufferGeometry();
    for (let i = 0; i < o.p.length; i += 3) { const v = [0, 1, 2].flatMap(k => [o.p[i + k], o.n[i + k], o.c[i + k]]), key = v.map(x => Math.round(x * 5000)).join(); if (!seen.has(key)) { seen.set(key, p.length / 3); p.push(v[0], v[3], v[6]); n.push(v[1], v[4], v[7]); c.push(v[2], v[5], v[8]); } idx.push(seen.get(key)); }
    for (const [k, a] of [["position", p], ["normal", n], ["color", c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3)); g.setIndex(idx); return g;
  };
  const G = 2.39996, forms = {
    potato() { const o = bag(); for (let i = 0; i < 19; i++) { const t = i / 19, a = i * G, r = 0.03 + 0.1 * (1 - t); leaf(o, V(Math.cos(a) * r, 0.05 + 0.3 * t, Math.sin(a) * r), a, 0.15 + 0.75 * t, 0.2 - 0.05 * t, 0.115, 0.3, "#2f5a24", ["#5c9a3c", "#4c8a34", "#6aa845"][i % 3]); } return o; },
    // Крупный план: сложные листья из семи долей на стеблях
    potatoFine() {
      const o = bag();
      for (let s = 0; s < 5; s++) {
        const a = s * G, H = 0.34 + 0.05 * (s % 3), tip = V(Math.cos(a) * 0.13, H, Math.sin(a) * 0.13), foot = V(Math.cos(a) * 0.015, -0.03, Math.sin(a) * 0.015); rod(o, foot, tip, 0.006, "#7f9a4a");
        for (let i = 0; i < 6; i++) {
          const t = 0.3 + 0.7 * i / 5, b = foot.clone().lerp(tip, t), y = a + i * G, L = 0.19 - 0.05 * t, p = 0.35 + 0.35 * t, d = V(Math.cos(y) * Math.cos(p), Math.sin(p), Math.sin(y) * Math.cos(p)), c = ["#5f9f3f", "#4f8d37", "#6cab48"][(i + s) % 3]; rod(o, b, b.clone().addScaledVector(d, L), 0.0025, "#7f9a4a");
          for (let k = 0; k < 3; k++) for (const e of [-1, 1]) leaf(o, b.clone().addScaledVector(d, L * (0.35 + 0.26 * k)), y + e * 1.15, p * 0.5, 0.075 + 0.008 * k, 0.046, 0.3, "#2f5f27", c, 0.42);
          leaf(o, b.clone().addScaledVector(d, L * 0.95), y, p * 0.6, 0.1, 0.066, 0.35, "#2f5f27", c, 0.42);
        }
      }
      return o;
    },
    tomato() { const o = bag(); rod(o, V(0, 0, 0), V(0.02, 1.35, 0), 0.014, "#5f8a3f"); for (let i = 0; i < 24; i++) { const t = i / 24, a = i * G; leaf(o, V(0.01, 0.14 + 1.2 * t, 0), a, 0.5 - 0.2 * t, 0.36 - 0.16 * t, 0.17 - 0.05 * t, 0.75, "#2c5426", ["#4f8a36", "#457d30"][i % 2]); } return o; },
    cucumber() { const o = bag(); rod(o, V(0, 0, 0), V(0, 1.55, 0.03), 0.01, "#6f9a4a"); for (let i = 0; i < 20; i++) { const t = i / 20, a = i * G; leaf(o, V(Math.cos(a) * 0.05, 0.12 + 1.42 * t, Math.sin(a) * 0.05), a, 0.25, 0.23 - 0.07 * t, 0.24 - 0.08 * t, 0.5, "#3d6e2a", ["#6cab45", "#5b9a3a"][i % 2], 0.42); } return o; },
    pepper() { const o = bag(); rod(o, V(0, 0, 0), V(0, 0.3, 0), 0.012, "#5d7f3b"); for (let i = 0; i < 20; i++) { const t = i / 20, a = i * G, r = 0.08; leaf(o, V(Math.cos(a) * r, 0.16 + 0.38 * t, Math.sin(a) * r), a, 0.25 + 0.5 * t, 0.2, 0.1, 0.35, "#1f4a20", ["#3c7a30", "#478a38"][i % 2]); } return o; },
    cabbage() { const o = bag(); for (let i = 0; i < 13; i++) { const t = i / 13, a = i * G; leaf(o, V(0, 0.02 + 0.05 * t, 0), a, 0.12 + 0.75 * t, 0.36 - 0.13 * t, 0.3 - 0.06 * t, -0.22, "#6f9a72", ["#93bd8d", "#a9cfa0"][i % 2], 0.62); } return o; },
    broccoli() { const o = bag(); for (let i = 0; i < 12; i++) { const t = i / 12, a = i * G; leaf(o, V(0, 0.05 + 0.08 * t, 0), a, 0.45 + 0.5 * t, 0.42 - 0.1 * t, 0.16, 0.18, "#4d7a64", ["#6d9c80", "#5f8f74"][i % 2], 0.6); } return o; },
    pea() { const o = bag(); for (let k = 0; k < 3; k++) { const x = (k - 1) * 0.04; rod(o, V(x, 0, 0), V(x * 1.6, 0.52, 0.03 * k), 0.004, "#8ab35a"); for (let i = 0; i < 6; i++) { const a = (i + k) * G; leaf(o, V(x * (1 + i * 0.1), 0.07 + i * 0.08, 0), a, 0.35, 0.09, 0.055, 0.2, "#5f9447", "#9ccb6c"); } } return o; },
    zucchini() { const o = bag(); for (let i = 0; i < 13; i++) { const t = i / 13, a = i * G, l = 0.42 - 0.14 * t, b = V(Math.cos(a) * l * 0.75, 0.18 + 0.32 * t, Math.sin(a) * l * 0.75); rod(o, V(0, 0.03, 0), b, 0.011, "#8fb765"); leaf(o, b, a, 0.12 + 0.2 * t, 0.36, 0.36, 0.25, "#376a2c", ["#5d9640", "#6ba44a"][i % 2], 0.45); } return o; },
    salad() { const o = bag(); for (let i = 0; i < 15; i++) { const t = i / 15, a = i * G; leaf(o, V(0, 0.01 + 0.03 * t, 0), a, 0.3 + 0.95 * t, 0.17 - 0.05 * t, 0.15, -0.1, "#7fb544", ["#b5e06a", "#a2d455"][i % 2], 0.7); } return o; },
    dill() { const o = bag(); for (let i = 0; i < 18; i++) { const t = i / 18, a = i * G; leaf(o, V(0, 0.05 + 0.18 * t, 0), a, 0.75 + 0.4 * t, 0.2, 0.022, 0.25, "#3f7a35", "#6fae4e"); } return o; },
    carrot() { const o = bag(); ball(o, 0.02, 0, 0.0, 0, "#ef7d1a", 0.8, 0); for (let i = 0; i < 14; i++) { const t = i / 14, a = i * G; leaf(o, V(0, 0.01, 0), a, 0.85 + 0.6 * t, 0.3 + 0.06 * t, 0.05, 0.35, "#4d8a35", ["#79b84d", "#6aa943"][i % 2], 0.7); } return o; },
    beet() { const o = bag(); ball(o, 0.05, 0, 0.0, 0, "#7a1c44", 0.8, 1); for (let i = 0; i < 10; i++) { const t = i / 10, a = i * G; leaf(o, V(0, 0.03, 0), a, 0.75 + 0.6 * t, 0.32, 0.11, 0.3, "#9b2148", ["#3f7a3c", "#4c8745"][i % 2], 0.62); } return o; },
    garlic() { const o = bag(); ball(o, 0.024, 0, 0, 0, "#e6dce4", 0.9, 1); for (let i = 0; i < 7; i++) { const a = (i % 2) * Math.PI + i * 0.12; leaf(o, V(0, 0.03 + i * 0.035, 0), a, 0.95 + 0.05 * i, 0.34, 0.026, 0.3, "#6d9a63", "#93bb80", 0.45); } return o; },
    radish() { const o = bag(); ball(o, 0.026, 0, 0.008, 0, "#c8234f", 0.95, 1); for (let i = 0; i < 7; i++) { const a = i * G; leaf(o, V(0, 0.025, 0), a, 0.75 + 0.08 * i, 0.16, 0.06, 0.3, "#5f9447", ["#8cc05a", "#7db04c"][i % 2], 0.65); } return o; },
    bean() { const o = bag(); rod(o, V(0, 0, 0), V(0, 0.28, 0), 0.007, "#7f9a4a"); for (let i = 0; i < 18; i++) { const t = i / 18, a = i * G, r = 0.05 + 0.05 * (1 - t); leaf(o, V(Math.cos(a) * r, 0.1 + 0.28 * t, Math.sin(a) * r), a, 0.2 + 0.4 * t, 0.14, 0.12, 0.35, "#386b2b", ["#64a043", "#579339"][i % 2], 0.42); } return o; },
    eggplant() { const o = bag(); rod(o, V(0, 0, 0), V(0, 0.4, 0), 0.013, "#54405e"); for (let i = 0; i < 18; i++) { const t = i / 18, a = i * G, r = 0.07; leaf(o, V(Math.cos(a) * r, 0.14 + 0.42 * t, Math.sin(a) * r), a, 0.2 + 0.5 * t, 0.25, 0.16, 0.4, "#40663a", ["#6f9a5c", "#628c52"][i % 2], 0.45); } return o; },
    corn() { const o = bag(); rod(o, V(0, 0, 0), V(0.01, 1.6, 0), 0.016, "#86a850"); for (let i = 0; i < 11; i++) { const t = i / 11, a = (i % 2) * Math.PI + i * 0.22; leaf(o, V(0, 0.16 + 1.25 * t, 0), a, 0.85, 0.62 - 0.2 * t, 0.085, 0.62, "#477f2f", ["#6cab45", "#5f9c3c"][i % 2], 0.42); } for (let i = 0; i < 7; i++) leaf(o, V(0.01, 1.58, 0), i * G, 0.9 + 0.08 * i, 0.22, 0.014, 0.35, "#c8b35e", "#dcc878"); return o; },
    // Плети уходят от куста вдоль стены дома
    pumpkin() { const o = bag(); for (let k = 0; k < 4; k++) { const a = -0.55 + k * 0.42; let p = V(0, 0.05, 0); for (let i = 0; i < 7; i++) { const b = a + 0.3 * Math.sin(i * 1.7 + k), q = p.clone().add(V(Math.sin(b) * 0.19, i % 2 ? -0.015 : 0.02, Math.cos(b) * 0.13)); rod(o, p, q, 0.009, "#8fb765"); const y = i * G + k, t = q.clone().add(V(0.05 * Math.cos(y), 0.17, 0.05 * Math.sin(y))); rod(o, q, t, 0.006, "#8fb765"); leaf(o, t, y, 0.12, 0.25, 0.27, 0.25, "#3b6f30", ["#5f9a43", "#6fa84c"][i % 2], 0.45); p = q; } } return o; },
    onion() { const o = bag(); ball(o, 0.035, 0, 0.0, 0, "#d2a24c", 0.85, 1); for (let i = 0; i < 7; i++) { const a = i * G; leaf(o, V(0, 0.02, 0), a, 1.1 + 0.07 * i, 0.38, 0.018, 0.1, "#7fa35a", "#9fc27a"); } return o; },
  };
  // Плоды. ripe: [зелёный, спелый]
  const fruit = {
    tomato: { ripe: ["#8fb04a", "#d9301f"], make(o) { for (const [x, y, z] of [[0.11, 0.42, 0.05], [0.15, 0.37, 0.0], [0.1, 0.35, 0.09], [-0.12, 0.66, 0.06], [-0.16, 0.61, 0.02], [0.07, 0.9, -0.12], [0.03, 0.86, -0.15], [-0.05, 1.1, 0.12]]) ball(o, 0.036, x, y, z, "#ffffff", 0.92); } },
    cucumber: { ripe: ["#8fb74e", "#3d7a2c"], make(o) { for (const [x, y, z] of [[0.13, 0.35, 0.03], [-0.12, 0.55, 0.06], [0.06, 0.78, -0.13], [-0.05, 1.0, 0.13], [0.12, 1.15, 0.02]]) ball(o, 0.024, x, y, z, "#ffffff", 3.2); } },
    pepper: { ripe: ["#4d8a35", "#e8a512"], make(o) { for (const [x, y, z] of [[0.17, 0.32, 0.08], [-0.16, 0.3, 0.08], [0.04, 0.34, -0.18], [-0.05, 0.42, 0.17]]) ball(o, 0.045, x, y, z, "#ffffff", 1.35); } },
    zucchini: { ripe: ["#9cc06a", "#4f8a2e"], make(o) { for (const a of [0.4, 2.6, 4.6]) { solid(o, link(Cyl(0.045, 0.26, 10, 0.038), V(Math.cos(a) * 0.12, 0.06, Math.sin(a) * 0.12), V(Math.cos(a) * 0.36, 0.05, Math.sin(a) * 0.36)), "#ffffff"); } } },
    cabbage: { ripe: ["#a5cc98", "#c4e0ae"], make(o) { ball(o, 0.13, 0, 0.13, 0, "#ffffff", 0.9, 2); } },
    broccoli: { ripe: ["#5f9a58", "#3c7a3f"], make(o) { ball(o, 0.07, 0, 0.27, 0, "#ffffff", 0.7); for (let i = 0; i < 9; i++) { const a = i * G, r = 0.075; ball(o, 0.04, Math.cos(a) * r, 0.28 + 0.03 * (i % 3), Math.sin(a) * r, "#ffffff", 0.9); } } },
    eggplant: { ripe: ["#7d8f4a", "#3a1a47"], make(o) { for (const [x, y, z] of [[0.15, 0.24, 0.06], [-0.14, 0.27, 0.07], [0.02, 0.3, -0.16]]) ball(o, 0.045, x, y, z, "#ffffff", 1.9); } },
    corn: { ripe: ["#8fb84e", "#e2c64a"], make(o) { for (const [y, s] of [[0.62, 1], [0.8, -1]]) solid(o, link(Cyl(0.032, 0.2, 9, 0.02), V(s * 0.03, y, 0), V(s * 0.09, y + 0.2, 0.02)), "#ffffff"); } },
    bean: { ripe: ["#9ccb6c", "#8fb84e"], make(o) { for (const [x, y, z] of [[0.11, 0.17, 0.03], [-0.1, 0.19, 0.05], [0.03, 0.2, -0.11], [-0.04, 0.16, 0.11]]) ball(o, 0.009, x, y, z, "#ffffff", 7, 0); } },
    pumpkin: { ripe: ["#6f8f4a", "#d9771e"], make(o) { for (const [x, z] of [[0.1, 0.45], [-0.42, 0.4], [0.55, 0.42], [-0.15, 0.75]]) for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; ball(o, 0.062, x + Math.cos(a) * 0.04, 0.05, z + Math.sin(a) * 0.04, "#ffffff", 0.85, 1); } } },
    pea: { ripe: ["#9ccb6c", "#7db04c"], make(o) { for (const [x, y, z] of [[0.05, 0.3, 0.02], [-0.05, 0.36, 0.03], [0.02, 0.42, -0.05]]) ball(o, 0.012, x, y, z, "#ffffff", 3, 0); } },
  };
  const kind = { "Томат ранний": "tomato", "Томат черри": "tomato", "Огурец": "cucumber", "Перец сладкий": "pepper", "Капуста": "cabbage", "Брокколи": "broccoli", "Горох": "pea", "Кабачок": "zucchini", "Салат, укроп, кинза": "salad", "Морковь": "carrot", "Свёкла": "beet", "Лук": "onion", "Чеснок": "garlic", "Редис": "radish", "Фасоль": "bean", "Баклажан": "eggplant", "Кукуруза": "corn", "Тыква": "pumpkin" };

  // Ветер качает растения: чем выше точка над землёй, тем сильнее отклонение
  const uWind = { value: V(0, 0, 0) };
  const windy = (m, k) => {
    m.onBeforeCompile = s => {
      s.uniforms.uT = uT; s.uniforms.uWind = uWind;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uT;uniform vec3 uWind;").replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip=instanceMatrix[3].xyz;float ph=ip.x*.8+ip.z*.6;
          float sw=(1.+.55*sin(uT*2.1+ph)+.3*sin(uT*5.3+ph*2.3+position.x*8.))*position.y*position.y*${k.toFixed(2)};
          vec3 wd=vec3(uWind.x*sw,-.25*length(uWind)*sw,uWind.z*sw);transformed+=(wd*mat3(instanceMatrix))/dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz);
        #endif`);
      // Лист освещён с обеих сторон одинаково: иначе ботва вся в чёрных пятнах
      s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\nnormal*=faceDirection;geometryNormal=normal;\n#endif");
    };
    m.customProgramCacheKey = () => "wind" + k; return m;
  };
  const crops = [], O = new THREE.Object3D(); let built = 10;
  const plant = (g, geo, m, list, o) => {
    const x = new THREE.InstancedMesh(geo, m, list.length); x.castShadow = x.receiveShadow = true; x.frustumCulled = false;
    const q = C();
    list.forEach((p, i) => { if (p.r === undefined) { p.r = rnd() * 6.28; p.k = 0.86 + rnd() * 0.28; } const t = 0.86 + rnd() * 0.26; q.setRGB(t * (0.96 + rnd() * 0.1), t, t * (0.92 + rnd() * 0.1)); x.setColorAt(i, q); });
    x.userData.stage = stage; g.add(x); const c = Object.assign({ x, list, last: -9, stage }, o); crops.push(c); return c;
  };
  const leafM = k => windy(mat("#ffffff", { vertexColors: true, side: THREE.DoubleSide, roughness: 0.72 }), k);

  // Клочья степной травы вокруг участков
  const belt = [];
  {
    const o = bag(); for (let i = 0; i < 7; i++) { const a = i * G; leaf(o, V(Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03), a, 0.95 + 0.09 * i, 0.3, 0.026, 0.4, "#5f6a3a", ["#a59a5c", "#8f9450", "#b8a768"][i % 3]); }
    const inside = (p, A, k) => { let s = 0; for (let i = 0; i < 4; i++) { const a = A[i], b = A[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), c = ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / L; s += c > -k ? 1 : c < k ? -1 : 0; if (Math.abs(c) < k) s += 9; } return Math.abs(s) >= 4; };
    const list = [], m = leafM(1.1), uv = p => { const a = p[0] - S.origin[0], b = p[1] - S.origin[1]; return [a * U[0] + b * U[1], a * W[0] + b * W[1]]; };
    for (let i = 0; i < 15000 && list.length < 5200; i++) { const r = 6 + 58 * Math.pow(rnd(), 0.8), a = rnd() * 6.28, p = [Math.cos(a) * r, Math.sin(a) * r - 14], [u, v] = uv(p); if (inside(p, F.field.poly, 0.5) || inside(p, F.mini.poly, 0.4) || (u > -6.4 && u < -0.6) || (u > -0.6 && u < 18.8 && v > 2 && v < 16.2)) continue; list.push({ p: P(p, -0.04) }); }
    const x = plant(groups.far, geom(o), m, list, { fixed: 1 }); x.x.castShadow = false;
    list.forEach((p, i) => { O.position.copy(p.p); O.rotation.set(0, p.r, 0); O.scale.setScalar(p.k * (0.6 + rnd() * 0.9)); O.updateMatrix(); x.x.setMatrixAt(i, O.matrix); });
    M.tuft = m; M.tufts = x.x;
    // Кусты караганы и лесополоса у горизонта
    const bush = mat("#ffffff", { roughness: 1 }), spread = (geo, spot, col, lo, hi) => { const y = new THREE.InstancedMesh(geo, bush, spot.length), c = C(); spot.forEach((p, i) => { O.position.copy(P(p, -0.1)); O.rotation.set(0, rnd() * 6, 0); const k = lo + rnd() * (hi - lo); O.scale.set(k, k * (0.8 + rnd() * 0.4), k); O.updateMatrix(); y.setMatrixAt(i, O.matrix); y.setColorAt(i, c.set(col[Math.floor(rnd() * col.length)])); }); y.castShadow = y.receiveShadow = true; y.frustumCulled = false; y.userData.stage = -1; groups.far.add(y); return y; };
    const clump = bag(); for (const [x, y, z, r] of [[0, 0.32, 0, 0.42], [0.32, 0.24, 0.1, 0.3], [-0.28, 0.22, 0.18, 0.32], [0.05, 0.2, -0.34, 0.28]]) ball(clump, r, x, y, z, "#ffffff", 0.85, 1);
    const spot = []; for (let i = 0; i < 900 && spot.length < 170; i++) { const r = 24 + 80 * rnd(), a = rnd() * 6.28, p = [Math.cos(a) * r, Math.sin(a) * r - 14], [u, v] = uv(p); if (inside(p, F.field.poly, 1.5) || inside(p, F.mini.poly, 1.5) || (u > -7 && u < 0) || (u > -1 && u < 20 && v > -2 && v < 17)) continue; for (let k = 0; k < 1 + rnd() * 3; k++) spot.push([p[0] + rnd() * 2.4, p[1] + rnd() * 2.4]); }
    spread(geom(clump), spot, ["#6d7d3c", "#7f8a45", "#5f7138"], 0.7, 1.7);
    const tree = bag(); solid(tree, Cyl(0.22, 3, 5, 0.12).translate(0, 1.5, 0), "#c9b8a0"); for (const [x, y, z, r] of [[0, 3.9, 0, 2], [1.1, 2.7, 0.4, 1.4], [-1, 2.9, -0.5, 1.5], [0.1, 5.5, 0, 1.3]]) ball(tree, r, x, y, z, "#ffffff", 1.15, 1);
    for (const [ax, ay, bx, by] of [[-150, 60, -60, 175], [70, 170, 190, 60], [-190, -90, -120, -170], [120, -150, 205, -60]]) for (let i = 0; i < 34; i++) for (let k = 0; k < 2; k++) belt.push([ax + (bx - ax) * i / 34 + rnd() * 4 + k * 6, ay + (by - ay) * i / 34 + rnd() * 4 - k * 5]);
    spread(geom(tree), belt, ["#4f6b35", "#5d7a3c", "#456030"], 0.9, 1.5).castShadow = false;
  }

  // ---------- Дом, деревья, забор ----------
  const peaks = belt.filter((_, i) => i % 6 === 0).map(p => P(p, 6)); // верхушки: по ним надпись на небе решает, где встать
  {
    const H = F.house, g = new THREE.Group(); g.position.copy(P(mix(H[0], H[2], 0.5), 0)); g.rotation.y = uAng; groups.land.add(g); for (const z of [-4.6, 0, 4.6]) peaks.push(V(Math.sin(uAng) * z, 5.2, Math.cos(uAng) * z).add(g.position));
    add(g, Box(8.5, 0.5, 9.5), M.base, V(0, 0.1, 0)); add(g, Box(8.2, 2.9, 9.2), M.wall, V(0, 1.6, 0));
    const s = new THREE.Shape(); s.moveTo(-4.1, 0); s.lineTo(4.1, 0); s.lineTo(0, 2.1); s.closePath();
    add(g, new THREE.ExtrudeGeometry(s, { depth: 9.2, bevelEnabled: false }).translate(0, 0, -4.6), M.wall, V(0, 3.05, 0));
    for (const k of [-1, 1]) add(g, Box(5.05, 0.1, 10.4), M.roof, V(k * 2.3, 4.02, 0), { rz: -k * 0.473 });
    add(g, Box(0.55, 1.3, 0.55), M.base, V(1.3, 5, -2));
    const win = (x, z, ry) => { const w = new THREE.Group(); w.position.set(x, 1.75, z); w.rotation.y = ry; g.add(w); add(w, Box(1.15, 1.25, 0.06), M.white, V(0, 0, 0)); add(w, Box(0.98, 1.08, 0.08), M.glass, V(0, 0, 0)); add(w, Box(0.05, 1.08, 0.1), M.white, V(0, 0, 0)); for (const k of [-1, 1]) add(w, Box(0.42, 1.25, 0.05), M.trim, V(k * 0.82, 0, 0)); add(w, Box(1.4, 0.07, 0.2), M.white, V(0, -0.67, 0.05)); };
    for (const z of [-2.8, 0.2, 3]) win(-4.12, z, -Math.PI / 2); win(-2.2, -4.62, Math.PI); win(1.9, -4.62, Math.PI); win(-2, 4.62, 0); win(4.12, -2.7, Math.PI / 2);
    add(g, Box(1, 2.05, 0.08), M.trim, V(1.8, 1.25, 4.63));
    // Деревья на стороне, где они не затеняют баки
    const blob = (r, x, y, z) => { const b = new THREE.IcosahedronGeometry(r, 4), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)), n = 1 + 0.16 * Math.sin(v.x * 5 + x * 3) * Math.cos(v.y * 6 + z) + 0.08 * Math.sin(v.z * 11 + v.x * 9); p.setXYZ(i, v.x * n + x, v.y * n * 0.86 + y, v.z * n + z); const m = V(v.x + 0.3 * r * Math.sin(v.y * 9 + v.z * 7), v.y * 1.1, v.z + 0.3 * r * Math.cos(v.x * 9)).normalize(); b.attributes.normal.setXYZ(i, m.x, m.y, m.z); } return b; };
    const tree = mat("#ffffff", { vertexColors: true, roughness: 0.95 }), cs = [C("#38622c"), C("#7fae4d")], q = C();
    for (const [u, v, k] of [[0.8, -6.6, 1], [5.4, -7.1, 0.85], [-1.2, -10.2, 1.1], [23, 13, 1.2], [21, 17.5, 1]]) {
      const p = P(at(u, v)); peaks.push(p.clone().add(V(0, 5.1 * k, 0))); add(groups.land, Cyl(0.17 * k, 2.6 * k, 8, 0.09 * k), M.bark, p.clone().add(V(0, 1.3 * k, 0)));
      for (const [x, y, z, r] of [[0, 3.6, 0, 1.4], [1.05, 2.9, 0.5, 0.95], [-1.05, 3, -0.6, 1], [0.1, 4.8, 0.2, 0.95], [-0.3, 2.9, 1.1, 0.85], [0.35, 3.3, -1.2, 0.8], [0.9, 4, -0.4, 0.75], [-0.8, 4.2, 0.5, 0.8], [0.6, 3.8, 1, 0.7]]) { const b = blob(r, x, y, z), a = b.attributes.position, c = []; for (let i = 0; i < a.count; i++) { q.copy(cs[0]).lerp(cs[1], ease((a.getY(i) - 2) / 3.6) * 0.75 + 0.12 + 0.12 * Math.sin(a.getX(i) * 13 + a.getY(i) * 17) * Math.cos(a.getZ(i) * 15)); c.push(q.r, q.g, q.b); } b.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); add(groups.land, b, tree, p).scale.setScalar(k); }
    }
  }
  const gg = groups.garden, beds = [], rows = new THREE.Group(); rows.name = "грядки"; gg.add(rows);
  poly(gg, F.mini.poly, yardM, 0, 3); stage = -1;
  {
    const Q = F.mini.poly, pick = [], pg = Box(0.09, 1.02, 0.02);
    for (let i = 0; i < 4; i++) {
      const a = Q[i], b = Q[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 2.4), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (let k = 0; k < n; k++) {
        const gate = (i === 2 && k === n - 1) || (i === 0 && k === n - 2), p = mix(a, b, k / n), q = mix(a, b, (k + 1) / n);
        add(gg, Box(0.09, 1.2, 0.09), M.woodDark, P(p, 0.58));
        if (gate) continue;
        for (const y of [0.35, 0.88]) beam(gg, P(p, y), P(q, y), 0.06, 0.03, M.wood);
        for (let j = 1; j < 14; j++) pick.push([P(mix(p, q, j / 14), 0.6 + rnd() * 0.02), ry]);
      }
    }
    const x = new THREE.InstancedMesh(pg, M.wood, pick.length); x.castShadow = x.receiveShadow = true; pick.forEach(([p, r], i) => { O.position.copy(p); O.rotation.set(0, r, 0); O.scale.setScalar(1); O.updateMatrix(); x.setMatrixAt(i, O.matrix); }); gg.add(x);
  }

  // ---------- Грядки ----------
  const bedM = [0, 1, 2].map(() => soil("#7d5a40", 0.2, 0.4)), gl = z => F.mini.lines.filter(l => l[2] === z + 1);
  {
    const [bl, bw] = F.mini.bed;
    stage = 6;
    for (const b of F.mini.beds) {
      stage = 6; const g = new THREE.Group(), k = kind[b.name]; g.name = b.name; g.position.copy(P(b.c)); g.rotation.y = uAng; rows.add(g);
      const top = new THREE.PlaneGeometry(bl, bw, 42, 12); top.rotateX(-Math.PI / 2); const p = top.attributes.position, d = [], t = [];
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.19 + 0.012 * Math.sin(x * 23 + z * 9) * Math.cos(z * 31) - 0.03 * Math.pow(Math.abs(z) / (bw / 2), 6)); d.push(x + bl / 2, z); t.push(x / 1.4, z / 1.4); }
      top.setAttribute("drip", new THREE.Float32BufferAttribute(d, 2)); top.setAttribute("uv", new THREE.Float32BufferAttribute(t, 2)); top.computeVertexNormals(); add(g, top, bedM[b.zone - 1], null, { flat: 1 });
      for (const s of [-1, 1]) { add(g, Box(bl + 0.08, 0.24, 0.04), M.wood, V(0, 0.12, s * (bw / 2 + 0.02))); add(g, Box(0.04, 0.24, bw), M.wood, V(s * (bl / 2 + 0.02), 0.12, 0)); }
      stage = 7; const list = [], n = Math.floor((bl - 0.2) / b.step) + 1, off = (n - 1) * b.step / 2, gapR = b.rows === 1 ? 0 : b.rows === 2 ? 0.7 : 0.96 / (b.rows - 1);
      for (let r = 0; r < b.rows; r++) for (let i = 0; i < n; i++) list.push({ p: V(i * b.step - off, 0.18, (r - (b.rows - 1) / 2) * gapR), row: r });
      const o = { crop: b.sim, small: { tomato: 0.28, pepper: 0.4, cabbage: 0.3, broccoli: 0.3, zucchini: 0.22 }[k] || 0.05, stay: ["tomato", "cucumber", "pepper", "zucchini"].includes(k), film: b.zone === 1 };
      if (k === "salad") { plant(g, geom(forms.salad()), leafM(0.3), list.filter(q => q.row === 0), o); plant(g, geom(forms.dill()), leafM(1.4), list.filter(q => q.row > 0), o); }
      else plant(g, geom(forms[k]()), leafM(k === "tomato" || k === "cucumber" ? 0.12 : k === "onion" || k === "carrot" ? 0.8 : 0.35), list, o);
      if (fruit[k]) { const f = bag(); fruit[k].make(f); const small = b.name === "Томат черри" ? 0.62 : 1; plant(g, geom(f), mat("#ffffff", { vertexColors: true, roughness: 0.38 }), list, { crop: b.sim, ripe: fruit[k].ripe.map(C), size: small, stay: o.stay, film: o.film }); }
      if (k === "tomato" || k === "cucumber") for (const s of [-1, 1]) {
        for (const x of [-bl / 2 + 0.1, 0, bl / 2 - 0.1]) add(g, Cyl(0.018, 1.62, 6), M.woodDark, V(x, 0.81, s * 0.35));
        for (const y of [0.7, 1.15, 1.58]) beam(g, V(-bl / 2 + 0.1, y, s * 0.35), V(bl / 2 - 0.1, y, s * 0.35), 0.007, 0.007, M.net, { flat: 1 });
      }
      beds.push({ name: b.name, zone: b.zone, crop: b.sim, p: P(b.c, k === "tomato" || k === "cucumber" ? 2.15 : 0.9) });
    }
    stage = 6; for (const [a, b, z] of F.mini.lines) line(rows, [P(a, 0.205), P(b, 0.205)], 0.011, "g" + (z - 1), { flat: 1, from: LATER });
    for (let z = 0; z < 3; z++) { const L = gl(z); line(gg, [P(L[0][0], 0.2), P(L[2][0], 0.2)], 0.022, "g" + z, { from: LATER - 2 }); }
  }
  // Дуги над зоной 1. Саму плёнку двигает life.js: ей нужны дуга и концы туннеля
  stage = 7;
  const tunnel = (() => {
    const L = gl(0), A0 = L[1][0], A1 = L[1][1], hw = 0.74;
    const arc = t => { const a = Math.PI * t; return [-hw * Math.cos(a), 0.06 + 1.92 * Math.pow(Math.sin(a), 0.5)]; };
    const pos = (s, t) => { const [x, y] = arc(t), c = mix(A0, A1, s); return P([c[0] + W[0] * x, c[1] + W[1] * x], y); };
    for (let k = 0; k < 13; k++) { const pts = []; for (let i = 0; i <= 24; i++) pts.push(pos(k / 12, i / 24)); add(rows, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.013, 6), M.steel, null, { flat: 1 }); }
    return { pos, side: V(W[0], 0, W[1]) };
  })();

  // ---------- Микро ферма между улицей и домом ----------
  const gm = groups.micro, microM = soil("#7d5a40", 0.2, 0.33), mBeds = [], MF = F.micro;
  stage = -1; poly(gm, MF.poly, yardM, 0.002, 3);
  for (const [i, j] of [[0, 1], [1, 2], [3, 0]]) { // низкий забор: к дому участок открыт
    const a = MF.poly[i], b = MF.poly[j], k = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.9);
    for (let q = 0; q <= k; q++) add(gm, Box(0.07, 0.75, 0.07), M.woodDark, P(mix(a, b, q / k), 0.37));
    for (let q = 0; q < k; q++) if (!(i === 3 && q === k - 1)) for (const y of [0.3, 0.6]) beam(gm, P(mix(a, b, q / k), y), P(mix(a, b, (q + 1) / k), y), 0.07, 0.025, M.wood);
  }
  {
    const [bl, bw] = MF.bed, laid = new Set();
    for (const b of MF.beds) {
      stage = 8; const g = new THREE.Group(), k = kind[b.name], id = b.row * 2 + b.half; g.name = b.name; g.position.copy(P(b.c)); g.rotation.y = -Math.atan2(W[1], W[0]); gm.add(g);
      if (!laid.has(id)) {
        laid.add(id); const top = new THREE.PlaneGeometry(bl, bw, 40, 10); top.rotateX(-Math.PI / 2); const p = top.attributes.position, d = [], t = [];
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.19 + 0.012 * Math.sin(x * 21 + z * 9 + id) * Math.cos(z * 31) - 0.03 * Math.pow(Math.abs(z) / (bw / 2), 6)); d.push(x + bl / 2, z); t.push(x / 1.4, z / 1.4); }
        top.setAttribute("drip", new THREE.Float32BufferAttribute(d, 2)); top.setAttribute("uv", new THREE.Float32BufferAttribute(t, 2)); top.computeVertexNormals(); add(g, top, microM, null, { flat: 1 });
        for (const s of [-1, 1]) { add(g, Box(bl + 0.08, 0.24, 0.04), M.wood, V(0, 0.12, s * (bw / 2 + 0.02))); add(g, Box(0.04, 0.24, bw), M.wood, V(s * (bl / 2 + 0.02), 0.12, 0)); }
      }
      const list = [], n = Math.floor((bl - 0.2) / b.step) + 1, off = (n - 1) * b.step / 2, gapR = b.rows === 1 ? 0 : b.rows === 2 ? 0.56 : 0.8 / (b.rows - 1);
      for (let r = 0; r < b.rows; r++) for (let i = 0; i < n; i++) list.push(Object.assign({ p: V(i * b.step - off, 0.18, (r - (b.rows - 1) / 2) * gapR), row: r }, k === "pumpkin" ? { r: (i % 2 ? 0.25 : -0.2) + Math.PI, k: 1 } : {}));
      const o = { crop: b.sim, small: { eggplant: 0.35, pumpkin: 0.2 }[k] || 0.05, stay: k === "eggplant", film: k === "eggplant" };
      stage = 9; plant(g, geom(forms[k]()), leafM({ corn: 0.1, garlic: 0.8, radish: 0.9 }[k] || 0.35), list, o);
      if (fruit[k]) { const f = bag(); fruit[k].make(f); plant(g, geom(f), mat("#ffffff", { vertexColors: true, roughness: 0.45 }), list, { crop: b.sim, ripe: fruit[k].ripe.map(C), size: 1, stay: o.stay, film: o.film }); }
      mBeds.push({ name: b.name, crop: b.sim, p: P(b.c, k === "corn" ? 1.75 : 0.85), half: b.half });
    }
    for (const [a, b] of MF.lines) line(gm, [P(a, 0.205), P(b, 0.205)], 0.011, "m", { flat: 1, from: LATER });
    line(gm, MF.head.map(p => P(p, 0.12)), 0.018, "m", { from: LATER - 4 });
    for (const [a] of MF.lines) line(gm, [P([a[0] - W[0] * 0.3, a[1] - W[1] * 0.3], 0.12), P(a, 0.205)], 0.01, "m", { flat: 1, from: LATER - 1 });
  }
  // Низкие дуги с укрывным над баклажаном. Ткань видна только пока растение под ней: этим управляет setDay
  const cover = (() => {
    const b = MF.beds.find(x => x.form === "eggplant"), [bl] = MF.bed, g = new THREE.Group(), pos = [], idx = [], N = 32, K = 14, hw = 0.56, arc = t => [-hw * Math.cos(Math.PI * t), 0.1 + 0.86 * Math.pow(Math.sin(Math.PI * t), 0.55)];
    g.position.copy(P(b.c)); g.rotation.y = -Math.atan2(W[1], W[0]); gm.add(g);
    for (let k = 0; k < 5; k++) add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 17 }, (_, i) => { const [z, y] = arc(i / 16); return V(-bl / 2 + 0.06 + k * (bl - 0.12) / 4, y, z); })), 28, 0.008, 5), M.steel, null, { flat: 1 });
    for (let i = 0; i <= N; i++) for (let j = 0; j <= K; j++) { const [z, y] = arc(j / K), s = 1.02 - 0.045 * Math.pow(Math.sin(i / N * Math.PI * 4), 2) * Math.sin(j / K * Math.PI); pos.push(-bl / 2 + i / N * bl, y * s, z * s); }
    for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const k = i * (K + 1) + j; idx.push(k, k + 1, k + K + 1, k + 1, k + K + 2, k + K + 1); }
    const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals();
    const m = add(g, q, mat("#ffffff", { transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false }), null, { flat: 1 }); m.renderOrder = 3; m.userData.live = 1; return { m, crop: b.sim };
  })();

  // ---------- Картофельное поле ----------
  const gf = groups.field, R = F.field.rows, spots = [], ridgeM = [0, 1, 2, 3].map(() => soil("#a5764f", 0.3, 0));
  stage = 0; poly(gf, F.field.poly, fieldM, 0, 2.6);
  for (const p of F.field.poly) { add(gf, Box(0.08, 1, 0.08), M.woodDark, P(p, 0.5)); add(gf, Box(0.1, 0.12, 0.1), M.red, P(p, 1)); }
  {
    const prof = [[-0.35, -0.01], [-0.25, 0.07], [-0.15, 0.165], [-0.06, 0.205], [0.06, 0.205], [0.15, 0.165], [0.25, 0.07], [0.35, -0.01]];
    for (let z = 0; z < 4; z++) {
      stage = 4; const pos = [], uv = [], dr = [], idx = [];
      for (const [a, b] of R.filter(r => r[2] === z + 1)) {
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 0.55), sx = -(b[1] - a[1]) / L, sy = (b[0] - a[0]) / L, i0 = pos.length / 3;
        for (let i = 0; i <= n; i++) { const c = mix(a, b, i / n), e = i === 0 || i === n ? 0.25 : 1; prof.forEach(([x, y], j) => { const w = (rnd() - 0.5) * 0.035, p = [c[0] + sx * (x + w), c[1] + sy * (x + w)], v = P(p, y * e + (rnd() - 0.5) * 0.022); pos.push(v.x, v.y, v.z); uv.push(i * L / n / 1.3, x * 1.2 + j * 0.02); dr.push(i * L / n, x * 1.25); }); }
        const q = prof.length; for (let i = 0; i < n; i++) for (let j = 0; j < q - 1; j++) { const k = i0 + i * q + j; idx.push(k, k + 1, k + q, k + 1, k + q + 1, k + q); }
        const m = Math.floor(L / F.field.in_row) + 1; for (let i = 0; i < m; i++) { const c = mix(a, b, i * F.field.in_row / L); spots.push({ p: P([c[0] + (rnd() - 0.5) * 0.05, c[1] + (rnd() - 0.5) * 0.05], 0.17) }); }
        line(gf, [P(a, 0.214), P(b, 0.214)], 0.012, "f" + z, { flat: 1, fine: 3, from: LATER });
      }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("drip", new THREE.Float32BufferAttribute(dr, 2)); g.setIndex(idx); g.computeVertexNormals();
      if (g.attributes.normal.getY(3) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } g.setIndex(idx); g.computeVertexNormals(); }
      stage = 3; add(gf, g, ridgeM[z], null);
    }
    const early = F.sim.crops[0].name;
    plant(gf, geom(forms.potato()), leafM(1.1), spots, { crop: early, from: 0.15, small: 0.12, potato: 1 });
    const fl = bag(); for (const [x, y, z] of [[0.05, 0.4, 0], [0.08, 0.38, 0.03], [-0.07, 0.36, 0.08], [0.1, 0.34, -0.06]]) { solid(fl, new THREE.OctahedronGeometry(0.023).scale(1, 0.5, 1).translate(x, y, z), "#efe3ff", [x, y, z]); solid(fl, new THREE.TetrahedronGeometry(0.01).translate(x, y + 0.011, z), "#f2c230", [x, y, z]); }
    plant(gf, geom(fl), mat("#ffffff", { vertexColors: true }), spots.filter((_, i) => i % 3 === 0), { crop: early, bloom: [0.42, 0.72] });
  }

  // ---------- Вода: баки, насосы, шланги ----------
  stage = 5;
  const gp = groups.pump, tankWater = [], loc = (c, x, y, z) => { const k = Math.cos(uAng), s = Math.sin(uAng), p = P(c); return V(p.x + x * k + z * s, p.y + y, p.z - x * s + z * k); };
  F.tanks.forEach((t, i) => {
    const g = new THREE.Group(); g.position.copy(P(t.c)); g.rotation.y = uAng; gp.add(g);
    for (const x of [-0.42, 0, 0.42]) add(g, Box(0.1, 0.11, 1.2), M.woodDark, V(x, 0.06, 0));
    add(g, Box(1, 0.03, 1.2), M.steel, V(0, 0.13, 0));
    const w = add(g, Box(0.9, 1, 1.1), M.water, V(0, 0.16, 0), { flat: 1 }); w.geometry.translate(0, 0.5, 0); w.scale.y = 0.85; tankWater.push(w); w.renderOrder = 1;
    const b = add(g, Box(0.94, 0.98, 1.14), M.tank, V(0, 0.64, 0)); b.renderOrder = 2;
    add(g, Cyl(0.11, 0.06, 16), i ? M.black : M.red, V(0, 1.16, 0));
    for (const y of [0.2, 0.42, 0.64, 0.86, 1.1]) for (const s of [-1, 1]) { add(g, Box(1, 0.02, 0.02), M.steel, V(0, y, s * 0.59)); add(g, Box(0.02, 0.02, 1.2), M.steel, V(s * 0.49, y, 0)); }
    for (const s of [-1, 1]) { for (const x of [-0.49, -0.25, 0, 0.25, 0.49]) add(g, Box(0.02, 0.96, 0.02), M.steel, V(x, 0.65, s * 0.59)); for (const z of [-0.3, 0, 0.3]) add(g, Box(0.02, 0.96, 0.02), M.steel, V(s * 0.49, 0.65, z)); }
    add(g, Cyl(0.035, 0.14, 10), M.red, V(0, 0.24, -0.64), { rx: Math.PI / 2 });
    if (!i) add(g, Cyl(0.012, 0.35, 6), M.orange, V(0.25, 1.28, 0));
  });
  const t0 = F.tanks[0].c, t1 = F.tanks[F.tanks.length - 1].c;
  line(gp, [loc(t0, 0, 0.24, -0.62), loc(t0, 0, 0.24, -0.86), loc(t1, 0, 0.24, -0.86), loc(t1, 0, 0.24, -0.62)], 0.02, "pump");
  const valve = (g, m, p, ry) => { const v = new THREE.Group(); v.position.copy(p); v.rotation.y = ry || 0; g.add(v); add(v, Box(0.13, 0.07, 0.08), M.black, V(0, 0, 0)); add(v, Cyl(0.042, 0.05, 14), M.black, V(0, 0.05, 0)); add(v, Cyl(0.022, 0.06, 10), m, V(0, 0.1, 0)); return v; };
  const discs = (g, x, y, z) => { add(g, Cyl(0.055, 0.24, 18), M.black, V(x, y - 0.13, z)); add(g, Cyl(0.062, 0.05, 18), M.red, V(x, y, z)); };
  const gauge = (g, x, y, z, ry) => { add(g, Cyl(0.04, 0.12, 14), M.grey, V(x, y + 0.03, z)); const q = new THREE.Group(); q.position.set(x, y + 0.13, z); q.rotation.y = ry || 0; g.add(q); add(q, Cyl(0.042, 0.022, 20), M.steel, V(0, 0, 0.03), { rx: Math.PI / 2 }); add(q, Cyl(0.036, 0.024, 20), M.white, V(0, 0, 0.031), { rx: Math.PI / 2 }); const n = add(q, Box(0.004, 0.03, 0.004), M.red, V(0, 0, 0.046)); n.geometry.translate(0, 0.012, 0); return n; };
  // Узел огорода: насос 24 В, фильтр, регулятор, четыре клапана под навесом, крайний для микро фермы
  const pn = new THREE.Group(), needles = []; pn.name = "узел огорода"; pn.position.copy(P(F.node_a)); pn.rotation.y = uAng; gp.add(pn);
  {
    for (let i = 0; i < 9; i++) add(pn, Box(0.105, 0.04, 1.5), M.wood, V(-0.52 + i * 0.13, 0.12, 0)); for (const z of [-0.6, 0.6]) add(pn, Box(1.2, 0.1, 0.1), M.woodDark, V(0, 0.05, z));
    for (const x of [-0.6, 0.6]) for (const z of [-0.72, 0.72]) add(pn, Box(0.08, x < 0 ? 1.7 : 1.5, 0.08), M.woodDark, V(x, x < 0 ? 0.85 : 0.75, z));
    add(pn, Box(1.7, 0.05, 1.9), M.roof, V(0, 1.65, 0), { rz: -0.165 });
    const y = 0.32, z0 = -0.45, yp = 0.62, X = 0.05;
    add(pn, Box(0.24, 0.04, 0.16), M.black, V(-0.2, 0.16, z0)); add(pn, Cyl(0.07, 0.2, 20), M.black, V(-0.13, 0.25, z0), { rz: Math.PI / 2 }); add(pn, Box(0.1, 0.13, 0.13), M.blue, V(-0.29, 0.25, z0));
    pn.updateMatrixWorld(); const inv = pn.matrixWorld.clone().invert(), s0 = loc(t1, 0, 0.24, -0.86).applyMatrix4(inv);
    line(pn, [s0, V(-0.8, 0.24, s0.z), V(-0.8, 0.24, z0), V(-0.34, 0.25, z0)], 0.018, "pump"); line(pn, [V(-0.29, 0.31, z0), V(-0.29, yp, z0), V(X, yp, z0), V(X, yp, 0.62)], 0.018, "pump");
    discs(pn, X, yp, -0.26); needles.push(gauge(pn, X, yp, 0, Math.PI / 2));
    [0.24, 0.42, 0.6].forEach((z, i) => { valve(pn, flow("g" + i), V(X + 0.12, yp, z)); line(pn, [V(X, yp, z), V(X + 0.26, yp, z), V(X + 0.26, 0.03, z)], 0.015, "g" + i); });
    stage = 8; valve(pn, flow("m"), V(X - 0.12, yp, 0.51)); line(pn, [V(X, yp, 0.51), V(X - 0.26, yp, 0.51), V(X - 0.26, 0.03, 0.51)], 0.015, "m");
    { const f = MF.feed.map(p => P(p, 0.03)); line(gp, [loc(F.node_a, X - 0.26, 0.03, 0.51), ...f.slice(1), P(MF.feed[MF.feed.length - 1], 0.12)], 0.018, "m", { from: 0.7 }); } stage = 5;
    add(pn, Box(0.04, 0.5, 0.05), M.woodDark, V(X, 0.37, -0.1)); add(pn, Box(0.04, 0.5, 0.05), M.woodDark, V(X, 0.37, 0.55));
    for (let z = 0; z < 3; z++) line(gp, [loc(F.node_a, 0.31, 0.03, 0.24 + z * 0.18), P(gl(z)[1][0], 0.03), P(gl(z)[1][0], 0.2)], 0.017, "g" + z);
  }
  // Скважина: оголовок, трос, обратный клапан, фильтр, регулятор, тройник на две линии; щит на стене дома
  stage = 1;
  const pw = new THREE.Group(); pw.name = "скважина"; pw.position.copy(P(F.well)); pw.rotation.y = uAng; gp.add(pw);
  {
    add(pw, Cyl(0.5, 0.12, 28), M.base, V(0, 0.06, 0)); add(pw, Cyl(0.075, 0.6, 18), M.blue, V(0, 0.4, 0)); add(pw, Cyl(0.1, 0.07, 18), M.steel, V(0, 0.72, 0));
    add(pw, new THREE.TorusGeometry(0.05, 0.01, 8, 18), M.steel, V(0, 0.8, 0)); for (const z of [-0.45, 0.45]) add(pw, Box(0.07, 1.5, 0.07), M.woodDark, V(0, 0.8, z)); add(pw, Box(0.07, 0.07, 1), M.woodDark, V(0, 1.52, 0)); add(pw, Cyl(0.07, 0.05, 16), M.steel, V(0, 1.42, 0), { rx: Math.PI / 2 });
    const y = 0.78, ex = -0.75;
    line(pw, [V(0, 0.74, 0), V(0, y + 0.1, 0), V(ex, y + 0.1, 0), V(ex, 0.32, 0)], 0.018, "well");
    add(pw, Cyl(0.03, 0.09, 12), M.orange, V(-0.18, y + 0.1, 0), { rz: Math.PI / 2 }); discs(pw, -0.42, y + 0.1, 0); needles.push(gauge(pw, ex + 0.12, y + 0.1, 0, 0)); add(pw, Box(0.09, 0.08, 0.08), M.black, V(ex, 0.55, 0));
    const inv = pw.matrixWorld.clone(); pw.updateMatrixWorld(); inv.copy(pw.matrixWorld).invert();
    const L1 = F.hose.map(p => P(p, 0.024)), L2 = F.tank_line.map(p => P(p, 0.024)), J = V(ex, 0.32, 0).applyMatrix4(pw.matrixWorld);
    // Шланг лежит свободной дугой, как настоящий
    const sag = (pts, k) => { const o = []; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.max(2, Math.ceil(a.distanceTo(b) / 0.5)), s = V(-(b.z - a.z), 0, b.x - a.x).normalize(); for (let j = i > 1 ? 1 : 0; j <= n; j++) { const t = j / n, v = a.clone().lerp(b, t).addScaledVector(s, k * Math.sin(t * Math.PI * 2) * Math.sin(t * Math.PI)); v.y = h(v.x, v.z) + 0.022; o.push(v); } } return o; };
    stage = 2; line(gp, [J, ...sag(L1, 0.5)], 0.02, "hose", { fine: 0.25 }); stage = 5;
    const up = loc(t0, 0.3, 1.3, 0), end = L2[L2.length - 1]; valve(gp, flow("tank"), L2[0].clone().lerp(L2[1], 0.35).add(V(0, 0.03, 0)), uAng + Math.PI / 2);
    line(gp, [J, ...sag(L2.slice(0, -1), 0.18), end, V(end.x, up.y, end.z), up, loc(t0, 0.3, 1.2, 0)], 0.017, "tank", { fine: 0.25 });
    // Щит на стене дома
    stage = 1; const b = new THREE.Group(); b.position.copy(P(at(15.08, 7), 1.65)); b.rotation.y = uAng; gp.add(b);
    add(b, Box(0.17, 0.42, 0.32), M.white, V(0, 0, 0)); add(b, Box(0.012, 0.36, 0.26), M.grey, V(0.09, 0, 0)); add(b, Cyl(0.014, 0.012, 10), M.green, V(0.1, 0.13, -0.08), { rz: Math.PI / 2 }); add(b, Cyl(0.02, 0.03, 12), M.red, V(0.1, 0.13, 0.08), { rz: Math.PI / 2 });
    beam(gp, P(at(15.12, 7), 1.44), P(at(15.12, 7), 0.02), 0.02, 0.02, M.black);
  }
  // У поля: Вентури, регулятор, четыре клапана и раздача по торцам рядов
  stage = 2;
  {
    const nb = new THREE.Group(), q = F.feeders[0].head; nb.position.copy(P(F.node_b)); nb.rotation.y = -Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]); gf.add(nb);
    add(nb, Box(0.9, 0.2, 0.05), M.green, V(0, 0.1, 0.22)); add(nb, Box(0.9, 0.2, 0.05), M.green, V(0, 0.1, -0.22)); for (const s of [-1, 1]) add(nb, Box(0.05, 0.2, 0.44), M.green, V(s * 0.44, 0.1, 0)); add(nb, Box(0.92, 0.03, 0.46), M.green, V(0, 0.38, -0.34), { rx: -1.15 });
    [0, 1, 2, 3].forEach(i => valve(nb, flow("f" + i), V(-0.27 + i * 0.18, 0.1, 0), Math.PI / 2));
    add(nb, Cyl(0.035, 0.1, 12, 0.014), M.orange, V(-0.72, 0.3, -0.16), { rx: Math.PI / 2 }); add(nb, Cyl(0.035, 0.1, 12, 0.014), M.orange, V(-0.72, 0.3, -0.26), { rx: -Math.PI / 2 }); add(nb, Cyl(0.13, 0.3, 20), M.white, V(-1.02, 0.15, -0.2)); add(nb, Cyl(0.05, 0.05, 14), M.blue, V(-1.02, 0.33, -0.2)); beam(nb, V(-1.02, 0.33, -0.2), V(-0.72, 0.3, -0.21), 0.012, 0.012, M.net, { flat: 1 });
    needles.push(gauge(nb, 0.6, 0.18, 0, 0));
    for (const f of F.feeders) line(gf, [P(f.pts[0], 0.05), P(f.pts[1], 0.05)], 0.02, "f" + (f.zone - 1)), line(gf, [P(f.head[0], 0.05), P(f.head[1], 0.05)], 0.02, "f" + (f.zone - 1));
    stage = 4; for (const [a, , z] of R) line(gf, [P([a[0] - U[0] * 0.45, a[1] - U[1] * 0.45], 0.06), P(a, 0.21)], 0.009, "f" + (z - 1), { flat: 1, fine: 2, from: LATER - 1 });
  }
  // Датчики почвы: 3 в огороде, 2 в поле, 1 на микро ферме
  stage = 7; const probes = [], probe = (g, p) => { const b = P(p, 0.2); add(g, Box(0.07, 0.42, 0.05), M.white, b.clone().add(V(0, 0.2, 0))); add(g, Cyl(0.03, 0.03, 10), M.blue, b.clone().add(V(0, 0.42, 0))); probes.push(b.add(V(0, 0.5, 0))); };
  for (const k of [2, 6, 10]) { const b = F.mini.beds[k]; probe(gg, [b.c[0] - U[0] * 1.75, b.c[1] - U[1] * 1.75]); }
  for (const k of [9, 27]) probe(gf, mix(R[k][0], R[k][1], 0.42));
  stage = 8; probe(gm, MF.probe);

  // ---------- Рост. d - дробный день сезона, 0 = 15 апреля; sc - номер погодного сценария ----------
  const YEL = C("#d9b94a"), BRN = C("#8a6f45"), FROST = C("#cfe0ee"), q1 = C();
  const goneDay = (c, s) => { // когда растение убрано с грядки
    if (!c.stay) return s.crops[c.crop].e + 1;
    let e = s.crops[c.crop].e; while (e < 153 && s.lo[e] > (c.film ? -30 : 0)) e++; return e;
  };
  const heat = (sc, crop, d) => { const c = F.sim.scenes[sc].crops[crop], x = d - c.s; if (x < 0) return -1; const i = Math.min(c.f.length - 1, Math.floor(x)), j = Math.min(c.f.length - 1, i + 1); return (c.f[i] + (c.f[j] - c.f[i]) * (x - Math.floor(x))) / 100; };
  function setDay(d, sc) {
    const s = F.sim.scenes[sc]; let moved = false;
    const lo = s.lo[Math.max(0, Math.min(s.lo.length - 1, Math.floor(d)))] / 10;
    for (const c of crops) {
      if (c.fixed) continue;
      const f = heat(sc, c.crop, d), gone = c.gone && c.gone[0] === sc ? c.gone[1] : (c.gone = [sc, goneDay(c, s)])[1];
      let k = 0, wilt = 1;
      if (f >= 0 && d < gone) {
        if (c.bloom) k = ease((f - c.bloom[0]) / 0.08) * (1 - ease((f - c.bloom[1]) / 0.1));
        else if (c.ripe) { const a = s.crops[c.crop].a / 100; k = ease((f - a * 0.55) / (a * 0.45)) * c.size; c.x.material.color.copy(c.ripe[0]).lerp(c.ripe[1], ease((f - a * 0.85) / (a * 0.3))); }
        else {
          const from = c.from || 0; k = f < from ? 0 : c.small + (1 - c.small) * ease((f - from) / (0.58 - from));
          const old = ease((f - 0.86) / 0.14); wilt = 1 - (c.potato ? 0.45 : c.stay ? 0.05 : 0.12) * old;
          q1.set("#ffffff").lerp(YEL, old * (c.potato ? 0.95 : 0.25)); if (c.potato) q1.lerp(BRN, ease((f - 0.97) / 0.03) * 0.5);
          if (lo <= 0 && !c.film) q1.lerp(FROST, 0.55); c.x.material.color.copy(q1);
        }
        if (c.bloom || c.ripe) k = k < 0.03 ? 0 : k;
      }
      c.x.visible = k > 0 && c.stage <= built; if (!k) { if (c.last !== 0) moved = true; c.last = 0; continue; }
      const key = k + wilt * 7; if (Math.abs(key - c.last) < 0.006) continue;
      c.last = key; moved = true;
      const lift = c.ripe || c.bloom ? heatSize(c, sc, d) : 1;
      c.list.forEach((p, i) => { O.position.copy(p.p); O.rotation.set(0, p.r, 0); const z = p.k * (c.ripe || c.bloom ? lift : k); O.scale.set(z, z * wilt, z); if (c.ripe) { O.scale.setScalar(z * (0.35 + 0.65 * k)); O.position.y += z * (1 - (0.35 + 0.65 * k)) * 0.3; } else if (c.bloom) O.scale.setScalar(z * (0.6 + 0.4 * k)); O.updateMatrix(); c.x.setMatrixAt(i, O.matrix); });
      c.x.instanceMatrix.needsUpdate = true;
    }
    cover.m.visible = built >= 9 && d >= s.crops[cover.crop].s && d < 155;
    // Степь зеленеет в мае и выгорает к августу
    steppe.color.set("#ffffff").lerp(q1.set("#a9c46a"), 0.75 * ease((d - 4) / 18) * (1 - ease((d - 62) / 40)));
    M.tuft.color.copy(q1.set("#ffffff").lerp(C("#86b04c"), 0.9 * ease((d - 4) / 18) * (1 - ease((d - 62) / 40))));
    return moved;
  }
  function heatSize(c, sc, d) { const f = heat(sc, c.crop, d), b = crops.find(x => x.crop === c.crop && !x.ripe && !x.bloom), from = b.from || 0; return b.small + (1 - b.small) * ease((f - from) / (0.58 - from)); }

  // Сборка: x от 0 до 10, слой номер s встаёт на место, пока x идёт от s до s + 1.
  // Тяжёлое опускается сверху, гребни, грядки и дуги поднимаются из земли, шланги и лента разматываются
  const from = [0, 9, 7, -0.42, 0, 9, -0.46, -2.3, -0.46], lines = { m: [8, 10, 8.4, 15], well: [1, 4], hose: [2, 17], tank: [5, 22], pump: [5, 6], f: [2, 26, 4, 28], g: [5, 14, 6, 28] };
  const fall = t => t < 0.72 ? 1 - Math.pow(t / 0.72, 2) : 0.16 * ((t - 0.72) / 0.28) * (1 - (t - 0.72) / 0.28), lim = t => Math.max(0, Math.min(1, t));
  let parts = null, asm = -1;
  function assemble(x) {
    if (Math.abs(x - asm) < 0.001) return false; asm = x;
    if (!parts) { parts = []; root.traverse(m => { if (m.isMesh && m.userData.stage !== undefined && !crops.some(c => c.x === m)) { m.userData.y = m.userData.y === undefined ? m.position.y : m.userData.y; parts.push(m); } }); }
    for (const m of parts) { const s = m.userData.stage, t = lim(x - s), y = from[s] || 0; if (m !== cover.m) m.visible = s < 0 || t > 0; m.position.y = m.userData.y + (s < 0 || t >= 1 ? 0 : y > 0 ? y * fall(t) : y * (1 - ease(t))); }
    for (const k in flowM) { const [s, L, s2, L2] = lines[k] || lines[k[0]]; flowM[k].userData.cut.value = s2 && x >= s2 ? (x >= Math.floor(s2) + 1 ? 1e6 : LATER - (k === "m" ? 4 : 2) + L2 * ease((x - s2) / (Math.floor(s2) + 1 - s2))) : x >= s + 1 && !s2 ? 1e6 : L * ease(lim(x - s)); }
    const b = Math.floor(x); if (b !== built) { built = b; for (const c of crops) if (!c.fixed) c.last = -9; } return true;
  }
  const setStage = k => assemble(k + 1);
  // Сотни мелких деталей склеиваются в десятки: телефону так намного легче. Для GLB не вызывается
  function merge() {
    parts = null; root.updateMatrixWorld(true); tankWater.concat(needles).forEach(x => { x.userData.live = 1; });
    for (const box of [groups.far, groups.land, groups.garden, groups.micro, groups.field, groups.pump, rows]) {
      const inv = box.matrixWorld.clone().invert(), bins = new Map(), walk = o => { for (const c of o.children) { if (c === rows && box !== rows) continue; if (c.isMesh && !c.isInstancedMesh && !c.userData.live) { const g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone(), k = [c.material.uuid, c.userData.stage, c.castShadow, c.renderOrder, Object.keys(g.attributes).sort()].join(); g.applyMatrix4(inv.clone().multiply(c.matrixWorld)); if (!bins.has(k)) bins.set(k, []); bins.get(k).push([c, g]); } walk(c); } };
      walk(box);
      for (const L of bins.values()) {
        const a = L[0][0], out = new THREE.BufferGeometry(); if (a.name === "ground") continue;
        for (const [n, at] of Object.entries(L[0][1].attributes)) { const q = new Float32Array(L.reduce((s, x) => s + x[1].attributes[n].array.length, 0)); let i = 0; for (const [, g] of L) { q.set(g.attributes[n].array, i); i += g.attributes[n].array.length; } out.setAttribute(n, new THREE.BufferAttribute(q, at.itemSize)); }
        const m = new THREE.Mesh(out, a.material); m.castShadow = a.castShadow; m.receiveShadow = true; m.renderOrder = a.renderOrder; m.userData.stage = a.userData.stage; box.add(m); for (const [c] of L) { c.removeFromParent(); c.children.slice().forEach(x => box.attach(x)); c.geometry.dispose(); }
      }
    }
  }

  const zoneP = [0, 1, 2, 3].map(z => { const r = R[z * 9 + 4]; return P(mix(r[0], r[1], 0.5), 1); }), Q = F.mini.poly;
  const MQ = MF.poly, mm = mix(mix(MQ[0], MQ[1], 0.5), mix(MQ[2], MQ[3], 0.5), 0.5);
  const mc = mix(mix(Q[0], Q[1], 0.5), mix(Q[2], Q[3], 0.5), 0.5);
  // Место под ящики с урожаем и разрез гребня: у нижнего правого угла огорода, перед полем
  const crate = at(F.mini.len + 1.9, -5.2);
  return {
    root, groups, rows, h, P, at, loc, setDay, setStage, assemble, merge, heat, goneDay, leafM, link, tunnel, tankWater, needles, uAng, M,
    u: { t: uT, wind: uWind, rain: uRain }, flow: flowM, soil: { field: fieldM, ridge: ridgeM, bed: bedM, micro: microM }, tex: T, bag, ball, leaf, geom, solid,
    crate, forms, peaks,
    anchors: { beds, micro: mBeds, microC: P(mm, 1.5), zones: zoneP, tank: P(mix(t0, t1, 0.5), 1.7), well: P(F.well, 1.75), pump: P(F.node_a, 1.95), nodeB: P(F.node_b, 0.8), shield: P(at(15.1, 7), 2.05), hose: P(mix(F.hose[0], F.hose[1], 0.45), 0.35), probes, tunnel: tunnel.pos(0.5, 0.5).add(V(0, 0.35, 0)) },
    focus: { all: [V(0.5, -1, -13), 60], garden: [P(mc, 0.3), 26], micro: [P(mm, 0.4), 13.5], field: [V(0, h(0, 0), 0.5), 40], pump: [P(mix(F.node_a, mix(t0, t1, 0.5), 0.55), 0.7), 6.4], well: [P(mix(F.well, F.node_w, 0.35), 0.8), 5.4] },
  };
};
