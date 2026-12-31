// A teaching model of the scan, drawn from invented feet. It holds no measured data and none of the laboratory's method.
const W = 300, H = 210, PASSES = 15, CAM = 32;
export function scanDemo() {
  const $ = s => document.querySelector(s), cv = $('#scan'); if (!cv) return;
  const g = cv.getContext('2d'), img = g.createImageData(W, H); cv.width = W; cv.height = H;
  const noise = new Float32Array(W * H).map(() => Math.random() - .5);
  const lump = (x, y, a, b, r, q = 2.4) => Math.pow(Math.abs(x - a) / r[0], q) + Math.pow(Math.abs(y - b) / r[1], q);
  const soft = d => 1 / (1 + Math.exp((d - 1) * 13));
  // one foot in its own frame: x 0..1 across (inner side at 0), y 0..1 from toe to heel
  const foot = (x, y) => {
    const c = .48 + .07 * Math.sin((y - .2) * 3.1), half = y < .42 ? .37 - .12 * Math.pow((.42 - y) / .42, 2) : .37 - .14 * Math.sin((y - .42) / .58 * 3.14) - .07 * (y - .42);
    let m = Math.max(soft(lump(x, y, c, .54, [half, .34], 2.9)), soft(lump(x, y, .465, .825, [.215, .16], 2.15)));
    for (const [a, b, r, s] of [[.20, .085, .125, .085], [.42, .065, .078, .062], [.575, .092, .070, .056], [.71, .128, .064, .050], [.825, .175, .060, .046]]) m = Math.max(m, soft(lump(x, y, a, b, [r, s], 2)));
    return m;
  };
  const zones = { heel: (x, y) => Math.exp(-(Math.pow((x - .46) / .24, 2) + Math.pow((y - .87) / .12, 2))), ball: (x, y) => Math.exp(-(Math.pow((x - .45) / .34, 2) + Math.pow((y - .31) / .10, 2))) };
  const mask = new Float32Array(W * H), base = new Float32Array(W * H), heel = new Float32Array(W * H), ball = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, left = x < W / 2, u = left ? (W / 2 - 14 - x) / 108 : (x - W / 2 - 14) / 108, v = (y - 8) / 194;
    const m = foot(u, v); mask[i] = m;
    base[i] = m * (.60 + .10 * Math.exp(-Math.pow((u - .72) / .2, 2)) - .16 * Math.exp(-(Math.pow((u - .1) / .24, 2) + Math.pow((v - .58) / .13, 2))) + .04 * Math.sin(u * 23 + v * 9) * Math.sin(v * 31));
    heel[i] = m * zones.heel(u, v); ball[i] = m * zones.ball(u, v);
  }
  const beamAt = (x, y) => { const a = (x - 15.5) / 15.5, b = (y - 15.5) / 15.5; return .30 + .85 * Math.exp(-(a * a + b * b) * 1.25); };
  const BEAM = Float32Array.from({ length: CAM * CAM }, (_, i) => beamAt(i % CAM, i / CAM | 0)), beam = (x, y) => BEAM[y * CAM + x];
  const STOPS = [[5, 6, 13], [38, 52, 84], [122, 104, 122], [214, 142, 108], [250, 214, 168], [255, 250, 240]];
  const HEAT = Array.from({ length: 512 }, (_, n) => { const q = n / 511 * 5, i = Math.min(4, q | 0), f = q - i; return STOPS[i].map((c, k) => c + (STOPS[i + 1][k] - c) * f); });
  const heat = t => HEAT[t <= 0 ? 0 : t >= 1 ? 511 : t * 511 | 0];
  const tint = t => { const a = Math.min(1, Math.abs(t)), c = t < 0 ? [255, 122, 110] : [120, 205, 240]; return [226, 220, 210].map((b, k) => (b + (c[k] - b) * a) * (.55 + .25 * a)); };
  let view = 'whole', wet = +$('#wet').value, zone = 'heel', done = PASSES, run = 0, start = 0;
  const words = { camera: 'What the camera sees: a small patch, bright in the middle and dark at the edges.', tiles: 'Patches placed side by side. The uneven light repeats and leaves seams.', whole: 'The same scan with the uneven light corrected and the overlaps combined.', map: 'Relative hydration: red is drier than usual for that spot, blue is wetter.' };
  const paint = (now = 0) => {
    const d = img.data, z = zone === 'heel' ? heel : ball, step = H / PASSES, edge = done * step, sx = view === 'camera' ? (Math.sin(now / 1400) * .5 + .5) * (W - CAM) | 0 : 0, sy = Math.min(H - CAM, Math.max(0, edge - CAM)) | 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, o = i * 4, r = base[i] * (1 + .34 * wet * z[i] / Math.max(.05, mask[i])); let c;
      if (view === 'camera') { const a = x - sx, b = y - sy; c = a >= 0 && b >= 0 && a < CAM && b < CAM ? heat((r * .95 + .06) * beam(a, b) + noise[i] * .05) : heat(r * .10 + .015); }
      else if (y > edge) c = heat(.02);
      else if (view === 'tiles') c = heat((r * .95 + .06) * beam(x % 24 + 4, y % 21 + 5) + noise[i] * .06);
      else if (view === 'whole') c = heat(r * .98 + .03 + noise[i] * .02);
      else { const t = tint(wet * z[i] * 1.5 / Math.max(.05, mask[i]) + noise[i] * .10), m = mask[i]; c = [5 + (t[0] - 5) * m, 6 + (t[1] - 6) * m, 13 + (t[2] - 13) * m]; }
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  };
  const say = () => { $('#scanSay').textContent = words[view]; $('#passv').textContent = `${Math.round(done)} of ${PASSES}`; $('#wetv').textContent = Math.abs(wet) < .08 ? 'usual' : wet < 0 ? 'drier' : 'wetter'; };
  const loop = now => {
    if (start) { done = Math.min(PASSES, (now - start) / 260); $('#pass').value = done; if (done >= PASSES) start = 0; say(); }
    paint(now); run = shown && (start || view === 'camera') ? requestAnimationFrame(loop) : 0;
  };
  let shown = false, first = true;
  const kick = () => { say(); if (!run) run = requestAnimationFrame(loop); };
  document.querySelectorAll('[name=view]').forEach(r => r.onchange = () => { view = r.value; kick(); });
  document.querySelectorAll('[name=zone]').forEach(r => r.onchange = () => { zone = r.value; kick(); });
  $('#pass').oninput = e => { start = 0; done = +e.target.value; kick(); };
  $('#wet').oninput = e => { wet = +e.target.value; kick(); };
  $('#rescan').onclick = () => { start = performance.now(); kick(); };
  new IntersectionObserver(([e]) => { shown = e.isIntersecting; if (shown) { if (first && !matchMedia('(prefers-reduced-motion: reduce)').matches) { first = false; start = performance.now(); } kick(); } }, { threshold: .3 }).observe(cv);
  say(); paint();
}
