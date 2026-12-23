// The kit: the shared world every short is built from (town, river, bridge, interiors, avatars, bus, crowds,
// camera, looks, frame loop and checks). A short (sNN.js) adds its cast and shots and calls run(S).
// Everything on screen is a pure function of time t: window.renderAt(t) draws one frame.
import * as THREE from './vendor/three.module.min.js';
export { THREE };

const TL = window.TIMELINE;
export const W = 1080, H = 1920;
const PX = +(new URLSearchParams(location.search).get('px') ?? 1); // SCALE=2 node render.mjs ... draws at 2160 x 3840 (4K)
export const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W * PX, H * PX, false); renderer.domElement.style.cssText = `width:${W}px;height:${H}px`;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('stage').appendChild(renderer.domElement);

export const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#d4efff', 160, 560);
export const camera = new THREE.PerspectiveCamera(50, W / H, 0.05, 2000);

// ---------- post-processing (on by default). Off only with index.html?s=NN&post=0 (POST=0 node render.mjs ...) ----------
// bloom on things brighter than POSTFX.threshold (linear HDR, before tone mapping) + depth of field focused on LAST_LOOK.
// A shot can set def.post = { dof: false | { aperture, maxblur, focus }, bloom: { strength, radius, threshold } } to override.
export const POST = new URLSearchParams(location.search).get('post') !== '0';
export const POSTFX = { strength: 0.5, radius: 0.55, threshold: 1.6, aperture: 0.0002, maxblur: 0.008 }; // a short may change these before run()
let composer = null, bokeh = null, bloom = null;
if (POST) {
  const P = './vendor/jsm/postprocessing/';
  const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { BokehPass }, { OutputPass }] = await Promise.all(
    ['EffectComposer', 'RenderPass', 'UnrealBloomPass', 'BokehPass', 'OutputPass'].map(n => import(P + n + '.js')));
  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W * PX, H * PX, { type: THREE.HalfFloatType, samples: 4 })); // multisampled: edges stay smooth
  composer.addPass(new RenderPass(scene, camera));
  bokeh = new BokehPass(scene, camera, { focus: 10, aperture: POSTFX.aperture, maxblur: POSTFX.maxblur });
  const bokehRender = bokeh.render.bind(bokeh); // its depth pass would paint the sky texture into the depth map; hide the sky for it
  bokeh.render = (...a) => { const bg = scene.background; scene.background = null; bokehRender(...a); scene.background = bg; };
  composer.addPass(bokeh);
  bloom = new UnrealBloomPass(new THREE.Vector2(W, H), POSTFX.strength, POSTFX.radius, POSTFX.threshold); composer.addPass(bloom);
  bloom.setSize(W, H); // the glow keeps its size at any SCALE
  composer.addPass(new OutputPass()); // tone mapping + sRGB, which the renderer skips when drawing into a render target
}
function drawFrame(def) {
  if (!composer) return renderer.render(scene, camera);
  const p = def?.post ?? {}, d = p.dof === false ? null : { ...POSTFX, ...p.dof }, b = { ...POSTFX, ...p.bloom };
  bokeh.enabled = !!d;
  if (d) { bokeh.uniforms.focus.value = d.focus ?? camera.position.distanceTo(LAST_LOOK); bokeh.uniforms.aperture.value = d.aperture; bokeh.uniforms.maxblur.value = d.maxblur; }
  bloom.strength = b.strength; bloom.radius = b.radius; bloom.threshold = b.threshold;
  composer.render();
}
export const sky = new THREE.HemisphereLight('#dcefff', '#7a8f5c', 1.05); scene.add(sky);
export const sunLight = new THREE.DirectionalLight('#fff0d4', 3.7);
// side light, ~40 deg up: shadows fall north-east, across the frame instead of hiding behind things.
// The rule shadows use the same direction (SHADOW_DIR), so the world and the rule agree.
export const SUN = new THREE.Vector3(-0.766, 0.84, -0.643).normalize();
sunLight.castShadow = true; sunLight.shadow.mapSize.set(4096, 4096); sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.05;
scene.add(sunLight, sunLight.target);
export function fitSun(target, dist) { // shadow box follows whatever the camera is looking at
  const r = Math.min(160, Math.max(25, dist * 0.9)), c = sunLight.shadow.camera;
  c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 1; c.far = 600; c.updateProjectionMatrix();
  sunLight.target.position.copy(target); sunLight.position.copy(target).addScaledVector(SUN, 250);
}

// ---------- helpers ----------
export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const rnd = mulberry(7);
export const pick = a => a[Math.floor(rnd() * a.length)];
export const lerp = (a, b, u) => a + (b - a) * u;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = u => 0.5 - 0.5 * Math.cos(Math.PI * clamp(u));
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const MATS = {};
export const mat = c => MATS[c] ??= new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0 }); // Roblox smooth plastic
export const BOX = new THREE.BoxGeometry(1, 1, 1);
export function box(w, h, d, m, x = 0, y = 0, z = 0, parent = scene) {
  const o = new THREE.Mesh(BOX, typeof m === 'string' ? mat(m) : m);
  o.scale.set(w, h, d); o.position.set(x, y, z); parent.add(o); return o;
}

// ---------- rounded ("bevelled") boxes: every body part has soft edges  ----------
const RG = new Map();
export function rgeo(w, h, d, r = 0.16, N = 12) {
  r = Math.min(r, Math.min(w, h, d) / 2 - 0.001);
  const k = [w, h, d, r].join(); if (RG.has(k)) return RG.get(k);
  const g = new THREE.BoxGeometry(w, h, d, N, N, N), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3();
  const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); c.set(Math.max(-hx, Math.min(hx, v.x)), Math.max(-hy, Math.min(hy, v.y)), Math.max(-hz, Math.min(hz, v.z))); q.copy(v).sub(c);
    if (q.lengthSq() > 1e-9) { q.normalize(); v.copy(c).addScaledVector(q, r); p.setXYZ(i, v.x, v.y, v.z); n.setXYZ(i, q.x, q.y, q.z); }
  }
  RG.set(k, g); return g;
}
export function rb(w, h, d, m, x = 0, y = 0, z = 0, parent = scene, r = 0.16) {
  const o = new THREE.Mesh(rgeo(w, h, d, r), typeof m === 'string' ? mat(m) : m); o.position.set(x, y, z); parent.add(o); return o;
}
export function ctex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
export const texMat = (tex, extra = {}) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0, ...extra });

export const SOLIDS = []; // AABBs the camera must never be inside
export const solid = o => { o.updateMatrixWorld(true); SOLIDS.push(new THREE.Box3().setFromObject(o)); return o; };
let town = true;
// Take the town away and start from an empty world: for videos that are not block-character stories (space, science, history, products).
// Call it first in the scene file, before making anything. The sky, the sun, the captions and all the checks keep working.
export function clearWorld() {
  town = false; SOLIDS.length = 0;
  scene.children.filter(o => !o.isHemisphereLight && !o.isDirectionalLight && o.type !== 'Object3D').forEach(o => scene.remove(o)); // plain Object3Ds are the lights' targets
}

// ---------- ground, river, roads ----------
export const RIVER = [78, 102];
export const groundY = (x, z) => (x > RIVER[0] && x < RIVER[1]) ? (x < 81 ? -6.6 : -7) : 0;

export const grassTex = ctex(256, 256, (g, w, h) => {
  g.fillStyle = '#5bab3f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < .5 ? 50 : 140},${130 + rnd() * 70 | 0},50,.22)`; g.fillRect(rnd() * w, rnd() * h, 3, 3); }
}, [80, 120]);
export const grass = texMat(grassTex);
box(478, 10, 1000, grass, (-400 + RIVER[0]) / 2, -5, 0);
box(398, 10, 1000, grass, (RIVER[1] + 500) / 2, -5, 0);
export const stoneTex = ctex(256, 256, (g, w, h) => {
  g.fillStyle = '#9a958c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7c776f'; g.lineWidth = 4;
  for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    for (let x = (y / 32) % 2 ? 0 : 32; x < w; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } }
}, [2, 2]);
export const stone = texMat(stoneTex);
box(0.8, 10, 1000, stone, RIVER[0] + 0.4, -5, 0); box(0.8, 10, 1000, stone, RIVER[1] - 0.4, -5, 0);
box(24, 1, 1000, '#4a5560', 90, -10, 0);
box(3, 0.6, 1000, stone, 79.5, -6.9, 0); // towpath under the bridge, top at y = -6.6
export const waterTex = ctex(256, 256, (g, w, h) => {
  g.fillStyle = '#2f86c9'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(rnd() * w, rnd() * h, 30 + rnd() * 50, 3); }
}, [3, 80]);
export const water = new THREE.Mesh(new THREE.PlaneGeometry(23, 1000), new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.2, metalness: 0 }));
water.rotation.x = -Math.PI / 2; water.position.set(90, -7, 0); scene.add(water);

export const roadTex = (vertical) => ctex(256, 256, (g, w, h) => {
  g.fillStyle = '#3b3f45'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 400; i++) { g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
  g.fillStyle = '#f2c230';
  if (vertical) g.fillRect(w / 2 - 5, 30, 10, h - 60); else g.fillRect(30, h / 2 - 5, w - 60, 10);
});
export const roadX = roadTex(false); roadX.wrapS = THREE.RepeatWrapping;
export const roadZ = roadTex(true); roadZ.wrapT = THREE.RepeatWrapping;
export const roadXM = (len) => { const t = roadX.clone(); t.repeat.set(len / 10, 1); t.needsUpdate = true; return texMat(t); };
box(278, 0.02, 10, roadXM(278), (-200 + 78) / 2, 0.01, 0);
box(198, 0.02, 10, roadXM(198), (102 + 300) / 2, 0.01, 0);
{ const t = roadZ.clone(); t.repeat.set(1, 6.5); t.needsUpdate = true;
  box(10, 0.021, 65, texMat(t), 40, 0.011, 37.5); box(10, 0.021, 65, texMat(t), 40, 0.011, -37.5); }
export const walkTex = ctex(128, 128, (g, w, h) => { g.fillStyle = '#c9c5bd'; g.fillRect(0, 0, w, h); g.strokeStyle = '#aaa59c'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); });
export const walk = (w, d, x, z) => { const t = walkTex.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 3, d / 3); t.needsUpdate = true; box(w, 0.05, d, texMat(t), x, 0.025, z); };
walk(278, 3, -61, 6.5); walk(278, 3, -61, -6.5); walk(198, 3, 201, 6.5); walk(198, 3, 201, -6.5);
walk(3, 152, 33.5, 0); walk(3, 152, 46.5, 0);

// ---------- town ----------
export const roofGeo = (w, d, rh) => {
  const s = new THREE.Shape(); s.moveTo(-d / 2 - 0.4, 0); s.lineTo(d / 2 + 0.4, 0); s.lineTo(0, rh); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w + 0.8, bevelEnabled: false });
  g.translate(0, 0, -(w + 0.8) / 2); g.rotateY(Math.PI / 2); return g;
};
export const HOUSE_COLORS = ['#e8d7b0', '#d9886a', '#9cc2d9', '#f0e6d2', '#b9d48c', '#e7b7c8', '#c7b9e6', '#f2cf7a'];
export const ROOF_COLORS = ['#8b3a2f', '#3c4a63', '#5a3d2b', '#2f5d4a', '#7a2f3f'];
export const HOUSES = []; // every house, so a short can swap one for a set piece (hide g, drop its solid)
export function house(x, z, ry) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  const w = 10 + rnd() * 2, d = 9, h = 6.5 + rnd() * 1.5;
  box(w, h, d, pick(HOUSE_COLORS), 0, h / 2, 0, g);
  const roof = new THREE.Mesh(roofGeo(w, d, 3.6), mat(pick(ROOF_COLORS))); roof.position.y = h; g.add(roof);
  box(2, 3.6, 0.3, '#6b4228', -1.5, 1.8, d / 2 + 0.1, g);
  for (const wx of [2.2, -w / 2 + 1.6]) if (wx > -1 || wx < -3) { box(2, 1.8, 0.25, '#bfe3ff', wx + 0.2, 4, d / 2 + 0.1, g); box(2.4, 0.25, 0.35, '#fff', wx + 0.2, 2.95, d / 2 + 0.12, g); }
  box(2, 1.8, 0.25, '#bfe3ff', 2.4, 1.9 + 0.1, d / 2 + 0.1, g);
  box(1.2, 3, 1.2, '#7b5d4a', w / 3, h + 1.8, -1, g);
  solid(g); HOUSES.push({ g, x, z, ry, box: SOLIDS[SOLIDS.length - 1] });
}
export function removeHouse(h) { h.g.visible = false; SOLIDS.splice(SOLIDS.indexOf(h.box), 1); }
for (let x = -150; x <= 70; x += 15) {
  if (!(x > 28 && x < 52)) house(x + rnd() * 2, 16.5, Math.PI);
  if (!(x > -27 && x < 27) && !(x > -68 && x < -26) && !(x > 28 && x < 52)) house(x + rnd() * 2, -16.5, 0);
}
for (let z = 20; z <= 140; z += 15) { house(25.5, z, Math.PI / 2); house(54.5, z, -Math.PI / 2); }
for (let z = -20; z >= -140; z -= 15) { house(25.5, z, Math.PI / 2); house(54.5, z, -Math.PI / 2); }
for (let z = 35; z <= 120; z += 15) for (const x of [-30, -60, -90, 75, 120, 150]) if (!(x > 70 && x < 105)) house(x + rnd() * 3, z, Math.PI);
for (let x = 110; x <= 220; x += 15) { house(x, 16.5, Math.PI); house(x, -16.5, 0); }

export function tree(x, z, s = 1) {
  solid(box(0.9 * s, 3.2 * s, 0.9 * s, '#6b4a2e', x, 1.6 * s, z));
  solid(box(4 * s, 3.6 * s, 4 * s, pick(['#3f8f3a', '#4c9c3f', '#3a7f36']), x, 4.6 * s, z));
}
for (let x = -145; x <= 70; x += 15) { if (!(x > 28 && x < 52)) { tree(x + 7, 9.6); if (!(x > -27 && x < 27)) tree(x + 7, -9.6); } }
for (let x = 112; x <= 220; x += 15) { tree(x + 7, 9.6); tree(x + 7, -9.6); }
export const LAMP_POS = [];
for (let x = -140; x <= 70; x += 30) for (const z of [5.4, -5.4]) { box(0.3, 7, 0.3, '#2d3138', x, 3.5, z); box(1.6, 0.4, 0.6, '#2d3138', x, 7, z - Math.sign(z) * 0.6); LAMP_POS.push([x, z - Math.sign(z) * 0.6]); }
for (let i = 0; i < 40; i++) { const a = rnd() * Math.PI * 2, r = 330 + rnd() * 120; box(60 + rnd() * 80, 20 + rnd() * 40, 60 + rnd() * 60, pick(['#6fae5a', '#5f9e52', '#7db866']), Math.cos(a) * r, 5, Math.sin(a) * r); }
for (let i = 0; i < 28; i++) { const x = -300 + rnd() * 600, z = -300 + rnd() * 600, y = 110 + rnd() * 40; box(18 + rnd() * 20, 5, 10 + rnd() * 10, '#ffffff', x, y, z); box(10, 4, 8, '#ffffff', x + 8, y + 3, z); }

// town square, podium, school
export const plazaTex = ctex(128, 128, (g, w, h) => { g.fillStyle = '#d8cdb8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#bfb39c'; g.lineWidth = 2; for (let i = 0; i <= w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } }, [10, 9]);
box(40, 0.04, 36, texMat(plazaTex), 0, 0.02, -26);
export const podium = solid(box(8, 1.2, 4, '#7a4f2e', 0, 0.6, -40));
box(8.1, 0.8, 0.1, '#c23b3b', 0, 0.6, -37.95);
box(0.3, 6, 0.3, '#ddd', -4.5, 3, -41); box(0.3, 6, 0.3, '#ddd', 4.5, 3, -41);
export const signTex = (text, bg, fg, w = 512, h = 128) => ctex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `900 ${h * 0.62}px Arial Black, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4); });
box(9, 2, 0.2, texMat(signTex('TOWN HALL', '#2a3d6b', '#fff')), 0, 7, -41);
export const school = solid(box(34, 12, 26, '#b5523b', -47, 6, -27));
box(34.4, 0.8, 26.4, '#8e3e2d', -47, 12.4, -27);
box(12, 2.2, 0.3, texMat(signTex('SCHOOL', '#fff', '#b5523b')), -47, 10, -13.9);
for (let x = -60; x <= -34; x += 5) for (const y of [3.5, 7.5]) if (!(Math.abs(x + 47) < 3 && y < 5)) box(2.6, 2, 0.3, '#bfe3ff', x, y, -13.9);
box(4, 4, 0.3, '#5a3a22', -47, 2, -13.9);

// ---------- bridge (6 deck segments that can fall), flags, bunting ----------
export const crackTex = ctex(256, 256, (g, w, h) => {
  g.drawImage(stoneTex.image, 0, 0, w, h);
  g.strokeStyle = '#2b2622'; g.lineCap = 'round';
  for (let k = 0; k < 7; k++) { let x = rnd() * w, y = rnd() * h; g.lineWidth = 2 + rnd() * 3; g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 7; s++) { x += (rnd() - .5) * 60; y += (rnd() - .2) * 40; g.lineTo(x, y); } g.stroke(); }
});
export const crackM = texMat(crackTex);
export const BUNTING = ['#e74c3c', '#f1c40f', '#3498db', '#2ecc71', '#9b59b6'];
export const triGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.4, 0, 0, 0.4, 0, 0, 0, -0.8, 0], 3));
export const segs = [];
for (let i = 0; i < 6; i++) {
  const g = new THREE.Group(); const x0 = RIVER[0] + 2 + i * 4; g.position.set(x0, -0.6, 0); scene.add(g);
  box(4.02, 1.2, 10, crackM, 0, 0, 0, g);
  for (const z of [-5.25, 5.25]) {
    box(4.02, 1.4, 0.5, stone, 0, 1.3, z, g);
    for (let k = 0; k < 4; k++) { const tri = new THREE.Mesh(triGeo, new THREE.MeshBasicMaterial({ color: BUNTING[(i * 4 + k) % 5], side: THREE.DoubleSide })); tri.position.set(-1.5 + k, 2.5, z); g.add(tri); }
    box(4.02, 0.06, 0.06, '#333', 0, 2.5, z, g);
  }
  segs.push({ g, x0, home: g.position.clone() });
}
export const pillars = [84, 96].map(x => { const p = box(2.4, 8.4, 9, crackM, x, -5.4, 0); return { p, home: p.position.clone() }; });
export const flags = [];
for (const [x, z] of [[76.5, 6.2], [76.5, -6.2], [103.5, 6.2], [103.5, -6.2]]) {
  box(0.25, 9, 0.25, '#ddd', x, 4.5, z);
  const f = box(0.1, 1.8, 3, BUNTING[flags.length % 5], x, 8, z + 1.5); flags.push(f);
}
export const banner = box(0.3, 2.2, 12, texMat(signTex('PARADE DAY', '#e74c3c', '#fff', 640, 128)), 76.5, 7.2, 0);
segs.forEach(s => SOLIDS.push(new THREE.Box3(V(s.x0 - 2, -1.2, -5), V(s.x0 + 2, 0, 5))));
export function bridgeState(fall, t) { // fall: seconds since collapse started (null = intact), shake 0..1
  segs.forEach((s, i) => {
    s.g.position.copy(s.home); s.g.rotation.set(0, 0, 0); s.g.visible = true;
    if (fall === null) return;
    const d = fall - (0.1 + Math.abs(i - 2.5) * 0.16);
    if (d < 0) { s.g.position.y += Math.sin(t * 70 + i) * 0.04 * clamp(fall * 3); return; }
    const y = Math.max(-0.5 * 22 * d * d, -8.2);
    s.g.position.y = s.home.y + y; s.g.position.x += (i - 2.5) * 0.35 * d;
    s.g.rotation.z = (i < 3 ? 1 : -1) * Math.min(d * 0.9, 0.7); s.g.rotation.x = (i % 2 ? 0.2 : -0.2) * Math.min(d, 1);
  });
  pillars.forEach((p, i) => { p.p.position.copy(p.home); p.p.rotation.set(0, 0, 0);
    if (fall === null) return; const d = clamp(fall - 0.5, 0, 1.2); p.p.rotation.z = (i ? -1 : 1) * d * 0.9; p.p.position.y = p.home.y - d * 1.5; });
}
// splash + dust particles (deterministic)
export const fx = new THREE.Group(); scene.add(fx);
export const splashParts = Array.from({ length: 70 }, () => ({ m: box(0.5, 0.5, 0.5, rnd() < .6 ? '#ffffff' : '#9fd3ff', 0, 0, 0, fx), x: 80 + rnd() * 20, z: -4 + rnd() * 8, vx: (rnd() - .5) * 6, vy: 8 + rnd() * 10, vz: (rnd() - .5) * 6, t0: 0.55 + rnd() * 0.5 }));
export const dustParts = Array.from({ length: 28 }, () => ({ m: box(0.08, 0.08, 0.08, '#d8cfc0', 0, 0, 0, fx), x: 82.5 + rnd() * 3, z: -2.5 + rnd() * 5, off: rnd() }));
export function fxState(splash, dust) {
  fx.children.forEach(c => c.visible = false);
  if (splash !== null) splashParts.forEach(p => { const d = splash - p.t0; if (d < 0 || d > 1.6) return;
    p.m.visible = true; p.m.position.set(p.x + p.vx * d, -7 + p.vy * d - 12 * d * d, p.z + p.vz * d); });
  if (dust !== null) dustParts.forEach(p => { p.m.visible = true; p.m.position.set(p.x, -1.25 - ((dust * 0.9 + p.off) % 1) * 2.1, p.z); });
}

// ---------- interiors: classroom C and cafeteria D (far from town, four closed walls) ----------
export const C = V(0, 0, 400), D = V(70, 0, 400);
export const woodTex = ctex(128, 128, (g, w, h) => { g.fillStyle = '#c99a62'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a97c48'; g.lineWidth = 3; for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }, [8, 8]);
export function room(c, w, d, wall) {
  box(w, 0.1, d, texMat(woodTex), c.x, 0.05, c.z);
  solid(box(w, 12, 1, wall, c.x, 6, c.z - d / 2)); solid(box(w, 12, 1, wall, c.x, 6, c.z + d / 2));
  solid(box(1, 12, d, wall, c.x - w / 2, 6, c.z)); solid(box(1, 12, d, wall, c.x + w / 2, 6, c.z));
  box(w, 1, d, '#f4efe6', c.x, 12.5, c.z); // ceiling (lights don't cast shadows, so it only hides the sky)
}
room(C, 26, 26, '#e8dcc0');
box(14, 5, 0.3, '#2f4a3a', C.x, 6, C.z - 12.4); box(14.6, 0.4, 0.5, '#8a6a42', C.x, 3.4, C.z - 12.3);
box(6, 1, 0.3, texMat(signTex('2 + 2 = 4', '#2f4a3a', '#fff')), C.x - 3, 7, C.z - 12.2);
export function desk(x, z) { box(3.2, 0.25, 2.2, '#c9a06a', x, 2.3, z); for (const a of [-1.4, 1.4]) for (const b of [-0.9, 0.9]) box(0.2, 2.2, 0.2, '#555', x + a, 1.1, z + b); box(2.4, 1.4, 0.2, '#3d6fb5', x, 1.6, z + 2.4); box(2.4, 0.2, 2, '#3d6fb5', x, 1.3, z + 1.6); }
export const CLASS_SEATS = [[-6, -1], [0, -1], [3.4, -1], [-6, 5], [0, 5], [6, 5]].map(([x, z]) => [C.x + x, C.z + z]);
CLASS_SEATS.forEach(([x, z]) => desk(x, z - 1.6));
export const drawingTex = ctex(256, 192, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.lineWidth = 6; g.strokeStyle = '#e53'; g.beginPath(); g.arc(80, 90, 40, 0, 6); g.stroke(); g.strokeStyle = '#27c'; g.beginPath(); g.moveTo(140, 150); g.lineTo(180, 40); g.lineTo(230, 160); g.stroke(); g.fillStyle = '#2a2'; g.fillRect(20, 160, 200, 12); });
export const paper = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.35), new THREE.MeshLambertMaterial({ map: drawingTex }));
paper.rotation.x = -Math.PI / 2 + 0.25; paper.position.set(C.x + 3.4, 2.45, C.z - 2.4); scene.add(paper);
room(D, 50, 40, '#d7e6ef');
box(16, 3, 2, '#9aa3ad', D.x, 1.5, D.z - 12);
export const pot = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.4, 16), mat('#b7bcc2')); pot.position.set(D.x + 2, 3.7, D.z - 12); scene.add(pot);
for (const tx of [-10, 10]) { box(16, 0.3, 3.2, '#e8e2d6', D.x + tx, 2.4, D.z + 6); box(16, 0.2, 1.2, '#8a8f96', D.x + tx, 1.3, D.z + 3.5); box(16, 0.2, 1.2, '#8a8f96', D.x + tx, 1.3, D.z + 8.5); for (const a of [-7, 7]) box(0.3, 2.3, 0.3, '#666', D.x + tx + a, 1.15, D.z + 6); }

// ---------- textured interiors v3: wood-grain desks, carpet, ceiling tiles + light panels,
// a window onto brick houses, lockers, a tiled kitchen. Built far away from the town (z = 600).
// NOTE: these use their own random generator (R3). Never call rnd() here: old shorts' seeded colours depend on its order.
const R3 = mulberry(2511);
export const woodGrainTex = (base, dark, rep) => ctex(512, 512, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 110; i++) { const x0 = R3() * w, a = 2 + R3() * 7, f = 0.008 + R3() * 0.02, ph = R3() * 6; g.strokeStyle = `rgba(${dark},${0.05 + R3() * 0.17})`; g.lineWidth = 0.6 + R3() * 2.4; g.beginPath(); for (let y = 0; y <= h; y += 16) { const x = x0 + Math.sin(y * f + ph) * a; y ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  for (let k = 0; k < 3; k++) { const x = R3() * w, y = R3() * h; for (let r = 3; r < 17; r += 3) { g.strokeStyle = `rgba(${dark},.13)`; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, r * 1.8, r * 0.6, 0, 0, 7); g.stroke(); } }
}, rep);
export const carpetTex = ctex(256, 256, (g, w, h) => {
  g.fillStyle = '#5b6470'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { g.fillStyle = R3() < 0.5 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.14)'; g.fillRect(R3() * w, R3() * h, 2, 2); }
}, [10, 10]);
export const ceilTex = ctex(256, 256, (g, w, h) => {
  g.fillStyle = '#e8eae9'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(40,50,60,.35)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) { g.fillStyle = 'rgba(60,70,80,.22)'; g.fillRect(R3() * w, R3() * h, 2, 2); }
}, [6, 6]);
export const paintTex = (c) => ctex(64, 256, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(1, 'rgba(0,0,0,.14)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
export const tileTex = (base, grout, n, rep) => ctex(256, 256, (g, w, h) => {
  g.fillStyle = grout; g.fillRect(0, 0, w, h); const s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = base; g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4); g.fillStyle = `rgba(255,255,255,${0.05 + R3() * 0.1})`; g.fillRect(i * s + 2, j * s + 2, s - 4, (s - 4) * 0.4); }
}, rep);
export const lockerTex = ctex(256, 512, (g, w, h) => {
  g.fillStyle = '#a61f26'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h);
  g.fillStyle = 'rgba(0,0,0,.45)'; for (let i = 0; i < 6; i++) g.fillRect(70, 40 + i * 12, 116, 5);
  g.fillStyle = '#b9bcc2'; g.fillRect(208, 250, 10, 40); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 230, w, 4);
});
export const outdoorTex = ctex(1024, 512, (g, w, h) => { // what you see through the window: sky, red-brick houses, lawn, trees
  const sky = g.createLinearGradient(0, 0, 0, h * 0.6); sky.addColorStop(0, '#7ec3f5'); sky.addColorStop(1, '#d8efff'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 5; i++) { const x = R3() * w, y = 40 + R3() * 120; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + k * 34, y + (k % 2) * 8, 46, 20, 0, 0, 7); g.fill(); } }
  g.fillStyle = '#5da043'; g.fillRect(0, h * 0.7, w, h * 0.3);
  for (let i = 0; i < 4; i++) { const x = 40 + i * 250, y = h * 0.42, hw = 190, hh = 130; g.fillStyle = ['#a8453a', '#b5593f', '#9b3d36', '#b04e3c'][i]; g.fillRect(x, y, hw, hh);
    g.fillStyle = '#4b4f5a'; g.beginPath(); g.moveTo(x - 14, y); g.lineTo(x + hw / 2, y - 62); g.lineTo(x + hw + 14, y); g.closePath(); g.fill();
    g.fillStyle = '#f2f2ee'; for (const wx of [24, 112]) g.fillRect(x + wx, y + 22, 52, 46); g.fillStyle = 'rgba(120,180,230,.9)'; for (const wx of [24, 112]) g.fillRect(x + wx + 5, y + 27, 42, 36);
    g.fillStyle = '#7a1f22'; g.fillRect(x + hw / 2 - 16, y + 70, 32, 60); }
  for (const x of [20, 480, 940]) { g.fillStyle = '#6b4a2e'; g.fillRect(x, h * 0.55, 14, 90); g.fillStyle = '#3f8f3a'; g.beginPath(); g.arc(x + 7, h * 0.5, 54, 0, 7); g.fill(); }
});
export const posterTex = ctex(256, 192, (g, w, h) => { // "OUR CLASS" bar chart poster
  g.fillStyle = '#f4f6fb'; g.fillRect(0, 0, w, h); g.fillStyle = '#26456e'; g.font = '900 24px Arial Black, sans-serif'; g.textAlign = 'center'; g.fillText('OUR CLASS', w / 2, 34);
  ['#e74c3c', '#f39c12', '#2ecc71', '#3498db', '#6c5ce7', '#b83dba'].forEach((c, i) => { const bh = 30 + ((i * 37) % 70); g.fillStyle = c; g.fillRect(28 + i * 34, h - 20 - bh, 26, bh); });
});
const flat = (m) => new THREE.MeshStandardMaterial({ color: m, roughness: 0.8 });
const lit = (tex, k, extra = {}) => texMat(tex, { emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: k, ...extra }); // texture that also glows a little, so rooms read bright and the green ground-bounce of the sky light does not tint them
const GLOW = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#f4fbff', emissiveIntensity: 1.5, roughness: 0.4 });
const METAL = new THREE.MeshStandardMaterial({ color: '#15171c', roughness: 0.4, metalness: 0.5 });
const GRAIN_LIGHT = woodGrainTex('#d9b97c', '120,84,40'), GRAIN_WARM = woodGrainTex('#c68a4e', '90,52,24');
const WOOD_TOP = texMat(GRAIN_LIGHT, { roughness: 0.55 }), WOOD_TABLE = texMat(GRAIN_WARM, { roughness: 0.5 });

function shell3(c, w, d, paint, floorMat, hgt = 12) { // floor, 4 painted walls with a baseboard, tiled ceiling with glowing panels
  box(w, 0.1, d, floorMat, c.x, 0.05, c.z);
  const wall = lit(paintTex(paint), 0.4, { roughness: 0.9 });
  solid(box(w, hgt, 1, wall, c.x, hgt / 2, c.z - d / 2)); solid(box(w, hgt, 1, wall, c.x, hgt / 2, c.z + d / 2));
  solid(box(1, hgt, d, wall, c.x - w / 2, hgt / 2, c.z)); solid(box(1, hgt, d, wall, c.x + w / 2, hgt / 2, c.z));
  const base = flat('#3b3f4a');
  box(w - 1, 0.7, 0.2, base, c.x, 0.4, c.z - d / 2 + 0.6); box(w - 1, 0.7, 0.2, base, c.x, 0.4, c.z + d / 2 - 0.6); box(0.2, 0.7, d - 1, base, c.x - w / 2 + 0.6, 0.4, c.z); box(0.2, 0.7, d - 1, base, c.x + w / 2 - 0.6, 0.4, c.z);
  box(w, 1, d, lit(ceilTex, 0.7, { roughness: 0.9 }), c.x, hgt + 0.5, c.z);
  for (let i = -1; i <= 1; i += 2) for (let j = -1; j <= 1; j += 1) { box(3.4, 0.12, 8, GLOW, c.x + i * (w / 4), hgt - 0.06, c.z + j * (d / 3.2)); box(3.8, 0.1, 8.4, flat('#bfc4c8'), c.x + i * (w / 4), hgt - 0.02, c.z + j * (d / 3.2)); }
}
export const WINDOW_MATS = []; // every window picture's material, so a short can darken them for night
function window3(c, wx, z, wd = 14, ht = 6.2, y = 6.4) { // picture window in the west wall, looking out on houses
  const wm = new THREE.MeshBasicMaterial({ map: outdoorTex }); WINDOW_MATS.push(wm); const p = new THREE.Mesh(new THREE.PlaneGeometry(wd, ht), wm); p.rotation.y = Math.PI / 2; p.position.set(wx + 0.52, y, z); scene.add(p);
  const fr = flat('#e9ecef');
  box(0.3, 0.4, wd + 0.8, fr, wx + 0.6, y + ht / 2 + 0.2, z); box(0.3, 0.4, wd + 0.8, fr, wx + 0.6, y - ht / 2 - 0.2, z); for (const s of [-1, 1]) box(0.3, ht + 0.8, 0.4, fr, wx + 0.6, y, z + s * (wd / 2 + 0.2));
  for (let i = 1; i < 3; i++) box(0.2, ht, 0.22, fr, wx + 0.6, y, z - wd / 2 + i * (wd / 3)); box(0.2, 0.22, wd, fr, wx + 0.6, y, z);
}
function desk3(x, z) { // wood-grain top, black metal frame, navy chair (same footprint as the old desk(), so staging carries over)
  box(3.2, 0.25, 2.2, WOOD_TOP, x, 2.3, z); box(3.24, 0.05, 2.24, flat('#2a1d10'), x, 2.16, z);
  for (const a of [-1.4, 1.4]) for (const b of [-0.9, 0.9]) box(0.14, 2.2, 0.14, METAL, x + a, 1.1, z + b);
  const navy = flat('#1c2540'); rb(2.4, 0.4, 2, navy, x, 1.3, z + 1.6, scene, 0.12); rb(2.4, 1.7, 0.3, navy, x, 2.35, z + 2.7, scene, 0.12);
  for (const a of [-1, 1]) for (const b of [0.9, 2.3]) box(0.12, 1.1, 0.12, METAL, x + a, 0.55, z + b);
}
export const CR = V(0, 0, 600), KT = V(70, 0, 600);
export const SEATS3 = [[-6, -1], [0, -1], [3.4, -1], [-6, 5], [0, 5], [6, 5]].map(([x, z]) => [CR.x + x, CR.z + z]); // same offsets as CLASS_SEATS
(function classroom3() {
  shell3(CR, 26, 26, '#8db4ad', lit(carpetTex, 0.3, { roughness: 1 }));
  window3(CR, CR.x - 13, CR.z - 2);
  box(14, 5, 0.3, new THREE.MeshStandardMaterial({ color: '#f6f7f9', emissive: '#f6f7f9', emissiveIntensity: 0.5, roughness: 0.4 }), CR.x, 6, CR.z - 12.4); box(14.6, 0.4, 0.5, flat('#8a8f98'), CR.x, 3.4, CR.z - 12.3); box(14.6, 0.3, 0.5, flat('#8a8f98'), CR.x, 8.6, CR.z - 12.3);
  box(3.2, 2.4, 0.15, texMat(posterTex, { roughness: 0.9 }), CR.x + 9, 7.6, CR.z - 12.3);
  for (let i = 0; i < 6; i++) solid(box(1.7, 8, 2.2, texMat(lockerTex, { roughness: 0.45, metalness: 0.2 }), CR.x + 12, 4.2, CR.z - 10 + i * 2.3));
  solid(box(1, 7.4, 3.4, flat('#6a4a2c'), CR.x + 12.4, 3.7, CR.z + 8.2));
  for (const [x, z] of SEATS3) desk3(x, z - 1.6);
})();
(function kitchen3() {
  shell3(KT, 26, 22, '#ecd28c', lit(tileTex('#efe6d2', '#b9ad92', 8, [4, 4]), 0.3, { roughness: 0.35 }));
  window3(KT, KT.x - 13, KT.z + 1, 9, 5, 6.6);
  const wz = KT.z - 10.2, green = new THREE.MeshStandardMaterial({ color: '#7e9a62', emissive: '#7e9a62', emissiveIntensity: 0.45, roughness: 0.6 });
  box(26, 2.6, 0.2, texMat(tileTex('#f4efe4', '#c9c0aa', 4, [9, 1]), { roughness: 0.3 }), KT.x, 5.2, KT.z - 10.85);     // tiled backsplash
  for (let i = -3; i <= 3; i++) { if (Math.abs(i) === 0) continue; box(3.6, 3.4, 1.6, green, KT.x + i * 3.7, 8.6, wz); box(3.4, 0.05, 1.7, flat('#c7d1b8'), KT.x + i * 3.7, 6.9, wz); }
  box(26, 3.4, 2.4, green, KT.x, 1.75, wz + 0.4); box(26.2, 0.25, 2.6, flat('#2a2d33'), KT.x, 3.55, wz + 0.4);                // base cabinets + dark counter
  box(2.6, 1.7, 1.6, flat('#1b1d22'), KT.x - 6, 4.55, wz + 0.4); box(1.8, 1.0, 0.1, flat('#0e1013'), KT.x - 6.2, 4.5, wz + 1.25); box(0.2, 0.2, 0.1, new THREE.MeshBasicMaterial({ color: '#58ff7a' }), KT.x - 5.2, 4.9, wz + 1.26); // microwave + LED
  box(3.6, 0.1, 2.4, flat('#16181d'), KT.x + 5, 3.75, wz + 0.4); for (const a of [-1.3, -0.45, 0.45, 1.3]) box(0.28, 0.18, 0.2, flat('#cfd3d8'), KT.x + 5 + a, 3.3, wz + 1.65); // oven top and knobs
  box(3.8, 2.4, 0.08, flat('#101216'), KT.x + 5, 1.9, wz + 1.65); box(3.0, 0.2, 0.2, flat('#cfd3d8'), KT.x + 5, 2.9, wz + 1.75);       // oven door + handle
  box(4, 0.4, 2, flat('#bfc4ca'), KT.x + 5, 8.2, wz + 0.4); box(1.8, 3, 1.2, flat('#aeb4ba'), KT.x + 5, 10.3, wz + 0.2);               // hood + chimney
  box(3.4, 0.1, 1.2, flat('#6b4a2e'), KT.x - 1.4, 3.75, wz + 0.4); for (const [dx, c2] of [[-0.8, '#e8a21a'], [0, '#d9402b'], [0.8, '#7bbf3a']]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), flat(c2)); s.position.set(KT.x - 1.4 + dx, 4.15, wz + 0.4); scene.add(s); } // fruit
  const t = box(10, 0.4, 5, WOOD_TABLE, KT.x, 2.9, KT.z + 4); for (const a of [-4.4, 4.4]) for (const b of [-2, 2]) box(0.5, 2.7, 0.5, flat('#5a3a22'), KT.x + a, 1.35, KT.z + 4 + b); t.castShadow = false;
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.2, 28), flat('#f5f5f0')); clock.rotation.x = Math.PI / 2; clock.position.set(KT.x + 10, 8.4, KT.z - 10.3); scene.add(clock);
  box(0.12, 0.8, 0.1, flat('#222'), KT.x + 10, 8.6, KT.z - 10.18); box(0.7, 0.1, 0.1, flat('#222'), KT.x + 10.3, 8.4, KT.z - 10.18);
})();

// ---------- more rooms: shop, living/dining room, bedroom, cafe, cinema, school corridor, PE field. Same row as the classroom (z = 600),
// each 70 units further along x. Own random generator (R3), no rnd(). Cameras go INSIDE (walls are solid). The field has no walls.
export const SH = V(140, 0, 600), LV = V(210, 0, 600), BR = V(280, 0, 600), CF = V(350, 0, 600), CN = V(420, 0, 600), HL = V(490, 0, 600), FD = V(610, 0, 600);
const orb = (x, y, z, r, m) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), typeof m === 'string' ? flat(m) : m); o.position.set(x, y, z); scene.add(o); return o; };
const cyl = (x, y, z, rt, rb2, h, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb2, h, 20), typeof m === 'string' ? flat(m) : m); o.position.set(x, y, z); scene.add(o); return o; };
const EMIT = (c, k = 1.6) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.5 });
const cerealTex = ctex(1024, 256, (g, w, h) => {
  g.fillStyle = '#d9cfb8'; g.fillRect(0, 0, w, h); const names = ['BRAN FLAKES', 'CRUNCHY OATS', 'RICE POPS', 'CHOCO BITES', 'HONEY LOOPS', 'FRUIT MIX'], cols = ['#6b3e22', '#e0a824', '#2c6fb5', '#5a2d1e', '#e8b13a', '#b73a4a'];
  for (let i = 0; i < 8; i++) { const x = i * 128 + 8; g.fillStyle = cols[i % 6]; g.fillRect(x, 20, 112, 216); g.fillStyle = '#fff'; g.fillRect(x + 10, 60, 92, 70); g.fillStyle = cols[(i + 2) % 6]; g.beginPath(); g.arc(x + 56, 95, 24, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '900 17px Arial Black, sans-serif'; g.textAlign = 'center'; g.fillText(names[i % 6], x + 56, 168); g.fillRect(x + 12, 186, 88, 5); g.fillRect(x + 22, 200, 68, 5); }
});
const marbleTex = ctex(256, 256, (g, w, h) => { g.fillStyle = '#f1f1ef'; g.fillRect(0, 0, w, h); for (let i = 0; i < 18; i++) { g.strokeStyle = `rgba(120,125,135,${0.1 + R3() * 0.2})`; g.lineWidth = 1 + R3() * 2; g.beginPath(); let x = R3() * w, y = 0; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (R3() - 0.5) * 70; y += h / 6; g.lineTo(x, y); } g.stroke(); } });
const knitTex = ctex(256, 256, (g, w, h) => { g.fillStyle = '#2b2628'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = ((y / 8) % 2) * 6; x < w; x += 12) { g.fillStyle = `rgba(${90 + R3() * 40},${80 + R3() * 30},${85 + R3() * 30},.55)`; g.beginPath(); g.ellipse(x + 6, y + 4, 5, 3.4, 0.5, 0, 7); g.fill(); } }, [3, 3]);
const fieldGrassTex = ctex(256, 256, (g, w, h) => { g.fillStyle = "#4f9a3c"; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { g.fillStyle = R3() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,40,0,.10)'; g.fillRect(R3() * w, R3() * h, 2, 5); } }, [24, 20]);
const brickTex = ctex(256, 256, (g, w, h) => { g.fillStyle = '#b25a45'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = ((y / 16) % 2) * 16; x < w + 32; x += 32) { g.fillStyle = `hsl(${8 + R3() * 8},${42 + R3() * 10}%,${38 + R3() * 10}%)`; g.fillRect(x + 1, y + 1, 30, 14); } }, [8, 2]);
const chalkTex = ctex(512, 256, (g, w, h) => { g.fillStyle = '#243229'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f2e8'; g.textAlign = 'center'; g.font = '900 46px Arial Black, sans-serif'; ['COFFEE', 'TEA', 'HOT CHOCOLATE', 'CAKE OF THE DAY'].forEach((t, i) => { g.font = `900 ${i > 1 ? 34 : 44}px Arial Black, sans-serif`; g.fillText(t, w / 2, 62 + i * 56); }); });
const screenTex = ctex(256, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#6ea8ff'); gr.addColorStop(0.5, '#ffe9a8'); gr.addColorStop(1, '#ff8fb0'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const blueLockerTex = ctex(256, 512, (g, w, h) => { g.fillStyle = '#1f3f9a'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h); g.fillStyle = 'rgba(0,0,0,.4)'; for (let i = 0; i < 6; i++) g.fillRect(70, 40 + i * 12, 116, 5); g.fillStyle = '#c9ccd2'; g.fillRect(208, 250, 10, 40); g.fillStyle = '#fff'; g.font = '900 34px Arial Black'; g.textAlign = 'center'; g.fillText('112', w / 2, 480); });
const velvet = flat('#8e1424'), VELVET = new THREE.MeshStandardMaterial({ color: '#8e1424', roughness: 0.95, emissive: '#8e1424', emissiveIntensity: 0.25 });
const DARKWOOD = flat('#4a3020'), GRAIN_DARK = woodGrainTex('#7a5233', '50,28,12');
const FLOOR_WOOD = lit(woodGrainTex('#b98a55', '80,50,24', [4, 4]), 0.3, { roughness: 0.5 });

(function shop3() { // grocery shop: checker floor, dark ceiling beams, cereal shelves, marble counter with a till
  const c = SH; shell3(c, 26, 22, '#efe3c4', lit(tileTex('#ecece8', '#8d8d92', 2, [7, 7]), 0.3, { roughness: 0.3 }), 11);
  for (let i = -2; i <= 2; i++) box(0.7, 0.7, 22, DARKWOOD, c.x + i * 5, 10.3, c.z);
  window3(c, c.x - 13, c.z + 2, 8, 5, 6.2);
  for (const y of [2.4, 4.8, 7.2]) { box(14, 0.3, 1.8, flat('#e8e4da'), c.x, y, c.z - 10); box(14, 2, 0.2, texMat(cerealTex, { roughness: 0.6 }), c.x, y + 1.15, c.z - 10.6); }
  box(14, 9, 0.5, flat('#d6cbb2'), c.x, 4.5, c.z - 10.9);
  for (const x of [-7, 7]) for (const y of [3, 6]) box(5, 3.4, 0.2, texMat(cerealTex, { roughness: 0.6 }), c.x + x, y + 0.6, c.z - 10.7);
  box(14, 3.6, 3, flat('#b3202b'), c.x + 1, 1.8, c.z - 2); for (let i = -6; i <= 6; i += 2) box(0.5, 3.4, 3.02, flat('#ffffff'), c.x + 1 + i, 1.8, c.z - 2);
  box(14.4, 0.35, 3.4, lit(marbleTex, 0.35, { roughness: 0.25 }), c.x + 1, 3.75, c.z - 2);
  box(1.8, 1.2, 1.4, flat('#222'), c.x + 4, 4.5, c.z - 2); box(1.3, 0.7, 0.1, EMIT('#5cff8a', 0.8), c.x + 4, 4.7, c.z - 1.3);
  for (const x of [-9, 9]) { box(5, 6.4, 1.6, flat('#d9d3c3'), c.x + x, 3.2, c.z + 4); for (const y of [1.6, 3.4, 5.2]) box(4.8, 1.5, 1.7, texMat(cerealTex, { roughness: 0.6 }), c.x + x, y, c.z + 4); }
  box(2.2, 1, 0.1, EMIT('#58ff7a', 0.9), c.x + 9, 8, c.z + 10.4); box(4, 4, 0.15, flat('#7a5233'), c.x + 11, 4.4, c.z + 10.4);
  for (const x of [-8, 0, 8]) box(0.9, 0.5, 0.9, EMIT('#fff7e0', 1.2), c.x + x, 9.9, c.z);
})();

(function living3() { // living and dining room: warm walls, wood floor, dining table with a red cloth, sofa, stairs, bookshelf
  const c = LV; shell3(c, 26, 22, '#f0dfba', FLOOR_WOOD, 11);
  window3(c, c.x - 13, c.z - 1, 10, 5.4, 6.4);
  box(10, 0.3, 6, flat('#9b1c25'), c.x - 1, 3.1, c.z + 1); box(10.4, 1, 6.4, flat('#9b1c25'), c.x - 1, 2.6, c.z + 1); for (const a of [-4.4, 4.4]) for (const b of [-2.4, 2.4]) box(0.5, 2.5, 0.5, DARKWOOD, c.x - 1 + a, 1.25, c.z + 1 + b);
  box(2.4, 0.2, 2.4, flat('#f4efe2'), c.x - 1, 3.35, c.z + 1);
  for (const [dx, dz, ry] of [[-2.6, -3, 0], [1, -3, 0], [-2.6, 5, Math.PI], [1, 5, Math.PI]]) { rb(2.2, 0.4, 2.2, flat('#6b3d23'), c.x + dx, 1.6, c.z + dz, scene, 0.1); const b = rb(2.2, 2.2, 0.3, flat('#6b3d23'), c.x + dx, 2.9, c.z + dz + (ry ? 1.05 : -1.05), scene, 0.1); b.castShadow = false; }
  rb(10, 1.4, 3.6, flat('#4d6a8f'), c.x + 1, 1.1, c.z - 9, scene, 0.4); rb(10, 2.6, 1, flat('#4d6a8f'), c.x + 1, 2.7, c.z - 10.3, scene, 0.4); for (const sx of [-1, 1]) rb(1.1, 2.2, 3.6, flat('#44608a'), c.x + 1 + sx * 4.8, 1.8, c.z - 9, scene, 0.4);
  for (let i = 0; i < 7; i++) box(4, 0.5 + i * 0.9, 1.4, texMat(GRAIN_DARK, { roughness: 0.6 }), c.x + 10.5, (0.5 + i * 0.9) / 2, c.z - 8 + i * 1.4 + 3);
  box(0.4, 8, 12, flat('#3b2616'), c.x + 12.6, 4, c.z - 2); box(0.3, 3, 0.3, flat('#3b2616'), c.x + 11, 8, c.z + 6);
  box(1.4, 8.4, 5, flat('#5a3a22'), c.x - 12, 4.2, c.z + 8); for (let y = 1; y <= 7; y += 2) for (let i = 0; i < 9; i++) box(0.8, 1.5, 0.35, flat(['#c0392b', '#2980b9', '#27ae60', '#f39c12', '#8e44ad'][(i + y) % 5]), c.x - 11.6, y + 0.8, c.z + 6 + i * 0.5);
  cyl(c.x + 8, 5.8, c.z + 8, 0.12, 0.12, 5, METAL); orb(c.x + 8, 8.6, c.z + 8, 0.9, EMIT('#fff0c0', 1.4));
  box(2.4, 1.8, 0.15, flat('#c9a24a'), c.x + 3, 6.4, c.z - 10.4); box(1.9, 1.3, 0.1, flat('#9ec7e6'), c.x + 3, 6.4, c.z - 10.3);
})();

(function bedroom3() { // bedroom: bed with a knitted blanket, bedside lamp, window, rug
  const c = BR; shell3(c, 20, 18, '#c9d3ea', FLOOR_WOOD, 10);
  window3(c, c.x - 10, c.z - 1, 8, 5, 5.8);
  box(8, 0.2, 10, flat('#a8404f'), c.x + 1, 0.22, c.z + 0.5); // rug
  rb(7.4, 1, 10.4, DARKWOOD, c.x + 5.5, 1.1, c.z - 3, scene, 0.15); rb(7.4, 2.6, 0.5, DARKWOOD, c.x + 5.5, 2.6, c.z - 8.4, scene, 0.15); box(7, 0.9, 9.6, flat('#f2f2f2'), c.x + 5.5, 1.9, c.z - 3);
  box(7.1, 0.85, 6.6, texMat(knitTex, { roughness: 1, emissive: '#4a4046', emissiveMap: knitTex, emissiveIntensity: 0.5 }), c.x + 5.5, 2.0, c.z - 0.9);
  for (const dx of [-1.8, 1.8]) rb(2.8, 0.7, 1.8, flat('#fdfdfd'), c.x + 5.5 + dx, 2.5, c.z - 7.3, scene, 0.3);
  box(2, 2.2, 2, WOOD_TABLE, c.x + 1.2, 1.1, c.z - 8); cyl(c.x + 1.2, 2.5, c.z - 8, 0.12, 0.12, 0.6, METAL); cyl(c.x + 1.2, 3.1, c.z - 8, 0.4, 0.7, 0.9, EMIT('#ffe3a0', 1.5));
  box(5, 0.25, 2.4, WOOD_TOP, c.x - 6, 2.7, c.z + 6.5); for (const a of [-2.3, 2.3]) box(0.2, 2.6, 2.2, DARKWOOD, c.x - 6 + a, 1.3, c.z + 6.5);
  rb(2.2, 0.4, 2.2, flat('#33455e'), c.x - 6, 1.6, c.z + 4.6, scene, 0.1);
})();

(function cafe3() { // cafe: dark wood floor, chalkboard menu, counter with a cake, round tables, pendant lamps
  const c = CF; shell3(c, 26, 20, '#d8b98d', lit(woodGrainTex('#6a4528', '30,16,6', [4, 4]), 0.3, { roughness: 0.45 }), 10);
  window3(c, c.x - 13, c.z + 2, 9, 5, 6);
  box(9, 4.4, 0.25, texMat(chalkTex, { roughness: 0.9 }), c.x - 2, 6.4, c.z - 9.4); box(9.4, 4.8, 0.2, DARKWOOD, c.x - 2, 6.4, c.z - 9.45);
  box(12, 3.4, 2.4, flat('#7a4d2a'), c.x + 5, 1.7, c.z - 7.5); box(12.4, 0.3, 2.8, lit(marbleTex, 0.3, { roughness: 0.3 }), c.x + 5, 3.55, c.z - 7.5);
  cyl(c.x + 5, 3.9, c.z - 7.5, 1.1, 1.1, 0.12, flat('#e8e8ee')); cyl(c.x + 5, 4.4, c.z - 7.5, 1.0, 1.0, 0.9, flat('#ffd0e0')); cyl(c.x + 5, 5.1, c.z - 7.5, 0.7, 0.7, 0.7, flat('#fff3f6')); orb(c.x + 5, 5.55, c.z - 7.5, 0.18, flat('#d9242c'));
  box(3, 1.6, 1.2, flat('#222'), c.x + 9, 4.2, c.z - 7.5);
  for (const [x, z] of [[-6, 1], [-6, 6], [1, 4], [8, 5]]) { cyl(c.x + x, 2.7, c.z + z, 1.7, 1.7, 0.2, WOOD_TABLE); cyl(c.x + x, 1.3, c.z + z, 0.18, 0.18, 2.6, METAL); for (const s of [-1, 1]) { rb(1.7, 0.35, 1.7, flat('#3a5a40'), c.x + x + s * 2.4, 1.7, c.z + z, scene, 0.1); rb(0.3, 1.5, 1.7, flat('#3a5a40'), c.x + x + s * 3.1, 2.7, c.z + z, scene, 0.1); } }
  for (const [x, z] of [[-6, 1], [-6, 6], [1, 4], [8, 5]]) { cyl(c.x + x, 8.2, c.z + z, 0.05, 0.05, 3, METAL); orb(c.x + x, 6.6, c.z + z, 0.7, EMIT('#ffd9a0', 1.4)); }
})();

(function cinema3() { // cinema: dark room, red velvet seats in rows, a glowing screen, rope stands, star ceiling
  const c = CN; shell3(c, 30, 30, '#1c1428', lit(carpetTex, 0.0, { color: '#6b1020', roughness: 1 }), 14);
  box(18, 9, 0.3, new THREE.MeshStandardMaterial({ map: screenTex, emissive: '#ffffff', emissiveMap: screenTex, emissiveIntensity: 1.1, roughness: 0.6 }), c.x, 7.5, c.z - 14.2);
  for (let r = 0; r < 5; r++) { box(26, 0.5 + r * 0.45, 2.4, flat('#2a1830'), c.x, (0.5 + r * 0.45) / 2, c.z - 5 + r * 2.8); for (let i = -5; i <= 5; i++) { if (Math.abs(i) < 1 && false) continue; const y = 0.5 + r * 0.45; rb(1.9, 1.1, 1.9, VELVET, c.x + i * 2.2, y + 0.75, c.z - 5 + r * 2.8, scene, 0.35); rb(1.9, 1.7, 0.5, VELVET, c.x + i * 2.2, y + 1.7, c.z - 5 + r * 2.8 + 1.0, scene, 0.3); } }
  for (const x of [-4, 4]) { cyl(c.x + x, 1.5, c.z + 11, 0.12, 0.12, 3, flat('#d8b24a')); orb(c.x + x, 3.1, c.z + 11, 0.28, flat('#d8b24a')); }
  box(8, 0.06, 0.12, flat('#a3141f'), c.x, 1.2, c.z + 11); box(10, 0.2, 5, flat('#a3141f'), c.x, 0.3, c.z + 8);
  box(30, 0.5, 30, flat('#0c0912'), c.x, 13.85, c.z); // dark ceiling slab hides the shell's light panels
  for (let i = 0; i < 50; i++) box(0.12, 0.05, 0.12, EMIT('#ffffff', 2), c.x - 14 + R3() * 28, 13.55, c.z - 14 + R3() * 28);
  for (const x of [-12, 12]) box(0.4, 0.3, 14, EMIT('#ffb15a', 1.0), c.x + x, 0.9, c.z - 6);
})();

(function hall3() { // school corridor: long, blue lockers both sides, checker floor, light panels, notice board
  const c = HL, W = 44, D = 12;
  shell3(c, W, D, '#bcd6e3', lit(tileTex('#e6edf2', '#8c98a3', 2, [20, 5]), 0.3, { roughness: 0.3 }), 10);
  const blue = texMat(blueLockerTex, { roughness: 0.45, metalness: 0.2 });
  for (let i = -9; i <= 9; i++) { if (i === 3 || i === 4) continue; solid(box(2.2, 7.4, 1.6, blue, c.x + i * 2.2, 3.7, c.z - 5.1)); }
  for (let i = -9; i <= 2; i++) solid(box(2.2, 7.4, 1.6, blue, c.x + i * 2.2, 3.7, c.z + 5.1));
  box(5, 3, 0.2, flat('#a9855a'), c.x + 8, 6, c.z + 5.8); for (let i = 0; i < 6; i++) box(0.9, 1.1, 0.05, flat(['#fff', '#ffe08a', '#a8d8ff'][i % 3]), c.x + 6.4 + (i % 3) * 1.6, 6.6 - Math.floor(i / 3) * 1.3, c.z + 5.7);
  window3(c, c.x - W / 2, c.z, 8, 5, 5.5);
})();

(function field3() { // PE field: striped grass, line markings, a goal, a volleyball, bleachers, a brick school behind, trees. No walls.
  const c = FD;
  box(110, 0.1, 90, texMat(fieldGrassTex, { roughness: 1, emissive: "#2f6a22", emissiveMap: fieldGrassTex, emissiveIntensity: 0.25 }), c.x, 0.05, c.z);
  const line = '#f4f4ee'; box(60, 0.02, 0.35, line, c.x, 0.12, c.z - 12); box(60, 0.02, 0.35, line, c.x, 0.12, c.z + 12); box(0.35, 0.02, 24, line, c.x - 30, 0.12, c.z); box(0.35, 0.02, 24, line, c.x + 30, 0.12, c.z); box(0.35, 0.02, 24, line, c.x, 0.12, c.z);
  for (const sx of [-1, 1]) { const gx = c.x + sx * 30; for (const dz of [-3.6, 3.6]) box(0.3, 4.4, 0.3, flat('#f4f4f4'), gx, 2.2, c.z + dz); box(0.3, 0.3, 7.5, flat('#f4f4f4'), gx, 4.4, c.z); for (let i = -3; i <= 3; i += 1.2) box(0.05, 4.2, 0.05, flat('#dcdcdc'), gx + sx * 1.6, 2.1, c.z + i); box(0.05, 0.05, 7.2, flat('#dcdcdc'), gx + sx * 1.6, 4.4, c.z); }
  const ball = orb(c.x + 2, 0.9, c.z + 4, 0.9, flat('#ffffff')); box(1.82, 0.4, 0.02, flat('#2c6fb5'), c.x + 2, 0.9, c.z + 4.88); ball.castShadow = true;
  for (let i = 0; i < 3; i++) { box(30, 0.9 + i * 0.9, 2, flat('#8aa0b8'), c.x - 8, (0.9 + i * 0.9) / 2, c.z - 26 + i * 2); }
  box(70, 16, 3, texMat(brickTex, { roughness: 0.9, emissive: '#b25a45', emissiveMap: brickTex, emissiveIntensity: 0.2 }), c.x, 8, c.z - 40);
  for (let i = -6; i <= 6; i++) for (const y of [4.5, 10.5]) box(2.6, 2.4, 0.15, flat('#f2f2ee'), c.x + i * 5, y, c.z - 38.4), box(2.2, 2.0, 0.1, flat('#8ec3ea'), c.x + i * 5, y, c.z - 38.3);
  for (const x of [-48, -36, 36, 48]) { cyl(c.x + x, 3, c.z - 20, 0.5, 0.6, 6, flat('#6b4a2e')); orb(c.x + x, 8, c.z - 20, 4.2, flat('#3f8f3a')); }
})();

// ---------- street + house exterior: a high street with brick shopfronts, awnings, lamp posts, a bus stop; a brick house with a red door. Row z = 600, x = 760 and 900.
// Own random generator (R3). Open air (no walls): cameras are free, the sky comes from setLook. Street runs along x, shops on the north side face +z, a second row on the south side faces -z.
export const STR = V(760, 0, 600), HSE = V(900, 0, 600);
const ASPHALT = ctex(128, 128, (g, w, h) => { g.fillStyle = '#3b3e46'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1800; i++) { g.fillStyle = R3() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.14)'; g.fillRect(R3() * w, R3() * h, 2, 2); } }, [24, 3]);
const PAVING = ctex(128, 128, (g, w, h) => { g.fillStyle = '#b9b6ae'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8f8c84'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = 'rgba(0,0,0,.07)'; g.fillRect(R3() * w, R3() * h, 2, 2); } }, [60, 3]);
const houseBrick = ctex(256, 256, (g, w, h) => { g.fillStyle = '#a9503c'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) for (let x = ((y / 16) % 2) * 16; x < w + 32; x += 32) { g.fillStyle = `hsl(${8 + R3() * 8},${42 + R3() * 10}%,${36 + R3() * 10}%)`; g.fillRect(x + 1, y + 1, 30, 14); } }, [5, 4]);
const stripeTex = (a, b) => ctex(128, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 16, 0, 16, h); } });
const shopFront = (name, wall, signBg, signFg, goods) => ctex(512, 640, (g, w, h) => { // a shop front painted on a plane: sign band, big window with goods, door
  g.fillStyle = wall; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, y, w, 2); }
  g.fillStyle = signBg; g.fillRect(20, 250, w - 40, 78); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 4; g.strokeRect(26, 256, w - 52, 66); g.fillStyle = signFg; g.font = '900 52px Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, w / 2, 291);
  const gl = g.createLinearGradient(0, 360, 0, 600); gl.addColorStop(0, '#cfe8f4'); gl.addColorStop(1, '#7da6bd'); g.fillStyle = '#2a2a30'; g.fillRect(30, 350, 300, 262); g.fillStyle = gl; g.fillRect(38, 358, 284, 246);
  g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(60, 604); g.lineTo(150, 358); g.lineTo(190, 358); g.lineTo(100, 604); g.fill();
  goods.forEach((c, i) => { g.fillStyle = c; g.fillRect(52 + i * 52, 548 - (i % 3) * 22, 40, 56 + (i % 3) * 22); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(58 + i * 52, 556 - (i % 3) * 22, 28, 8); });
  g.fillStyle = '#2a2a30'; g.fillRect(360, 350, 130, 290); g.fillStyle = gl; g.fillRect(368, 358, 114, 150); g.fillStyle = '#3d3d46'; g.fillRect(368, 520, 114, 112); g.fillStyle = '#cfd3d8'; g.fillRect(468, 540, 6, 40);
  g.fillStyle = '#4fe07a'; g.fillRect(392, 530, 66, 28); g.fillStyle = '#0a2a14'; g.font = '900 18px Arial'; g.fillText('OPEN', 425, 545);
});
const SHOPS = [['GROCER', '#d9c9a3', '#1f6b3a', '#fff', ['#c0392b', '#f39c12', '#27ae60', '#e8d35a', '#8e44ad']], ['COLD DRINKS', '#cfd8e2', '#1b4f9c', '#fff', ['#2c80d0', '#e8e8f0', '#c0392b', '#2c80d0', '#e8e8f0']], ['BARBER', '#d8c6c0', '#1c2f66', '#ffe08a', ['#2a2a30', '#b8b8c2', '#2a2a30']], ['PET SHOP', '#c9d9c3', '#7a4a20', '#fff', ['#e0a060', '#6b8f4a', '#d0d0d8', '#e0a060']], ['BAKERY', '#e2d1b0', '#8a2b3a', '#fff', ['#d9a05a', '#f2d29a', '#c27a3a', '#f2d29a', '#d9a05a']], ['BOOKS', '#cbc3d6', '#3a3a6a', '#ffe08a', ['#c0392b', '#2980b9', '#27ae60', '#f39c12', '#8e44ad']]];
const LAMPM = flat('#202228');
function lamp(x, z) { cyl(x, 0.35, z, 0.5, 0.6, 0.7, LAMPM); cyl(x, 4.2, z, 0.14, 0.2, 7.6, LAMPM); box(0.12, 0.12, 1.4, LAMPM, x, 8, z - Math.sign(z - STR.z) * 0.6); box(0.7, 0.9, 0.7, EMIT('#fff0c8', 1.1), x, 7.6, z - Math.sign(z - STR.z) * 1.2); box(0.9, 0.2, 0.9, LAMPM, x, 8.15, z - Math.sign(z - STR.z) * 1.2); }
(function street3() {
  const c = STR;
  box(120, 0.1, 15, texMat(ASPHALT, { roughness: 1 }), c.x, 0.05, c.z);
  for (let i = -9; i <= 9; i++) box(3.4, 0.02, 0.3, '#f2eec8', c.x + i * 6, 0.11, c.z);
  for (const s of [-1, 1]) { box(120, 0.35, 6, texMat(PAVING, { roughness: 0.9 }), c.x, 0.17, c.z + s * 10.5); box(120, 0.4, 0.4, flat('#d8d6cf'), c.x, 0.2, c.z + s * 7.5); }
  const brick = texMat(houseBrick, { roughness: 0.9, emissive: '#a9503c', emissiveMap: houseBrick, emissiveIntensity: 0.15 });
  for (let i = 0; i < 6; i++) { // north side, facing +z
    const [name, wall, sb, sf, goods] = SHOPS[i], x = c.x - 30 + i * 12, hh = 15 + (i % 3) * 1.4;
    solid(box(12, hh, 9, brick, x, hh / 2, c.z - 13)); box(12.4, 0.8, 9.4, flat('#d9d2c2'), x, hh + 0.4, c.z - 13);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(12, 15), new THREE.MeshStandardMaterial({ map: shopFront(name, wall, sb, sf, goods), roughness: 0.8, emissive: '#ffffff', emissiveIntensity: 0.28 })); f.material.emissiveMap = f.material.map; f.position.set(x, 7.5, c.z - 8.48); scene.add(f);
    for (const wx of [-3.6, 0, 3.6]) { box(2.2, 2.8, 0.15, flat('#f1f1ec'), x + wx, hh - 4.2, c.z - 8.45); box(1.8, 2.4, 0.12, EMIT('#ffe7b0', 0.45), x + wx, hh - 4.2, c.z - 8.38); }
    const aw = box(12, 0.25, 2.6, texMat(stripeTex(sb, '#f4f1e6'), { roughness: 0.8 }), x, 6.1, c.z - 7.3); aw.rotation.x = -0.28;
  }
  for (let i = 0; i < 4; i++) { // south side, facing -z (so a camera on the north pavement sees shopfronts too)
    const [name, wall, sb, sf, goods] = SHOPS[(i + 2) % 6], x = c.x - 18 + i * 12, hh = 14 + (i % 2) * 2;
    solid(box(12, hh, 9, brick, x, hh / 2, c.z + 13)); box(12.4, 0.8, 9.4, flat('#d9d2c2'), x, hh + 0.4, c.z + 13);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(12, 15), new THREE.MeshStandardMaterial({ map: shopFront(name, wall, sb, sf, goods), roughness: 0.8, emissive: '#ffffff', emissiveIntensity: 0.28 })); f.material.emissiveMap = f.material.map; f.rotation.y = Math.PI; f.position.set(x, 7.5, c.z + 8.48); scene.add(f);
    const aw = box(12, 0.25, 2.6, texMat(stripeTex(sb, '#f4f1e6'), { roughness: 0.8 }), x, 6.1, c.z + 7.3); aw.rotation.x = 0.28;
  }
  for (let i = -2; i <= 2; i++) { lamp(c.x + i * 20, c.z - 7.9); if (i > -2) lamp(c.x + i * 20 - 10, c.z + 7.9); }
  // bus stop on the south pavement: glass back, roof, posts, bench, sign
  const bx = c.x + 26, bz = c.z + 9.6, glass = new THREE.MeshStandardMaterial({ color: '#bfe4f2', transparent: true, opacity: 0.28, roughness: 0.1 });
  box(7, 4.6, 0.12, glass, bx, 2.6, bz + 1.4); for (const dx of [-3.4, 3.4]) box(0.2, 5, 0.2, flat('#243a66'), bx + dx, 2.6, bz + 1.4); box(7.6, 0.3, 3.4, flat('#243a66'), bx, 5.2, bz + 0.2);
  box(4.6, 0.25, 1.1, WOOD_TABLE, bx, 1.5, bz + 0.9); box(4.6, 1.0, 0.15, WOOD_TABLE, bx, 2.1, bz + 1.4); cyl(bx - 5, 3.6, bz - 0.4, 0.1, 0.1, 7, METAL); box(2.2, 1.4, 0.1, flat('#e8e8ee'), bx - 5, 6.6, bz - 0.4); box(1.8, 0.5, 0.12, flat('#c0282c'), bx - 5, 6.9, bz - 0.4);
  for (const x of [-34, -6, 22, 46]) { cyl(c.x + x, 1.6, c.z - 6.4, 0.22, 0.28, 3.2, flat('#5a3a22')); orb(c.x + x, 4.4, c.z - 6.4, 1.8, flat('#4a9a3c')); }
})();

(function house3() {
  const c = HSE, W = 18, D = 11, H = 10;
  box(120, 0.1, 80, texMat(fieldGrassTex, { roughness: 1, emissive: '#2f6a22', emissiveMap: fieldGrassTex, emissiveIntensity: 0.25 }), c.x, 0.05, c.z);
  box(120, 0.12, 12, texMat(ASPHALT, { roughness: 1 }), c.x, 0.07, c.z + 30); box(120, 0.14, 5, texMat(PAVING, { roughness: 0.9 }), c.x, 0.1, c.z + 22);
  const brick = texMat(houseBrick, { roughness: 0.9, emissive: '#a9503c', emissiveMap: houseBrick, emissiveIntensity: 0.15 });
  solid(box(W, H, D, brick, c.x, H / 2, c.z - 4)); const white = flat('#f4f2ec');
  for (const s of [-1, 1]) { const r = box(W / 2 + 1.6, 0.6, D + 1.6, flat('#4b4f5c'), c.x + s * (W / 4 - 0.1), H + 2.2, c.z - 4); r.rotation.z = -s * 0.55; }
  box(W + 0.4, 0.6, D + 0.4, flat('#d8d2c4'), c.x, H + 0.1, c.z - 4); box(2, 4, 2, brick, c.x + 5, H + 3.4, c.z - 6); box(2.4, 0.4, 2.4, flat('#d8d2c4'), c.x + 5, H + 5.5, c.z - 6);
  const fz = c.z - 4 + D / 2; // front wall plane
  for (const x of [-5.6, 5.6]) for (const y of [2.8, 7.2]) { box(3.2, 3.4, 0.25, white, c.x + x, y, fz + 0.1); box(2.8, 3.0, 0.15, EMIT('#ffe3a0', 0.6), c.x + x, y, fz + 0.22); box(0.18, 3.0, 0.2, white, c.x + x, y, fz + 0.3); box(2.8, 0.18, 0.2, white, c.x + x, y, fz + 0.3); box(3.8, 0.3, 0.5, white, c.x + x, y - 1.8, fz + 0.3); }
  box(3.4, 4.8, 0.3, white, c.x, 2.4, fz + 0.1); box(2.6, 4.4, 0.2, flat('#8f1d24'), c.x, 2.2, fz + 0.28); cyl(c.x + 0.9, 2.3, fz + 0.5, 0.14, 0.14, 0.12, flat('#d8b24a')).rotation.x = Math.PI / 2; box(1.6, 0.8, 0.12, EMIT('#ffe3a0', 0.5), c.x, 3.8, fz + 0.4);
  box(4.4, 0.4, 2.6, white, c.x, 5.2, fz + 1.2); for (const s of [-1, 1]) box(0.25, 5, 0.25, white, c.x + s * 2, 2.6, fz + 2.3);
  for (let i = 0; i < 3; i++) box(5, 0.35, 1.2 + (2 - i) * 0.0, flat('#cfcac0'), c.x, 0.2 + i * 0.3, fz + 3.3 - i * 0.7);
  box(2.6, 0.06, 14, flat('#c9c4b6'), c.x, 0.16, fz + 9); // path to the road
  for (const x of [-6, 6]) for (const dz of [0.4]) box(5.6, 1.6, 1.1, flat('#3f8f3a'), c.x + x, 0.8, fz + 1.4 + dz);
  for (let i = -13; i <= 13; i++) { if (Math.abs(i) <= 1) continue; box(0.35, 1.7, 0.2, white, c.x + i * 1.0, 0.85, fz + 8); } box(26, 0.22, 0.12, white, c.x, 1.3, fz + 8);
  box(0.2, 1.6, 0.2, flat('#5a3a22'), c.x + 7, 0.8, fz + 7); box(0.8, 0.6, 0.5, flat('#c0282c'), c.x + 7, 1.7, fz + 7);
  cyl(c.x - 13, 3.2, fz + 3, 0.5, 0.6, 6.4, flat('#5a3a22')); orb(c.x - 13, 8, fz + 3, 4, flat('#3f8f3a')); orb(c.x - 11, 9, fz + 2, 2.6, flat('#4a9a3c'));
  for (const s of [-1, 1]) { solid(box(16, 8.6, 9, flat(s < 0 ? '#e8d9b6' : '#b9c7d8'), c.x + s * 28, 4.3, c.z - 4)); const r = box(17, 0.6, 9.6, flat('#4b4f5c'), c.x + s * 28, 9, c.z - 4); for (const x of [-4, 4]) box(2.6, 3, 0.2, EMIT('#ffe3a0', 0.5), c.x + s * 28 + x, 4.4, c.z + 0.6), box(0.3, 1.2, 0.3, flat('#2d3138'), c.x + s * 28 + x * 0.1, 0.6, c.z + 0.7); }
})();

// ---------- avatars: 6 blocks, code-drawn faces ----------

// ---------- clothes: front-of-torso textures so a shirt is a heart tee, a knit, stripes, a blazer with a tie or a hoodie ----------
const SHIRT_CACHE = new Map();
export function shirtTex(style, base, accent = '#ffffff') {
  const key = style + base + accent; if (SHIRT_CACHE.has(key)) return SHIRT_CACHE.get(key);
  const t = ctex(512, 512, (g) => {
    g.scale(2, 2); const w = 256, h = 256; // drawn on a 256 grid, stored at 512
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    if (style === 'knit') { g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 4; for (let x = 6; x < w; x += 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(0, h - 34, w, 34); g.fillRect(0, 0, w, 20); }
    if (style === 'stripes') { g.fillStyle = accent; for (let y = 30; y < h; y += 56) g.fillRect(0, y, w, 24); }
    if (style === 'heart') { g.fillStyle = accent; g.beginPath(); g.moveTo(128, 196); g.bezierCurveTo(48, 140, 74, 74, 128, 112); g.bezierCurveTo(182, 74, 208, 140, 128, 196); g.fill(); }
    if (style === 'jacket') { g.fillStyle = '#f4f0ea'; g.beginPath(); g.moveTo(88, 0); g.lineTo(168, 0); g.lineTo(128, 150); g.closePath(); g.fill();
      g.fillStyle = accent; g.beginPath(); g.moveTo(118, 18); g.lineTo(138, 18); g.lineTo(144, 60); g.lineTo(128, 150); g.lineTo(112, 60); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(88, 0); g.lineTo(64, 0); g.lineTo(122, 170); g.lineTo(128, 150); g.closePath(); g.fill(); g.beginPath(); g.moveTo(168, 0); g.lineTo(192, 0); g.lineTo(134, 170); g.lineTo(128, 150); g.closePath(); g.fill();
      g.fillStyle = '#d8b24a'; for (const y of [190, 226]) { g.beginPath(); g.arc(128, y, 8, 0, 7); g.fill(); } }
    if (style === 'bandtee') { // printed metal-band tee (an original made-up band, "VOID BLOOM"): jagged claws around a diamond, jagged letters under it
      g.strokeStyle = accent; g.fillStyle = accent; g.lineWidth = 5; g.lineJoin = 'miter';
      for (let i = 0; i < 18; i++) { const a = -Math.PI / 2 + (i - 8.5) * 0.17, r0 = 18, r1 = 58 + ((i * 7) % 5) * 14; g.beginPath(); g.moveTo(128 + Math.cos(a - 0.05) * r0, 96 + Math.sin(a - 0.05) * r0); g.lineTo(128 + Math.cos(a) * r1, 96 + Math.sin(a) * r1); g.lineTo(128 + Math.cos(a + 0.05) * r0, 96 + Math.sin(a + 0.05) * r0); g.closePath(); g.fill(); }
      g.beginPath(); g.moveTo(128, 70); g.lineTo(150, 98); g.lineTo(128, 126); g.lineTo(106, 98); g.closePath(); g.fillStyle = base; g.fill(); g.stroke();
      g.font = '900 38px Impact, Arial Black, sans-serif'; g.textAlign = 'center'; g.fillStyle = accent; g.fillText('VOID BLOOM', 128, 176); g.lineWidth = 2; g.strokeText('VOID BLOOM', 128, 176);
      for (let x = 40; x < 220; x += 14) { g.beginPath(); g.moveTo(x, 184); g.lineTo(x + 3, 184 + 8 + ((x * 3) % 11)); g.lineTo(x + 7, 184); g.fill(); } }
    if (style === 'uniform') { // school blazer: white shirt V, light-blue bow tie, notch lapels, chest badge
      g.fillStyle = '#f4f0ea'; g.beginPath(); g.moveTo(92, 0); g.lineTo(164, 0); g.lineTo(128, 130); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.moveTo(92, 0); g.lineTo(62, 0); g.lineTo(120, 190); g.lineTo(128, 130); g.closePath(); g.fill(); g.beginPath(); g.moveTo(164, 0); g.lineTo(194, 0); g.lineTo(136, 190); g.lineTo(128, 130); g.closePath(); g.fill();
      g.fillStyle = accent; g.beginPath(); g.moveTo(128, 30); g.lineTo(96, 14); g.lineTo(96, 48); g.closePath(); g.fill(); g.beginPath(); g.moveTo(128, 30); g.lineTo(160, 14); g.lineTo(160, 48); g.closePath(); g.fill(); g.beginPath(); g.arc(128, 31, 8, 0, 7); g.fill();
      g.fillStyle = '#d8b24a'; g.beginPath(); g.arc(176, 150, 10, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(172, 146, 8, 3); }
    if (style === 'cardigan') { // knitted cardigan with polka dots and a button placket
      g.fillStyle = accent; for (let y = 16; y < h; y += 38) for (let x = (y / 38 % 2) * 19 + 10; x < w; x += 38) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(0,0,0,.14)'; g.lineWidth = 3; for (let x = 6; x < w; x += 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(122, 0, 12, h); g.fillStyle = '#f2e8d0'; for (const y of [40, 100, 160, 220]) { g.beginPath(); g.arc(128, y, 7, 0, 7); g.fill(); } }
    if (style === 'sailor') { // sailor collar with a ribbon (base = blouse colour, accent = collar colour)
      g.fillStyle = accent; g.beginPath(); g.moveTo(36, 0); g.lineTo(220, 0); g.lineTo(128, 130); g.closePath(); g.fill(); g.fillStyle = base; g.beginPath(); g.moveTo(98, 0); g.lineTo(158, 0); g.lineTo(128, 62); g.closePath(); g.fill();
      g.strokeStyle = '#f4f0ea'; g.lineWidth = 5; g.beginPath(); g.moveTo(52, 10); g.lineTo(128, 118); g.lineTo(204, 10); g.stroke();
      g.fillStyle = '#d8242c'; g.beginPath(); g.moveTo(128, 82); g.lineTo(96, 66); g.lineTo(96, 100); g.closePath(); g.fill(); g.beginPath(); g.moveTo(128, 82); g.lineTo(160, 66); g.lineTo(160, 100); g.closePath(); g.fill(); g.beginPath(); g.arc(128, 83, 9, 0, 7); g.fill(); }
    if (style === 'leather') { // black leather jacket: lapels, a diagonal zip, light streaks
      g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.moveTo(40, 0); g.lineTo(96, 0); g.lineTo(118, 170); g.lineTo(80, 150); g.closePath(); g.fill(); g.beginPath(); g.moveTo(216, 0); g.lineTo(160, 0); g.lineTo(138, 170); g.lineTo(176, 150); g.closePath(); g.fill();
      g.strokeStyle = '#c9ccd4'; g.lineWidth = 6; g.beginPath(); g.moveTo(128, 0); g.lineTo(122, 256); g.stroke(); g.lineWidth = 3; for (let y = 6; y < 256; y += 14) { g.beginPath(); g.moveTo(118, y); g.lineTo(134, y); g.stroke(); }
      g.strokeStyle = '#c9ccd4'; g.lineWidth = 5; g.beginPath(); g.moveTo(170, 120); g.lineTo(212, 150); g.stroke(); g.fillStyle = '#c9ccd4'; g.beginPath(); g.arc(150, 20, 7, 0, 7); g.fill(); }
    if (style === 'hoodie') { g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(62, 150, 132, 70); g.strokeStyle = accent; g.lineWidth = 6; for (const x of [112, 144]) { g.beginPath(); g.moveTo(x, 6); g.lineTo(x, 70); g.stroke(); } }
    g.fillStyle = 'rgba(0,0,0,.10)'; g.fillRect(0, h - 10, w, 10);
  });
  SHIRT_CACHE.set(key, t); return t;
}
export const FACE_CACHE = new Map();
// v3: 512 px face, soft shading, three eye kinds.
//   kind 'dot'     = the plain big eyes (crowd, background people)
//   kind 'glasses' = white round lenses + tiny pupils + sweat drop (the nervous hero)
//   kind 'anime'   = coloured iris with gradient, heavy upper lid with a flick, two highlights, thin brows, small mouth (key girls, nan)
// extra expressions: 'sweat' (nervous), 'cool' (half-lidded, flat), 'content' (closed happy eyes ^ ^, tiny smile)
export function faceTex(skin, expr, blink = false, kind = 'dot', iris = '#4a2f22', opts = '') {   // opts: 'specs' thin rectangular glasses, 'shade' fringe shadow on the forehead
  const key = [skin, expr, blink, kind, iris, opts].join(); if (FACE_CACHE.has(key)) return FACE_CACHE.get(key);
  const t = ctex(512, 512, (g) => {
    g.scale(2, 2); const SP = opts.includes('specs'), SH = opts.includes('shade'); // everything below is drawn on a 256 grid
    g.fillStyle = skin; g.fillRect(0, 0, 256, 256); g.lineCap = 'round'; g.lineJoin = 'round';
    const sh = g.createRadialGradient(128, 118, 40, 128, 128, 190); sh.addColorStop(0, 'rgba(255,255,255,.10)'); sh.addColorStop(1, 'rgba(60,20,0,.16)'); g.fillStyle = sh; g.fillRect(0, 0, 256, 256); // soft volume
    if (SH) { const fs = g.createLinearGradient(0, 0, 0, 96); fs.addColorStop(0, 'rgba(50,25,25,.34)'); fs.addColorStop(1, 'rgba(50,25,25,0)'); g.fillStyle = fs; g.fillRect(0, 0, 256, 96); }
    const INK = '#2a1a14', EX = 86, EY = 118, EW = 82;
    const SOFT = kind === 'soft', CALM = kind === 'calm', A = kind === 'anime' || SOFT || CALM, GL = kind === 'glasses', M = A ? 0.6 : 1;   // M = how big the mouth and brow strokes are
    const irisDark = new THREE.Color(iris).multiplyScalar(0.45).getStyle(), irisLight = new THREE.Color(iris).lerp(new THREE.Color('#ffffff'), 0.45).getStyle();
    const blush = (x, a = 0.5) => { const r = g.createRadialGradient(x, 176, 2, x, 176, 30); r.addColorStop(0, `rgba(235,100,105,${a})`); r.addColorStop(1, 'rgba(235,100,105,0)'); g.fillStyle = r; g.fillRect(x - 34, 142, 68, 68); };
    const brow = (x, dy, tilt, w = 13) => { g.strokeStyle = INK; g.lineWidth = w * (A ? 0.55 : 1); g.beginPath(); g.moveTo(x - 26, EY - 40 + dy + tilt); g.quadraticCurveTo(x, EY - 48 + dy, x + 26, EY - 40 + dy - tilt); g.stroke(); };
    const closed = (x, up = false) => { g.strokeStyle = INK; g.lineWidth = A ? 6 : 7; g.beginPath(); if (up) g.arc(x, EY + 6, 19, 1.12 * Math.PI, 1.88 * Math.PI); else g.arc(x, EY - 4, 18, 0.12 * Math.PI, 0.88 * Math.PI); g.stroke(); };
    const eye = (x, { open = 1, look = 0, lid = 1 } = {}) => {
      if (blink || open <= 0.05) { closed(x); return; }
      const out = x < 128 ? -1 : 1;
      if (GL) { // lens, tiny pupil, thin frame
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x, EY, 27, 0, 7); g.fill();
        g.fillStyle = '#17100c'; g.beginPath(); g.arc(x + look, EY + 1, open > 1.1 ? 4.2 : 5.6, 0, 7); g.fill();
        if (open < 0.9) { g.save(); g.beginPath(); g.arc(x, EY, 27, 0, 7); g.clip(); g.fillStyle = skin; g.fillRect(x - 30, EY - 30, 60, 60 * (1 - open) * 0.9); g.restore(); }
        g.strokeStyle = '#1d1d22'; g.lineWidth = 5; g.beginPath(); g.arc(x, EY, 28, 0, 7); g.stroke(); return;
      }
      if (A) { // anime eye: tall, coloured iris, heavy lid with a flick
        if (CALM) open = Math.min(open, 0.62); const h = (SOFT ? 35 : 31) * Math.min(open, 1.15), w = SOFT ? 23 : 21;
        g.save(); g.beginPath(); g.ellipse(x, EY, w, h, 0, 0, 7); g.clip();
        g.fillStyle = '#f2f5fb'; g.fillRect(x - w, EY - h, 2 * w, 2 * h);
        const gr = g.createLinearGradient(0, EY - h, 0, EY + h); gr.addColorStop(0, irisDark); gr.addColorStop(0.5, iris); gr.addColorStop(1, irisLight);
        g.fillStyle = gr; g.beginPath(); g.ellipse(x + look, EY + 3, SOFT ? 17.5 : CALM ? 12.5 : 15, Math.min(h + 2, SOFT ? 30 : 26), 0, 0, 7); g.fill();
        g.fillStyle = '#0a0710'; g.beginPath(); g.ellipse(x + look, EY + 4, 6.5, 11, 0, 0, 7); g.fill();
        g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x - w, EY - h, 2 * w, h * 0.42); // shadow of the lid on the eye
        g.restore();
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x + look - 5, EY - 6, 5.2, 6.5, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x + look + 6, EY + 10, 2.6, 0, 7); g.fill(); if (SOFT) { g.beginPath(); g.arc(x + look - 10, EY + 5, 2.4, 0, 7); g.fill(); g.beginPath(); g.arc(x + look + 11, EY + 16, 1.9, 0, 7); g.fill(); }
        g.strokeStyle = INK; g.lineWidth = 7 * lid; g.beginPath(); g.ellipse(x, EY, w, h, 0, 1.08 * Math.PI, 1.92 * Math.PI); g.stroke();   // upper lid
        g.lineWidth = 5; g.beginPath(); g.moveTo(x + out * w, EY - 4); g.lineTo(x + out * (w + 9), EY - 12); g.stroke();            // lash flick
        return;
      }
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, EY, 23, 27 * open, 0, 0, 7); g.fill();
      g.fillStyle = iris; g.beginPath(); g.ellipse(x + look, EY + 2, 15, 19 * Math.min(1, open + 0.15), 0, 0, 7); g.fill();
      g.fillStyle = '#0c0806'; g.beginPath(); g.ellipse(x + look, EY + 3, 8, 11 * Math.min(1, open + 0.15), 0, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x + look - 5, EY - 6, 5.5, 0, 7); g.fill(); g.beginPath(); g.arc(x + look + 5, EY + 7, 2.6, 0, 7); g.fill();
      g.strokeStyle = INK; g.lineWidth = 7 * lid; g.beginPath(); g.ellipse(x, EY, 23, 27 * open, 0, 1.12 * Math.PI, 1.88 * Math.PI); g.stroke();
    };
    const sweat = () => { const x = EX + EW + 40, y = EY - 34; g.fillStyle = '#bfe6ff'; g.strokeStyle = '#5a9ac8'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y - 20); g.quadraticCurveTo(x + 15, y + 2, x, y + 14); g.quadraticCurveTo(x - 15, y + 2, x, y - 20); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - 4, y + 2, 2.6, 5, 0.3, 0, 7); g.fill(); };
    const nose = () => { g.strokeStyle = 'rgba(120,70,50,.45)'; g.lineWidth = A ? 3 : 5; g.beginPath(); g.moveTo(128, 150); g.quadraticCurveTo(122, 160, 130, 163); g.stroke(); };
    const L = EX, R = EX + EW;
    if (expr === 'sleep') { blush(L - 4, .35); blush(R + 4, .35); closed(L); closed(R); brow(L, 4, 0, 9); brow(R, 4, 0, 9); nose(); g.fillStyle = '#6a1a1a'; g.beginPath(); g.ellipse(128, 196, 10 * M, 8 * M, 0, 0, 7); g.fill(); return; }
    if (expr === 'tired' && !blink) { blush(L - 4, .25); blush(R + 4, .25);
      for (const x of [L, R]) { eye(x, { open: 0.55, lid: 1.4 }); g.strokeStyle = 'rgba(90,50,120,.55)'; g.lineWidth = 6; g.beginPath(); g.arc(x, EY + 22, 22, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); }
      brow(L, 6, 5, 11); brow(R, 6, 5, 11); nose(); g.strokeStyle = INK; g.lineWidth = 8 * M; g.beginPath(); g.moveTo(104, 198); g.lineTo(150, 194); g.stroke(); return; }
    const happy = expr === 'smile' || expr === 'grin' || expr === 'laugh' || expr === 'content';
    blush(L - 8, happy ? 0.65 : 0.4); blush(R + 8, happy ? 0.65 : 0.4);
    let bd = 0, tl = 0, o = { open: 1 };           // brow lift, brow tilt (positive = angry, negative = worried)
    if (expr === 'determined' || expr === 'frown') { tl = 9; bd = 4; o = { open: 0.85 }; }
    if (expr === 'yell') { tl = 12; bd = 2; o = { open: 0.8 }; }
    if (expr === 'sad') { tl = -9; bd = 2; o = { open: 0.95, look: 0 }; }
    if (expr === 'urgent') { tl = -8; bd = -8; o = { open: 1.18 }; }
    if (expr === 'shock') { tl = 0; bd = -12; o = { open: 1.25 }; }
    if (expr === 'smile' || expr === 'grin') { bd = -4; o = { open: 0.92 }; }
    if (expr === 'sweat') { tl = -8; bd = -6; o = { open: 1.05, look: -3 }; }
    if (expr === 'cool') { tl = 3; bd = 5; o = { open: 0.55, lid: 1.5 }; }
    if (expr === 'laugh' || expr === 'content') { for (const x of [L, R]) closed(x, true); g.strokeStyle = INK; if (expr === 'laugh') { brow(L, -6, -3); brow(R, -6, -3); } else { brow(L, -2, -2, 8); brow(R, -2, -2, 8); } }
    else { eye(L, o); eye(R, o); brow(L, bd, tl); brow(R, bd, -tl === 0 ? 0 : tl); }
    if (GL) { g.strokeStyle = '#1d1d22'; g.lineWidth = 5; g.beginPath(); g.moveTo(L + 28, EY - 2); g.lineTo(R - 28, EY - 2); g.stroke(); }
    if (SP) { g.strokeStyle = '#c9cdd8'; g.lineWidth = 4; for (const x of [L, R]) g.strokeRect(x - 31, EY - 24, 62, 48); g.beginPath(); g.moveTo(L + 31, EY - 10); g.lineTo(R - 31, EY - 10); g.stroke(); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(R + 22, EY - 22); g.lineTo(R + 25, EY - 14); g.lineTo(R + 33, EY - 11); g.lineTo(R + 25, EY - 8); g.lineTo(R + 22, EY); g.lineTo(R + 19, EY - 8); g.lineTo(R + 11, EY - 11); g.lineTo(R + 19, EY - 14); g.fill(); }
    if (expr === 'sweat') sweat();
    nose();
    g.save(); g.translate(128, 192); g.scale(M, M); g.translate(-128, -192); // small mouth for anime faces
    g.strokeStyle = INK; g.lineWidth = 9; g.beginPath();
    const mouth = (fill) => { g.fillStyle = fill; g.fill(); };
    switch (expr) {
      case 'smile': g.arc(128, 178, 30, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); break;
      case 'content': g.arc(128, 184, 18, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); break;
      case 'grin': g.moveTo(88, 186); g.quadraticCurveTo(128, 232, 168, 186); g.closePath(); mouth('#5a1212'); g.stroke(); g.fillStyle = '#fff'; g.fillRect(100, 188, 56, 11); break;
      case 'laugh': g.moveTo(84, 184); g.quadraticCurveTo(128, 246, 172, 184); g.closePath(); mouth('#5a1212'); g.stroke(); g.fillStyle = '#e8737b'; g.beginPath(); g.ellipse(128, 214, 20, 9, 0, 0, 7); g.fill(); break;
      case 'frown': case 'sad': g.arc(128, 222, 30, 1.2 * Math.PI, 1.8 * Math.PI); g.stroke(); break;
      case 'shock': g.fillStyle = '#4a0f0f'; g.ellipse(128, 200, 15, 21, 0, 0, 7); g.fill(); break;
      case 'urgent': case 'talk': g.fillStyle = '#4a0f0f'; g.ellipse(128, 198, 20, 13, 0, 0, 7); g.fill(); break;
      case 'yell': g.moveTo(92, 182); g.quadraticCurveTo(128, 238, 164, 182); g.closePath(); mouth('#4a0f0f'); g.stroke(); g.fillStyle = '#e8737b'; g.beginPath(); g.ellipse(128, 216, 17, 8, 0, 0, 7); g.fill(); break;
      case 'determined': g.moveTo(100, 196); g.lineTo(156, 196); g.stroke(); break;
      case 'sweat': g.moveTo(104, 198); g.quadraticCurveTo(116, 191, 128, 198); g.quadraticCurveTo(140, 205, 152, 197); g.stroke(); break;   // wobbly nervous line
      default: g.moveTo(106, 194); g.quadraticCurveTo(128, 200, 150, 194); g.stroke();
    }
    g.restore();
  });
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, metalness: 0 }); FACE_CACHE.set(key, m); return m;
}
export const shadowTex = ctex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0.8)'); g.fillStyle = gr; g.fillRect(4, 0, w - 8, h); });
export const shadowGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateX(Math.PI / 2);
export const dotGeo = new THREE.CircleGeometry(0.5, 24).rotateX(-Math.PI / 2);
export const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
export const dotMat = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
export const SHADOW_DIR = Math.atan2(0.766, 0.643); // same azimuth as SUN
export const NORTH_DIR = Math.atan2(0.25, 1); // the mayor's and inspectors' shadows run up the square, over the road and the houses

// ---------- hair v3: glossy hair material + spike / curl / hime styles ----------
const HAIRM = new Map();
export const hairMat = c => typeof c !== 'string' ? c : HAIRM.get(c) ?? (HAIRM.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.36, metalness: 0.06 })), HAIRM.get(c));
const CONE = new THREE.ConeGeometry(0.2, 1, 6), BALL = new THREE.SphereGeometry(1, 14, 10), UPY = new THREE.Vector3(0, 1, 0);
function spike(parent, m, base, dir, len, w) { // a hair spike: cone from base pointing along dir, base a little buried in the head
  const d = new THREE.Vector3(...dir).normalize(), s = new THREE.Mesh(CONE, m); s.scale.set(w, len, w);
  s.position.set(base[0], base[1], base[2]).addScaledVector(d, len * 0.42); s.quaternion.setFromUnitVectors(UPY, d); parent.add(s); return s;
}
function ball(parent, m, x, y, z, r) { const b = new THREE.Mesh(BALL, m); b.position.set(x, y, z); b.scale.setScalar(r); parent.add(b); return b; }
// ---------- sculpted hair: hair is built from LOCKS, tapered curved strands with a flat cross-section,
// instead of blocks and cones. A lock follows a Catmull-Rom curve through head-space points (head centre ~ (0, 0.66, 0), face towards +z),
// is wide at the root and pointed at the tip, and is shaded darker at the root and lighter at the tip.
let LOCK_TIP = null, LOCK_BASE = null; // two-tone hair: set while an avatar with hair2 is built (roots = hair colour, tips = hair2)
const LOCKM = new Map();
const LOCKTIP_M = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.62, metalness: 0.0, vertexColors: true, side: THREE.DoubleSide });
const lockMat = c => { const k = c.getHexString(); if (!LOCKM.has(k)) LOCKM.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.62, metalness: 0.0, vertexColors: true, side: THREE.DoubleSide })); return LOCKM.get(k); };
const hsh = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }; // deterministic 0..1, never touches rnd()
function lock(parent, m, pts, w = 0.26, th = 0.13, tp = 1.3) {
  if (LOCK_TIP) m = LOCKTIP_M;
  const cu = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), SEG = 12, SIDES = 8, pos = [], col = [], idx = [];
  const out = new THREE.Vector3(pts[0][0], pts[0][1] - 0.66, pts[0][2]).normalize(), B = new THREE.Vector3(), N = new THREE.Vector3();
  for (let i = 0; i <= SEG; i++) {
    const u = i / SEG, P = cu.getPoint(u), T = cu.getTangent(u); B.crossVectors(T, out); if (B.lengthSq() < 1e-4) B.set(1, 0, 0); B.normalize(); N.crossVectors(B, T).normalize();
    const k = i === SEG ? 0.02 : 1 - 0.9 * Math.pow(u, tp), shade = (0.6 + 0.4 * u) * (1 + 0.38 * Math.exp(-Math.pow((u - 0.3) / 0.13, 2))), tc = LOCK_TIP ? LOCK_BASE.clone().multiplyScalar(0.62).lerp(LOCK_TIP, Math.pow(u, 1.2)).multiplyScalar(1 + 0.38 * Math.exp(-Math.pow((u - 0.3) / 0.13, 2))) : null;
    for (let j = 0; j < SIDES; j++) { const a = j / SIDES * Math.PI * 2, c = Math.cos(a) * w * k, d = Math.sin(a) * th * k; pos.push(P.x + B.x * c + N.x * d, P.y + B.y * c + N.y * d, P.z + B.z * c + N.z * d); col.push(...(tc ? [tc.r, tc.g, tc.b] : [shade, shade, shade])); }
  }
  for (let i = 0; i < SEG; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES, c = (i + 1) * SIDES + (j + 1) % SIDES, d = (i + 1) * SIDES + j; idx.push(a, b, d, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const o = new THREE.Mesh(g, m); parent.add(o); return o;
}
export const ACTORS = [];
export function avatar({ outfit = null, accent = '#ffffff', skin = '#f5cd30', shirt = '#2c7be5', pants = '#2d3b55', hair = '#2b1a12', style = 'short', hat = null, scale = 1, shadow = 3, blinkOff = rnd() * 3, eyes = 'dot', iris = '#4a2f22', faceOpts = '', hair2 = null, acc = [], round = false, slim = false } = {}) {   // round: smooth anime head (not a box); slim: narrower body and limbs
  hair = hairMat(hair); LOCK_TIP = hair2 ? new THREE.Color(hair2) : null; LOCK_BASE = hair.color.clone(); if (hair2) hair = hairMat('#' + hair.color.clone().lerp(LOCK_TIP, 0.5).getHexString());
  const root = new THREE.Group(); root.scale.setScalar(scale); scene.add(root);
  const skinM = mat(skin);
  const blazer = outfit === 'jacket' || outfit === 'uniform';
  const torso = rb(2, 2, 1, shirt, 0, 3, 0, root, slim ? 0.45 : 0.3);
  if (outfit) { torso.material = [mat(shirt), mat(shirt), mat(shirt), mat(shirt), texMat(shirtTex(outfit, shirt, accent), { roughness: 0.7 }), mat(shirt)]; rb(2.06, 0.3, 1.06, blazer ? '#1b2331' : pants, 0, 2.15, 0, root, 0.12); if (blazer) { for (const sx of [-1, 1]) { const c = rb(0.5, 0.24, 0.24, '#f4f0ea', sx * 0.4, 3.86, 0.52, root, 0.09); c.rotation.z = sx * -0.5; } } }
  const limb = (x, y, m) => { const p = new THREE.Group(); p.position.set(x, y, 0); root.add(p); rb(1, 2, 1, m, 0, -1, 0, p, slim ? 0.48 : 0.3); return p; };
  const legL = limb(0.5, 2, pants), legR = limb(-0.5, 2, pants);
  const armL = limb(1.5, 3.9, skin), armR = limb(-1.5, 3.9, skin);
  rb(1.04, 0.95, 1.04, shirt, 0, -0.45, 0, armL, slim ? 0.48 : 0.28); rb(1.04, 0.95, 1.04, shirt, 0, -0.45, 0, armR, slim ? 0.48 : 0.28);
  if (outfit) for (const arm of [armL, armR]) rb(1.1, 0.2, 1.1, blazer ? '#f4f0ea' : accent === '#ffffff' ? '#f2efe8' : accent, 0, -0.95, 0, arm, 0.1);
  if (slim) { root.children.forEach(c => { if (c.isMesh) c.scale.x *= 0.84; }); for (const g of [legL, legR]) { g.scale.set(0.8, 1, 0.8); g.position.x *= 0.82; } for (const g of [armL, armR]) { g.scale.set(0.74, 1, 0.74); g.position.x *= 0.86; } }
  const head = new THREE.Group(); head.position.y = 4; root.add(head); if (round) { head.scale.setScalar(0.8); head.position.y = 3.98; }
  const headMats = [skinM, skinM, skinM, skinM, faceTex(skin, 'neutral', false, eyes, iris, faceOpts), skinM];
  const hm = round ? new THREE.Mesh(roundHeadGeo(), headMats[4]) : new THREE.Mesh(rgeo(1.3, 1.25, 1.25, 0.3), headMats); hm.position.y = 0.66; head.add(hm);
  // Hair blocks never share a face: the back/side/fringe blocks are a few cm narrower or set forward of the
  // top block. Coplanar faces z-fight, which shows as flickering stripes in the hair.
  if (style === 'short') { rb(1.4, 0.35, 1.35, hair, 0, 1.37, -0.02, head); rb(1.36, 0.8, 0.3, hair, 0, 1.0, -0.6, head); }
  if (style === 'bob') { rb(1.45, 0.4, 1.4, hair, 0, 1.38, 0, head); rb(0.3, 1.1, 1.3, hair, 0.72, 0.85, -0.03, head); rb(0.3, 1.1, 1.3, hair, -0.72, 0.85, -0.03, head); rb(1.41, 1.1, 0.3, hair, 0, 0.85, -0.63, head); rb(1.4, 0.3, 0.2, hair, 0, 1.15, 0.63, head); }
  if (style === 'pony') { rb(1.42, 0.35, 1.38, hair, 0, 1.38, 0, head); rb(1.38, 0.9, 0.3, hair, 0, 1.0, -0.63, head); rb(0.5, 1.4, 0.5, hair, 0, 0.6, -0.95, head); }
  if (style === 'curly') { rb(1.45, 0.5, 1.4, hair, 0, 1.38, 0, head, 0.22); for (let i = 0; i < 6; i++) rb(0.46, 0.5, 0.5, hair, -0.62 + i * 0.25, 1.08 + (i % 2) * 0.08, 0.62, head, 0.2); rb(1.44, 0.9, 0.34, hair, 0, 0.95, -0.62, head, 0.2); for (const sx of [-1, 1]) rb(0.3, 0.7, 1.0, hair, sx * 0.72, 1.0, -0.1, head, 0.14); }
  if (style === 'spiky') { rb(1.4, 0.4, 1.35, hair, 0, 1.36, 0, head, 0.18); for (let i = 0; i < 7; i++) { const sp = rb(0.3, 0.95, 0.3, hair, -0.55 + i * 0.185, 1.8 + (i % 3) * 0.08, ((i * 5) % 3 - 1) * 0.22, head, 0.12); sp.rotation.z = (i - 3) * 0.16; sp.rotation.x = ((i * 5) % 3 - 1) * 0.2; } rb(1.36, 0.8, 0.3, hair, 0, 1.0, -0.6, head, 0.16); }
  if (style === 'long') { rb(1.48, 0.45, 1.44, hair, 0, 1.38, 0, head, 0.22); rb(1.42, 0.35, 0.3, hair, 0, 1.18, 0.64, head, 0.14); rb(1.5, 2.1, 0.4, hair, 0, 0.35, -0.7, head, 0.22); for (const sx of [-1, 1]) { rb(0.34, 1.7, 1.2, hair, sx * 0.78, 0.55, -0.1, head, 0.16); rb(0.3, 0.5, 0.3, hair, sx * 0.56, 1.0, 0.64, head, 0.12); } }
  if (style === 'messy') { // black messy spikes: many cones over the crown, sides and back + a drooping fringe
    rb(1.44, 0.5, 1.4, hair, 0, 1.18, -0.02, head, 0.25); rb(1.4, 1.0, 0.4, hair, 0, 0.82, -0.58, head, 0.2); for (const sx of [-1, 1]) rb(0.3, 0.7, 1.0, hair, sx * 0.72, 1.0, -0.12, head, 0.14);
    for (let i = 0; i < 30; i++) { const th = i * 2.39996, y = 0.15 + 0.85 * ((i * 0.618) % 1), r = Math.sqrt(1 - y * y), d = [Math.cos(th) * r, y, Math.sin(th) * r];
      if (d[2] > 0.45 && d[1] < 0.55) continue; // keep the face clear
      spike(head, hair, [d[0] * 0.66, 0.66 + d[1] * 0.64, d[2] * 0.64], [d[0] * 1.1, d[1] * 1.3 + 0.7, d[2] * 1.1], 0.85 + ((i * 7) % 5) * 0.14, 1.45 + (i % 3) * 0.3); }
    for (const [x, tilt] of [[-0.5, -0.5], [-0.2, -0.15], [0.12, 0.2], [0.42, 0.45]]) spike(head, hair, [x, 1.22, 0.55], [tilt, -0.45, 0.8], 0.55, 1.2); }   // fringe over the forehead
  if (style === 'hime') { // long straight silver hair, blunt fringe, cheek locks, a long back sheet
    rb(1.5, 0.52, 1.48, hair, 0, 1.2, -0.01, head, 0.26); rb(1.46, 0.44, 0.2, hair, 0, 1.1, 0.68, head, 0.1);   // crown + blunt fringe down to the brows
    for (const sx of [-1, 1]) { rb(0.3, 1.5, 1.3, hair, sx * 0.8, 0.5, -0.06, head, 0.15); rb(0.2, 1.7, 0.26, hair, sx * 0.8, -0.05, 0.52, head, 0.09); } // side hair + cheek locks
    rb(1.56, 2.7, 0.4, hair, 0, -0.12, -0.72, head, 0.2); }
  if (style === 'swept') { // long tan hair with a side-swept fringe
    rb(1.5, 0.52, 1.48, hair, 0, 1.2, -0.01, head, 0.26); const f = rb(1.1, 0.4, 0.2, hair, -0.2, 1.12, 0.68, head, 0.1); f.rotation.z = 0.28; rb(0.5, 0.62, 0.2, hair, -0.62, 0.9, 0.67, head, 0.1);
    for (const sx of [-1, 1]) rb(0.3, 1.5, 1.3, hair, sx * 0.8, 0.5, -0.06, head, 0.15); rb(0.24, 1.4, 0.3, hair, 0.72, 0.15, 0.5, head, 0.1); rb(1.56, 2.4, 0.4, hair, 0, -0.1, -0.72, head, 0.2); }
  if (['tousled', 'spikeboy', 'layered', 'straightlong', 'bobcut', 'sidepart'].includes(style)) { // sculpted locks
    const L = lockMat(hair.color), mirror = f => [-1, 1].forEach(f), long = style === 'layered' || style === 'straightlong';
    rb(1.52, 0.66, 1.48, hair, 0, 1.1, -0.02, head, 0.36); rb(1.46, 0.95, 0.4, hair, 0, 0.82, -0.6, head, 0.2); mirror(sx => rb(0.3, 0.75, 1.0, hair, sx * 0.74, 0.98, -0.1, head, 0.14)); // scalp
    if (style === 'tousled' || style === 'spikeboy') { // messy black clumps (hero boy): clumps fan out over the crown with a curl, a drooping fringe, side and nape tufts
      for (let i = 0; i < (style === 'spikeboy' ? 58 : 40); i++) {
        const th = i * 2.39996, ph = 0.1 + 1.05 * ((i * 0.618) % 1), sp = Math.sin(ph), d = [Math.cos(th) * sp, Math.cos(ph), Math.sin(th) * sp];
        if (d[2] > 0.35 && ph > 0.75) continue; // keep the face clear
        const r0 = [d[0] * 0.6, 0.66 + d[1] * 0.6, d[2] * 0.58], len = (style === 'spikeboy' ? 0.95 : 0.6) + (style === 'spikeboy' ? 0.6 : 0.4) * hsh(i), c = (i % 2 ? 1 : -1) * (0.06 + 0.1 * hsh(i + 9)), tx = -Math.sin(th), tz = Math.cos(th), up = (style === 'spikeboy' ? 0.34 : 0.18) * Math.cos(ph) + 0.02, sag = 0.5 * len * (1 - Math.cos(ph));
        lock(head, L, [r0, [r0[0] + d[0] * 0.3 * len, r0[1] + (0.2 + up) * len, r0[2] + d[2] * 0.3 * len], [r0[0] + d[0] * 0.7 * len + tx * c * 0.6, r0[1] + (0.36 + up) * len, r0[2] + d[2] * 0.7 * len + tz * c * 0.6], [r0[0] + d[0] * len + tx * c * 1.2, r0[1] + (0.3 + up) * len - sag, r0[2] + d[2] * len + tz * c * 1.2]], 0.34, 0.16, 1.1);
      }
      [[-0.5, -0.3], [-0.28, -0.12], [-0.05, 0], [0.18, 0.12], [0.4, 0.25], [0.58, 0.4]].forEach(([x, sw]) => lock(head, L, [[x * 0.8, 1.25, 0.2], [x, 1.3, 0.58], [x + sw * 0.5, 1.13, 0.85], [x + sw, 0.98, 0.88]], 0.2, 0.1, 1));
      mirror(sx => lock(head, L, [[sx * 0.6, 1.0, 0.1], [sx * 0.72, 0.85, 0.3], [sx * 0.75, 0.7, 0.5], [sx * 0.7, 0.58, 0.58]], 0.14, 0.09, 1));
    }
    if (style === 'sidepart') { // short side-parted hair, swept to one side (the uniform boys)
      for (let i = 0; i < 7; i++) lock(head, L, [[-0.3 + i * 0.05, 1.26, 0.05], [0.0 + i * 0.07, 1.34, 0.4], [0.4 + i * 0.05, 1.2, 0.62 - i * 0.03], [0.72 + i * 0.01, 0.9 - i * 0.04, 0.4 - i * 0.04]], 0.22, 0.11, 1.1);
      [-0.55, -0.35, -0.15].forEach(x => lock(head, L, [[x, 1.25, 0.2], [x, 1.3, 0.6], [x + 0.1, 1.2, 0.84], [x + 0.15, 1.08, 0.86]], 0.16, 0.09, 1));
    }
    if (long || style === 'bobcut') {
      const len = style === 'bobcut' ? 0.72 : 1;  // bob: strands stop at the jaw and curl in
      if (style === 'layered') { // side-parted, a wide fringe swept across the forehead over one eye, two long front strands, a bun
        [0, 1, 2, 3].forEach(i => lock(head, L, [[-0.3, 1.27, 0.12], [-0.1 + i * 0.05, 1.3, 0.58], [0.1 + i * 0.07, 1.08, 0.88], [0.02 + i * 0.1, 0.86 - i * 0.07, 0.9]], 0.42, 0.11, 2.4));
        [0, 1].forEach(i => lock(head, L, [[-0.3, 1.26, 0.1], [-0.55, 1.25, 0.5], [-0.72 + i * 0.05, 0.9, 0.62], [-0.68, 0.3, 0.64]], 0.22, 0.1, 1));
        ball(head, hair, 0, 1.2, -0.66, 0.33); ball(head, hair, 0, 1.0, -0.8, 0.22);
      } else { // curtain fringe
        [-3, -2, -1, 0, 1, 2, 3].forEach(i => { const x = i * 0.19; lock(head, L, [[x * 0.9, 1.25, 0.2], [x, 1.29, 0.58], [x * 1.12, 1.12, 0.82], [x * 1.18, 0.98, 0.86]], 0.26, 0.1, 2.2); });
      }
      mirror(sx => [0, 1].forEach(i => lock(head, L, [[sx * 0.6, 1.05, 0.2 - i * 0.2], [sx * 0.76, 0.7, 0.45 - i * 0.15], [sx * (0.8 - 0.1 * (style === 'bobcut')), 0.7 - 0.8 * len, 0.6 - i * 0.2], [sx * (0.74 - 0.2 * (style === 'bobcut')), 0.7 - 1.7 * len, 0.56 - i * 0.2], [sx * (0.7 - 0.25 * (style === 'bobcut')), 0.7 - 2.1 * len, 0.5 - i * 0.2]], 0.2, 0.1, 1.2)));
      for (let i = 0; i < 9; i++) { const x = (i - 4) * 0.15; lock(head, L, [[x * 0.9, 1.1, -0.4], [x * 1.05, 0.7, -0.78], [x * 1.1 * (1 - 0.15 * (style === 'bobcut')), 0.7 - 0.9 * len, -0.86], [x * 1.05 * (1 - 0.25 * (style === 'bobcut')), 0.7 - 1.9 * len - 0.1 * hsh(i), -0.82 + 0.1 * (style === 'bobcut')]], 0.2, 0.11, 1.2); }
    }
  }
  if (style === 'wolf' || style === 'messyfringe') { // layered hair, a long side fringe over one eye, face-framing locks, flyaway strands
    const L = lockMat(hair.color), mirror = f => [-1, 1].forEach(f), boy = style === 'messyfringe';
    rb(1.52, 0.66, 1.48, hair, 0, 1.1, -0.02, head, 0.36); rb(1.46, 0.95, 0.4, hair, 0, 0.82, -0.6, head, 0.2); mirror(sx => rb(0.3, 0.75, 1.0, hair, sx * 0.74, 0.98, -0.1, head, 0.14));
    if (boy) for (let i = 0; i < 20; i++) { const th = i * 2.39996, ph = 0.1 + 0.9 * ((i * 0.618) % 1), sp = Math.sin(ph), d = [Math.cos(th) * sp, Math.cos(ph), Math.sin(th) * sp]; if (d[2] > 0.3 && ph > 0.7) continue;
      const r0 = [d[0] * 0.6, 0.66 + d[1] * 0.6, d[2] * 0.58], len = 0.55 + 0.4 * hsh(i + 3), c = (i % 2 ? 1 : -1) * (0.1 + 0.15 * hsh(i + 9)), tx = -Math.sin(th), tz = Math.cos(th);
      lock(head, L, [r0, [r0[0] + d[0] * 0.3 * len, r0[1] + 0.2 * len, r0[2] + d[2] * 0.3 * len], [r0[0] + d[0] * 0.7 * len + tx * c * 0.6, r0[1] + 0.3 * len, r0[2] + d[2] * 0.7 * len + tz * c * 0.6], [r0[0] + d[0] * len + tx * c, r0[1] + 0.12 * len, r0[2] + d[2] * len + tz * c]], 0.3, 0.14, 1.1); }
    for (let i = 0; i < 11; i++) { const f = i / 10; lock(head, L, [[-0.4 + f * 0.1, 1.27, 0.1], [-0.25 + f * 0.55, 1.32, 0.52], [0.0 + f * 0.7 + 0.04 * hsh(i), 1.12, 0.86], [-0.05 + f * 0.85 + 0.06 * hsh(i + 4), (boy ? 0.72 : 0.84) - f * 0.06 - 0.05 * hsh(i + 8), 0.9]], 0.15, 0.07, 1.6); }   // a soft side-swept fringe: many thin strands
    mirror(sx => [0, 1].forEach(i => lock(head, L, [[sx * 0.6, 1.05, 0.15], [sx * (0.78 + i * 0.04), 0.7, 0.5], [sx * (0.82 + i * 0.05), 0.1, 0.64], [sx * (0.76 + i * 0.06), -(boy ? 0.2 : 0.9) - 0.3 * i, 0.58]], 0.17, 0.08, 1.4)));
    for (let i = 0; i < (boy ? 6 : 10); i++) { const x = (i - (boy ? 2.5 : 4.5)) * (boy ? 0.22 : 0.15), len = boy ? 0.5 : 1.3 + 0.3 * hsh(i);
      lock(head, L, [[x * 0.9, 1.1, -0.4], [x * 1.05, 0.7, -0.78], [x * 1.15 + (i % 2 ? 0.1 : -0.1), 0.7 - len * 0.5, -0.86], [x * 1.1 + (i % 2 ? 0.2 : -0.2), 0.7 - len, -0.8 + 0.1 * hsh(i + 5)]], 0.2, 0.11, 1.3); }
    for (let i = 0; i < (boy ? 0 : 4); i++) { const sx = i % 2 ? 1 : -1; lock(head, L, [[sx * 0.3, 1.25, 0.3], [sx * (0.45 + 0.08 * i), 1.4, 0.4], [sx * (0.7 + 0.08 * i), 1.2, 0.45], [sx * (0.85 + 0.08 * i), 0.9 - 0.08 * i, 0.4]], 0.05, 0.03, 1.2); }
  }
  if (style === 'curlwig') { // white curled wig: puffy top, three curls each side, curls at the back
    ball(head, hair, 0, 1.2, 0, 0.78); for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) ball(head, hair, sx * 0.78, 0.9 - i * 0.28, 0.0, 0.26); ball(head, hair, 0, 0.82, -0.62, 0.55);
    for (let i = 0; i < 5; i++) ball(head, hair, -0.5 + i * 0.25, 1.0, 0.62, 0.2); }
  if (hat === 'top') { rb(1.8, 0.12, 1.8, '#111', 0, 1.36, 0, head); rb(1.2, 1.4, 1.2, '#111', 0, 2.1, 0, head); rb(1.22, 0.25, 1.22, '#8b1e1e', 0, 1.55, 0, head); }
  if (hat === 'hard') { rb(1.5, 0.5, 1.5, '#f6c514', 0, 1.5, 0, head); rb(1.6, 0.1, 1.9, '#f6c514', 0, 1.27, 0.15, head); }
  if (hat === 'cap') { rb(1.45, 0.4, 1.4, '#1f3a68', 0, 1.42, 0, head); rb(1.3, 0.12, 0.8, '#1f3a68', 0, 1.27, 0.95, head); }
  if (hat === 'net') { rb(1.45, 0.45, 1.4, '#e9e9e9', 0, 1.4, 0, head); }
  if (hat === 'fire') { rb(1.55, 0.6, 1.55, '#c0281f', 0, 1.55, 0, head); rb(1.9, 0.1, 2.3, '#c0281f', 0, 1.27, -0.1, head); rb(0.5, 0.45, 0.08, '#f1c40f', 0, 1.6, 0.8, head); }
  LOCK_TIP = null;
  for (const k of acc) { // accessories
    if (k === 'bow') { const bm = flat('#f4a6c0'); for (const s2 of [-1, 1]) { const w = rb(0.34, 0.2, 0.08, bm, -0.55 + s2 * 0.2, 1.14, 0.64, head, 0.04); w.rotation.z = s2 * 0.5; } rb(0.14, 0.14, 0.1, bm, -0.55, 1.14, 0.66, head, 0.04); }
    if (k === 'clip') { const a1 = rb(0.38, 0.07, 0.08, flat('#e8e8f0'), 0.46, 1.04, 0.72, head, 0.03); a1.rotation.z = 0.3; const a2 = rb(0.3, 0.07, 0.08, flat('#d9242c'), 0.46, 0.94, 0.72, head, 0.03); a2.rotation.z = -0.3; }
    if (k === 'headphones') { const wm = flat('#f4f4f7'); const band = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.09, 8, 28, Math.PI), wm); band.scale.set(0.86, 1.02, 1); band.position.set(0, 0.64, 0); head.add(band);
      for (const s2 of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.34, 22), wm); c.rotation.z = Math.PI / 2; c.position.set(s2 * 0.86, 0.6, 0); head.add(c); const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 22), flat('#2a2d36')); c2.rotation.z = Math.PI / 2; c2.position.set(s2 * 1.05, 0.6, 0); head.add(c2); } }
    if (k === 'beret') { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.8, 0.26, 24), flat('#15151c')); b.position.set(0.05, 1.42, 0.05); b.rotation.z = 0.12; head.add(b); rb(0.12, 0.14, 0.12, flat('#15151c'), 0.05, 1.6, 0.05, head, 0.04); }
    if (k === 'choker') rb(1.1, 0.16, 0.7, flat('#15151c'), 0, 3.93, 0.03, root, 0.06);
    if (k === 'hood') { rb(2.2, 1.7, 0.9, shirt, 0, 4.55, -0.8, root, 0.4); for (const s2 of [-1, 1]) rb(0.5, 0.5, 1.2, shirt, s2 * 1.0, 4.0, -0.2, root, 0.2); }
  }
  const sh = new THREE.Mesh(shadowGeo, shadowMat); scene.add(sh);
  const dot = new THREE.Mesh(dotGeo, dotMat); scene.add(dot);
  const a = { root, head, hm, headMats, round, legL, legR, armL, armR, scale, skin, eyes, iris, faceOpts, sh, dot, shadow, blinkOff, props: {} };
  ACTORS.push(a); return a;
}
// ---------- glow: per-actor emissive body + a soft additive halo ----------
export const glowTex = ctex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,250,215,1)'); r.addColorStop(0.3, 'rgba(255,225,130,.6)'); r.addColorStop(1, 'rgba(255,190,70,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
export const DIM_HEAD = Array(6).fill(mat('#26262e'));
export function addGlow(a) {
  a.glowMats = [];
  a.root.traverse(o => { if (!o.isMesh || o === a.hm) return; o.material = o.material.clone(); o.material.userData.base = o.material.color.clone(); o.material.emissive.set('#ffcf6b'); a.glowMats.push(o.material); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.position.y = 3; s.visible = false; a.root.add(s); a.glowSpr = s; return a;
}
// ---------- frost: addFrost(a) once per actor, then put(a, { frost: 0..1 }) turns the whole person ice-blue and glossy with a cold glow ----------
const ICE = new THREE.Color('#cfeeff');
export function addFrost(a) {
  a.frostMats = [];
  a.root.traverse(o => { if (!o.isMesh || o === a.hm) return; const arr = Array.isArray(o.material), cl = (arr ? o.material : [o.material]).map(m => { const c = m.clone(); c.userData.base = c.color.clone(); c.userData.rough = c.roughness; a.frostMats.push(c); return c; }); o.material = arr ? cl : cl[0]; });
  return a;
}
// ---------- anime look: smooth round head, cel (toon) shading with an ink outline, stone-from-the-feet effect ----------
let ROUNDHEAD = null;
function roundHeadGeo() { // an egg-shaped head, the face texture projected flat from the front (edges of the texture are plain skin)
  if (ROUNDHEAD) return ROUNDHEAD;
  const g = new THREE.SphereGeometry(1, 56, 40), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const chin = Math.max(0, -y); const taper = 1 - 0.26 * Math.pow(chin, 1.4);
    x *= 0.69 * taper; z *= 0.67 * (1 - 0.12 * chin); y *= 0.66; p.setXYZ(i, x, y, z); uv.setXY(i, 0.5 + x / 1.3, 0.5 + y / 1.25); }
  g.computeVertexNormals(); ROUNDHEAD = g; return g;
}
const TOON_GRAD = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 1; const g = c.getContext('2d'); ['#a9a9b8', '#c9c9d6', '#e6e6ef', '#ffffff'].forEach((col, i) => { g.fillStyle = col; g.fillRect(i, 0, 1, 1); }); const t = new THREE.CanvasTexture(c); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; })();
const OUTLINE_M = new THREE.MeshBasicMaterial({ color: '#2a1c26', side: THREE.BackSide });
const TOONC = new Map();
function toonOf(m) { // a toon copy of a material (cached by source), keeps the map and vertex colours
  if (TOONC.has(m)) return TOONC.get(m);
  const t = new THREE.MeshToonMaterial({ color: m.color.clone(), map: m.map ?? null, gradientMap: TOON_GRAD, vertexColors: !!m.vertexColors, side: m.side }); TOONC.set(m, t); return t;
}
export function animeStyle(a, { outline = true, thick = 0.03 } = {}) { // call right after avatar(), before addFrost / addStone
  a.toon = true; const list = []; a.root.traverse(o => { if (o.isMesh && o !== a.sh && o !== a.dot) list.push(o); });
  for (const o of list) {
    o.material = Array.isArray(o.material) ? o.material.map(m => toonOf(m)) : toonOf(o.material);
    if (outline && o.geometry.attributes.normal) { const g = o.geometry.clone(), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * thick, p.getY(i) + n.getY(i) * thick, p.getZ(i) + n.getZ(i) * thick);
      const ol = new THREE.Mesh(g, OUTLINE_M); ol.position.copy(o.position); ol.quaternion.copy(o.quaternion); ol.scale.copy(o.scale); o.parent.add(ol); }
  }
  return a;
}
// stone from the feet up: addStone(a) once (after animeStyle), then put(a, { stone: 0..1 }); 0 = flesh, 1 = stone to the top of the head's neck
const STONEC = new THREE.Color('#8f9199');
export function addStone(a) {
  a.stoneMats = []; a.root.updateMatrixWorld(true);
  a.root.traverse(o => { if (!o.isMesh || o === a.hm || o === a.sh || o === a.dot || o.material === OUTLINE_M) return; const y = new THREE.Vector3(); o.getWorldPosition(y); const yy = (y.y - a.root.position.y) / a.scale;
    const arr = Array.isArray(o.material), cl = (arr ? o.material : [o.material]).map(m => { const c = m.clone(); c.userData.base = c.color.clone(); a.stoneMats.push([c, yy]); return c; }); o.material = arr ? cl : cl[0]; });
  return a;
}
export function prop(a, name, obj, parentKey = 'root') { (parentKey === 'root' ? a.root : a[parentKey]).add(obj); a.props[name] = obj; obj.visible = false; return obj; }

// put(actor, pose) — every pose is a function of time only
export function put(a, p) {
  const o = a.root, s = a.scale, t = p.t ?? 0;
  o.visible = true;
  const x = p.x ?? 0, z = p.z ?? 0;
  o.position.set(x, p.y ?? groundY(x, z), z);
  o.rotation.set(0, p.ry ?? 0, 0);
  if (p.lie) o.rotation.set(-Math.PI / 2, 0, p.ry ?? 0); // on its back, face up, head toward -z (ry turns it on the bed)
  const w = p.walk ?? 0, ph = p.phase ?? t * 7;
  const sw = Math.sin(ph) * 0.8 * w;
  o.position.y += Math.abs(Math.cos(ph)) * 0.18 * w * s;
  for (const k of ['legL', 'legR', 'armL', 'armR']) a[k].rotation.set(0, 0, 0);
  a.legL.rotation.x = sw; a.legR.rotation.x = -sw;
  a.armL.rotation.x = -sw * 0.9 + (p.armL ?? 0); a.armR.rotation.x = sw * 0.9 + (p.armR ?? 0);
  a.armL.rotation.z = p.armLz ?? 0; a.armR.rotation.z = p.armRz ?? 0;
  if (p.sit) { a.legL.rotation.x = a.legR.rotation.x = -Math.PI / 2; o.position.y += (p.seatY ?? 1.5) - 2 * s; }
  a.head.rotation.set(p.nod ?? 0, p.look ?? 0, p.tilt ?? 0);
  let face = p.face ?? 'neutral';
  if (face === 'talk' || p.talking) face = (Math.sin(t * 22) > 0 ? (face === 'talk' ? 'talk' : face) : (p.talkRest ?? 'neutral'));
  const blink = ((t + a.blinkOff) % 3.4) < 0.13 && !['shock', 'laugh'].includes(face);
  a.hm.material = a.round ? (a.toon ? toonOf(faceTex(a.skin, face, blink, a.eyes, a.iris, a.faceOpts)) : faceTex(a.skin, face, blink, a.eyes, a.iris, a.faceOpts)) : a.headMats.map((m, i) => i === 4 ? faceTex(a.skin, face, blink, a.eyes, a.iris, a.faceOpts) : m);
  for (const k in a.props) a.props[k].visible = !!(p.props && p.props.includes(k));
  if (a.glowMats) { // glow = lit from inside, dim = fades to a silhouette (only actors given addGlow)
    const gl = p.glow ?? 0, dm = p.dim ?? 0;
    a.glowMats.forEach(m => { m.color.copy(m.userData.base).multiplyScalar(1 - 0.85 * dm); m.emissiveIntensity = gl * 0.3; });
    a.glowSpr.visible = gl > 0.02; a.glowSpr.scale.setScalar(3 + gl * 5.5); a.glowSpr.material.opacity = clamp(0.12 + gl * 0.3);
    if (dm > 0.5) a.hm.material = DIM_HEAD;
  }
  if (a.stoneMats) { const lv = (p.stone ?? 0) * 6.6; a.stoneMats.forEach(([m, y]) => { const k = clamp((lv - y) / 0.9 + 0.5); m.color.copy(m.userData.base).lerp(STONEC, 0.92 * k); }); }
  if (a.frostMats) { const f = p.frost ?? 0; a.frostMats.forEach(m => { m.color.copy(m.userData.base).lerp(ICE, 0.62 * f); m.roughness = m.userData.rough * (1 - 0.7 * f); if (m.emissive) { m.emissive.set('#7fcfff'); m.emissiveIntensity = 0.14 * f; } }); if (f > 0.5 && face !== 'shock') { /* frozen faces keep their last expression */ } }
  // the rule: shadow length = lies told. 0 = a dot.
  const L = p.shadow ?? a.shadow, gy = groundY(x, z) + 0.07;
  a.dot.visible = true; a.dot.position.set(x, gy, z); a.dot.scale.setScalar(1.6 * s);
  a.sh.visible = L > 0.3;
  if (a.sh.visible) { a.sh.position.set(x, gy + 0.005, z); a.sh.rotation.set(0, p.sdir ?? SHADOW_DIR, 0); a.sh.scale.set((2.2 + L * 0.09) * s, 1, L * s); }
}


// ---------- generic townsfolk (the short calls these, so the seeded colours stay in its order) ----------
export const SKINS = ['#f5cd30', '#e8b48a', '#c98b5e', '#8d5a3b', '#f2d0b0', '#6b4430'];
export const SHIRTS = ['#e94b3c', '#2c7be5', '#27ae60', '#f39c12', '#16a085', '#8e44ad', '#d35400', '#c0392b', '#2980b9', '#f1c40f'];
export const PANTS = ['#2d3b55', '#333', '#5b4636', '#1e5a3a', '#444c63'];
export const HAIRS = ['#2b1a12', '#5a3a1e', '#111', '#c48a3a', '#7a4a20'];
export function makeKids() { return Array.from({ length: 8 }, (_, i) => avatar({ skin: SKINS[i % 6], shirt: SHIRTS[(i + 3) % 10], pants: pick(PANTS), hair: pick(HAIRS), style: i % 3 === 1 ? 'pony' : 'short', scale: 0.8, shadow: 4 + rnd() * 6 })); }
export let crowd = [];
export function makeCrowd() { crowd = Array.from({ length: 22 }, (_, i) => avatar({ skin: SKINS[i % 6], shirt: SHIRTS[i % 10], pants: pick(PANTS), hair: pick(HAIRS), style: pick(['short', 'short', 'pony', 'bob']), hat: i % 7 === 3 ? 'cap' : null, scale: i % 4 === 0 ? 0.8 : 1, shadow: 3 + rnd() * 11 })); return crowd; }

// ---------- bus ----------
export const bus = new THREE.Group(); scene.add(bus);
export const busBody = new THREE.Group(); bus.add(busBody);
export const YEL = '#f7c21b';
box(16, 2.6, 5.6, YEL, 0, 2.5, 0, busBody); box(16.05, 0.3, 5.65, '#111', 0, 3.3, 0, busBody); box(16, 0.6, 5.6, YEL, 0, 6.1, 0, busBody);
for (let x = -7.8; x <= 6; x += 2.3) for (const z of [-2.75, 2.75]) box(0.35, 2.4, 0.2, YEL, x, 4.8, z, busBody);
box(0.35, 2.4, 5.6, YEL, -7.85, 4.8, 0, busBody);
for (const z of [-2.6, 2.6]) box(0.3, 2.4, 0.4, YEL, 7.85, 4.8, z, busBody);
box(0.5, 1.6, 5.8, '#222', 8.1, 1.6, 0, busBody); box(0.2, 0.6, 1, '#fff6b0', 8.05, 2.8, -2, busBody); box(0.2, 0.6, 1, '#fff6b0', 8.05, 2.8, 2, busBody);
box(10, 1, 0.1, texMat(signTex('SCHOOL BUS', YEL, '#111')), -1, 2.4, 2.86, busBody); box(10, 1, 0.1, texMat(signTex('SCHOOL BUS', YEL, '#111')), -1, 2.4, -2.86, busBody);
export const wheelGeo = new THREE.CylinderGeometry(1.2, 1.2, 0.8, 18).rotateX(Math.PI / 2);
export const wheels = [-5, 5].flatMap(x => [-2.6, 2.6].map(z => { const w = new THREE.Mesh(wheelGeo, mat('#1b1b1b')); w.position.set(x, 1.2, z); bus.add(w); return w; }));
export const busKids = [];
for (let k = 0; k < 6; k++) for (const side of [-1, 1]) {
  const hd = new THREE.Mesh(BOX, [mat('#f5cd30'), mat('#f5cd30'), mat('#f5cd30'), mat('#f5cd30'), faceTex(SKINS[(k + side + 6) % 6], 'smile'), mat('#f5cd30')]);
  const skin = SKINS[(k * 2 + (side > 0 ? 1 : 0)) % 6]; hd.userData.skin = skin;
  hd.material = [mat(skin), mat(skin), mat(skin), mat(skin), faceTex(skin, 'smile'), mat(skin)];
  hd.scale.set(1.05, 1, 1); hd.position.set(-6.6 + k * 2.3, 4.55, side * 1.9); hd.rotation.y = side > 0 ? 0 : Math.PI; busBody.add(hd);
  box(1.6, 1.4, 0.8, SHIRTS[(k * 2 + side + 10) % 10], -6.6 + k * 2.3, 3.4, side * 1.9, busBody);
  busKids.push(hd);
}
export const balloons = Array.from({ length: 6 }, (_, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10), mat(BUNTING[i % 5])); b.position.set(-6 + i * 2.4, 9 + (i % 2) * 0.8, (i % 2 ? 1 : -1) * 1.5); bus.add(b); box(0.04, 2.6, 0.04, '#eee', b.position.x, 7.6 + (i % 2) * 0.4, b.position.z, bus); return b; });
export function attachDriver(a) { a.root.removeFromParent(); bus.add(a.root); bus.userData.driver = a; } // the driver rides with the bus
export function busState(x, t, { dip = 0, face = 'smile', speed = 1 } = {}) {
  bus.visible = true; bus.position.set(x, 0, -2.5); busBody.rotation.z = dip;
  wheels.forEach(w => w.rotation.z = -x / 1.2);
  balloons.forEach((b, i) => b.position.y = 9 + (i % 2) * 0.8 + Math.sin(t * 2.4 + i) * 0.2);
  busKids.forEach((h, i) => h.material[4] = faceTex(h.userData.skin, face, ((t + i * 0.7) % 3.1) < 0.12));
  const driver = bus.userData.driver; if (!driver) return;
  put(driver, { x: 5.4, z: -1.5, y: 0, ry: Math.PI / 2, sit: true, seatY: 2.6, armR: -1.2, armL: -1.2, face, t, shadow: 0 });
  driver.root.position.set(5.4, -0.1, -1.5); driver.dot.visible = false; driver.sh.visible = false;
}

// ---------- crowd modes ----------
export function crowdStreet(t, n = 22, xMin = -120, xMax = 60) {
  crowd.slice(0, n).forEach((a, i) => {
    const dir = i % 2 ? 1 : -1, span = xMax - xMin, v = 2.2 + (i % 5) * 0.35;
    const x = xMin + (((i * 37.7 + dir * v * t) % span) + span) % span, z = (i % 4 < 2 ? 6.5 : -6.5) + (i % 3 - 1) * 0.6;
    put(a, { x, z, ry: dir * Math.PI / 2, walk: 1, phase: t * v * 2.4 + i, t });
  });
}
export function crowdSquare(t, opts = {}) {
  crowd.slice(0, 16).forEach((a, i) => {
    const x = -12 + (i % 6) * 4.8 + (Math.floor(i / 6) % 2) * 2, z = -18 - Math.floor(i / 6) * 4.5;
    let ry = Math.PI + Math.atan2(-x * 0.1, 1);
    if (opts.ring) { const ang = i / 16 * Math.PI * 2, r = 7 + (i % 3) * 2.2; const cx = Math.cos(ang) * r, cz = -28 + Math.sin(ang) * r;
      const toNia = Math.atan2(-cx, -28 - cz); put(a, { x: cx, z: cz, ry: lerp(toNia, toNia + Math.PI, ease(opts.ring)), t, face: 'frown' }); return; }
    put(a, { x, z, ry, t, face: opts.face });
  });
}
export function crowdParade(t, face = 'smile', wave = true) {
  crowd.forEach((a, i) => {
    const north = i % 2 === 0, x = 20 + i * 2.6 + (i % 3) * 0.5, z = north ? 7 : -7.5;
    const w = wave && i % 3 !== 2;
    put(a, { x, z, ry: north ? Math.PI : 0, t, face, armR: w ? -2.9 : 0, armRz: w ? 0.35 * Math.sin(t * 9 + i) : 0, look: Math.sin(t * 0.7 + i) * 0.2 });
  });
}

// ---------- camera ----------
export function cam(u, from, to, lookFrom, lookTo, fov = 50, up = [0, 1, 0], t = 0) {
  const e = ease(u);
  camera.up.set(...up);
  camera.position.set(lerp(from[0], to[0], e), lerp(from[1], to[1], e), lerp(from[2], to[2], e));
  camera.position.x += Math.sin(t * 1.3) * 0.03; camera.position.y += Math.sin(t * 1.7 + 1) * 0.03; // a breath of handheld
  camera.fov = fov; camera.updateProjectionMatrix();
  const look = V(lerp(lookFrom[0], lookTo[0], e), lerp(lookFrom[1], lookTo[1], e), lerp(lookFrom[2], lookTo[2], e));
  camera.lookAt(look); fitSun(look, camera.position.distanceTo(look)); LAST_LOOK.copy(look);
}
export const LAST_LOOK = V(0, 0, 0); // what the camera is aimed at (used by the blocked-view check)
export const UPZ = [0, 0, 1];
// camera variety . Call roll/whip AFTER cam(); they only turn the camera, so LAST_LOOK and the check still hold.
export const roll = a => camera.rotateZ(a); // dutch (tilted) angle, a in radians, ~0.1 to 0.2
export function whip(s, dir = 1, dur = 0.18, amt = 0.8) { const k = clamp(s / dur); if (k < 1) camera.rotateY(dir * amt * (1 - k) ** 3); } // whip-pan landing on the shot in its first dur seconds
export function closeUp(u, at, dir, d0, d1, fov = 26, t = 0) { // extreme close-up: from at + dir*d0 pushing in to at + dir*d1
  const n = V(...dir).normalize(), p = d => [at[0] + n.x * d, at[1] + n.y * d, at[2] + n.z * d];
  cam(u, p(d0), p(d1), at, at, fov, undefined, t);
}
export function lowHero(u, at, dir, dist = 6, fov = 68, t = 0) { // low camera near the ground looking up at the subject, slight push in
  const n = V(dir[0], 0, dir[1]).normalize(), p = d => [at[0] + n.x * d, 0.7, at[2] + n.z * d];
  cam(u, p(dist), p(dist * 0.85), at, at, fov, undefined, t);
}
export function orbit(u, c, r, h, a0, a1, fov = 46, t = 0) { // slow orbit around c (angle in radians from +x towards +z)
  const a = lerp(a0, a1, ease(u)), p = [c[0] + r * Math.cos(a), h, c[2] + r * Math.sin(a)];
  cam(0, p, p, c, c, fov, undefined, t);
}

// ---------- looks: day / night / dawn, blendable (a short calls setLook in its reset hook if it changes) ----------
export const LOOKS = {
  day:   { top: '#3f9bf0', mid: '#8fd0ff', bot: '#d9f1ff', fog: '#d4efff', hs: '#dcefff', hg: '#7a8f5c', hemi: 1.05, sunC: '#fff0d4', sun: 3.7, exp: 1.1, glow: 0 },
  night: { top: '#0a1430', mid: '#1b2d5e', bot: '#3a5590', fog: '#1d2b52', hs: '#8ea6e8', hg: '#2b3550', hemi: 1.5, sunC: '#b8cbff', sun: 2.0, exp: 1.3, glow: 1 }, // Roblox night: blue and readable, not black
  dawn:  { top: '#33549b', mid: '#e89a72', bot: '#ffd59c', fog: '#e4b08c', hs: '#ffd8b4', hg: '#5f6c4d', hemi: 0.95, sunC: '#ffb27a', sun: 2.6, exp: 1.08, glow: 0.25 },
};
export const skyCanvas = ctex(4, 512, () => {}); scene.background = skyCanvas;
export const WIN = mat('#bfe3ff'), BULB = mat('#fff3c4');
export const bulbs = LAMP_POS.map(([x, z]) => box(0.7, 0.3, 0.5, BULB, x, 6.7, z));
export let LOOK = LOOKS.day;
export const col = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
// Inverse of three r169's ACESFilmicToneMapping (OutputPass applies it to the sky, renderer.render does not).
const ACES_IN = new THREE.Matrix3().set(0.59719, 0.35458, 0.04823, 0.07600, 0.90834, 0.01566, 0.02840, 0.13383, 0.83777);
const ACES_OUT = new THREE.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602);
const ACES_IN_INV = ACES_IN.clone().invert(), ACES_OUT_INV = ACES_OUT.clone().invert();
const rrtInv = y => { y = clamp(y, 0, 1.01); const A = 1 - 0.983729 * y, B = 0.0245786 - 0.432951 * y, C = -0.000090537 - 0.238081 * y; return (-B + Math.sqrt(B * B - 4 * A * C)) / (2 * A); };
export const acesFwd = (c, exp) => { // for the self-check only
  const v = V(c.r, c.g, c.b).multiplyScalar(exp / 0.6).applyMatrix3(ACES_IN), f = x => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.4329510) + 0.238081);
  const o = V(f(v.x), f(v.y), f(v.z)).applyMatrix3(ACES_OUT); return new THREE.Color(clamp(o.x), clamp(o.y), clamp(o.z));
};
export function unACES(c, exp) { // linear colour c -> linear colour that ACES(exposure exp) maps back to c
  const v = V(c.r, c.g, c.b).applyMatrix3(ACES_OUT_INV), w = V(rrtInv(v.x), rrtInv(v.y), rrtInv(v.z)).applyMatrix3(ACES_IN_INV).multiplyScalar(0.6 / exp);
  return new THREE.Color(Math.max(0, w.x), Math.max(0, w.y), Math.max(0, w.z));
}
export function setLook(a = 'day', b = a, k = 0) {
  const A = LOOKS[a], B = LOOKS[b], n = (x, y) => lerp(x, y, k);
  LOOK = { hemi: n(A.hemi, B.hemi) };
  const g = skyCanvas.image.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512);
  const sk = c => POST ? unACES(c, n(A.exp, B.exp)) : c; // the post pipeline tone-maps the sky too; pre-correct so it looks as before
  gr.addColorStop(0, '#' + sk(col(A.top, B.top, k)).getHexString()); gr.addColorStop(0.55, '#' + sk(col(A.mid, B.mid, k)).getHexString()); gr.addColorStop(1, '#' + sk(col(A.bot, B.bot, k)).getHexString());
  g.fillStyle = gr; g.fillRect(0, 0, 4, 512); skyCanvas.needsUpdate = true;
  scene.fog.color.copy(col(A.fog, B.fog, k));
  sky.color.copy(col(A.hs, B.hs, k)); sky.groundColor.copy(col(A.hg, B.hg, k)); sky.intensity = LOOK.hemi;
  sunLight.color.copy(col(A.sunC, B.sunC, k)); sunLight.intensity = n(A.sun, B.sun);
  renderer.toneMappingExposure = n(A.exp, B.exp);
  const glow = n(A.glow, B.glow);
  WIN.emissive.set('#ffc36b'); WIN.emissiveIntensity = glow * 1.6;
  BULB.emissive.set('#fff1b8'); BULB.emissiveIntensity = glow * 3; bulbs.forEach(b => b.visible = glow > 0.05);
}
setLook('day');

// ---------- 2D overlays over the 3D : thought bubbles and a phone-chat cut-in ----------
// def.bubble = { icon: 'trophy', x: 0.68, y: 0.26, tail: 'bl', at: 0.1 }  (x, y = bubble centre as a fraction of the frame)
// def.phone  = { name: 'Mom', msgs: [['in', 'where are you?'], ['out', 'omw']], x: 0.5, y: 0.36, at: 0.05 }
// Both are kept inside the title-safe box: below the watermark (top 230 px), above the caption (top 1200 px).
const OL = '#1c1c28';
export const ICONS = { // original vector art, viewBox 0 0 100 100
  trophy: `<path d="M28 24H15c0 15 8 21 15 21M72 24h13c0 15-8 21-15 21" fill="none" stroke="#7a5200" stroke-width="6"/><path d="M28 16h44v16c0 16-10 26-22 26S28 48 28 32z" fill="#ffc83a" stroke="#7a5200" stroke-width="4"/><path d="M38 22v10c0 8 4 14 9 16" fill="none" stroke="#fff3b0" stroke-width="5" stroke-linecap="round"/><rect x="44" y="57" width="12" height="13" fill="#ffc83a" stroke="#7a5200" stroke-width="4"/><rect x="29" y="69" width="42" height="14" rx="3" fill="#8a5a2b" stroke="#4a2e12" stroke-width="4"/>`,
  heart: `<path d="M50 86C20 64 11 47 13 34c2-12 12-19 23-19 7 0 11 4 14 9 3-5 7-9 14-9 11 0 21 7 23 19 2 13-7 30-37 52z" fill="#ff4d6d" stroke="#8a1030" stroke-width="4"/><ellipse cx="32" cy="34" rx="7" ry="10" transform="rotate(-30 32 34)" fill="#ffc2cf"/>`,
  cake: `<rect x="20" y="50" width="60" height="32" rx="5" fill="#f7d9a8" stroke="#6b3e1e" stroke-width="4"/><path d="M20 56c6 8 10 8 15 0s10 8 15 0 10 8 15 0 10 8 15 0v-6H20z" fill="#ff7aa8" stroke="#6b3e1e" stroke-width="3"/><rect x="46" y="28" width="8" height="22" fill="#59b7ff" stroke="#1f4d7a" stroke-width="3"/><path d="M50 10c6 7 6 13 0 17-6-4-6-10 0-17z" fill="#ffb12e" stroke="#a55a00" stroke-width="3"/>`,
  potato: `<path d="M22 58c-4-18 10-36 30-38 20-2 32 12 30 30-2 20-18 32-36 30-14-1-22-10-24-22z" fill="#c98f4e" stroke="#5e3b17" stroke-width="4"/><circle cx="40" cy="42" r="3" fill="#7a4d22"/><circle cx="60" cy="54" r="3.5" fill="#7a4d22"/><circle cx="46" cy="66" r="2.5" fill="#7a4d22"/><circle cx="66" cy="36" r="2.5" fill="#7a4d22"/>`,
  burger: `<path d="M18 46c0-18 14-28 32-28s32 10 32 28z" fill="#f0a640" stroke="#6b3e1e" stroke-width="4"/><path d="M16 50h68l-6 7-7-6-7 6-7-6-7 6-7-6-7 6-7-6-7 6z" fill="#5fc24a" stroke="#2d6b1f" stroke-width="3"/><rect x="18" y="57" width="64" height="11" rx="5" fill="#7a3e1c" stroke="#3d1d0a" stroke-width="3"/><path d="M18 70h64c0 8-6 12-14 12H32c-8 0-14-4-14-12z" fill="#f0a640" stroke="#6b3e1e" stroke-width="4"/><circle cx="38" cy="30" r="2" fill="#fff6d6"/><circle cx="52" cy="26" r="2" fill="#fff6d6"/><circle cx="62" cy="34" r="2" fill="#fff6d6"/>`,
  phone: `<rect x="30" y="10" width="40" height="80" rx="8" fill="#2a2a36" stroke="${OL}" stroke-width="4"/><rect x="35" y="19" width="30" height="58" rx="3" fill="#e9f2ff"/><rect x="38" y="25" width="17" height="8" rx="4" fill="#c9ced8"/><rect x="45" y="38" width="17" height="8" rx="4" fill="#3b8cff"/><rect x="38" y="51" width="13" height="8" rx="4" fill="#c9ced8"/><circle cx="50" cy="84" r="3" fill="#777"/>`,
  question: `<text x="50" y="80" text-anchor="middle" font-family="Arial Black, Arial" font-weight="900" font-size="82" fill="#ffcf3a" stroke="#7a5200" stroke-width="4" paint-order="stroke">?</text>`,
  lightbulb: `<path d="M50 14c-17 0-28 12-28 27 0 11 7 17 11 23 2 3 3 6 3 9h28c0-3 1-6 3-9 4-6 11-12 11-23 0-15-11-27-28-27z" fill="#ffe45c" stroke="#8a6a00" stroke-width="4"/><rect x="37" y="73" width="26" height="14" rx="4" fill="#9aa3ad" stroke="#4b525a" stroke-width="4"/><path d="M42 52l8-10 8 10" fill="none" stroke="#c99a00" stroke-width="4"/><path d="M50 2v6M82 16l-5 5M18 16l5 5M94 42h-7M6 42h7" stroke="#ffcf3a" stroke-width="5" stroke-linecap="round"/>`,
};
const CLOUD = [[-92, 8, 70], [-42, -46, 80], [40, -50, 78], [96, -2, 70], [52, 50, 72], [-42, 54, 70], [0, 2, 98]];
const TAILS = { bl: [[-118, 122, 24], [-150, 162, 14]], br: [[118, 122, 24], [150, 162, 14]], tl: [[-118, -118, 24], [-150, -156, 14]], tr: [[118, -118, 24], [150, -156, 14]] };
const backOut = u => { const c = 1.9; u = clamp(u); return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; };
const olEl = document.getElementById('bubble');
let olKey = '';
function overlay(def, s) {
  const b = def?.bubble, ph = def?.phone, dy = def?.day, po = def?.poll, ru = def?.rules, ct = def?.counter, ap = def?.app, key = JSON.stringify([b, ph, dy, po, ru, ct, ap]);
  if (key !== olKey) { olKey = key; olEl.innerHTML = (b ? bubbleHTML(b) : '') + (ph ? phoneHTML(ph) : '') + (dy ? dayHTML(dy) : '') + (po ? pollHTML(po) : '') + (ru ? rulesHTML(ru) : '') + (ct ? counterHTML(ct) : '') + (ap ? appHTML(ap) : ''); }
  if (dy) { const el = olEl.querySelector('.dy'), k = clamp((s - (dy.at ?? 0.05)) / 0.26); el.style.opacity = k > 0 ? 1 : 0; el.style.transform = `translateX(-50%) scale(${backOut(k)}) rotate(${-2 + Math.sin(s * 2.4) * 1.2}deg)`; }
  if (ru) { const at = ru.at ?? 0.05, every = ru.every ?? 0.9, el = olEl.querySelector('.rc'), k = ease(clamp((s - at) / 0.3));
    el.style.opacity = k > 0 ? 1 : 0; el.style.transform = `translateY(${(1 - k) * -420}px)`;
    olEl.querySelectorAll('.ri').forEach((r, i) => { const q = clamp((s - at - 0.45 - i * every) / 0.25); r.style.opacity = q > 0 ? 1 : 0; r.style.transform = `scale(${backOut(q)})`; }); }
  if (ct) { const at = ct.at ?? 0.05, dur = ct.dur ?? 1.2, el = olEl.querySelector('.ct'), k = clamp((s - at) / 0.22), v = Math.round(lerp(ct.from ?? 0, ct.to, ease(clamp((s - at) / dur))));
    el.style.opacity = k > 0 ? 1 : 0; el.style.transform = `translateX(-50%) scale(${backOut(k) * (1 + 0.05 * Math.sin(s * 14) * (v < ct.to ? 1 : 0))})`;
    olEl.querySelector('.cn').textContent = (ct.format === 'plain' ? String(v) : v.toLocaleString('en-US')) + (ct.suffix ?? ''); }
  if (ap) { const at = ap.at ?? 0.05, el = olEl.querySelector('.ap'), k = ease(clamp((s - at) / 0.3));
    el.style.opacity = k > 0 ? 1 : 0; el.style.transform = `translateY(${(1 - k) * 1000}px) rotate(${-3 * (1 - k)}deg)`;
    const bt = olEl.querySelector('.bt'); if (bt) { const q = ap.tap != null ? s - at - ap.tap : -1, press = q > 0 && q < 0.3 ? Math.sin(q / 0.3 * Math.PI) : 0; bt.style.transform = `scale(${1 - 0.1 * press + 0.025 * Math.sin(s * 6)})`; bt.style.filter = `brightness(${1 + 0.35 * press})`; }
    const lk = olEl.querySelector('.lk'); if (lk) { const L = ap.likes ?? { from: 1, to: 3000 }, v = Math.round(lerp(L.from, L.to, ease(clamp((s - at - 0.4) / (L.dur ?? 1.5))))); lk.textContent = v.toLocaleString('en-US') + (v === 1 ? ' like' : ' likes'); } }
  if (po) { const at = po.at ?? 0.1, pop = (sel, d) => { const el = olEl.querySelector(sel), k = clamp((s - at - d) / 0.28); if (el) { el.style.opacity = k > 0 ? 1 : 0; el.style.transform = `scale(${backOut(k)})`; } };
    const pd = olEl.querySelector('.pd'); pd.style.opacity = clamp((s - at) / 0.3) * 0.55;
    pop('.pk', 0); pop('.pp', 0.1); pop('.pt', 0.15); pop('.pa', 0.5); pop('.pb', 0.75); pop('.pc', 1.05); pop('.pf', 1.3); }
  if (b) { const el = olEl.querySelector('.tb'), k = clamp((s - (b.at ?? 0.08)) / 0.24);
    el.style.opacity = k > 0 ? 1 : 0; el.style.transform = `translateY(${Math.sin(s * 3) * 5}px) scale(${backOut(k)})`; }
  if (ph) { const el = olEl.querySelector('.ph'), k = ease(clamp((s - (ph.at ?? 0.05)) / 0.22));
    el.style.transform = `translateY(${(1 - k) * 900}px) rotate(-4deg)`;
    olEl.querySelectorAll('.msg').forEach((m, i) => m.style.opacity = s > (ph.at ?? 0.05) + 0.3 + i * 0.4 ? 1 : 0); }
}
const place = (x, y, w, h) => [clamp(x * W - w / 2, 108, 972 - w), clamp(y * H - h / 2, 230, 1150 - h)];
function bubbleHTML({ icon, x = 0.68, y = 0.28, tail = 'bl' }) {
  const [l, tp] = place(x, y, 400, 300), all = [...CLOUD, ...(TAILS[tail] ?? [])];
  const circ = (st) => all.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}" ${st}/>`).join('');
  return `<div class="tb" style="position:absolute;left:${l}px;top:${tp}px;width:400px;height:300px;transform-origin:${tail[1] === 'l' ? '10%' : '90%'} ${tail[0] === 'b' ? '100%' : '0%'}">
    <svg viewBox="-200 -150 400 300" width="400" height="300" style="overflow:visible;filter:drop-shadow(0 8px 10px rgba(0,0,0,0.3))">
    ${circ(`fill="${OL}" stroke="${OL}" stroke-width="14"`)}${circ('fill="#ffffff"')}
    <g transform="translate(-85 -88) scale(1.7)">${ICONS[icon] ?? ICONS.question}</g></svg></div>`;
}
function phoneHTML({ name = '', msgs = [], x = 0.5, y = 0.36 }) {
  const [l, tp] = place(x, y, 440, 760), esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  const rows = msgs.map(([side, txt]) => `<div class="msg" style="align-self:${side === 'out' ? 'flex-end' : 'flex-start'};max-width:78%;margin:8px 0;padding:16px 22px;border-radius:30px;font:700 34px/1.2 Arial,sans-serif;background:${side === 'out' ? '#3b8cff' : '#e3e6ec'};color:${side === 'out' ? '#fff' : '#1c1c28'}">${esc(txt)}</div>`).join('');
  return `<div class="ph" style="position:absolute;left:${l}px;top:${tp}px;width:440px;height:760px;box-sizing:border-box;padding:22px;border-radius:64px;background:#20202a;border:6px solid ${OL};box-shadow:0 18px 40px rgba(0,0,0,0.45)">
    <div style="height:100%;border-radius:44px;background:#f5f7fb;display:flex;flex-direction:column;overflow:hidden">
    <div style="padding:26px 0 16px;text-align:center;font:900 36px Arial,sans-serif;color:#1c1c28;border-bottom:3px solid #e3e6ec">${esc(name)}</div>
    <div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;padding:18px">${rows}</div></div></div>`;
}

const esc2 = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
// day label: S[k].day = { text: 'MONDAY', icon: 'phone' | any ICONS key, at }. A pill that pops in at the top.
function dayHTML({ text, icon }) {
  const ic = icon && ICONS[icon] ? `<svg viewBox="0 0 100 100" width="92" height="92" style="margin-right:14px">${ICONS[icon]}</svg>` : '';
  return `<div class="dy" style="position:absolute;left:50%;top:330px;display:flex;align-items:center;white-space:nowrap;font:900 96px/1 'Arial Black','Segoe UI Black',sans-serif;color:#ffb13b;-webkit-text-stroke:14px ${OL};paint-order:stroke fill;filter:drop-shadow(0 8px 10px rgba(0,0,0,.35))">${ic}<span>${esc2(text)}</span></div>`;
}
// A/B end card: S[k].poll = { kicker, part, title, hl, hlColor, a, b, cta, follow, at }. Title at the top, two pills, "comment A or B", "follow for part N+1". Hides the caption on that shot.
function pollHTML(p) {
  const hl = String(p.hl ?? '').toUpperCase().replace(/[^A-Z0-9']/g, ''), col = p.hlColor ?? '#4aa8ff';
  const title = String(p.title).toUpperCase().split(' ').map(w => w.replace(/[^A-Z0-9']/g, '') === hl ? `<span style="color:${col}">${esc2(w)}</span>` : esc2(w)).join(' ');
  const box = (cls, top, extra, inner) => `<div class="${cls}" style="position:absolute;${top};${extra}">${inner}</div>`;
  const pill = (cls, left, bg, k, txt) => box(cls, `left:${left}px;top:1170px`, `width:380px;height:104px;border-radius:52px;background:${bg};display:flex;align-items:center;justify-content:center;font:900 42px/1 'Arial Black',sans-serif;color:#fff;box-shadow:0 8px 0 rgba(0,0,0,.35)`, `<span style="margin-right:14px;opacity:.85">${k}</span>${esc2(String(txt).toUpperCase())}`);
  const C = 'left:108px;right:108px;text-align:center;font-family:\'Arial Black\',Arial,sans-serif';
  return `<div class="pd" style="position:absolute;inset:0;background:rgba(8,6,22,1);opacity:0"></div>
   ${box('pk', `top:330px;${C}`, 'color:#c9ccd8;font-size:28px;font-weight:800;letter-spacing:3px;line-height:1.25', esc2(String(p.kicker ?? '').toUpperCase()))}
   ${p.part ? box('pp', 'top:410px;left:50%;margin-left:-90px', 'width:180px;height:58px;border-radius:29px;background:#1e1e2c;border:3px solid #fff;color:#fff;font:900 30px/58px Arial Black,sans-serif;text-align:center', 'PART ' + p.part) : ''}
   ${box('pt', `top:500px;${C}`, 'color:#fff;font-size:100px;line-height:1.04;text-shadow:0 6px 0 rgba(0,0,0,.5)', title)}
   ${pill('pa', 108, '#ff4f8b', 'A', p.a)}${pill('pb', 592, '#3b8cff', 'B', p.b)}
   ${box('pc', `top:1316px;${C}`, 'color:#ffe14a;font-size:56px;text-shadow:0 5px 0 rgba(0,0,0,.5)', esc2(String(p.cta ?? 'COMMENT A OR B').toUpperCase()))}
   ${box('pf', 'top:1410px;left:50%;margin-left:-230px', 'width:460px;height:64px;border-radius:32px;border:3px solid #fff;color:#fff;font:900 28px/64px Arial Black,sans-serif;text-align:center', esc2(String(p.follow ?? 'FOLLOW FOR PART ' + ((p.part ?? 1) + 1)).toUpperCase()))}`;
}

// rules card: S[k].rules = { brand, sub, title, items: ['NO TOUCHING', { t: 'NOBODY FROM SCHOOL', hot: true }], at, every }. A white app-style card slides in
// from the top, the rules appear one at a time (every = seconds between them); `hot` turns a rule red (the one that gets broken).
function rulesHTML({ brand = '', sub = '', title = 'THE RULES', items = [], color = '#e0287d' }) {
  const rows = items.map((it, i) => { const t = typeof it === 'string' ? it : it.t, hot = typeof it !== 'string' && it.hot;
    return `<div class="ri" style="display:flex;align-items:center;margin-top:22px;opacity:0"><div style="flex:none;width:62px;height:62px;border-radius:14px;background:${hot ? '#e03a3a' : color};color:#fff;font:900 40px/62px 'Arial Black',sans-serif;text-align:center;margin-right:24px">${i + 1}</div><div style="font:900 46px/1.1 'Arial Black',sans-serif;color:${hot ? '#d62828' : '#15151f'}">${esc2(String(t).toUpperCase())}</div></div>`; }).join('');
  return `<div class="rc" style="position:absolute;left:120px;top:250px;width:840px;box-sizing:border-box;padding:34px 40px 40px;border-radius:44px;background:#fff;border:6px solid ${OL};box-shadow:0 18px 40px rgba(0,0,0,.4);opacity:0">
    ${brand ? `<div style="display:flex;align-items:center"><div style="flex:none;width:58px;height:58px;border-radius:50%;background:${color};margin-right:18px;position:relative"><svg viewBox="0 0 100 100" width="58" height="58"><path d="M50 74 C20 54 26 30 50 42 C74 30 80 54 50 74Z" fill="#fff"/></svg></div><div><div style="font:900 44px/1 'Arial Black',sans-serif;color:${color}">${esc2(brand.toUpperCase())}</div><div style="font:700 20px/1.3 Arial,sans-serif;letter-spacing:4px;color:#8a8a99">${esc2(sub.toUpperCase())}</div></div></div>` : ''}
    <div style="font:900 40px/1 'Arial Black',sans-serif;color:#15151f;margin-top:28px">${esc2(title.toUpperCase())}</div>${rows}</div>`;
}
// counter: S[k].counter = { label: 'SELFIES', from: 0, to: 381, at, dur, format: 'plain' | 'commas', suffix: '', color }. A label and a big number that counts up.
function counterHTML({ label = '', color = '#ffe14a' }) {
  return `<div class="ct" style="position:absolute;left:50%;top:300px;text-align:center;font-family:'Arial Black','Segoe UI Black',sans-serif;opacity:0;filter:drop-shadow(0 8px 10px rgba(0,0,0,.4))">
    <div style="font:900 52px/1 'Arial Black',sans-serif;color:#fff;letter-spacing:4px;-webkit-text-stroke:12px ${OL};paint-order:stroke fill">${esc2(label.toUpperCase())}</div>
    <div class="cn" style="font:900 190px/1.05 'Arial Black',sans-serif;color:${color};-webkit-text-stroke:22px ${OL};paint-order:stroke fill;white-space:nowrap">0</div></div>`;
}

// app card: a phone showing an app screen that slides up.
//   S[k].app = { kind: 'booking', brand, name, rating: 5, meta: '1 WEEK', button: 'BOOK NOW', tap: 1.2, at, color }   a profile card with stars and a button that gets tapped
//   S[k].app = { kind: 'post', page: 'OAKFIELD HIGH - SCHOOL PAGE', user: 'Nan', caption: 'MY GRANDSON\'S GIRLFRIEND!', liked: 'Liked by HEAD TEACHER and 2,999 others', likes: { from: 1, to: 3000, dur: 1.5 }, at, color }   a social post whose likes count up
function appHTML(a) {
  const col = a.color ?? '#e0287d', e = esc2, W = 540, H = 960;
  const frame = (inner) => `<div class="ap" style="position:absolute;left:${(1080 - W) / 2}px;top:230px;width:${W}px;height:${H}px;box-sizing:border-box;padding:20px;border-radius:70px;background:#20202a;border:6px solid ${OL};box-shadow:0 20px 44px rgba(0,0,0,.5);opacity:0"><div style="height:100%;border-radius:52px;background:#fff;overflow:hidden;position:relative;font-family:Arial,sans-serif"><div style="position:absolute;left:50%;top:10px;width:120px;height:30px;margin-left:-60px;border-radius:15px;background:#20202a"></div>${inner}</div></div>`;
  if (a.kind === 'post') {
    const head = `<div style="display:flex;align-items:center;padding:62px 22px 14px"><div style="width:52px;height:52px;border-radius:50%;background:${col};margin-right:14px"></div><div><div style="font:900 22px/1.2 'Arial Black',sans-serif;color:#15151f">${e(String(a.page ?? 'SCHOOL PAGE').toUpperCase())}</div><div style="font:700 20px/1.2 Arial,sans-serif;color:#8a8a99">${e(a.user ?? 'user')} \u2665</div></div></div>`;
    const pic = `<div style="height:440px;background:linear-gradient(#bfe3ff,#e6f4ff);position:relative"><div style="position:absolute;left:70px;top:150px;width:150px;height:170px;border-radius:40px;background:#14110f"></div><div style="position:absolute;left:84px;top:210px;width:122px;height:110px;border-radius:30px;background:#e9b48c"></div><div style="position:absolute;left:290px;top:140px;width:170px;height:190px;border-radius:60px;background:#f1f1f1"></div><div style="position:absolute;left:304px;top:210px;width:142px;height:120px;border-radius:34px;background:#eec7a4"></div><div style="position:absolute;left:0;right:0;bottom:0;height:90px;background:#a83a8f"></div></div>`;
    const foot = `<div style="padding:18px 22px"><div style="color:#e0283d;font:900 34px/1 Arial,sans-serif">\u2665 <span class="lk" style="color:#15151f;font:900 28px Arial,sans-serif">1 like</span></div><div style="font:900 26px/1.2 'Arial Black',sans-serif;color:${col};margin-top:12px">${e(String(a.caption ?? '').toUpperCase())}</div><div style="font:600 20px/1.3 Arial,sans-serif;color:#6a6a78;margin-top:10px">${e(a.liked ?? '')}</div></div>`;
    return frame(head + pic + foot);
  }
  const stars = '\u2605'.repeat(a.rating ?? 5);
  return frame(`<div style="padding:70px 30px 0;text-align:center"><div style="font:900 34px/1 'Arial Black',sans-serif;color:${col}">\u2665 ${e(String(a.brand ?? '').toUpperCase())}</div>
    <div style="margin:36px auto 0;width:420px;height:420px;border-radius:40px;background:linear-gradient(#ffd9ea,#ffb3d4);position:relative;overflow:hidden"><svg viewBox="0 0 100 100" width="420" height="420"><circle cx="50" cy="38" r="17" fill="#fff"/><path d="M16 96 C16 66 84 66 84 96Z" fill="#fff"/><text x="50" y="46" text-anchor="middle" font-size="22" font-weight="900" font-family="Arial Black" fill="${col}">?</text></svg></div>
    <div style="font:900 40px/1.1 'Arial Black',sans-serif;color:#15151f;margin-top:28px">${e(String(a.name ?? '').toUpperCase())}</div>
    <div style="font:700 26px/1.3 Arial,sans-serif;color:#8a8a99;margin-top:10px"><span style="color:#ffb400;letter-spacing:3px">${stars}</span> &nbsp;\u00b7&nbsp; ${e(String(a.meta ?? ''))}</div>
    <div class="bt" style="margin:34px auto 0;width:380px;height:92px;border-radius:46px;background:${col};color:#fff;font:900 38px/92px 'Arial Black',sans-serif;box-shadow:0 8px 0 rgba(0,0,0,.2)">${e(String(a.button ?? 'BOOK NOW').toUpperCase())}</div></div>`);
}

// ---------- frame loop ----------
export function run(S, { reset, caps2, avShadow = false } = {}) {   // caps2 = { hl: { word: '#color' }, group: 3 } turns on captions v2 (small bold phrases, one coloured keyword, optional S[k].sub line)
const capEl = document.getElementById('cap'), labelEl = document.getElementById('label');
function shotAt(t) { const sh = TL.shots; let k = sh.findIndex(x => t >= x.start && t < x.end); if (k < 0) k = t < sh[0].start ? 0 : sh.length - 1; return k; }
function setScene(t) {
  const k = shotAt(t), sh = TL.shots[k], def = S[k + 1];
  if (!def) throw new Error(`no staging for shot ${k + 1}`);
  ACTORS.forEach(a => { a.root.visible = false; a.sh.visible = false; a.dot.visible = false; });
  bus.visible = false; bridgeState(null, t); fxState(null, null); sky.intensity = LOOK.hemi;
  const s = t - sh.start, u = clamp(s / (sh.end - sh.start));
  reset?.(t, k + 1, s, u);
  waterTex.offset.set(0, -t * 0.02);
  flags.forEach((f, i) => f.rotation.y = Math.sin(t * 3 + i) * 0.35);
  def.stage(s, u, t); def.fx?.(s);
  const drv = bus.userData.driver; if (drv && !bus.visible) drv.root.visible = false;
  def.cam(s, u, t);
  return k;
}
const capCss = () => `position:absolute;left:108px;right:108px;top:${caps2.top ?? 1180}px;text-align:center;font:900 ${caps2.size ?? 70}px/1.12 'Arial Black','Segoe UI Black',sans-serif;color:#fff;text-shadow:0 4px 0 rgba(0,0,0,.85),0 0 18px rgba(0,0,0,.65);white-space:normal;transform-origin:50% 60%;letter-spacing:1px`;
let GRP = null; // phrase groups: up to `group` words, never across punctuation (w.br, set by prep), and split evenly: four words become 2 + 2, not 3 + 1
function caption2(t, def) {
  const ws = TL.words, n = caps2.group ?? 3, HL = caps2.hl ?? {}; let i = -1, html = '', pop = 1;
  if (!GRP) { GRP = []; let a = 0; ws.forEach((w, j) => { if (!w.br && j < ws.length - 1) return;
    const len = j + 1 - a, m = Math.ceil(len / n), at = g => a + Math.ceil(g * len / m);
    for (let g = 0; g < m; g++) for (let q = at(g); q < at(g + 1); q++) GRP[q] = [at(g), at(g + 1)];
    a = j + 1; }); }
  capEl.style.cssText = capCss();
  if (def?.poll) { capEl.innerHTML = ''; return; }
  for (let j = 0; j < ws.length; j++) if (ws[j].s <= t) i = j; else break;
  if (i >= 0) { const [g0, g1] = GRP[i], hold = Math.min(ws[g1]?.s ?? Infinity, ws[g1 - 1].e + 0.6);
    if (t <= hold) { html = ws.slice(g0, g1).map(w => { const c = HL[w.w.toLowerCase().replace(/[^a-z0-9']/g, '')]; return `<span${c ? ` style="color:${c}"` : ''}>${esc2(w.w.toUpperCase())}</span>`; }).join(' '); pop = 1 + 0.1 * clamp(1 - (t - ws[g0].s) / 0.12); } }
  if (def?.sub) html += `<div style="font:italic 600 42px/1.2 Georgia,'Times New Roman',serif;color:#f1f1f8;margin-top:16px;letter-spacing:0">${esc2(def.sub)}</div>`;
  capEl.innerHTML = html; capEl.style.transform = `scale(${pop})`;
}
function caption(t, def) {
  if (caps2) return caption2(t, def);
  const ws = TL.words; let i = -1;
  for (let j = 0; j < ws.length; j++) if (ws[j].s <= t) i = j; else break;
  if (i < 0 || t > (ws[i + 1]?.s ?? ws[i].e + 0.5)) { capEl.textContent = ''; return; }
  capEl.textContent = ws[i].w.toLowerCase();
  const pop = 1 + 0.16 * clamp(1 - (t - ws[i].s) / 0.09);
  capEl.style.transform = `scale(${pop})`;
}
window.renderAt = async (t, label = '') => {
  const k = setScene(t); caption(t, S[k + 1]); labelEl.textContent = label;
  const def = S[k + 1]; overlay(def, t - TL.shots[k].start);
  drawFrame(def);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  return true;
};
// camera check: never inside a building, wall, tree, deck or under the ground/water,
// and nothing (a person or a building) standing between the camera and what it's aimed at
window.checkCameras = () => {
  const issues = [];
  TL.shots.forEach((sh, k) => {
    for (const u of [0, 0.25, 0.5, 0.75, 0.999]) {
      const t = sh.start + u * (sh.end - sh.start); setScene(t);
      const p = camera.position;
      const inside = SOLIDS.find(b => b.clone().expandByScalar(0.25).containsPoint(p));
      if (inside) issues.push(`shot ${k + 1} u=${u}: camera inside a solid at ${p.toArray().map(v => v.toFixed(1))}`);
      if (town && p.y < groundY(p.x, p.z) + 0.3) issues.push(`shot ${k + 1} u=${u}: camera below ground/water (y=${p.y.toFixed(2)})`);
      const look = LAST_LOOK.clone(), dist = p.distanceTo(look), ray = new THREE.Ray(p.clone(), look.clone().sub(p).normalize()), hit = V(0, 0, 0), by = new Set();
      const blocks = b => !b.containsPoint(look) && ray.intersectBox(b, hit) && p.distanceTo(hit) < dist * 0.85;
      ACTORS.forEach(a => { if (a.root.visible && blocks(new THREE.Box3().setFromObject(a.root))) by.add('a person'); });
      SOLIDS.forEach(b => { if (blocks(b)) by.add('a building/tree'); });
      if (by.size) issues.push(`warn: shot ${k + 1} u=${u}: view crossed by ${[...by].join(' + ')} (fine if it's a deliberate foreground)`);
    }
  });
  return issues;
};
const avatarParts = new Set(); ACTORS.forEach(a => a.root.traverse(o => avatarParts.add(o)));
scene.updateMatrixWorld(true);
scene.traverse(o => {
  if (!o.isMesh) return;
  if (o.material === shadowMat || o.material === dotMat) { o.castShadow = o.receiveShadow = false; return; }
  o.receiveShadow = true;
  o.castShadow = avShadow ? (!(o.material === OUTLINE_M) && o !== water && !(o.material === shadowMat)) : (!avatarParts.has(o) && o.material !== MATS['#ffffff'] && o !== water && o.getWorldPosition(V(0, 0, 0)).z < 300);
});
window.__dbg = { scene, renderer, sunLight, camera };
window.READY = true;
}

