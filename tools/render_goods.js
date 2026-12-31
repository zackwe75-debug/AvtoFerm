// Рисует картинки товаров для сайта: node tools/render_goods.js [id ...]
// Нужны playwright с Chromium и python3 с Pillow (сжатие в WebP). THREE_DIR - папка three@0.147.0, если нет сети
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, ".."), OUT = process.env.OUT || path.join(ROOT, "web", "goods"), LIB = "https://cdn.jsdelivr.net/npm/three@0.147.0/", local = process.env.THREE_DIR, SIZE = 440, PASS = +(process.env.PASS || 40);
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] }), p = await b.newPage();
  p.on("pageerror", e => console.log("ОШИБКА", e.message, (e.stack || "").slice(0, 300))); p.on("console", m => /GPU stall/.test(m.text()) || console.log(m.text().slice(0, 300)));
  if (local) await p.route(LIB + "**", r => r.fulfill({ path: path.join(local, r.request().url().slice(LIB.length)), contentType: "text/javascript" }));
  await p.goto("about:blank"); await p.addScriptTag({ url: LIB + "build/three.min.js" }); await p.evaluate(() => { document.documentElement.lang = "ru"; });
  await p.addStyleTag({ url: "https://fonts.googleapis.com/css2?family=Sofia+Sans+Extra+Condensed:wght@800&display=block" }).catch(() => console.log("шрифт не загрузился, подписи будут обычным")); await p.evaluate(() => document.fonts.load('800 40px "Sofia Sans Extra Condensed"', "Аб90"));
  for (const f of ["goods.js", "goods_items.js"]) await p.addScriptTag({ path: path.join(__dirname, f) });
  const ids = await p.evaluate(({ SIZE }) => {
    const T = THREE, B = buildGoods(T), items = goodsItems(B), S = SIZE * 2, R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(S, S); R.setClearColor(0, 0); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.outputEncoding = T.LinearEncoding; document.body.append(R.domElement);
    // Студия: белая комната со световыми панелями даёт блики на металле и пластике
    const room = new T.Scene(), panel = (x, y, z, w, h, k, c) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c || "#ffffff").multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
    room.add(new T.Mesh(new T.SphereGeometry(20, 32, 16), new T.MeshBasicMaterial({ color: new T.Color("#8d969d"), side: T.BackSide }))); panel(0, 9, 1, 11, 8, 5.2); panel(-9, 3, 5, 5, 8, 3.4, "#eaf4ff"); panel(9, 2.5, 2, 3, 8, 2.6, "#fff3e2"); panel(2, 1, 12, 6, 3, 1.2); panel(0, -8, 0, 20, 20, 0.55, "#d8cbb8"); panel(3, 4, -10, 7, 3, 2.4);
    const env = new T.PMREMGenerator(R).fromScene(room, 0.02).texture, half = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
    const rt = new T.WebGLRenderTarget(S, S, Object.assign({ samples: 4 }, half)), sum = new T.WebGLRenderTarget(S, S, half), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
    const vs = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}", addM = new T.ShaderMaterial({ uniforms: { t: { value: rt.texture }, k: { value: 1 } }, vertexShader: vs, fragmentShader: "varying vec2 v;uniform sampler2D t;uniform float k;void main(){gl_FragColor=texture2D(t,v)*k;}", blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor, depthTest: false, depthWrite: false, transparent: true });
    const outM = new T.ShaderMaterial({ uniforms: { t: { value: sum.texture } }, vertexShader: vs, depthTest: false, depthWrite: false, blending: T.NoBlending, fragmentShader: `varying vec2 v;uniform sampler2D t;
      vec3 tone(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.76)return c;float d=.24,n=1.-d*d/(p+d-.76);c*=n/p;float g=1.-1./(.15*(p-n)+1.);return mix(c,vec3(n),g);}
      void main(){vec4 c=texture2D(t,v);float a=clamp(c.a,0.,1.);vec3 q=a>.001?tone(max(c.rgb/a,0.)*.8):vec3(0.);q=mix(q*12.92,1.055*pow(max(q,vec3(.0001)),vec3(1./2.4))-.055,step(vec3(.0031308),q));gl_FragColor=vec4(q*a,a);}` });
    window.shoot = (id, PASS) => {
      const I = items[id], s = new T.Scene(), g = I.make(), k = Math.PI / 180; s.environment = env; s.add(g); g.traverse(o => { if (o.isMesh) { const clear = o.material.transparent && o.material.opacity < 0.9; o.castShadow = !clear && !(o.material.transparent && o.material.map); o.receiveShadow = true; o.material.envMapIntensity = 0.75; } });
      const bb = new T.Box3().setFromObject(g), c = bb.getCenter(new T.Vector3()), r = bb.getSize(new T.Vector3()).length() / 2, az = I.az * k, el = I.el * k, fov = 20;
      const cam = new T.PerspectiveCamera(fov, 1, 0.1, 200), dir = new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); cam.position.copy(c).addScaledVector(dir, r / Math.sin(fov / 2 * k)); cam.lookAt(c); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      // Кадр подгоняется по силуэту, а не по коробке: мелочь крупнее, поля одинаковые
      const v = new T.Vector3(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; g.updateMatrixWorld(true); g.traverse(o => { if (!o.isMesh || !o.visible) return; const p = o.geometry.attributes.position, st = Math.max(1, Math.floor(p.count / 20000)); const M = new T.Matrix4(), n = o.isInstancedMesh ? o.count : 1; for (let j = 0; j < n; j += o.isInstancedMesh ? 5 : 1) { M.copy(o.matrixWorld); if (o.isInstancedMesh) { const q = new T.Matrix4(); o.getMatrixAt(j, q); M.multiply(q); } for (let i = 0; i < p.count; i += o.isInstancedMesh ? p.count : st) { v.fromBufferAttribute(p, i).applyMatrix4(M).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } } });
      const z = Math.max(x1 - x0, y1 - y0) / 2 * 1.13 * I.fit; cam.projectionMatrix.premultiply(new T.Matrix4().set(1 / z, 0, 0, -(x0 + x1) / 2 / z, 0, 1 / z, 0, -(y0 + y1) / 2 / z, 0, 0, 1, 0, 0, 0, 0, 1)); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      const floor = new T.Mesh(new T.PlaneGeometry(r * 14, r * 14), new T.ShadowMaterial({ color: "#14202b", opacity: 0.6 })); floor.rotation.x = -Math.PI / 2; floor.position.y = bb.min.y - 0.004 * r; floor.receiveShadow = true; s.add(floor);
      const L = [0, 1, 2].map(i => { const l = new T.DirectionalLight(i ? "#f2f7ff" : "#fff6e8", 1); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -r * 1.7, right: r * 1.7, top: r * 1.7, bottom: -r * 1.7, near: 0.1, far: r * 12 }); l.shadow.bias = -0.0006; l.shadow.normalBias = r * 0.006; l.shadow.radius = 2; l.target.position.copy(c); s.add(l, l.target); return l; });
      let q = 0; const hal = (i, b) => { let f = 1, x = 0; while (i > 0) { f /= b; x += f * (i % b); i = Math.floor(i / b); } return x; };
      R.setRenderTarget(sum); R.clear();
      for (let n = 0; n < PASS; n++) {
        const key = new T.Vector3(-0.55, 1.05, 0.75).normalize(), u = hal(n + 1, 2), w = hal(n + 1, 3); key.applyAxisAngle(new T.Vector3(0, 1, 0), az * 0.8 + (u - 0.5) * 0.5).add(new T.Vector3(0, (w - 0.5) * 0.45, 0)).normalize();
        L[0].position.copy(c).addScaledVector(key, r * 5); L[0].intensity = 1.55;
        for (const i of [1, 2]) { q++; const a = hal(q, 2) * 2 * Math.PI, y = 0.42 + 0.56 * Math.sqrt(hal(q, 3)), h = Math.sqrt(1 - y * y); L[i].position.copy(c).add(new T.Vector3(Math.cos(a) * h, y, Math.sin(a) * h).multiplyScalar(r * 5)); L[i].intensity = 0.62; }
        R.setRenderTarget(rt); R.clear(); R.render(s, cam); quad.material = addM; addM.uniforms.k.value = 1 / PASS; R.autoClear = false; R.setRenderTarget(sum); R.render(qs, qc); R.autoClear = true;
      }
      R.setRenderTarget(null); quad.material = outM; R.clear(); R.render(qs, qc); s.traverse(o => { if (o.geometry) o.geometry.dispose(); }); L.forEach(l => l.shadow.map && l.shadow.map.dispose());
      return R.domElement.toDataURL("image/png").slice(22);
    };
    return Object.keys(items);
  }, { SIZE });
  const want = process.argv.slice(2), list = want.length ? want : ids;
  for (const id of list) { const t = Date.now(), png = path.join(OUT, id + ".png"); fs.writeFileSync(png, Buffer.from(await p.evaluate(([id, n]) => shoot(id, n), [id, PASS]), "base64"));
    execFileSync(process.env.PYTHON || "python3", ["-c", `import sys\nfrom PIL import Image\ni=Image.open(sys.argv[1]).resize((${SIZE},${SIZE}),Image.LANCZOS)\ni.save(sys.argv[2],quality=80,alpha_quality=75,method=6)`, png, path.join(OUT, id + ".webp")]); fs.unlinkSync(png); console.log(id, Math.round(fs.statSync(path.join(OUT, id + ".webp")).size / 1024) + " КБ", ((Date.now() - t) / 1000).toFixed(1) + " с"); }
  await b.close();
})();
