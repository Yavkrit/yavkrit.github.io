import { createUniverse } from './universe.js?v=5';
import { lifiBench } from './lime.js?v=5';

const $ = s => document.querySelector(s), root = document.documentElement;
root.classList.add('js');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

let sky = null;
try { sky = createUniverse($('#sky'), { still: calm }); } catch (e) { console.error(e); }
if (!sky) root.classList.add('nogl');

const sections = [...document.querySelectorAll('[data-shot]')];
let marks = [];
const measure = () => {
  const vh = innerHeight, end = root.scrollHeight - vh;
  marks = sections.map((s, i) => ({ shot: s.dataset.shot, s, y: i === 0 ? 0 : clamp(s.offsetTop + s.offsetHeight / 2 - vh / 2, 0, end) }));
};
measure();
addEventListener('load', measure); addEventListener('resize', measure); document.fonts?.ready.then(measure);

const watch = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('seen', e.isIntersecting)), { rootMargin: '-12% 0px -12% 0px' });
sections.forEach(s => watch.observe(s));
const links = [...document.querySelectorAll('nav a')];

// ---- film mode: the page scrolls itself, faster through empty space than past the words
const play = $('#play');
let playing = false, filmY = 0;
let days = 0, daysNow = 0;                     // scrolling past the end turns the sky instead of stopping
const atEnd = () => scrollY > root.scrollHeight - innerHeight - 4;
const setPlay = on => {
  playing = on; filmY = scrollY;
  play.setAttribute('aria-pressed', on); play.lastElementChild.textContent = on ? 'Pause' : 'Play the film';
  root.style.scrollBehavior = 'auto';
};
play.onclick = () => { if (!playing && atEnd()) { days = 0; scrollTo(0, 0); } setPlay(!playing); };
const past = d => { if (d > 0 ? atEnd() : days > 0) days = Math.max(0, days + d); };
addEventListener('wheel', e => {
  if (e.target.closest?.('textarea')) return;
  const d = e.deltaY * (e.deltaMode ? 30 : 1) / 900;
  if (d < 0 && days > 0 && atEnd()) e.preventDefault();
  past(d);
}, { passive: false });
let finger = 0;
addEventListener('touchstart', e => { finger = e.touches[0].clientY; }, { passive: true });
addEventListener('touchmove', e => { const f = e.touches[0].clientY; if (atEnd()) past((finger - f) / 260); finger = f; }, { passive: true });
for (const e of ['wheel', 'touchstart']) addEventListener(e, () => playing && setPlay(false), { passive: true });
addEventListener('keydown', e => {
  if (e.target.matches('input,textarea')) return;
  if (['ArrowDown', 'PageDown', ' '].includes(e.key) && !e.target.closest('button')) past(.25);
  if (['ArrowUp', 'PageUp'].includes(e.key)) past(-.25);
  if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key) && playing && !e.target.closest('button')) setPlay(false);
});
const visit = (hash, behavior) => {
  const t = hash.length > 1 && document.getElementById(hash.slice(1)); if (!t) return false;
  measure();
  const y = t.offsetHeight > innerHeight * 1.5 ? t.offsetTop + innerHeight * .1 : marks.find(m => m.s === t).y;
  scrollTo({ top: t.id === 'top' ? 0 : y, behavior });
  return true;
};
document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  if (!visit(a.hash, calm ? 'auto' : 'smooth')) return;
  e.preventDefault(); setPlay(false); history.replaceState(null, '', a.hash);
}));
addEventListener('load', () => visit(location.hash, 'auto'));

// ---- sound: two slow drones, wind, and a tick each time the pulsar's beam comes round
const sound = $('#sound');
let audio = null;
sound.onclick = async () => {
  if (!audio) {
    const c = new AudioContext(), out = c.createGain(); out.gain.value = 0; out.connect(c.destination);
    const low = c.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 240; low.connect(out);
    for (const [f, g] of [[41.2, .30], [61.9, .18], [82.7, .10], [123.6, .05]]) {
      const o = c.createOscillator(), v = c.createGain(), l = c.createOscillator(), lg = c.createGain();
      o.type = 'sawtooth'; o.frequency.value = f; v.gain.value = g; l.frequency.value = .03 + f / 2400; lg.gain.value = g * .5;
      l.connect(lg).connect(v.gain); o.connect(v).connect(low); o.start(); l.start();
    }
    const n = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(), bp = c.createBiquadFilter(), ng = c.createGain();
    src.buffer = n; src.loop = true; bp.type = 'bandpass'; bp.frequency.value = 300; bp.Q.value = .6; ng.gain.value = .02;
    src.connect(bp).connect(ng).connect(out); src.start();
    audio = { c, out, low, bp, ng, on: false };
  }
  audio.on = !audio.on; await audio.c.resume();
  audio.out.gain.setTargetAtTime(audio.on ? .55 : 0, audio.c.currentTime, .6);
  sound.setAttribute('aria-pressed', audio.on); sound.firstElementChild.textContent = audio.on ? 'Sound on' : 'Sound off';
};
const tick = () => {
  const { c, out } = audio, o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
  o.frequency.setValueAtTime(950, t); o.frequency.exponentialRampToValueAtTime(120, t + .06);
  g.gain.setValueAtTime(.22, t); g.gain.exponentialRampToValueAtTime(.0008, t + .09); o.connect(g).connect(out); o.start(t); o.stop(t + .1);
};

// ---- throat width
const throat = $('#throat');
throat.oninput = () => { if (sky) sky.throat = +throat.value; };
lifiBench();

// ---- the visitor's black hole: click empty sky to place it, drag to move it
const drop = $('#drop'), mass = $('#mass'), bh = { x: 0, y: 0, on: false, e: 0, tx: 0, ty: 0 };
const spot = (x, y) => { bh.tx = (x / innerWidth * 2 - 1) * innerWidth / innerHeight; bh.ty = 1 - y / innerHeight * 2; };
const setHole = on => {
  if (on && !bh.on) { bh.x = bh.tx; bh.y = bh.ty; }
  bh.on = on; drop.setAttribute('aria-pressed', on); drop.firstElementChild.textContent = on ? 'Remove black hole' : 'Add a black hole';
  mass.parentElement.hidden = !on;
};
drop.onclick = () => { if (!bh.on) spot(innerWidth * (innerWidth > 820 ? .60 : .5), innerHeight * .34); setHole(!bh.on); };
let down = null;
const empty = t => t === document.body || t === root || t.matches?.('main,section,#sky');
addEventListener('pointerdown', e => {
  if (e.button || !empty(e.target)) return;
  down = { x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' };
  if (!down.touch) { e.preventDefault(); spot(e.clientX, e.clientY); setHole(true); }
});
addEventListener('pointermove', e => { if (down && !down.touch) spot(e.clientX, e.clientY); });
addEventListener('pointerup', e => { if (down?.touch && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 9) { spot(e.clientX, e.clientY); setHole(true); } down = null; });
addEventListener('pointercancel', () => { down = null; });
if (!sky) drop.hidden = true;

// ---- contact: the message is written here and sent from the visitor's own mail
const MAIL = 'yvashishtha04@gmail.com';
$('#copy').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(MAIL); b.textContent = 'Copied'; } catch { b.textContent = 'Select it instead'; } setTimeout(() => b.textContent = 'Copy', 1800); };
$('#write').onsubmit = e => {
  e.preventDefault();
  const f = new FormData(e.target), q = encodeURIComponent, su = q(f.get('subject') || `Hello from ${f.get('name')}`), body = q(`${f.get('message')}\n\n${f.get('name')}`);
  if (e.submitter?.value === 'app') location.href = `mailto:${MAIL}?subject=${su}&body=${body}`;
  else open(`https://mail.google.com/mail/?view=cm&fs=1&to=${MAIL}&su=${su}&body=${body}`, '_blank', 'noopener');
};
const film = $('video');
new IntersectionObserver(([e]) => e.isIntersecting && !calm ? film.play().catch(() => {}) : film.pause()).observe(film);
if (calm) film.controls = true;

// ---- the loop
const scene = $('.scene'), shade = $('.shade'), ptr = [0, 0], aim = [0, 0];
addEventListener('pointermove', e => { if (!calm && e.pointerType === 'mouse') { aim[0] = e.clientX / innerWidth * 2 - 1; aim[1] = 1 - e.clientY / innerHeight * 2; } }, { passive: true });
const alt = $('#alt'), born = performance.now();
let drift = 0, opening = !!sky && !calm && scrollY < 30 && location.hash.length < 2;
if (!opening) root.classList.add('landed');
if (sky) { const c = sky.calibrate(); console.info(`sky: ${Math.round(innerWidth * c.scale)} x ${Math.round(innerHeight * c.scale)}`); }
let y = scrollY, last = performance.now(), sum = 0, count = 0, beat = 0;

function frame(now) {
  const dt = Math.min(100, now - last); last = now;
  if (playing) {
    const near = sections.some(s => !s.classList.contains('shot') && s.classList.contains('seen') && s.id !== 'top');
    if (atEnd()) days += dt / 9000;
    else { filmY += dt / 1000 * innerHeight * (near ? .115 : .27); scrollTo(0, filmY); }
  }
  const f = calm ? 1 : 1 - Math.exp(-dt / 170);
  y += (scrollY - y) * f; ptr[0] += (aim[0] - ptr[0]) * .04; ptr[1] += (aim[1] - ptr[1]) * .04;

  let i = 0; while (i < marks.length - 2 && y >= marks[i + 1].y) i++;
  const a = marks[i], b = marks[i + 1], t = clamp((y - a.y) / Math.max(1, b.y - a.y));
  const g = calm ? 1 : 1 - Math.exp(-dt / 140), size = bh.on ? .07 + .33 * mass.value : 0;
  bh.x += (bh.tx - bh.x) * g; bh.y += (bh.ty - bh.y) * g; bh.e += (size - bh.e) * g * .6;
  if (sky) sky.hole = [bh.x, bh.y, bh.e];
  daysNow += (days - daysNow) * f;
  const idle = !calm && atEnd() ? drift += dt / 1000 * .006 : drift;
  if (sky) sky.extra = daysNow + idle;
  const k = (now - born) / 4600;
  if (opening && (k >= 1 || y > 30)) { opening = false; root.classList.add('landed'); }
  if (opening && k < .74) sky.opening(now / 1000, clamp(k / .74));
  else sky?.render(now / 1000, a.shot, b.shot, t, ptr);
  const burn = b.shot === 'land' ? clamp(1.25 - Math.abs(t - .42) / .13) : 0;       // coming back through the air
  root.style.setProperty('--veil', opening ? clamp(1 - Math.abs(k - .74) / .22) : 0);
  root.style.setProperty('--burn', burn);

  const at = sky?.altitude(a.shot, b.shot, t), km = at?.km;
  alt.textContent = km == null || opening ? '' : km < 1 ? `${Math.round(km * 1000)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString('en-IN')} km`;
  if (alt.textContent && at.note) alt.textContent += `, ${at.note}`;
  alt.style.opacity = km > .005 && b.shot !== 'dusk' ? 1 : 0;

  const last_ = marks[marks.length - 1], home = clamp((last_.y - y) / innerHeight / .9, 0, 1.6), h = Math.min(clamp(y / innerHeight, 0, 1.6), home);
  scene.style.transform = `translateY(${h * h * 70}vh) scale(${1 + h * .12})`;
  scene.style.visibility = h > 1.2 || (opening && k < .74) ? 'hidden' : '';
  if (sky && h < 1.2) {
    const up = sky.sunAt(home < 1.2 && y > innerHeight * 3 ? 3.03 + sky.extra : .105)[1], lit = clamp((up + .24) / .3), noon = clamp((up - .1) / .5);
    scene.style.filter = `brightness(${(.2 + .8 * lit + .35 * noon).toFixed(3)}) saturate(${(.55 + .45 * lit).toFixed(3)})`;
  }

  const cur = (t < .5 ? a : b).s, words = !cur.matches('.hero,.shot,.still');
  const hold = clamp(1.9 - Math.abs(y - (t < .5 ? a : b).y) / (cur.offsetHeight / 2 + innerHeight * .1) * 1.4);
  shade.style.opacity = words ? hold : 0;
  if (words) shade.dataset.side = cur.classList.contains('right') ? 'right' : cur.classList.contains('mid') ? 'both' : 'left';
  links.forEach(l => l.hash.slice(1) === cur.id ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'));

  if (audio?.on) {
    audio.low.frequency.value = 190 + 260 * Math.abs(Math.sin(y / innerHeight * .6)) + Math.min(500, Math.abs(scrollY - y) * .6);
    audio.ng.gain.value = .02 + Math.min(.12, Math.abs(scrollY - y) / 6000);
    const turn = Math.floor(now / 1000 * 1.15 / Math.PI);
    if (turn !== beat && cur.dataset.shot.startsWith('pulsar')) tick();
    beat = turn;
  }
  if (sky && dt < 100 && now > 2500) { sum += dt; if (++count === 40) { sky.tune(sum / count); sum = count = 0; } }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
