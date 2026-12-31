import { VERT, HOLE, WORLD, LAUNCH } from './shaders.js?v=10';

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
  star:   { p: [-15, 6, 32], at: [-5, 4.2, 58], w: w(1, 0, 0, 0), off: [.33, -.04] },
  line:   { p: [-21, 9.5, 41], at: [-8, 7, 56], w: w(1, 0, 0, 0), off: [-.34, -.02] },
  disc:   { p: [54, 17, 66], at: [70, -6, 95], w: w(0, 1, 0, 0), off: [-.42, -.04] },
  disc2:  { p: [66, 6, 75], at: [71, -5, 95], w: w(0, 1, 0, 0), off: [-.10, -.10] },
  pulsar: { p: [-44, 13, 112], at: [-60, 8, 140], w: w(0, 0, 1, 0), off: [-.40, -.02] },
  pulsar2:{ p: [-47, 5, 118], at: [-60, 8, 140], w: w(0, 0, 1, 0), off: [.42, .02] },
  galaxy: { p: [6, 32, 196], at: [30, -14, 260], w: w(0, 0, 0, 1), off: [-.34, -.06] },
  galaxy2:{ p: [22, 6, 226], at: [30, -14, 262], w: w(0, 0, 0, 1), off: [-.16, .10] },
  return: { p: [10, 9, 336], at: [0, 0, 400], w: w(0, 0, 0, 0, 1, 0), off: [0, -.30] },
  home:   { p: [4, 5.5, 378.5], at: [0, 0, 400], w: w(0, 0, 0, 0, 1, 0), off: [-.42, .06] },
  home2:  { p: [-5, 7, 380], at: [0, 0, 400], w: w(0, 0, 0, 0, 1, 0), off: [.44, .04] },
  home3:  { p: [2.5, 8.5, 389], at: [0, 1, 400], w: w(0, 0, 0, 0, 1, 0), off: [0, .46] },
  dive:   { p: [0, 0, 385], at: [0, 0, 400], w: w(0, 0, 0, 0, 1, 0), off: [0, 0] },   // straight above India; p is set below
  land:   { s: .43, phi: 2.20, off: [0, 0] },    // afternoon under the parachutes, evening on the ground, night much later
  touch:  { s: .30, phi: 2.52, off: [0, 0] },
  dusk:   { s: 0, phi: 2.90, off: [0, 0] },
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
  const hole = program(HOLE), world = program(WORLD), launch = program(LAUNCH);
  [hole, world, launch].forEach(ready);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

  const small = Math.min(innerWidth, innerHeight) < 600;

  // Maps come in small tiles. Each is decoded off the main thread and sent to the graphics card while the page is still,
  // so scrolling never waits for a map.
  const maps = {}, wait = big => new Promise(done => { const from = performance.now(), look = () => busy && (big || performance.now() - from < 900) ? setTimeout(look, 120) : requestAnimationFrame(done); look(); });
  let queue = Promise.resolve();
  const picture = (unit, name, w, h, grey) => {
    const setup = min => { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
    if (!maps[unit]) { maps[unit] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, maps[unit]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); setup(gl.LINEAR); }
    const tiles = []; for (let y = 0; y < h; y += 1024) for (let x = 0; x < w; x += 2048) tiles.push([x, y]);
    const get = ([x, y]) => fetch(w > 2048 ? `img/maps/${name}-${x / 2048}-${y / 1024}.webp` : `img/${name}.webp`).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); });
    // The memory is taken here, before the page opens: taking it later would stop a scroll for a quarter of a second.
    const t = gl.createTexture(), hold = f => { gl.activeTexture(gl.TEXTURE12); gl.bindTexture(gl.TEXTURE_2D, t); f(); };
    hold(() => { gl.texStorage2D(gl.TEXTURE_2D, Math.log2(Math.max(w, h)) + 1 | 0, grey ? gl.R8 : gl.RGBA8, w, h); setup(gl.LINEAR_MIPMAP_LINEAR); });
    queue = queue.then(async () => {
      const data = (w > 2048 ? tiles : [[0, 0]]).map(get); await wait(w > 4096);
      for (let i = 0; i < data.length; i++) {
        const im = await createImageBitmap(await data[i], { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); await wait(w > 4096);
        hold(() => gl.texSubImage2D(gl.TEXTURE_2D, 0, tiles[i][0], tiles[i][1], im.width, im.height, grey ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, im)); im.close();
      }
      await wait(w > 4096); hold(() => gl.generateMipmap(gl.TEXTURE_2D)); await wait(w > 4096);
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.deleteTexture(maps[unit]); maps[unit] = t;
      if (unit === 0) skyW = w; if (unit === 4) lightsW = w; if (unit === 2) { dayW = w; api.loaded = true; } if (unit === 8) indiaAt = performance.now();
    }).catch(e => console.warn('map not loaded', name, e));
  };

  // Five pictures of the city, each closer than the last, in one layered texture.
  let cityAt = 0;
  const cityMaps = () => {
    const t = gl.createTexture(), N = small ? 1024 : 2048, hold = f => { gl.activeTexture(gl.TEXTURE20); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); f(); };
    hold(() => { gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(N) + 1, gl.RGBA8, N, N, 5); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v); });
    queue = queue.then(async () => {
    const files = [0, 1, 2, 3, 4].map(i => fetch(`img/city-${i}.webp`).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }));
    for (let i = 0; i < 5; i++) for (let y = 0; y < N; y += N / 2) {
      const f = 2048 / N, im = await createImageBitmap(await files[i], 0, y * f, 2048, 1024, { resizeWidth: N, resizeHeight: N / 2, premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); await wait();
      hold(() => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, y, i, N, N / 2, 1, gl.RGBA, gl.UNSIGNED_BYTE, im)); im.close();
    }
    await wait(); hold(() => gl.generateMipmap(gl.TEXTURE_2D_ARRAY)); cityAt = performance.now();
  }).catch(e => console.warn('city maps not loaded', e)); };
  let skyW = 2048, lightsW = 2048, dayW = 2048, indiaAt = 0;
  // Native resolution, up to 4K, if the graphics card can keep up. Measured once, in calibrate().
  const top = () => Math.min(Math.max(devicePixelRatio || 1, 1), small ? 1.5 : 9, Math.sqrt(8.3e6 / (innerWidth * innerHeight)));
  let scale = Math.min(top(), 1), W = 0, H = 0, busy = false;
  const best = { launch: scale, space: scale };          // the ground scene is heavier, so each kind keeps its own size
  let kindNow = 'launch', rest = false, ms = { launch: 16, space: 16 }, beat = 0;
  const use = kind => { kindNow = kind; const to = rest ? top() * extra() : best[kind]; if (Math.abs(to - scale) > .01) { scale = to; size(); } };
  // The canvas and its buffer never change size while the page is in use. A frame fills a corner of the buffer, as large
  // as the graphics card can manage, and is then stretched to the screen. Changing size costs nothing this way.
  const stage = gl.createFramebuffer(); let film = null, FW = 0, FH = 0, BW = 0, BH = 0;
  const extra = () => small || top() > 1.3 ? 1 : 1.5;      // at rest, ordinary screens get more detail than they have pixels
  const size = () => { W = Math.min(BW, Math.max(2, Math.round(innerWidth * scale))); H = Math.min(BH, Math.max(2, Math.round(innerHeight * scale))); };
  const fit = () => {
    const k = top(); FW = canvas.width = Math.max(2, Math.round(innerWidth * k)); FH = canvas.height = Math.max(2, Math.round(innerHeight * k)); BW = Math.round(FW * extra()); BH = Math.round(FH * extra());
    if (film) gl.deleteTexture(film); film = gl.createTexture(); gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, film);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, BW, BH); gl.bindFramebuffer(gl.FRAMEBUFFER, stage); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, film, 0); size();
  };
  const begin = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, stage); gl.viewport(0, 0, W, H); };
  const show = () => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, stage); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, W, H, 0, 0, FW, FH, gl.COLOR_BUFFER_BIT, W === FW ? gl.NEAREST : gl.LINEAR); };
  fit(); addEventListener('resize', fit);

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
    gl.uniform1i(o.u.NZ, 11); gl.uniform1i(o.u.CTY, 20); gl.uniform1f(o.u.CTK, cityAt ? Math.min(1, (performance.now() - cityAt) / 700) : 0); gl.uniform1i(o.u.SKYT, 0); gl.uniform1f(o.u.SKW, skyW);
  };
  let port = 9;                                    // radius of the capsule window, seen from inside
  const drawHole = (T, l, off, ptr, expo, alpha = 1) => {
    draw(hole, T, camera([0, 0, -1], off, ptr), expo, alpha);
    gl.uniform1f(hole.u.L, l); gl.uniform1f(hole.u.B, api.throat); gl.uniform1f(hole.u.PORT, port); gl.uniform3f(hole.u.SD, 0, 0, 1); tri();
  };
  let seen = null;                                 // the last camera, for labels pinned to a place
  const SPIN0 = -1.72, SPIN1 = -1.76, spinAt = s => s.sun ? SPIN0 : SPIN1, homeSun = V.norm([-.78, .42, -.62]);
  const rad = Math.PI / 180, back = (v, i, j, a) => { const c = Math.cos(a), s = Math.sin(a), o = [...v]; o[i] = c * v[i] - s * v[j]; o[j] = s * v[i] + c * v[j]; return o; };
  const city = spin => { const la = 30.7120 * rad, lo = 76.7848 * rad; return back(back([Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)], 0, 2, spin), 1, 2, -.42); };
  // The city's own frame: east, up and south as rows, for a camera that comes down to street level.
  const frameAt = spin => { const n = city(spin), pole = back([0, 1, 0], 1, 2, -.42), e = V.norm(V.cross(pole, n)), so = V.cross(e, n); return { n, e, so, lf: [e[0], n[0], so[0], e[1], n[1], so[1], e[2], n[2], so[2]] }; };
  const FR = { [SPIN0]: frameAt(SPIN0), [SPIN1]: frameAt(SPIN1) }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], EARTH = [0, 0, 400];
  const above = h => V.add(EARTH, FR[SPIN1].n, 10 + h), TOP = 4.6, LOW = .0014, CUT = .84;      // heights in units of 637 km
  SHOTS.dive.p = above(TOP); SHOTS.dive.at = EARTH;
  const noon = V.norm(V.add(V.add([0, 0, 0], FR[SPIN1].n, 1), FR[SPIN1].e, -.55));
  const fall = t => TOP * Math.pow(LOW / TOP, ease(Math.min(1, t / CUT)) * .35 + Math.min(1, t / CUT) * .65);
  let mistNow = 0;
  const drawWorld = (T, s, ptr, expo, alpha = 1) => {
    draw(world, T, camera(V.norm(V.sub(s.at, s.p)), s.off, ptr), expo, alpha);
    gl.uniform3fv(world.u.P, s.p); gl.uniform4fv(world.u.W, s.w.slice(0, 4)); gl.uniform2fv(world.u.W2, s.w.slice(4));
    gl.uniform3fv(world.u.SUN, homeSun); gl.uniform1f(world.u.SPIN, s.spin ?? spinAt(s));
    { const F = FR[s.spin ?? spinAt(s)], q = V.sub(s.p, EARTH); gl.uniform3f(world.u.PL, dot(q, F.e), dot(q, F.n) - 10, dot(q, F.so)); gl.uniformMatrix3fv(world.u.LF, false, F.lf); }
    gl.uniform1f(world.u.MIST, mistNow);
    gl.uniform1i(world.u.DAY, 2); gl.uniform1i(world.u.NGT, 3); gl.uniform1i(world.u.LGT, 4);
    [['SUNT', 14], ['MART', 15], ['CLF', 16], ['GALT', 18], ['CRB', 19]].forEach(([n, i]) => gl.uniform1i(world.u[n], i)); gl.uniform1f(world.u.CLW, small ? 2048 : 4096); gl.uniform1i(world.u.IND, 7); gl.uniform1i(world.u.INN, 8); gl.uniform1f(world.u.INK, indiaAt ? Math.min(1, (performance.now() - indiaAt) / 700) : 0); gl.uniform1f(world.u.CLD, s.cld ?? 1);
    gl.uniform1f(world.u.LODD, dayW / 62.83); gl.uniform1f(world.u.LODK, lightsW / 62.83); seen = { p: s.p, cam: camera(V.norm(V.sub(s.at, s.p)), s.off, ptr), ...(s.w[4] > .6 && { spin: s.spin ?? spinAt(s) }) }; if (s.sun) gl.uniform3fv(world.u.SUN, s.sun); tri();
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
    gl.uniform1f(launch.u.MIST, mistNow); gl.uniform1f(launch.u.S, s); gl.uniform1f(launch.u.IGN, (home ? 0 : 1) * step(.10, .15, s) * (1 - step(.745, .765, s)) * (.94 + .06 * Math.sin(T * 47)));
    gl.uniform3fv(launch.u.SUNL, sunAt(phi)); gl.uniform1i(launch.u.DAY, 2); gl.uniform1i(launch.u.SGN, 9); gl.uniform1i(launch.u.TRE, 10); seen = { p: a.p, cam: C, ground: s }; tri();
  };

  const api = {
    loaded: false, throat: 1, extra: 0, sunAt, get scale() { return scale; },
    // a, b: shot names; t: 0..1 between them
    render(T, a, b, t, ptr = [0, 0], expo = 1) {
      gl.viewport(0, 0, W, H);
      if (still) T = 8;
      const A = SHOTS[a], B = SHOTS[b], k = ease(t); seen = null;
      use(A.kind === 'launch' || (B.kind === 'launch' && t > CUT) ? 'launch' : 'space');
      begin(); api.compose(T, a, b, t, ptr, expo, A, B, k); show();
    },
    compose(T, a, b, t, ptr, expo, A, B, k) {
      mistNow = 0;
      if (A.kind === 'launch') {
        if (B.kind === 'launch') return drawLaunch(T, mix(A.s, B.s, t), ptr, expo, 1, mix(A.phi ?? DAWN, B.phi ?? DAWN, t) + (b === 'dusk' ? api.extra : 0));
        port = .62 * ease(Math.max(0, (t - .04) / .96)) + 1e-3;       // inside: the far window comes closer
        drawHole(T, B.l, B.off, ptr, expo); port = 9;
        if (t < .12) drawLaunch(T, 1, ptr, expo, 1 - t / .12);
        return;
      }
      if (a === 'speck') port = .62 * Math.pow(9, t / .55);
      if (A.kind === 'hole' && B.kind === 'hole') { drawHole(T, A.l > 0 && B.l > 0 ? A.l * Math.pow(B.l / A.l, k) : mix(A.l, B.l, k), mix(A.off, B.off, k), ptr, expo); port = 9; return; }
      if (B.kind === 'launch') {                     // down on Sector 30, into the cloud, and out of it under the parachutes
        const x = Math.max(0, 1 - Math.abs(t - CUT) / (t < CUT ? .11 : .15)); mistNow = x * x * (3 - 2 * x);
        if (t <= CUT) { const h = fall(t); drawWorld(T, { ...A, p: above(h), at: EARTH, spin: SPIN1, sun: noon, cld: Math.max(0, Math.min(1, (h - .35) / 3)) * .65 }, ptr.map(x => x * Math.min(1, h)), expo); }
        else drawLaunch(T, B.s + (1 - t) / (1 - CUT) * .05, ptr, expo, 1, B.phi);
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
      if (b === 'dive') { s.spin = SPIN1; s.sun = V.norm(mix(homeSun, noon, k)); s.cld = 1 - .35 * k; }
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
      const A = SHOTS[a], B = SHOTS[b]; if (a === 'dive' && t <= CUT) return { km: fall(t) * 637.1, note: '' }; if (a === 'dive') return { km: descent(B.s + (1 - t) / (1 - CUT) * .05).alt, note: '' }; if (A.kind !== 'launch') return null;
      const s = B.kind === 'launch' ? mix(A.s, B.s, t) : 1, km = (A.phi ? descent(s) : ascent(s)).alt;
      return { km: B.kind === 'launch' ? km : null, note: A.phi ? '' : s > .985 ? '' : s > .85 ? 'nose cone open' : s > .77 ? 'first stage away' : s > .66 ? 'boosters away' : '' };
    },
    // The opening: fall from orbit towards Chandigarh. k runs 0..1.
    opening(T, k) {
      mistNow = 0; busy = false; use('space'); begin();
      const n = city(SPIN0), e = 1 - Math.pow(1 - k, 2.2);
      const start = V.norm([n[0] + .55, n[1] - .25, n[2] - .5]), dir = V.norm(mix(start, n, ease(Math.min(1, k * 1.5))));
      const far = 10 + 30 * Math.pow(.055, e), side = V.norm(V.cross(n, [0, 1, 0]));
      drawWorld(T, { p: V.add([0, 0, 400], dir, far), at: V.add([0, 0, 400], n, 9.6 * ease(Math.min(1, k * 1.8))), off: [0, 0], w: [0, 0, 0, 0, 1, 0], cld: Math.max(0, 1 - k * 1.8),
        sun: V.norm(V.add(V.add([0, 0, 0], n, .42), side, -.9)) }, [0, 0], 1); show();
    },
    // Time the heaviest scenes and pick the sharpest size that still leaves room for 60 frames a second.
    calibrate() {
      const px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const time = (kind, tests) => {
        let worst = 0; best[kind] = scale = top(); size();
        for (const [a, b, t] of tests) {
          let low = 1e3; api.render(1, a, b, t); sync();
          for (let k = 0; k < 4; k++) { const s = performance.now(); api.render(1 + k, a, b, t); api.render(2 + k, a, b, t); sync(); low = Math.min(low, (performance.now() - s) / 2); }
          worst = Math.max(worst, low);
        }
        if (!still && worst > 13) best[kind] = Math.max(.6, scale * Math.sqrt(13 / worst));      // leave room for the page itself
        return worst;
      };
      ms = { space: time('space', [['far', 'far', 0], ['galaxy2', 'galaxy2', 0], ['home', 'home', 0], ['dive', 'land', .7]]), launch: time('launch', [['dawn', 'dawn', 0], ['ignite', 'climb', .2], ['dive', 'land', .97], ['land', 'touch', .6]]) };
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.BLEND); gl.clearColor(.012, .014, .03, 1); gl.clear(gl.COLOR_BUFFER_BIT);      // leave no test picture behind
      return { ms, best };
    },
    // While nothing moves, draw at the full size of the screen, only as often as the graphics card can manage.
    settle(on) { busy = !on; rest = on && best[kindNow] < top() * extra() - .01; if (!rest) { beat = 0; return true; } return beat++ % Math.min(5, Math.ceil(ms[kindNow] * extra() * extra() / 11)) === 0; },
    // Where a place on the last drawn frame falls on the screen, in pixels, or null when it is hidden.
    where(place) {
      if (!seen) return null; let d;
      if (place === 'city') { if (!('spin' in seen)) return null; const n = city(seen.spin), q = V.add([0, 0, 400], n, 10 + Math.min(.02, (Math.hypot(...V.sub(seen.p, EARTH)) - 10) * .005)); d = V.sub(q, seen.p); if (d[0] * n[0] + d[1] * n[1] + d[2] * n[2] > 0) return null; }
      else { if (!('ground' in seen)) return null; d = V.sub(place, seen.p); }
      const C = seen.cam, x = d[0] * C[0] + d[1] * C[1] + d[2] * C[2], y = d[0] * C[3] + d[1] * C[4] + d[2] * C[5], z = d[0] * C[6] + d[1] * C[7] + d[2] * C[8];
      return z <= 0 ? null : [(x / z * FL / (innerWidth / innerHeight) + 1) / 2 * innerWidth, (1 - y / z * FL) / 2 * innerHeight];
    },
    // Only ever steps down, and only when frames are really late, so the picture never pumps.
    tune(ms) { if (ms > 25 && scale > .45) { best[kindNow] *= .85; use(kindNow); } },
  };
  {                                                // the noise table: green holds the next layer, so one read blends two
    const n = 256, r = new Uint8Array(n * n), d = new Uint8Array(n * n * 2); let s = 1234567; for (let i = 0; i < r.length; i++) { s = Math.imul(s ^ s >>> 15, 2246822519) + 3266489917 | 0; r[i] = (s >>> 13) & 255; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 2; d[i + 1] = r[y * n + x]; d[i] = r[(y + 17) % n * n + (x + 37) % n]; }
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, n, n, 0, gl.RG, gl.UNSIGNED_BYTE, d);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  // The name boards on the building.
  const signs = async () => {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d');
    await document.fonts?.load('600 100px Hanken').catch(() => {});
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const line = (t, y, h, w, squeeze, font = 'Hanken, sans-serif') => { g.save(); g.translate(1024, y); g.scale(squeeze, 1); g.font = `600 ${h}px ${font}`; g.fillText(t, 0, 0, w / squeeze); g.restore(); };
    g.fillStyle = '#fff'; g.letterSpacing = '22px'; line('CSIR-CSIO', 134, 262, 2030, 1.36); g.letterSpacing = '0px';
    g.fillStyle = '#1b3f86'; g.fillRect(0, 256, 2048, 768); g.fillStyle = '#fff';
    line('CENTRAL SCIENTIFIC', 324, 104, 1940, 1.2); line('INSTRUMENTS ORGANISATION', 438, 104, 1940, 1.2);
    line('सीएसआईआर-सीएसआईओ', 668, 170, 1900, 1.5, '"Nirmala UI", "Noto Sans Devanagari", sans-serif'); line('CSIR-CSIO', 882, 230, 1900, 1.55);
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  signs();
  picture(2, 'earth-day', 2048, 1024); picture(10, 'trees', 2048, 1024); picture(0, 'milkyway-2k', 2048, 1024); picture(4, 'earth-night-clouds', 2048, 1024, true);
  const deep = () => { picture(14, 'sun-2k', 2048, 1024); picture(15, 'mars', 2048, 1024); small ? picture(16, 'cliffs-2k', 2048, 1024) : picture(16, 'cliffs', 4096, 2048); picture(18, 'galaxy', 2048, 2048); picture(19, 'crab', 2048, 2048); };
  if (small) { picture(7, 'india-day-2k', 2048, 2048); picture(3, 'clouds-2k', 2048, 1024, true); picture(8, 'india-night-2k', 2048, 2048, true); deep(); cityMaps(); }
  else { deep(); picture(7, 'india-day', 4096, 4096); picture(8, 'india-night', 4096, 4096, true); picture(3, 'clouds-4k', 4096, 2048, true); cityMaps(); picture(0, 'milkyway', 6144, 3072); picture(14, 'sun', 4096, 2048); picture(2, 'earth-day-8k', 8192, 4096); picture(4, 'earth-lights-8k', 8192, 4096, true); }
  return api;
}
