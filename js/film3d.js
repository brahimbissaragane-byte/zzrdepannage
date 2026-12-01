/* ZZR Dépannage — le film d'ouverture en 3D (Three.js).
   La progression P (0 → 1) vient du défilement de la page (voir index.html).
   0.00 cabine, le téléphone reçoit la demande · 0.27 gyrophare, départ
   0.33 la caméra sort par le toit · 0.58 la dépanneuse recule devant la voiture
   0.66 le plateau descend · 0.70 le câble tire la voiture · 0.85 direction le garage, lever du jour */
import * as THREE from './three.module.min.js';

const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const seg = (p, a, b) => clamp((p - a) / (b - a));
const io = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const sm = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const X1 = 230, X2 = X1 + 150, LANE = 1.8, SHOULDER = 4.4, BED_L = 5.3, SLIDE = 1.3, PIVOT = V(5.5, 1.05, 0);
const TH = Math.asin(1.05 / (BED_L + SLIDE));
const CAR_WB = 2.5, CAR_F0 = X1 - 2.0;

/* ---------- textures dessinées à la volée ---------- */
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const glowTex = canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(255,255,255,.55)'); r.addColorStop(.5, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
const poolTex = canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(.6, 'rgba(255,255,255,.25)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
const hazardTex = canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#111'; g.fillRect(0, 0, w, h); g.fillStyle = '#FFC61A';
  for (let x = -h; x < w + h; x += 48) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 24, h); g.lineTo(x + 24 + h, 0); g.lineTo(x + h, 0); g.fill(); } });
const deckTex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#2b2d30'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3d4044'; g.lineWidth = 3;
  for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } });
deckTex.wrapS = THREE.RepeatWrapping;
function logoTex(phone) { return canvasTex(512, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.fillStyle = '#0A0A0A';
  g.beginPath(); g.moveTo(70, 30); g.lineTo(440, 30); g.lineTo(400, 150); g.lineTo(30, 150); g.closePath(); g.fill();
  g.fillStyle = '#FFC61A'; g.font = 'italic 800 104px "Inter Display", Inter, Arial, sans-serif'; g.textAlign = 'center'; g.fillText('ZZR', 236, 128);
  g.fillStyle = '#0A0A0A'; g.font = 'italic 800 40px "Inter Display", Inter, Arial, sans-serif'; g.fillText('DÉPANNAGE', 236, 198);
  g.font = '700 30px Inter, Arial, sans-serif'; g.fillText(phone, 236, 240); }); }
function windowsTex(lit) { return canvasTex(256, 512, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  for (let y = 18; y < h - 14; y += 36) for (let x = 14; x < w - 14; x += 40) { if (rnd() < lit) { const c = rnd(); const gr = g.createLinearGradient(0, y, 0, y + 22); const col = c < .7 ? '255,200,120' : c < .9 ? '255,236,200' : '150,190,255'; gr.addColorStop(0, `rgba(${col},${.35 + rnd() * .4})`); gr.addColorStop(1, `rgba(${col},${.7 + rnd() * .3})`); g.fillStyle = gr; g.fillRect(x, y, 18, 22); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x + 8, y, 2, 22); } else { g.fillStyle = 'rgba(40,50,70,.25)'; g.fillRect(x, y, 18, 22); } }
  g.globalAlpha = 1; }); }
const rainGlassTex = canvasTex(512, 256, (g, w, h) => { g.clearRect(0, 0, w, h);
  for (let i = 0; i < 140; i++) { const x = rnd() * w, y = rnd() * h, r = 1.5 + rnd() * 4.5;
    const gr = g.createRadialGradient(x - r * .3, y - r * .35, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(.5, 'rgba(200,215,230,.12)'); gr.addColorStop(1, 'rgba(255,255,255,.03)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 1.15, 0, 0, 7); g.fill(); } }, true);
function signTex(text, bg, fg) { return canvasTex(512, 128, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg;
  g.font = 'italic 800 84px "Inter Display", Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4); }); }
const doorTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, w, h); g.fillStyle = '#1c1c1c'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 8); });

const plateTex = canvasTex(256, 56, (g, w, h) => { g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b01e2a'; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6);
  g.fillStyle = '#1d3f9a'; g.fillRect(3, 3, 26, h - 6); g.fillStyle = '#fff'; g.font = '700 14px Arial'; g.textAlign = 'center'; g.fillText('B', 16, 40);
  g.fillStyle = '#b01e2a'; g.font = '700 34px Arial'; g.fillText('1-ZZR-247', 142, 41); });
const treadTex = canvasTex(256, 32, (g, w, h) => { g.fillStyle = '#0d0d0d'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1b1b'; for (let x = 0; x < w; x += 8) { g.fillRect(x, 0, 3, h); } });
treadTex.wrapS = THREE.RepeatWrapping;
const steamTex = canvasTex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
const arc = (cx, cy, r, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });

/* ---------- aides de modélisation ---------- */
function roundedShape(pts, r = .08) { // polygone aux coins arrondis
  const s = new THREE.Shape(); const n = pts.length;
  for (let i = 0; i < n; i++) { const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const a = V(p0[0] - p1[0], p0[1] - p1[1], 0), b = V(p2[0] - p1[0], p2[1] - p1[1], 0); const rr = Math.min(r, a.length() / 2.2, b.length() / 2.2);
    a.normalize(); b.normalize(); const q0 = [p1[0] + a.x * rr, p1[1] + a.y * rr], q1 = [p1[0] + b.x * rr, p1[1] + b.y * rr];
    if (i === 0) s.moveTo(q0[0], q0[1]); else s.lineTo(q0[0], q0[1]); s.quadraticCurveTo(p1[0], p1[1], q1[0], q1[1]); }
  s.closePath(); return s; }
function extrude(shape, depth, bevel = .05, mat, segs = 3) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: segs, curveSegments: 12 });
  g.translate(0, 0, -depth / 2); return new THREE.Mesh(g, mat); }
function rbox(w, h, d, r, mat) { const m = extrude(roundedShape([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r), Math.max(.001, d - 2 * r), r * .9, mat); return m; }
function box(w, h, d, mat) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); }
function glow(color, size, opacity = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity, fog: false }));
  s.scale.set(size, size, 1); return s; }
function slopeGlass(x1, y1, x2, y2, width, mat, out = .08) { // vitre plane entre deux points du profil (x,y), normale vers l'extérieur
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ya = V(dx / len, dy / len, 0), xa = V(0, 0, -1), za = new THREE.Vector3().crossVectors(xa, ya);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, len), mat); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xa, ya, za));
  m.position.set((x1 + x2) / 2 + za.x * out, (y1 + y2) / 2 + za.y * out, 0); return m; }
function slopeBox(x1, y1, x2, y2, tw, td, mat) { const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy); const m = box(tw, len, td, mat);
  m.rotation.z = Math.atan2(dy, dx) - Math.PI / 2; m.position.set((x1 + x2) / 2, (y1 + y2) / 2, 0); return m; }
function mergeGeos(list) { // list : [geometry, matrix]
  let nv = 0, ni = 0; list.forEach(([g]) => { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni); let vo = 0, io2 = 0;
  const nm = new THREE.Matrix3(), v = new THREE.Vector3();
  list.forEach(([g, m]) => { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.set([v.x, v.y, v.z], (vo + i) * 3); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], (vo + i) * 3); if (u) uv.set([u.getX(i), u.getY(i)], (vo + i) * 2); }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io2++] = g.index.getX(i) + vo; else for (let i = 0; i < p.count; i++) idx[io2++] = vo + i; vo += p.count; });
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); out.setIndex(new THREE.BufferAttribute(idx, 1)); return out; }
function sideShape(pts) { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); s.closePath(); return s; }

export function start(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.maxDpr || 1.6));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, .05, 1500);

  /* ---------- reflets : un « environnement de nuit » (ciel sombre + lumières de ville) ---------- */
  const envScene = new THREE.Scene(); envScene.background = new THREE.Color('#05070c');
  const envLamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4.2, 2) });
  for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 8), envLamp); const a = i / 14 * Math.PI * 2; m.position.set(Math.cos(a) * 30, 3 + rnd() * 6, Math.sin(a) * 30); envScene.add(m); }
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(80, 16, 8), new THREE.MeshBasicMaterial({ color: '#1b2236', side: THREE.BackSide })); envScene.add(envSky);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(envScene, .04).texture; scene.environmentIntensity = .8;

  /* ---------- ciel, brouillard, lumières ---------- */
  const skyU = { night: { value: 0 }, dawn: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vP;uniform float dawn;
      void main(){float h=clamp(vP.y,0.,1.);
        vec3 nTop=vec3(.012,.016,.035),nHor=vec3(.09,.07,.06);
        vec3 dTop=vec3(.10,.16,.34),dMid=vec3(.55,.30,.32),dHor=vec3(1.,.62,.32);
        vec3 n=mix(nHor,nTop,pow(h,.45));
        vec3 d=mix(dHor,dMid,smoothstep(0.,.18,h));d=mix(d,dTop,smoothstep(.15,.6,h));
        float sunDir=max(0.,dot(normalize(vP),normalize(vec3(1.,.08,.25))));d+=vec3(1.,.55,.2)*pow(sunDir,40.)*.8;
        gl_FragColor=vec4(mix(n,d,dawn),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  scene.add(sky);
  const fogN = new THREE.Color('#0d0d10'), fogD = new THREE.Color('#9a6a5a');
  scene.fog = new THREE.FogExp2(fogN.clone(), .011);
  const hemi = new THREE.HemisphereLight('#3a4a7a', '#0a0a0a', .7); scene.add(hemi);
  const fill = new THREE.DirectionalLight('#9fb6ff', .9); fill.position.set(-25, 18, -45); scene.add(fill);
  for (const [x, z] of [[X1 - 8, 6.4], [X1 + 9, 6.4], [X1 + 1, -6.4], [X2 - 4, 6.4], [X2 + 10, 6.4], [-6, 6.4], [10, -6.4]]) { const l = new THREE.PointLight('#ffc27a', 90, 30, 1.7); l.position.set(x, 7.3, z); scene.add(l); }
  const moon = new THREE.DirectionalLight('#8fa6ff', .35); moon.position.set(-60, 120, -80); scene.add(moon);
  const sunL = new THREE.DirectionalLight('#ffb070', 0); sunL.position.set(400, 60, 160); scene.add(sunL);
  // étoiles + lune + soleil
  const sg = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 700; i++) { const a = rnd() * 6.28, e = .08 + rnd() * 1.4, r = 1000; sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: .8, fog: false, depthWrite: false })); scene.add(stars);
  const moonS = glow('#e9e6ff', 60, .9); moonS.position.set(600, 380, -500); scene.add(moonS);
  const moonD = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: '#f4efdc', fog: false })); moonD.position.copy(moonS.position); moonD.lookAt(0, 0, 0); scene.add(moonD);
  const sunS = glow('#ffcc80', 220, 0); scene.add(sunS);

  /* ---------- route, trottoirs, marquages ---------- */
  const road = new THREE.Mesh(new THREE.PlaneGeometry(1400, 15), new THREE.MeshPhysicalMaterial({ color: '#141416', roughness: .42, metalness: .05, clearcoat: .9, clearcoatRoughness: .18 }));
  road.rotation.x = -Math.PI / 2; road.position.set(500, 0, 0); scene.add(road);
  const sideMat = new THREE.MeshStandardMaterial({ color: '#1c1c1e', roughness: .75 });
  for (const z of [10.2, -10.2]) { const s = box(1400, .18, 5.4, sideMat); s.position.set(500, .09, z); scene.add(s); }
  const curbMat = new THREE.MeshStandardMaterial({ color: '#3a3a3c', roughness: .6 });
  for (const z of [7.55, -7.55]) { const c = box(1400, .2, .2, curbMat); c.position.set(500, .1, z); scene.add(c); }
  const lineMat = new THREE.MeshStandardMaterial({ color: '#d8d8d8', roughness: .5, emissive: '#2a2a2a' });
  const dashG = new THREE.PlaneGeometry(3, .14); dashG.rotateX(-Math.PI / 2);
  const dashes = new THREE.InstancedMesh(dashG, lineMat, 140); const mtx = new THREE.Matrix4();
  for (let i = 0; i < 140; i++) { mtx.makeTranslation(-60 + i * 9, .012, 0); dashes.setMatrixAt(i, mtx); } scene.add(dashes);
  for (const z of [3.6, -3.6]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(1400, .14), lineMat); l.rotation.x = -Math.PI / 2; l.position.set(500, .012, z); scene.add(l); }

  /* ---------- lampadaires (avec flaques de lumière sur la route mouillée) ---------- */
  const poleMat = new THREE.MeshStandardMaterial({ color: '#2a2c2f', roughness: .5, metalness: .6 });
  const headMat = new THREE.MeshStandardMaterial({ color: '#111', emissive: '#ffd08a', emissiveIntensity: 4 });
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, color: '#ffb35c', transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false });
  const LN = 52, poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(.09, .13, 8, 8), poleMat, LN), arms = new THREE.InstancedMesh(new THREE.BoxGeometry(.1, .1, 2.2), poleMat, LN),
    heads = new THREE.InstancedMesh(new THREE.BoxGeometry(.7, .14, .34), headMat, LN), poolG = new THREE.PlaneGeometry(15, 15); poolG.rotateX(-Math.PI / 2);
  const pools = new THREE.InstancedMesh(poolG, poolMat, LN), glowPos = [];
  for (let i = 0, k = 0; i < 26; i++) for (const side of [1, -1]) { const x = -40 + i * 32 + (side < 0 ? 16 : 0), z = side * 8.2;
    mtx.makeTranslation(x, 4, z); poles.setMatrixAt(k, mtx); mtx.makeTranslation(x, 7.95, z - side * 1.05); arms.setMatrixAt(k, mtx);
    mtx.makeTranslation(x, 7.85, z - side * 2.05); heads.setMatrixAt(k, mtx); mtx.makeTranslation(x, .02, z - side * 2.6); pools.setMatrixAt(k, mtx); glowPos.push(x, 7.7, z - side * 2.05); k++; }
  [poles, arms, heads, pools].forEach(m => scene.add(m));
  const lampGlowG = new THREE.BufferGeometry(); lampGlowG.setAttribute('position', new THREE.Float32BufferAttribute(glowPos, 3));
  const lampGlowM = new THREE.PointsMaterial({ map: glowTex, color: '#ffc070', size: 5.5, sizeAttenuation: true, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false });
  scene.add(new THREE.Points(lampGlowG, lampGlowM));

  /* ---------- la ville (immeubles aux fenêtres allumées) + le beffroi de Mons ---------- */
  const wTex = [windowsTex(.2), windowsTex(.13), windowsTex(.28)];
  const bMats = wTex.map((t, i) => new THREE.MeshStandardMaterial({ color: ['#16171b', '#1b1a1a', '#141619'][i], roughness: .85, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .9 }));
  const bGeos = {}; const bGeo = (w, h, d) => { const k = w + 'x' + h + 'x' + d; if (bGeos[k]) return bGeos[k];
    const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv, n = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) { const ny = Math.abs(n.getY(i)) > .5, nx = Math.abs(n.getX(i)) > .5; const sx = ny ? 0 : (nx ? d : w) / 6.4, sy = ny ? 0 : h / 12.8; uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy); }
    return bGeos[k] = g; };
  wTex.forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; });
  const bList = [[], [], []];
  for (const side of [1, -1]) { let x = -70; while (x < 720) { const w = [10, 14, 18, 22][Math.floor(rnd() * 4)], h = [7, 9, 12, 12, 15, 18, 24][Math.floor(rnd() * 7)], d = [10, 14][Math.floor(rnd() * 2)];
      if (side > 0 && x > X2 - 8 && x < X2 + 22) { x = X2 + 24; continue; }
      bList[Math.floor(rnd() * 3)].push([bGeo(w, h, d), new THREE.Matrix4().makeTranslation(x + w / 2, h / 2, side * (16 + d / 2 + rnd() * 4))]); x += w + 1 + rnd() * 3; } }
  for (let i = 0; i < 40; i++) { const h = 20 + rnd() * 45, w = 12 + rnd() * 16; bList[i % 3].push([bGeo(Math.round(w), Math.round(h), 14), new THREE.Matrix4().makeTranslation(-80 + i * 22, h / 2, (i % 2 ? -1 : 1) * (60 + rnd() * 40))]); }
  bList.forEach((l, i) => { if (l.length) scene.add(new THREE.Mesh(mergeGeos(l), bMats[i])); });
  // beffroi
  const stone = new THREE.MeshStandardMaterial({ color: '#3a3329', roughness: .9, emissive: '#5a3c18', emissiveIntensity: .35 });
  const bel = new THREE.Group(); bel.position.set(260, 0, -95);
  const b1 = box(9, 36, 9, stone); b1.position.y = 18; bel.add(b1);
  const b2 = box(7, 12, 7, stone); b2.position.y = 42; bel.add(b2);
  const b3 = new THREE.Mesh(new THREE.SphereGeometry(4.2, 16, 12, 0, 6.3, 0, 1.7), stone); b3.position.y = 48; bel.add(b3);
  const b4 = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.4, 5, 10), stone); b4.position.y = 53.5; bel.add(b4);
  const b5 = new THREE.Mesh(new THREE.ConeGeometry(1, 9, 10), stone); b5.position.y = 60.5; bel.add(b5);
  const belG = glow('#ffb060', 40, .35); belG.position.y = 30; bel.add(belG); scene.add(bel);

  /* ---------- matériaux des véhicules ---------- */
  const paint = new THREE.MeshPhysicalMaterial({ color: '#FFBE14', roughness: .3, metalness: .12, clearcoat: 1, clearcoatRoughness: .06 });
  const black = new THREE.MeshStandardMaterial({ color: '#101112', roughness: .6, metalness: .3 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#d9dde2', roughness: .18, metalness: 1 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#0b0b0b', roughness: .92 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#0b1218', roughness: .04, metalness: .3, transparent: true, opacity: .5, side: THREE.DoubleSide, envMapIntensity: 2.2, depthWrite: false });
  const glassFront = glass.clone(); glassFront.opacity = .16;
  const head = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff4d6', emissiveIntensity: 3 });
  const tail = new THREE.MeshStandardMaterial({ color: '#400', emissive: '#ff2020', emissiveIntensity: 1.6 });
  const amber = () => new THREE.MeshStandardMaterial({ color: '#3a1d00', emissive: '#ff8a00', emissiveIntensity: 0 });

  const alu = new THREE.MeshStandardMaterial({ color: '#c3c7cc', roughness: .32, metalness: .9 });
  const steel = new THREE.MeshStandardMaterial({ color: '#9ba1a8', roughness: .38, metalness: .85 });
  const lens = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .02, metalness: 0, transparent: true, opacity: .35, clearcoat: 1, envMapIntensity: 2.5, depthWrite: false });
  const plastic = new THREE.MeshStandardMaterial({ color: '#16171a', roughness: .55, metalness: .1 });
  const rubberT = new THREE.MeshStandardMaterial({ color: '#0c0c0c', roughness: .9, map: treadTex });
  // roue : pneu avec bande de roulement, flancs arrondis, jante (acier à trous ou alu à branches)
  function wheel(r, w, style = 'steel') { const g = new THREE.Group(), parts = new Map(); const G = { add(m) { m.updateMatrix(); if (!parts.has(m.material)) parts.set(m.material, []); parts.get(m.material).push([m.geometry, m.matrix.clone()]); } };
    treadTex.repeat.set(6, 1); const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w * .86, 36, 1, true), rubberT); tire.rotation.x = Math.PI / 2; G.add(tire);
    for (const s of [1, -1]) { const side = new THREE.Mesh(new THREE.TorusGeometry(r * .9, w * .1 + r * .04, 10, 36), rubber); side.position.z = s * w * .42; G.add(side);
      const wall = new THREE.Mesh(new THREE.RingGeometry(r * .62, r * .92, 36), rubber); wall.position.z = s * w * .45; if (s < 0) wall.rotation.y = Math.PI; G.add(wall);
      const rimM = style === 'steel' ? steel : chrome;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * .62, r * .62, w * .7, 30), rimM); rim.rotation.x = Math.PI / 2; G.add(rim);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(r * .6, 30), rimM); disc.position.z = s * w * .36; if (s < 0) disc.rotation.y = Math.PI; G.add(disc);
      if (style === 'steel') { for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, h = new THREE.Mesh(new THREE.CircleGeometry(r * .07, 12), black); h.position.set(Math.cos(a) * r * .38, Math.sin(a) * r * .38, s * (w * .36 + .003)); if (s < 0) h.rotation.y = Math.PI; G.add(h); }
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r * .5, r * .025, 6, 30), steel); ring.position.z = s * w * .37; G.add(ring); }
      else for (let k = 0; k < 5; k++) { const sp = rbox(r * .5, r * .12, .03, .01, chrome); const a = k / 5 * Math.PI * 2; sp.rotation.z = a; sp.position.set(Math.cos(a) * r * .3, Math.sin(a) * r * .3, s * (w * .36 + .02)); G.add(sp); }
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * .15, r * .17, .05, 16), chrome); hub.rotation.x = Math.PI / 2; hub.position.z = s * (w * .37 + .02); G.add(hub);
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, n = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .04, 6), chrome); n.rotation.x = Math.PI / 2; n.position.set(Math.cos(a) * r * .22, Math.sin(a) * r * .22, s * (w * .37 + .03)); G.add(n); } }
    parts.forEach((l, mat) => g.add(new THREE.Mesh(mergeGeos(l), mat))); return g; }

  /* ---------- LA DÉPANNEUSE ---------- */
  const truck = new THREE.Group(); scene.add(truck);
  const T = { wheels: [], beacons: [], beaconLights: [] };
  // châssis : longerons, réservoir, coffre à outils, protections latérales
  for (const z of [.42, -.42]) { const r = box(7.3, .24, .12, black); r.position.set(3.85, .7, z); truck.add(r); }
  const sub = box(5.4, .2, 1.9, black); sub.position.set(2.9, .93, 0); truck.add(sub);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(.27, .27, 1.2, 24), alu); tank.rotation.z = Math.PI / 2; tank.position.set(4.6, .62, -.95); truck.add(tank);
  for (const x of [4.15, 5.05]) { const st = box(.05, .58, .5, black); st.position.set(x, .62, -.95); truck.add(st); }
  const tbox = rbox(1.5, .55, .5, .04, plastic); tbox.position.set(3.5, .6, .98); truck.add(tbox);
  const tlid = box(1.46, .03, .48, alu); tlid.position.set(3.5, .89, .98); truck.add(tlid);
  for (const z of [1.17, -1.17]) for (const y of [.42, .62]) { const g = box(2.6, .05, .04, alu); g.position.set(4.15, y, z); truck.add(g); }
  // cabine : profil latéral avec passage de roue, fenêtre de portière ouverte, arêtes bien arrondies
  const cab = new THREE.Group(); cab.position.set(5.55, 0, 0); truck.add(cab);
  const cabPts = [[0, .62], [0, 2.74], [.06, 2.8], [1.18, 2.82], [1.74, 1.76], [2.2, 1.58], [2.3, 1.42], [2.32, .62], ...arc(1.1, .48, .64, 0, Math.PI, 14).map(p => [p[0], Math.max(p[1], .62)]).filter((p, k, a) => k === 0 || k === a.length - 1 || p[1] > .62)];
  const cabShape = roundedShape(cabPts, .16);
  cabShape.holes.push(roundedShape([[.3, 1.86], [1.5, 1.86], [1.12, 2.62], [.3, 2.64]], .07));
  const cabM = extrude(cabShape, 2.04, .11, paint, 6); cab.add(cabM);
  // capot vu depuis la place du chauffeur (la carrosserie est masquée quand la caméra est dedans)
  const hoodIn = slopeBox(1.78, 1.82, 2.42, 1.52, .04, 2.2, paint); hoodIn.rotation.order = 'ZYX'; hoodIn.visible = false; cab.add(hoodIn);
  // vitres et joints
  const ws = slopeGlass(1.7, 1.78, 1.2, 2.72, 1.96, glassFront, .125); cab.add(ws);
  const wsFrame = slopeGlass(1.76, 1.72, 1.16, 2.8, 2.14, new THREE.MeshStandardMaterial({ color: '#0a0a0a', roughness: .3, metalness: .2 }), .115); cab.add(wsFrame);
  for (const s of [1, -1]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(sideShape([[.3, 1.86], [1.5, 1.86], [1.12, 2.62], [.3, 2.64]])), glass); m.position.z = s * 1.1; cab.add(m); }
  const rainWS = slopeGlass(1.7, 1.78, 1.2, 2.72, 1.92, new THREE.MeshBasicMaterial({ map: rainGlassTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .9 }), .12); cab.add(rainWS);
  // joints de portière, poignée, marchepied, logo
  for (const s of [1, -1]) { const z = s * 1.235;
    for (const [x, y, h] of [[.27, 1.25, 1.25], [1.56, 1.2, 1.1]]) { const sm2 = box(.014, h, .006, black); sm2.position.set(x, y, z); cab.add(sm2); }
    const han = rbox(.22, .05, .03, .015, chrome); han.position.set(.5, 1.62, z); cab.add(han);
    const step = rbox(.8, .06, .26, .02, alu); step.position.set(.85, .42, s * 1.12); cab.add(step);
    const stepB = box(.05, .26, .05, black); stepB.position.set(.5, .52, s * 1.08); cab.add(stepB); const stepB2 = stepB.clone(); stepB2.position.x = 1.2; cab.add(stepB2); }
  const logo = new THREE.MeshStandardMaterial({ map: logoTex(opts.phone || '0492 36 58 99'), transparent: true, roughness: .35, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const s of [1, -1]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(1.15, .57), logo); l.position.set(.92, 1.18, s * 1.237); if (s < 0) l.rotation.y = Math.PI; cab.add(l); }
  // face avant : calandre à lamelles, phares avec verre, feux de jour, pare-chocs, antibrouillards, plaque
  const grill = rbox(.06, .5, 1.36, .05, new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: .25, metalness: .5 })); grill.position.set(2.43, 1.12, 0); cab.add(grill);
  for (let k = 0; k < 5; k++) { const sl = box(.03, .035, 1.3, chrome); sl.position.set(2.465, .92 + k * .1, 0); cab.add(sl); }
  const gBadge = new THREE.Mesh(new THREE.PlaneGeometry(.36, .14), new THREE.MeshBasicMaterial({ map: signTex('ZZR', '#FFC61A', '#0A0A0A') })); gBadge.position.set(2.49, 1.13, 0); gBadge.rotation.y = Math.PI / 2; cab.add(gBadge);
  for (const s of [1, -1]) { const hz = s * .84;
    const bez = rbox(.08, .3, .46, .06, chrome); bez.position.set(2.4, 1.33, hz); cab.add(bez);
    const hl = rbox(.06, .24, .4, .05, head); hl.position.set(2.43, 1.33, hz); cab.add(hl);
    const ln = rbox(.04, .26, .42, .06, lens); ln.position.set(2.47, 1.33, hz); cab.add(ln);
    const drl = box(.02, .03, .36, new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#e9f2ff', emissiveIntensity: 3 })); drl.position.set(2.48, 1.2, hz); cab.add(drl);
    const g = glow('#fff2cc', 2.1, .9); g.position.set(2.6, 1.33, hz); cab.add(g);
    const ind = rbox(.05, .08, .16, .02, amber()); ind.position.set(2.44, 1.52, hz); cab.add(ind);
    const fog = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .05, 16), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff1c8', emissiveIntensity: 1.5 })); fog.rotation.z = Math.PI / 2; fog.position.set(2.56, .74, s * .82); cab.add(fog); }
  const bump = rbox(.3, .4, 2.36, .1, plastic); bump.position.set(2.45, .76, 0); cab.add(bump);
  const plateF = new THREE.Mesh(new THREE.PlaneGeometry(.52, .115), new THREE.MeshStandardMaterial({ map: plateTex, roughness: .4 })); plateF.position.set(2.605, .78, 0); plateF.rotation.y = Math.PI / 2; cab.add(plateF);
  const headSpot = new THREE.SpotLight('#fff1d0', 260, 70, .52, .55, 1.6); headSpot.position.set(8.0, 1.3, 0); truck.add(headSpot); const headTgt = new THREE.Object3D(); headTgt.position.set(30, -1, 0); truck.add(headTgt); headSpot.target = headTgt;
  // rétroviseurs de camion, essuie-glaces, feux de gabarit
  for (const s of [1, -1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .42, 8), chrome); arm.rotation.x = Math.PI / 2; arm.position.set(1.62, 2.12, s * 1.38); cab.add(arm);
    const mir = rbox(.1, .5, .24, .05, plastic); mir.position.set(1.62, 2.02, s * 1.6); cab.add(mir); const mg = box(.01, .42, .18, chrome); mg.position.set(1.57, 2.02, s * 1.6); cab.add(mg);
    const wip = box(.02, .02, .8, black); wip.position.set(1.78, 1.8, s * .45); wip.rotation.x = s * .12; cab.add(wip);
    const mk = rbox(.06, .05, .1, .02, amber()); mk.position.set(.15, 2.86, s * .95); mk.material.emissiveIntensity = 1.5; cab.add(mk); }
  // rampe de gyrophares sur le toit (verres orange + LED)
  const barBase = rbox(.42, .1, 1.7, .05, plastic); barBase.position.set(.5, 2.98, 0); cab.add(barBase);
  for (const s of [1, -1]) { const mat = amber(); const b = rbox(.3, .12, .62, .06, mat); b.position.set(.5, 3.08, s * .42); cab.add(b);
    const cov = rbox(.34, .15, .66, .07, new THREE.MeshPhysicalMaterial({ color: '#ff9a20', roughness: .05, transparent: true, opacity: .45, clearcoat: 1, depthWrite: false })); cov.position.set(.5, 3.09, s * .42); cab.add(cov);
    const g = glow('#ff8a00', 3.4, 0); g.position.set(.5, 3.12, s * .42); cab.add(g); T.beacons.push({ mat, g }); }
  const midL = rbox(.2, .08, .2, .03, new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: .8 })); midL.position.set(.5, 3.06, 0); cab.add(midL);
  const beaconL = new THREE.PointLight('#ff8a00', 0, 26, 1.6); beaconL.position.set(6.0, 3.4, 0); truck.add(beaconL);
  // chauffeur (silhouette visible à travers les vitres)
  const dm = new THREE.MeshStandardMaterial({ color: '#16181c', roughness: .9 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.24, .42, 4, 10), dm); torso.position.set(.72, 1.68, -.45); cab.add(torso);
  const headM = new THREE.Mesh(new THREE.SphereGeometry(.15, 14, 12), dm); headM.position.set(.75, 2.2, -.45); cab.add(headM);
  // intérieur (visible depuis la place du chauffeur)
  const dashMat = new THREE.MeshStandardMaterial({ color: '#2a2b2e', roughness: .62, metalness: .1 });
  const cabLight = new THREE.PointLight('#ffd6a0', 1.6, 2.6, 1.5); cabLight.position.set(.9, 2.45, -.2); cab.add(cabLight);
  const dashGlow = new THREE.PointLight('#ffd9a8', .5, 1.2, 2); dashGlow.position.set(1.15, 1.85, -.45); cab.add(dashGlow);
  const dash = extrude(roundedShape([[1.15, 1.05], [1.82, 1.05], [1.82, 1.6], [1.55, 1.7], [1.22, 1.62]], .06), 2.2, .03, dashMat); cab.add(dash);
  const gaugeCanvas = document.createElement('canvas'); gaugeCanvas.width = 256; gaugeCanvas.height = 128; const gctx = gaugeCanvas.getContext('2d');
  const gaugeTex = new THREE.CanvasTexture(gaugeCanvas); gaugeTex.colorSpace = THREE.SRGBColorSpace;
  const gauge = new THREE.Mesh(new THREE.PlaneGeometry(.5, .25), new THREE.MeshBasicMaterial({ map: gaugeTex, toneMapped: false })); gauge.position.set(1.3, 1.82, -.45); gauge.rotation.y = -Math.PI / 2; gauge.rotateX(-.35); cab.add(gauge);
  const hood = extrude(roundedShape([[1.2, 1.64], [1.42, 1.64], [1.4, 1.82], [1.22, 1.8]], .03), .62, .02, dashMat); hood.position.set(.02, .1, -.45); cab.add(hood);
  const wheelG = new THREE.Group(); wheelG.position.set(1.08, 1.74, -.45); wheelG.rotation.set(0, -Math.PI / 2, 0); wheelG.rotateX(-.55); cab.add(wheelG);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.2, .026, 14, 48), new THREE.MeshStandardMaterial({ color: '#121212', roughness: .45 })); wheelG.add(ring);
  for (const a of [-Math.PI / 2, Math.PI / 6, Math.PI * 5 / 6]) { const sp = box(.2, .03, .022, dashMat); sp.position.set(Math.cos(a) * .1, Math.sin(a) * .1, 0); sp.rotation.z = a; wheelG.add(sp); }
  const hubM = new THREE.Mesh(new THREE.CylinderGeometry(.065, .065, .05, 20), new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: .5 })); hubM.rotation.x = Math.PI / 2; wheelG.add(hubM);
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(.07, .028), new THREE.MeshBasicMaterial({ map: signTex('ZZR', '#FFC61A', '#0A0A0A') })); badge.position.z = .027; badge.rotation.z = -Math.PI / 2; wheelG.add(badge);
  for (const s of [1, -1]) { const pil = slopeBox(1.7, 1.68, 1.1, 2.74, .09, .12, dashMat); pil.position.z = s * 1.06; cab.add(pil);
    const door = box(1.3, .9, .04, dashMat); door.position.set(.75, 1.25, s * 1.1); cab.add(door); }
  const liner = box(1.2, .04, 2.2, new THREE.MeshStandardMaterial({ color: '#1d1e20', roughness: .9 })); liner.position.set(.6, 2.68, 0); cab.add(liner);
  const rvm = rbox(.04, .09, .26, .02, black); rvm.position.set(1.08, 2.5, 0); cab.add(rvm);
  const bar2 = box(.3, .03, .03, black); bar2.position.set(1.12, 2.6, 0); bar2.rotation.z = 1.2; cab.add(bar2);
  // ridelle avant (protection de cabine) avec projecteurs de travail
  const head2 = rbox(.16, 1.55, 2.1, .04, plastic); head2.position.set(5.42, 1.92, 0); truck.add(head2);
  for (let k = 0; k < 4; k++) { const b = box(.02, 1.4, .05, alu); b.position.set(5.33, 1.92, -.75 + k * .5); truck.add(b); }
  for (const s of [1, -1]) { const wl = rbox(.1, .12, .2, .03, new THREE.MeshStandardMaterial({ color: '#ddd', emissive: '#fff4dc', emissiveIntensity: 0 })); wl.position.set(5.36, 2.62, s * .8); truck.add(wl); T.work = T.work || []; T.work.push(wl.material); }
  // roues : avant simples, arrière jumelées
  for (const s of [1, -1]) { const w = wheel(.48, .32, 'steel'); w.position.set(6.65, .48, s * .97); truck.add(w); T.wheels.push(w); }
  for (const s of [1, -1]) for (const dz of [.72, 1.04]) { const w = wheel(.48, .3, 'steel'); w.position.set(1.7, .48, s * dz); truck.add(w); T.wheels.push(w); }
  for (const s of [1, -1]) { const mg = extrude(roundedShape([...arc(1.7, .48, .66, Math.PI * .05, Math.PI * .95, 12), ...arc(1.7, .48, .6, Math.PI * .95, Math.PI * .05, 12)], .01), .5, .02, plastic); mg.position.z = s * .88; truck.add(mg);
    const flap = box(.02, .4, .46, rubber); flap.position.set(1.0, .45, s * .88); truck.add(flap); }
  // arrière : feux, recul, plaque, barre anti-encastrement
  const tailMats = [], revMats = [];
  for (const s of [1, -1]) { const tb = rbox(.08, .18, .5, .03, plastic); tb.position.set(.2, .82, s * .82); truck.add(tb);
    const t = rbox(.04, .12, .2, .02, tail); t.position.set(.15, .84, s * .92); truck.add(t); const tg = glow('#ff2020', 1.4, .7); tg.position.set(.05, .84, s * .92); truck.add(tg);
    const rm = new THREE.MeshStandardMaterial({ color: '#333', emissive: '#ffffff', emissiveIntensity: 0 }); const r = rbox(.04, .1, .12, .02, rm); r.position.set(.15, .84, s * .7); truck.add(r); revMats.push(rm); }
  const under = box(.08, .1, 2.0, alu); under.position.set(.25, .45, 0); truck.add(under);
  const plateR = new THREE.Mesh(new THREE.PlaneGeometry(.52, .115), new THREE.MeshStandardMaterial({ map: plateTex, roughness: .4 })); plateR.position.set(.14, .64, 0); plateR.rotation.y = -Math.PI / 2; truck.add(plateR);
  const revG = glow('#ffffff', 3, 0); revG.position.set(0, .8, 0); truck.add(revG);
  // plateau : pivot avant, glisse vers l'arrière puis bascule
  const bedPivot = new THREE.Group(); bedPivot.position.copy(PIVOT); truck.add(bedPivot);
  const bed = new THREE.Group(); bedPivot.add(bed);
  const deckM = new THREE.MeshStandardMaterial({ map: deckTex, color: '#d4d8dc', roughness: .35, metalness: .8 }); deckTex.repeat.set(6, 1);
  const deck = rbox(BED_L, .2, 2.32, .03, deckM); deck.position.set(-BED_L / 2, .1, 0); bed.add(deck);
  for (const z of [1.1, -1.1]) { const rail = rbox(BED_L, .1, .1, .03, alu); rail.position.set(-BED_L / 2, .25, z); bed.add(rail); }
  for (let k = 0; k < 6; k++) for (const z of [1.1, -1.1]) { const st = box(.05, .1, .05, alu); st.position.set(-.4 - k * .9, .25, z); bed.add(st); }
  for (const z of [.55, -.55]) { const rp = rbox(.6, .04, .5, .02, alu); rp.position.set(-BED_L - .22, .02, z); rp.rotation.z = .25; bed.add(rp); }
  const hzM = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: .5 }); hazardTex.wrapS = THREE.RepeatWrapping; hazardTex.repeat.set(2.4, 1);
  for (const s of [1, -1]) { const h = new THREE.Mesh(new THREE.PlaneGeometry(BED_L, .2), hzM); h.position.set(-BED_L / 2, .1, s * 1.165); if (s < 0) h.rotation.y = Math.PI; bed.add(h); }
  const lip = rbox(.12, .24, 2.34, .04, paint); lip.position.set(-BED_L + .02, .09, 0); bed.add(lip);
  const winch = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .5, 20), steel); winch.rotation.x = Math.PI / 2; winch.position.set(-.25, .38, 0); bed.add(winch);
  for (const z of [.29, -.29]) { const wp = rbox(.4, .4, .05, .03, plastic); wp.position.set(-.25, .38, z); bed.add(wp); }
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, 1, 8), steel); cable.visible = false; scene.add(cable);
  // ombre douce sous la dépanneuse
  const shadowMat = new THREE.MeshBasicMaterial({ map: poolTex, color: '#000', transparent: true, opacity: .75, depthWrite: false });
  const tSh = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 3.6), shadowMat); tSh.rotation.x = -Math.PI / 2; tSh.position.set(3.9, .015, 0); truck.add(tSh);
  // lueur orange au sol (gyrophare)
  const orangePool = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshBasicMaterial({ map: poolTex, color: '#ff7a00', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); orangePool.rotation.x = -Math.PI / 2; orangePool.position.set(5.5, .03, 0); truck.add(orangePool);
  const beamPool = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), new THREE.MeshBasicMaterial({ map: poolTex, color: '#fff0c8', transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false })); beamPool.rotation.x = -Math.PI / 2; beamPool.position.set(13, .03, 0); truck.add(beamPool);

  /* ---------- LA VOITURE EN PANNE ---------- */
  const car = new THREE.Group(); scene.add(car);
  const carPaint = new THREE.MeshPhysicalMaterial({ color: '#4f6b8a', roughness: .22, metalness: .55, clearcoat: 1, clearcoatRoughness: .04 });
  const carPts = [[3.32, .3], [3.36, .74], [3.1, .88], [2.2, 1.02], [1.62, 1.45], [.3, 1.49], [-.55, 1.33], [-.87, .92], [-.86, .3], ...arc(0, .34, .43, Math.PI * .97, Math.PI * .03, 12).map(p => [p[0], Math.max(p[1], .3)]), ...arc(CAR_WB, .34, .43, Math.PI * .97, Math.PI * .03, 12).map(p => [p[0], Math.max(p[1], .3)])];
  const carShape = roundedShape(carPts, .2);
  const carBody = extrude(carShape, 1.6, .1, carPaint, 6); car.add(carBody);
  const cw = sideShape([[-.42, 1.06], [1.52, 1.06], [1.56, 1.4], [.32, 1.43], [-.38, 1.29]]);
  for (const s of [1, -1]) { const z = s * .905; const fr = new THREE.Mesh(new THREE.ShapeGeometry(sideShape([[-.47, 1.02], [1.57, 1.02], [1.62, 1.43], [.3, 1.47], [-.43, 1.32]])), black); fr.position.z = s * .902; if (s < 0) fr.rotation.y = Math.PI, fr.scale.x = -1; car.add(fr);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(cw), glass); m.position.z = s * .906; car.add(m);
    const dl = box(.012, .62, .006, black); dl.position.set(.62, .78, s * .903); car.add(dl); const dl2 = dl.clone(); dl2.position.x = 1.72; car.add(dl2);
    for (const x of [.3, 1.35]) { const hd = rbox(.16, .035, .02, .01, chrome); hd.position.set(x, .95, s * .905); car.add(hd); }
    const mir = rbox(.16, .1, .14, .04, carPaint); mir.position.set(1.72, 1.05, s * .98); car.add(mir);
    const sk = box(2.0, .06, .02, plastic); sk.position.set(1.25, .36, s * .9); car.add(sk); }
  const cws = slopeGlass(2.14, 1.05, 1.64, 1.44, 1.42, glassFront, .11); car.add(cws);
  const cwsF = slopeGlass(2.18, 1.02, 1.6, 1.48, 1.52, new THREE.MeshStandardMaterial({ color: '#0a0a0a', roughness: .3 }), .1); car.add(cwsF);
  const cRain = slopeGlass(2.14, 1.05, 1.64, 1.44, 1.38, new THREE.MeshBasicMaterial({ map: rainGlassTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .85 }), .105); car.add(cRain);
  const crw = slopeGlass(-.5, 1.31, -.82, .96, 1.32, glass, .11); car.add(crw);
  for (const s of [1, -1]) { const hl = rbox(.06, .14, .36, .05, new THREE.MeshStandardMaterial({ color: '#d8dee4', roughness: .05, metalness: .9 })); hl.position.set(3.38, .76, s * .56); car.add(hl);
    const tl = rbox(.06, .14, .32, .04, tail); tl.position.set(-.9, .94, s * .58); car.add(tl); }
  const cgr = rbox(.04, .14, .7, .04, plastic); cgr.position.set(3.4, .62, 0); car.add(cgr);
  const carBump = rbox(.2, .22, 1.78, .08, plastic); carBump.position.set(3.36, .4, 0); car.add(carBump); const carBump2 = carBump.clone(); carBump2.position.x = -.9; car.add(carBump2);
  const cpl = new THREE.Mesh(new THREE.PlaneGeometry(.48, .105), new THREE.MeshStandardMaterial({ map: canvasTex(256, 56, (g, w, h) => { g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#b01e2a'; g.font = '700 34px Arial'; g.textAlign = 'center'; g.fillText('2-ABC-418', 128, 41); }) })); cpl.position.set(3.475, .44, 0); cpl.rotation.y = Math.PI / 2; car.add(cpl);
  // intérieur de la voiture (vue de la personne en panne)
  const cDash = extrude(roundedShape([[1.48, .72], [2.06, .72], [2.02, 1.02], [1.76, 1.09], [1.5, 1.03]], .05), 1.56, .02, dashMat); car.add(cDash);
  const cWheel = new THREE.Group(); cWheel.position.set(1.42, 1.0, -.36); cWheel.rotation.set(0, -Math.PI / 2, 0); cWheel.rotateX(-.45); car.add(cWheel);
  cWheel.add(new THREE.Mesh(new THREE.TorusGeometry(.18, .022, 12, 40), new THREE.MeshStandardMaterial({ color: '#111', roughness: .5 })));
  for (const a of [-Math.PI / 2, Math.PI / 6, Math.PI * 5 / 6]) { const sp = box(.18, .03, .02, dashMat); sp.position.set(Math.cos(a) * .09, Math.sin(a) * .09, 0); sp.rotation.z = a; cWheel.add(sp); }
  const hzBtn = new THREE.MeshStandardMaterial({ color: '#400', emissive: '#ff2a2a', emissiveIntensity: 0 }); const hzB = rbox(.04, .03, .05, .01, hzBtn); hzB.position.set(1.62, 1.06, 0); car.add(hzB);
  for (const s of [1, -1]) { const pil = slopeBox(2.14, 1.03, 1.62, 1.46, .06, .08, dashMat); pil.position.z = s * .8; car.add(pil); }
  // vapeur qui sort du capot (panne moteur)
  const steam = []; for (let k = 0; k < 7; k++) { const sp2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, color: '#c9ced4', transparent: true, depthWrite: false, opacity: 0 })); car.add(sp2); steam.push(sp2); }
  const hazards = [];
  for (const [x, z] of [[3.3, .78], [3.3, -.78], [-.86, .8], [-.86, -.8]]) { const m = amber(); const h = rbox(.05, .07, .14, .02, m); h.position.set(x, .9, z); car.add(h); const g = glow('#ff8a00', 2.4, 0); g.position.set(x + (x > 0 ? .1 : -.1), .9, z); car.add(g); hazards.push({ m, g }); }
  const hazL = new THREE.PointLight('#ff8a00', 0, 12, 1.8); hazL.position.set(1.2, 1.6, 0); car.add(hazL);
  const carWheels = [];
  for (const x of [0, CAR_WB]) for (const s of [1, -1]) { const w = wheel(.34, .22, 'alloy'); w.position.set(x, .34, s * .79); car.add(w); carWheels.push(w); }
  const cSh = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.6), shadowMat); cSh.rotation.x = -Math.PI / 2; cSh.position.set(1.25, .016, 0); car.add(cSh);

  /* ---------- le garage d'arrivée ---------- */
  const gar = new THREE.Group(); gar.position.set(X2 + 6, 0, 13); scene.add(gar);
  const wallM = new THREE.MeshStandardMaterial({ color: '#2a2b2e', roughness: .85 }), inM = new THREE.MeshStandardMaterial({ color: '#4a4740', roughness: .9, side: THREE.DoubleSide });
  for (const [w, h, d, x, y, z] of [[4, 7, .3, -6, 3.5, 0], [4, 7, .3, 6, 3.5, 0], [8, 2.4, .3, 0, 5.8, 0], [.3, 7, 10, -8, 3.5, 5], [.3, 7, 10, 8, 3.5, 5], [16, 7, .3, 0, 3.5, 10]]) { const m = box(w, h, d, wallM); m.position.set(x, y, z); gar.add(m); }
  const gin = box(15.4, 6.8, 9.6, inM); gin.material = inM; gin.geometry.scale(-1, 1, 1); gin.position.set(0, 3.45, 5); gar.add(gin);
  const gfloor = box(15.4, .05, 9.6, new THREE.MeshStandardMaterial({ color: '#3a3936', roughness: .6 })); gfloor.position.set(0, .2, 5); gar.add(gfloor);
  for (const x of [-6.5, 6.5]) { const sh = box(.6, 2.4, 4, new THREE.MeshStandardMaterial({ color: '#7a3a1a', roughness: .7 })); sh.position.set(x, 1.4, 6.5); gar.add(sh); }
  const garL = new THREE.PointLight('#ffe2b0', 0, 16, 1.4); garL.position.set(0, 6, 5); gar.add(garL);
  const garNeon = box(4, .08, .2, new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff4dc', emissiveIntensity: 0 })); garNeon.position.set(0, 6.8, 5); gar.add(garNeon);
  const roofG = box(17, .4, 11, black); roofG.position.set(0, 7.2, 5); gar.add(roofG);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.75), new THREE.MeshBasicMaterial({ map: signTex('GARAGE', '#FFC61A', '#0A0A0A'), toneMapped: false })); sign.position.set(0, 6.1, -.2); sign.rotation.y = Math.PI; gar.add(sign);
  const gdoor = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.6), new THREE.MeshStandardMaterial({ map: doorTex, roughness: .6, metalness: .4 })); gdoor.position.set(0, 2.3, -.18); gdoor.rotation.y = Math.PI; gar.add(gdoor);
  const gl1 = glow('#fff2d0', 5, .8); gl1.position.set(0, 4.9, -.45); gar.add(gl1);
  const gpool = new THREE.Mesh(new THREE.PlaneGeometry(12, 8), poolMat); gpool.rotation.x = -Math.PI / 2; gpool.position.set(0, .2, -3); gar.add(gpool);
  const inPool = new THREE.Mesh(new THREE.PlaneGeometry(10, 9), new THREE.MeshBasicMaterial({ map: poolTex, color: '#ffd9a0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); inPool.rotation.x = -Math.PI / 2; inPool.position.set(0, .24, -2.5); gar.add(inPool);

  /* ---------- pluie ---------- */
  const RN = 1300, rainPos = new Float32Array(RN * 6), rainSeed = new Float32Array(RN * 3);
  for (let i = 0; i < RN; i++) { rainSeed[i * 3] = rnd(); rainSeed[i * 3 + 1] = rnd(); rainSeed[i * 3 + 2] = rnd(); }
  const rainG = new THREE.BufferGeometry(); rainG.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainM = new THREE.LineBasicMaterial({ color: '#a9bfd6', transparent: true, opacity: .32, depthWrite: false });
  const rain = new THREE.LineSegments(rainG, rainM); rain.frustumCulled = false; scene.add(rain);

  /* ---------- trajectoires (fonctions pures de P : on peut remonter le film) ---------- */
  function truckPose(P) {
    let x = 0, z = LANE, yaw = 0, rev = false;
    if (P < .27) x = 0;
    else if (P < .585) x = (X1 + 12) * io(seg(P, .27, .585));
    else if (P < .65) { const s = seg(P, .585, .65), e = io(s), dz = 6 * s * (1 - s); x = lerp(X1 + 12, X1, e); z = lerp(LANE, SHOULDER, sm(s));
      const dxs = -12 * (s < .5 ? 4 * s : 4 * (1 - s)); yaw = Math.atan2(dz * (SHOULDER - LANE), -dxs) * (s > 0 && s < 1 ? 1 : 0); rev = s > 0 && s < 1; }
    else if (P < .85) { x = X1; z = SHOULDER; }
    else { const c = centerAt(LTOT * io(seg(P, .85, 1))); x = c.x - 3.9 * Math.cos(c.h); z = c.z - 3.9 * Math.sin(c.h); yaw = -c.h; return { x, z, yaw, rev, dist: X1 + c.s }; }
    return { x, z, yaw, rev, dist: x }; }
  // centre de la dépanneuse : tout droit, virage à droite, puis dans le garage (porte au centre x = X2 + 6)
  const RR = 6, CX0 = X1 + 3.9, L1 = X2 - CX0, L2 = Math.PI / 2 * RR, L3 = 13 + 1.6 - (SHOULDER + RR), LTOT = L1 + L2 + L3;
  function centerAt(s0) { let s = s0; if (s <= L1) return { x: CX0 + s, z: SHOULDER, h: 0, s: s0 }; s -= L1;
    if (s <= L2) { const a = s / RR; return { x: X2 + RR * Math.sin(a), z: SHOULDER + RR * (1 - Math.cos(a)), h: a, s: s0 }; } s -= L2;
    return { x: X2 + RR, z: SHOULDER + RR + s, h: Math.PI / 2, s: s0 }; }
  function bedPose(P) { return { slide: SLIDE * (io(seg(P, .655, .69)) - io(seg(P, .8, .835))), th: TH * (io(seg(P, .665, .70)) - io(seg(P, .805, .84))) }; }
  // point du plateau (repère du plateau) → repère de la dépanneuse (x, y)
  function bedPt(lx, ly, bp) { const c = Math.cos(bp.th), s = Math.sin(bp.th), x = lx - bp.slide; return { x: PIVOT.x + x * c - ly * s, y: PIVOT.y + x * s + ly * c }; }
  function onPath(d, bp) { const Q = bedPt(0, .2, bp), Tt = bedPt(-BED_L, .2, bp);
    if (d <= BED_L) { const t = d / BED_L; return { x: lerp(Q.x, Tt.x, t), y: lerp(Q.y, Tt.y, t) }; }
    d -= BED_L; if (d <= Tt.y) return { x: Tt.x, y: Tt.y - d }; return { x: Tt.x - (d - Tt.y), y: 0 }; }
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), tmpV = V(0, 0, 0);

  /* ---------- caméra ---------- */
  const look = V(0, 0, 0), camPos = V(0, 0, 0);
  function shot(P, tp) {
    const tw = (lx, ly, lz) => { const v = V(lx, ly, lz); v.applyMatrix4(truck.matrixWorld); return v; };
    const seat = tw(6.3, 2.12, -.45), seatLook = tw(26, 1.35, -.2);
    const chase = V(tp.x - 1.2, 2.5, tp.z - 8.0), chaseL = V(tp.x + 4.4, 1.5, tp.z + .4);
    const dolly = seg(P, .6, .845), hero = V(X1 - 5.6 + 2.2 * dolly, 1.25, SHOULDER - 7.0 + .6 * dolly), heroL = V(X1 - .3, 1.15, SHOULDER);
    const track = V(tp.x - 3.5, 2.1, tp.z - 9.4), trackL = V(tp.x + 4.2, 1.6, tp.z);
    const fin = V(X2 - 1.5, 2.1, -3.2), finL = V(X2 + 6.4, 2.3, 12.5);
    let p, l, fov;
    if (P < .33) { p = seat; l = seatLook; fov = 80; }
    else if (P < .52) { const e = io(seg(P, .33, .52)), roof = tw(6.1, 2.3, -2.6); const a = (1 - e) * (1 - e), b = 2 * (1 - e) * e, c = e * e;
      p = V(0, 0, 0).addScaledVector(seat, a).addScaledVector(roof, b).addScaledVector(chase, c); l = seatLook.clone().lerp(chaseL, Math.pow(e, .6)); fov = lerp(80, 56, e); }
    else { p = chase; l = chaseL; fov = 56;
      const h = sm(seg(P, .575, .64)) - sm(seg(P, .845, .89)); if (h > 0) { p = p.clone().lerp(hero, h); l = l.clone().lerp(heroL, h); fov = lerp(56, 58, h); }
      if (P > .845) { const t = sm(seg(P, .845, .89)); p = p.clone().lerp(track, t); l = l.clone().lerp(trackL, t); }
      const f = sm(seg(P, .93, 1)); if (f > 0) { p = p.clone().lerp(fin, f); l = l.clone().lerp(finL, f); fov = lerp(fov, 64, f); } }
    return { p, l, fov }; }

  /* ---------- rendu ---------- */
  let Praw = 0, W = 0, H = 0, last = performance.now(), simT = 0, running = true, prevSpeedP = 0, needle = 0;
  function resize() { const r = canvas.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); renderer.setSize(W, H, false); camera.aspect = W / H; }
  function drawGauge(speed, km) { const g = gctx; g.clearRect(0, 0, 256, 128); g.fillStyle = '#070707'; g.fillRect(0, 0, 256, 128);
    g.save(); g.translate(78, 70); g.strokeStyle = '#555'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 52, Math.PI * .75, Math.PI * 2.25); g.stroke();
    g.fillStyle = '#aaa'; g.font = '600 12px Inter, Arial'; g.textAlign = 'center';
    for (let v = 0; v <= 140; v += 20) { const a = Math.PI * .75 + v / 140 * Math.PI * 1.5; g.fillText(v, Math.cos(a) * 38, Math.sin(a) * 38 + 4); }
    const a = Math.PI * .75 + speed / 140 * Math.PI * 1.5; g.strokeStyle = '#FFC61A'; g.lineWidth = 4; g.shadowColor = '#FFC61A'; g.shadowBlur = 10; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 50, Math.sin(a) * 50); g.stroke(); g.restore();
    g.fillStyle = '#9FE09F'; g.font = '700 16px Inter, Arial'; g.textAlign = 'left'; g.fillText(Math.round(speed) + ' km/h', 150, 58); g.fillStyle = '#7a7a7a'; g.font = '600 12px Inter, Arial'; g.fillText('048 ' + String(312 + km).padStart(3, '0') + ' km', 150, 82);
    gaugeTex.needsUpdate = true; }
  let lastGauge = '';
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; simT += dt;
    const client = Praw < .18, P = seg(Praw, .18, 1);   // 0 → .18 : la personne en panne · ensuite : le dépanneur
    const tp = truckPose(P), bp = bedPose(P);
    truck.position.set(tp.x, 0, tp.z); truck.rotation.y = tp.yaw; truck.updateMatrixWorld(true);
    T.wheels.forEach(w => w.rotation.z = -tp.dist / .48);
    bedPivot.rotation.z = bp.th; bed.position.x = -bp.slide;
    // feux
    const on = P > .27, blink = (simT * 2.8) % 1 < .5, b2 = (simT * 2.8 + .5) % 1 < .5;
    T.beacons.forEach((b, i) => { const lit = on && (i ? b2 : blink); b.mat.emissiveIntensity = lit ? 6 : .15; b.g.material.opacity = lit ? .95 : 0; });
    beaconL.intensity = on ? (blink || b2 ? 55 : 25) : 0;
    orangePool.material.opacity = on ? (.08 + .1 * (blink ? 1 : 0)) : 0;
    revMats.forEach(m => m.emissiveIntensity = tp.rev ? 4 : 0); revG.material.opacity = tp.rev ? .7 : 0;
    const hz = (simT * 1.6) % 1 < .5; hazards.forEach(h => { h.m.emissiveIntensity = hz ? 7 : .1; h.g.material.opacity = hz ? .95 : 0; }); hazL.intensity = hz ? 18 : 0; hzBtn.emissiveIntensity = hz ? 4 : .2;
    steam.forEach((sp2, k) => { const t = (simT * .35 + k / steam.length) % 1, on2 = P < .7 ? 1 : 0; sp2.position.set(3.0 + t * .3, 1.0 + t * 1.6, (k % 3 - 1) * .25 + Math.sin(simT + k) * .08); const sc = .4 + t * 1.4; sp2.scale.set(sc, sc, 1); sp2.material.opacity = on2 * .32 * Math.sin(Math.PI * t); });
    if (T.work) T.work.forEach(m => m.emissiveIntensity = (P > .48 && P < .84) ? 3 : 0);
    // voiture
    const winchU = io(seg(P, .70, .80));
    if (P < .70) { car.position.set(CAR_F0 - CAR_WB, 0, SHOULDER); car.rotation.set(0, 0, 0); cable.visible = false; }
    else { const bpW = bedPose(.70); const Tt0 = (() => { const c = Math.cos(bpW.th), s = Math.sin(bpW.th), x = -BED_L - bpW.slide; return { x: PIVOT.x + x * c - .2 * s, y: PIVOT.y + x * s + .2 * c }; })();
      const xF0l = CAR_F0 - X1, dF0 = BED_L + Tt0.y + (Tt0.x - xF0l), dF = lerp(dF0, 2.1, winchU);
      const F = onPath(dF, bp), R = onPath(dF + CAR_WB, bp), ang = Math.atan2(F.y - R.y, F.x - R.x);
      m4.compose(V(R.x, R.y, 0), q4.setFromEuler(new THREE.Euler(0, 0, ang)), V(1, 1, 1)); m4.premultiply(truck.matrixWorld); m4.decompose(car.position, car.quaternion, tmpV);
      // câble : treuil → crochet avant de la voiture
      const show = P < .805; cable.visible = show;
      if (show) { car.updateMatrixWorld(true); const a = V(-.25, .38, 0); a.applyMatrix4(bed.matrixWorld); const b = V(3.36, .42, 0).applyMatrix4(car.matrixWorld);
        const d = b.clone().sub(a), len = d.length(); cable.position.copy(a).addScaledVector(d, .5); cable.scale.set(1, len, 1); cable.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); } }
    const cd = P < .70 ? 0 : (P < .80 ? 0 : 0); carWheels.forEach(w => w.rotation.z = -(car.position.x) / .34);
    // jour qui se lève
    const dawn = seg(P, .83, 1); skyU.dawn.value = dawn; scene.fog.color.copy(fogN).lerp(fogD, dawn); scene.fog.density = lerp(.011, .0065, dawn);
    hemi.intensity = lerp(.7, 1.2, dawn); fill.intensity = lerp(.9, .4, dawn); hemi.color.set('#3a4a7a').lerp(new THREE.Color('#ffc9a0'), dawn); sunL.intensity = 1.4 * dawn; moon.intensity = .35 * (1 - dawn);
    stars.material.opacity = .8 * (1 - dawn); moonS.material.opacity = .9 * (1 - dawn); moonD.material.opacity = 1 - dawn; moonD.material.transparent = true;
    sunS.position.set(X2 + 600, lerp(-40, 110, dawn), 240); sunS.material.opacity = dawn;
    const lampOff = seg(P, .95, 1); headMat.emissiveIntensity = 4 * (1 - lampOff); lampGlowM.opacity = .9 * (1 - lampOff); poolMat.opacity = .16 * (1 - lampOff);
    bMats.forEach(m => m.emissiveIntensity = .9 * (1 - .7 * dawn)); renderer.toneMappingExposure = lerp(1.3, 1.0, dawn);
    const op = io(seg(P, .885, .94)); gdoor.scale.y = Math.max(.02, 1 - op); gdoor.position.y = 4.6 - 2.3 * gdoor.scale.y; garL.intensity = 70 * op; garNeon.material.emissiveIntensity = 4 * op; inPool.material.opacity = .45 * op;
    // pluie (s'arrête au lever du jour)
    const rI = 1 - seg(P, .78, .92); rain.visible = rI > 0.01; rainM.opacity = .32 * rI;
    if (rain.visible) { const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
      for (let i = 0; i < RN; i++) { const sx = rainSeed[i * 3], sy = rainSeed[i * 3 + 1], sz = rainSeed[i * 3 + 2];
        const x = cx + (sx - .5) * 44, z = cz + (sz - .5) * 44, y = cy - 8 + ((sy * 22 - simT * 16) % 22 + 22) % 22;
        const o = i * 6; rainPos[o] = x; rainPos[o + 1] = y; rainPos[o + 2] = z; rainPos[o + 3] = x - .18; rainPos[o + 4] = y - .7; rainPos[o + 5] = z + .05; }
      rainG.attributes.position.needsUpdate = true; }
    // tableau de bord
    const sp = P < .27 ? 0 : P < .46 ? 110 * Math.sin(Math.PI / 2 * seg(P, .27, .4)) : 110; needle += (sp - needle) * .1; const km = Math.round(38 * .5 * io(seg(P, .27, .585)));
    const gk = Math.round(needle) + '|' + km; if (gk !== lastGauge) { lastGauge = gk; drawGauge(needle, km); }
    wheelG.rotation.z = Math.sin(simT * 1.3) * .03 * (on ? 1 : 0);
    torso.visible = headM.visible = client || P > .36; const inCab = !client && P < .345; cabM.visible = !inCab; hoodIn.visible = inCab;
    // caméra (+ léger tremblement à l'intérieur de la cabine)
    const s = shot(P, tp); camPos.copy(s.p); look.copy(s.l);
    if (client) { car.updateMatrixWorld(true); camPos.set(1.02, 1.14, -.36).applyMatrix4(car.matrixWorld); look.set(25, .9, -.2).applyMatrix4(car.matrixWorld); s.fov = 78;
      camPos.y += Math.sin(simT * 1.7) * .004; }
    if (P < .4) { const k = (P < .27 ? .15 : 1) * (1 - seg(P, .33, .4)); camPos.y += Math.sin(simT * 13) * .004 * k + Math.sin(simT * 2.1) * .006 * k; }
    camera.position.copy(camPos); camera.lookAt(look);
    const hf = s.fov * Math.PI / 180; camera.fov = 2 * Math.atan(Math.tan(hf / 2) / Math.max(.45, camera.aspect)) * 180 / Math.PI; if (camera.aspect >= 1) camera.fov = Math.min(camera.fov, 58); camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    if (running) requestAnimationFrame(frame); }
  resize(); addEventListener('resize', resize);
  // on ne calcule rien quand le film n'est pas à l'écran
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { const v = es[0].isIntersecting; if (v && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); } else if (!v) running = false; }).observe(canvas);
  requestAnimationFrame(frame);
  return { set(p) { Praw = p; }, resize, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }) };
}
