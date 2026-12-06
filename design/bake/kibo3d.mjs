// Kibo 3D – one fused plush body (SDF → surface nets) with shell fur and an expressive painted face.
// Placeholder for the final Blender GLB; the look (shape, fur, face) is what we are locking here.
import * as THREE from 'three';

/* ---------------- SDF body ---------------- */
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
function sdEll(px, py, pz, cx, cy, cz, rx, ry, rz) {
  const x = (px - cx) / rx, y = (py - cy) / ry, z = (pz - cz) / rz;
  const k0 = Math.hypot(x, y, z), k1 = Math.hypot(x / rx, y / ry, z / rz);
  return k0 * (k0 - 1) / (k1 || 1e-6);
}
function sdRoundCone(px, py, pz, ax, ay, az, bx, by, bz, r1, r2) {
  const bax = bx - ax, bay = by - ay, baz = bz - az, l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  const pax = px - ax, pay = py - ay, paz = pz - az, y = pax * bax + pay * bay + paz * baz, z = y - l2;
  const qx = pax * l2 - bax * y, qy = pay * l2 - bay * y, qz = paz * l2 - baz * y;
  const x2 = qx * qx + qy * qy + qz * qz, y2 = y * y * l2, z2 = z * z * l2, k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
export const PIV_L = new THREE.Vector3(-0.66, 1.5, 0.06), PIV_R = new THREE.Vector3(0.66, 1.5, 0.06);
const ARM_END = [0.27, -0.68, 0.1]; // right arm, relative to its shoulder pivot: hangs along the side, mitten hand
// cute mitten paw (right-arm local space). Hanging arm: palm faces the body and a bit forward,
// thumb sits on the front, finger beans sit at the bottom tip of the mitten, like a real paw.
const HAND = [0.29, -0.7, 0.13];
// palm turned mostly toward the body (about 20° forward), so the hand reads naturally when hanging
const TURN = 0.42;
const turn = ([x, y, z]) => { const dx = x - HAND[0], dz = z - HAND[2], c = Math.cos(TURN), s = Math.sin(TURN); return [HAND[0] + dx * c - dz * s, y, HAND[2] + dx * s + dz * c]; };
const PALM = turn([0.19, -0.69, 0.23]);
const BEANS = [[0.12, -0.8, 0.18], [0.175, -0.805, 0.235], [0.23, -0.8, 0.29]].map(turn);
const THUMB = turn([0.26, -0.64, 0.29]);
const v3 = a => `vec3(${a.map(n => n.toFixed(4)).join(',')})`;
function armSD(x, y, z) {
  let d = sdRoundCone(x, y, z, 0, 0, 0, 0.27, -0.6, 0.1, 0.12, 0.15);
  d = smin(d, Math.hypot(x - HAND[0], y - HAND[1], z - HAND[2]) - 0.19, 0.08);   // hand
  d = smin(d, Math.hypot(x - THUMB[0], y - THUMB[1], z - THUMB[2]) - 0.07, 0.035); // thumb, front
  d = smin(d, Math.hypot(x - PALM[0], y - PALM[1], z - PALM[2]) - 0.085, 0.02);   // palm pad, inner side
  for (const [bx, by, bz] of BEANS) d = smin(d, Math.hypot(x - bx, y - by, z - bz) - 0.036, 0.012);
  return d;
}
function field(x, y, z) {
  // taller pear body + hood with a soft neck curve
  const torso = sdEll(x, y, z, 0, 1.12, 0.02, 0.8, 0.78, 0.66);
  const head = sdEll(x, y, z, 0, 1.88, 0.01, 0.62, 0.56, 0.58);
  const body = smin(torso, head, 0.2);
  // round butt flowing down into short plush thighs, then feet
  const cheeks = smin(sdEll(x, y, z, -0.23, 0.74, -0.38, 0.3, 0.3, 0.28), sdEll(x, y, z, 0.23, 0.74, -0.38, 0.3, 0.3, 0.28), 0.02);
  // legs are separate jointed meshes now (see legSD); the body keeps a soft rounded bottom
  let d = smin(body, cheeks, 0.14);
  d = smax(d, -sdEll(x, y, z, 0, 1.86, 0.84, 0.4, 0.31, 0.24), 0.05); // shallow hood rim
  d = smin(d, sdEll(x, y, z, 0, 1.86, 0.47, 0.36, 0.28, 0.2), 0.035);  // face dome, sticks out past the fur
  return { d };
}
// arm in its own frame; AO also "sees" the body so the inner arm darkens where it rests on the belly
const armField = (x, y, z) => ({ d: armSD(x, y, z) });
const armAO = (x, y, z) => ({ d: Math.min(armSD(x, y, z), field(x + PIV_R.x, y + PIV_R.y, z + PIV_R.z).d) });

/* ---------------- legs (jointed) ----------------
 * Each leg is its own mesh hanging from a hip pivot placed at the centre of the thigh's top sphere, deep inside
 * the body: rotating the leg about that point keeps the top of the thigh in place, so no gap ever opens.
 * Right leg, in its pivot's local space (the left leg is the same mesh mirrored). */
export const LEG_PIV_R = new THREE.Vector3(0.27, 0.62, 0.03);
const SOLE_Y = -0.62; // flat sole: the ground when the leg hangs straight
function legSD(x, y, z) {
  let d = sdRoundCone(x, y, z, 0, 0.02, 0, 0.04, -0.4, 0.07, 0.24, 0.19);              // plush thigh
  d = smin(d, sdEll(x, y, z, 0.05, -0.49, 0.22, 0.22, 0.14, 0.29), 0.09);             // foot
  for (const dx of [-0.11, 0, 0.11]) d = smin(d, Math.hypot(x - 0.05 - dx, y + 0.51, z - 0.46) - 0.07, 0.03); // toes
  return Math.max(d, -(y - SOLE_Y));
}
const legField = (x, y, z) => ({ d: legSD(x, y, z) });
const legAO = (x, y, z) => ({ d: Math.min(legSD(x, y, z), field(x + LEG_PIV_R.x, y + LEG_PIV_R.y, z + LEG_PIV_R.z).d) });

const GEO = {};
export function bodyGeometry() { return GEO.body || (GEO.body = nets(field, field, -1.0, -0.06, -0.95, 2.0, 2.6, 1.83, 0.028)); }
export function armGeometry() { return GEO.arm || (GEO.arm = nets(armField, armAO, -0.2, -0.95, -0.2, 0.8, 1.15, 0.58, 0.018)); }
export function legGeometry() { return GEO.leg || (GEO.leg = nets(legField, legAO, -0.3, -0.66, -0.3, 0.7, 0.98, 0.9, 0.018)); }
function nets(FN, AOF, x0, y0, z0, sx, sy, sz, S) {
  const field = FN;
  const nx = Math.ceil(sx / S) + 1, ny = Math.ceil(sy / S) + 1, nz = Math.ceil(sz / S) + 1;
  const f = new Float32Array(nx * ny * nz), id = (x, y, z) => (z * ny + y) * nx + x;
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) f[id(x, y, z)] = field(x0 + x * S, y0 + y * S, z0 + z * S).d;
  const cnx = nx - 1, cny = ny - 1, cell = new Int32Array(cnx * cny * (nz - 1)).fill(-1), cid = (x, y, z) => (z * cny + y) * cnx + x;
  const pos = [], idx = [];
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let m = 0; for (let i = 0; i < 8; i++) { v[i] = f[id(x + C[i][0], y + C[i][1], z + C[i][2])]; if (v[i] < 0) m |= 1 << i; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) { if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]);
      sx += C[a][0] + (C[b][0] - C[a][0]) * t; sy += C[a][1] + (C[b][1] - C[a][1]) * t; sz += C[a][2] + (C[b][2] - C[a][2]) * t; n++; }
    cell[cid(x, y, z)] = pos.length / 3;
    pos.push(x0 + (x + sx / n) * S, y0 + (y + sy / n) * S, z0 + (z + sz / n) * S);
  }
  const quad = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; idx.push(a, b, c, a, c, d); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const s0 = f[id(x, y, z)] < 0;
    if (s0 !== (f[id(x + 1, y, z)] < 0)) quad(cell[cid(x, y - 1, z - 1)], cell[cid(x, y, z - 1)], cell[cid(x, y, z)], cell[cid(x, y - 1, z)]);
    if (s0 !== (f[id(x, y + 1, z)] < 0)) quad(cell[cid(x - 1, y, z - 1)], cell[cid(x - 1, y, z)], cell[cid(x, y, z)], cell[cid(x, y, z - 1)]);
    if (s0 !== (f[id(x, y, z + 1)] < 0)) quad(cell[cid(x - 1, y - 1, z)], cell[cid(x, y - 1, z)], cell[cid(x, y, z)], cell[cid(x - 1, y, z)]);
  }
  const N = pos.length / 3, nor = new Float32Array(N * 3), wl = new Float32Array(N), wr = new Float32Array(N), ao = new Float32Array(N), e = 0.004;
  for (let i = 0; i < N; i++) {
    const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2];
    let gx = field(px + e, py, pz).d - field(px - e, py, pz).d, gy = field(px, py + e, pz).d - field(px, py - e, pz).d, gz = field(px, py, pz + e).d - field(px, py, pz - e).d;
    const gl = Math.hypot(gx, gy, gz) || 1; gx /= gl; gy /= gl; gz /= gl;
    nor[i * 3] = gx; nor[i * 3 + 1] = gy; nor[i * 3 + 2] = gz;
    let occ = 0; for (let k = 1; k <= 4; k++) { const h = 0.05 * k; occ += (h - AOF(px + gx * h, py + gy * h, pz + gz * h).d) / (1 << k); }
    ao[i] = Math.min(1, Math.max(0.45, 1 - 3.2 * occ));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aL', new THREE.BufferAttribute(wl, 1));
  g.setAttribute('aR', new THREE.BufferAttribute(wr, 1));
  g.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
  g.setIndex(idx);
  return g;
}

/* ---------------- fur shader ---------------- */
export const VERT = /* glsl */`
  attribute float aShell, aL, aR, aAO;
  uniform float uLen, uTime, uAngL, uAngR; uniform vec3 uPivL, uPivR;
  varying vec3 vBase, vN0, vN; varying float vH, vAO; varying vec3 vViewN, vViewDir;
  vec3 rz(vec3 v, float a){ float s = sin(a), c = cos(a); return vec3(c*v.x - s*v.y, s*v.x + c*v.y, v.z); }
  void main(){
    vec3 p = position, n = normal;
    if (aL > 0.001) { float a = uAngL * aL; p = rz(p - uPivL, a) + uPivL; n = rz(n, a); }
    if (aR > 0.001) { float a = uAngR * aR; p = rz(p - uPivR, a) + uPivR; n = rz(n, a); }
    float h = aShell;
    vec3 d = n * h * uLen; d.y -= h * h * uLen * 0.3; d.x += sin(uTime * 1.4 + p.y * 5.0) * h * h * uLen * 0.1;
    p += d;
    vBase = position; vN0 = normal; vN = n; vH = h; vAO = aAO;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vViewN = normalize(normalMatrix * n); vViewDir = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
export const FRAG = /* glsl */`
  // pads follow the JS paw layout
  uniform vec3 uColor, uTip; uniform float uDensity; uniform sampler2D uFace;
  varying vec3 vBase, vN0, vN; varying float vH, vAO; varying vec3 vViewN, vViewDir;
  float hash(vec3 p){ p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  void main(){
    vec2 fq = vec2(vBase.x / 0.34, (vBase.y - 1.86) / 0.265);
    bool pad = false;
  #ifdef ARM
    bool face = false;
    vec3 pb = vBase;
    pad = distance(pb, ${v3(PALM)}) < 0.1
       || distance(pb, ${v3(BEANS[0])}) < 0.046 || distance(pb, ${v3(BEANS[1])}) < 0.046 || distance(pb, ${v3(BEANS[2])}) < 0.046;
  #elif defined(LEG)
    bool face = false;
    vec2 fx = vec2(vBase.x - 0.05, vBase.z - 0.22);
    pad = vBase.y < -0.57 && length(fx / vec2(0.15, 0.2)) < 1.0;                      // sole pad
    for (int i = -1; i <= 1; i++) {                                                     // toe beans under the toes
      vec3 tb = vec3(0.05 + float(i) * 0.11, -0.57, 0.47);
      if (distance(vBase, tb) < 0.05 && vBase.y < -0.535) pad = true;
    }
  #else
    bool face = vBase.z > 0.28 && length(fq) < 1.0;
  #endif
    float r2 = 0.5;
    if (vH > 0.0) {
      if (face || pad) discard;
      vec3 n = normalize(vN0);
      const mat3 R = mat3(0.36,0.48,-0.8, -0.8,0.6,0.0, 0.48,0.64,0.6);
      vec3 rb = R * vBase;
      vec3 q1 = rb * uDensity, q2 = rb * uDensity * 1.37 + 0.5;
      vec3 f1 = fract(q1) - 0.5, f2 = fract(q2) - 0.5; f1 -= dot(f1, n) * n; f2 -= dot(f2, n) * n;
      float a = hash(floor(q1)), b = hash(floor(q2));
      float h1 = vH / mix(0.55, 1.0, a), h2 = vH / mix(0.45, 0.9, b);
      bool k1 = h1 <= 1.0 && length(f1) < (1.0 - h1) * 0.7 + 0.05;
      bool k2 = h2 <= 1.0 && length(f2) < (1.0 - h2) * 0.62 + 0.05;
      if (!k1 && !k2) discard;
      r2 = hash(floor(q1) + 3.7);
    }
    vec3 L = normalize(vec3(0.35, 0.85, 0.55));
    float wrap = dot(normalize(vViewN), L) * 0.5 + 0.5;
    float rim = pow(1.0 - max(dot(normalize(vViewN), vViewDir), 0.0), 2.6);
    vec3 col;
    if (pad) {
      float spec = pow(max(dot(reflect(-L, normalize(vViewN)), vViewDir), 0.0), 20.0) * 0.18;
      col = vec3(0.93, 0.56, 0.62) * (0.7 + 0.42 * wrap) * mix(0.7, 1.0, vAO) + spec + rim * 0.12;
    } else if (face) {
      vec3 sk = texture2D(uFace, fq * 0.5 + 0.5).rgb;
      float spec = pow(max(dot(reflect(-L, normalize(vViewN)), vViewDir), 0.0), 18.0) * 0.08;
      col = sk * (0.72 + 0.38 * wrap) * mix(0.62, 1.0, vAO) + spec;
    } else {
      float ao = mix(0.6, 1.0, pow(vH, 0.6)) * mix(0.55, 1.0, vAO);
      col = mix(uColor, uTip, smoothstep(0.35, 1.0, vH)) * (0.86 + r2 * 0.22);
      float spec = pow(max(dot(reflect(-L, normalize(vViewN)), vViewDir), 0.0), 12.0) * 0.12 * vH;
      col = col * (0.62 + 0.5 * wrap) * ao + (rim * 0.3 * vH + spec) * vec3(1.0, 0.96, 0.9);
    }
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

/* ---------------- painted, animated face ---------------- */
export const EXPRESSIONS = {
  happy: { eye: 'dot', mouth: 'smile', blush: 0.8 },
  joy: { eye: 'joy', mouth: 'open', blush: 1 },
  celebrate: { eye: 'star', mouth: 'grin', blush: 1 },
  love: { eye: 'heart', mouth: 'smile', blush: 1 },
  alert: { eye: 'wide', mouth: 'wavy', blush: 0.3, brow: 'worried', sweat: true },
  sad: { eye: 'sad', mouth: 'frown', blush: 0.4, brow: 'worried', tear: true },
  sleepy: { eye: 'closed', mouth: 'o', blush: 0.6 },
  wow: { eye: 'wide', mouth: 'o', blush: 0.7 },
};
const INK = '#1d1522';
function star(c, x, y, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); }
function heart(c, x, y, r) { c.beginPath(); c.moveTo(x, y + r * 0.9); c.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.7, y - r * 1.3, x, y - r * 0.45); c.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.6, y - r * 0.2, x, y + r * 0.9); c.closePath(); }
function drop(c, x, y, r, col) { const g = c.createLinearGradient(x, y - r * 2, x, y + r); g.addColorStop(0, '#d9f1ff'); g.addColorStop(1, col); c.fillStyle = g; c.beginPath(); c.moveTo(x, y - r * 2); c.bezierCurveTo(x + r * 1.1, y - r * 0.6, x + r, y + r, x, y + r); c.bezierCurveTo(x - r, y + r, x - r * 1.1, y - r * 0.6, x, y - r * 2); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.2, r * 0.25, 0, 7); c.fill(); }

export function drawFace(c, W, H, s) {
  c.clearRect(0, 0, W, H);
  c.fillStyle = '#f8dcc3'; c.fillRect(0, 0, W, H);
  let g = c.createRadialGradient(W * 0.42, H * 0.32, 10, W * 0.42, H * 0.32, W * 0.55); g.addColorStop(0, 'rgba(255,248,240,.75)'); g.addColorStop(1, 'rgba(255,248,240,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.save(); c.translate(W / 2, H / 2); c.scale(1, H / W);
  g = c.createRadialGradient(0, 0, W * 0.33, 0, 0, W * 0.5); g.addColorStop(0, 'rgba(190,120,90,0)'); g.addColorStop(1, 'rgba(190,120,90,.45)'); c.fillStyle = g; c.fillRect(-W, -W, W * 2, W * 2); c.restore();
  [-1, 1].forEach(k => { const x = W / 2 + k * W * 0.3, y = H * 0.63; const b = c.createRadialGradient(x, y, 2, x, y, 58); b.addColorStop(0, `rgba(255,118,140,${0.6 * s.blush})`); b.addColorStop(1, 'rgba(255,118,140,0)'); c.fillStyle = b; c.fillRect(x - 60, y - 60, 120, 120); });
  const cx = W / 2, ey = H * 0.45, open = s.open ?? 1, lx = (s.lx || 0) * 9, ly = (s.ly || 0) * 6, r = 33;
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = INK; c.fillStyle = INK;
  [-1, 1].forEach(k => {
    const ex = cx + k * 100;
    const eye = open < 0.2 && ['dot', 'wide', 'sad'].includes(s.eye) ? 'blink' : s.eye;
    c.lineWidth = 10; c.strokeStyle = INK;
    if (eye === 'dot' || eye === 'sad' || eye === 'wide') {
      const rr = eye === 'wide' ? r * 1.22 : eye === 'sad' ? r * 0.82 : r;
      c.fillStyle = INK; c.beginPath(); c.ellipse(ex + lx, ey + ly, rr * 0.92, rr * 1.06, 0, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(ex + lx + rr * 0.32, ey + ly - rr * 0.38, rr * 0.34, 0, 7); c.fill();
      c.beginPath(); c.arc(ex + lx - rr * 0.3, ey + ly + rr * 0.36, rr * 0.15, 0, 7); c.fill();
      if (eye === 'wide') { c.beginPath(); c.arc(ex + lx + rr * 0.05, ey + ly + rr * 0.1, rr * 0.1, 0, 7); c.fill(); }
    } else if (eye === 'blink' || eye === 'closed') {
      c.beginPath(); c.arc(ex, ey - 8, r * 0.85, Math.PI * 0.18, Math.PI * 0.82); c.stroke();
    } else if (eye === 'joy') {
      c.beginPath(); c.arc(ex, ey + 12, r * 0.9, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    } else if (eye === 'star') {
      c.fillStyle = '#ffc83d'; c.lineWidth = 5; star(c, ex, ey, r * 1.25); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(ex - 6, ey - 8, 5, 0, 7); c.fill();
    } else if (eye === 'heart') {
      c.fillStyle = '#ff5c8a'; c.lineWidth = 4; heart(c, ex, ey, r * 0.95); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(ex - 8, ey - 6, 5, 0, 7); c.fill();
    }
    if (s.brow === 'worried') { c.lineWidth = 7; c.beginPath(); c.moveTo(ex - k * 26, ey - 52); c.lineTo(ex + k * 22, ey - 64); c.stroke(); }
  });
  const my = H * 0.68; c.strokeStyle = INK; c.lineWidth = 7.5;
  switch (s.mouth) {
    case 'smile': c.beginPath(); c.arc(cx, my - 18, 26, Math.PI * 0.22, Math.PI * 0.78); c.stroke(); break;
    case 'open': case 'grin': {
      const w = s.mouth === 'grin' ? 40 : 28, h = s.mouth === 'grin' ? 34 : 26;
      const path = () => { c.beginPath(); c.moveTo(cx - w, my - 8); c.quadraticCurveTo(cx, my - 2, cx + w, my - 8); c.quadraticCurveTo(cx + w * 0.9, my + h, cx, my + h); c.quadraticCurveTo(cx - w * 0.9, my + h, cx - w, my - 8); };
      c.fillStyle = '#7a2b3e'; path(); c.fill();
      c.save(); path(); c.clip(); c.fillStyle = '#ff8fa6'; c.beginPath(); c.ellipse(cx, my + h * 0.85, w * 0.6, h * 0.38, 0, 0, 7); c.fill(); c.restore();
      c.lineWidth = 5; path(); c.stroke(); break; }
    case 'o': c.fillStyle = '#7a2b3e'; c.beginPath(); c.ellipse(cx, my, 13, 15, 0, 0, 7); c.fill(); c.lineWidth = 5; c.stroke(); break;
    case 'wavy': c.beginPath(); for (let i = 0; i <= 6; i++) c.lineTo(cx - 30 + i * 10, my + (i % 2 ? -6 : 4)); c.stroke(); break;
    case 'frown': c.beginPath(); c.arc(cx, my + 20, 20, Math.PI * 1.22, Math.PI * 1.78); c.stroke(); break;
  }
  if (s.sweat) drop(c, W * 0.86, H * 0.3, 13, '#7cc8ff');
  if (s.tear) drop(c, cx + 98, ey + 52 + ((s.t || 0) * 30 % 30), 9, '#7cc8ff');
}

/* ---------------- builders ---------------- */
function soft(inner, outer, size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d');
  const gr = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer); x.fillStyle = gr; x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildKibo({ shells = 38 } = {}) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const fc = document.createElement('canvas'); fc.width = 512; fc.height = 400;
  const faceTex = new THREE.CanvasTexture(fc); faceTex.colorSpace = THREE.SRGBColorSpace; faceTex.anisotropy = 4;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#e3d0b3') }, uTip: { value: new THREE.Color('#fff9ef') },
      uLen: { value: 0.062 }, uTime: { value: 0 }, uDensity: { value: 135 }, uFace: { value: faceTex },
      uAngL: { value: 0 }, uAngR: { value: 0 }, uPivL: { value: PIV_L }, uPivR: { value: PIV_R },
    },
    vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
  });
  const g = bodyGeometry().clone();
  const arr = new Float32Array(shells); for (let i = 0; i < shells; i++) arr[i] = i / (shells - 1);
  g.setAttribute('aShell', new THREE.InstancedBufferAttribute(arr, 1));
  const mesh = new THREE.InstancedMesh(g, mat, shells); mesh.frustumCulled = false; body.add(mesh);
  const armMat = mat.clone(); armMat.uniforms = mat.uniforms; armMat.defines = { ARM: 1 };
  const ag = armGeometry().clone(); ag.setAttribute('aShell', new THREE.InstancedBufferAttribute(arr, 1));
  const arm = (side) => {
    const pivot = new THREE.Group(); pivot.position.set(PIV_R.x * side, PIV_R.y, PIV_R.z);
    const m = new THREE.InstancedMesh(ag, armMat, shells); m.frustumCulled = false; m.scale.x = side; pivot.add(m);
    body.add(pivot); return pivot;
  };
  const armL = arm(-1), armR = arm(1);
  const legMat = mat.clone(); legMat.uniforms = mat.uniforms; legMat.defines = { LEG: 1 };
  const lg = legGeometry().clone(); lg.setAttribute('aShell', new THREE.InstancedBufferAttribute(arr, 1));
  const leg = (side) => {
    const pivot = new THREE.Group(); pivot.position.set(LEG_PIV_R.x * side, LEG_PIV_R.y, LEG_PIV_R.z);
    const m = new THREE.InstancedMesh(lg, legMat, shells); m.frustumCulled = false; m.scale.x = side; pivot.add(m);
    body.add(pivot); return pivot;
  };
  const legL = leg(-1), legR = leg(1);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), new THREE.MeshBasicMaterial({ map: soft('rgba(70,40,90,0.34)', 'rgba(70,40,90,0)'), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.004; root.add(shadow);
  return { root, body, mat, shadow, armL, armR, legL, legR, face: { canvas: fc, ctx: fc.getContext('2d'), tex: faceTex, key: '' } };
}

export function buildEgg() {
  const root = new THREE.Group();
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d');
  const bg = x.createLinearGradient(0, 0, 0, 512); bg.addColorStop(0, '#fff7ea'); bg.addColorStop(1, '#ffe9d2'); x.fillStyle = bg; x.fillRect(0, 0, 1024, 512);
  const cols = ['#ffc2d6', '#bfe3ff', '#c9f2dc', '#ddd0ff', '#ffe49a'];
  for (let i = 0; i < 70; i++) { x.fillStyle = cols[i % 5]; x.beginPath(); x.ellipse(Math.random() * 1024, 60 + Math.random() * 390, 14 + Math.random() * 24, 12 + Math.random() * 18, Math.random() * 3, 0, 7); x.fill(); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  // smooth egg profile (one continuous curve, no seam at the middle)
  const prof = [];
  for (let i = 0; i <= 160; i++) { const t = (i / 160) * Math.PI; const y = -Math.cos(t); prof.push(new THREE.Vector2(Math.sin(t) * (1 - 0.13 * y - 0.03 * y * y), y)); }
  const geo = new THREE.LatheGeometry(prof, 160);
  const egg = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25 }));
  egg.scale.set(0.78, 1, 0.78); egg.position.y = 1.02; root.add(egg);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft('rgba(255,230,160,0.9)', 'rgba(255,230,160,0)'), transparent: true, depthWrite: false }));
  glow.scale.set(3.2, 3.2, 1); glow.position.set(0, 1.05, -0.6); root.add(glow);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.3), new THREE.MeshBasicMaterial({ map: soft('rgba(70,40,90,0.3)', 'rgba(70,40,90,0)'), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.004; root.add(shadow);
  return { root, egg, glow };
}

/* ---------------- mount into a <canvas> ---------------- */
export function mount(canvas) {
  const kind = canvas.dataset.kibo; let mood = canvas.dataset.mood || 'happy';
  const mini = canvas.classList.contains('mini');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fff7ee', '#d9c3e8', 1.7));
  const key = new THREE.DirectionalLight('#ffffff', 2.0); key.position.set(2, 4, 5); scene.add(key);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
  const isEgg = kind === 'egg';
  const k = isEgg ? buildEgg() : buildKibo({ shells: mini ? 26 : 38 });
  scene.add(k.root);
  const clock = new THREE.Clock();

  let rotY = mini ? -0.25 : 0.2, vel = 0, drag = false, lastX = 0, moved = 0, jump = 0, jumpV = 0, squash = 0, joyUntil = 0, gx = 0, gy = 0;
  canvas.addEventListener('pointerdown', e => { drag = true; lastX = e.clientX; moved = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - lastX; lastX = e.clientX; moved += Math.abs(dx); vel = dx * 0.012; rotY += vel; });
  canvas.addEventListener('pointerup', () => { drag = false; if (moved < 6 && jump < 0.001) { jumpV = 0.085; squash = 1; joyUntil = clock.getElapsedTime() + 1.3; } });
  window.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); gx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 300)); gy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * 0.35)) / 300)); });
  let viewLock = null;
  canvas.kibo = { setMood: m => { mood = m; }, setView: a => { viewLock = a; rotY = a ?? rotY; vel = 0; } };

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const dist = Math.max((isEgg ? 1.55 : 1.9) / t, (isEgg ? 1.25 : 1.78) / (t * cam.aspect));
    cam.position.set(0, (isEgg ? 1.25 : 1.4) + dist * 0.025, dist); cam.lookAt(0, isEgg ? 1.05 : 1.28, 0);
  };
  new ResizeObserver(resize).observe(canvas); resize();

  let nextBlink = 1 + Math.random() * 2, nextJoy = 4 + Math.random() * 4;
  const loop = () => {
    const t = clock.getElapsedTime();
    if (!drag) { vel *= 0.94; rotY += vel; const base = viewLock ?? ((mini ? -0.25 : 0.2) + 0.2 * Math.sin(t * 0.3)); rotY += (base - rotY) * (viewLock == null ? 0.004 : 0.08); }
    jumpV -= 0.007; jump += jumpV; if (jump < 0) { jump = 0; if (jumpV < -0.02) squash = 0.7; jumpV = 0; }
    squash *= 0.87; k.root.rotation.y = rotY;
    if (isEgg) {
      k.egg.rotation.z = Math.sin(t * 7) * 0.09 * Math.max(0, Math.sin(t * 1.2)); k.egg.position.y = 1.02 + jump;
      k.glow.material.opacity = 0.75 + Math.sin(t * 2) * 0.25;
    } else {
      k.mat.uniforms.uTime.value = t;
      const br = Math.sin(t * 2.1) * 0.016; let up = 0, sx = 0;
      if (mood === 'celebrate') up = Math.abs(Math.sin(t * 4)) * 0.15;
      if (mood === 'alert') sx = Math.sin(t * 32) * 0.016 * (Math.sin(t * 1.6) > 0.35 ? 1 : 0);
      k.body.position.set(sx, jump + up, 0);
      k.body.scale.set(1 - br * 0.5 + squash * 0.07, 1 + br - squash * 0.11, 1 - br * 0.5 + squash * 0.07);
      const sway = Math.sin(t * 2.1) * 0.04; let l = -sway, r = sway, waving = false;
      if (mood === 'celebrate') { l = -1.95 + Math.sin(t * 8) * 0.2; r = 1.95 + Math.sin(t * 8 + 1) * 0.2; }
      else if (mood === 'alert') { l = -0.35 + Math.sin(t * 20) * 0.05; r = 0.35 - Math.sin(t * 20) * 0.05; }
      else if (mood === 'sad') { l = 0.08; r = -0.08; }
      else if (mood === 'happy' && !mini) { const w = Math.max(0, Math.sin(t * 0.8)); waving = w > 0.3; r = w * (1.9 + Math.sin(t * 9) * 0.25); }
      if (t < joyUntil) { l = -1.3; r = 1.3; }
      k.armL.rotation.z += (l - k.armL.rotation.z) * 0.18;
      k.armR.rotation.z += (r - k.armR.rotation.z) * 0.18;
      if (t > nextJoy && mood === 'happy') { joyUntil = t + 1.1; nextJoy = t + 5 + Math.random() * 5; }
      let ex = { ...(EXPRESSIONS[mood] || EXPRESSIONS.happy) };
      if (t < joyUntil) ex = { ...EXPRESSIONS.joy };
      else if (waving) ex.mouth = 'open';
      if (mood === 'celebrate' && Math.sin(t * 2) > 0.6) ex = { ...EXPRESSIONS.joy, mouth: 'grin' };
      const bt = t - nextBlink; const open = bt > 0 && bt < 0.13 ? 0.08 : 1; if (bt > 0.13) nextBlink = t + 2 + Math.random() * 3;
      const jit = mood === 'alert' ? Math.sin(t * 13) * 0.25 : 0;
      ex.open = open; ex.lx = Math.round((gx + jit) * 4) / 4; ex.ly = Math.round(gy * 4) / 4; ex.t = mood === 'sad' ? Math.floor(t * 8) / 8 : 0;
      const keyStr = JSON.stringify(ex);
      if (keyStr !== k.face.key) { k.face.key = keyStr; drawFace(k.face.ctx, 512, 400, ex); k.face.tex.needsUpdate = true; }
      k.shadow.scale.setScalar(1 - (jump + up) * 0.7);
    }
    renderer.render(scene, cam);
    requestAnimationFrame(loop);
  };
  loop();
}
