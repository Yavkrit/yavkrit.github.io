// The portrait drawn in stars. The points are the same ones that make the portrait on yavkrit.in.
export function starPortrait(canvas, calm) {
  // Points on the graphics card: one draw call for all the stars.
  const g = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true }), small = matchMedia('(max-width: 760px)').matches;
  let n = 0, sw = 1, sh = 1, P, w = 0, h = 0, k = 1, ox = 0, oy = 0, on = false, ready = false, raf = 0, form = 0, last = 0;
  const mouse = { x: 0, y: 0, on: false };
  if (!g) return () => {};
  const prog = g.createProgram(), U = {}, ink = t => [(150 + 105 * t) / 255, (196 - 60 * t + 34 * (1 - Math.abs(t - .5) * 2)) / 255, (255 - 140 * t) / 255];
  for (const [type, src] of [[g.VERTEX_SHADER, '#version 300 es\nin vec2 p;in vec4 c;uniform vec2 S;uniform float Z;uniform float F;out vec4 v;void main(){gl_Position=vec4(p/S*vec2(2,-2)+vec2(-1,1),0,1);gl_PointSize=Z;v=vec4(c.rgb,1.)*c.a*F;}'], [g.FRAGMENT_SHADER, '#version 300 es\nprecision mediump float;in vec4 v;out vec4 o;void main(){vec2 q=gl_PointCoord-.5;o=v*smoothstep(.56,.40,length(q));}']]) { const x = g.createShader(type); g.shaderSource(x, src); g.compileShader(x); g.attachShader(prog, x); }
  g.bindAttribLocation(prog, 0, 'p'); g.bindAttribLocation(prog, 1, 'c'); g.linkProgram(prog); g.useProgram(prog); for (const u of ['S', 'Z', 'F']) U[u] = g.getUniformLocation(prog, u);
  g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.enableVertexAttribArray(0); g.enableVertexAttribArray(1);
  const spots = g.createBuffer(), inks = g.createBuffer(); let XY, dpr = 1;
  const fit = () => {
    const d = Math.min(devicePixelRatio || 1, 2); w = canvas.clientWidth; h = canvas.clientHeight;
    dpr = d; canvas.width = w * d; canvas.height = h * d; g.viewport(0, 0, canvas.width, canvas.height);
    k = Math.min(w / sw, h / sh); ox = (w - sw * k) / 2; oy = h - sh * k;
  };
  const load = async () => {
    const u = new Uint8Array(await (await fetch('img/portrait.bin')).arrayBuffer());
    sw = u[0] | u[1] << 8; sh = u[2] | u[3] << 8;
    const all = (u.length - 4) / 6 | 0; n = small ? 5000 : all; const pts = [];
    for (let i = 0; i < n; i++) { const o = 4 + (i * all / n | 0) * 6; pts.push([u[o] | u[o + 1] << 8, u[o + 2] | u[o + 3] << 8, Math.min(9, u[o + 5] / 25.6 | 0) * 2 + (u[o + 4] > 140)]); }
    pts.sort((a, b) => a[2] - b[2]); fit();
    P = { x: new Float32Array(n), y: new Float32Array(n), vx: new Float32Array(n), vy: new Float32Array(n), tx: new Float32Array(n), ty: new Float32Array(n), a: new Float32Array(n), r: new Float32Array(n), s: new Float32Array(n), c: new Uint8Array(n) };
    pts.forEach((p, i) => { P.tx[i] = p[0]; P.ty[i] = p[1]; P.c[i] = p[2]; P.a[i] = Math.random() * 6.283; P.r[i] = .35 + Math.random() * .75; P.s[i] = Math.random(); P.x[i] = w / 2 + Math.cos(P.a[i]) * P.r[i] * w; P.y[i] = h / 2 + Math.sin(P.a[i]) * P.r[i] * h; });
    const col = new Float32Array(n * 4); pts.forEach((p, i) => col.set([...ink((p[2] >> 1) / 9), p[2] & 1 ? 1 : .55], i * 4));
    g.bindBuffer(g.ARRAY_BUFFER, inks); g.bufferData(g.ARRAY_BUFFER, col, g.STATIC_DRAW); g.vertexAttribPointer(1, 4, g.FLOAT, false, 0, 0);
    XY = new Float32Array(n * 2); g.bindBuffer(g.ARRAY_BUFFER, spots); g.bufferData(g.ARRAY_BUFFER, XY, g.DYNAMIC_DRAW); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    ready = true; form = .02; draw(performance.now()); form = 0;          // once now, so the first visit does not stop to prepare
  };
  const draw = now => {
    raf = on ? requestAnimationFrame(draw) : 0;
    const dt = Math.min(50, now - last) / 16.7; last = now;
    if (!ready) return; g.clear(g.COLOR_BUFFER_BIT); if (form < .01) return;
    const size = Math.max(1.2, k * .92), R = Math.max(80, k * 36), R2 = R * R, spring = 1 - Math.pow(.92, dt), damp = Math.pow(.8, dt);
    for (let i = 0; i < n; i++) {
      const q = Math.min(1, Math.max(0, form * 1.5 - P.s[i] * .5)), e = q * q * (3 - 2 * q), far = (1 - e) * P.r[i], a = P.a[i] + (1 - e) * 1.2;
      const gx = (ox + P.tx[i] * k) * e + (w / 2 + Math.cos(a) * far * w) * (1 - e), gy = (oy + P.ty[i] * k) * e + (h / 2 + Math.sin(a) * far * h) * (1 - e);
      if (calm) { P.x[i] = gx; P.y[i] = gy; } else {
        if (mouse.on) { const dx = P.x[i] - mouse.x, dy = P.y[i] - mouse.y, d2 = dx * dx + dy * dy; if (d2 < R2) { const d = Math.sqrt(d2) || 1, f = (1 - d2 / R2) * 6 * dt; P.vx[i] += dx / d * f; P.vy[i] += dy / d * f; } }
        P.vx[i] = (P.vx[i] + (gx - P.x[i]) * spring) * damp; P.vy[i] = (P.vy[i] + (gy - P.y[i]) * spring) * damp;
        P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt;
      }
      XY[i * 2] = P.x[i]; XY[i * 2 + 1] = P.y[i];
    }
    g.bufferSubData(g.ARRAY_BUFFER, 0, XY); g.uniform2f(U.S, w, h); g.uniform1f(U.Z, Math.max(1.6, size * dpr * 1.12)); g.uniform1f(U.F, Math.min(1, form * 1.6)); g.drawArrays(g.POINTS, 0, n);
  };
  addEventListener('load', () => setTimeout(load, 2500));
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(draw); } }).observe(canvas);
  addEventListener('resize', () => ready && fit());
  addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.on = on; }, { passive: true });
  document.addEventListener('pointerleave', () => { mouse.on = false; });
  addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') mouse.on = false; });
  return v => { form = ready ? v : 0; };        // 0 scattered, 1 gathered
}
