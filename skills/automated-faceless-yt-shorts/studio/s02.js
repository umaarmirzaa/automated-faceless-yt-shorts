// Prompt: "Make a space short about what the night sky would look like if Saturn were as close as the Moon."
// The sky is one shader that follows every line of sight out to a globe and a flat ring of the real size, so the scale,
// the curves and the shadows are exact. The water shows what a second camera, mirrored under the surface, sees.
import { K, M, GM, hsh, grp, finish } from './anime.js';
const { THREE, scene, camera, lerp, clamp, V } = K, DEG = Math.PI / 180;
K.clearWorld();
const part = (geo, m, x = 0, y = 0, z = 0, parent = scene) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
const wave = (x, k) => { const i = Math.floor(x), f = x - i; return lerp(hsh(i, k), hsh(i + 1, k), f * f * (3 - 2 * f)); };
const rough = (x, k, n, fall) => { // 0 to 1: big shapes with smaller and smaller ones on top
  let sum = 0, all = 0; for (let i = 0, w = 1; i < 4; i++, w *= fall) { sum += w * wave(x * n * 3 ** i, k + i); all += w; } return sum / all; };

// ---------- true sizes in km, from the NASA fact sheets ----------
const MOON = 384400, EQUATOR = 60268, POLE = 54364, R0 = 70000, R1 = 140000; // R0 to R1: the strip that the ring picture covers
const RINGS = [ // distance from the centre, brightness, opacity, unevenness: C ring, B ring, Cassini Division, A ring with the Encke gap
  [74658, .16, .05, .6], [84000, .26, .15, .9], [91975, .34, .28, .7], [91975, .42, .7, .6], [99000, .5, .84, .75], [105000, .74, .97, .55], [117507, .7, .97, .5],
  [117507, .24, .1, .7], [122340, .3, .16, .6], [122340, .56, .82, .22], [133247, .46, .72, .2], [133247, 0, 0, 0], [133573, 0, 0, 0], [133573, .42, .7, .15], [136780, .38, .6, .15]];
const BANDS = [[0, '#8d8468'], [.07, '#a59670'], [.19, '#c9b07f'], [.3, '#dbc08b'], [.39, '#c9a267'], [.44, '#efd8a8'], [.53, '#f8e8bf'], [.58, '#e4c287'], // south pole
  [.64, '#c4995a'], [.71, '#dfc18a'], [.78, '#b99b66'], [.85, '#aa9670'], [.92, '#8c8570'], [.97, '#747876'], [1, '#697177']];                         // to north pole
const ringTex = K.ctex(4096, 4, (g, w, h) => { for (let x = 0; x < w; x++) {
  const km = lerp(R0, R1, x / w), i = RINGS.findIndex(p => p[0] > km); if (i < 1) continue;
  const [bright, solid, uneven] = [1, 2, 3].map(j => lerp(RINGS[i - 1][j], RINGS[i][j], (km - RINGS[i - 1][0]) / (RINGS[i][0] - RINGS[i - 1][0])));
  const n = 1 + (rough(x / w, 1, 38, .8) - .5) * 2.4 * uneven;
  g.globalAlpha = clamp(solid * n); g.fillStyle = K.col('#3b2f29', '#ffe6bd', clamp(bright * n)).getStyle(); g.fillRect(x, 0, 1, h); } });
const bandTex = K.ctex(2048, 4, (g, w, h) => {
  const c = g.createLinearGradient(0, 0, w, 0); BANDS.forEach(b => c.addColorStop(...b)); g.fillStyle = c; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x++) { const n = rough(x / w, 9, 14, .85) - .5; g.fillStyle = `rgba(${n > 0 ? '255,244,214' : '80,45,15'},${Math.abs(n)})`; g.fillRect(x, 0, 1, h); } });

// ---------- where it hangs, how it is tilted, and the Sun (below our horizon: it is night) ----------
const toSaturn = V(.017, Math.sin(20.5 * DEG), -Math.cos(20.5 * DEG)).normalize(), saturn = new THREE.Object3D(); // its y axis is the pole
saturn.lookAt(toSaturn.clone().negate()); saturn.rotateZ(-35 * DEG); saturn.rotateX(17 * DEG); saturn.updateMatrixWorld();
const toSun = V(0, 0, 0).setFromSphericalCoords(1, (90 - 6) * DEG, 46 * DEG); // seen from Saturn: 6 degrees above the rings, 46 to our right

const VERTEX = 'varying vec3 at; void main() { vec4 p = modelMatrix * vec4(position, 1.); at = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }';
const FINISH = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'; // an include only works at the start of a line
const NOISE = /* glsl */`
  float hash(vec3 p) { p = fract(p * .3183099 + .1) * 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0, 1);
    return mix(mix(mix(hash(i), hash(i + e.yxx), f.x), mix(hash(i + e.xyx), hash(i + e.yyx), f.x), f.y),
               mix(mix(hash(i + e.xxy), hash(i + e.yxy), f.x), mix(hash(i + e.xyy), hash(i + e.yyy), f.x), f.y), f.z); }
  float fbm(vec3 p) { return noise(p) * .5 + noise(p * 2.1 + 7.) * .27 + noise(p * 4.3 + 3.) * .15 + noise(p * 8.7) * .08; }`;

const sky = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, vertexShader: VERTEX,
  uniforms: { rings: { value: ringTex }, bands: { value: bandTex }, toSaturn: { value: toSaturn }, sun: { value: toSun }, frame: { value: new THREE.Matrix3().setFromMatrix4(saturn.matrixWorld) }, time: { value: 0 } },
  fragmentShader: /* glsl */`
  uniform sampler2D rings, bands; uniform vec3 toSaturn, sun; uniform mat3 frame; uniform float time; varying vec3 at;
  const float R = ${(EQUATOR / MOON).toFixed(6)}, R0 = ${(R0 / MOON).toFixed(6)}, R1 = ${(R1 / MOON).toFixed(6)}; // 1 = the distance to the Moon
  const vec3 ROUND = vec3(1, ${(EQUATOR / POLE).toFixed(6)}, 1);  // the globe is flattened: stretched by this along its pole it is a ball
  ${NOISE}
  vec4 ringAt(vec3 p) { float r = length(p.xz); return texture2D(rings, vec2((r - R0) / (R1 - R0), .5)) * step(r, R1); }
  vec3 stars(vec2 sky, float n, float size) { // one in every cell of a grid, most of them too faint to see
    vec2 cell = floor(sky * n), spot = (cell + .2 + .6 * vec2(hash(vec3(cell, n)), hash(vec3(cell, n + 1.)))) / n;
    float b = hash(vec3(cell, n + 2.)), off = length((sky - spot) * vec2(cos(sky.y), 1.)) / (size * (.6 + .7 * b));
    return exp(-off * off) * pow(b, 7.) * mix(vec3(1., .78, .55), vec3(.68, .82, 1.), hash(vec3(cell, n + 3.))) * (1. + .35 * sin(time * (3. + 5. * b) + b * 90.));
  }
  void main() {
    vec3 look = normalize(at - cameraPosition), eye = -toSaturn * frame, d = look * frame; // seen from Saturn: where we are, which way we look
    // the globe
    vec3 e = eye * ROUND, v = d * ROUND; float len = dot(v, v), nearest = -dot(e, v) / len, miss = length(e + v * nearest), soft = fwidth(miss);
    float globe = smoothstep(R + soft, R - soft, miss) * step(0., nearest), hit = nearest - sqrt(max(R * R - miss * miss, 0.) / len);
    vec3 p = eye + d * hit, n = normalize(p * ROUND * ROUND);
    float swirl = fbm(vec3(p.xz / R * 5., n.y * 34.)) - .5, toRing = -p.y / sun.y;
    vec3 ball = texture2D(bands, vec2((n.y + swirl * .02) * .5 + .5, .5)).rgb * (1. + swirl * .14);
    ball *= pow(max(dot(n, sun), 0.), .85) * (1. - .9 * step(0., toRing) * ringAt(p + sun * toRing).a) + .006;  // the rings shade the globe
    // the rings
    float cross = -eye.y / d.y; vec3 q = eye + d * cross; vec4 ring = ringAt(q) * step(0., cross);
    vec3 a = q * ROUND, b = sun * ROUND; float back = -dot(a, b) / dot(b, b);
    ring.rgb *= back > 0. ? mix(.008, 1., smoothstep(R * .985, R * 1.02, length(a + b * back))) : 1.;            // the globe shades the rings
    // from back to front: stars in crowds and gaps, far side of the rings, globe, near side of the rings
    vec2 sky = vec2(atan(look.x, -look.z), asin(look.y)); float front = step(cross, hit), h = max(look.y, 0.), crowd = smoothstep(.25, .7, fbm(look * 5. + 2.));
    vec3 c = (stars(sky, 11., .0011) * 2. + stars(sky, 31., .0008) * 1.3 * (.3 + crowd) + stars(sky, 83., .0006) * .7 * crowd) * smoothstep(.02, .3, h) * step(ring.a, .001);
    c = mix(mix(mix(c, ring.rgb * .9, ring.a * (1. - front)), ball * 1.3, globe), ring.rgb * .9, ring.a * front);
    // our own air: a blue glow over everything, thicker and warmer near the horizon, and a few thin clouds
    c = c * (1. - .7 * exp(-h * 12.)) + mix(vec3(.0025, .005, .02), vec3(.02, .062, .14), exp(-h * 3.6)) + vec3(.2, .12, .07) * exp(-h * 15.) + vec3(.045, .036, .026) * exp(-max(miss / R - 1., 0.) * 1.8);
    float cloud = smoothstep(.48, .8, fbm(vec3(sky.x * 3. + time * .02, sky.y * 26., 4.))) * smoothstep(0., .05, h) * smoothstep(.28, .08, h);
    c = mix(c, vec3(.2, .155, .13), cloud * .6) + (hash(vec3(gl_FragCoord.xy, 1.)) - .5) * .0016; // the grain hides steps in the dark gradient
    gl_FragColor = vec4(c, 1.); ${FINISH}}` });
part(new THREE.BoxGeometry(2000, 2000, 2000), sky).renderOrder = -1; // drawn first, behind everything

// ---------- calm water ----------
const mirror = new THREE.PerspectiveCamera(), mirrorImage = new THREE.WebGLRenderTarget(K.W, K.H, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const ripples = new THREE.ShaderMaterial({ vertexShader: VERTEX, uniforms: { image: { value: mirrorImage.texture }, toImage: { value: new THREE.Matrix4() }, time: { value: 0 } },
  fragmentShader: /* glsl */`
  uniform sampler2D image; uniform mat4 toImage; uniform float time; varying vec3 at; ${NOISE}
  void main() {
    vec3 look = at - cameraPosition, sum = vec3(0); float far = length(look), pixel = far * far * .0006; look /= far; vec2 slope = vec2(0);
    for (int i = 0; i < 9; i++) { // nine waves, each 1.55 times finer than the last; those smaller than a pixel fade out
      float f = float(i), turn = (fract(f * .618) - .5) * 1.7, size = 1.5 * pow(1.55, f); vec2 way = vec2(sin(turn), cos(turn));
      slope += way * cos(dot(way, at.xz) * size + time * sqrt(size) * 1.5 + f * 2.1) * exp(-size * size * pixel * pixel);
    }
    slope *= .007 * (.4 + 1.2 * noise(vec3(at.xz * vec2(.12, .3), 1.)));
    for (int i = 0; i < 16; i++) { // sixteen looks into the mirror, slightly apart: a soft reflection
      float a = float(i) * 2.4, r = sqrt((float(i) + .5) / 16.) * .026;
      vec3 bounce = reflect(look, normalize(vec3(slope.x + cos(a) * r, 1., slope.y + sin(a) * r))); bounce.y = abs(bounce.y);
      vec4 c = toImage * vec4(at + bounce * 400., 1.); sum += texture2D(image, c.xy / c.w * .5 + .5, 1.6).rgb / 16.;
    }
    gl_FragColor = vec4(mix(vec3(.002, .008, .016), sum, .25 + .75 * pow(1. - max(-look.y, 0.), 4.)), 1.); // flat views reflect more than steep ones
    ${FINISH}}` });
const water = part(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), ripples);
function reflectWorld() { // nothing in this scene reaches below the water, so the second camera sees only what should be mirrored
  mirror.position.copy(camera.position).setY(-camera.position.y); mirror.lookAt(K.LAST_LOOK.x, -K.LAST_LOOK.y, K.LAST_LOOK.z); mirror.updateMatrixWorld();
  mirror.fov = camera.fov * 1.12; mirror.aspect = camera.aspect; mirror.updateProjectionMatrix(); // a little wider, so ripples never look past its edge
  ripples.uniforms.toImage.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
  water.visible = false; K.renderer.setRenderTarget(mirrorImage); K.renderer.render(scene, mirror); K.renderer.setRenderTarget(null); water.visible = true;
}

// ---------- far shore: skylines that fade into mist, pines, three houses with their lights on ----------
const flat = (color, o) => new THREE.MeshBasicMaterial({ color, fog: false, ...o }), at4 = new THREE.Matrix4(), turn4 = new THREE.Quaternion(), tilt = (x, y, z) => turn4.setFromEuler(new THREE.Euler(x, y, z));
for (const [z, wide, low, high, seed, top, foot] of [[-1700, 1300, 20, 190, 21, '#2b3a58', '#55607e'], [-1200, 1000, 0, 96, 52, '#1d2b46', '#47547a'], [-800, 700, 0, 40, 33, '#132038', '#33415f'], [-257, 260, 3.2, .8, 41, '#0a1220', '#0a1220']]) {
  const n = 700, g = new THREE.PlaneGeometry(2 * wide, 1, n, 1), p = g.attributes.position, colors = [];
  for (let i = 0; i < p.count; i++) { const y = i > n ? 0 : low + high * rough(i / n, seed, 9, .42); p.setY(i, y); K.col(foot, top, y / (low + high)).toArray(colors, i * 3); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); part(g, flat('#ffffff', { vertexColors: true }), 0, 0, z);
}
const PINES = 1500, skirts = Array.from({ length: 18 }, (_, i) => { const k = Math.floor(i / 2) / 9; return new THREE.Vector2(.17 * (1 - k) * (i % 2 ? .42 : 1), .06 + .94 * (i % 2 ? k + .125 : k)); });
const pines = new THREE.InstancedMesh(new THREE.LatheGeometry(skirts, 7), flat('#0b1526'), PINES); scene.add(pines);
for (let i = 0; i < PINES; i++) { // none behind the person or the big house, so both stand out
  const x = lerp(-200, 200, hsh(i, 1)), open = clamp((Math.abs(Math.abs(x + 1) - 46) - 5) / 12), tall = (7 + 10 * hsh(i, 3)) * (.45 + .9 * wave(x * .03 + 40, 5)) * open;
  pines.setMatrixAt(i, at4.compose(V(x, 1.5, -260 - 50 * hsh(i, 2)), tilt(0, i, (hsh(i, 4) - .5) * .08), V(tall * (.7 + .5 * hsh(i, 5)), tall, tall)));
}
for (const [x, size, windows] of [[46, 1, [-3.4, -.6, 3.2]], [-73, .6, [-1.5, 1.8]], [88, .6, [0]]]) {
  const house = grp(x, 1.4, -256); house.scale.setScalar(size); part(new THREE.BoxGeometry(11, 7, 5), flat('#0a1220'), 0, 0, 0, house);
  part(new THREE.CylinderGeometry(0, 1, 1, 4).rotateY(Math.PI / 4).scale(9, 3, 5), flat('#0d1626'), 0, 4.8, 0, house);
  for (const wx of windows) part(new THREE.PlaneGeometry(1.3, 1.5), GM('#ffa94d', 5), wx, 1.8, 3, house);
}
const veil = K.ctex(4, 64, (g, w, h) => { const c = g.createLinearGradient(0, 0, 0, h); [0, 1, 0].forEach((a, i) => c.addColorStop(i / 2, `rgba(255,255,255,${a})`)); g.fillStyle = c; g.fillRect(0, 0, w, h); });
part(new THREE.PlaneGeometry(600, 9), flat('#5f6f95', { map: veil, transparent: true, opacity: .55, depthWrite: false }), 0, 3, -240); // mist over the far water

// ---------- jetty ----------
const wood = K.ctex(512, 512, (g, w, h) => { g.fillStyle = '#8d7359'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${hsh(i, 1) < .5 ? '40,26,16' : '190,160,125'},${.05 + .16 * hsh(i, 2)})`; g.fillRect(0, hsh(i, 4) * h, w, .6 + 2 * hsh(i, 3)); } });
const jetty = grp(-2.6, 0, 0), PLANKS = 100, planks = new THREE.InstancedMesh(K.rgeo(1.7, .06, .19, .015), M('#ffffff', { map: wood, bumpMap: wood, bumpScale: .6, roughness: .62 }), PLANKS); jetty.add(planks);
for (let i = 0; i < PLANKS; i++) { // no two planks lie quite the same
  planks.setMatrixAt(i, at4.compose(V((hsh(i, 4) - .5) * .06, .6, -1.2 + i * .205), tilt((hsh(i, 1) - .5) * .02, (hsh(i, 2) - .5) * .02, (hsh(i, 3) - .5) * .015), V(1, 1, 1)));
  planks.setColorAt(i, new THREE.Color().setHSL(.08, .2, .5 + .3 * hsh(i, 5)));
}
const postGeo = new THREE.LatheGeometry([new THREE.Vector2(.085, 0), ...Array.from({ length: 13 }, (_, i) => new THREE.Vector2(.085 * Math.cos(i * 7.5 * DEG), 1.04 + .085 * Math.sin(i * 7.5 * DEG)))], 40);
for (let i = 0; i < 5; i++) for (const s of [-1, 1]) part(postGeo, M('#8a725a', { map: wood, roughness: .9 }), s * .86, 0, -1.1 + i * 3.9, jetty);

// ---------- one person with a lantern, for scale (1 unit = 1 metre) ----------
const cloth = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .85, sheen: 1, sheenRoughness: .45, sheenColor: '#ffd9a0', side: THREE.DoubleSide });
const blue = cloth('#3a4f78'), navy = cloth('#1c2436'), red = cloth('#b8402c'), skin = M('#c98f6a'), iron = M('#1a1a1e', { metalness: .6, roughness: .5 });
const person = grp(-2.6, .63, -.75), head = grp(0, 1.55, 0, person), lantern = grp(.4, .62, -.19, person), glow = new THREE.PointLight('#ffa552', 1.6, 9, 1.8); lantern.add(glow);
const ball = r => new THREE.SphereGeometry(r, 48, 32), hoop = (r, thick) => new THREE.TorusGeometry(r, thick, 16, 64).rotateX(Math.PI / 2);
const limb = (r, m, ...points) => part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => V(...p))), 24, r, 16), m, 0, 0, 0, person);
part(new THREE.LatheGeometry([[.262, .6], [.25, .66], [.215, .85], [.185, 1.04], [.2, 1.2], [.212, 1.31], [.19, 1.395], [.13, 1.44], [.06, 1.47]].map(p => new THREE.Vector2(...p)), 72), blue, 0, 0, 0, person).scale.z = .74; // coat
for (const s of [-1, 1]) { limb(.062, navy, [s * .09, .06, 0], [s * .09, .4, .01], [s * .08, .8, 0]); part(K.rgeo(.105, .12, .26, .05), navy, s * .095, .06, -.03, person); }
limb(.056, blue, [-.17, 1.37, 0], [-.255, 1.2, .02], [-.27, 1, .02], [-.25, .82, -.03]); part(ball(.048), skin, -.25, .79, -.04, person);
limb(.056, blue, [.17, 1.37, 0], [.26, 1.2, -.02], [.33, 1.03, -.09], [.38, .93, -.17]); part(ball(.048), skin, .39, .9, -.18, person);
part(ball(.112), skin, 0, .06, 0, head); part(ball(.118), red, 0, .095, .012, head); part(hoop(.108, .026), red, 0, .07, .01, head).rotation.x = -.25; part(ball(.036), red, 0, .225, .02, head);
part(hoop(.088, .042), red, 0, 1.47, 0, person); const scarf = part(new THREE.PlaneGeometry(1, 1, 6, 24), red, 0, 0, 0, person).geometry;
part(new THREE.CylinderGeometry(.045, .045, .12, 32), GM('#ffb45e', 6), 0, 0, 0, lantern); part(new THREE.TorusGeometry(.075, .006, 8, 40, Math.PI).scale(1, 1.9, 1), iron, 0, .1, 0, lantern);
for (const [r, y] of [[.066, -.075], [.066, .075], [.035, .1]]) part(new THREE.CylinderGeometry(r * .85, r, .025, 32), iron, 0, y, 0, lantern);
function wind(t) { // the end of the scarf flies, the lantern swings and flickers, the head tips back
  const p = scarf.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = Math.floor(i / 7) / 24, side = i % 7 / 6 - .5; // k runs from the neck to the loose end
    p.setXYZ(i, -.08 - .4 * k + side * .03, 1.47 - .16 * k + side * .11 * (1 - .2 * k) + .05 * k * k * Math.sin(t * 5 - k * 5), .07 + .09 * k + .06 * k * Math.sin(t * 4.2 - k * 6)); }
  p.needsUpdate = true; scarf.computeVertexNormals();
  lantern.rotation.z = .07 * Math.sin(t * 2.1); glow.intensity = 1.6 + .12 * Math.sin(t * 11) + .08 * Math.sin(t * 17.3); head.rotation.x = .3 + .05 * Math.sin(t * .9);
}

// ---------- the shot ----------
K.LOOKS.saturnlight = { top: '#04081a', mid: '#0a1430', bot: '#1c2c4c', fog: '#33425c', hs: '#7f9cd6', hg: '#0c1420', hemi: 1.5, sunC: '#ffd9a0', sun: 2.2, exp: 1.1, glow: 0 };
K.SUN.copy(toSaturn); // tonight Saturn is the lamp
const S = [];
S[1] = {
  post: { dof: false, bloom: { strength: .35, radius: .7, threshold: 2 } },
  stage: (s, u, t) => { sky.uniforms.time.value = ripples.uniforms.time.value = t; wind(t); },
  cam: (s, u, t) => { // slides and moves in without turning: the jetty shifts, Saturn stays put, and that is what makes it feel far away
    K.cam(u, [.5, 1.4, 16.4], [-.1, 1.5, 14.4], [.5, 3.3, .4], [-.1, 3.4, -1.6], 64, undefined, t); camera.updateMatrixWorld(); reflectWorld();
  },
};
finish(S, { look: () => 'saturnlight', fillAt: () => 0, hl: { saturn: '#ffd27a', moon: '#a9c8ff' } });
