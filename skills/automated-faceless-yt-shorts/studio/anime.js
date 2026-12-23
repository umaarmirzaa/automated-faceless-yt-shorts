// Shared helpers for anime-style shorts: meshes, hidden-by-default props, camera framing by shot size,
// character add-ons (horns, flames, capes, numbers), particles, and the run() wrapper. kit.js is not changed.
import * as K from './kit.js';
export { K };
const { THREE, scene, put, cam, run, setLook, lerp, clamp, ease } = K;

K.POSTFX.threshold = 2.4; // lower than this and the glints in glossy hair glow into white blocks

export const hsh = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
export const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, ...o });
export const GM = (c, k = 1.4) => M(c, { emissive: c, emissiveIntensity: k });
export const BM = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });
const add = (geo, m, x, y, z, parent) => { const o = new THREE.Mesh(geo, typeof m === 'string' ? M(m) : m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
export const bx = (w, h, d, m, x = 0, y = 0, z = 0, p = scene) => { const o = add(K.BOX, m, x, y, z, p); o.scale.set(w, h, d); return o; };
export const rbx = (w, h, d, m, x = 0, y = 0, z = 0, p = scene, r = 0.12) => add(K.rgeo(w, h, d, r), m, x, y, z, p);
export const sph = (r, m, x = 0, y = 0, z = 0, p = scene) => add(new THREE.SphereGeometry(r, 20, 14), m, x, y, z, p);
export const cyl = (rt, rb, h, m, x = 0, y = 0, z = 0, p = scene, n = 18) => add(new THREE.CylinderGeometry(rt, rb, h, n), m, x, y, z, p);
export const cone = (r, h, m, x = 0, y = 0, z = 0, p = scene, n = 14) => add(new THREE.ConeGeometry(r, h, n), m, x, y, z, p);
export const grp = (x = 0, y = 0, z = 0, p = scene) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
export const plane = (w, h, m, x = 0, y = 0, z = 0, p = scene) => add(new THREE.PlaneGeometry(w, h), m, x, y, z, p);
export const textPlane = (text, w, h, bg, fg, p = scene, px = 512) => plane(w, h, new THREE.MeshBasicMaterial({ map: K.signTex(text, bg, fg, px, Math.round(px * h / w)), transparent: true }), 0, 0, 0, p);

// props that only show in the shots that call show(); everything registered here is hidden at the start of every frame
const DYN = [];
export const dyn = o => { DYN.push(o); o.visible = false; return o; };
export const show = (o, x, y, z, ry = 0, s = 1) => { o.visible = true; if (x != null) o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.setScalar(s); return o; };

// ---------- camera ----------
// [visible height in units, look height on a scale-1 person, fov]. Width of the picture = 0.5625 x height.
const FRAME = { ecu: [2.5, 4.62, 28], face: [4.3, 4.3, 30], bust: [6.2, 4.0, 32], waist: [8.4, 3.7, 34], full: [11.5, 3.1, 36], wide: [17, 3.4, 44], vast: [26, 4.5, 50] };
// on(u, [x, z], 'face', { az }) : az = direction from the subject to the camera, 0 = +z, PI/2 = +x. push = end distance as a share of the start.
export function on(u, at, kind, { az = 0, el = 0.04, push = 0.9, s = 1, y = 0, w = 0, t = 0, dy = null, az1 = null } = {}) {
  const [H0, ly, fov] = FRAME[kind]; const H = Math.max(H0 * (H0 < 9 ? s : Math.max(s, 0.85)), w / 0.5625);
  const d = H / (2 * Math.tan(fov * Math.PI / 360)), look = [at[0], y + (dy ?? ly * s), at[1]], a = az1 == null ? az : lerp(az, az1, ease(u));
  const pos = k => [look[0] + d * k * Math.sin(a) * Math.cos(el), look[1] + d * k * Math.sin(el), look[2] + d * k * Math.cos(a) * Math.cos(el)];
  cam(az1 == null ? u : ease(u), pos(1), pos(push), look, look, fov, undefined, t);
}

// ---------- character add-ons (attach once; toggle in the stage) ----------
export function shirt(a, front, back = front) { const t = a.root.children[0], side = Array.isArray(t.material) ? t.material[0] : t.material; t.material = [side, side, side, side, front, back]; }
export function numberTex(num, base, ink, stripes = null) {
  return K.ctex(256, 256, g => { g.fillStyle = base; g.fillRect(0, 0, 256, 256); if (stripes) { g.fillStyle = stripes; for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 32, 256); }
    g.font = '900 150px Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 16; g.strokeStyle = stripes ? '#14233f' : base; g.strokeText(num, 128, 140); g.fillStyle = ink; g.fillText(num, 128, 140); });
}
export function cape(a, color) { const g = grp(0, 3.9, -0.62, a.root); const c = rbx(2.2, 3.1, 0.14, color, 0, -1.5, 0, g, 0.07); g.userData.mesh = c; return g; }
export function emblem(a, color = '#ffe14a') { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.2 : 0.46, an = Math.PI / 2 + i * Math.PI / 5; s[i ? 'lineTo' : 'moveTo'](Math.cos(an) * r, Math.sin(an) * r); }
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false }), GM(color, 0.6)); m.position.set(0, 3.15, 0.5); a.root.add(m); return m; }
export function flame(parent = scene) { // a little cartoon flame; animate with flick(f, t)
  const g = grp(0, 0, 0, parent); const o = sph(0.42, GM('#ff5a0a', 1.15), 0, 0, 0, g); o.scale.y = 1.1; const tip = cone(0.34, 0.8, GM('#ff7a10', 1.15), 0, 0.58, 0, g); const core = sph(0.22, GM('#ffd23a', 1.3), 0, -0.06, 0.28, g);
  g.userData = { tip, core }; return g;
}
export const flick = (f, t, s = 1) => { f.visible = true; f.scale.set(s * (1 + 0.08 * Math.sin(t * 17)), s * (1 + 0.16 * Math.sin(t * 23 + 1)), s); f.userData.tip.rotation.z = 0.16 * Math.sin(t * 13); };

// Soft studio reflections for glass, metal, water and glossy paint, which look flat with nothing to reflect.
// room = colour of the surroundings; each panel is [x, y, z, width, height, brightness] and faces the centre. Keep brightness under the glow threshold (2.4).
export function studioEnv({ room = '#20242c', panels = [[-6, 5, 4, 5, 7, 2.2], [6, 3, 3, 3, 7, 1.4], [0, 9, 0, 9, 9, 1.8]] } = {}) {
  const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(K.renderer); s.background = new THREE.Color(room);
  for (const [x, y, z, w, h, k] of panels) { const p = plane(w, h, new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide }), x, y, z, s); p.lookAt(0, 0, 0); }
  return scene.environment = pm.fromScene(s, 0.03).texture;
}

// ---------- particles: rain, snow, petals, leaves, confetti around a centre ----------
export function particles(n, size, mats) {
  const g = grp(); const list = Array.from({ length: n }, (_, i) => bx(size[0], size[1], size[2], mats[i % mats.length], 0, 0, 0, g)); list.forEach(o => o.castShadow = o.receiveShadow = false);
  g.userData.list = list; return dyn(g);
}
export function fall(p, t, c, { r = 14, h = 14, speed = 8, drift = 0, spin = 0, floor = 0.1 } = {}) {
  p.visible = true; const cp = K.camera.position;
  p.userData.list.forEach((o, i) => { const y = h - ((t * speed * (0.7 + 0.6 * hsh(i, 3)) + hsh(i, 2) * h) % h);
    o.position.set(c[0] + (hsh(i, 1) - 0.5) * 2 * r + drift * Math.sin(t * 2 + i), floor + y, c[1] + (hsh(i, 4) - 0.5) * 2 * r);
    if (spin) o.rotation.set(t * spin * hsh(i, 5) * 3, i, t * spin * hsh(i, 6) * 3);
    o.visible = o.position.distanceTo(cp) > 4.5; }); // nothing sticks to the lens
}

// ---------- looks ----------
Object.assign(K.LOOKS, {
  rain: { top: '#2a3550', mid: '#53627f', bot: '#8a97ad', fog: '#5d6a82', hs: '#b9c8e8', hg: '#39424f', hemi: 1.25, sunC: '#c4d4ff', sun: 1.7, exp: 1.08, glow: 0.5 },
  storm: { top: '#1c1030', mid: '#4a2f66', bot: '#8a6a9a', fog: '#47345c', hs: '#c3aef0', hg: '#2e2640', hemi: 1.25, sunC: '#cdb4ff', sun: 1.8, exp: 1.08, glow: 0.5 },
  gold: { top: '#5a9ae0', mid: '#ffd69a', bot: '#ffeccb', fog: '#ffe2b8', hs: '#fff0d8', hg: '#7a7a4c', hemi: 1.05, sunC: '#ffd08a', sun: 3.3, exp: 1.1, glow: 0 },
  flat: { top: '#8b929e', mid: '#aab0ba', bot: '#c6cad1', fog: '#b4b9c2', hs: '#dde2ea', hg: '#6a6e72', hemi: 1.15, sunC: '#e8ecf4', sun: 1.4, exp: 1.0, glow: 0 },
  autumn: { top: '#6a8ac0', mid: '#f0b878', bot: '#ffdcb0', fog: '#eec090', hs: '#ffd8b0', hg: '#7a5a3a', hemi: 1.0, sunC: '#ffb066', sun: 3.0, exp: 1.08, glow: 0 },
});

// ---------- run ----------
const fill = new THREE.DirectionalLight('#ffe9d6', 0); scene.add(fill, fill.target); // follows the camera so faces are never backlit
// opts: look(k) -> LOOKS key; fillAt(k) -> fill intensity; exposure(k) -> override; hl = caption colours; reset(t, k, s)
export function finish(S, { look = () => 'day', fillAt = () => 0.5, exposure = () => null, hl = {}, reset } = {}) {
  for (let k = 1; k < S.length; k++) { const d = S[k]; if (!d) continue; const c0 = d.cam;
    d.cam = (s, u, t) => { c0(s, u, t); if (d.whip) K.whip(s, d.whip); if (d.roll) K.roll(d.roll);
      if (d.shake) { const q = clamp(1 - (s - d.shake) / 0.35) * (s > d.shake ? 1 : 0); K.camera.position.x += Math.sin(s * 90) * 0.35 * q; K.camera.position.y += Math.cos(s * 77) * 0.25 * q; }
      fill.position.copy(K.camera.position); fill.position.y += 3; fill.target.position.copy(K.LAST_LOOK); }; }
  run(S, {
    caps2: { group: 3, top: 1330, size: 78, hl },
    reset: (t, k, s) => {
      const L = look(k); setLook(L, L, 0); DYN.forEach(o => o.visible = false);
      const night = L === 'night'; K.WINDOW_MATS.forEach(m => m.color.set(night ? '#2b3560' : L === 'rain' ? '#7d8aa6' : '#ffffff'));
      const e = exposure(k); if (e != null) K.renderer.toneMappingExposure = e;
      fill.intensity = fillAt(k, s); reset?.(t, k, s);
    },
  });
}
