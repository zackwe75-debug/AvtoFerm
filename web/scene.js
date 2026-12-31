// 3D-сцена двух ферм. Все размеры в метрах, координаты приходят из data.js.
// window.buildFarm(THREE, FARM) -> { root, groups, setDay, setZone, anchors, focus }
window.buildFarm = function (THREE, F) {
  "use strict";
  THREE.ColorManagement.legacyMode = false; // цвета ниже заданы в sRGB
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const mat = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.92 }, o));
  const M = {
    earth: mat("#c2a473"), yard: mat("#a5855c"), field: mat("#8a6242"), ridge: mat("#7a5337"), soil: mat("#5e3f2a"),
    wood: mat("#b98a55"), woodDark: mat("#7d5a38"), leaf: mat("#5c9c3c", { flatShading: true }),
    potato: mat("#4f9138", { flatShading: true }), flower: mat("#e9dcff"), tape: mat("#17181a", { roughness: 0.6 }),
    pipe: mat("#2f6fc4", { roughness: 0.5 }), tank: mat("#30353a", { roughness: 0.55 }), steel: mat("#c9ced2", { metalness: 0.6, roughness: 0.35 }),
    blue: mat("#1668c7", { roughness: 0.45 }), grey: mat("#8d949a", { roughness: 0.6 }), black: mat("#1d1f22", { roughness: 0.6 }),
    white: mat("#eef0ee", { roughness: 0.6 }), red: mat("#cf3426", { roughness: 0.5 }), green: mat("#2f7d3b", { roughness: 0.6 }),
    wall: mat("#e6dcc8"), roof: mat("#a3b0ba", { roughness: 0.6, metalness: 0.25 }), bark: mat("#6a4d35"), net: mat("#d9d4c4"), orange: mat("#e07a1f"),
  };

  const DRY = new THREE.Color("#a8903f");

  // Общий уклон от улицы к дальнему краю поля
  const S = F.z, drop = S.drop;
  const h = (x, y) => -drop * ((x - S.origin[0]) * S.dir[0] + (y - S.origin[1]) * S.dir[1]) / S.length;
  const P = (p, up) => V(p[0], h(p[0], p[1]) + (up || 0), p[1]);
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(20270420);

  const root = new THREE.Group();
  const groups = { land: new THREE.Group(), garden: new THREE.Group(), field: new THREE.Group(), pump: new THREE.Group() };
  for (const k in groups) { groups[k].name = k; root.add(groups[k]); }

  const add = (g, geo, m, pos, o) => {
    const x = new THREE.Mesh(geo, m);
    if (pos) x.position.copy(pos);
    x.castShadow = !(o && o.flat); x.receiveShadow = true;
    if (o && o.ry) x.rotation.y = o.ry;
    if (o && o.rx) x.rotation.x = o.rx;
    if (o && o.rz) x.rotation.z = o.rz;
    g.add(x); return x;
  };
  const Box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  const Cyl = (r, l, n, r2) => new THREE.CylinderGeometry(r2 === undefined ? r : r2, r, l, n || 12);
  // Брусок между двумя точками
  const beam = (g, a, b, w, t, m, o) => {
    const d = b.clone().sub(a), x = add(g, Box(d.length(), t, w), m, a.clone().add(b).multiplyScalar(0.5), o);
    x.quaternion.setFromUnitVectors(V(1, 0, 0), d.normalize()); return x;
  };
  const tube = (g, a, b, r, m, o) => {
    const d = b.clone().sub(a), x = add(g, Cyl(r, d.length(), 8), m, a.clone().add(b).multiplyScalar(0.5), o);
    x.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return x;
  };
  const merge = parts => {
    const pos = [], nor = [];
    for (const p of parts) {
      const g = p.index ? p.toNonIndexed() : p;
      g.computeVertexNormals();
      pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    return g;
  };
  const poly = (g, pts, m, up) => {
    const v = []; const q = pts.map(p => P(p, up));
    for (let i = 1; i < q.length - 1; i++) v.push(q[0], q[i + 1], q[i]);
    const geo = new THREE.BufferGeometry().setFromPoints(v);
    geo.computeVertexNormals();
    if (geo.attributes.normal.getY(0) < 0) { geo.setFromPoints(v.reverse()); geo.computeVertexNormals(); }
    return add(g, geo, m, null, { flat: 1 });
  };

  // --- Земля вокруг: круг, к краю растворяется в небе ---
  {
    const g = new THREE.CircleGeometry(85, 48, 0, Math.PI * 2); g.rotateX(-Math.PI / 2);
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { a.setZ(i, a.getZ(i) - 14); a.setX(i, a.getX(i) - 1); a.setY(i, h(a.getX(i), a.getZ(i)) - 0.03); }
    g.computeVertexNormals();
    const m = M.earth;
    if (typeof document !== "undefined") {
      const c = document.createElement("canvas"); c.width = c.height = 256;
      const x = c.getContext("2d"), q = x.createRadialGradient(128, 128, 0, 128, 128, 128);
      q.addColorStop(0, "#fff"); q.addColorStop(0.55, "#fff"); q.addColorStop(0.98, "#000"); x.fillStyle = q; x.fillRect(0, 0, 256, 256);
      m.alphaMap = new THREE.CanvasTexture(c); m.transparent = true;
    }
    add(groups.land, g, m, null, { flat: 1 }).name = "ground";
  }
  // --- Дом и деревья: условно, для масштаба ---
  {
    const H = F.house, c = mix(H[0], H[2], 0.5), a = Math.atan2(F.mini.u[1], F.mini.u[0]);
    const g = new THREE.Group(); g.position.copy(P(c, 0)); g.rotation.y = -a; groups.land.add(g);
    add(g, Box(8.4, 3, 9.4), M.wall, V(0, 1.4, 0));
    const s = new THREE.Shape(); s.moveTo(-4.9, 0); s.lineTo(4.9, 0); s.lineTo(0, 2.1); s.closePath();
    const r = new THREE.ExtrudeGeometry(s, { depth: 10, bevelEnabled: false }); r.translate(0, 0, -5);
    add(g, r, M.roof, V(0, 2.9, 0));
    const at = (u, v) => [S.origin[0] + F.mini.u[0] * u + F.mini.v[0] * v, S.origin[1] + F.mini.u[1] * u + F.mini.v[1] * v];
    for (const [u, v, k] of [[0.8, -6.6, 1], [5.4, -6.9, 0.85], [-1.6, -9.6, 0.9]]) {
      const p = P(at(u, v)); add(groups.land, Cyl(0.16, 2.2, 7), M.bark, p.clone().add(V(0, 1.1, 0)));
      for (const [x, y, z, r2] of [[0, 3.3, 0, 1.7], [0.9, 2.7, 0.5, 1.2], [-0.8, 2.8, -0.6, 1.25], [0.1, 4.3, 0.2, 1.1]])
        add(groups.land, new THREE.IcosahedronGeometry(r2 * k, 1), M.leaf, p.clone().add(V(x * k, y * k + 0.3, z * k)));
    }
  }

  // Растения: каждый вид - один InstancedMesh, рост меняет только матрицы
  const crops = [], O = new THREE.Object3D();
  const plant = (g, geo, m, list, day, lo) => {
    const x = new THREE.InstancedMesh(geo, m, list.length);
    x.castShadow = x.receiveShadow = true; x.frustumCulled = false; if (lo) x.userData.lo = lo;
    list.forEach(p => { p.r = rnd() * 6.28; p.k = 0.86 + rnd() * 0.28; });
    g.add(x); crops.push({ x, list, day }); return x;
  };
  const blob = (r, x, y, z, sy) => { const g = new THREE.IcosahedronGeometry(r, 0); g.scale(1, sy || 0.8, 1); g.translate(x, y, z); return g; };
  const bush = merge([blob(0.17, 0, 0.2, 0, 1.1), blob(0.14, 0.13, 0.15, 0.07), blob(0.14, -0.11, 0.16, 0.1), blob(0.13, -0.02, 0.15, -0.15)]);

  const zoneM = []; // лента каждой зоны: по ней видно, где сейчас вода
  for (let z = 0; z < 7; z++) zoneM.push(M.tape.clone());

  // --- Огород ---
  let film = null; // плёнка на дугах: с посадки до конца июня и снова с последней недели августа
  const gg = groups.garden, beds = [], day = s => Date.parse("2027-" + s + "T00:00:00Z") / 864e5;
  const rows = new THREE.Group(); rows.name = "грядки"; gg.add(rows); // прячутся, когда смотрим насосный узел вблизи
  poly(gg, F.mini.poly, M.yard, 0);
  {
    const Q = F.mini.poly;
    // Штакетник: столбы и две жерди; со стороны поля проход
    for (let i = 0; i < 4; i++) {
      const a = Q[i], b = Q[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 2.4);
      for (let k = 0; k < n; k++) {
        const gate = (i === 2 && k === n - 1) || (i === 0 && k === n - 2);
        const p = mix(a, b, k / n), q = mix(a, b, (k + 1) / n);
        add(gg, Box(0.09, 1.25, 0.09), M.woodDark, P(p, 0.6));
        if (!gate) for (const y of [0.45, 1.0]) beam(gg, P(p, y), P(q, y), 0.03, 0.09, M.wood);
      }
    }
    const ang = -Math.atan2(F.mini.u[1], F.mini.u[0]), [bl, bw] = F.mini.bed;
    const kinds = {
      low: merge([blob(0.09, 0, 0.1, 0, 1.5), blob(0.06, 0.06, 0.07, 0.03, 1.4), blob(0.06, -0.05, 0.07, -0.04, 1.4)]),
      head: merge([blob(0.17, 0, 0.17, 0, 0.9), blob(0.2, 0, 0.07, 0, 0.35)]),
      big: merge([blob(0.3, 0, 0.3, 0, 0.6), blob(0.24, 0.27, 0.22, 0.1, 0.6), blob(0.24, -0.23, 0.24, 0.17, 0.6), blob(0.22, 0, 0.2, -0.28, 0.6)]),
      bush: merge([blob(0.2, 0, 0.5, 0, 1.1), blob(0.16, 0.12, 0.36, 0.08), blob(0.16, -0.12, 0.36, -0.06), Cyl(0.018, 0.4, 5).translate(0, 0.18, 0)]),
      stake: merge([blob(0.2, 0, 0.42, 0, 1.2), blob(0.19, 0.05, 0.85, 0.03, 1.2), blob(0.16, -0.04, 1.25, 0, 1.2), Cyl(0.015, 1.3, 5).translate(0, 0.65, 0)]),
    };
    const fruit = { low: null, head: null, big: [[0.24, 0.1, 0.2, 0.09], [-0.2, 0.09, -0.12, 0.08]], bush: [[0.17, 0.4, 0.1, 0.055], [-0.15, 0.36, 0.09, 0.055], [0.04, 0.42, -0.18, 0.055]],
      stake: [[0.2, 0.5, 0.05, 0.05], [-0.17, 0.72, 0.1, 0.05], [0.12, 0.98, 0.14, 0.05], [0.05, 0.62, -0.19, 0.05], [-0.1, 1.15, -0.13, 0.045]] };
    for (const b of F.mini.beds) {
      const g = new THREE.Group(); g.name = b.name; g.position.copy(P(b.c)); g.rotation.y = ang; rows.add(g);
      add(g, Box(bl, 0.2, bw), M.soil, V(0, 0.09, 0));
      for (const s of [-1, 1]) {
        add(g, Box(bl + 0.08, 0.24, 0.04), M.wood, V(0, 0.12, s * (bw / 2 + 0.02)));
        add(g, Box(0.04, 0.24, bw), M.wood, V(s * (bl / 2 + 0.02), 0.12, 0));
      }
      const t = b.grow.map(day), list = [], n = Math.floor((bl - 0.2) / b.step) + 1, off = (n - 1) * b.step / 2;
      const gapR = b.rows === 1 ? 0 : b.rows === 2 ? 0.7 : 0.96 / (b.rows - 1);
      for (let r = 0; r < b.rows; r++) for (let i = 0; i < n; i++) list.push({ p: V(i * b.step - off, 0.19, (r - (b.rows - 1) / 2) * gapR) });
      const leafy = b.form === "low" || b.form === "head";
      const m = leafy ? mat(b.form === "head" ? b.color : ({ "Морковь": "#6da83c", "Свёкла": "#6f3d3f", "Лук": "#7fa35a" })[b.name] || b.color, { flatShading: true }) : M.leaf;
      plant(g, kinds[b.form], m, list, t);
      if (fruit[b.form]) plant(g, merge(fruit[b.form].map(f => new THREE.IcosahedronGeometry(f[3], 0).translate(f[0], f[1], f[2]))), mat(b.color, { roughness: 0.5 }), list.map(o => ({ p: o.p })), [t[1] - 12, t[1] + 10, t[2]]);
      if (b.form === "stake") for (const s of [-1, 1]) {
        const y = 1.85;
        for (const x of [-bl / 2 + 0.1, 0, bl / 2 - 0.1]) add(g, Cyl(0.02, y, 6), M.woodDark, V(x, y / 2, s * 0.35));
        for (const k of [0.8, 1.3, 1.8]) beam(g, V(-bl / 2 + 0.1, k, s * 0.35), V(bl / 2 - 0.1, k, s * 0.35), 0.008, 0.008, M.net, { flat: 1 });
      }
      beds.push({ name: b.name, zone: b.zone, p: P(b.c, b.form === "stake" ? 2.1 : 0.9) });
    }
    // Дуги над зоной 1 и плёнка на холодное время
    const Z1 = F.mini.lines.filter(l => l[2] === 1), A0 = Z1[1][0], A1 = Z1[1][1], hw = 0.72, arc = [];
    for (let i = 0; i <= 12; i++) { const t = Math.PI * i / 12; arc.push([-hw * Math.cos(t), 0.1 + 1.85 * Math.pow(Math.sin(t), 0.55)]); }
    const at3 = (t, [x, y]) => { const c = mix(A0, A1, t); return P([c[0] + F.mini.v[0] * x, c[1] + F.mini.v[1] * x], y); };
    for (let k = 0; k < 13; k++) for (let i = 1; i < arc.length; i++) tube(rows, at3(k / 12, arc[i - 1]), at3(k / 12, arc[i]), 0.012, M.white);
    const fv = []; for (let i = 1; i < arc.length; i++) { const a = at3(0, arc[i - 1]), b = at3(0, arc[i]), c = at3(1, arc[i]), d = at3(1, arc[i - 1]); fv.push(a, b, c, a, c, d); }
    const fg = new THREE.BufferGeometry().setFromPoints(fv); fg.computeVertexNormals();
    film = add(rows, fg, new THREE.MeshStandardMaterial({ color: "#f4fbff", transparent: true, opacity: 0.38, roughness: 0.25, side: THREE.DoubleSide, depthWrite: false }), null, { flat: 1 }); film.name = "плёнка"; film.renderOrder = 1; film.receiveShadow = false;
    for (const [a, b, z] of F.mini.lines) beam(rows, P(a, 0.21), P(b, 0.21), 0.035, 0.02, zoneM[z - 1], { flat: 1 });
    // Коллектор раздачи по грядкам
    for (let z = 0; z < 3; z++) { const L = F.mini.lines.filter(l => l[2] === z + 1); tube(gg, P(L[0][0], 0.2), P(L[2][0], 0.2), 0.025, M.pipe); }
  }

  // --- Картофельное поле ---
  const gf = groups.field, R = F.field.rows, spots = [];
  poly(gf, F.field.poly, M.field, 0);
  for (const p of F.field.poly) { add(gf, Box(0.08, 1, 0.08), M.woodDark, P(p, 0.5)); add(gf, Box(0.1, 0.12, 0.1), M.red, P(p, 1)); }
  {
    const s = new THREE.Shape(); s.moveTo(-0.29, 0); s.lineTo(-0.1, 0.2); s.lineTo(0.1, 0.2); s.lineTo(0.29, 0); s.closePath();
    for (const [a, b, z] of R) {
      const A = P(a), B = P(b), d = B.clone().sub(A), g = new THREE.ExtrudeGeometry(s, { depth: d.length(), bevelEnabled: false });
      const x = add(gf, g, M.ridge, A); x.quaternion.setFromUnitVectors(V(0, 0, 1), d.clone().normalize());
      beam(gf, P(a, 0.215), P(b, 0.215), 0.045, 0.02, zoneM[2 + z], { flat: 1 });
      const n = Math.floor(d.length() / F.field.in_row) + 1;
      for (let i = 0; i < n; i++) spots.push({ p: A.clone().addScaledVector(d, i * F.field.in_row / d.length()).add(V((rnd() - 0.5) * 0.05, 0.17, (rnd() - 0.5) * 0.05)) });
    }
  }
  const p0 = Date.parse(F.plant_day + "T00:00:00Z") / 864e5;
  plant(gf, bush, M.potato, spots, [p0 + 22, p0 + 58, p0 + 106], blob(0.24, 0, 0.17, 0, 0.8));
  plant(gf, merge([blob(0.035, 0.05, 0.42, 0), blob(0.03, -0.08, 0.36, 0.08), blob(0.03, 0.12, 0.33, -0.07)]), M.flower, spots.filter((_, i) => i % 3 === 0).map(o => ({ p: o.p })), [p0 + 48, p0 + 58, p0 + 80], blob(0.05, 0.03, 0.4, 0));

  // --- Насосный узел ---
  const gp = groups.pump, uAng = -Math.atan2(F.mini.u[1], F.mini.u[0]);
  F.tanks.forEach((t, i) => {
    const g = new THREE.Group(); g.position.copy(P(t.c)); g.rotation.y = uAng; gp.add(g);
    for (const x of [-0.42, 0, 0.42]) add(g, Box(0.1, 0.11, 1.2), M.woodDark, V(x, 0.06, 0));
    add(g, Box(1, 0.03, 1.2), M.steel, V(0, 0.13, 0));
    add(g, Box(0.93, 0.98, 1.13), M.tank, V(0, 0.64, 0));
    add(g, Cyl(0.11, 0.06, 16), i ? M.black : M.red, V(0, 1.16, 0));
    for (const y of [0.2, 0.42, 0.64, 0.86, 1.1]) {
      for (const s of [-1, 1]) { add(g, Box(1, 0.02, 0.02), M.steel, V(0, y, s * 0.59)); add(g, Box(0.02, 0.02, 1.2), M.steel, V(s * 0.49, y, 0)); }
    }
    for (const s of [-1, 1]) {
      for (const x of [-0.49, -0.25, 0, 0.25, 0.49]) add(g, Box(0.02, 0.96, 0.02), M.steel, V(x, 0.65, s * 0.59));
      for (const z of [-0.3, 0, 0.3]) add(g, Box(0.02, 0.96, 0.02), M.steel, V(s * 0.49, 0.65, z));
    }
    add(g, Cyl(0.035, 0.14, 10), M.red, V(0, 0.24, -0.64), { rx: Math.PI / 2 });
    // Поплавки: видны штоком над крышкой первого бака
    if (!i) { add(g, Cyl(0.012, 0.35, 6), M.orange, V(0.25, 1.28, 0)); }
  });
  // Перемычка между баками и подача к насосу огорода. Выход смотрит на грядки
  const loc = (t, x, y, z) => { const c = Math.cos(uAng), s = Math.sin(uAng), p = P(t); return V(p.x + x * c + z * s, p.y + y, p.z - x * s + z * c); };
  const last = F.tanks[F.tanks.length - 1];
  F.tanks.forEach((t, i) => { tube(gp, loc(t.c, 0, 0.24, -0.6), loc(t.c, 0, 0.24, -0.86), 0.02, M.pipe); if (t !== last) tube(gp, loc(t.c, 0, 0.24, -0.86), loc(F.tanks[i + 1].c, 0, 0.24, -0.86), 0.02, M.pipe); });

  const pn = new THREE.Group(); pn.name = "узел"; pn.position.copy(P(F.node_a)); pn.rotation.y = uAng; gp.add(pn);
  {
    // Помост 1.8 x 1.0 м под навесом. Вода из баков и из скважины сходится перед фильтром.
    for (let i = 0; i < 9; i++) add(pn, Box(0.105, 0.04, 1.9), M.wood, V(-0.52 + i * 0.13, 0.12, 0));
    for (const z of [-0.8, 0.8]) add(pn, Box(1.2, 0.1, 0.1), M.woodDark, V(0, 0.05, z));
    for (const x of [-0.6, 0.6]) for (const z of [-0.95, 0.95]) add(pn, Box(0.08, x < 0 ? 2.1 : 1.9, 0.08), M.woodDark, V(x, x < 0 ? 1.05 : 0.95, z));
    add(pn, Box(1.7, 0.04, 2.4), M.roof, V(0, 2.05, 0), { rz: -0.165 });
    // Насос: улитка, двигатель, клеммник
    const y = 0.32, z0 = -0.55;
    add(pn, Cyl(0.11, 0.1, 20), M.blue, V(-0.32, y, z0), { rz: Math.PI / 2 });
    add(pn, Cyl(0.085, 0.26, 20), M.blue, V(-0.13, y, z0), { rz: Math.PI / 2 });
    for (let i = 0; i < 7; i++) add(pn, Cyl(0.093, 0.008, 20), M.grey, V(-0.22 + i * 0.03, y, z0), { rz: Math.PI / 2 });
    add(pn, Box(0.12, 0.05, 0.09), M.black, V(-0.13, y + 0.11, z0));
    add(pn, Box(0.24, 0.04, 0.16), M.black, V(-0.17, 0.16, z0));
    add(pn, Cyl(0.02, 0.12, 10), M.grey, V(-0.32, y + 0.16, z0));
    // Всасывание
    tube(pn, V(-0.62, y, z0), V(-0.37, y, z0), 0.02, M.pipe);
    const start = loc(last.c, 0, 0.24, -0.86), inv = new THREE.Matrix4();
    pn.updateMatrixWorld(); inv.copy(pn.matrixWorld).invert();
    const s0 = start.applyMatrix4(inv), sx = -0.8;
    tube(pn, s0, V(sx, 0.24, s0.z), 0.02, M.pipe); tube(pn, V(sx, 0.24, s0.z), V(sx, 0.24, z0), 0.02, M.pipe); tube(pn, V(sx, 0.24, z0), V(-0.62, y, z0), 0.02, M.pipe);
    // Напор: фильтр, Вентури, регулятор с манометром, датчик протока, коллектор
    const yp = 0.62, X = 0.05;
    tube(pn, V(-0.32, y + 0.2, z0), V(-0.32, yp, z0), 0.018, M.pipe); tube(pn, V(-0.32, yp, z0), V(X, yp, z0), 0.018, M.pipe);
    tube(pn, V(X, yp, z0), V(X, yp, 0.86), 0.018, M.pipe);
    add(pn, Cyl(0.055, 0.24, 18), M.black, V(X, yp - 0.13, -0.36)); add(pn, Cyl(0.062, 0.05, 18), M.red, V(X, yp, -0.36));
    tube(pn, V(X, yp, -0.24), V(X, yp + 0.16, -0.24), 0.012, M.pipe); tube(pn, V(X, yp + 0.16, -0.24), V(X, yp + 0.16, 0), 0.012, M.pipe); tube(pn, V(X, yp + 0.16, 0), V(X, yp, 0), 0.012, M.pipe);
    add(pn, Cyl(0.03, 0.08, 10, 0.012), M.orange, V(X, yp + 0.16, -0.15), { rx: Math.PI / 2 }); add(pn, Cyl(0.03, 0.08, 10, 0.012), M.orange, V(X, yp + 0.16, -0.08), { rx: -Math.PI / 2 });
    add(pn, Cyl(0.04, 0.12, 14), M.grey, V(X, yp + 0.03, 0.1)); add(pn, Cyl(0.035, 0.02, 18), M.white, V(X + 0.05, yp + 0.1, 0.1), { rz: Math.PI / 2 });
    add(pn, Box(0.07, 0.07, 0.08), M.black, V(X, yp, 0.24));
    // Ввод из скважины с обратным клапаном; клапан наполнения и труба к крышке бака
    const wx = 0.75, tk = loc(F.tanks[0].c, 0.3, 0, -0.75).applyMatrix4(inv);
    for (const [a, b] of [[V(wx, 0.04, 1.3), V(wx, 0.04, z0)], [V(wx, 0.04, z0), V(wx, yp, z0)], [V(wx, yp, z0), V(X, yp, z0)]]) tube(pn, a, b, 0.024, M.pipe);
    add(pn, Cyl(0.035, 0.09, 12), M.grey, V(0.45, yp, z0), { rz: Math.PI / 2 }); add(pn, Cyl(0.03, 0.08, 12), M.grey, V(-0.12, yp, z0), { rz: Math.PI / 2 });
    add(pn, Box(0.1, 0.06, 0.07), M.black, V(X - 0.1, yp, 0.62)); add(pn, Cyl(0.04, 0.05, 14), M.black, V(X - 0.1, yp + 0.05, 0.62)); add(pn, Cyl(0.018, 0.06, 10), M.orange, V(X - 0.1, yp + 0.1, 0.62));
    for (const [a, b] of [[V(X, yp, 0.62), V(-0.25, yp, 0.62)], [V(-0.25, yp, 0.62), V(-0.25, 0.06, 0.62)], [V(-0.25, 0.06, 0.62), V(-0.25, 0.06, tk.z)], [V(-0.25, 0.06, tk.z), V(tk.x, 0.06, tk.z)], [V(tk.x, 0.06, tk.z), V(tk.x, 1.3, tk.z)], [V(tk.x, 1.3, tk.z), V(tk.x, 1.3, tk.z + 0.45)]]) tube(pn, a, b, 0.018, M.pipe);
    // 3 клапана огорода и выход на поле
    [0.4, 0.55, 0.7, 0.86].forEach((z, i) => {
      if (i < 3) {
        add(pn, Box(0.1, 0.06, 0.07), M.black, V(X + 0.1, yp, z)); add(pn, Cyl(0.04, 0.05, 14), M.black, V(X + 0.1, yp + 0.05, z));
        add(pn, Cyl(0.018, 0.06, 10), zoneM[i], V(X + 0.1, yp + 0.1, z));
      }
      tube(pn, V(X, yp, z), V(X + (i < 3 ? 0.24 : 0.36), yp, z), 0.016, M.pipe);
      tube(pn, V(X + (i < 3 ? 0.24 : 0.36), yp, z), V(X + (i < 3 ? 0.24 : 0.36), 0.02, z), 0.016, M.pipe);
    });
    add(pn, Box(0.04, 0.5, 0.05), M.woodDark, V(X, 0.37, 0.3)); add(pn, Box(0.04, 0.5, 0.05), M.woodDark, V(X, 0.37, 0.93));
    // Щит автоматики на задних стойках
    add(pn, Box(0.04, 0.12, 1.9), M.woodDark, V(-0.6, 1.62, 0)); add(pn, Box(0.04, 0.12, 1.9), M.woodDark, V(-0.6, 1.22, 0));
    add(pn, Box(0.17, 0.4, 0.3), M.white, V(-0.5, 1.42, 0.35)); add(pn, Box(0.012, 0.36, 0.26), M.grey, V(-0.41, 1.42, 0.35));
    add(pn, Cyl(0.012, 0.012, 10), M.green, V(-0.4, 1.55, 0.27), { rz: Math.PI / 2 }); add(pn, Cyl(0.02, 0.03, 12), M.red, V(-0.4, 1.55, 0.43), { rz: Math.PI / 2 });
  }
  // Скважина во дворе и труба к узлу
  {
    const w = P(F.well), g = groups.land, L = F.well_line;
    add(g, Cyl(0.45, 0.12, 24), M.grey, w.clone().add(V(0, 0.06, 0))); add(g, Cyl(0.08, 0.6, 16), M.blue, w.clone().add(V(0, 0.4, 0))); add(g, Cyl(0.11, 0.08, 16), M.steel, w.clone().add(V(0, 0.73, 0)));
    for (let i = 1; i < L.length - 1; i++) tube(g, P(L[i - 1], 0.04), P(L[i], 0.04), 0.035, M.pipe);
  }
  // Трубы от узла к грядкам, магистраль и раздача по полю
  for (let z = 0; z < 3; z++) { const a = loc(F.node_a, 0.29, 0.03, 0.4 + z * 0.15), L = F.mini.lines.filter(l => l[2] === z + 1); tube(gp, a, P(L[1][0], 0.2), 0.02, M.pipe); }
  {
    const pts = F.main.map(p => P(p, 0.04)); pts[0] = loc(F.node_a, 0.41, 0.02, 0.86);
    for (let i = 1; i < pts.length; i++) tube(gp, pts[i - 1], pts[i], 0.035, M.pipe);
    for (const f of F.feeders) { tube(gf, P(f.pts[0], 0.06), P(f.pts[1], 0.06), 0.03, M.pipe); tube(gf, P(f.head[0], 0.08), P(f.head[1], 0.08), 0.03, zoneM[2 + f.zone]); }
    for (const [a, , z] of R) { const e = P(a, 0.21), s = P([a[0] - F.mini.u[0] * 0.45, a[1] - F.mini.u[1] * 0.45], 0.08); tube(gf, s, e, 0.012, zoneM[2 + z], { flat: 1 }); }
    const nb = new THREE.Group(); nb.position.copy(P(F.node_b)); nb.rotation.y = -Math.atan2(F.feeders[0].head[1][1] - F.feeders[0].head[0][1], F.feeders[0].head[1][0] - F.feeders[0].head[0][0]); gf.add(nb);
    add(nb, Box(0.62, 0.22, 0.04), M.green, V(0, 0.11, 0.21)); add(nb, Box(0.62, 0.22, 0.04), M.green, V(0, 0.11, -0.21));
    add(nb, Box(0.04, 0.22, 0.42), M.green, V(0.31, 0.11, 0)); add(nb, Box(0.04, 0.22, 0.42), M.green, V(-0.31, 0.11, 0));
    add(nb, Box(0.62, 0.03, 0.42), M.green, V(0, 0.4, -0.3), { rx: -1.15 });
    [0, 1, 2, 3].forEach(i => { add(nb, Box(0.08, 0.07, 0.12), M.black, V(-0.21 + i * 0.14, 0.1, 0)); add(nb, Cyl(0.022, 0.07, 10), zoneM[3 + i], V(-0.21 + i * 0.14, 0.17, 0)); });
  }
  // --- Датчики влажности: 3 в огороде, 2 в поле ---
  const probes = [];
  const probe = (g, p) => { const b = P(p, 0.2); add(g, Box(0.07, 0.42, 0.05), M.white, b.clone().add(V(0, 0.2, 0))); add(g, Cyl(0.03, 0.03, 10), M.blue, b.clone().add(V(0, 0.42, 0))); probes.push(b.add(V(0, 0.5, 0))); };
  for (const k of [2, 6, 10]) { const b = F.mini.beds[k]; probe(gg, [b.c[0] - F.mini.u[0] * 1.75, b.c[1] - F.mini.u[1] * 1.75]); }
  for (const k of [9, 27]) probe(gf, mix(R[k][0], R[k][1], 0.42));

  // Рост на дату: 0 - нет, 1 - полный размер; к концу срока ботва вянет
  const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  function setDay(d) {
    for (const c of crops) {
      const [a, b, e] = c.day, wilt = 1 - 0.55 * ease((d - e + 12) / 14);
      const k = d < a || d > e + 4 ? 0 : (0.12 + 0.88 * ease((d - a) / (b - a)));
      c.x.visible = k > 0; if (!k) continue;
      c.list.forEach((o, i) => { O.position.copy(o.p); O.rotation.set(0, o.r, 0); O.scale.set(k * o.k, k * o.k * wilt, k * o.k); O.updateMatrix(); c.x.setMatrixAt(i, O.matrix); });
      c.x.instanceMatrix.needsUpdate = true;
    }
    film.visible = (d >= day("05-20") && d < day("06-28")) || (d >= day("08-25") && d <= day("09-12"));
    M.potato.color.set("#4f9138").lerp(DRY, ease((d - p0 - 88) / 18));
  }
  // Подсветка зоны, которая поливается сейчас (0-6 или -1): лента и прозрачная плёнка над участком
  const wet = new THREE.MeshBasicMaterial({ color: "#1593ff", transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  const films = [0, 1, 2, 3, 4, 5, 6].map(z => {
    const side = z < 3 ? F.mini.v : null, L = z < 3 ? F.mini.lines.filter(l => l[2] === z + 1) : R.filter(r => r[2] === z - 2);
    const a = L[0], b = L[L.length - 1], g = z < 3 ? gg : gf, k = 0.22;
    const out = (p, q) => side ? [p[0] + (p[0] - q[0]) * k, p[1] + (p[1] - q[1]) * k] : p;
    const m = poly(g, [out(a[0], b[0]), out(b[0], a[0]), out(b[1], a[1]), out(a[1], b[1])], wet, z < 3 ? 0.42 : 0.5);
    m.receiveShadow = false; m.visible = false; m.renderOrder = 2; return m;
  });
  function setZone(z) {
    films.forEach((m, i) => { m.visible = i === z; });
    zoneM.forEach((m, i) => { m.color.set(i === z ? "#19a7ff" : "#17181a"); m.emissive.set(i === z ? "#0a7fe0" : "#000000"); });
  }
  const zoneP = [0, 1, 2, 3].map(z => { const r = R[z * 9 + 4]; return P(mix(r[0], r[1], 0.5), 1); });
  const c = F.node_a, mc = mix(mix(F.mini.poly[0], F.mini.poly[1], 0.5), mix(F.mini.poly[2], F.mini.poly[3], 0.5), 0.5);
  return {
    root, groups, rows, setDay, setZone, h,
    anchors: { beds, zones: zoneP, tank: P(mix(F.tanks[0].c, last.c, 0.5), 1.6), well: P(F.well, 1.2), pump: P(c, 2.5), nodeB: P(F.node_b, 0.8), probes, pumpAt: (x, y, z) => loc(c, x, y, z) },
    focus: { all: [V(0.5, -1, -13), 62], garden: [P(mc, 0.3), 27], field: [V(0, h(0, 0), 0.5), 40], pump: [P(mix(c, last.c, 0.36), 0.85), 5.6] },
  };
};
