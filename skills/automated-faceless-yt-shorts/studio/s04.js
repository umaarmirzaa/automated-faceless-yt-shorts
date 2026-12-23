// Prompt: "Make a paper cut-out bedtime story about a fox who borrows the moon."
// A toy theatre: everything is a sheet of coloured paper, cut out, stacked in depth and lit by one soft lamp.
import { K, hsh, grp, finish } from './anime.js';
const { THREE, scene, lerp } = K;

K.clearWorld();

// ---------- light: a lamp at the front left, and a weaker room light from the front that darkens the paper around every sheet ----------
K.LOOKS.paper = { ...K.LOOKS.night, hs: '#dfe6ff', hg: '#8c92b0', hemi: 0.3, sunC: '#ffeed6', sun: 3.3, exp: 1.05, glow: 0 };
K.SUN.set(-0.6, 0.85, 1).normalize();
const room = new THREE.DirectionalLight('#f6f1ff', 1.5); room.position.set(20, 30, 250); room.castShadow = true; room.shadow.mapSize.set(2048, 2048); scene.add(room);
const WIDE = 24, DEEP = 60;   // the box, in units, that both shadow maps cover
const shadowBox = light => Object.assign(light.shadow.camera, { left: -WIDE / 2, right: WIDE / 2, top: WIDE / 2, bottom: -WIDE / 2, near: 250 - DEEP / 2, far: 250 + DEEP / 2 }).updateProjectionMatrix();
for (const [light, size] of [[K.sunLight, 0.3], [room, 0.8]]) Object.assign(light.shadow, { bias: -0.0002, normalBias: 0, radius: size });   // radius = size of the lamp: bigger is softer
shadowBox(room);

// Shadows that are sharp where two sheets touch and blur with distance, as in a photograph. The built-in ones are equally sharp everywhere.
// Step 1 finds the sheets that hide part of the lamp from this point, step 2 blurs by how far away they are.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace('#if defined( SHADOWMAP_TYPE_PCF )', `#if 1
  #define DISC( i ) vec2( cos( turn + i * 2.4 ), sin( turn + i * 2.4 ) )
  const float WIDE = ${WIDE.toFixed(1)}, DEEP = ${DEEP.toFixed(1)};
  vec3 ax = dFdx( shadowCoord.xyz ), ay = dFdy( shadowCoord.xyz );   // how this sheet tilts, so that it does not shade itself
  vec2 tilt = clamp( vec2( ay.y * ax.z - ax.y * ay.z, ax.x * ay.z - ay.x * ax.z ) / ( ax.x * ay.y - ax.y * ay.x + 1e-14 ), -4.0, 4.0 );
  float turn = 0.0, gaps = 0.0, hits = 0.0;
  for ( float i = 0.5; i < 64.0; i ++ ) {
    float r = 3.0 * shadowRadius * i * i / 4096.0; vec2 o = DISC( i ) * r / WIDE;
    float gap = ( shadowCoord.z + dot( o, tilt ) - unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + o ) ) ) * DEEP;
    if ( gap > 0.0 && r < gap * shadowRadius + 0.004 ) { gaps += gap; hits ++; }
  }
  if ( hits > 0.0 ) {
    float blur = max( 0.008, min( 3.0, gaps / hits ) * shadowRadius ) / WIDE; shadow = 0.0;
    for ( float i = 0.5; i < 128.0; i ++ ) { vec2 o = DISC( i ) * sqrt( i / 128.0 ) * blur; shadow += texture2DCompare( shadowMap, shadowCoord.xy + o, shadowCoord.z + dot( o, tilt ) ) / 128.0; }
  }
#elif defined( SHADOWMAP_TYPE_PCF )`);

// ---------- paper: grain, sheets, and three ways to draw an outline ----------
const noise = (x, y, n, k) => {   // smooth noise that repeats after n cells, so the grain has no seams
  const i = Math.floor(x), j = Math.floor(y), s = v => v * v * (3 - 2 * v), h = (a, b) => hsh((a % n) + n * (b % n), k);
  return lerp(lerp(h(i, j), h(i + 1, j), s(x - i)), lerp(h(i, j + 1), h(i + 1, j + 1), s(x - i)), s(y - j));
};
const grain = K.ctex(1024, 1024, (g, w, h) => {
  const im = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = 205 + 22 * noise(x / 4, y / 4, 256, 1) + 16 * noise(x / 16, y / 16, 64, 2) + 12 * noise(x / 128, y / 128, 8, 3); im.data.set([v, v, v, 255], (y * w + x) * 4); }
  g.putImageData(im, 0, 0);
  for (let i = 0; i < 900; i++) {   // fibres
    const x = hsh(i, 4) * w, y = hsh(i, 5) * h, a = hsh(i, 6) * 6.3, l = 8 + 22 * hsh(i, 7);
    g.strokeStyle = i % 3 ? 'rgba(255,255,255,.16)' : 'rgba(40,40,60,.12)'; g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.5) * l * 1.6, y + Math.sin(a + 0.5) * l * 1.6); g.stroke();
  }
}, [1 / 6, 1 / 6]);   // one tile covers 6 units
const cards = {}, card = (c, glow) => cards[c + glow] ??= [   // the face, and a slightly paler cut edge
  new THREE.MeshStandardMaterial({ color: c, map: grain, bumpMap: grain, bumpScale: 2, roughness: 0.95, emissive: c, emissiveMap: grain, emissiveIntensity: glow }),
  new THREE.MeshStandardMaterial({ color: K.col(c, '#ffffff', 0.06), roughness: 1, emissive: c, emissiveIntensity: glow })];
function sheet(shape, color, x = 0, y = 0, z = 0, parent = scene, { thick = 0.09, glow = 0, fold = 0 } = {}) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelThickness: 0.018, bevelSize: 0.014, bevelSegments: 3, curveSegments: 32 }), p = geo.attributes.position;
  if (fold) { for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - Math.abs(p.getX(i)) * fold); geo.computeVertexNormals(); }   // bent back along x = 0
  const m = new THREE.Mesh(geo, card(color, glow)); m.position.set(x, y, z); parent.add(m); return m;
}
const outline = pts => new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));   // from points
const cut = path => {   // written like an SVG path
  const s = new THREE.Shape(), to = { M: 'moveTo', L: 'lineTo', C: 'bezierCurveTo' };
  path.match(/[MLC][^MLC]*/g).forEach(p => s[to[p[0]]](...p.slice(1).trim().split(/\s+/).map(Number))); return s;
};
const around = (circles, base = -99) => outline(Array.from({ length: 240 }, (_, i) => {   // one line around overlapping circles [x, y, r], cut flat at base
  const dx = Math.cos(i / 240 * 6.2832), dy = Math.sin(i / 240 * 6.2832); let r = 0;
  for (const [x, y, q] of circles) { const b = x * dx + y * dy, d = b * b - x * x - y * y + q * q; if (d > 0) r = Math.max(r, b + Math.sqrt(d)); }
  return [r * dx, dy < -0.25 && base > -99 ? base : Math.max(base, r * dy)];
}));

// ---------- the sky: sheets with a wavy hole, one behind the other, paler towards the moon ----------
const MOON = [1.05, 4], wall = () => outline([[-16, -16], [16, -16], [16, 16], [-16, 16]]);
['#0f2350', '#163269', '#1f4585', '#2f62a8', '#4c86c8'].forEach((color, k) => {
  const s = wall(); s.holes.push(new THREE.Path(Array.from({ length: 480 }, (_, i) => {
    const a = i / 480 * 6.2832, r = (8.3 - k * 1.02) * (1 + 0.07 * Math.sin(a * 3 + k * 1.9) + 0.045 * Math.sin(a * 5 - k * 2.3) + 0.02 * Math.sin(a * 9 + k));
    return new THREE.Vector2(MOON[0] * 0.55 + r * Math.cos(a) * 0.74, MOON[1] * 0.72 + r * Math.sin(a)); })));
  sheet(s, color, 0, 0, -2.8 - k * 0.8, scene, { thick: 0.14 });
});
sheet(wall(), '#7cb2ee', 0, 0, -7);

// ---------- hills on rails: near ones slide faster than far ones, as in a real toy theatre ----------
const rails = [];
function hill(ridge, color, z, speed) {
  const g = grp(0, 0, z), pts = [[24, -14], [-10, -14]]; for (let x = -10; x <= 24; x += 0.1) pts.push([x, ridge(x)]);
  sheet(outline(pts), color, 0, 0, 0, g, { thick: 0.12 }); rails.push([g, speed]); return g;
}
function pine(g, x, y, h, color) {   // two halves with a fold between them, so each side catches the lamp differently
  for (const side of [-1, 1]) { const p = [[0, h]];
    for (let i = 1; i <= 4; i++) { const w = side * h * 0.3 * (i / 4) ** 0.8, tip = h * (1 - 0.21 * i); p.push([w, tip], [w * 0.45, tip + h * 0.04]); }
    p.push([side * h * 0.035, h * 0.18], [side * h * 0.035, -h * 0.2], [0, -h * 0.2]); sheet(outline(p), color, x, y, -0.3, g, { thick: 0.05, fold: 0.45 }); }
}
function grass(g, x, y, k, color, z) {   // a fan of blades cut from one sheet and glued to the back of the hill
  const s = new THREE.Shape(); s.moveTo(-0.5 * k, -0.3 * k);
  for (let i = -3; i <= 3; i++) { const b = i * 0.13 * k, h = k * (1 - 0.09 * i * i + 0.2 * hsh(i + 9, x)); s.quadraticCurveTo(b * 1.2 - 0.08 * k, h * 0.5, b * 2.6, h); s.quadraticCurveTo(b * 1.4 + 0.05 * k, h * 0.4, b + 0.07 * k, 0); }
  s.lineTo(0.5 * k, -0.3 * k); sheet(s, color, x, y, z, g, { thick: 0.04 });
}
function mushroom(g, x, y, k) {
  const m = grp(x, y, 0.2, g); m.scale.setScalar(k);
  sheet(cut('M -0.12 -0.3 C -0.08 0.1 -0.1 0.4 -0.1 0.6 L 0.12 0.6 C 0.1 0.4 0.1 0.1 0.16 -0.3'), CREAM, 0, 0, 0, m); sheet(cut('M -0.62 0.5 C -0.55 1.1 0.55 1.15 0.62 0.5 C 0.3 0.4 -0.3 0.4 -0.62 0.5'), ORANGE, 0, 0, 0.16, m);
  for (const [a, b, r] of [[-0.25, 0.72, 0.09], [0.08, 0.84, 0.11], [0.35, 0.64, 0.07]]) sheet(around([[0, 0, r]]), CREAM, a, b, 0.3, m, { thick: 0.03 });
}
const ORANGE = '#ee7430', SHADE = '#c5521f', CREAM = '#ffecca', DARK = '#2c2238';
const far = x => -0.9 + 0.7 * Math.sin(x * 0.45 + 1) + 0.25 * Math.sin(x * 1.1), mid = x => -2 + 0.55 * Math.sin(x * 0.5 + 3.4) + 0.2 * Math.sin(x * 1.3 + 1), path = x => -3.05 + 0.32 * Math.sin(x * 0.42 + 0.6) + 0.1 * Math.sin(x * 1.1);
const near = x => -5.7 + 0.5 * Math.sin(x * 0.5 + 2) + 0.2 * Math.sin(x * 1.4), front = x => -7.3 + 0.4 * Math.sin(x * 0.6 + 0.5);
const H1 = hill(far, '#4779bb', -2.1, 0.25), H2 = hill(mid, '#2f5c9f', -1.3, 0.5), H3 = hill(path, '#234a87', -0.35, 1.1), H4 = hill(near, '#18356a', 1.2, 1.6), H5 = hill(front, '#10264f', 2.2, 2);
const along = (n, gap, k, plant) => { for (let i = 0; i < n; i++) plant(-8 + i * gap + hsh(i, k) * gap * 0.6, hsh(i, k + 1), -0.1 - 0.06 * (i % 3)); };   // gives x, a random size, and a depth that differs from the neighbours'
along(16, 1.9, 1, (x, r) => pine(H1, x, far(x), 1.3 + r * 0.9, '#3d6fb2')); along(12, 2.6, 3, (x, r) => pine(H2, x, mid(x), 1.8 + r * 1.2, '#264f8f')); along(9, 3.6, 5, (x, r) => pine(H4, x, near(x), 1.5 + r * 0.8, '#142e5e'));
along(40, 0.8, 9, (x, r, z) => grass(H3, x, path(x), 0.28 + 0.16 * r, '#2b5596', z)); along(26, 1.25, 11, (x, r, z) => grass(H4, x, near(x), 0.5 + 0.35 * r, '#1d3f7b', z)); along(24, 1.35, 13, (x, r, z) => grass(H5, x, front(x), 0.8 + 0.5 * r, '#142f61', z));
for (const x of [-2.2, 5.3, 6.1, 11.5]) mushroom(H4, x, near(x), 0.55 + 0.35 * hsh(x, 15));

// ---------- stars and clouds on threads ----------
const swing = [], thread = new THREE.MeshStandardMaterial({ color: '#8fa6d6', roughness: 1 });
function hang(x, y, z) {   // a thread from above the picture down to y; what hangs on it swings from the top
  const g = grp(x, 12, z), t = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 12 - y, 6), thread); t.position.y = (y - 12) / 2; g.add(t); return g;
}
const cone = new THREE.ConeGeometry(1, 0.42, 10, 1, true).rotateY(Math.PI), corner = cone.attributes.position;   // a flat cone with every second corner pulled in is a star with folded arms
for (let i = 0; i < corner.count; i++) if (corner.getY(i) < 0 && Math.round(Math.atan2(corner.getX(i), corner.getZ(i)) / 0.62832) % 2 === 0) corner.setXYZ(i, corner.getX(i) * 0.45, corner.getY(i), corner.getZ(i) * 0.45);
const starGeo = cone.rotateX(Math.PI / 2).toNonIndexed(), starCard = new THREE.MeshStandardMaterial({ color: '#ffe6b0', roughness: 0.9, flatShading: true, side: THREE.DoubleSide, emissive: '#ffcf7a', emissiveIntensity: 0.25 });
[[-3.9, 5.7, 0.34], [-2.5, 7, 0.24], [-1.5, 5.2, 0.42], [-3.1, 3.3, 0.26], [3.9, 6.6, 0.36], [4, 3, 0.28], [0.2, 7.4, 0.22], [2.6, 7.6, 0.28]].forEach(([x, y, r], i) => {
  const g = hang(x, y + r, -0.9 - hsh(i, 8) * 1.4), star = new THREE.Mesh(starGeo, starCard); star.scale.setScalar(r); star.position.y = y - 12; g.add(star); swing.push([g, star]); });
const PUFFS = [[0, 0.1, 0.62], [-0.75, -0.08, 0.45], [0.72, -0.05, 0.5], [-1.3, -0.22, 0.27], [1.3, -0.2, 0.3], [0.25, 0.3, 0.5]];
for (const [x, y, z, k] of [[-3.3, 1.9, -1.7, 0.95], [3.5, 4.9, -0.6, 0.78], [-0.75, 2.45, -0.5, 0.6]]) { const g = hang(x, y, z); swing.push([g]);
  for (const [color, dx, dy, dz, q] of [['#ffffff', 0, 0, 0, k], ['#bcd3f2', 0.3, 0.2, -0.22, k * 0.92]]) sheet(around(PUFFS.map(p => p.map(v => v * q)), -0.42 * q), color, dx * k, y - 12 + dy * k, dz, g); }

// ---------- the moon: a halo behind it does the glowing, so the paper itself does not burn out ----------
const moon = grp(), bow = grp(0.2, -1.75, 0.14, moon);
sheet(around([[0, 0, 2.15]]), '#ffdda0', 0, 0, 0, moon, { thick: 0.12, glow: 0.78 });
for (const seas of [[[-0.55, 0.65, 0.55], [-0.05, 0.9, 0.4], [-1, 0.3, 0.36], [-0.35, 0.25, 0.3]], [[0.6, -0.75, 0.42], [1.05, -0.5, 0.32], [0.2, -0.95, 0.26]], [[1.05, 0.95, 0.24]], [[-1.25, -0.65, 0.22]], [[-0.75, -1.5, 0.15]], [[0.35, 1.6, 0.14]], [[1.5, 0.1, 0.13]], [[-0.45, -0.7, 0.12]]]) {
  const [cx, cy] = seas[0]; sheet(around(seas.map(([x, y, r]) => [x - cx, y - cy, r])), '#f6c67c', cx, cy, 0.17, moon, { thick: 0.06, glow: 0.5 }); }
for (const m of [-1, 1]) { const side = grp(0, 0, 0, bow); side.scale.x = m;
  sheet(cut('M 0 0 C 0.1 -0.32 0.25 -0.5 0.34 -0.62 L 0.12 -0.6 C 0.06 -0.4 0 -0.2 -0.06 0'), '#163269', 0, 0, 0, side, { thick: 0.03 }); sheet(cut('M 0 0 C 0.2 0.32 0.58 0.36 0.6 0.06 C 0.6 -0.24 0.2 -0.2 0 0'), '#1f4585', 0, 0, 0.06, side, { thick: 0.03 }); }
sheet(around([[0, 0, 0.1]]), '#2f62a8', 0, 0, 0.13, bow, { thick: 0.03 });
const halo = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 10.5), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: K.ctex(512, 512, g => {
  const r = g.createRadialGradient(256, 256, 60, 256, 256, 256); [[0, 0.7], [0.25, 0.42], [0.5, 0.14], [1, 0]].forEach(([at, k]) => r.addColorStop(at, `rgba(140,195,255,${k})`)); g.fillStyle = r; g.fillRect(0, 0, 512, 512); }) }));
halo.position.z = -0.15; moon.add(halo);

// ---------- the fox: a jointed paper puppet facing right; every group turns around its joint ----------
const fox = grp(), tail = grp(-0.95, 0.15, -0.14, fox), head = grp(1.05, 1.2, 0.26, fox), ear = grp(-0.32, 0.66, -0.13, head), farEar = grp(0.36, 0.72, -0.26, head);
const piece = (parent, z, color, d, thick) => sheet(cut(d), color, 0, 0, z, parent, { thick });
piece(tail, 0, ORANGE, 'M 0.25 -0.2 C -0.4 -0.95 -1.5 -1.05 -2.2 -0.4 C -2.95 0.35 -2.95 1.5 -2.1 2.6 C -2.15 1.9 -1.85 1.5 -1.35 1.3 C -0.6 1 -0.05 0.75 0.25 0.35');
piece(tail, 0.12, CREAM, 'M -2.12 2.68 C -3.02 1.5 -3 0.6 -2.55 0 L -2.24 0.46 L -1.98 0.16 L -1.74 0.68 L -1.4 0.52 L -1.28 1.3 C -1.85 1.52 -2.13 1.9 -2.12 2.68');
piece(fox, 0, ORANGE, 'M -1.2 0.15 C -1.2 0.7 -0.6 0.78 -0.1 0.68 C 0.35 0.6 0.6 0.95 0.95 1.15 C 1.4 1.3 1.6 0.6 1.45 0.1 C 1.3 -0.42 0.9 -0.58 0.45 -0.5 C 0 -0.42 -0.3 -0.36 -0.6 -0.46 C -1 -0.55 -1.2 -0.25 -1.2 0.15');
piece(fox, 0.1, CREAM, 'M 1.05 0.95 C 1.5 0.9 1.62 0.45 1.48 0.08 C 1.32 -0.42 0.97 -0.55 0.68 -0.5 L 0.76 -0.3 L 0.58 -0.12 L 0.82 0.06 L 0.74 0.28 L 0.98 0.44 L 0.92 0.7 L 1.05 0.95');
const HIND = ['M -0.5 0.2 C -0.62 -0.2 -0.4 -0.45 -0.36 -0.66 C -0.3 -0.85 -0.14 -1 -0.12 -1.25 L 0.13 -1.25 C 0.12 -1 0 -0.8 0.06 -0.62 C 0.3 -0.42 0.56 -0.2 0.5 0.15 C 0.4 0.55 -0.35 0.6 -0.5 0.2', 'M -0.4 -0.56 L -0.18 -0.5 L 0.06 -0.62 C 0.02 -0.8 0.1 -1 0.16 -1.12 C 0.36 -1.12 0.42 -1.2 0.38 -1.3 L -0.15 -1.3 C -0.16 -0.95 -0.36 -0.8 -0.4 -0.56'];
const FORE = ['M -0.24 0.3 C -0.26 -0.3 -0.13 -0.7 -0.12 -1.25 L 0.13 -1.25 C 0.14 -0.7 0.3 -0.3 0.3 0.2 C 0.24 0.48 -0.18 0.48 -0.24 0.3', 'M -0.18 -0.6 L 0 -0.48 L 0.2 -0.62 C 0.15 -0.85 0.14 -1 0.16 -1.12 C 0.36 -1.12 0.42 -1.2 0.38 -1.3 L -0.15 -1.3 C -0.15 -1 -0.15 -0.8 -0.18 -0.6'];
const legs = [[-0.45, -0.28, SHADE, HIND], [1, -0.28, SHADE, FORE], [-0.8, 0.13, ORANGE, HIND], [0.72, 0.13, ORANGE, FORE]].map(([x, z, color, [leg, sock]]) => { const g = grp(x, -0.25, z, fox); piece(g, 0, color, leg); piece(g, 0.1, DARK, sock); return g; });
const EAR = 'M -0.46 -0.3 C -0.56 0.45 -0.34 1.05 -0.08 1.5 C 0.24 1.1 0.5 0.55 0.46 -0.1'; piece(farEar, 0, SHADE, EAR); farEar.rotation.z = -0.12;
piece(ear, 0, ORANGE, EAR); piece(ear, 0.1, DARK, 'M -0.26 0 C -0.34 0.45 -0.22 0.85 -0.07 1.14 C 0.12 0.85 0.29 0.45 0.26 0.06');
piece(head, 0, ORANGE, 'M -0.92 -0.05 C -0.95 0.6 -0.5 1 0.05 0.95 C 0.5 0.9 0.75 0.5 1 0.28 C 1.2 0.12 1.42 0.08 1.52 -0.02 C 1.6 -0.14 1.5 -0.26 1.34 -0.3 C 0.95 -0.45 0.5 -0.72 0 -0.74 C -0.5 -0.74 -0.88 -0.5 -0.92 -0.05');
piece(head, 0.1, CREAM, 'M 1.5 -0.04 C 1.2 0.08 0.98 0.12 0.72 0 C 0.45 -0.12 0.15 -0.14 -0.28 -0.06 C -0.12 -0.16 -0.04 -0.22 0 -0.3 C -0.2 -0.32 -0.4 -0.34 -0.6 -0.28 C -0.44 -0.4 -0.36 -0.46 -0.3 -0.53 C -0.45 -0.55 -0.62 -0.57 -0.78 -0.53 C -0.5 -0.8 0.1 -0.85 0.55 -0.68 C 0.85 -0.55 1.1 -0.4 1.34 -0.32 C 1.5 -0.26 1.58 -0.14 1.5 -0.04');
piece(head, 0.2, DARK, 'M 1.34 0.1 C 1.5 0.16 1.68 0.08 1.66 -0.08 C 1.62 -0.2 1.46 -0.18 1.38 -0.08 C 1.3 0.02 1.3 0.08 1.34 0.1');   // the nose
piece(head, 0.1, DARK, 'M 0.24 0.22 C 0.34 0.52 0.7 0.52 0.8 0.2 C 0.68 0.38 0.38 0.39 0.24 0.22', 0.03);   // a closed, happy eye
for (const [leg, x, y] of [[legs[2], 0, 0.12], [legs[3], 0.03, 0.12]]) { const pin = new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 24), new THREE.MeshStandardMaterial({ color: '#d9a441', roughness: 0.35 })); pin.scale.z = 0.5; pin.position.set(x, y, 0.12); leg.add(pin); }   // brass pins hold the legs
const string = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: '#d8c49c', roughness: 1 })); scene.add(string);
function tie(a, b) { const sag = a.clone().lerp(b, 0.5).add(K.V(0.35, -0.2, 0)); string.geometry.dispose(); string.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, sag, b), 60, 0.026, 8); }

const S = [];
S[1] = {
  stage: (s, u, t) => {
    rails.forEach(([g, speed]) => g.position.x = -speed * t);   // the fox trots on the spot while the hills slide past
    const x = -0.45, on = x + 1.1 * t, slope = (path(on + 0.8) - path(on - 0.8)) / 1.6, step = (t - 1.2) * 5.3 + 1.4;
    fox.position.set(x, path(on) + 1.42 - 0.08 * Math.abs(Math.sin(step)), 0.3); fox.rotation.z = slope * 0.8; fox.scale.setScalar(0.92);
    legs.forEach((leg, i) => leg.rotation.z = 0.42 * Math.sin(step + (i % 3 ? Math.PI : 0)));   // a trot: diagonal legs move together
    tail.rotation.z = 0.08 * Math.sin(step * 0.5) - 0.03; head.rotation.z = 0.2 + 0.035 * Math.sin(step + 0.6); ear.rotation.z = 0.05 * Math.sin(step + 2);
    moon.position.set(MOON[0] + 0.1 * Math.sin(t * 1.1), MOON[1] + 0.12 * Math.sin(t * 1.5), -1.2); moon.rotation.z = 0.05 * Math.sin(t * 1.2);
    swing.forEach(([g, star], i) => { g.rotation.z = 0.015 * Math.sin(t * 1.3 + i * 2); if (star) star.rotation.y = 0.5 * Math.sin(t * 0.9 + i * 1.7); });
    scene.updateMatrixWorld(true); tie(head.localToWorld(K.V(1.2, -0.3, 0.16)), bow.localToWorld(K.V(0, 0, 0.06)));   // from his mouth to the bow
  },
  cam: (s, u, t) => { K.cam(u, [-0.5, 0.3, 34], [0.5, 0.1, 33], [0, 0, 0], [0, 0, 0], 30, undefined, t); shadowBox(K.sunLight); },   // cam() resizes the lamp's shadow box, so set it again
  post: { bloom: { threshold: 1.2, strength: 0.5, radius: 0.9 } },
};
finish(S, { look: () => 'paper', fillAt: () => 0, hl: { fox: '#ff9d4d', moon: '#ffe08a' } });
scene.traverse(o => { if (o.material === thread || o === halo) o.castShadow = false; });
