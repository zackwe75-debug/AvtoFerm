// Выгружает 3D-модели из web/scene.js в models/*.glb (Blender, SketchUp, просмотр на Android).
// Запуск: node tools/export_glb.js     Нужен playwright с Chromium.
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), LIB = "https://cdn.jsdelivr.net/npm/three@0.147.0/", local = process.env.THREE_DIR;
const FILES = { "vsya-ferma": ["land", "garden", "micro", "field", "pump"], ogorod: ["garden"], "mikro-ferma": ["micro"], kartofel: ["field"], "nasosnyi-uzel": ["pump"] };
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  p.on("pageerror", e => { throw e; });
  if (local) await p.route(LIB + "**", r => r.fulfill({ path: path.join(local, r.request().url().slice(LIB.length)), contentType: "text/javascript" }));
  await p.goto("about:blank");
  for (const u of ["build/three.min.js", "examples/js/exporters/GLTFExporter.js"]) await p.addScriptTag({ url: LIB + u });
  for (const f of ["web/data.js", "web/scene.js"]) await p.addScriptTag({ path: path.join(ROOT, f) });
  for (const [name, keep] of Object.entries(FILES)) {
    const data = await p.evaluate(async keep => {
      const T = THREE, farm = buildFarm(T, FARM);
      farm.setDay(80, 0); // 4 июля обычного сезона
      for (const k in farm.groups) if (!keep.includes(k)) farm.root.remove(farm.groups[k]);
      const inst = [];
      farm.root.traverse(o => { if (o.isInstancedMesh) inst.push(o); if (o.material) o.material.onBeforeCompile = () => {}; });
      // Экземпляры растений разворачиваем в обычную сетку: так файл открывается везде.
      // Кустов картофеля три тысячи, поэтому листьев у каждого вдвое меньше
      const m = new T.Matrix4(), v = new T.Vector3(), nm = new T.Matrix3();
      for (const o of inst) {
        const g = o.geometry, half = o.count > 3000 ? 2 : 1, I = [...(g.index ? g.index.array : Array(g.attributes.position.count).keys())].filter((_, j) => Math.floor(j / 12) % half === 0), idx = new Uint32Array(o.visible ? o.count * I.length : 0), P = g.attributes.position, N = g.attributes.normal, c = P.count, pos = new Float32Array(o.count * c * 3), nor = new Float32Array(o.count * c * 3), L = g.attributes.color, col = L && new Uint8Array(o.count * c * 4);
        if (o.visible) for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m); nm.getNormalMatrix(m); for (let j = 0; j < I.length; j++) idx[i * I.length + j] = I[j] + i * c;
          for (let j = 0; j < c; j++) { v.fromBufferAttribute(P, j).applyMatrix4(m).toArray(pos, (i * c + j) * 3); v.fromBufferAttribute(N, j).applyMatrix3(nm).normalize().toArray(nor, (i * c + j) * 3); if (L) { const k = (i * c + j) * 4; for (let a = 0; a < 3; a++) col[k + a] = Math.round(255 * Math.min(1, [L.getX(j), L.getY(j), L.getZ(j)][a])); col[k + 3] = 255; } }
        }
        const q = new T.BufferGeometry(); q.setAttribute("position", new T.BufferAttribute(pos, 3)); q.setAttribute("normal", new T.BufferAttribute(nor, 3));
        q.setIndex(new T.BufferAttribute(idx, 1)); if (L) { const A = new T.BufferAttribute(col, 4, true); ["getX", "getY", "getZ", "getW"].forEach((f, k) => { A[f] = j => col[j * 4 + k]; }); q.setAttribute("color", A); } // выгрузчик делит цвет на 255 дважды, поэтому отдаём байты как есть
        const x = new T.Mesh(q, o.material); x.name = "растения"; o.parent.add(x); o.parent.remove(o);
      }
      const buf = await new Promise((ok, no) => new T.GLTFExporter().parse(farm.root, ok, no, { binary: true }));
      const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
      return btoa(s);
    }, keep);
    fs.writeFileSync(path.join(ROOT, "models", name + ".glb"), Buffer.from(data, "base64"));
    console.log(name + ".glb", (fs.statSync(path.join(ROOT, "models", name + ".glb")).size / 1e6).toFixed(1) + " МБ");
  }
  await b.close();
})();
