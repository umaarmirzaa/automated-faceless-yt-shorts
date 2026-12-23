// Prompt: "Make a science short about what your blood cells do when you cut your finger."
import { K, hsh, finish } from './anime.js';
import { FullScreenQuad } from './vendor/jsm/postprocessing/Pass.js';
const { THREE, scene, V, lerp, clamp, ease } = K, { sin, cos, PI } = Math;

K.clearWorld();
const UM = 0.31;            // true scale: 1 micrometre = 0.31 units, so a red cell (7.8 um) is 2.4 units wide
const R = 30 * UM;          // the vessel is 60 um wide

// ---------- the vessel: a winding path, and a way to name any place in it ----------
const path = new THREE.CatmullRomCurve3([[0, 0, 44], [0, 0, 22], [0, 1, 6], [0, 8, -5], [-1, 17, -14], [-4, 23, -31], [-11, 25, -56], [-24, 24, -92]].map(p => V(...p)));
const LONG = path.getLength(), frame = {};
function inside(d, a, r) {  // d = distance along the vessel, a = angle around it (0 right, PI/2 top), r = distance from the middle
  if (frame.d !== d) { const u = clamp(d / LONG), f = path.getTangentAt(u), side = V(-f.z, 0, f.x).normalize(); Object.assign(frame, { d, mid: path.getPointAt(u), side, up: side.clone().cross(f) }); }
  return frame.mid.clone().addScaledVector(frame.side, r * cos(a)).addScaledVector(frame.up, r * sin(a));
}

// ---------- living tissue: light sinks in, so edges glow, and nothing is perfectly smooth ----------
const NOISE = `
  float hash(vec3 p) { p = fract(p * .3183099 + .1) * 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) { vec3 i = floor(x), f = fract(x), o = vec3(0, 1, 0); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hash(i), hash(i + o.yxx), f.x), mix(hash(i + o.xyx), hash(i + o.yyx), f.x), f.y), mix(mix(hash(i + o.xxy), hash(i + o.yxy), f.x), mix(hash(i + o.xyy), hash(i + 1.), f.x), f.y), f.z); }
  float tiles(vec2 q) { vec2 i = floor(q), f = fract(q); float a = 9., b = 9.;
    for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) { vec2 g = vec2(x, y), c = mod(i + g, 14.); float d = length(g + vec2(hash(vec3(c, 1)), hash(vec3(c, 2))) - f); if (d < a) { b = a; a = d; } else b = min(b, d); }
    return smoothstep(0., .3, b - a) + .5 * exp(-a * a * 14.); }`;
function tissue(color, rim, height, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...opts });
  m.customProgramCacheKey = () => height;
  m.onBeforeCompile = s => {
    s.uniforms.rim = { value: new THREE.Color(rim) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vQ = uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec2 vQ; uniform vec3 rim;' + NOISE)
      .replace('#include <normal_fragment_maps>', `float h = ${height}; vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1);
        normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += rim * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.6);');
  };
  return m;
}

// ---------- the wall, with a tear in it ----------
const CUT = { d: 53, a: -PI / 2 + 0.03, w: 3.1, l: 3.9 };
const tear = (x, y) => { const q = Math.atan2(y / CUT.l, x / CUT.w); return Math.hypot(x / CUT.w, y / CUT.l) / (1 + 0.11 * sin(3 * q + 1) + 0.07 * sin(5 * q + 2) + 0.04 * sin(11 * q) + 0.02 * sin(23 * q)); }; // 1 = the torn edge
const lip = f => 1.5 * Math.exp(-Math.max(0, f - 1) * 3.2);              // the wall bends outward at the edge
const spot = (x, y, h) => inside(CUT.d + y, CUT.a + x / R, R - h);       // a place near the tear: x across, y along, h above the wall
const near = k => k * (0.3 + 0.7 * k * k);                               // -1..1 squeezed towards 0: more detail close to the tear
function wall(radius, size, fray, mat) {
  const g = new THREE.PlaneGeometry(2, 2, 420, 640), p = g.attributes.position, q = [], tint = [];
  for (let i = 0; i < p.count; i++) {
    const x = near(p.getX(i)) * PI * R, y = near(p.getY(i)) * (p.getY(i) > 0 ? LONG - CUT.d : CUT.d), a = CUT.a + x / R, d = CUT.d + y, f = tear(x, y) / size + fray * sin(47 * Math.atan2(y, x)) * sin(29 * Math.atan2(y, x) + 1);
    const folds = 0.35 * sin(7 * a + 0.12 * d) + 0.25 * sin(3 * a - 0.3 * d) + 0.2 * sin(0.5 * d), pale = Math.exp(-Math.max(0, f - 1) * 2.4);
    p.setXYZ(i, ...inside(d, a, radius + folds * clamp((f - 1) / 2) + lip(f))); q.push(x / R / 2 / PI, d / LONG); tint.push(1 + 0.6 * pale, 1 + 2.4 * pale, 1 + 2 * pale, f < 1 ? 0 : clamp((f - 1) * 8));
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 4)); g.computeVertexNormals();
  const o = new THREE.Mesh(g, mat); scene.add(o); return o;
}
const lining = wall(R, 1, 0, tissue('#a5303a', '#c8402e', '.10 * tiles(vec2(vQ.x * 14. + 7., vQ.y * 14.)) + .04 * noise(vP * 3.)', { side: THREE.DoubleSide, vertexColors: true, alphaTest: 0.5 }));
const collagen = wall(R + 1.5, 0.86, 0.05, tissue('#a8686a', '#c08078', '.10 * noise(vec3(vP.x * 5. + 3. * noise(vP), vP.y * 2., vP.z * 2.)) + .04 * noise(vP * 9.)', { side: THREE.DoubleSide, vertexColors: true, alphaTest: 0.5 }));

// ---------- red cells: the measured shape of a real one (Evans and Fung, 1972) ----------
const half = x => 0.5 * Math.sqrt(1 - x * x) * (0.81 + 7.83 * x * x - 4.39 * x ** 4);   // half the thickness in um; x = 0 centre, 1 rim
const outline = Array.from({ length: 41 }, (_, i) => { const a = PI * (1 - i / 40), x = Math.min(1, sin(a)); return new THREE.Vector2(3.91 * UM * x, UM * half(x) * Math.sign(cos(a))); });
const EYE = [V(0.4, 3.6, 13), V(0.2, 3.2, 11.4)], FLOW = 2.6, WHITE = [54.5, PI * 1.24], centre = spot(0, 0, 0), out = spot(0, 0, -1).sub(centre), FAR = inside(84, PI / 2, 2);
const rolling = t => inside(WHITE[0] + 0.8 * t, WHITE[1], R - 6 * UM - 0.3);   // white cells roll slowly along the wall
const flow = (c, t) => { const p = inside((c.d + FLOW * t) % LONG, c.a, c.r), away = p.clone().sub(rolling(t)); return p.addScaledVector(away.clone().normalize(), Math.max(0, 3.2 - away.length())); };   // red cells slide round the white one
const covers = (p, eye, at, wide) => { const look = at.clone().sub(eye), k = p.clone().sub(eye).dot(look) / look.lengthSq(); return k > 0 && k < 1 && p.distanceTo(eye.clone().addScaledVector(look, k)) < 1.5 + wide * k; };
const inTheWay = c => Array.from({ length: 17 }, (_, i) => i / 4).some(t => {   // true if the cell would ever hide the tear, the white cell or the far end, or touch the lens
  const eye = EYE[0].clone().lerp(EYE[1], t / 4), p = flow(c, t);
  return p.distanceTo(eye) < 3.6 || covers(p, eye, centre, 3.6) || covers(p, eye, rolling(t), 1.2) || covers(p, eye, FAR, 2.4);
});
const cells = [], SEED = 54000;
for (let i = SEED; cells.length < 950 && i < SEED + 9000; i++) {
  const c = { i, d: hsh(i, 1) * LONG, a: hsh(i, 2) * 2 * PI, r: Math.sqrt(hsh(i, 3)) * (R - 2.2) }; c.p = V(c.r * cos(c.a), c.r * sin(c.a), c.d);
  if (cells.every(o => o.p.distanceTo(c.p) > 2.45) && !inTheWay(c)) cells.push(c);     // no two can touch while they turn
}
const leaked = [[1.7, -1.9, 6], [-2.2, 1.2, 12], [1.6, 2.6, 20]].map(([x, y, far], i) => ({ i: i + 900, p: centre.clone().sub(EYE[1]).setLength(far).add(centre).add(V(x, y, 0)) }));   // these have already slipped out
const red = new THREE.InstancedMesh(new THREE.LatheGeometry(outline, 48), tissue('#ffffff', '#e8482f', '.02 * noise(vP * 7.)', { roughness: 0.45, emissive: '#4a0608' }), cells.length + leaked.length);
[...cells, ...leaked].forEach((c, i) => red.setColorAt(i, new THREE.Color().setHSL(0.985 + 0.02 * hsh(c.i, 7), 0.72, (c.p.isVector3 && i >= cells.length ? 0.5 : 1) * (0.32 + 0.1 * hsh(c.i, 8))))); red.frustumCulled = false; scene.add(red);

// ---------- platelets: 2 to 4 um, and spiky once they are awake ----------
function platelet(seed) {
  const g = new THREE.SphereGeometry(1, 96, 72), p = g.attributes.position, v = V(0, 0, 0), ARMS = 6;
  const arms = Array.from({ length: ARMS }, (_, i) => { const y = 1 - 2 * (i + 0.5) / ARMS, a = i * 2.4 + seed + 0.7 * hsh(i, seed); return V(Math.sqrt(1 - y * y) * cos(a), y, Math.sqrt(1 - y * y) * sin(a)); });   // well apart
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const o = v.clone().multiplyScalar(0.72 + 0.1 * sin(v.x * 4 + seed) * sin(v.y * 3 + seed * 2)); o.y *= 0.8;
    arms.forEach((a, k) => { const c = Math.max(0, v.dot(a)), w = c ** 30; o.addScaledVector(a, w * (0.35 + 1.1 * hsh(k, seed + 3))).addScaledVector(v.clone().addScaledVector(a, -c), -0.6 * w ** 0.4); }); // pull a thin arm out of the body
    p.setXYZ(i, o.x, o.y, o.z);
  }
  g.computeVertexNormals(); return g;
}
const gold = tissue('#f5c062', '#ffdf9c', '.03 * noise(vP * 4.)', { roughness: 0.5, emissive: '#6a3204' }), KINDS = [1, 2, 3, 4, 5].map(platelet), plates = [];
for (let i = 0; plates.length < 95 && i < 6000; i++) {
  const q = 2 * PI * hsh(i, 21), pile = 0.35 + 0.65 * Math.max(0, sin(q * 2 + 0.6)) ** 0.7, k = 1.2 - 0.55 * pile * hsh(i, 22), x = CUT.w * k * cos(q), y = CUT.l * k * sin(q);
  if (hsh(i, 25) > pile) continue;                                       // they gather in heaps, not in an even ring
  const p = spot(x, y, 0.7 * hsh(i, 23) - lip(tear(x, y)) * 0.75); if (plates.some(o => o.position.distanceTo(p) < 0.55)) continue;
  const o = new THREE.Mesh(KINDS[i % 5], gold); o.position.copy(p); o.scale.setScalar(1.25 * UM * (0.75 + 0.5 * hsh(i, 24))); o.rotation.set(i, i * 2, i * 3); o.userData = { seat: p, land: plates.length > 80 ? 0.2 + 3.2 * hsh(i, 26) : -9, from: V(3 * (hsh(i, 27) - 0.5), -3.2, 4.4) }; scene.add(o); plates.push(o);
}

// ---------- fibrin: each thread grows from another one until it meets the next, so they branch like a real mesh ----------
const cream = tissue('#fff0d2', '#ffe9c8', '.02 * noise(vP * 9.)', { roughness: 0.5 }), threads = [];
function weave(seed, count, depth, thick) {
  const lines = [], cross = (a, b) => a[0] * b[1] - a[1] * b[0];
  for (let i = 0; lines.length < count && i < 4000; i++) {
    const from = i < 11 ? null : lines[Math.floor(hsh(i, seed) * lines.length)], k = hsh(i, seed + 1), q = (i + 0.7 * k) / 11 * 2 * PI, rim = 1.02 / tear(CUT.w * cos(q), CUT.l * sin(q));
    const p = from ? [from.p[0] + from.v[0] * k * from.long, from.p[1] + from.v[1] * k * from.long] : [CUT.w * rim * cos(q), CUT.l * rim * sin(q)];
    const a = from ? Math.atan2(from.v[1], from.v[0]) + (hsh(i, seed + 2) < 0.5 ? -1 : 1) * (0.7 + 1.2 * hsh(i, seed + 3)) : q + PI + 1.3 * (hsh(i, seed + 2) - 0.5), v = [cos(a), sin(a)];
    let long = 0.2; while (tear(p[0] + v[0] * long, p[1] + v[1] * long) < 1.02) long += 0.04;                                        // as far as the torn edge...
    for (const l of lines) { const w = [l.p[0] - p[0], l.p[1] - p[1]], c = cross(v, l.v), m = cross(w, l.v) / c, n = cross(w, v) / c; if (m > 0.02 && m < long && n > 0 && n < l.long) long = m; }   // ...or the first thread in the way
    if (long < 0.45) continue;
    const start = from ? from.start + 0.75 * k + 0.1 : -1.6 + 1.4 * hsh(i, seed + 4); lines.push({ p, v, long, start });
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, j) => { const x = p[0] + v[0] * long * j / 8, y = p[1] + v[1] * long * j / 8; return spot(x, y, depth - 1.1 * (1 - Math.min(1, tear(x, y)) ** 2)); }));   // it bulges outward, like a sail
    const o = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, thick * (0.45 + 0.55 * Math.exp(-i / 25)) * (0.7 + 0.6 * hsh(i, seed + 5)), 8), cream); o.userData.start = start; scene.add(o); threads.push(o);
  }
}
weave(31, 74, -0.8, 0.045); weave(51, 60, -1.7, 0.026);

// ---------- a white cell ----------
const white = new THREE.Mesh(new THREE.SphereGeometry(6 * UM, 128, 96), tissue('#e8dde4', '#e8c8cc', '.12 * noise(vP * 3.) + .06 * noise(vP * 8.)', { roughness: 0.75, emissive: '#6a3c48' })); scene.add(white);

// ---------- light: it comes from deep in the vessel, so near things are dark and edges are bright ----------
K.LOOKS.blood = { top: '#1a0406', mid: '#1a0406', bot: '#1a0406', fog: '#f2583a', hs: '#ff9c8a', hg: '#6a1016', hemi: 1.3, sunC: '#ffffff', sun: 0, exp: 1.0, glow: 0 };
scene.fog.near = 24; scene.fog.far = 90;
const spotlight = (color, k, from, to, angle) => { const l = new THREE.SpotLight(color, k, 0, angle, 1, 0); l.position.copy(from); l.target.position.copy(to); scene.add(l, l.target); return l; };
const KEY = inside(82, PI / 2, 4), key = spotlight('#ffd9c0', 7, KEY, centre.clone().add(V(0, 0, 6)), 0.8);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.002; key.shadow.normalBias = 0.04; key.shadow.camera.near = 4; key.shadow.camera.far = 90;
spotlight('#fff0dc', 3.4, centre.clone().add(V(-6, 6, 14)), centre, 0.36);                 // a small lamp on the tear
const deep = new THREE.PointLight('#ff9a70', 1500); deep.position.copy(inside(88, 0, 0)); scene.add(deep);
const outside = new THREE.PointLight('#7fd0ff', 40); outside.position.copy(spot(0.6, 1.5, -6)); scene.add(outside);
const dark = K.ctex(256, 456, (g, w, h) => { const c = g.createRadialGradient(w * 0.52, h * 0.54, 0, w * 0.52, h * 0.54, w * 0.5); c.addColorStop(0, '#2a6474'); c.addColorStop(0.6, '#0d2d3a'); c.addColorStop(1, '#041017'); g.fillStyle = c; g.fillRect(0, 0, w, h); });   // the world outside: cool, so the red looks warmer

// ---------- a real lens: the picture is drawn from many points inside a round lens and averaged ----------
const px = K.renderer.getDrawingBufferSize(new THREE.Vector2());
const one = new THREE.WebGLRenderTarget(px.x, px.y, { type: THREE.HalfFloatType }), sum = new THREE.WebGLRenderTarget(px.x, px.y, { type: THREE.FloatType });
const paste = new FullScreenQuad(new THREE.MeshBasicMaterial({ map: one.texture, transparent: true, depthTest: false, fog: false }));
function lens(radius, n, each = () => {}) {
  const c = K.camera, r = K.renderer, home = c.position.clone(), focus = home.distanceTo(K.LAST_LOOK), k = px.y / (2 * focus * Math.tan(c.fov * PI / 360));
  c.updateMatrixWorld(); const right = V(0, 0, 0).setFromMatrixColumn(c.matrixWorld, 0), up = V(0, 0, 0).setFromMatrixColumn(c.matrixWorld, 1);
  c.layers.set(0); scene.background = dark;
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, q = radius * Math.sqrt((i + 0.5) / n), x = q * cos(a), y = q * sin(a); each(i);
    c.position.copy(home).addScaledVector(right, x).addScaledVector(up, y);
    c.setViewOffset(px.x, px.y, hsh(i, 1) - 0.5 - x * k, hsh(i, 2) - 0.5 + y * k, px.x, px.y);   // whatever is in focus stays in place
    r.setRenderTarget(one); r.render(scene, c);
    paste.material.opacity = 1 / (i + 1); r.autoClear = false; r.setRenderTarget(sum); paste.render(r); r.autoClear = true;
  }
  c.clearViewOffset(); c.position.copy(home); r.setRenderTarget(null);
  scene.background = sum.texture; c.layers.set(1);   // the kit now only has to show the finished picture
}

// ---------- the shot ----------
const o3 = new THREE.Object3D(), spin = (i, t) => o3.quaternion.setFromAxisAngle(V(hsh(i, 4) - 0.5, hsh(i, 5) - 0.5, hsh(i, 6) - 0.5).normalize(), i + t * (0.4 + 0.8 * hsh(i, 9)));
const S = [];
S[1] = {
  stage: (s, u, t) => {
    cells.forEach((c, i) => { o3.position.copy(flow(c, t)); spin(c.i, t); o3.updateMatrix(); red.setMatrixAt(i, o3.matrix); });
    leaked.forEach((c, i) => { o3.position.copy(c.p).addScaledVector(out, 0.5 * t); spin(c.i, t); o3.updateMatrix(); red.setMatrixAt(cells.length + i, o3.matrix); });
    red.instanceMatrix.needsUpdate = true;
    white.position.copy(rolling(t)); white.rotation.set(0.3 * t, 0, 0.2 * t);
    threads.forEach(o => o.geometry.setDrawRange(0, Math.floor(28 * clamp((t - o.userData.start) / 0.75)) * 48));
    plates.forEach(o => { const k = Math.max(0, o.userData.land - t); o.position.copy(o.userData.seat).addScaledVector(o.userData.from, 0.4 * k + 0.6 * k * k); });
  },
  cam: (s, u, t) => { const look = [centre.x, centre.y - 0.6, centre.z]; K.cam(u, EYE[0].toArray(), EYE[1].toArray(), look, look, 60, undefined, t); lens(0.32, 72, i => key.position.copy(KEY).add(V(hsh(i, 5) - 0.5, hsh(i, 6) - 0.5, hsh(i, 7) - 0.5).multiplyScalar(9))); },
  post: { dof: false },
};
finish(S, { look: () => 'blood', fillAt: () => 0, hl: { bandage: '#ffd25a', blood: '#ff6b5e' } });
lining.castShadow = collagen.castShadow = false; K.sunLight.castShadow = false;
window.T = { inside, spot, CUT, cells, threads, plates, V, K, white, LONG };
