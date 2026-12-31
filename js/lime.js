// The LIME text link, as in github.com/Yavkrit/lime-lifi: framing, threshold rule and decoder.
const OVER = 10, MARGIN = 60, LASER = 330;
const LUX = [10, 400, 800], LEVEL = [12, 210, 380], NOISE = [3, 15, 22];   // measured, in ADC counts
const interp = (x, ys) => { const i = x < LUX[1] ? 0 : 1; return ys[i] + (ys[i + 1] - ys[i]) * (x - LUX[i]) / (LUX[i + 1] - LUX[i]); };
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2831853 * Math.random());

function decode(adc, threshold) {
  const raw = adc.map(v => v > threshold), lit = raw.map((v, i) => (raw[i - 1] | 0) + (v | 0) + (raw[i + 1] | 0) >= 2);
  let out = '', dark = false;
  for (let i = 0; i < lit.length; i++) {
    if (lit[i] && dark) {
      const s = Array.from({ length: 10 }, (_, k) => lit[i + OVER / 2 + OVER * k]);
      if (s[9] === undefined) break;
      if (s[0] && !s[9]) { out += String.fromCharCode(s.slice(1, 9).reduce((n, b, k) => n | (b << k), 0)); i += OVER / 2 + OVER * 9; dark = true; continue; }
    }
    dark = !lit[i];
  }
  return out;
}

export function lifiBench() {
  const msg = document.querySelector('#msg'), lux = document.querySelector('#lux'), cv = document.querySelector('#trace'), g = cv.getContext('2d');
  const run = () => {
    const text = msg.value.toUpperCase().replace(/[^ -~]/g, ''), L = +lux.value, level = interp(L, LEVEL), noise = interp(L, NOISE);
    document.querySelector('#luxv').textContent = `${L} lux`;
    const bits = [0, 0];
    for (const ch of text) { bits.push(1); for (let k = 0; k < 8; k++) bits.push(ch.charCodeAt(0) >> k & 1); bits.push(0, 0); }
    bits.push(0);
    const adc = bits.flatMap(b => Array.from({ length: OVER }, () => Math.min(1023, Math.max(0, Math.round(b * LASER + level + gauss() * noise)))));
    let sum = 0; for (let i = 0; i < 100; i++) sum += level + gauss() * noise;
    const own = sum / 100 + MARGIN, fixed = LEVEL[0] + MARGIN;
    document.querySelector('#outA').textContent = decode(adc, own) || '(no message)';
    document.querySelector('#outF').textContent = decode(adc, fixed) || '(no message)';

    const W = cv.width, H = cv.height, Y = v => H - 40 - v / 800 * (H - 50);
    g.clearRect(0, 0, W, H); g.lineJoin = 'round'; const fs = Math.round(Math.min(44, Math.max(21, 13 * W / (cv.clientWidth || W)))); g.font = `400 ${fs}px Hanken, sans-serif`;
    g.beginPath(); adc.forEach((v, i) => g.lineTo(i / (adc.length - 1) * W, Y(v)));
    g.strokeStyle = 'rgba(243,236,224,.92)'; g.lineWidth = 2; g.stroke();
    const line = (v, col, label, dash, up) => {
      g.setLineDash(dash); g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.moveTo(0, Y(v)); g.lineTo(W, Y(v)); g.stroke(); g.setLineDash([]);
      const w = g.measureText(label).width; g.fillStyle = 'rgba(5,6,13,.85)'; g.fillRect(W - w - 16, Y(v) + (up ? -fs * 1.5 : 5), w + 16, fs * 1.3); g.fillStyle = col; g.fillText(label, W - w - 8, Y(v) + (up ? -fs * .5 : fs + 3));
    };
    line(own, '#ff7a6e', 'LIME threshold', [], true);
    if (Math.abs(own - fixed) > 12) line(fixed, '#a5dcef', 'Fixed threshold', [10, 8], false);
  };
  msg.oninput = lux.oninput = run; document.fonts?.ready.then(run); run();
}
