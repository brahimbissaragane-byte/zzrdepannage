/* Dépanneuse plateau ZZR — Mercedes Sprinter (2006-2013) modélisée d'après photos.
   Repère : x vers l'avant (0 = arrière du plateau), y vers le haut, z sur le côté. Unités : mètres.
   La cabine est un « loft » : des sections arrondies (superellipses) le long de la cabine,
   ce qui donne des surfaces lisses ; vitres, phares, bandeaux noirs sont posés sur la surface. */
import * as THREE from './three.module.min.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// --- textures ---
function tex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const checkerTex = () => tex(256, 256, (g, w) => { g.fillStyle = '#b9bdc2'; g.fillRect(0, 0, w, w);
  for (let y = 0; y < w; y += 32) for (let x = 0; x < w; x += 32) { const o = (y / 32) % 2 ? 16 : 0; g.save(); g.translate(x + o + 8, y + 8); g.rotate(y / 32 % 2 ? .7 : -.7);
    const gr = g.createLinearGradient(-9, -2, 9, 2); gr.addColorStop(0, '#e6e9ec'); gr.addColorStop(1, '#8e9399'); g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, 10, 2.6, 0, 0, 7); g.fill(); g.restore(); }
  g.fillStyle = 'rgba(80,70,60,.08)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(Math.random() * w, Math.random() * w, 4 + Math.random() * 14, 0, 7); g.fill(); } });
const chevronTex = () => tex(256, 64, (g, w, h) => { g.fillStyle = '#FFC61A'; g.fillRect(0, 0, w, h); g.fillStyle = '#c4161c';
  for (let x = -h; x < w + h; x += 40) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 20, h); g.lineTo(x + 20 + h, 0); g.lineTo(x + h, 0); g.fill(); } });
const badgeTex = () => tex(128, 128, (g) => { const r = g.createRadialGradient(64, 54, 6, 64, 64, 64); r.addColorStop(0, '#f2f4f6'); r.addColorStop(1, '#7b8189'); g.fillStyle = r; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
  g.fillStyle = '#FFC61A'; g.beginPath(); g.arc(64, 64, 50, 0, 7); g.fill(); g.fillStyle = '#0A0A0A'; g.font = 'italic 800 40px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.fillText('ZZR', 64, 78); });

// --- la forme de la cabine (repère u : 0 = avant du pare-chocs, vers l'arrière ; y latéral ; z hauteur) ---
const CL = 2.38, W0 = 1.0, UW = .80, RW = .45, WZ = .36, NT = 4.8, NB = 9;
const TOPPTS = [[0, .98], [.04, 1.08], [.12, 1.13], [.35, 1.2], [.7, 1.3], [.93, 1.4], [.99, 1.47], [1.5, 2.25], [1.6, 2.34], [1.75, 2.38], [2.1, 2.39], [CL, 2.36]];
function topZ(u) { // interpolation douce (Catmull-Rom) du profil supérieur
  const P = TOPPTS; let i = 0; while (i < P.length - 2 && u > P[i + 1][0]) i++;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], t = clamp((u - p1[0]) / (p2[0] - p1[0]));
  const m1 = (p2[1] - p0[1]) / (p2[0] - p0[0]) * (p2[0] - p1[0]), m2 = (p3[1] - p1[1]) / (p3[0] - p1[0]) * (p2[0] - p1[0]);
  const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2; }
function botZ(u) { const d = u - UW; let b = .44; if (Math.abs(d) < RW) b = Math.max(b, WZ + Math.sqrt(RW * RW - d * d)); return b; }
function halfW(u) { const r = .22; let f = 1; if (u < r) { const k = 1 - u / r; f = Math.sqrt(Math.max(0, 1 - k * k)); } return W0 * (.06 + .94 * f); }
function tumble(z, h) { return h > 1.7 && z > 1.47 ? 1 - .085 * Math.pow((z - 1.47) / (h - 1.47), 1.2) : 1; }
function sect(u, t) { // point de la surface : u le long, t angle autour
  const h = topZ(u), b = botZ(u), c = (b + h) / 2, hh = (h - b) / 2, w = halfW(u), cs = Math.cos(t), sn = Math.sin(t), n = sn >= 0 ? NT : NB;
  const z = c + hh * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / n); let y = w * Math.sign(cs) * Math.pow(Math.abs(cs), 2 / NT); y *= tumble(z, h); return [y, z]; }
function sideY(u, z) { const h = topZ(u), b = botZ(u), c = (b + h) / 2, hh = (h - b) / 2, s = Math.min(1, Math.abs((z - c) / hh)), n = z >= c ? NT : NB;
  return halfW(u) * Math.pow(Math.max(0, 1 - Math.pow(s, n)), 1 / NT) * tumble(z, h); }
function topAt(u, y) { const h = topZ(u), b = botZ(u), c = (b + h) / 2, hh = (h - b) / 2, w = halfW(u) * tumble(h - .02, h), s = Math.min(1, Math.abs(y) / w);
  return c + hh * Math.pow(Math.max(0, 1 - Math.pow(s, NT)), 1 / NT); }
const uFront = z => 1.0 + (z - 1.5) / .72 * .5;   // montant avant (A) de la vitre de porte
const inSideWin = (u, z) => z > 1.53 && z < 2.19 && u > uFront(z) + .03 && u < 2.08;
const inWS = (u, y) => u > .995 && u < 1.54 && Math.abs(y) < halfW(u) * .86;

// repère cabine → repère camion : x = CAB_X + (CL - u), y = z, z = y latéral
const CAB_X = 5.52;
const toTruck = (u, y, z) => V(CAB_X + CL - u, z, y);

function surfacePatch(fn, u0, u1, a0, a1, nu, nv, off) { // fn(u,a) -> Vector3 (repère camion) ; décalée le long de la normale
  const pos = [], idx = [], e = 1e-3;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = u0 + (u1 - u0) * i / nu, A0 = typeof a0 === 'function' ? a0(u) : a0, A1 = typeof a1 === 'function' ? a1(u) : a1, a = A0 + (A1 - A0) * j / nv;
    const p = fn(u, a), pu = fn(u + e, a).sub(fn(u - e, a)), pa = fn(u, a + e).sub(fn(u, a - e)); const n = new THREE.Vector3().crossVectors(pu, pa).normalize();
    const out = p.clone().sub(V(CAB_X + CL / 2, 1.3, 0)); if (n.dot(out) < 0) n.negate(); p.addScaledVector(n, off); pos.push(p.x, p.y, p.z); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // orientation : normales vers l'extérieur
  const nrm = g.attributes.normal, p0 = V(pos[0], pos[1], pos[2]), c = V(CAB_X + CL / 2, 1.3, 0); if (V(nrm.getX(0), nrm.getY(0), nrm.getZ(0)).dot(p0.sub(c)) < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k]; idx[k] = idx[k + 1]; idx[k + 1] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  return g; }
const sideFn = s => (u, z) => toTruck(u, s * sideY(u, z), z);
const topFn = (u, y) => toTruck(u, y, topAt(u, y));

export function buildSprinter(o = {}) {
  const glow = o.glow || (() => new THREE.Object3D());
  const root = new THREE.Group(), R = { root, wheels: [], beacons: [], revMats: [], workMats: [] };
  // matériaux
  const paint = o.paint || new THREE.MeshPhysicalMaterial({ color: '#f1f0ea', roughness: .34, metalness: .08, clearcoat: 1, clearcoatRoughness: .07 });
  const paintFront = paint, paintRear = paint.clone();
  const plastic = new THREE.MeshStandardMaterial({ color: '#1a1b1d', roughness: .62, metalness: .05 });
  const gloss = new THREE.MeshStandardMaterial({ color: '#0c0d0e', roughness: .25, metalness: .3 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#dfe3e7', roughness: .14, metalness: 1 });
  const steel = new THREE.MeshStandardMaterial({ color: '#9aa1a8', roughness: .4, metalness: .85 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#0e0e0e', roughness: .9 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#0d1419', roughness: .04, metalness: .3, transparent: true, opacity: .55, side: THREE.DoubleSide, envMapIntensity: 2.4, depthWrite: false });
  const glassWS = glass.clone(); glassWS.opacity = .2;
  const lensM = new THREE.MeshPhysicalMaterial({ color: '#b9c2ca', roughness: .12, metalness: .95, clearcoat: 1, envMapIntensity: 2.4 });
  const amberM = () => new THREE.MeshStandardMaterial({ color: '#4a2400', emissive: '#ff8a00', emissiveIntensity: 0 });
  R.materials = { paint, paintFront, paintRear, plastic, glass, glassWS };
  const add = (m, parent = root) => { parent.add(m); return m; };

  // ---------- cabine (loft) : deux maillages (avant = capot/ailes, arrière = habitacle) ----------
  const NU = 150, NTt = 72, us = [];
  for (let i = 0; i <= NU; i++) { const k = i / NU; us.push(CL * (k < .5 ? .5 * Math.pow(2 * k, 1.6) : 1 - .5 * Math.pow(2 - 2 * k, 1.1))); }
  const pos = [], idxF = [], idxR = [];
  us.forEach(u => { for (let j = 0; j < NTt; j++) { const t = j / NTt * Math.PI * 2, [y, z] = sect(u, t), p = toTruck(u, y, z); pos.push(p.x, p.y, p.z); } });
  for (let i = 0; i < NU; i++) for (let j = 0; j < NTt; j++) { const a = i * NTt + j, b = (i + 1) * NTt + j, a1 = i * NTt + (j + 1) % NTt, b1 = (i + 1) * NTt + (j + 1) % NTt;
    const um = (us[i] + us[i + 1]) / 2, tm = (j + .5) / NTt * Math.PI * 2, [ym, zm] = sect(um, tm);
    const lateral = Math.abs(Math.cos(tm)) > .25 && Math.abs(Math.sin(tm)) < .97;
    if ((lateral && inSideWin(um, zm) && Math.abs(ym) > .7) || (inWS(um, ym) && zm > topAt(um, ym) - .05 && zm > 1.5)) continue;   // trous des vitres (cachés sous les joints)
    (um < .985 ? idxF : idxR).push(a, a1, b, b, a1, b1); }
  // bouchons avant et arrière
  const capBase = pos.length / 3; { const u = CL, p = toTruck(u, 0, (topZ(u) + botZ(u)) / 2); pos.push(p.x, p.y, p.z); }
  for (let j = 0; j < NTt; j++) idxR.push(capBase, NU * NTt + (j + 1) % NTt, NU * NTt + j);
  const capF = pos.length / 3; { const p = toTruck(0, 0, (topZ(0) + botZ(0)) / 2); pos.push(p.x, p.y, p.z); }
  for (let j = 0; j < NTt; j++) idxF.push(capF, j, (j + 1) % NTt);
  const cabG = new THREE.BufferGeometry(); cabG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const gF = cabG.clone(); gF.setIndex(idxF); gF.computeVertexNormals(); const gR = cabG.clone(); gR.setIndex(idxR); gR.computeVertexNormals();
  // le loft est construit à l'envers ? on vérifie l'orientation avec un point du toit
  const fix = g => { const n = g.attributes.normal, ix = g.index.array; let k = 0; for (; k < ix.length; k += 3) { const vi = ix[k]; if (g.attributes.position.getY(vi) > 2.3) break; }
    const vi = ix[k]; if (n.getY(vi) < 0) { for (let q = 0; q < ix.length; q += 3) { const t = ix[q]; ix[q] = ix[q + 1]; ix[q + 1] = t; } g.index.needsUpdate = true; g.computeVertexNormals(); } };
  fix(gR); { const ix = gF.index.array; const n0 = gF.attributes.normal; let vi = -1; for (let k = 0; k < ix.length; k++) if (gF.attributes.position.getY(ix[k]) > 1.25 && Math.abs(gF.attributes.position.getZ(ix[k])) < .2) { vi = ix[k]; break; }
    if (vi >= 0 && n0.getY(vi) < 0) { for (let q = 0; q < ix.length; q += 3) { const t = ix[q]; ix[q] = ix[q + 1]; ix[q + 1] = t; } gF.index.needsUpdate = true; gF.computeVertexNormals(); } }
  R.cabFront = add(new THREE.Mesh(gF, paintFront)); R.cabRear = add(new THREE.Group()); R.cabRear.add(new THREE.Mesh(gR, paintRear));
  { const gi = gR.clone(), p = gi.attributes.position, c = V(CAB_X + CL * .45, 1.35, 0); for (let i = 0; i < p.count; i++) { p.setXYZ(i, c.x + (p.getX(i) - c.x) * .975, c.y + (p.getY(i) - c.y) * .965, p.getZ(i) * .95); } gi.computeVertexNormals();
    R.cabRear.add(new THREE.Mesh(gi, new THREE.MeshStandardMaterial({ color: '#141619', roughness: .9, side: THREE.DoubleSide })));
    for (const z of [-.45, .1, .5]) { const sb = new THREE.Mesh(new THREE.BoxGeometry(.14, .62, z === .1 ? .4 : .5), new THREE.MeshStandardMaterial({ color: '#202327', roughness: .85 })); sb.position.set(CAB_X + .38, 1.55, z); sb.rotation.z = .12; R.cabRear.add(sb); } }
  // passage de roue intérieur (noir) + élargisseur
  const liner = add(new THREE.Mesh(new THREE.CylinderGeometry(RW - .01, RW - .01, 1.96, 28, 1, true, 0, Math.PI), plastic)); liner.rotation.x = Math.PI / 2; liner.rotation.y = Math.PI / 2; liner.position.set(CAB_X + CL - UW, WZ, 0); liner.material = new THREE.MeshStandardMaterial({ color: '#0d0d0d', roughness: .9, side: THREE.DoubleSide });
  for (const s of [1, -1]) { const fl = add(new THREE.Mesh(new THREE.TorusGeometry(RW + .02, .035, 8, 32, Math.PI), plastic)); fl.position.set(CAB_X + CL - UW, WZ, s * (sideY(UW, .75) + .005)); fl.scale.z = .6; }

  // ---------- vitres et joints ----------
  const wsFrame = surfacePatch(topFn, .975, 1.565, u => -halfW(u) * .93, u => halfW(u) * .93, 40, 24, .004); add(new THREE.Mesh(wsFrame, gloss));
  R.windshield = add(new THREE.Mesh(surfacePatch(topFn, .995, 1.545, u => -halfW(u) * .875, u => halfW(u) * .875, 40, 24, .009), glassWS));
  R.wsPatch = (mat, off = .013) => add(new THREE.Mesh(surfacePatch(topFn, 1.0, 1.54, u => -halfW(u) * .87, u => halfW(u) * .87, 30, 18, off), mat));
  for (const s of [1, -1]) {
    add(new THREE.Mesh(surfacePatch((u, z) => sideFn(s)(Math.max(u, uFront(z) - .01), z), 1.0, 2.11, 1.51, 2.215, 30, 12, .004), gloss)); // joint (bande noire autour)
    add(new THREE.Mesh(surfacePatch((u, z) => sideFn(s)(Math.max(u, uFront(z) + .035), z), 1.0, 2.075, 1.545, 2.18, 30, 12, .009), glass));
    const dv = add(new THREE.Mesh(surfacePatch(sideFn(s), 1.29, 1.32, 1.53, 2.19, 2, 8, .011), gloss));
    // bandeau noir bas de porte + bas de cabine arrière
    add(new THREE.Mesh(surfacePatch(sideFn(s), 1.27, CL - .01, .45, .66, 24, 4, .006), plastic));
    // joint de porte, poignée, clignotant latéral
    add(new THREE.Mesh(surfacePatch(sideFn(s), 1.0, 1.012, .66, 1.5, 1, 6, .006), gloss));
    add(new THREE.Mesh(surfacePatch(sideFn(s), 2.12, 2.132, .66, 2.2, 1, 10, .006), gloss));
    const hd = add(new THREE.Mesh(new THREE.BoxGeometry(.2, .045, .03), plastic)); const hp = toTruck(1.85, s * (sideY(1.85, 1.33) + .012), 1.33); hd.position.copy(hp);
    const ind = add(new THREE.Mesh(new THREE.BoxGeometry(.08, .035, .015), amberM())); ind.material.emissiveIntensity = .8; ind.position.copy(toTruck(.52, s * (sideY(.52, .98) + .008), .98));
    // grands rétroviseurs sur bras
    const mp = toTruck(1.05, s * (sideY(1.05, 1.62) + .02), 1.62);
    const arm1 = add(new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .3, 8), plastic)); arm1.rotation.x = Math.PI / 2; arm1.position.set(mp.x, mp.y, mp.z + s * .14);
    const arm2 = arm1.clone(); arm2.position.y += .32; add(arm2);
    const mir = add(new THREE.Mesh(new THREE.BoxGeometry(.09, .46, .2), plastic)); mir.position.set(mp.x - .02, mp.y + .16, mp.z + s * .3); mir.geometry.translate(0, 0, 0);
    const mg = add(new THREE.Mesh(new THREE.BoxGeometry(.01, .4, .16), chrome)); mg.position.set(mir.position.x - .05, mir.position.y, mir.position.z);
  }
  // grilles d'aération du capot (2 de chaque côté du centre)
  for (const s of [1, -1]) add(new THREE.Mesh(surfacePatch(topFn, .74, .86, s > 0 ? .2 : -.62, s > 0 ? .62 : -.2, 6, 10, .004), plastic));
  // essuie-glaces
  for (const z of [-.38, .3]) { const w = add(new THREE.Mesh(new THREE.BoxGeometry(.025, .02, .62), plastic)); const p = toTruck(1.0, z, topAt(1.0, z) + .03); w.position.copy(p); w.rotation.y = .12; }

  // ---------- face avant : phares en goutte, calandre à lamelles, badge ZZR, pare-chocs ----------
  for (const s of [1, -1]) { const lo = u => .89 + .13 * Math.pow(u / .46, 1.2), hi = u => Math.max(lo(u) + .03, 1.185 - .11 * Math.pow(u / .46, .8));
    add(new THREE.Mesh(surfacePatch((u, z) => sideFn(s)(u, z), .006, .475, u => lo(u) - .022, u => hi(u) + .022, 26, 8, .003), gloss));
    add(new THREE.Mesh(surfacePatch((u, z) => sideFn(s)(u, z), .014, .46, lo, hi, 26, 8, .008), lensM));
    add(new THREE.Mesh(surfacePatch((u, z) => sideFn(s)(u, z), .03, .24, u => lo(u) + .03, u => hi(u) - .03, 12, 4, .011), new THREE.MeshStandardMaterial({ color: '#2a2e33', roughness: .3, metalness: .8 })));
    for (const [u, z, r] of [[.075, 1.04, .06], [.19, 1.06, .05]]) { const p = toTruck(u, s * (sideY(u, z) + .012), z); const d = add(new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff4dc', emissiveIntensity: 2.6 })));
      d.position.copy(p); d.lookAt(p.clone().add(V(1, 0, s * .8))); const g = glow('#fff2cc', 1.6, .85); g.position.copy(p).add(V(.12, 0, s * .06)); add(g); } }
  const gw = .84, gh = .3, gz = .93, grille = new THREE.PlaneGeometry(gw, gh, 24, 1), gp = grille.attributes.position;
  for (let i = 0; i < gp.count; i++) { const y = gp.getX(i), z = gp.getY(i) + gz; const u = .22 * (1 - Math.sqrt(Math.max(0, 1 - Math.pow(y / W0, 2)))); const p = toTruck(u - .012, y, z); gp.setXYZ(i, p.x, p.y, p.z); }
  grille.computeVertexNormals(); const gm = add(new THREE.Mesh(grille, gloss)); gm.material = gloss.clone(); gm.material.side = THREE.DoubleSide;
  for (let k = 0; k < 3; k++) { const z = gz - .09 + k * .09, bar = new THREE.CylinderGeometry(.018, .018, gw - .06, 8); bar.rotateX(Math.PI / 2); const b = add(new THREE.Mesh(bar, chrome)); b.position.copy(toTruck(-.022, 0, z)); }
  const badge = add(new THREE.Mesh(new THREE.CircleGeometry(.085, 32), new THREE.MeshStandardMaterial({ map: badgeTex(), roughness: .25, metalness: .6 }))); badge.position.copy(toTruck(-.035, 0, gz + .005)); badge.rotation.y = Math.PI / 2;
  // pare-chocs noir enveloppant (vue de dessus arrondie, extrudé en hauteur)
  const bs = new THREE.Shape(); const N = 30;
  for (let i = 0; i <= N; i++) { const y = -1.04 + 2.08 * i / N, u = .22 * (1 - Math.sqrt(Math.max(0, 1 - Math.pow(y / 1.04, 2)))) - .05; const p = [CL - u, y]; i ? bs.lineTo(p[0], p[1]) : bs.moveTo(p[0], p[1]); }
  bs.lineTo(CL - .42, 1.0); bs.lineTo(CL - .42, -1.0); bs.closePath();
  const bump = new THREE.ExtrudeGeometry(bs, { depth: .3, bevelEnabled: true, bevelThickness: .04, bevelSize: .04, bevelSegments: 4, curveSegments: 8 }); bump.rotateX(-Math.PI / 2); bump.translate(CAB_X, .33, 0);
  add(new THREE.Mesh(bump, plastic));
  const intake = add(new THREE.Mesh(new THREE.BoxGeometry(.02, .1, 1.1), gloss)); intake.position.set(CAB_X + CL + .055, .47, 0);
  for (const s of [1, -1]) { const fog = add(new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .02, 18), new THREE.MeshStandardMaterial({ color: '#ddd', emissive: '#fff1c8', emissiveIntensity: .6 }))); fog.rotation.z = Math.PI / 2; fog.position.set(CAB_X + CL + .01, .46, s * .74); }
  R.platePos = V(CAB_X + CL + .07, .5, 0);
  // feux de gabarit sur le toit + rampe de gyrophares ZZR
  for (const z of [-.35, 0, .35]) { const m = add(new THREE.Mesh(new THREE.BoxGeometry(.05, .03, .09), amberM())); m.material.emissiveIntensity = 1.2; m.position.copy(toTruck(1.63, z, topAt(1.63, z) + .015)); }
  const barY = topAt(1.95, 0) + .02, barX = CAB_X + CL - 1.95;
  const barBase = add(new THREE.Mesh(new THREE.BoxGeometry(.32, .08, 1.5), plastic)); barBase.position.set(barX, barY + .04, 0);
  for (const s of [1, -1]) { const mat = amberM(); const b = add(new THREE.Mesh(new THREE.BoxGeometry(.26, .11, .56), mat)); b.position.set(barX, barY + .135, s * .38);
    const cov = add(new THREE.Mesh(new THREE.BoxGeometry(.3, .14, .6), new THREE.MeshPhysicalMaterial({ color: '#ff9a20', roughness: .05, transparent: true, opacity: .42, clearcoat: 1, depthWrite: false }))); cov.position.copy(b.position);
    const g = glow('#ff8a00', 3.2, 0); g.position.set(barX, barY + .16, s * .38); add(g); R.beacons.push({ mat, g }); }
  R.beaconPos = V(barX, barY + .45, 0);
  // logos ZZR sur les portes
  if (o.logo) for (const s of [1, -1]) { const u = 1.62, z = 1.05, p = toTruck(u, s * (sideY(u, z) + .008), z); const l = add(new THREE.Mesh(new THREE.PlaneGeometry(.92, .46), o.logo)); l.position.copy(p); l.rotation.y = s > 0 ? 0 : Math.PI; }
  R.seat = V(CAB_X + .62, 1.92, -.45); R.wsBaseX = CAB_X + CL - .985;

  // ---------- châssis, réservoir, protections, roues acier ----------
  for (const z of [.43, -.43]) { const r = add(new THREE.Mesh(new THREE.BoxGeometry(7.0, .2, .1), gloss)); r.position.set(3.85, .62, z); }
  const sub = add(new THREE.Mesh(new THREE.BoxGeometry(5.1, .14, 1.6), plastic)); sub.position.set(2.75, .79, 0);
  const tank = add(new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .9, 20), plastic)); tank.rotation.z = Math.PI / 2; tank.position.set(4.6, .55, -.7);
  for (const s of [1, -1]) { const g = add(new THREE.Mesh(new THREE.BoxGeometry(1.5, .05, .04), steel)); g.position.set(4.3, .55, s * .98); for (const x of [3.7, 4.9]) { const b = add(new THREE.Mesh(new THREE.BoxGeometry(.04, .3, .04), steel)); b.position.set(x, .7, s * .98); } }
  const wheel = (r, w) => { const g = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w * .82, 36, 1, true), rubber); tire.rotation.x = Math.PI / 2; g.add(tire);
    for (const s of [1, -1]) { const sw = new THREE.Mesh(new THREE.TorusGeometry(r * .88, w * .14, 10, 36), rubber); sw.position.z = s * w * .38; g.add(sw);
      const wall = new THREE.Mesh(new THREE.RingGeometry(r * .6, r * .9, 36), rubber); wall.position.z = s * w * .46; if (s < 0) wall.rotation.y = Math.PI; g.add(wall);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(r * .6, 30), steel); disc.position.z = s * w * .42; if (s < 0) disc.rotation.y = Math.PI; g.add(disc);
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, h = new THREE.Mesh(new THREE.CircleGeometry(r * .065, 12), gloss); h.position.set(Math.cos(a) * r * .4, Math.sin(a) * r * .4, s * (w * .42 + .003)); if (s < 0) h.rotation.y = Math.PI; g.add(h); }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * .52, r * .02, 6, 30), steel); ring.position.z = s * w * .43; g.add(ring);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * .17, r * .2, .06, 18), steel); hub.rotation.x = Math.PI / 2; hub.position.z = s * (w * .43 + .02); g.add(hub);
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, n = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, .04, 6), chrome); n.rotation.x = Math.PI / 2; n.position.set(Math.cos(a) * r * .26, Math.sin(a) * r * .26, s * (w * .43 + .035)); g.add(n); } }
    return g; };
  R.frontAxleX = CAB_X + CL - UW; R.rearAxleX = 2.75; R.wheelR = WZ;
  for (const [x, z] of [[R.frontAxleX, .87], [R.frontAxleX, -.87], [R.rearAxleX, .87], [R.rearAxleX, -.87]]) { const w = add(wheel(WZ, .24)); w.position.set(x, WZ, z); R.wheels.push(w); }
  for (const s of [1, -1]) { const mg = add(new THREE.Mesh(new THREE.TorusGeometry(.44, .05, 8, 28, Math.PI), plastic)); mg.position.set(R.rearAxleX, WZ + .02, s * .87); mg.scale.z = 1.4;
    const flap = add(new THREE.Mesh(new THREE.BoxGeometry(.02, .36, .3), rubber)); flap.position.set(R.rearAxleX - .5, .4, s * .87); }
  // arrière du châssis : feux, recul, barre anti-encastrement
  for (const s of [1, -1]) { const tl = add(new THREE.Mesh(new THREE.BoxGeometry(.06, .13, .3), new THREE.MeshStandardMaterial({ color: '#400', emissive: '#ff2020', emissiveIntensity: 1.6 }))); tl.position.set(.32, .7, s * .78);
    const rm = new THREE.MeshStandardMaterial({ color: '#333', emissive: '#ffffff', emissiveIntensity: 0 }); const r = add(new THREE.Mesh(new THREE.BoxGeometry(.06, .08, .12), rm)); r.position.set(.32, .55, s * .78); R.revMats.push(rm);
    const tg = glow('#ff2020', 1.3, .7); tg.position.set(.22, .7, s * .78); add(tg); }
  const under = add(new THREE.Mesh(new THREE.BoxGeometry(.08, .1, 1.9), steel)); under.position.set(.36, .4, 0);

  // ---------- plateau alu strié (bascule autour de l'avant) ----------
  const PIV = V(CAB_X - .02, .9, 0), BL = 5.25, BW = 2.1; R.pivot = PIV; R.bedLen = BL;
  const bedPivot = add(new THREE.Group()); bedPivot.position.copy(PIV); const bed = new THREE.Group(); bedPivot.add(bed); R.bedPivot = bedPivot; R.bed = bed;
  const ct = checkerTex(); ct.repeat.set(BL * 2.2, BW * 2.2);
  const deckM = new THREE.MeshStandardMaterial({ map: ct, roughness: .38, metalness: .85, color: '#e8eaec' });
  // profil du plateau (vue de côté) : partie plate + queue de castor inclinée à l'arrière
  const tail = 1.05, drop = .13, dk = new THREE.Shape(); dk.moveTo(0, 0); dk.lineTo(0, .13); dk.lineTo(-(BL - tail), .13); dk.lineTo(-BL, .13 - drop); dk.lineTo(-BL, .03 - drop); dk.lineTo(-(BL - tail), 0); dk.closePath();
  const deckG = new THREE.ExtrudeGeometry(dk, { depth: BW, bevelEnabled: true, bevelThickness: .01, bevelSize: .01, bevelSegments: 1 }); deckG.translate(0, 0, -BW / 2);
  { const p = deckG.attributes.position, uv = deckG.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2.4, p.getZ(i) / 2.4); }
  bed.add(new THREE.Mesh(deckG, deckM)); R.deckTop = .13;
  // bords : profilé noir + bande jaune réfléchissante + feux latéraux orange
  for (const s of [1, -1]) { const edge = new THREE.Shape(); edge.moveTo(0, .02); edge.lineTo(0, .17); edge.lineTo(-(BL - tail), .17); edge.lineTo(-BL, .17 - drop); edge.lineTo(-BL, .02 - drop); edge.lineTo(-(BL - tail), .02); edge.closePath();
    const eg = new THREE.ExtrudeGeometry(edge, { depth: .05, bevelEnabled: false }); eg.translate(0, 0, s > 0 ? BW / 2 : -BW / 2 - .05); bed.add(new THREE.Mesh(eg, plastic));
    const strip = new THREE.Shape(); strip.moveTo(0, .1); strip.lineTo(0, .155); strip.lineTo(-(BL - tail), .155); strip.lineTo(-BL, .155 - drop); strip.lineTo(-BL, .1 - drop); strip.lineTo(-(BL - tail), .1); strip.closePath();
    const sg = new THREE.ShapeGeometry(strip); sg.translate(0, 0, s * (BW / 2 + .052)); const sm = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: '#e8ec7a', emissive: '#8a8f20', emissiveIntensity: .35, roughness: .3, side: THREE.DoubleSide })); bed.add(sm);
    for (let k = 0; k < 5; k++) { const x = -.5 - k * (BL - 1.4) / 4; const m = amberM(); m.emissiveIntensity = 2.2; const l = new THREE.Mesh(new THREE.BoxGeometry(.07, .04, .02), m); l.position.set(x, -.02, s * (BW / 2 + .03)); bed.add(l); } }
  // rampes arrière + chevrons
  const chev = new THREE.Mesh(new THREE.PlaneGeometry(BW, .1), new THREE.MeshStandardMaterial({ map: chevronTex(), roughness: .4 })); chev.position.set(-BL - .012, .03 - drop + .05, 0); chev.rotation.y = -Math.PI / 2; bed.add(chev);
  // ridelle avant (noire, barreaux) + treuil
  const post = (x, z, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.07, h, .07), gloss); m.position.set(x, .13 + h / 2, z); bed.add(m); };
  post(-.05, .98, 1.15); post(-.05, -.98, 1.15); const topb = new THREE.Mesh(new THREE.BoxGeometry(.08, .08, 2.04), gloss); topb.position.set(-.05, 1.28, 0); bed.add(topb);
  for (let k = 0; k < 7; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.03, 1.1, .03), gloss); b.position.set(-.05, .7, -.75 + k * .25); bed.add(b); }
  const winch = new THREE.Group(); winch.position.set(-.32, .3, 0); bed.add(winch);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .42, 20), steel); drum.rotation.x = Math.PI / 2; winch.add(drum);
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .3, 18), gloss); motor.rotation.x = Math.PI / 2; motor.position.z = .36; winch.add(motor);
  for (const z of [.23, -.23]) { const pl = new THREE.Mesh(new THREE.BoxGeometry(.32, .3, .03), gloss); pl.position.z = z; winch.add(pl); }
  R.winchLocal = V(-.32, .3, 0);
  for (const s of [1, -1]) { const wl = new THREE.MeshStandardMaterial({ color: '#ddd', emissive: '#fff4dc', emissiveIntensity: 0 }); const w = new THREE.Mesh(new THREE.BoxGeometry(.06, .08, .14), wl); w.position.set(-.02, 1.36, s * .75); bed.add(w); R.workMats.push(wl); }
  return R;
}
