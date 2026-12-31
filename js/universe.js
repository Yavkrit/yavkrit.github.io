import { VERT, SKY, HOLE, WORLD } from './shaders.js';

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
  hero:   { l: 7.4, off: [.40, -.20] },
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
};
for (const s of Object.values(SHOTS)) s.hole = 'l' in s;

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
  const sky = program(SKY), hole = program(HOLE), world = program(WORLD);
  [sky, hole, world].forEach(ready);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tri = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

  // Paint both skies once into cube maps; the per-frame work is then only the bending of light.
  const small = Math.min(innerWidth, innerHeight) < 600, N = small ? 512 : 1024;
  const FACES = [[0,0,-1, 0,-1,0, 1,0,0], [0,0,1, 0,-1,0, -1,0,0], [1,0,0, 0,0,1, 0,1,0],
                 [1,0,0, 0,0,-1, 0,-1,0], [1,0,0, 0,-1,0, 0,0,1], [-1,0,0, 0,-1,0, 0,0,-1]];
  const fb = gl.createFramebuffer();
  const skies = [0, 1].map(side => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + side); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
    gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1, gl.RGBA8, N, N);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, k, gl.CLAMP_TO_EDGE);
    return t;
  });
  gl.useProgram(sky.p); gl.viewport(0, 0, N, N); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  skies.forEach((t, side) => FACES.forEach((f, i) => {
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, t, 0);
    gl.uniformMatrix3fv(sky.u.F, false, f); gl.uniform1f(sky.u.u, side); tri(); gl.flush();
  }));
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const picture = (unit, src) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3));
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const im = new Image();
    im.onload = () => {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); api.dirty = true;
    };
    im.src = src;
  };

  let scale = Math.min(devicePixelRatio || 1, small ? 1 : 1.25) * .85, W = 0, H = 0;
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
    gl.uniform1i(o.u.SA, 0); gl.uniform1i(o.u.SB, 1);
  };
  const drawHole = (T, l, off, ptr, expo, alpha = 1) => {
    draw(hole, T, camera([0, 0, -1], off, ptr), expo, alpha);
    gl.uniform1f(hole.u.L, l); gl.uniform1f(hole.u.B, api.throat); gl.uniform3f(hole.u.SD, 0, 0, 1); tri();
  };
  const drawWorld = (T, s, ptr, expo, alpha = 1) => {
    draw(world, T, camera(V.norm(V.sub(s.at, s.p)), s.off, ptr), expo, alpha);
    gl.uniform3fv(world.u.P, s.p); gl.uniform4fv(world.u.W, s.w.slice(0, 4)); gl.uniform2fv(world.u.W2, s.w.slice(4));
    gl.uniform3fv(world.u.SUN, sun); gl.uniform1f(world.u.SPIN, -1.72 + T * .0012);
    gl.uniform1i(world.u.DAY, 2); gl.uniform1i(world.u.NGT, 3); tri();
  };

  const api = {
    throat: 1, dirty: true, get scale() { return scale; },
    // a, b: shot names; t: 0..1 between them
    render(T, a, b, t, ptr = [0, 0], expo = 1) {
      gl.viewport(0, 0, W, H);
      if (still) T = 8;
      const A = SHOTS[a], B = SHOTS[b], k = ease(t);
      if (A.hole && B.hole) return drawHole(T, mix(A.l, B.l, k), mix(A.off, B.off, k), ptr, expo);
      if (A.hole !== B.hole) {                       // both show the same far sky, so the cut is invisible
        const [H1, W1] = A.hole ? [A, B] : [B, A], q = A.hole ? t : 1 - t;
        if (q < .75) drawHole(T, H1.l * (1 + q), H1.off, ptr, expo);
        if (q > .25) drawWorld(T, W1, ptr, expo, Math.min(1, (q - .25) * 2));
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
    // Trade sharpness for smoothness, both ways.
    tune(ms) {
      const old = scale;
      if (ms > 27) scale = Math.max(.38, scale * .84); else if (ms < 17.5 && scale < Math.min(devicePixelRatio || 1, 1.5)) scale *= 1.06;
      if (scale !== old) size();
    },
  };
  picture(2, 'img/earth-day.webp'); picture(3, 'img/earth-night-clouds.webp');
  return api;
}
