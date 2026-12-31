// Жизнь фермы: солнце, погода, полив, плёнка и урожай. Время T - дни с 15 апреля, дробная часть - часы.
// Физика здесь честная, но упрощённая: капли падают с сопротивлением воздуха, плёнка - сетка грузиков
// на пружинах, мокрое пятно растёт по объёму вылитой воды, клубни сталкиваются друг с другом в ящике.
// window.liveFarm(THREE, FARM, farm, scene) -> { frame, now, setScene, ... }
window.liveFarm = function (THREE, F, farm, scene) {
  "use strict";
  const V = (x, y, z) => new THREE.Vector3(x, y, z), C = c => new THREE.Color(c), RAD = Math.PI / 180, W = F.water;
  const cl = (x, a, b) => Math.max(a, Math.min(b, x)), ease = t => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); };
  const hash = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const N = F.sim.scenes[0].t.length;
  let sc = 0, start = 6, S = F.sim.scenes[0];

  // ---------- Погода и расписание в любой момент ----------
  const D = T => cl(Math.floor(T), 0, N - 1);
  const hi = d => (2 * S.t[d] - S.lo[d]) / 10, lo = d => S.lo[cl(d, 0, N - 1)] / 10;
  const temp = T => { const d = D(T), t = (T - Math.floor(T)) * 24; if (t < 4.5) { const a = hi(Math.max(0, d - 1)), b = lo(d); return b + (a - b) * (0.5 - 0.5 * Math.cos((4.5 - t) / 13.5 * Math.PI)); } if (t < 15) return lo(d) + (hi(d) - lo(d)) * (0.5 - 0.5 * Math.cos((t - 4.5) / 10.5 * Math.PI)); return lo(d + 1) + (hi(d) - lo(d + 1)) * (0.5 + 0.5 * Math.cos((t - 15) / 13.5 * Math.PI)); };
  const shower = d => { const mm = S.rain[d] / 10; if (mm < 0.4) return null; const a = 11 + 9 * hash(d + sc * 31), b = Math.min(23.5, a + 0.7 + Math.sqrt(mm) * 0.7); return [a, b, mm]; };
  const raining = T => { const r = shower(D(T)), t = (T - Math.floor(T)) * 24; return r && t > r[0] && t < r[1] ? cl(r[2] / (r[1] - r[0]) / 4, 0.2, 1) * ease(Math.min(t - r[0], r[1] - t) * 4) : 0; };
  // Зоны 0-2 огород, 3-6 картофель, 7 баки, 8 микро ферма (сразу после огорода): [начало, конец] в часах
  const plan = d => {
    const out = [], p = S.pot[d] / 100, g = S.gar[d] / 1000, m = S.mic[d] / 1000, GAP = 1 / 60; let t = start; // насос между зонами минуту стоит
    for (let z = 3; z < 7; z++) { const m = W.minutes[z] * p / W.peak_pot; out[z] = m > 1 ? [t, t += m / 60] : null; t += GAP; }
    t = Math.max(19, t);
    for (let z = 0; z < 3; z++) { const m = W.minutes[z] * g / W.peak_gar; out[z] = m > 1 ? [t, t += m / 60] : null; t += GAP; }
    { const q = F.micro.min * m / F.micro.peak; out[8] = q > 1 ? [t, t += q / 60] : null; t += GAP; }
    out[7] = g + m > 0.01 ? [t, t + (g + m) * 1000 / 20 / 60] : null; return out;
  };
  // Сколько литров каждой капельницы ещё держится в земле у поверхности
  const held = (z, T) => { let q = 0; const d = D(T), t = (T - Math.floor(T)) * 24; for (let i = 0; i < 5 && d - i >= 0; i++) { const r = plan(d - i)[z]; if (!r) continue; const now = t + 24 * i, a = cl(now - r[0], 0, r[1] - r[0]); if (a <= 0) continue; q += 1.38 * a * Math.exp(-Math.max(0, now - r[1]) / 20); } return q; };
  const radius = l => Math.cbrt(3 * l / 1000 / (2 * Math.PI * 0.12)); // полушар мокрой земли, +12% влаги

  // ---------- Солнце ----------
  const sunAt = (d, hr) => { const dec = 23.44 * Math.sin((d + 105 - 81) / 365 * 2 * Math.PI) * RAD, lat = 50 * RAD, H = (hr - 12.13) * 15 * RAD, e = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H)), az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat)) + Math.PI, t = F.north * RAD + az; return { e: e / RAD, v: V(Math.sin(t) * Math.cos(e), Math.sin(e), -Math.cos(t) * Math.cos(e)) }; };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(460, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: V(0, 1, 0) }, uTop: { value: C("#3f87cf") }, uHor: { value: C("#cfe6f2") }, uSunC: { value: C("#fff") }, uClA: { value: C("#aab4bf") }, uClB: { value: C("#fff") }, uNight: { value: 0 }, uCloud: { value: 0.2 }, uT: { value: 0 }, uText: { value: null }, uTextK: { value: 0 }, uBox: { value: new THREE.Vector4(-1, 0, 1, 1) } },
    vertexShader: "varying vec3 vP;varying vec4 vC;void main(){vP=position;gl_Position=vC=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 vP;varying vec4 vC;uniform vec3 uSun,uTop,uHor,uSunC,uClA,uClB;uniform float uNight,uCloud,uT,uTextK;uniform sampler2D uText;uniform vec4 uBox;
      float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+17.;a*=.5;}return s;}
      void main(){vec3 d=normalize(vP);float y=max(d.y,0.),s=max(dot(d,uSun),0.);
        vec3 c=mix(uHor,uTop,pow(min(1.,y*2.2),.55));
        c+=uSunC*(pow(s,1400.)*9.+pow(s,90.)*.35+pow(s,7.)*.12)*(1.-uCloud*.85);
        if(uNight>.02){vec2 q=d.xz/(d.y+.35)*70.,g=floor(q);float r=h1(g);vec2 f=fract(q)-.5;c+=uNight*step(.965,r)*smoothstep(.22,.0,length(f))*(.4+r*8.-7.6)*3.*smoothstep(.03,.25,y);}
        // Дата написана прямо на небе: сопки, деревья и часть облаков проходят перед буквами
        float ink=0.;if(uTextK>.0){vec2 q=(vC.xy/vC.w-uBox.xy)/(uBox.zw-uBox.xy);if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)ink=texture2D(uText,q).a*uTextK;c=mix(c,vec3(1.),ink);}
        if(y>.01){vec2 q=d.xz/(d.y+.16)*1.25+vec2(uT*.008,uT*.003);float n=fbm(q),m=fbm(q+uSun.xz*.16+.02),k=smoothstep(.66-.5*uCloud,.86-.42*uCloud,n);
          c=mix(c,mix(uClA,uClB,clamp(.62+(n-m)*3.4,0.,1.)),k*smoothstep(.01,.17,y)*(.94-.66*ink));}
        gl_FragColor=vec4(min(c,vec3(1.)),1.);
        #include <encodings_fragment>
      }`,
  }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
  const hemi = new THREE.HemisphereLight("#dff0ff", "#9a7c55", 0.8), sun = new THREE.DirectionalLight("#fff0d2", 2), amb = new THREE.AmbientLight("#8ea4d8", 0);
  sun.castShadow = true; sun.shadow.bias = -0.0004; scene.add(hemi, sun, sun.target, amb);
  scene.fog = new THREE.Fog("#cfe6f2", 110, 640);
  const mixC = (o, list, x) => { let i = 0; while (i < list.length - 2 && x > list[i + 1][0]) i++; const [a, p] = list[i], [b, q] = list[i + 1]; return o.set(p).lerp(tmpC.set(q), cl((x - a) / (b - a), 0, 1)); }, tmpC = C(), g1 = C();
  const light = (d, hr, cloud) => {
    const s = sunAt(d, hr), e = s.e, u = sky.material.uniforms, day = ease((e + 5) / 14);
    mixC(u.uTop.value, [[-14, "#050a1f"], [-5, "#16264f"], [3, "#3d6cb8"], [18, "#1673d8"], [50, "#0a66d6"]], e).lerp(g1.set("#7d8a98").multiplyScalar(0.15 + 0.85 * day), cloud * 0.75);
    mixC(u.uHor.value, [[-14, "#0d1533"], [-6, "#3a3a5e"], [-1, "#d98a5e"], [5, "#f5c48f"], [16, "#b7dcf4"], [50, "#a3d6f8"]], e).lerp(g1.set("#aeb7bf").multiplyScalar(0.15 + 0.85 * day), cloud * 0.7);
    mixC(u.uSunC.value, [[-4, "#5a2410"], [2, "#ff8a3c"], [12, "#ffd9a0"], [30, "#fff3dd"]], e);
    u.uClB.value.copy(u.uHor.value).lerp(g1.set("#ffffff"), 0.75 * ease((e - 2) / 20)).multiplyScalar(1 - 0.32 * cloud); u.uClA.value.copy(u.uClB.value).multiplyScalar(0.62).lerp(u.uTop.value, 0.22);
    u.uSun.value.copy(s.v); u.uNight.value = (1 - ease((e + 12) / 10)) * (1 - cloud); u.uCloud.value = cloud;
    scene.fog.color.copy(u.uHor.value);
    if (e > -3) { sun.color.copy(u.uSunC.value); sun.intensity = 2.5 * ease((e + 3) / 13) * (1 - 0.78 * cloud); now.sun = s.v; } else { sun.color.set("#9db6ff"); sun.intensity = 0.6 * ease((-3 - e) / 6) * (1 - 0.6 * cloud); now.sun = V(-0.45, 0.72, 0.5).normalize(); }
    hemi.color.copy(u.uTop.value).lerp(g1.set("#ffffff"), 0.55 * day); hemi.groundColor.set("#9a7c55").multiplyScalar(0.1 + 0.9 * day); hemi.intensity = 0.16 + 0.72 * day - 0.12 * cloud * day; amb.intensity = 0.62 * (1 - day);
    farm.M.glass.emissiveIntensity = 1.6 * (1 - ease((e + 4) / 6)) * (hr > 23.3 || hr < 5.4 ? 0.12 : 1); now.e = e;
  };
  // Тень строится вокруг того, на что смотрим
  let lastSun = V(), aimC = V(), aimR = 0;
  const aim = (R, c, r, force) => {
    if (!force && lastSun.angleTo(now.sun) < 0.006 && aimC.distanceTo(c) < 0.01 && aimR === r) return false;
    lastSun.copy(now.sun); aimC.copy(c); aimR = r; sun.target.position.copy(c); sun.position.copy(c).addScaledVector(now.sun, 90);
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 190 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = r / 750; return true;
  };

  // ---------- Ветер: порывы раскачивают пружину с затуханием ----------
  const wind = { v: V(), a: V(), dir: 0.7 };
  const blow = (t, dt, force) => { const gust = force * (0.55 + 0.45 * Math.sin(t * 0.7) * Math.sin(t * 0.31 + 1) + 0.35 * Math.sin(t * 1.9)), tx = Math.cos(wind.dir) * gust, tz = Math.sin(wind.dir) * gust, k = 14, c = 2.6; wind.a.x += ((tx - wind.v.x) * k - wind.a.x * c) * dt; wind.a.z += ((tz - wind.v.z) * k - wind.a.z * c) * dt; wind.v.addScaledVector(wind.a, dt); farm.u.wind.value.copy(wind.v); };

  // ---------- Дождь: разгон до установившейся скорости, снос ветром, брызги ----------
  const RN = 1500, rp = new Float32Array(RN * 6), rv = [], rainG = new THREE.BufferGeometry(); rainG.setAttribute("position", new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rainG, new THREE.LineBasicMaterial({ color: "#c9dcec", transparent: true, opacity: 0.5, depthWrite: false })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  for (let i = 0; i < RN; i++) rv.push({ p: V(0, -99, 0), v: V(), q: Math.random() });
  const SN = 420, sp = new Float32Array(SN * 3).fill(-99), sv = [], splG = new THREE.BufferGeometry(); splG.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  const dot = (() => { const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d"), q = g.createRadialGradient(13, 12, 1, 16, 16, 15); q.addColorStop(0, "#fff"); q.addColorStop(0.5, "rgba(190,225,255,.9)"); q.addColorStop(1, "rgba(120,180,240,0)"); g.fillStyle = q; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  const splash = new THREE.Points(splG, new THREE.PointsMaterial({ map: dot, size: 0.055, transparent: true, depthWrite: false, opacity: 0.95 })); splash.frustumCulled = false; scene.add(splash);
  for (let i = 0; i < SN; i++) sv.push({ v: V(), on: false, floor: 0 }); let si = 0;
  const spray = (x, y, z, vx, vy, vz, floor) => { const s = sv[si]; s.on = true; s.v.set(vx, vy, vz); s.floor = floor; s.again = 0; sp[si * 3] = x; sp[si * 3 + 1] = y; sp[si * 3 + 2] = z; const k = si; si = (si + 1) % SN; return k; };
  const water = (dt, amount, c, box) => {
    rain.visible = amount > 0.02; const n = Math.floor(RN * amount);
    for (let i = 0; i < RN; i++) {
      const r = rv[i], k = i * 6; if (i >= n) { rp[k + 1] = rp[k + 4] = -99; r.p.y = -99; continue; }
      if (r.p.y < -50) { r.p.set(c.x + (Math.random() - 0.5) * box, c.y + Math.random() * box * 0.6, c.z + (Math.random() - 0.5) * box); r.v.set(wind.v.x * 6, -6, wind.v.z * 6); }
      // g минус сопротивление: у капли 2 мм установившаяся скорость около 6,5 м/с
      r.v.y -= (9.81 - 0.232 * r.v.y * r.v.y) * dt; r.v.x += (wind.v.x * 7 - r.v.x) * 2 * dt; r.v.z += (wind.v.z * 7 - r.v.z) * 2 * dt; r.p.addScaledVector(r.v, dt);
      const g = farm.h(r.p.x, r.p.z); if (r.p.y < g) { if (Math.random() < 0.3) for (let j = 0; j < 2; j++) spray(r.p.x, g + 0.02, r.p.z, (Math.random() - 0.5) * 1.1, 0.8 + Math.random() * 1.2, (Math.random() - 0.5) * 1.1, g); r.p.set(c.x + (Math.random() - 0.5) * box, c.y + box * 0.6, c.z + (Math.random() - 0.5) * box); }
      rp[k] = r.p.x; rp[k + 1] = r.p.y; rp[k + 2] = r.p.z; rp[k + 3] = r.p.x - r.v.x * 0.045; rp[k + 4] = r.p.y - r.v.y * 0.045; rp[k + 5] = r.p.z - r.v.z * 0.045;
    }
    if (rain.visible) rainG.attributes.position.needsUpdate = true;
    for (let i = 0; i < SN; i++) { const s = sv[i], k = i * 3; if (!s.on) continue; s.v.y -= 9.81 * dt; sp[k] += s.v.x * dt; sp[k + 1] += s.v.y * dt; sp[k + 2] += s.v.z * dt; if (sp[k + 1] < s.floor) { if (s.again) { s.again--; sp[k + 1] = s.floor; s.v.set((Math.random() - 0.5) * 0.7, 0.35 + Math.random() * 0.6, (Math.random() - 0.5) * 0.7); } else { s.on = false; sp[k + 1] = -99; } } }
    splG.attributes.position.needsUpdate = true;
  };

  // ---------- Плёнка: сетка грузиков на пружинах, дуги её держат, ветер надувает ----------
  const FA = 48, FB = 16, film = (() => {
    const n = (FA + 1) * (FB + 1), g = new THREE.PlaneGeometry(1, 1, FA, FB), a = g.attributes.position;
    const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: "#eef7fb", transparent: true, opacity: 0.34, roughness: 0.18, side: THREE.DoubleSide, depthWrite: false, clearcoat: 0.6, clearcoatRoughness: 0.2 }));
    m.frustumCulled = false; m.renderOrder = 3; farm.rows.add(m);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 10), farm.M.steel); bar.castShadow = true; farm.rows.add(bar);
    const motor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.14), farm.M.blue); motor.castShadow = true; farm.rows.add(motor);
    return { g, a, m, bar, motor, u: new Float32Array(n), v: new Float32Array(n), rest: [], open: 0, want: 0, shown: -1 };
  })();
  const roll = open => { // край плёнки со стороны проходов поднимается по дугам
    film.rest = []; const e = 0.02 + open * 0.33; for (let j = 0; j <= FB; j++) for (let i = 0; i <= FA; i++) film.rest.push(farm.tunnel.pos(i / FA, e + (0.985 - e) * j / FB));
    const A = farm.tunnel.pos(-0.004, e), B = farm.tunnel.pos(1.004, e); film.bar.position.copy(A).add(B).multiplyScalar(0.5); film.bar.scale.y = A.distanceTo(B); film.bar.quaternion.setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()); film.motor.position.copy(B); film.motor.rotation.y = farm.uAng; film.shown = open;
  };
  const cloth = (t, dt, gust) => {
    if (Math.abs(film.open - film.want) > 0.001) film.open += cl(film.want - film.open, -dt * 0.45, dt * 0.45); else film.open = film.want;
    if (film.shown !== film.open) roll(film.open);
    const nx = FA + 1, u = film.u, v = film.v, steps = 2, q = dt / steps;
    for (let s = 0; s < steps; s++) for (let j = 0; j <= FB; j++) for (let i = 0; i <= FA; i++) {
      const k = j * nx + i; if (i % 4 === 0 || j === 0 || j === FB) { u[k] = v[k] = 0; continue; }
      const lap = u[k - 1] + u[k + 1] + u[k - nx] + u[k + nx] - 4 * u[k], push = gust * (1.6 + 2.2 * Math.sin(t * 3.1 + i * 0.5 + j * 0.8) * Math.sin(t * 1.3 + i * 0.13)) - 0.5;
      v[k] += (lap * 95 - u[k] * 26 - v[k] * 1.6 + push) * q; u[k] = cl(u[k] + v[k] * q, -0.12, 0.2);
    }
    const c = V(), o = V(); for (let i = 0; i <= FA; i++) { c.copy(film.rest[i]).lerp(film.rest[FB * nx + i], 0.5); for (let j = 0; j <= FB; j++) { const k = j * nx + i, r = film.rest[k]; o.copy(r).sub(c).normalize(); film.a.setXYZ(k, r.x + o.x * u[k], r.y + o.y * u[k] + 0.012, r.z + o.z * u[k]); } }
    film.a.needsUpdate = true; film.g.computeVertexNormals();
  };

  // ---------- Урожай в ящиках: столкновения шаров, трение, сон ----------
  const goods = [
    ["Картофель ранний", 0, 150, 0.062, ["#c79a5b", "#b88848", "#d4ab6e"], [1.25, 0.88, 1]], ["Томат ранний, под дугами", 1, 48, 0.042, ["#d9301f", "#c92a1c", "#e2492c"], [1, 0.9, 1]],
    ["Огурец, под дугами", 1, 26, 0.034, ["#3d7a2c", "#4b8a36"], [1.9, 0.85, 0.85]], ["Перец, под дугами", 1, 14, 0.046, ["#e8a512", "#d9641c"], [0.95, 1.15, 0.95]], ["Капуста ранняя", 1, 7, 0.105, ["#b9d9a4", "#a9cf97"], [1, 0.9, 1]],
    ["Брокколи", 1, 7, 0.07, ["#3c7a3f", "#4a8a4a"], [1.1, 0.8, 1.1]], ["Кабачок", 1, 7, 0.056, ["#6fa03a", "#86b04c"], [2, 0.85, 0.85]], ["Морковь", 1, 24, 0.03, ["#ef7d1a", "#e06c12"], [2.1, 0.8, 0.8]], ["Тыква", 1, 4, 0.1, ["#d9771e", "#cf6a16"], [1, 0.78, 1]], ["Баклажан, под дугами", 1, 9, 0.05, ["#3a1a47", "#4b2458"], [1.8, 0.9, 0.9]], ["Кукуруза сахарная", 1, 12, 0.04, ["#e9c23a", "#dfb52e"], [2.3, 0.8, 0.8]],
    ["Свёкла", 1, 15, 0.05, ["#7a1c44", "#8e2048"], [1, 0.95, 1]], ["Лук из севка", 1, 24, 0.037, ["#d2a24c", "#c48f3a"], [1, 0.9, 1]],
  ];
  const BIN = [0.98, 0.52, 0.72], crate = new THREE.Group(), org = farm.P(farm.crate), BN = goods.reduce((a, g) => a + g[2], 0);
  crate.position.copy(org); crate.rotation.y = farm.uAng; farm.groups.land.add(crate);
  const slat = (x, y, z, px, py, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), farm.M.crate); m.position.set(px, py, pz); m.castShadow = m.receiveShadow = true; crate.add(m); };
  const cx = i => (i - 0.5) * 1.35;
  for (let i = 0; i < 2; i++) { const X = cx(i), [a, b, c] = BIN; slat(a + 0.06, 0.03, c + 0.06, X, 0.035, 0); for (const y of [0.13, 0.29, 0.45]) { for (const s of [-1, 1]) { slat(a + 0.08, 0.11, 0.022, X, y, s * (c / 2 + 0.012)); slat(0.022, 0.11, c + 0.02, X + s * (a / 2 + 0.012), y, 0); } } for (const p of [-1, 1]) for (const q of [-1, 1]) slat(0.05, b + 0.02, 0.05, X + p * (a / 2 - 0.01), b / 2 + 0.03, q * (c / 2 - 0.01)); }
  const bm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ color: "#fff", roughness: 0.55 }), BN); bm.castShadow = bm.receiveShadow = true; bm.frustumCulled = false; crate.add(bm);
  const B = [], qd = new THREE.Quaternion(), ax = V(), O = new THREE.Object3D(); let awake = 0;
  goods.forEach((g, gi) => { for (let i = 0; i < g[2]; i++) { const r = g[3] * (0.86 + Math.random() * 0.3); B.push({ g: gi, i, bin: g[1], r, s: g[5], on: false, p: V(0, -9, 0), v: V(), q: new THREE.Quaternion().random(), still: 0 }); bm.setColorAt(B.length - 1, C(g[4][i % g[4].length])); } });
  const share = (name, T) => { const c = S.crops[name], f = farm.heat(sc, name, T), a = c.a / 100; if (T > c.e + 2.5) return c.q / 100; if (["Картофель ранний", "Капуста ранняя", "Брокколи", "Морковь", "Свёкла", "Лук из севка", "Тыква", "Кукуруза сахарная", "Чеснок яровой", "Редис"].includes(name)) return c.q / 100 * cl((T - c.e) / 2.5, 0, 1); return f < a ? 0 : c.q / 100 * cl((f - a) / (1 - a), 0, 1); };
  const bodies = (T, dt, real) => {
    let drop = Math.ceil(real * 45); const want = goods.map(g => Math.round(g[2] * share(g[0], T)));
    for (const b of B) { const need = b.i < want[b.g]; if (b.on && !need) { b.on = false; b.p.y = -9; awake = 40; } else if (!b.on && need && drop > 0) { drop--; b.on = true; b.still = 0; awake = 60; b.p.set(cx(b.bin) + (Math.random() - 0.5) * 0.4, 1.15 + Math.random() * 0.55, (Math.random() - 0.5) * 0.3); b.v.set((Math.random() - 0.5) * 0.4, -0.5, (Math.random() - 0.5) * 0.4); } }
    if (awake <= 0) return; awake--;
    const h = Math.min(dt, 1 / 40) / 3, [a, , c] = BIN, L = B.filter(b => b.on);
    for (let s = 0; s < 3; s++) {
      for (const b of L) { b.v.y -= 9.81 * h; b.p.addScaledVector(b.v, h); }
      for (let i = 0; i < L.length; i++) { const p = L[i]; for (let j = i + 1; j < L.length; j++) { const q = L[j]; if (p.bin !== q.bin) continue; const R = p.r + q.r, dx = q.p.x - p.p.x; if (dx > R || dx < -R) continue; const dy = q.p.y - p.p.y; if (dy > R || dy < -R) continue; const dz = q.p.z - p.p.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= R * R || d2 < 1e-9) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, push = (R - d) * 0.5; p.p.x -= nx * push; p.p.y -= ny * push; p.p.z -= nz * push; q.p.x += nx * push; q.p.y += ny * push; q.p.z += nz * push;
        const rx = q.v.x - p.v.x, ry = q.v.y - p.v.y, rz = q.v.z - p.v.z, vn = rx * nx + ry * ny + rz * nz, J = vn < 0 ? -(1.12) * vn * 0.5 : 0, k = 0.05; // удар почти без отскока плюс трение
        p.v.x -= nx * J - (rx - vn * nx) * k; p.v.y -= ny * J - (ry - vn * ny) * k; p.v.z -= nz * J - (rz - vn * nz) * k; q.v.x += nx * J - (rx - vn * nx) * k; q.v.y += ny * J - (ry - vn * ny) * k; q.v.z += nz * J - (rz - vn * nz) * k; } }
      for (const b of L) { const X = cx(b.bin), wx = a / 2 - b.r, wz = c / 2 - b.r, fl = 0.05 + b.r * 0.92; if (b.p.y < fl) { b.p.y = fl; if (b.v.y < 0) b.v.y *= -0.18; b.v.x *= 0.9; b.v.z *= 0.9; } if (b.p.x < X - wx) { b.p.x = X - wx; b.v.x = Math.abs(b.v.x) * 0.2; } if (b.p.x > X + wx) { b.p.x = X + wx; b.v.x = -Math.abs(b.v.x) * 0.2; } if (b.p.z < -wz) { b.p.z = -wz; b.v.z = Math.abs(b.v.z) * 0.2; } if (b.p.z > wz) { b.p.z = wz; b.v.z = -Math.abs(b.v.z) * 0.2; } }
    }
    let fast = 0; B.forEach((b, i) => { if (b.on) { b.v.multiplyScalar(0.992); const s = b.v.length(); if (s > 0.09) fast++; ax.set(b.v.z, 0, -b.v.x); const w = ax.length(); if (w > 0.03) b.q.premultiply(qd.setFromAxisAngle(ax.multiplyScalar(1 / w), w / b.r * dt)); } O.position.copy(b.p); O.quaternion.copy(b.q); O.scale.set(b.s[0], b.s[1], b.s[2]).multiplyScalar(b.on ? b.r : 0.0001); O.updateMatrix(); bm.setMatrixAt(i, O.matrix); });
    if (fast) awake = Math.max(awake, 25); bm.instanceMatrix.needsUpdate = true;
  };

  // ---------- Разрез гребня: клубни, корни, мокрая земля и соль ----------
  const cut = new THREE.Group(), cutU = { r: { value: 0 }, salt: { value: 0 }, rain: farm.u.rain }, tubers = [], cp = farm.at(F.mini.len + 3.9, -0.7); let cutDrop = 0;
  {
    cut.position.copy(farm.P(cp, 0.62)); cut.rotation.y = farm.uAng - Math.PI / 2; cut.visible = false; farm.groups.land.add(cut);
    const s = new THREE.Shape(); s.moveTo(-0.75, -0.56); s.lineTo(0.75, -0.56); for (const [x, y] of [[0.75, 0], [0.66, 0.05], [0.53, 0.165], [0.435, 0.205], [0.315, 0.205], [0.22, 0.165], [0.1, 0.05], [0, 0], [-0.1, 0.05], [-0.22, 0.165], [-0.315, 0.205], [-0.435, 0.205], [-0.53, 0.165], [-0.66, 0.05], [-0.75, 0]]) s.lineTo(x, y); s.closePath();
    const m = new THREE.MeshStandardMaterial({ color: "#fff", map: farm.tex.soil, roughness: 0.95 });
    m.onBeforeCompile = q => {
      Object.assign(q.uniforms, { uR: cutU.r, uSalt: cutU.salt });
      q.vertexShader = q.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vQ;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvQ=position;");
      q.fragmentShader = q.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vQ;uniform float uR,uSalt;float hh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}")
        .replace("#include <map_fragment>", `#include <map_fragment>
          float wob=.02*sin(vQ.x*17.)+.012*sin(vQ.x*41.);vec3 top=vec3(.17,.095,.055),mid=vec3(.36,.215,.12),low=vec3(.56,.43,.29);
          vec3 sc=mix(low,mix(mid,top,smoothstep(-.13,-.07,vQ.y+wob)),smoothstep(-.40,-.32,vQ.y+wob*1.5));sc+=step(.985,hh(floor(vQ.xy*90.)))*step(vQ.y+wob,-.33)*.28;
          vec2 e=vec2(abs(vQ.x)-.375,(vQ.y-.2)*.86);float d=length(e)+.012*sin(vQ.x*60.)*sin(vQ.y*50.),wet=uR>.01?1.-smoothstep(uR*.8,uR*1.03,d):0.;
          float edge=uR>.01?exp(-pow((d-uR*1.06)/.022,2.)):0.;
          diffuseColor.rgb*=sc*2.;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.38,.42,.5)+vec3(.0,.006,.016),wet);diffuseColor.rgb+=edge*uSalt*(.35+.65*hh(floor(vQ.xy*170.)))*vec3(.42);`);
    };
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: false }).translate(0, 0, -0.42), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.3, uv.getY(i) * 1.3); const b = new THREE.Mesh(g, m); b.castShadow = b.receiveShadow = true; cut.add(b);
    const G = 2.39996, o = farm.bag(); // корни прижаты к срезу
    for (const X of [-0.375, 0.375]) {
      for (let i = 0; i < 11; i++) { const a = -Math.PI * (0.14 + 0.72 * i / 10); let p = V(X, 0.06, 0.004); for (let k = 0; k < 5; k++) { const L = 0.085 * (1 - k * 0.1), q = p.clone().add(V(Math.cos(a + Math.sin(i * 3 + k) * 0.35) * L, Math.sin(a) * L * 0.9 - 0.008 * k, 0)); q.x = cl(q.x, X - 0.34, X + 0.34); farm.solid(o, new THREE.CylinderGeometry(0.0028 - k * 0.0004, 0.0034 - k * 0.0004, p.distanceTo(q), 5).applyMatrix4(new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize()), V(1, 1, 1))), "#e9d6b0"); p = q; } }
      for (let i = 0; i < 9; i++) { const a = i * G, m2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshStandardMaterial({ color: ["#d6ad6c", "#c79a5b", "#cfa465"][i % 3], roughness: 0.7 })); m2.position.set(X + Math.cos(a) * (0.05 + 0.013 * i), 0.09 - 0.012 * i - 0.03 * Math.abs(Math.sin(a)), 0.012); m2.rotation.set(0, 0, a); m2.castShadow = true; m2.userData.k = 0.026 + 0.022 * hash(i + X); cut.add(m2); tubers.push(m2); }
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.46, 12), farm.M.black); t.rotation.x = Math.PI / 2; t.position.set(X + 0.07, 0.222, -0.19); cut.add(t);
    }
    const root = new THREE.Mesh(farm.geom(o), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })); cut.add(root); cut.userData.root = root; cut.userData.tops = [];
    const pg = farm.groups.field.children.find(x => x.isInstancedMesh && x.material.side === THREE.DoubleSide), fine = farm.geom(farm.forms.potatoFine());
    for (const X of [-0.375, 0.375]) for (const z of [-0.06, -0.33]) { const t = new THREE.InstancedMesh(fine, farm.leafM(0.8), 1); t.setMatrixAt(0, new THREE.Matrix4()); t.position.set(X, 0.2, z); t.rotation.y = X * 9 + z * 20; t.castShadow = t.receiveShadow = true; t.frustumCulled = false; cut.add(t); cut.userData.tops.push([t, pg]); }
    const st = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.52), farm.M.woodDark); st.position.set(0, -0.585, -0.21); st.castShadow = true; cut.add(st);
  }
  const underground = (T, dt, on, lit) => {
    const f = farm.heat(sc, "Картофель ранний", T), alive = f >= 0 && T < farm.goneDay({ crop: "Картофель ранний" }, S), k = alive ? (f < 0.15 ? 0 : 0.12 + 0.88 * ease((f - 0.15) / 0.43)) : 0;
    tubers.forEach(t => { const g = alive ? Math.max(0.22, ease((f - 0.38) / 0.55)) : 0.0001; const s = t.userData.k * (f < 0.38 && alive ? 0.5 : g); t.scale.set(s * 1.25, s * 0.9, s); t.visible = alive && (f > 0.34); });
    const r = cut.userData.root, g = alive ? ease(f / 0.55) : 0; r.scale.set(1, 1, 1); r.visible = g > 0.05; r.material.opacity = g; r.material.transparent = g < 0.99;
    for (const [t, src] of cut.userData.tops) { t.visible = k > 0; t.scale.setScalar(Math.max(0.01, k)); t.material.color.copy(src.material.color); }
    cutU.r.value = radius(held(lit >= 3 && lit < 7 ? lit : 3, T)) * 1.15; cutU.salt.value = cl(S.ece[D(T)] / 100 / 2.6, 0, 1);
    if (on && now.zone >= 3 && now.zone < 7) { cutDrop += dt * 7.7; while (cutDrop > 1) { cutDrop--; for (const X of [-0.305, 0.445]) { const p = cut.localToWorld(V(X, 0.213, 0.012)), i = spray(p.x, p.y, p.z, 0, 0, 0, p.y - 0.034); sv[i].again = 0; } } } // 1,38 л/ч - это почти 8 капель в секунду
  };

  // ---------- Кадр ----------
  const now = { sun: V(0.3, 0.8, 0.2).normalize(), zone: -1 };
  const gaugeRot = [0, 0, 0]; let jet = 0, cloudS = 0.2;
  // fast: дни летят, света держим полдень. dt - секунды экрана
  const frame = (T, dt, fast, view, target, noon) => {
    const d = D(T), hr = fast ? noon || 10.5 : (T - Math.floor(T)) * 24, p = plan(d), mm = S.rain[d] / 10; farm.u.t.value += dt;
    let zone = -1, on = {}, fill = false;
    if (fast) { for (let z = 0; z < 9; z++) if (p[z] && z !== 7) on[z] = 1; fill = !!p[7]; } else for (let z = 0; z < 9; z++) if (p[z] && hr >= p[z][0] && hr < p[z][1]) { if (z === 7) fill = true; else { on[z] = 1; zone = z; } }
    const wet = fast ? (mm > 1.5 ? cl(mm / 9, 0.25, 1) : 0) : raining(T), cloud = fast ? cl(0.12 + mm / 9 + 0.25 * hash(d), 0, 1) : (() => { const r = shower(d), b = 0.1 + 0.3 * hash(d + 5); return r ? Math.max(b, 0.95 * ease((hr - r[0] + 2.2) / 2) * ease((r[1] + 2 - hr) / 2)) : b; })();
    cloudS += (cloud - cloudS) * Math.min(1, dt * 2.5);
    light(fast ? T : d, hr, cloudS);
    const breeze = 0.16 + 0.3 * hash(Math.floor(T * 4)) * 0.4 + 0.42 * wet; blow(farm.u.t.value, Math.min(dt, 0.05), breeze); sky.material.uniforms.uT.value = farm.u.t.value;
    water(Math.min(dt, 0.05), wet, target, view === "cut" || view === "pump" || view === "well" || view === "crop" || view === "micro" ? 16 : 40);
    // Земля темнеет от дождя и сохнет за день
    let wetness = 0; for (let i = 0; i < 3 && d - i >= 0; i++) { const r = shower(d - i); if (!r) continue; const t = (T - Math.floor(T)) * 24 + 24 * i; if (fast && !i) { wetness = Math.max(wetness, cl(r[2] / 8, 0, 0.9)); continue; } if (t > r[0]) wetness = Math.max(wetness, cl(r[2] / 6, 0, 1) * ease((t - r[0]) * 2) * Math.exp(-Math.max(0, t - r[1]) / 14)); }
    farm.u.rain.value += (wetness * 0.85 - farm.u.rain.value) * Math.min(1, dt * 4);
    for (let z = 0; z < 9; z++) { if (z === 7) continue; const bed = z < 3 || z === 8, m = z === 8 ? farm.soil.micro : bed ? farm.soil.bed[z] : farm.soil.ridge[z - 3], q = radius(held(z, fast ? d + 0.92 : T)); m.userData.front.value += (Math.min(bed ? 0.2 : 0.3, q) - m.userData.front.value) * Math.min(1, dt * (fast ? 5 : 9)); }
    const set = (k, v) => { const m = farm.flow[k]; if (m) m.userData.on.value += ((v ? 1 : 0) - m.userData.on.value) * Math.min(1, dt * 6); };
    for (let z = 0; z < 3; z++) set("g" + z, on[z]); set("m", on[8]); for (let z = 0; z < 4; z++) set("f" + z, on[z + 3]);
    const pot = on[3] || on[4] || on[5] || on[6], gar = on[0] || on[1] || on[2] || on[8]; set("hose", pot); set("tank", fill); set("well", pot || fill); set("pump", gar);
    farm.needles.forEach((n, i) => { const a = -2.2 * ([gar, pot || fill, pot][i] ? [0.5, 0.75, 0.42][i] : 0); gaugeRot[i] += (a - gaugeRot[i]) * Math.min(1, dt * 5); n.rotation.z = 1.2 + gaugeRot[i] + (a ? 0.02 * Math.sin(farm.u.t.value * 40) : 0); });
    // Баки: уровень падает во время полива огорода и растёт при наполнении
    const g = (S.gar[d] + S.mic[d]) / 1000 / F.tanks.length, w = [0, 1, 2, 8].map(z => p[z]).filter(Boolean), a0 = w.length && w[0][0], a1 = w.length && w[w.length - 1][1], x = !w.length ? 0 : fast ? 0 : hr > a0 ? (hr < a1 ? (hr - a0) / (a1 - a0) : hr < p[7][1] ? 1 - cl((hr - p[7][0]) / (p[7][1] - p[7][0]), 0, 1) : 0) : 0, level = 0.88 - g * x;
    farm.tankWater.forEach(w => { w.scale.y = level + (fill ? 0.004 * Math.sin(farm.u.t.value * 9) : 0); });
    if (fill && (view === "pump" || view === "garden" || view === "all")) { jet += dt * 90; const c = F.tanks[0].c; while (jet > 1) { jet--; const a = farm.loc(c, 0.3, 1.2, 0), b = farm.loc(c, 0.3, 0.16 + level, 0); const k = spray(a.x, a.y, a.z, (Math.random() - 0.5) * 0.12, -0.9, (Math.random() - 0.5) * 0.12, b.y); sv[k].again = 1; } }
    // Плёнка: стоит с конца мая, днём открыта, на ночь закрыта
    const air = fast ? (hi(d) + S.t[d] / 10) / 2 : temp(T), has = T > 40 && T < 155; film.m.visible = film.bar.visible = film.motor.visible = has && farm.rows.visible;
    const shut = air + 3 + 9 * ease(now.e / 40); // те же +25 и +17 °C, что в контроллере
    film.want = has && (fast ? hi(d) > 17 && wet < 0.3 : now.e > 0 && shut > 25 && air + 2 > 17 && wet < 0.4) ? 1 : 0; if (film.m.visible) cloth(farm.u.t.value, Math.min(dt, 0.033), breeze); else if (!film.rest.length) roll(0);
    bodies(fast ? T : T, Math.min(dt, 0.033), Math.min(dt, 0.05)); if (cut.visible) underground(T, dt, true, zone);
    Object.assign(now, { d, hr, air, lo: lo(d), hi: hi(d), rain: mm, wet, zone, fill, open: film.want, inside: film.want ? air + 2 : shut, soil: S.soil[d] / 10, plan: p, level, tank: (hr < 6 ? S.dawn[d] + (S.tank[Math.max(0, d - 1)] - S.dawn[d]) * (6 - hr) / 11 : hr < 19 ? S.dawn[d] + (S.tank[d] - S.dawn[d]) * ease((hr - 6) / 13) : S.tank[d] + (S.dawn[Math.min(N - 1, d + 1)] - S.tank[d]) * (hr - 19) / 11) / 10, cloud: cloudS });
    return now;
  };
  crate.visible = true;
  return { frame, now, aim, sky: sky.material.uniforms, plan, radius, held, temp, shower, share, cut, crate, bodiesReset() { awake = 60; }, setScene(i) { sc = i; S = F.sim.scenes[i]; awake = 60; }, setStart(h) { start = h; }, N, sunAt, film,
    focus: { cut: [farm.P(cp, 0.62), 2.6], crop: [farm.P(farm.crate, 0.35), 4.2] },
    anchors: { potato: () => crate.localToWorld(V(cx(0), 1.0, 0)), veg: () => crate.localToWorld(V(cx(1), 1.0, 0)), cutTube: () => cut.localToWorld(V(-0.305, 0.27, 0.02)), cutTuber: () => cut.localToWorld(V(0.375, -0.02, 0.02)), cutWet: () => cut.localToWorld(V(-0.52, 0.02, 0.02)), cutLow: () => cut.localToWorld(V(0.05, -0.42, 0.02)) } };
};
