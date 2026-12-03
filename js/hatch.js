/* Voiture en panne — citadine 5 portes blanche (gabarit Clio V), modélisée d'après photos.
   Repère voiture : origine au contact de la roue arrière, x vers l'avant, y en haut, z sur le côté. Unités : mètres.
   La carrosserie est un « loft » : sections arrondies (superellipses) le long de la voiture.
   Vitres, phares, joints, baguettes chromées sont posés sur la surface. Pas de logo de marque. */
import * as THREE from './three.module.min.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const meshTex = () => tex(128, 128, (g, w) => { g.fillStyle = '#060606'; g.fillRect(0, 0, w, w); g.strokeStyle = '#2a2c2f'; g.lineWidth = 3;
  for (let y = 0; y < w; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < w + 16; x += 16) { g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.closePath(); g.stroke(); } });
const plateTex = () => tex(256, 56, (g, w, h) => { g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#123a9c'; g.fillRect(0, 0, 26, h);
  g.fillStyle = '#ffd200'; g.font = '700 14px Arial'; g.textAlign = 'center'; g.fillText('B', 13, 46); g.strokeStyle = '#b01e2a'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4);
  g.fillStyle = '#b01e2a'; g.font = '700 34px Arial'; g.fillText('1-ZZR-024', 142, 40); });

// ---------- la forme (u : 0 = nez du pare-chocs avant, vers l'arrière ; y latéral ; z hauteur) ----------
const XF = 3.35, L = 4.03, W0 = .875, NT = 5, NB = 8;
const FA = .85, RA = 3.35, RW = .41, WZ = .34;
const TOPPTS = [[0, .64], [.03, .72], [.1, .78], [.3, .83], [.7, .89], [1.05, .94], [1.12, .97], [1.5, 1.21], [1.83, 1.385], [2.0, 1.425], [2.4, 1.445], [2.9, 1.44],
  [3.3, 1.41], [3.46, 1.38], [3.52, 1.35], [3.66, 1.18], [3.8, 1.0], [3.9, .975], [3.97, .93], [4.01, .8], [L, .62]];
function topZ(u) { const P = TOPPTS; let i = 0; while (i < P.length - 2 && u > P[i + 1][0]) i++;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], t = clamp((u - p1[0]) / (p2[0] - p1[0]));
  const m1 = (p2[1] - p0[1]) / (p2[0] - p0[0]) * (p2[0] - p1[0]), m2 = (p3[1] - p1[1]) / (p3[0] - p1[0]) * (p2[0] - p1[0]);
  const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2; }
function botZ(u) { let b = .2 + .05 * (1 - sstep(0, .3, u)) + .1 * sstep(3.78, 4.0, u);
  for (const ua of [FA, RA]) { const d = u - ua; if (Math.abs(d) < RW) b = Math.max(b, WZ + Math.sqrt(RW * RW - d * d)); } return b; }
const rnd = k => Math.pow(Math.max(0, 1 - Math.pow(k, 2.4)), 1 / 2.4);
function halfW(u) { let f = 1; if (u < .42) f = rnd(1 - u / .42); if (u > L - .28) f = Math.min(f, rnd((u - (L - .28)) / .28)); return W0 * (.04 + .96 * f); }
const belt = u => .975 + .05 * sstep(1.2, 2.9, u) + .26 * sstep(2.85, 3.3, u);
function tumble(z, h) { const b0 = .96; return z <= b0 ? 1 : 1 - .21 * Math.pow(Math.min(1, (z - b0) / Math.max(h - b0, .3)), 1.25); }
function sect(u, t) { const h = topZ(u), b = botZ(u), c = (b + h) / 2, hh = (h - b) / 2, w = halfW(u), cs = Math.cos(t), sn = Math.sin(t), n = sn >= 0 ? NT : NB;
  const z = c + hh * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / n); const y = w * Math.sign(cs) * Math.pow(Math.abs(cs), 2 / NT) * tumble(z, h); return [y, z]; }
function sideY(u, z) { const h = topZ(u), b = botZ(u); if (z >= h || z <= b) return 0; const c = (b + h) / 2, hh = (h - b) / 2, s = Math.min(1, Math.abs((z - c) / hh)), n = z >= c ? NT : NB;
  return halfW(u) * Math.pow(Math.max(0, 1 - Math.pow(s, n)), 1 / NT) * tumble(z, h); }
function topAt(u, y) { const h = topZ(u), b = botZ(u), c = (b + h) / 2, hh = (h - b) / 2, w = halfW(u) * tumble(h - .02, h), s = Math.min(1, Math.abs(y) / w);
  return c + hh * Math.pow(Math.max(0, 1 - Math.pow(s, NT)), 1 / NT); }
const uA = z => 1.13 + (z - .96) / (1.385 - .96) * .69;                // montant de pare-brise
const wsHalf = u => .62 - .08 * (u - 1.13) / .69;
const inWS = (u, y) => u > 1.14 && u < 1.815 && Math.abs(y) < wsHalf(u) + .035;
const inRG = (u, y) => u > 3.535 && u < 3.785 && Math.abs(y) < .56;
const inSide = (u, z) => z > belt(u) + .004 && z < topZ(u) - .068 && u > uA(z) + .05 && u < 3.31;

const P = (u, y, z) => V(XF - u, z, y);
const CEN = V(XF - L / 2, .75, 0);
// point de la face avant / arrière : on cherche u tel que la largeur atteigne |y|
function uAt(y, z, rear) { let a = rear ? L : 0, b = rear ? L - .7 : .7; y = Math.abs(y);
  for (let k = 0; k < 32; k++) { const m = (a + b) / 2; if (sideY(m, z) >= y) b = m; else a = m; } return b; }
const frontFn = (y, z) => P(uAt(y, z, false), y, z);
const rearFn = (y, z) => P(uAt(y, z, true), y, z);
const sideFn = s => (u, z) => P(u, s * sideY(u, z), z);
const topFn = (u, y) => P(u, y, topAt(u, y));
const topFnC = (u, y) => { const h = topZ(u), wt = halfW(u) * tumble(h - .02, h) * .9; return topFn(u, Math.sign(y) * Math.min(Math.abs(y), wt)); };

function surfacePatch(fn, u0, u1, a0, a1, nu, nv, off) {
  const pos = [], uv = [], idx = [], e = 1e-3;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = u0 + (u1 - u0) * i / nu, A0 = typeof a0 === 'function' ? a0(u) : a0, A1 = typeof a1 === 'function' ? a1(u) : a1, a = A0 + (A1 - A0) * j / nv;
    const p = fn(u, a), pu = fn(u + e, a).sub(fn(u - e, a)), pa = fn(u, a + e).sub(fn(u, a - e)); const n = new THREE.Vector3().crossVectors(pu, pa).normalize();
    if (!isFinite(n.x) || n.lengthSq() < .5) n.copy(p).sub(CEN).normalize(); if (n.dot(p.clone().sub(CEN)) < 0) n.negate(); p.addScaledVector(n, off); pos.push(p.x, p.y, p.z); uv.push(i / nu, j / nv); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n0 = g.attributes.normal, mid = Math.floor(pos.length / 6), pm = V(pos[mid * 3], pos[mid * 3 + 1], pos[mid * 3 + 2]);
  if (V(n0.getX(mid), n0.getY(mid), n0.getZ(mid)).dot(pm.sub(CEN)) < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k]; idx[k] = idx[k + 1]; idx[k + 1] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  return g; }

function merge(list) { // [geometry, matrix|null]
  let nv = 0, ni = 0; list.forEach(([g]) => { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni); let vo = 0, io = 0;
  const nm = new THREE.Matrix3(), v = new THREE.Vector3(), I = new THREE.Matrix4();
  list.forEach(([g, m]) => { m = m || I; const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.set([v.x, v.y, v.z], (vo + i) * 3); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.set([v.x, v.y, v.z], (vo + i) * 3); if (u) uv.set([u.getX(i), u.getY(i)], (vo + i) * 2); }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.getX(i) + vo; else for (let i = 0; i < p.count; i++) idx[io++] = vo + i; vo += p.count; });
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); out.setIndex(new THREE.BufferAttribute(idx, 1)); return out; }

export function buildHatch(o = {}) {
  const root = new THREE.Group(), R = { root, wheels: [], hazards: [] };
  const paint = o.paint || new THREE.MeshPhysicalMaterial({ color: '#eceeee', roughness: .26, metalness: .05, clearcoat: 1, clearcoatRoughness: .05 });
  const plastic = new THREE.MeshStandardMaterial({ color: '#141516', roughness: .7 });
  const gloss = new THREE.MeshStandardMaterial({ color: '#07080a', roughness: .16, metalness: .3 });
  const trimIn = new THREE.MeshStandardMaterial({ color: '#121315', roughness: .85, side: THREE.DoubleSide });
  const chrome = new THREE.MeshStandardMaterial({ color: '#e4e8ec', roughness: .1, metalness: 1 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#111', roughness: .88 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#0c1318', roughness: .03, metalness: .35, transparent: true, opacity: .62, side: THREE.DoubleSide, envMapIntensity: 2.6, depthWrite: false });
  const glassWS = glass.clone(); glassWS.opacity = .18;
  const lensM = new THREE.MeshPhysicalMaterial({ color: '#aeb6bd', roughness: .1, metalness: .95, clearcoat: 1, envMapIntensity: 2.4 });
  const drl = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#eaf4ff', emissiveIntensity: 2.6 });
  const tailHouse = new THREE.MeshPhysicalMaterial({ color: '#3a0508', roughness: .08, clearcoat: 1, emissive: '#5a0008', emissiveIntensity: .6 });
  const tailLit = new THREE.MeshStandardMaterial({ color: '#ff2030', emissive: '#ff1426', emissiveIntensity: 3.2 });
  const amber = new THREE.MeshStandardMaterial({ color: '#3a1d00', emissive: '#ff8a00', emissiveIntensity: 0 });
  const grilleM = new THREE.MeshStandardMaterial({ map: meshTex(), roughness: .5, metalness: .2 }); grilleM.map.repeat.set(10, 2);
  const lowerM = grilleM.clone(); lowerM.map = grilleM.map.clone(); lowerM.map.repeat.set(16, 2); lowerM.map.needsUpdate = true;
  const plateM = new THREE.MeshStandardMaterial({ map: plateTex(), roughness: .4 });
  R.materials = { paint, glass, glassWS, plastic };
  const bins = new Map(); const put = (g, mat, m = null) => { if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push([g, m]); };
  const mtx = (p, q = new THREE.Quaternion(), s = V(1, 1, 1)) => new THREE.Matrix4().compose(p, q, s);

  // ---------- carrosserie (loft) avec les trous des vitres ----------
  const NU = 200, NTt = 120, us = [];
  for (let i = 0; i <= NU; i++) { const k = i / NU; us.push(L * (k < .5 ? .5 * Math.pow(2 * k, 1.5) : 1 - .5 * Math.pow(2 - 2 * k, 1.5))); }
  const pos = [], idx = [], idxIn = [];
  us.forEach(u => { for (let j = 0; j < NTt; j++) { const [y, z] = sect(u, j / NTt * Math.PI * 2), p = P(u, y, z); pos.push(p.x, p.y, p.z); } });
  for (let i = 0; i < NU; i++) for (let j = 0; j < NTt; j++) { const a = i * NTt + j, b = (i + 1) * NTt + j, a1 = i * NTt + (j + 1) % NTt, b1 = (i + 1) * NTt + (j + 1) % NTt;
    const um = (us[i] + us[i + 1]) / 2, tm = (j + .5) / NTt * Math.PI * 2, [ym, zm] = sect(um, tm), sn = Math.sin(tm);
    const lateral = Math.abs(Math.cos(tm)) > .2 && Math.abs(sn) < .97, top = sn > .2 && zm > topAt(um, ym) - .03;
    if ((lateral && inSide(um, zm) && Math.abs(ym) > .4) || (top && (inWS(um, ym) || inRG(um, ym)))) continue;
    idx.push(a, a1, b, b, a1, b1); if (um > 1.0 && um < 3.86) idxIn.push(a, a1, b, b, a1, b1); }
  const c0 = pos.length / 3; { const p = P(0, 0, (topZ(0) + botZ(0)) / 2); pos.push(p.x, p.y, p.z); } for (let j = 0; j < NTt; j++) idx.push(c0, j, (j + 1) % NTt);
  const c1 = pos.length / 3; { const p = P(L, 0, (topZ(L) + botZ(L)) / 2); pos.push(p.x, p.y, p.z); } for (let j = 0; j < NTt; j++) idx.push(c1, NU * NTt + j, NU * NTt + (j + 1) % NTt);
  const bodyG = new THREE.BufferGeometry(); bodyG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bodyG.setIndex(idx); bodyG.computeVertexNormals();
  { const n = bodyG.attributes.normal, pp = bodyG.attributes.position; let vi = 0, best = -9; for (let i = 0; i < pp.count; i++) if (pp.getY(i) > best) { best = pp.getY(i); vi = i; }
    if (n.getY(vi) < 0) { const ix = bodyG.index.array; for (let q = 0; q < ix.length; q += 3) { const t = ix[q]; ix[q] = ix[q + 1]; ix[q + 1] = t; } bodyG.index.needsUpdate = true; bodyG.computeVertexNormals(); } }
  R.body = new THREE.Mesh(bodyG, paint); root.add(R.body);
  // coque intérieure sombre (habitacle vu de dedans)
  { const gi = bodyG.clone(); gi.setIndex(idxIn); const p = gi.attributes.position, n = gi.attributes.normal; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) - n.getX(i) * .035, p.getY(i) - n.getY(i) * .035, p.getZ(i) - n.getZ(i) * .035);
    gi.computeVertexNormals(); R.inner = new THREE.Mesh(gi, new THREE.MeshStandardMaterial({ color: '#16171a', roughness: .92, side: THREE.DoubleSide })); root.add(R.inner); }
  // habillage intérieur autour des vitres (cache les bords de découpe vus de l'habitacle)
  const ring = (fn, u0, u1, A0, A1, m, ends = true, cap = () => 9) => { const off = -.045;
    put(surfacePatch(fn, u0, u1, u => A0(u) - m, u => A0(u) + .012, 30, 2, off), trimIn); put(surfacePatch(fn, u0, u1, u => A1(u) - .012, u => Math.max(A1(u) - .011, Math.min(A1(u) + m, cap(u))), 30, 2, off), trimIn);
    if (ends) { put(surfacePatch(fn, u0 - m * .5, u0 + .012, u => A0(u0), u => A1(u0), 2, 20, off), trimIn); put(surfacePatch(fn, u1 - .012, u1 + m * .35, u => A0(u1), u => A1(u1), 2, 20, off), trimIn); } };
  ring(topFnC, 1.135, 1.82, u => -wsHalf(u) - .012, u => wsHalf(u) + .012, .13);
  ring(topFnC, 3.525, 3.795, () => -.575, () => .575, .08);
  for (const s of [1, -1]) { const sf = sideFn(s), cl = (u, z) => sf(Math.min(3.32, Math.max(u, uA(z) + .075)), z);
    ring(cl, 1.1, 3.3, u => belt(u) + .008, u => Math.max(belt(u) + .009, topZ(u) - .078), .1, false, u => topZ(u) - .03);
    put(surfacePatch((t, z) => { const u = uA(z) + .075 - t; return sf(u, Math.min(z, topZ(u) - .085)); }, -.012, .09, .98, 1.3, 2, 12, -.045), trimIn);
    put(surfacePatch(sf, 2.15, 2.31, u => belt(u), u => topZ(u) - .04, 3, 8, -.045), trimIn); }
  // passages de roue noirs
  for (const ua of [FA, RA]) { const g = new THREE.CylinderGeometry(RW - .015, RW - .015, 1.6, 28, 1, true, Math.PI / 2, Math.PI); g.rotateX(Math.PI / 2); put(g, plastic, mtx(V(XF - ua, WZ, 0)));
    for (const s of [1, -1]) { const lip = new THREE.TorusGeometry(RW + .005, .02, 6, 32, Math.PI); put(lip, plastic, mtx(V(XF - ua, WZ, s * (sideY(ua, .62) - .01)), new THREE.Quaternion(), V(1, 1, .5))); } }

  // ---------- vitrage ----------
  put(surfacePatch(topFn, 1.115, 1.84, u => -wsHalf(u) - .085, u => wsHalf(u) + .085, 40, 28, .004), gloss);
  R.windshield = new THREE.Mesh(surfacePatch(topFn, 1.135, 1.82, u => -wsHalf(u) - .012, u => wsHalf(u) + .012, 40, 24, .009), glassWS); root.add(R.windshield);
  R.wsPatch = (mat, off = .013) => { const m = new THREE.Mesh(surfacePatch(topFn, 1.15, 1.8, u => -wsHalf(u), u => wsHalf(u), 30, 18, off), mat); root.add(m); return m; };
  put(surfacePatch(topFn, 3.5, 3.81, -.64, .64, 20, 24, .004), gloss);
  put(surfacePatch(topFn, 3.525, 3.795, -.575, .575, 20, 24, .009), glass);
  for (const s of [1, -1]) {
    const sf = sideFn(s), cl = d => (u, z) => sf(Math.min(3.32, Math.max(u, uA(z) + d)), z);
    put(surfacePatch(cl(.04), 1.1, 3.33, u => belt(u) - .004, u => Math.max(belt(u) + .002, topZ(u) - .055), 46, 12, .004), gloss);
    put(surfacePatch(cl(.075), 1.1, 3.3, u => belt(u) + .008, u => Math.max(belt(u) + .009, topZ(u) - .078), 46, 12, .009), glass);
    put(surfacePatch(sf, 2.19, 2.27, u => belt(u), u => topZ(u) - .05, 2, 8, .012), gloss);       // montant central noir
    put(surfacePatch(sf, 2.98, 3.01, u => belt(u), u => topZ(u) - .05, 2, 8, .012), gloss);       // séparation custode
    put(surfacePatch(cl(.06), 1.12, 3.24, u => belt(u) - .014, u => belt(u) + .002, 46, 2, .011), chrome); // baguette chromée
    // joints de portes
    const seam = (uz, z0, z1) => put(surfacePatch((t, z) => sf(uz(z) + t, z), 0, .007, z0, z1, 1, 10, .005), gloss);
    seam(z => 1.17 + (z - .5) * .04, .32, .97); seam(() => 2.2, .25, 1.0); seam(z => 2.93 + Math.max(0, z - .74) * .4, .74, 1.02);
    put(surfacePatch(sf, 1.17, 2.2, .245, .252, 20, 1, .005), gloss); put(surfacePatch(sf, 2.2, 2.93, .245, .252, 14, 1, .005), gloss);
    // bas de caisse noir + jonc chromé
    put(surfacePatch(sf, 1.3, 2.9, .215, .31, 30, 3, .008), plastic);
    put(surfacePatch(sf, 1.36, 2.84, .31, .318, 30, 1, .01), chrome);
    // poignée avant (couleur caisse) + creux sombre ; poignée arrière cachée dans le montant
    { const hp = P(1.95, s * (sideY(1.95, .9) + .012), .9); const hb = new THREE.CapsuleGeometry(.018, .13, 4, 8); hb.rotateZ(Math.PI / 2); put(hb, paint, mtx(hp));
      const rc = new THREE.BoxGeometry(.15, .045, .004); put(rc, plastic, mtx(P(1.95, s * (sideY(1.95, .9) + .002), .9))); }
    put(surfacePatch(sf, 3.1, 3.17, u => belt(u) + .06, u => belt(u) + .1, 2, 2, .014), plastic);
    // rétroviseur noir laqué sur le triangle de porte
    { const ub = 1.28, zb = 1.0, base = P(ub, s * sideY(ub, zb), zb); const sh = new THREE.SphereGeometry(.5, 24, 14); sh.translate(0, 0, s * .5);
      put(sh, gloss, mtx(V(base.x - .02, base.y + .055, base.z + s * .07), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * .12, 0)), V(.13, .12, .2)));
      const gl = new THREE.CircleGeometry(.5, 20); gl.rotateY(-Math.PI / 2); put(gl, chrome, mtx(V(base.x - .088, base.y + .055, base.z + s * .17), new THREE.Quaternion(), V(1, .095, .16)));
      const st = new THREE.BoxGeometry(.1, .05, .09); put(st, gloss, mtx(V(base.x, base.y + .02, base.z + s * .03)));
      const rep = new THREE.BoxGeometry(.07, .012, .1); put(rep, amber, mtx(V(base.x - .03, base.y + .0, base.z + s * .16))); }
  }
  // ligne de capot + antenne
  put(surfacePatch(topFn, .135, .142, -.62, .62, 1, 20, .004), gloss);
  { const ant = new THREE.CylinderGeometry(.006, .012, .22, 6); ant.translate(0, .11, 0); put(ant, plastic, mtx(P(3.12, 0, topAt(3.12, 0)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, .55)))); }
  // essuie-glaces
  for (const z of [-.42, .2]) { const w = new THREE.BoxGeometry(.02, .015, .58); put(w, plastic, mtx(P(1.16, z, topAt(1.16, z) + .025), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, .15, 0)))); }

  // ---------- face avant ----------
  const ga = y => Math.abs(y) / .44, gLo = y => .5 + .08 * ga(y), gHi = y => .64 + .06 * ga(y);
  put(surfacePatch(frontFn, -.44, .44, gLo, gHi, 30, 6, .003), grilleM);
  put(surfacePatch(frontFn, -.46, .46, gHi, y => gHi(y) + .014, 30, 1, .008), chrome);
  put(surfacePatch(frontFn, -.46, .46, y => gLo(y) - .012, gLo, 30, 1, .006), gloss);
  { const b = frontFn(0, .575); const bd = new THREE.CylinderGeometry(.075, .075, .02, 28); bd.rotateZ(Math.PI / 2); put(bd, chrome, mtx(V(b.x + .02, b.y, b.z), new THREE.Quaternion(), V(1, .75, 1))); }
  put(surfacePatch(frontFn, -.6, .6, .3, y => .43 + .03 * Math.abs(y) / .6, 34, 5, .003), lowerM);                  // grille basse
  put(surfacePatch(frontFn, -.72, .72, .245, .295, 34, 2, .004), plastic);                                         // lèvre
  { const p = frontFn(0, .365); const pg = new THREE.PlaneGeometry(.52, .11); pg.rotateY(Math.PI / 2); put(pg, plateM, mtx(V(p.x + .03, p.y, 0))); }
  for (const s of [1, -1]) { const ff = (y, z) => frontFn(s * y, z), A = y => clamp((y - .4) / .38);
    const lo = y => .655 + .085 * Math.pow(A(y), 1.3), hi = y => .79 - .012 * A(y);
    put(surfacePatch(ff, .385, .795, y => lo(y) - .018, y => hi(y) + .012, 24, 6, .003), gloss);
    put(surfacePatch(ff, .4, .78, lo, hi, 24, 6, .008), lensM);
    put(surfacePatch(ff, .41, .77, lo, y => lo(y) + .014, 24, 1, .012), drl);                                    // signature LED
    put(surfacePatch(ff, .67, .69, y => lo(y) - .13, y => lo(y) + .005, 1, 6, .012), drl);                        // crochet du « C »
    put(surfacePatch(ff, .6, .76, .3, y => .47 - .05 * (y - .6) / .16, 8, 6, .005), plastic);                   // entrée d'air
    put(surfacePatch(ff, .7, .775, y => hi(y) - .025, hi, 4, 2, .012), amber);
    R.hazards.push({ m: amber, pos: ff(.74, .76), dir: V(.6, 0, s * .8).normalize() });
  }

  // ---------- arrière ----------
  for (const s of [1, -1]) { const rr = (y, z) => rearFn(s * y, z), A = y => clamp((y - .36) / .48);
    const lo = y => .9 - .07 * A(y), hi = y => .935 + .035 * A(y);
    put(surfacePatch(rr, .34, .85, y => lo(y) - .012, y => hi(y) + .012, 24, 6, .004), gloss);
    put(surfacePatch(rr, .36, .84, lo, hi, 24, 6, .008), tailHouse);
    put(surfacePatch(rr, .4, .83, y => hi(y) - .02, y => hi(y) - .006, 20, 1, .011), tailLit);                   // « C » lumineux
    put(surfacePatch(rr, .76, .8, lo, y => hi(y) - .01, 2, 4, .011), tailLit);
    put(surfacePatch(rr, .6, .72, y => lo(y) + .008, y => lo(y) + .03, 4, 2, .012), amber);
    R.hazards.push({ m: amber, pos: rr(.66, lo(.66) + .02), dir: V(-.8, 0, s * .6).normalize() });
    put(surfacePatch(rr, .62, .78, .42, .46, 4, 1, .006), tailHouse);                                              // catadioptre
  }
  put(surfacePatch(rearFn, -.62, .62, .315, .39, 30, 3, .004), plastic);                                                // diffuseur
  put(surfacePatch(rearFn, -.62, .62, .66, .667, 30, 1, .004), gloss);                                             // joint de hayon
  { const p = rearFn(0, .52); const pg = new THREE.PlaneGeometry(.52, .11); pg.rotateY(-Math.PI / 2); put(pg, plateM, mtx(V(p.x - .02, p.y, 0)));
    const b = rearFn(0, .8); const bd = new THREE.CylinderGeometry(.06, .06, .02, 24); bd.rotateZ(Math.PI / 2); put(bd, chrome, mtx(V(b.x - .015, b.y, 0), new THREE.Quaternion(), V(1, .75, 1))); }
  { const p = P(3.5, 0, topAt(3.5, 0)); const sb = new THREE.BoxGeometry(.03, .02, .36); put(sb, tailLit, mtx(V(p.x - .02, p.y - .005, 0))); }       // 3e feu stop
  { const p = P(3.76, 0, topAt(3.76, 0)); const wp = new THREE.BoxGeometry(.015, .012, .42); put(wp, plastic, mtx(V(p.x - .012, p.y + .012, -.12), new THREE.Quaternion().setFromAxisAngle(V(-.78, .62, 0).normalize(), .3))); }

  // ---------- roues : jantes alu bicolores 5 doubles branches ----------
  const tireG = (() => { const pts = [[.235, -.1], [.3, -.106], [.33, -.096], [.34, -.06], [.342, 0], [.34, .06], [.33, .096], [.3, .106], [.235, .1]].map(p => new THREE.Vector2(p[0], p[1]));
    const g = new THREE.LatheGeometry(pts, 40); g.rotateX(Math.PI / 2); return g; })();
  const rimDark = new THREE.MeshStandardMaterial({ color: '#16181b', roughness: .35, metalness: .7 });
  const rimCut = new THREE.MeshStandardMaterial({ color: '#d5d9dd', roughness: .18, metalness: 1 });
  const discM = new THREE.MeshStandardMaterial({ color: '#6d7176', roughness: .45, metalness: .9 });
  function wheel(s) { const g = new THREE.Group(), part = new Map(), add = (geo, mat, m) => { if (!part.has(mat)) part.set(mat, []); part.get(mat).push([geo, m]); };
    add(tireG, rubber, null);
    const face = new THREE.CircleGeometry(.235, 36); face.translate(0, 0, .055); add(face, rimDark, null);
    const barrel = new THREE.CylinderGeometry(.236, .236, .2, 32, 1, true); barrel.rotateX(Math.PI / 2); add(barrel, rimDark, null);
    for (let k = 0; k < 5; k++) for (const d of [-.11, .11]) { const a = k / 5 * Math.PI * 2 + d; const sp = new THREE.BoxGeometry(.17, .028, .02);
      add(sp, rimCut, mtx(V(Math.cos(a) * .135, Math.sin(a) * .135, .075), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, a + (d > 0 ? -.12 : .12))))); }
    const hub = new THREE.CylinderGeometry(.055, .06, .03, 20); hub.rotateX(Math.PI / 2); add(hub, rimDark, mtx(V(0, 0, .08)));
    const ring = new THREE.TorusGeometry(.055, .006, 6, 24); add(ring, rimCut, mtx(V(0, 0, .094)));
    const disc = new THREE.CylinderGeometry(.17, .17, .02, 28); disc.rotateX(Math.PI / 2); add(disc, discM, mtx(V(0, 0, -.02)));
    part.forEach((l, mat) => g.add(new THREE.Mesh(merge(l), mat))); g.scale.z = s; return g; }
  for (const x of [0, XF - FA]) for (const s of [1, -1]) { const w = wheel(s); w.position.set(x, .34, s * .755); root.add(w); R.wheels.push(w); }

  bins.forEach((l, mat) => root.add(new THREE.Mesh(merge(l), mat)));
  R.paint = paint; R.amber = amber;
  R.ws = { u0: 1.13, u1: 1.83, x0: XF - 1.13, x1: XF - 1.83 };
  return R;
}
