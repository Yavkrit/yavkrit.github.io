import { VERT, SKY, HOLE, WORLD, LAUNCH } from './shaders.js?v=5';

const V = {
  sub: (a, b) => a.map((x, i) => x - b[i]), add: (a, b, k = 1) => a.map((x, i) => x + b[i] * k),
  norm: a => { const n = Math.hypot(...a) || 1; return a.map(x => x / n); },
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
};
const mix = (a, b, t) => Array.isArray(a) ? a.map((x, i) => mix(x, b[i], t)) : a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);

// Camera marks. `l` is the distance along the wormhole; `p` and `at` are used once we are through.
// `off` slides the subject on screen so it never sits under the text.
const w = (star, disc, pulsar, galaxy, home = 0, pin = 0) => [star, disc, pulsar, galaxy, home, pin];
export const SHOTS = {
  dawn:   { s: 0, off: [0, 0] },                 // s: 0 on the pad, 1 in space; phi: the Sun's place in its day
  ignite: { s: .20, off: [0, 0] },
  climb:  { s: .46, off: [0, 0] },
  clouds: { s: .66, off: [0, 0] },
  stage:  { s: .765, off: [0, 0] },
  nose:   { s: .90, off: [0, 0] },
  space:  { s: 1, off: [0, 0] },
  speck:  { l: 34, off: [0, 0] },
  hero:   { l: 9, off: [0, 0] },
  about:  { l: 3.9, off: [-.52, -.02] },
  fall:   { l: 1.5, off: [0, 0] },
  throat: { l: .05, off: [0, 0] },
  out:    { l: -9, off: [0, 0] },
  far:    { p: [0, 0, -420], at: [0, 0, 60], w: w(1, 0, 0, 0), off: [0, 0] },
  star:   { p: [-15, 6, 32], at: [-5, 4.2, 58], w: w(1, 0, 0, 0), off: [.42, .02] },
  line:   { p: [-21, 9.5, 41], at: [-8, 7, 56], w: w(1, 0, 0, 0), off: [-.34, -.02] },
  disc:   { p: [54, 17, 66], at: [70, -6, 95], w: w(0, 1, 0, 0), off: [-.42, -.04] },
  disc2:  { p: [66, 6, 75], at: [71, -5, 95], w: w(0, 1, 0, 0), off: [-.10, -.10] },
  pulsar: { p: [-44, 13, 112], at: [-60, 8, 140], w: w(0, 0, 1, 0), off: [-.40, -.02] },
  pulsar2:{ p: [-47, 5, 118], at: [-60, 8, 140], w: w(0, 0, 1, 0), off: [.42, .02] },
  galaxy: { p: [6, 32, 196], at: [30, -14, 260], w: w(0, 0, 0, 1), off: [-.34, -.06] },
  galaxy2:{ p: [22, 6, 226], at: [30, -14, 262], w: w(0, 0, 0, 1), off: [-.16, .10] },
  return: { p: [10, 9, 330], at: [0, 0, 400], w: w(0, 0, 0, 0, 1, 0), off: [0, 0] },
  home:   { p: [4, 5.5, 378.5], at: [0, 0, 400], w: w(0, 0, 0, 0, 1, 1), off: [-.42, .06] },
  home2:  { p: [-5, 7, 380], at: [0, 0, 400], w: w(0, 0, 0, 0, 1, 0), off: [.44, .04] },
  home3:  { p: [2.5, 8.5, 389], at: [0, 1, 400], w: w(0, 0, 0, 0, 1, 0), off: [0, .46] },
  land:   { s: .52, phi: 2.72, off: [0, 0] },
  touch:  { s: .30, phi: 2.86, off: [0, 0] },
  dusk:   { s: 0, phi: 3.03, off: [0, 0] },
};
for (const s of Object.values(SHOTS)) s.kind = 's' in s ? 'launch' : 'l' in s ? 'hole' : 'world';

export function createUniverse(canvas, { still = false } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  const program = fs => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    return { p, u: {} };
  };
  const ready = o => {
    if (!gl.getProgramParameter(o.p, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(o.p) + gl.getAttachedShaders(o.p).map(s => gl.getShaderInfoLog(s)).join('\n'));
    const n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const { name } = gl.getActiveUniform(o.p, i); o.u[name] = gl.getUniformLocation(o.p, name); }
    return o;
  };
  const sky = program(SKY), hole = program(HOLE), world = program(WORLD), launch = program(LAUNCH);
  [sky, hole, world, launch].forEach(ready);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

  // Paint both skies once into cube maps; the per-frame work is then only the bending of light.
  const small = Math.min(innerWidth, innerHeight) < 600;
  const FACES = [[0,0,-1, 0,-1,0, 1,0,0], [0,0,1, 0,-1,0, -1,0,0], [1,0,0, 0,0,1, 0,1,0],
                 [1,0,0, 0,0,-1, 0,-1,0], [1,0,0, 0,-1,0, 0,0,1], [-1,0,0, 0,-1,0, 0,0,-1]];
  const fb = gl.createFramebuffer();
  const cubes = (N, unit) => [0, 1].map(side => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit + side); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
    gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1, gl.RGBA8, N, N);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, k, gl.CLAMP_TO_EDGE);
    return t;
  });
  const paint = (t, side, face, N, tile, tiles) => {
    gl.useProgram(sky.p); gl.disable(gl.BLEND); gl.viewport(0, 0, N, N); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    const k = N / tiles; gl.enable(gl.SCISSOR_TEST); gl.scissor(tile % tiles * k, Math.floor(tile / tiles) * k, k, k);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, t, 0);
    gl.uniformMatrix3fv(sky.u.F, false, FACES[face]); gl.uniform1f(sky.u.u, side); tri();
    gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  const N0 = small ? 512 : 768, first = cubes(N0, 0);
  let skyUnit = 0;
  first.forEach((t, side) => FACES.forEach((_, f) => paint(t, side, f, N0, 0, 1)));
  let refine = null;
  if (!small) { const N1 = 2048, fine = cubes(N1, 5); let i = 0; refine = () => {
    const tiles = 8, n = tiles * tiles, side = i / (6 * n) | 0, f = (i / n | 0) % 6;
    paint(fine[side], side, f, N1, i % n, tiles);
    if (++i === 12 * n) { skyUnit = 5; refine = null; first.forEach(t => gl.deleteTexture(t)); }
  }; }

  const kept = {}, picture = (unit, src, grey) => {
    const t = kept[unit] ??= gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    if (!t.used) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3));
    t.used = true;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const im = new Image();
    im.onload = () => {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, grey ? gl.R8 : gl.RGB, grey ? gl.RED : gl.RGB, gl.UNSIGNED_BYTE, im);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (unit === 4) lightsW = im.width;
    };
    im.src = src;
  };

  let lightsW = 2048;
  // Native resolution, up to 4K, if the graphics card can keep up. Measured once, in calibrate().
  const top = () => Math.min(Math.max(devicePixelRatio || 1, 1), small ? 1.5 : 9, Math.sqrt(8.3e6 / (innerWidth * innerHeight)));
  let scale = Math.min(top(), 1), W = 0, H = 0;
  const size = () => {
    W = canvas.width = Math.max(2, Math.round(innerWidth * scale));
    H = canvas.height = Math.max(2, Math.round(innerHeight * scale));
  };
  size(); addEventListener('resize', size);

  const camera = (fwd, off, pointer) => {
    const up0 = [0, 1, 0], wide = Math.min(1, innerWidth / innerHeight / 1.6);
    const portrait = innerWidth < innerHeight;
    let r = V.norm(V.cross(fwd, up0)), u = V.cross(r, fwd);
    const x = off[0] * wide * (portrait ? .1 : 1) + pointer[0] * .035, y = off[1] - (portrait ? .28 : 0) + pointer[1] * .025;
    fwd = V.norm(V.add(V.add(fwd, r, x), u, y));
    r = V.norm(V.cross(fwd, up0)); u = V.cross(r, fwd);
    return [...r, ...u, ...fwd];
  };

  const FL = 1.55, sun = V.norm([-.93, .30, .22]);
  const draw = (o, T, cam, expo, alpha) => {
    gl.useProgram(o.p);
    if (alpha < 1) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, alpha); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); } else gl.disable(gl.BLEND);
    gl.uniform2f(o.u.R, W, H); gl.uniform1f(o.u.T, T); gl.uniform1f(o.u.FL, FL); gl.uniform1f(o.u.PX, 2 / H / FL);
    gl.uniform1f(o.u.EXPO, expo); gl.uniformMatrix3fv(o.u.C, false, cam);
    gl.uniform3fv(o.u.BH, api.hole); gl.uniform1i(o.u.SA, skyUnit); gl.uniform1i(o.u.SB, skyUnit + 1);
  };
  let port = 9;                                    // radius of the capsule window, seen from inside
  const drawHole = (T, l, off, ptr, expo, alpha = 1) => {
    draw(hole, T, camera([0, 0, -1], off, ptr), expo, alpha);
    gl.uniform1f(hole.u.L, l); gl.uniform1f(hole.u.B, api.throat); gl.uniform1f(hole.u.PORT, port); gl.uniform3f(hole.u.SD, 0, 0, 1); tri();
  };
  const drawWorld = (T, s, ptr, expo, alpha = 1) => {
    draw(world, T, camera(V.norm(V.sub(s.at, s.p)), s.off, ptr), expo, alpha);
    gl.uniform3fv(world.u.P, s.p); gl.uniform4fv(world.u.W, s.w.slice(0, 4)); gl.uniform2fv(world.u.W2, s.w.slice(4));
    gl.uniform3fv(world.u.SUN, sun); gl.uniform1f(world.u.SPIN, -1.72 + T * .0012);
    gl.uniform1i(world.u.DAY, 2); gl.uniform1i(world.u.NGT, 3); gl.uniform1i(world.u.LGT, 4);
    gl.uniform1f(world.u.LODK, lightsW / 62.83); if (s.sun) gl.uniform3fv(world.u.SUN, s.sun); tri();
  };

  // ---- the ascent
  const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const rocketY = s => s < .15 ? 0 : 42 * (Math.exp((s - .15) * 11.2) - 1);
  const look = (from, to) => V.norm(V.sub(to, from));
  const WN = V.norm([.4954, .2004, -.8453]), FIELD = [6, 0, -108];      // the capsule's window, and where it lands
  const ascent = s => {
    const y = rocketY(s), ride = step(.27, .48, s);
    const ground = [34, 3.2, -172], beside = [96, y + 34 + 26 * step(.5, .8, s), -118];
    const watch = [-14, 24 + y * step(.17, .24, s), 0];
    let p = mix(ground, beside, ride); p[1] = Math.max(3.2, p[1]);
    let at = mix(mix(watch, [6, y + 26, 0], step(.2, .40, s)), [2, y + 27, 0], step(.5, .72, s));
    // One unbroken move: in towards the ship, along the line the window faces, and through the glass.
    const win = [WN[0] * 1.36, y + 46.75 + WN[1] * 1.36, WN[2] * 1.36], near = step(.56, .82, s);
    const far = 150 * Math.pow(.50, step(.60, .76, s)) * Math.pow(.32, step(.77, .925, s)) * Math.pow(.0055, Math.pow(Math.max(0, (s - .925) / .075), 1.9));
    p = mix(p, V.add(win, WN, far), near);
    at = mix(at, [0, y + 37, 0], near); at = mix(at, win, step(.80, .915, s));
    const f = s > .915 ? WN.map(x => -x) : look(p, at);
    return { p, f, y, alt: Math.max(0, y) / 1000, parts: [step(.655, .745, s) * .999 + (s > .75 ? 1 : 0), Math.max(0, (s - .765) / .085), Math.max(0, (s - .845) / .085), 0], cap: [0, 0, 0] };
  };
  const descent = s => {
    const y = s < .15 ? 0 : 26 * (Math.exp((s - .15) * 14) - 1), ride = step(.16, .40, s), cap = [FIELD[0], y, FIELD[2]];
    const p = mix([34, 3.2, -172], V.add(cap, [34, 20, -60]), ride); p[1] = Math.max(3.2, p[1]);
    const f = look(p, mix([-14, 24, 0], V.add(cap, [0, 17, 0]), step(.12, .24, s)));
    return { p, f, y, alt: y / 1000, parts: [1, 1, 1, 1], cap };
  };
  const mat = (f, off = [0, 0], ptr = [0, 0]) => camera(f, off, ptr);
  const mul = (A, B) => { const o = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o.push(A[r] * B[c * 3] + A[3 + r] * B[c * 3 + 1] + A[6 + r] * B[c * 3 + 2]); return o; };
  const turn = a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, -s, c, 0, 0, 0, 1]; };
  const tr = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
  const DAWN = .105, sunAt = phi => V.norm([-.76 * Math.cos(phi), Math.sin(phi) * .95, .62]);
  const drawLaunch = (T, s, ptr, expo, alpha = 1, phi = DAWN) => {
    const home = phi > 1, a = home ? descent(s) : ascent(s), portrait = innerWidth < innerHeight, end = ascent(1), k = 1 - step(.7, .9, s);
    const C = camera(a.f, [portrait ? -2.1 * (1 - step(.3, .6, s)) : home ? .10 * (1 - step(.12, .3, s)) : .10 * (1 - step(.3, .6, s)) - .42 * step(.28, .44, s) * (1 - step(.5, .7, s)), (portrait ? .28 * (1 - k) : 0) - .02 * k], [ptr[0] * .5 * k, ptr[1] * .5 * k]);
    draw(launch, T, C, expo, alpha);
    // Turn the sky so that the last frame of the climb and the first of the wormhole show the same stars.
    gl.uniformMatrix3fv(launch.u.M, false, mul(turn(phi > 3 ? (phi - 3) * .55 : 0), mul(mat([0, 0, -1]), tr(mat(end.f, [0, -.02])))));
    const local = [a.p[0], a.p[1], a.p[2]];
    gl.uniform3fv(launch.u.P, local); gl.uniform1f(launch.u.RY, a.y); gl.uniform4fv(launch.u.PT, a.parts); gl.uniform3fv(launch.u.CP, a.cap); gl.uniform3f(launch.u.PR, a.p[0], a.p[1] - a.y, a.p[2]);
    gl.uniform1f(launch.u.S, s); gl.uniform1f(launch.u.IGN, (home ? 0 : 1) * step(.10, .15, s) * (1 - step(.745, .765, s)) * (.94 + .06 * Math.sin(T * 47)));
    gl.uniform3fv(launch.u.SUNL, sunAt(phi)); gl.uniform1i(launch.u.DAY, 2); tri();
  };

  const api = {
    throat: 1, hole: [0, 0, 0], extra: 0, sunAt, get scale() { return scale; },
    // a, b: shot names; t: 0..1 between them
    render(T, a, b, t, ptr = [0, 0], expo = 1) {
      gl.viewport(0, 0, W, H);
      if (still) T = 8;
      if (refine) { refine(); gl.viewport(0, 0, W, H); }
      const A = SHOTS[a], B = SHOTS[b], k = ease(t);
      if (A.kind === 'launch') {
        if (B.kind === 'launch') return drawLaunch(T, mix(A.s, B.s, t), ptr, expo, 1, mix(A.phi ?? DAWN, B.phi ?? DAWN, t) + (b === 'dusk' ? api.extra : 0));
        port = .62 * ease(Math.max(0, (t - .04) / .96)) + 1e-3;       // inside: the far window comes closer
        drawHole(T, B.l, B.off, ptr, expo); port = 9;
        if (t < .12) drawLaunch(T, 1, ptr, expo, 1 - t / .12);
        return;
      }
      if (a === 'speck') port = .62 * Math.pow(9, t / .55);
      if (A.kind === 'hole' && B.kind === 'hole') { drawHole(T, A.l > 0 && B.l > 0 ? A.l * Math.pow(B.l / A.l, k) : mix(A.l, B.l, k), mix(A.off, B.off, k), ptr, expo); port = 9; return; }
      if (B.kind === 'launch') {                     // dive at the night side, come out above the evening
        const dir = V.norm(V.sub(A.p, [0, 0, 400])), near = 11.05;
        if (t < .5) drawWorld(T, { ...A, p: mix(A.p, V.add([0, 0, 400], dir, near), 1 - Math.pow(1 - Math.min(1, t / .5), 2)) }, ptr, expo);
        if (t > .38) drawLaunch(T, B.s + (1 - t) * .16, ptr, expo, ease(Math.min(1, (t - .38) / .08)), B.phi);
        return;
      }
      if (A.kind !== B.kind) {                       // both show the same far sky, so the cut is invisible
        if (t < .75) drawHole(T, A.l * (1 + t), A.off, ptr, expo);
        if (t > .25) drawWorld(T, B, ptr, expo, Math.min(1, (t - .25) * 2));
        return;
      }
      const same = A.w.every((x, i) => x === B.w[i] || i === 5);
      // Between two places, hold one subject at a time and pass through open sky.
      const s = { p: mix(A.p, B.p, k), at: mix(A.at, B.at, k), off: mix(A.off, B.off, k), w: mix(A.w, B.w, k) };
      if (a === 'far') { const z = 1 - Math.pow(1 - t, 3); s.p = mix(A.p, B.p, z); s.w = B.w; }
      else if (!same) {
        const out = Math.max(0, 1 - t * 2.4), into = Math.max(0, t * 2.4 - 1.4);
        s.w = A.w.map((x, i) => x * out + B.w[i] * into);
        const half = t < .5, e = half ? Math.pow(t * 2, 3) * .5 : 1 - Math.pow((1 - t) * 2, 3) * .5;
        s.p = mix(A.p, B.p, e); s.at = V.add(s.p, V.norm(mix(V.norm(V.sub(A.at, A.p)), V.norm(V.sub(B.at, B.p)), k)), 10);
      }
      drawWorld(T, s, ptr, expo);
    },
    // Height of the rocket in kilometres, for the read-out.
    altitude: (a, b, t) => {
      const A = SHOTS[a], B = SHOTS[b]; if (A.kind !== 'launch') return null;
      const s = B.kind === 'launch' ? mix(A.s, B.s, t) : 1, km = (A.phi ? descent(s) : ascent(s)).alt;
      return { km: B.kind === 'launch' ? km : null, note: A.phi ? '' : s > .985 ? '' : s > .85 ? 'nose cone open' : s > .77 ? 'first stage away' : s > .66 ? 'boosters away' : '' };
    },
    // The opening: fall from orbit towards Chandigarh. k runs 0..1.
    opening(T, k) {
      gl.viewport(0, 0, W, H);
      const spin = -1.72 + T * .0012, rad = Math.PI / 180, la = 30.7 * rad, lo = 76.8 * rad;
      const g = [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)];
      const back = (v, i, j, a) => { const c = Math.cos(a), s = Math.sin(a), o = [...v]; o[i] = c * v[i] - s * v[j]; o[j] = s * v[i] + c * v[j]; return o; };
      const n = back(back(g, 0, 2, spin), 1, 2, -.42), e = 1 - Math.pow(1 - k, 2.2);
      const start = V.norm([n[0] + .55, n[1] - .25, n[2] - .5]), dir = V.norm(mix(start, n, ease(Math.min(1, k * 1.5))));
      const far = 10 + 30 * Math.pow(.055, e), side = V.norm(V.cross(n, [0, 1, 0]));
      drawWorld(T, { p: V.add([0, 0, 400], dir, far), at: V.add([0, 0, 400], n, 9.6 * ease(Math.min(1, k * 1.8))), off: [0, 0], w: [0, 0, 0, 0, 1, Math.max(0, 1 - k * 1.7)],
        sun: V.norm(V.add(V.add([0, 0, 0], n, .42), side, -.9)) }, [0, 0], 1);
    },
    // Time the heaviest scenes and pick the sharpest size that still leaves room for 60 frames a second.
    calibrate() {
      const px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const hold = refine; refine = null; let worst = 0;
      scale = top(); size();
      for (const [a, b, t] of [['far', 'far', 0], ['galaxy2', 'galaxy2', 0], ['ignite', 'climb', .2]]) {
        let best = 1e3; api.render(1, a, b, t); sync();
        for (let k = 0; k < 2; k++) { const s = performance.now(); api.render(1 + k, a, b, t); api.render(2 + k, a, b, t); sync(); best = Math.min(best, (performance.now() - s) / 2); }
        worst = Math.max(worst, best);
      }
      refine = hold;
      if (!still && worst > 19) scale = Math.max(.6, scale * Math.sqrt(16 / worst));
      size(); return { worst, scale };
    },
    // Only ever steps down, and only when frames are really late, so the picture never pumps.
    tune(ms) { if (ms > 25 && scale > .45) { scale *= .85; size(); } },
  };
  picture(2, small ? 'img/earth-day.webp' : 'img/earth-day-4k.webp'); picture(3, 'img/earth-night-clouds.webp'); picture(4, 'img/earth-night-clouds.webp', true);
  if (!small) addEventListener('load', () => setTimeout(() => picture(4, 'img/earth-lights-8k.webp', true), 6000));
  return api;
}
