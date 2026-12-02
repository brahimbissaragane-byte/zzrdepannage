/* ZZR Dépannage — le film d'ouverture en 3D (Three.js).
   La progression P (0 → 1) vient du défilement de la page (voir index.html).
   0.00 cabine, le téléphone reçoit la demande · 0.27 gyrophare, départ
   0.33 la caméra sort par le toit · 0.58 la dépanneuse recule devant la voiture
   0.66 le plateau descend · 0.70 le câble tire la voiture · 0.85 direction le garage, lever du jour */
import * as THREE from './three.module.min.js';
import { buildSprinter } from './sprinter.js';
import { buildHatch } from './hatch.js';

const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const seg = (p, a, b) => clamp((p - a) / (b - a));
const io = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const sm = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const X1 = 230, X2 = X1 + 150, LANE = 1.8, SHOULDER = 4.4, BED_L = 5.25, BED_TAIL = 1.05, BED_DROP = .13, DECK = .13, SLIDE = 1.3, PIVOT = V(5.5, .9, 0);
const TH = Math.asin((PIVOT.y - .1) / (BED_L + SLIDE));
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
  g.fillStyle = '#FFC61A'; g.font = 'italic 800 104px "Barlow Condensed", Barlow, Arial, sans-serif'; g.textAlign = 'center'; g.fillText('ZZR', 236, 128);
  g.fillStyle = '#0A0A0A'; g.font = 'italic 800 40px "Barlow Condensed", Barlow, Arial, sans-serif'; g.fillText('DÉPANNAGE', 236, 198);
  g.font = '700 30px Barlow, Arial, sans-serif'; g.fillText(phone, 236, 240); }); }
function windowsTex(lit) { return canvasTex(256, 512, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  for (let y = 18; y < h - 14; y += 36) for (let x = 14; x < w - 14; x += 40) { if (rnd() < lit) { const c = rnd(); const gr = g.createLinearGradient(0, y, 0, y + 22); const col = c < .7 ? '255,200,120' : c < .9 ? '255,236,200' : '150,190,255'; gr.addColorStop(0, `rgba(${col},${.35 + rnd() * .4})`); gr.addColorStop(1, `rgba(${col},${.7 + rnd() * .3})`); g.fillStyle = gr; g.fillRect(x, y, 18, 22); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x + 8, y, 2, 22); } else { g.fillStyle = 'rgba(40,50,70,.25)'; g.fillRect(x, y, 18, 22); } }
  g.globalAlpha = 1; }); }
function decoTex(base, trim, lit) { // façade art déco : bandeaux clairs, vitres bleu nuit, quelques fenêtres allumées
  const map = canvasTex(256, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 128) { g.fillStyle = trim; g.fillRect(0, y, w, 14); g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, y + 14, w, 4);
      for (let x = 18; x < w - 18; x += 56) { const gr = g.createLinearGradient(0, y + 34, 0, y + 112); gr.addColorStop(0, '#1d2a4a'); gr.addColorStop(1, '#0d1428'); g.fillStyle = gr; g.fillRect(x, y + 34, 36, 78); g.fillStyle = trim; g.fillRect(x + 16, y + 34, 4, 78); } } });
  const em = canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 128) for (let x = 18; x < w - 18; x += 56) if (rnd() < lit) { const c = rnd(); g.fillStyle = c < .5 ? '#ffc890' : c < .75 ? '#ff7ac8' : '#7fe8ff'; g.globalAlpha = .55 + rnd() * .45; g.fillRect(x, y + 34, 36, 78); g.globalAlpha = 1; } });
  map.wrapS = map.wrapT = em.wrapS = em.wrapT = THREE.RepeatWrapping; return { map, em }; }
function neonTex(text, color, font = 120) { return canvasTex(1024, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = `italic 800 ${font}px "Barlow Condensed", Barlow, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; for (const [b, a] of [[40, .9], [18, 1], [6, 1]]) { g.shadowBlur = b; g.globalAlpha = a; g.fillStyle = color; g.fillText(text, w / 2, h / 2 + 6); }
  g.shadowBlur = 0; g.globalAlpha = 1; g.fillStyle = '#ffffff'; g.lineWidth = 3; g.strokeStyle = '#ffffff'; g.font = `italic 800 ${font}px "Barlow Condensed", Barlow, Arial, sans-serif`; g.fillText(text, w / 2, h / 2 + 6); }); }
const PINK = '#ff3fa4', CYAN = '#36e2ff', NEON = [PINK, CYAN, '#ffd23f', '#b46bff'];
const rainGlassTex = canvasTex(512, 256, (g, w, h) => { g.clearRect(0, 0, w, h);
  for (let i = 0; i < 140; i++) { const x = rnd() * w, y = rnd() * h, r = 1.5 + rnd() * 4.5;
    const gr = g.createRadialGradient(x - r * .3, y - r * .35, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(.5, 'rgba(200,215,230,.12)'); gr.addColorStop(1, 'rgba(255,255,255,.03)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * 1.15, 0, 0, 7); g.fill(); } }, true);
function signTex(text, bg, fg) { return canvasTex(512, 128, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg;
  g.font = 'italic 800 84px "Barlow Condensed", Barlow, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4); }); }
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
  const envLamps = [new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 1.6, 4.2) }), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 5.5, 7) })];
  for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 8), envLamps[i % 2]); const a = i / 14 * Math.PI * 2; m.position.set(Math.cos(a) * 30, 3 + rnd() * 6, Math.sin(a) * 30); envScene.add(m); }
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(80, 16, 8), new THREE.MeshBasicMaterial({ color: '#2a1442', side: THREE.BackSide })); envScene.add(envSky);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(envScene, .04).texture; scene.environmentIntensity = .8;

  /* ---------- ciel, brouillard, lumières ---------- */
  const skyU = { night: { value: 0 }, dawn: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vP;uniform float dawn;
      void main(){float h=clamp(vP.y,0.,1.);
        vec3 nTop=vec3(.018,.008,.05),nMid=vec3(.09,.025,.16),nHor=vec3(.42,.06,.28);
        vec3 dTop=vec3(.16,.10,.42),dMid=vec3(.95,.34,.58),dHor=vec3(1.,.66,.34);
        vec3 n=mix(nHor,nMid,smoothstep(0.,.12,h));n=mix(n,nTop,smoothstep(.1,.55,h));
        vec3 d=mix(dHor,dMid,smoothstep(0.,.16,h));d=mix(d,dTop,smoothstep(.14,.6,h));
        vec3 sd=normalize(vec3(1.,.12,.22));float c=dot(normalize(vP),sd);
        float disk=smoothstep(.9965,.9972,c);float below=sd.y-vP.y;
        if(below>0.){disk*=step(.38+below*6.,fract(below*95.));}
        vec3 sunC=mix(vec3(1.,.86,.35),vec3(1.,.25,.55),clamp(below*14.+.5,0.,1.));
        d=mix(d,sunC*1.3,disk);d+=vec3(1.,.4,.5)*pow(max(c,0.),60.)*.5;
        gl_FragColor=vec4(mix(n,d,dawn),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  scene.add(sky);
  const fogN = new THREE.Color('#2a0f38'), fogD = new THREE.Color('#e5809e');
  scene.fog = new THREE.FogExp2(fogN.clone(), .011);
  const hemi = new THREE.HemisphereLight('#6a4ab0', '#1a0a22', .75); scene.add(hemi);
  const fill = new THREE.DirectionalLight('#5fd8ff', 1.0); fill.position.set(-25, 18, -45); scene.add(fill);
  for (const [x, z] of [[X1 - 8, 6.4], [X1 + 9, 6.4], [X1 + 1, -6.4], [X2 - 4, 6.4], [X2 + 10, 6.4], [-6, 6.4], [10, -6.4]]) { const l = new THREE.PointLight(Math.round(x) % 2 ? '#ff5ab4' : '#4fe0ff', 95, 30, 1.7); l.position.set(x, 7.3, z); scene.add(l); }
  const moon = new THREE.DirectionalLight('#8fa6ff', .35); moon.position.set(-60, 120, -80); scene.add(moon);
  const sunL = new THREE.DirectionalLight('#ff9aa8', 0); sunL.position.set(400, 60, 160); scene.add(sunL);
  // étoiles + lune + soleil
  const sg = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 700; i++) { const a = rnd() * 6.28, e = .08 + rnd() * 1.4, r = 1000; sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: .8, fog: false, depthWrite: false })); scene.add(stars);
  const moonS = glow('#e9e6ff', 60, .9); moonS.position.set(600, 380, -500); scene.add(moonS);
  const moonD = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: '#f4efdc', fog: false })); moonD.position.copy(moonS.position); moonD.lookAt(0, 0, 0); scene.add(moonD);
  const sunS = glow('#ff9a7a', 260, 0); scene.add(sunS);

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
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, color: '#ffffff', transparent: true, opacity: .24, blending: THREE.AdditiveBlending, depthWrite: false });
  const LN = 52, poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(.09, .13, 8, 8), poleMat, LN), arms = new THREE.InstancedMesh(new THREE.BoxGeometry(.1, .1, 2.2), poleMat, LN),
    heads = new THREE.InstancedMesh(new THREE.BoxGeometry(.7, .14, .34), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), LN), poolG = new THREE.PlaneGeometry(15, 15); poolG.rotateX(-Math.PI / 2);
  const pools = new THREE.InstancedMesh(poolG, poolMat, LN), glowPos = [], glowCol = [];
  for (let i = 0, k = 0; i < 26; i++) for (const side of [1, -1]) { const x = -40 + i * 32 + (side < 0 ? 16 : 0), z = side * 8.2;
    mtx.makeTranslation(x, 4, z); poles.setMatrixAt(k, mtx); mtx.makeTranslation(x, 7.95, z - side * 1.05); arms.setMatrixAt(k, mtx);
    mtx.makeTranslation(x, 7.85, z - side * 2.05); heads.setMatrixAt(k, mtx); mtx.makeTranslation(x, .02, z - side * 2.6); pools.setMatrixAt(k, mtx); glowPos.push(x, 7.7, z - side * 2.05);
    const lc = new THREE.Color(k % 2 ? '#ff4fae' : '#47dcff'); heads.setColorAt(k, lc.clone().multiplyScalar(1.6)); pools.setColorAt(k, lc); glowCol.push(lc.r, lc.g, lc.b); k++; }
  [poles, arms, heads, pools].forEach(m => scene.add(m));
  const lampGlowG = new THREE.BufferGeometry(); lampGlowG.setAttribute('position', new THREE.Float32BufferAttribute(glowPos, 3)); lampGlowG.setAttribute('color', new THREE.Float32BufferAttribute(glowCol, 3));
  const lampGlowM = new THREE.PointsMaterial({ map: glowTex, vertexColors: true, color: '#ffffff', size: 5.5, sizeAttenuation: true, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false });
  scene.add(new THREE.Points(lampGlowG, lampGlowM));

  /* ---------- la ville (immeubles aux fenêtres allumées) + le beffroi de Mons ---------- */
  const PAL = [['#f4a7c4', '#fff4ec'], ['#7fd8cf', '#f2fffb'], ['#f6e6d2', '#ffffff'], ['#ffc29a', '#fff3e6'], ['#b9a5f2', '#f6f0ff']];
  const bMats = PAL.map(([b, t]) => { const d = decoTex(b, t, .22); return new THREE.MeshStandardMaterial({ map: d.map, roughness: .7, emissive: '#ffffff', emissiveMap: d.em, emissiveIntensity: 1.0 }); });
  const neonBars = [];
  const bGeos = {}; const bGeo = (w, h, d) => { const k = w + 'x' + h + 'x' + d; if (bGeos[k]) return bGeos[k];
    const g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv, n = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) { const ny = Math.abs(n.getY(i)) > .5, nx = Math.abs(n.getX(i)) > .5; const sx = ny ? 0 : (nx ? d : w) / 6.4, sy = ny ? 0 : h / 12.8; uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy); }
    return bGeos[k] = g; };
  const bList = PAL.map(() => []);
  for (const side of [1, -1]) { let x = -70; while (x < 720) { const w = [10, 14, 18, 22][Math.floor(rnd() * 4)], h = [7, 9, 12, 12, 15, 18, 24][Math.floor(rnd() * 7)], d = [10, 14][Math.floor(rnd() * 2)];
      if (side > 0 && x > X2 - 8 && x < X2 + 22) { x = X2 + 24; continue; }
      const zc = side * (16 + d / 2 + rnd() * 4); bList[Math.floor(rnd() * PAL.length)].push([bGeo(w, h, d), new THREE.Matrix4().makeTranslation(x + w / 2, h / 2, zc)]);
      const fz = zc - side * (d / 2 + .16), col = NEON[Math.floor(rnd() * NEON.length)]; neonBars.push([x + w / 2, h - .35, fz, w - .4, .22, col]); if (rnd() < .45) neonBars.push([x + .5 + rnd() * (w - 1), h * .55, fz, .22, h * .6, NEON[Math.floor(rnd() * NEON.length)]]); x += w + 1 + rnd() * 3; } }
  for (let i = 0; i < 40; i++) { const h = 20 + rnd() * 45, w = 12 + rnd() * 16; bList[i % PAL.length].push([bGeo(Math.round(w), Math.round(h), 14), new THREE.Matrix4().makeTranslation(-80 + i * 22, h / 2, (i % 2 ? -1 : 1) * (60 + rnd() * 40))]); }
  bList.forEach((l, i) => { if (l.length) scene.add(new THREE.Mesh(mergeGeos(l), bMats[i])); });
  const neonM = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), neonI = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, .14), neonM, neonBars.length);
  neonBars.forEach(([x, y, z, w, h, c], i) => { mtx.compose(V(x, y, z), new THREE.Quaternion(), V(w, h, 1)); neonI.setMatrixAt(i, mtx); neonI.setColorAt(i, new THREE.Color(c).multiplyScalar(1.8)); }); scene.add(neonI);
  // enseignes néon
  const signs = [['ZZR', '#ffd23f', 40, -1, 18], ['DÉPANNAGE', PINK, 75, 1, 14], ['HOTEL', CYAN, X1 - 14, 1, 13], ['ZZR', '#ffd23f', X1 + 6, 1, 11], ['DINER', PINK, X1 + 34, 1, 9], ['24/7', CYAN, X1 + 70, -1, 12], ['NIGHT DRIVE', '#b46bff', X1 + 110, 1, 15]];
  const signMats = [];
  for (const [t, c, x, side, y] of signs) { const m = new THREE.MeshBasicMaterial({ map: neonTex(t, c, t.length > 6 ? 96 : 140), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }); signMats.push(m);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.75), m); p.position.set(x, y, side * 15.6); if (side > 0) p.rotation.y = Math.PI; scene.add(p);
    const g = glow(c, 16, .35); g.position.set(x, y, side * 15.2); scene.add(g); }
  // palmiers (tronc + palmes), instanciés le long des trottoirs
  { const trunkParts = [], leafParts = [];
    const tg = new THREE.CylinderGeometry(.16, .26, 8, 8, 10); tg.translate(0, 4, 0); { const p = tg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + .045 * y * y / 8); } } tg.computeVertexNormals(); trunkParts.push([tg, new THREE.Matrix4()]);
    for (let k = 0; k < 9; k++) { const lg = new THREE.PlaneGeometry(.9, 3.6, 1, 8); lg.translate(0, 1.8, 0); const p = lg.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = y / 3.6; p.setXYZ(i, p.getX(i) * (1 - t * .75) * Math.sin(Math.PI * Math.min(1, t * 1.3 + .1)), y, -1.6 * t * t); }
      lg.computeVertexNormals(); const m = new THREE.Matrix4().makeRotationY(k / 9 * Math.PI * 2).multiply(new THREE.Matrix4().makeRotationX(-1.15 + (k % 2) * .25)); m.setPosition(.36, 8, 0); leafParts.push([lg, m]); }
    const trunkG = mergeGeos(trunkParts), leafG = mergeGeos(leafParts);
    const PN = 54, trunks = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: '#5a4636', roughness: .9 }), PN), leaves = new THREE.InstancedMesh(leafG, new THREE.MeshStandardMaterial({ color: '#1f5a3a', roughness: .7, side: THREE.DoubleSide }), PN);
    let k = 0; for (let i = 0; i < 27 && k < PN; i++) for (const side of [1, -1]) { const x = -32 + i * 32 + (side < 0 ? 16 : 0), z = side * 9.6;
      if (side > 0 && x > X2 - 6 && x < X2 + 18) continue; if (k >= PN) break;
      mtx.compose(V(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * 6.28, 0)), V(1, .85 + rnd() * .35, 1)); trunks.setMatrixAt(k, mtx); leaves.setMatrixAt(k, mtx); k++; }
    trunks.count = leaves.count = k; scene.add(trunks); scene.add(leaves); }
  // beffroi
  const stone = new THREE.MeshStandardMaterial({ color: '#f1c7d8', roughness: .6, emissive: '#3a1030', emissiveIntensity: .5 });
  const bel = new THREE.Group(); bel.position.set(260, 0, -95);
  const b1 = box(9, 36, 9, stone); b1.position.y = 18; bel.add(b1);
  const b2 = box(7, 12, 7, stone); b2.position.y = 42; bel.add(b2);
  const b3 = new THREE.Mesh(new THREE.SphereGeometry(4.2, 16, 12, 0, 6.3, 0, 1.7), stone); b3.position.y = 48; bel.add(b3);
  const b4 = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.4, 5, 10), stone); b4.position.y = 53.5; bel.add(b4);
  const b5 = new THREE.Mesh(new THREE.ConeGeometry(1, 9, 10), stone); b5.position.y = 60.5; bel.add(b5);
  const belG = glow(PINK, 40, .45); belG.position.y = 30; bel.add(belG); for (const y of [36.2, 48.2]) { const r = new THREE.Mesh(new THREE.TorusGeometry(y > 40 ? 4.4 : 6.5, .18, 6, 32), new THREE.MeshBasicMaterial({ color: CYAN, toneMapped: false })); r.rotation.x = Math.PI / 2; r.position.y = y; bel.add(r); } scene.add(bel);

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

  /* ---------- LA DÉPANNEUSE : Mercedes Sprinter plateau (voir sprinter.js) ---------- */
  const truck = new THREE.Group(); scene.add(truck);
  const logo = new THREE.MeshStandardMaterial({ map: logoTex(opts.phone || '0492 36 58 99'), transparent: true, roughness: .35, polygonOffset: true, polygonOffsetFactor: -2 });
  const SP = buildSprinter({ glow, logo }); truck.add(SP.root);
  const T = { wheels: SP.wheels, beacons: SP.beacons, work: SP.workMats }, revMats = SP.revMats, bedPivot = SP.bedPivot, bed = SP.bed;
  const plateF = new THREE.Mesh(new THREE.PlaneGeometry(.52, .115), new THREE.MeshStandardMaterial({ map: plateTex, roughness: .4 })); plateF.position.copy(SP.platePos); plateF.rotation.y = Math.PI / 2; truck.add(plateF);
  const plateR = new THREE.Mesh(new THREE.PlaneGeometry(.52, .115), new THREE.MeshStandardMaterial({ map: plateTex, roughness: .4 })); plateR.position.set(.3, .52, 0); plateR.rotation.y = -Math.PI / 2; truck.add(plateR);
  const rainWS = SP.wsPatch(new THREE.MeshBasicMaterial({ map: rainGlassTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .9 }), .014);
  const headSpot = new THREE.SpotLight('#fff1d0', 260, 70, .52, .55, 1.6); headSpot.position.set(8.05, 1.05, 0); truck.add(headSpot); const headTgt = new THREE.Object3D(); headTgt.position.set(30, -1, 0); truck.add(headTgt); headSpot.target = headTgt;
  const beaconL = new THREE.PointLight('#ff8a00', 0, 26, 1.6); beaconL.position.copy(SP.beaconPos); truck.add(beaconL);
  const revG = glow('#ffffff', 3, 0); revG.position.set(.15, .6, 0); truck.add(revG);
  // intérieur de la cabine (repère : x depuis l'arrière de la cabine)
  const cab = new THREE.Group(); cab.position.set(5.52, 0, 0); truck.add(cab);
  const dm = new THREE.MeshStandardMaterial({ color: '#16181c', roughness: .9 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.24, .42, 4, 10), dm); torso.position.set(.6, 1.42, -.45); cab.add(torso);
  const headM = new THREE.Mesh(new THREE.SphereGeometry(.14, 14, 12), dm); headM.position.set(.62, 1.93, -.45); cab.add(headM);
  const dashMat = new THREE.MeshStandardMaterial({ color: '#2a2b2e', roughness: .62, metalness: .1 });
  const cabLight = new THREE.PointLight('#ffd6a0', 1.6, 2.6, 1.5); cabLight.position.set(.9, 2.15, -.2); cab.add(cabLight);
  const dashGlow = new THREE.PointLight('#ffd9a8', .5, 1.2, 2); dashGlow.position.set(.95, 1.62, -.45); cab.add(dashGlow);
  // planche de bord bi-ton (haut noir, bas gris), comme dans un Sprinter
  const dashUp = new THREE.MeshStandardMaterial({ color: '#1c1d20', roughness: .78 }), dashLo = new THREE.MeshStandardMaterial({ color: '#4f5358', roughness: .7 });
  const dash = extrude(roundedShape([[1.4, 1.3], [1.4, 1.45], [1.2, 1.5], [1.03, 1.5], [.96, 1.43], [.98, 1.3]], .04), 1.82, .02, dashUp, 5); cab.add(dash);
  const dashB = extrude(roundedShape([[1.4, .85], [1.4, 1.3], [.98, 1.3], [.93, 1.2], [.98, .85]], .04), 1.82, .02, dashLo, 4); cab.add(dashB);
  const dashLine = box(.012, .012, 1.82, new THREE.MeshStandardMaterial({ color: '#8b9098', roughness: .3, metalness: .8 })); dashLine.position.set(.955, 1.3, 0); cab.add(dashLine);
  // combiné : compteur dynamique sous une visière
  const gaugeCanvas = document.createElement('canvas'); gaugeCanvas.width = 256; gaugeCanvas.height = 128; const gctx = gaugeCanvas.getContext('2d');
  const gaugeTex = new THREE.CanvasTexture(gaugeCanvas); gaugeTex.colorSpace = THREE.SRGBColorSpace;
  const gauge = new THREE.Mesh(new THREE.PlaneGeometry(.3, .15), new THREE.MeshBasicMaterial({ map: gaugeTex, toneMapped: false })); gauge.position.set(.955, 1.567, -.45); gauge.rotation.y = -Math.PI / 2; gauge.rotateX(-.55); cab.add(gauge);
  const gBez = rbox(.02, .17, .34, .02, new THREE.MeshStandardMaterial({ color: '#050506', roughness: .85 })); gBez.position.set(1.0, 1.57, -.45); gBez.rotation.z = -.55; cab.add(gBez);
  const hood = extrude(roundedShape([[1.04, 1.63], [1.16, 1.63], [1.18, 1.5], [1.07, 1.49]], .03), .46, .02, dashUp); hood.position.set(0, 0, -.45); cab.add(hood);
  // console centrale : écran de mission, aérateurs ronds, levier de vitesse
  const scrM = new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(256, 144, (g, w, h) => { g.fillStyle = '#0a1420'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1f3a55'; g.lineWidth = 2;
    for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(i * 34, 0); g.lineTo(i * 34 - 40, h); g.stroke(); } g.strokeStyle = '#FFC61A'; g.lineWidth = 5; g.beginPath(); g.moveTo(40, 120); g.bezierCurveTo(90, 80, 150, 100, 200, 40); g.stroke();
    g.fillStyle = '#ff3b4a'; g.beginPath(); g.arc(200, 40, 8, 0, 7); g.fill(); g.fillStyle = '#e8f6ff'; g.font = '700 15px Arial'; g.fillText('MISSION ZZR · 19 km', 12, 22); }) });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.22, .125), scrM); scr.position.set(.951, 1.36, .12); scr.rotation.y = -Math.PI / 2; scr.rotateX(-.1); cab.add(scr);
  const scrB = rbox(.02, .15, .25, .015, new THREE.MeshStandardMaterial({ color: '#08090a', roughness: .3 })); scrB.position.set(.962, 1.36, .12); scrB.rotation.z = -.1; cab.add(scrB);
  const ventM = new THREE.MeshStandardMaterial({ color: '#0c0d0f', roughness: .5 }), ventR = new THREE.MeshStandardMaterial({ color: '#7f858c', roughness: .3, metalness: .8 });
  for (const z of [-.86, -.08, .32, .86]) { const vg = new THREE.CylinderGeometry(.045, .045, .03, 20); vg.rotateZ(Math.PI / 2); const v = new THREE.Mesh(vg, ventM); v.position.set(.955, 1.38, z); cab.add(v);
    const vr = new THREE.Mesh(new THREE.TorusGeometry(.045, .006, 6, 20), ventR); vr.rotation.y = Math.PI / 2; vr.position.set(.94, 1.38, z); cab.add(vr); }
  { const gs = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .16, 8), ventR); gs.position.set(.88, 1.12, .1); gs.rotation.z = .9; cab.add(gs);
    const gk = new THREE.Mesh(new THREE.SphereGeometry(.035, 14, 10), dashUp); gk.position.set(.82, 1.17, .1); cab.add(gk); }
  // volant cuir, airbag ZZR et mains gantées du chauffeur
  const wheelG = new THREE.Group(); wheelG.position.set(.92, 1.4, -.45); wheelG.rotation.set(0, -Math.PI / 2, 0); wheelG.rotateX(-.5); cab.add(wheelG);
  const leather = new THREE.MeshStandardMaterial({ color: '#141416', roughness: .55 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.2, .03, 14, 52), leather); wheelG.add(ring);
  for (const a of [Math.PI, 0, -Math.PI / 2]) { const sp = rbox(.13, .05, .028, .012, leather); sp.position.set(Math.cos(a) * .13, Math.sin(a) * .13, .005); sp.rotation.z = a; wheelG.add(sp); }
  const hubG2 = new THREE.CylinderGeometry(.075, .08, .06, 24); hubG2.rotateX(Math.PI / 2); const hubM = new THREE.Mesh(hubG2, leather); hubM.scale.set(1.3, 1, 1); hubM.position.z = .02; wheelG.add(hubM);
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(.07, .028), new THREE.MeshBasicMaterial({ map: signTex('ZZR', '#FFC61A', '#0A0A0A') })); badge.position.z = .052; badge.rotation.z = -Math.PI / 2; wheelG.add(badge);
  const glove = new THREE.MeshStandardMaterial({ color: '#2e2f31', roughness: .85 }), sleeve = new THREE.MeshStandardMaterial({ color: '#1f2a36', roughness: .9 }), cuff = new THREE.MeshStandardMaterial({ color: '#FFC61A', emissive: '#FFC61A', emissiveIntensity: .25, roughness: .6 });
  // pare-soleil + désodorisant jaune qui pend au rétro
  for (const z of [-.45, .45]) { const sv = rbox(.26, .025, .62, .012, new THREE.MeshStandardMaterial({ color: '#5d6066', roughness: .9 })); sv.position.set(.86, 2.2, z); sv.rotation.z = .35; cab.add(sv); }
  const fresh = new THREE.Group(); fresh.position.set(1.0, 2.1, 0); cab.add(fresh);
  { const str = box(.003, .12, .003, black); str.position.y = -.06; fresh.add(str); const tag = new THREE.Mesh(new THREE.CircleGeometry(.04, 20), new THREE.MeshStandardMaterial({ color: '#FFC61A', side: THREE.DoubleSide, roughness: .8 })); tag.position.y = -.16; tag.rotation.y = Math.PI / 2; fresh.add(tag); }
  for (const s of [1, -1]) { const pil = slopeBox(1.395, 1.47, .84, 2.3, .08, .1, dashMat); pil.position.z = s * .9; cab.add(pil);
    const door = box(1.2, .85, .04, dashMat); door.position.set(.6, 1.05, s * .96); cab.add(door); }
  const liner = box(1.3, .04, 1.9, new THREE.MeshStandardMaterial({ color: '#1d1e20', roughness: .9 })); liner.position.set(.65, 2.3, 0); cab.add(liner);
  const rvm = rbox(.04, .09, .26, .02, black); rvm.position.set(1.0, 2.16, 0); cab.add(rvm);
  const bar2 = box(.2, .03, .03, black); bar2.position.set(1.02, 2.24, 0); bar2.rotation.z = 1.2; cab.add(bar2);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, 1, 8), steel); cable.visible = false; scene.add(cable);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.4), new THREE.MeshBasicMaterial({ map: poolTex, color: PINK, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false })); under.rotation.x = -Math.PI / 2; under.position.set(4, .04, 0); truck.add(under);
  const underL = new THREE.PointLight(PINK, 6, 5, 1.8); underL.position.set(4, .3, 0); truck.add(underL);
  // ombre douce sous la dépanneuse
  const shadowMat = new THREE.MeshBasicMaterial({ map: poolTex, color: '#000', transparent: true, opacity: .75, depthWrite: false });
  const tSh = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 3.6), shadowMat); tSh.rotation.x = -Math.PI / 2; tSh.position.set(3.9, .015, 0); truck.add(tSh);
  // lueur orange au sol (gyrophare)
  const orangePool = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshBasicMaterial({ map: poolTex, color: '#ff7a00', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); orangePool.rotation.x = -Math.PI / 2; orangePool.position.set(5.5, .03, 0); truck.add(orangePool);
  const beamPool = new THREE.Mesh(new THREE.PlaneGeometry(14, 6), new THREE.MeshBasicMaterial({ map: poolTex, color: '#fff0c8', transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false })); beamPool.rotation.x = -Math.PI / 2; beamPool.position.set(13, .03, 0); truck.add(beamPool);

  /* ---------- LA VOITURE EN PANNE (citadine blanche, d'après photos) ---------- */
  const HC = buildHatch(); const car = HC.root; scene.add(car); const carPaint = HC.paint;
  const cRain = HC.wsPatch(new THREE.MeshBasicMaterial({ map: rainGlassTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .8 }), .014);
  // intérieur de la voiture (vue de la personne en panne)
  const cSoft = new THREE.MeshStandardMaterial({ color: '#1b1c1f', roughness: .82 }), cTrim = new THREE.MeshStandardMaterial({ color: '#2c2e33', roughness: .5, metalness: .2 });
  const cLeather = new THREE.MeshStandardMaterial({ color: '#141416', roughness: .55 }), cSatin = new THREE.MeshStandardMaterial({ color: '#8d939b', roughness: .3, metalness: .9 });
  HC.inner.material.color.set('#55585e');
  const cDash = extrude(roundedShape([[2.24, .62], [2.24, .93], [2.07, 1.0], [1.84, 1.035], [1.68, 1.02], [1.62, .94], [1.65, .78], [1.74, .62]], .045), 1.5, .025, cSoft, 6); car.add(cDash);
  const cBand = box(.02, .05, 1.5, cTrim); cBand.position.set(1.635, .9, 0); car.add(cBand);
  for (const z of [-.62, -.12, .12, .62]) { const v = rbox(.03, .07, .15, .015, new THREE.MeshStandardMaterial({ color: '#08090a', roughness: .6 })); v.position.set(1.64, .955, z); car.add(v); }
  // combiné d'instruments numérique avec voyants
  const binn = rbox(.02, .125, .3, .02, new THREE.MeshStandardMaterial({ color: '#050506', roughness: .3 })); binn.position.set(1.6, .925, -.36); binn.rotation.z = -.1; car.add(binn);
  const clTex = canvasTex(384, 160, (g, w, h) => { g.fillStyle = '#04060a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#173a5c'; g.lineWidth = 8; g.beginPath(); g.arc(110, 120, 80, Math.PI, Math.PI * 1.98); g.stroke(); g.strokeStyle = '#36e2ff'; g.beginPath(); g.arc(110, 120, 80, Math.PI, Math.PI * 1.05); g.stroke();
    g.fillStyle = '#e8f6ff'; g.font = '700 46px Arial'; g.textAlign = 'center'; g.fillText('0', 110, 112); g.font = '14px Arial'; g.fillStyle = '#8fb4cc'; g.fillText('km/h', 110, 132);
    const lamp = (x, c, draw) => { g.save(); g.translate(x, 52); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 3; g.shadowColor = c; g.shadowBlur = 8; draw(); g.restore(); };
    lamp(250, '#ffb020', () => { g.strokeRect(-16, -8, 30, 18); g.fillRect(-10, -13, 12, 5); g.beginPath(); g.moveTo(14, -2); g.lineTo(20, -2); g.moveTo(-16, 0); g.lineTo(-22, 0); g.stroke(); });
    lamp(300, '#ff3030', () => { g.strokeRect(-14, -8, 28, 18); g.fillRect(-10, -12, 5, 4); g.fillRect(5, -12, 5, 4); g.font = '700 14px Arial'; g.fillText('–  +', -11, 6); });
    lamp(348, '#ff3030', () => { g.beginPath(); g.moveTo(0, -14); g.lineTo(15, 12); g.lineTo(-15, 12); g.closePath(); g.stroke(); g.fillRect(-1.5, -5, 3, 9); g.fillRect(-1.5, 6, 3, 3); });
    g.fillStyle = '#ffb020'; g.font = '700 15px Arial'; g.fillText('Défaillance moteur', 282, 112); g.fillStyle = '#9fb3c8'; g.font = '13px Arial'; g.fillText('Arrêtez-vous en sécurité', 282, 134); });
  const clus = new THREE.Mesh(new THREE.PlaneGeometry(.27, .11), new THREE.MeshBasicMaterial({ map: clTex, toneMapped: false })); clus.position.set(1.562, .925, -.36); clus.rotation.y = -Math.PI / 2; clus.rotateX(-.15); car.add(clus);
  // volant cuir, coussin d'airbag, colonne
  const cWheel = new THREE.Group(); cWheel.position.set(1.4, .9, -.36); cWheel.rotation.set(0, -Math.PI / 2, 0); cWheel.rotateX(-.42); car.add(cWheel);
  cWheel.add(new THREE.Mesh(new THREE.TorusGeometry(.182, .027, 14, 48), cLeather));
  const hubG = new THREE.CylinderGeometry(.07, .075, .06, 24); hubG.rotateX(Math.PI / 2); const hub = new THREE.Mesh(hubG, cLeather); hub.scale.set(1.25, .95, 1); hub.position.z = .02; cWheel.add(hub);
  const hubR = new THREE.Mesh(new THREE.TorusGeometry(.03, .004, 6, 20), cSatin); hubR.position.z = .052; cWheel.add(hubR);
  for (const a of [Math.PI, 0, -Math.PI / 2]) { const sp = rbox(.12, .045, .025, .01, cLeather); sp.position.set(Math.cos(a) * .12, Math.sin(a) * .12, .005); sp.rotation.z = a; cWheel.add(sp);
    const tr = box(.05, .006, .03, cSatin); tr.position.set(Math.cos(a) * .12, Math.sin(a) * .12 + .025, .01); tr.rotation.z = a; if (a > -1) cWheel.add(tr); }
  const col = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, .3, 12), cSoft); col.rotation.z = Math.PI / 2 - .42; col.position.set(1.54, .835, -.36); car.add(col);
  // écran central flottant + bouton warning juste dessous
  const cScrM = new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(256, 160, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#0b1c3a'); gr.addColorStop(1, '#2a0f38'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff3fa4'; g.font = '700 22px Arial'; g.textAlign = 'center'; g.fillText('Panne moteur', w / 2, 70); g.fillStyle = '#9fb3c8'; g.font = '16px Arial'; g.fillText('Arrêtez-vous dès que possible', w / 2, 100); }) });
  const cScrB = rbox(.03, .19, .3, .02, new THREE.MeshStandardMaterial({ color: '#050506', roughness: .2, metalness: .4 })); cScrB.position.set(1.81, 1.15, .03); cScrB.rotation.z = -.2; car.add(cScrB);
  const cScr = new THREE.Mesh(new THREE.PlaneGeometry(.27, .165), cScrM); cScr.position.set(1.772, 1.154, .03); cScr.rotation.set(0, -Math.PI / 2, 0); cScr.rotateX(-.2); car.add(cScr);
  const hzBtn = new THREE.MeshStandardMaterial({ color: '#400', emissive: '#ff2a2a', emissiveIntensity: 0 }); const hzB = rbox(.035, .03, .06, .01, hzBtn); hzB.position.set(1.72, 1.04, .03); car.add(hzB);
  // rétroviseur intérieur
  { const rm = rbox(.04, .07, .25, .025, cSoft); rm.position.set(1.47, 1.3, .0); car.add(rm); const rg = new THREE.Mesh(new THREE.PlaneGeometry(.22, .05), new THREE.MeshStandardMaterial({ color: '#7d8590', roughness: .05, metalness: 1 })); rg.position.set(1.448, 1.3, 0); rg.rotation.y = -Math.PI / 2; car.add(rg);
    const rs = box(.02, .08, .02, cSoft); rs.position.set(1.5, 1.36, 0); car.add(rs); }
  // sièges + banquette, plafonnier allumé
  const seatM = new THREE.MeshStandardMaterial({ color: '#232428', roughness: .9 });
  for (const s of [1, -1]) { const st = new THREE.Group(); st.position.set(.86, 0, s * .37); car.add(st);
    const cu = rbox(.5, .12, .46, .05, seatM); cu.position.set(0, .56, 0); st.add(cu); const bk = rbox(.12, .62, .46, .06, seatM); bk.position.set(-.27, .92, 0); bk.rotation.z = .2; st.add(bk);
    const hr = rbox(.1, .16, .26, .05, seatM); hr.position.set(-.36, 1.3, 0); hr.rotation.z = .2; st.add(hr); }
  { const bench = rbox(.45, .12, 1.25, .04, seatM); bench.position.set(.0, .56, 0); car.add(bench); const bb = rbox(.12, .55, 1.25, .05, seatM); bb.position.set(-.25, .88, 0); bb.rotation.z = .25; car.add(bb); }
  const dome = new THREE.PointLight('#ffd9a8', 2.6, 2.6, 1.4); dome.position.set(.9, 1.34, 0); car.add(dome);
  { const dl = rbox(.12, .015, .2, .006, new THREE.MeshBasicMaterial({ color: '#ffe8c8' })); dl.position.set(.95, 1.42, 0); car.add(dl); }
  // vapeur qui sort du capot (panne moteur)
  const steam = []; for (let k = 0; k < 7; k++) { const sp2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, color: '#c9ced4', transparent: true, depthWrite: false, opacity: 0 })); car.add(sp2); steam.push(sp2); }
  const hazards = HC.hazards.map(h => { const g = glow('#ff8a00', 2.2, 0); g.position.copy(h.pos).addScaledVector(h.dir, .08); car.add(g); return { m: h.m, g }; });
  const hazL = new THREE.PointLight('#ff8a00', 0, 12, 1.8); hazL.position.set(1.2, 1.6, 0); car.add(hazL);
  const carWheels = HC.wheels;
  const cSh = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 2.5), shadowMat); cSh.rotation.x = -Math.PI / 2; cSh.position.set(1.33, .016, 0); car.add(cSh);

  /* ---------- le garage d'arrivée ---------- */
  const gar = new THREE.Group(); gar.position.set(X2 + 6, 0, 13); scene.add(gar);
  const wallM = new THREE.MeshStandardMaterial({ color: '#7fd0c6', roughness: .75 }), inM = new THREE.MeshStandardMaterial({ color: '#4a4740', roughness: .9, side: THREE.DoubleSide });
  for (const [w, h, d, x, y, z] of [[4, 7, .3, -6, 3.5, 0], [4, 7, .3, 6, 3.5, 0], [8, 2.4, .3, 0, 5.8, 0], [.3, 7, 10, -8, 3.5, 5], [.3, 7, 10, 8, 3.5, 5], [16, 7, .3, 0, 3.5, 10]]) { const m = box(w, h, d, wallM); m.position.set(x, y, z); gar.add(m); }
  const gin = box(15.4, 6.8, 9.6, inM); gin.material = inM; gin.geometry.scale(-1, 1, 1); gin.position.set(0, 3.45, 5); gar.add(gin);
  const gfloor = box(15.4, .05, 9.6, new THREE.MeshStandardMaterial({ color: '#3a3936', roughness: .6 })); gfloor.position.set(0, .2, 5); gar.add(gfloor);
  for (const x of [-6.5, 6.5]) { const sh = box(.6, 2.4, 4, new THREE.MeshStandardMaterial({ color: '#7a3a1a', roughness: .7 })); sh.position.set(x, 1.4, 6.5); gar.add(sh); }
  const garL = new THREE.PointLight('#ffe2b0', 0, 16, 1.4); garL.position.set(0, 6, 5); gar.add(garL);
  const garNeon = box(4, .08, .2, new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff4dc', emissiveIntensity: 0 })); garNeon.position.set(0, 6.8, 5); gar.add(garNeon);
  const roofG = box(17, .4, 11, black); roofG.position.set(0, 7.2, 5); gar.add(roofG);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.75), new THREE.MeshBasicMaterial({ map: neonTex('GARAGE', CYAN, 150), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); sign.position.set(0, 6.1, -.2); sign.rotation.y = Math.PI; gar.add(sign);
  const gdoor = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.6), new THREE.MeshStandardMaterial({ map: doorTex, roughness: .6, metalness: .4 })); gdoor.position.set(0, 2.3, -.18); gdoor.rotation.y = Math.PI; gar.add(gdoor);
  const gl1 = glow('#fff2d0', 5, .8); gl1.position.set(0, 4.9, -.45); gar.add(gl1);
  const gpool = new THREE.Mesh(new THREE.PlaneGeometry(12, 8), poolMat); gpool.rotation.x = -Math.PI / 2; gpool.position.set(0, .2, -3); gar.add(gpool);
  const inPool = new THREE.Mesh(new THREE.PlaneGeometry(10, 9), new THREE.MeshBasicMaterial({ map: poolTex, color: '#ffd9a0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); inPool.rotation.x = -Math.PI / 2; inPool.position.set(0, .24, -2.5); gar.add(inPool);

  /* ---------- pluie ---------- */
  const RN = 1300, rainPos = new Float32Array(RN * 6), rainSeed = new Float32Array(RN * 3);
  for (let i = 0; i < RN; i++) { rainSeed[i * 3] = rnd(); rainSeed[i * 3 + 1] = rnd(); rainSeed[i * 3 + 2] = rnd(); }
  const rainG = new THREE.BufferGeometry(); rainG.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainM = new THREE.LineBasicMaterial({ color: '#d9b8ff', transparent: true, opacity: .2, depthWrite: false });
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
  const L1b = BED_L - BED_TAIL, L2b = Math.hypot(BED_TAIL, BED_DROP);
  function onPath(d, bp) { const Q = bedPt(0, DECK, bp), K = bedPt(-L1b, DECK, bp), Tt = bedPt(-BED_L, DECK - BED_DROP, bp);
    if (d <= L1b) { const t = d / L1b; return { x: lerp(Q.x, K.x, t), y: lerp(Q.y, K.y, t) }; } d -= L1b;
    if (d <= L2b) { const t = d / L2b; return { x: lerp(K.x, Tt.x, t), y: lerp(K.y, Tt.y, t) }; } d -= L2b;
    const h = Math.max(0, Tt.y); if (d <= h) return { x: Tt.x, y: Tt.y - d }; return { x: Tt.x - (d - h), y: 0 }; }
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), tmpV = V(0, 0, 0);

  /* ---------- caméra ---------- */
  const look = V(0, 0, 0), camPos = V(0, 0, 0);
  // découpage : chaque plan = position, cible, focale, roulis ; coupes franches entre les plans
  const nz = (t, k) => Math.sin(t * 1.3 + k) * .6 + Math.sin(t * 2.9 + k * 2.1) * .3 + Math.sin(t * 5.7 + k * 3.7) * .1;
  function shot(P, tp) {
    const tw = (lx, ly, lz) => { const v = V(lx, ly, lz); v.applyMatrix4(truck.matrixWorld); return v; };
    const glance = sm(seg(P, .05, .1)) * (1 - sm(seg(P, .25, .31)));                      // le chauffeur baisse les yeux vers son téléphone
    const seat = tw(5.95, 1.9 - .03 * glance, -.45), seatLook = tw(26, 1.15 - 5 * glance, -.2 + 1.5 * glance);
    let p, l, fov = 56, roll = 0, hand = .03;
    if (P < .33) { p = seat; l = seatLook; fov = 80; hand = 0; }
    else if (P < .45) {                                                                      // A · on sort de la cabine par le toit (grue)
      const e = io(seg(P, .33, .45)), roof = tw(6.1, 2.6, -1.6), crane = tw(-5.5, 6.2, -5.2), a = (1 - e) * (1 - e), b = 2 * (1 - e) * e, c = e * e;
      p = V(0, 0, 0).addScaledVector(seat, a).addScaledVector(roof, b).addScaledVector(crane, c); l = seatLook.clone().lerp(tw(12, 1.2, .3), Math.pow(e, .7)); fov = lerp(80, 54, e); hand = .02 * e; }
    else if (P < .515) {                                                                     // B · plan bas devant le camion qui fonce vers nous
      const e = seg(P, .45, .515); p = tw(18 - 6 * e, .55, -2.3); l = tw(5.5, 1.75, .2); fov = 46; roll = .045; hand = .02; }
    else if (P < .585) {                                                                     // C · drone : on découvre la voiture en warnings sur le bas-côté
      const e = sm(seg(P, .515, .585)); p = V(tp.x - 4 + 6 * e, 13 - 3 * e, tp.z - 12 + 2 * e); l = V(lerp(tp.x + 12, X1 - 1, e), 0, lerp(tp.z + 1, SHOULDER, e)); fov = 52; hand = .05; }
    else if (P < .655) {                                                                     // D · derrière la voiture : la dépanneuse recule vers nous
      const e = seg(P, .585, .655); p = V(X1 - 12.5 + 2 * e, 1.0, SHOULDER - 2.7); l = V(X1 + 4, 1.45, SHOULDER - .9); fov = 50; roll = -.02; hand = .025; }
    else if (P < .70) {                                                                      // E · gros plan : le plateau descend jusqu'au sol
      const e = seg(P, .655, .70); p = V(X1 + 2.6 - .6 * e, .62 + .2 * e, SHOULDER - 3.1 + .3 * e); l = V(X1 - 1.0, .35, SHOULDER + .3); fov = 50; roll = .03; hand = .015; }
    else if (P < .805) {                                                                     // F · travelling circulaire autour de la voiture qui monte au treuil
      const e = io(seg(P, .70, .805)), tg = V(car.position.x + 1.4, car.position.y + .75, car.position.z), ang = lerp(-.55, -1.95, e), R = lerp(6.2, 7.4, e);
      p = V(tg.x + R * Math.cos(ang), tg.y + lerp(.15, 1.9, e), tg.z + R * Math.sin(ang)); l = tg; fov = 50; hand = .02; }
    else if (P < .85) {                                                                      // G · plan large : chargée, le plateau se remet à plat
      const e = seg(P, .805, .85); p = V(X1 - 9.5 + 1.5 * e, 3.2 - .4 * e, SHOULDER - 8.8 + .8 * e); l = V(X1 + 1.8, 1.5, SHOULDER); fov = 54; hand = .02; }
    else if (P < .93) {                                                                      // H · on roule à côté de la voiture chargée, puis la caméra s'envole
      const e = sm(seg(P, .885, .93)); p = tw(1.8, 2.7, -6.6).lerp(tw(-9, 10, -10), e); l = tw(4.6, 1.6, 0).lerp(tw(9, 0, 1), e); fov = lerp(54, 56, e); roll = .02 * (1 - e); hand = .03; }
    else { const f = sm(seg(P, .93, 1)), st = tw(-9, 10, -10), stL = tw(9, 0, 1), fin = V(X2 - 1.5, 2.1, -3.2), finL = V(X2 + 6.4, 2.3, 12.5);   // I · arrivée au garage, le jour se lève
      p = st.lerp(fin, f); l = stL.lerp(finL, f); fov = lerp(56, 64, f); hand = .03 * (1 - f); }
    if (hand) { p.x += nz(simT, 1) * hand; p.y += nz(simT, 2) * hand; p.z += nz(simT, 3) * hand; roll += nz(simT * .8, 4) * hand * .12; }
    return { p, l, fov, roll }; }

  /* ---------- rendu ---------- */
  let Praw = 0, W = 0, H = 0, last = performance.now(), simT = 0, running = true, prevSpeedP = 0, needle = 0;
  function resize() { const r = canvas.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); renderer.setSize(W, H, false); camera.aspect = W / H; }
  function drawGauge(speed, km) { const g = gctx; g.clearRect(0, 0, 256, 128); g.fillStyle = '#070707'; g.fillRect(0, 0, 256, 128);
    g.save(); g.translate(78, 70); g.strokeStyle = '#555'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 52, Math.PI * .75, Math.PI * 2.25); g.stroke();
    g.fillStyle = '#aaa'; g.font = '600 12px Barlow, Arial'; g.textAlign = 'center';
    for (let v = 0; v <= 140; v += 20) { const a = Math.PI * .75 + v / 140 * Math.PI * 1.5; g.fillText(v, Math.cos(a) * 38, Math.sin(a) * 38 + 4); }
    const a = Math.PI * .75 + speed / 140 * Math.PI * 1.5; g.strokeStyle = '#FFC61A'; g.lineWidth = 4; g.shadowColor = '#FFC61A'; g.shadowBlur = 10; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 50, Math.sin(a) * 50); g.stroke(); g.restore();
    g.fillStyle = '#9FE09F'; g.font = '700 16px Barlow, Arial'; g.textAlign = 'left'; g.fillText(Math.round(speed) + ' km/h', 150, 58); g.fillStyle = '#7a7a7a'; g.font = '600 12px Barlow, Arial'; g.fillText('048 ' + String(312 + km).padStart(3, '0') + ' km', 150, 82);
    gaugeTex.needsUpdate = true; }
  let lastGauge = '';
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; simT += dt;
    const client = Praw < .18, P = seg(Praw, .18, 1);   // 0 → .18 : la personne en panne · ensuite : le dépanneur
    const tp = truckPose(P), bp = bedPose(P);
    truck.position.set(tp.x, 0, tp.z); truck.rotation.y = tp.yaw; truck.updateMatrixWorld(true);
    T.wheels.forEach(w => w.rotation.z = -tp.dist / SP.wheelR);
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
    else { const bpW = bedPose(.70); const Tt0 = bedPt(-BED_L, DECK - BED_DROP, bpW);
      const xF0l = CAR_F0 - X1, dF0 = L1b + L2b + Math.max(0, Tt0.y) + (Tt0.x - xF0l), dF = lerp(dF0, 1.75, winchU);
      const F = onPath(dF, bp), R = onPath(dF + CAR_WB, bp), ang = Math.atan2(F.y - R.y, F.x - R.x);
      m4.compose(V(R.x, R.y, 0), q4.setFromEuler(new THREE.Euler(0, 0, ang)), V(1, 1, 1)); m4.premultiply(truck.matrixWorld); m4.decompose(car.position, car.quaternion, tmpV);
      // câble : treuil → crochet avant de la voiture
      const show = P < .805; cable.visible = show;
      if (show) { car.updateMatrixWorld(true); const a = SP.winchLocal.clone(); a.applyMatrix4(bed.matrixWorld); const b = V(3.36, .42, 0).applyMatrix4(car.matrixWorld);
        const d = b.clone().sub(a), len = d.length(); cable.position.copy(a).addScaledVector(d, .5); cable.scale.set(1, len, 1); cable.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); } }
    const cd = P < .70 ? 0 : (P < .80 ? 0 : 0); carWheels.forEach(w => w.rotation.z = -(car.position.x) / .34);
    // jour qui se lève
    const dawn = seg(P, .83, 1); skyU.dawn.value = dawn; scene.fog.color.copy(fogN).lerp(fogD, dawn); scene.fog.density = lerp(.011, .0065, dawn);
    hemi.intensity = lerp(.7, 1.2, dawn); fill.intensity = lerp(.9, .4, dawn); hemi.color.set('#6a4ab0').lerp(new THREE.Color('#ffb4c4'), dawn); sunL.intensity = 1.4 * dawn; moon.intensity = .35 * (1 - dawn);
    stars.material.opacity = .8 * (1 - dawn); moonS.material.opacity = .9 * (1 - dawn); moonD.material.opacity = 1 - dawn; moonD.material.transparent = true;
    sunS.position.set(X2 + 600, lerp(-40, 110, dawn), 240); sunS.material.opacity = dawn;
    const lampOff = seg(P, .95, 1); headMat.emissiveIntensity = 4 * (1 - lampOff); lampGlowM.opacity = .9 * (1 - lampOff); poolMat.opacity = .24 * (1 - lampOff);
    bMats.forEach(m => m.emissiveIntensity = 1.0 * (1 - .75 * dawn)); neonM.color.setScalar(1 - .5 * lampOff); renderer.toneMappingExposure = lerp(1.3, 1.0, dawn);
    const op = io(seg(P, .885, .94)); gdoor.scale.y = Math.max(.02, 1 - op); gdoor.position.y = 4.6 - 2.3 * gdoor.scale.y; garL.intensity = 70 * op; garNeon.material.emissiveIntensity = 4 * op; inPool.material.opacity = .45 * op;
    // pluie (s'arrête au lever du jour)
    const rI = 1 - seg(P, .7, .85); rain.visible = rI > 0.01; rainM.opacity = .2 * rI;
    if (rain.visible) { const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
      for (let i = 0; i < RN; i++) { const sx = rainSeed[i * 3], sy = rainSeed[i * 3 + 1], sz = rainSeed[i * 3 + 2];
        const x = cx + (sx - .5) * 44, z = cz + (sz - .5) * 44, y = cy - 8 + ((sy * 22 - simT * 16) % 22 + 22) % 22;
        const o = i * 6; rainPos[o] = x; rainPos[o + 1] = y; rainPos[o + 2] = z; rainPos[o + 3] = x - .18; rainPos[o + 4] = y - .7; rainPos[o + 5] = z + .05; }
      rainG.attributes.position.needsUpdate = true; }
    // tableau de bord
    const sp = P < .27 ? 0 : P < .46 ? 110 * Math.sin(Math.PI / 2 * seg(P, .27, .4)) : 110; needle += (sp - needle) * .1; const km = Math.round(38 * .5 * io(seg(P, .27, .585)));
    const gk = Math.round(needle) + '|' + km; if (gk !== lastGauge) { lastGauge = gk; drawGauge(needle, km); }
    wheelG.rotation.z = Math.sin(simT * 1.3) * .03 * (on ? 1 : 0); fresh.rotation.x = Math.sin(simT * 2.3) * .18 * (on ? 1 : .25);
    torso.visible = headM.visible = client || P > .36; const inCab = !client && P < .345; SP.cabRear.visible = !inCab;
    // caméra (+ léger tremblement à l'intérieur de la cabine)
    const s = shot(P, tp); camPos.copy(s.p); look.copy(s.l);
    if (client) { car.updateMatrixWorld(true); camPos.set(.98, 1.2, -.36).applyMatrix4(car.matrixWorld); look.set(25, 3.0, -.1).applyMatrix4(car.matrixWorld); s.fov = 54;
      camPos.y += Math.sin(simT * 1.7) * .004; }
    if (P < .4) { const k = (P < .27 ? .15 : 1) * (1 - seg(P, .33, .4)); camPos.y += Math.sin(simT * 13) * .004 * k + Math.sin(simT * 2.1) * .006 * k; }
    camera.position.copy(camPos); camera.lookAt(look); if (!client && s.roll) camera.rotateZ(s.roll);
    const hf = s.fov * Math.PI / 180; camera.fov = 2 * Math.atan(Math.tan(hf / 2) / Math.max(.45, camera.aspect)) * 180 / Math.PI; if (camera.aspect >= 1) camera.fov = Math.min(camera.fov, 58); camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    if (running) requestAnimationFrame(frame); }
  resize(); addEventListener('resize', resize);
  // on ne calcule rien quand le film n'est pas à l'écran
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { const v = es[0].isIntersecting; if (v && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); } else if (!v) running = false; }).observe(canvas);
  requestAnimationFrame(frame);
  return { set(p) { Praw = p; }, resize, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }) };
}
