import { createUniverse } from './universe.js';
import { lifiBench } from './lime.js';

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
const setPlay = on => {
  playing = on; filmY = scrollY;
  play.setAttribute('aria-pressed', on); play.lastElementChild.textContent = on ? 'Pause' : 'Play the film';
  root.style.scrollBehavior = 'auto';
};
play.onclick = () => { if (!playing && scrollY > root.scrollHeight - innerHeight - 40) scrollTo(0, 0); setPlay(!playing); };
for (const e of ['wheel', 'touchstart']) addEventListener(e, () => playing && setPlay(false), { passive: true });
addEventListener('keydown', e => {
  if (e.target.matches('input')) return;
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

// ---- the loop
const scene = $('.scene'), shade = $('.shade'), ptr = [0, 0], aim = [0, 0];
addEventListener('pointermove', e => { if (!calm && e.pointerType === 'mouse') { aim[0] = e.clientX / innerWidth * 2 - 1; aim[1] = 1 - e.clientY / innerHeight * 2; } }, { passive: true });
let y = scrollY, last = performance.now(), sum = 0, count = 0, beat = 0;

function frame(now) {
  const dt = Math.min(100, now - last); last = now;
  if (playing) {
    const near = sections.some(s => !s.classList.contains('shot') && s.classList.contains('seen') && s.id !== 'top');
    filmY += dt / 1000 * innerHeight * (near ? .115 : .27);
    scrollTo(0, filmY);
    if (filmY >= root.scrollHeight - innerHeight) setPlay(false);
  }
  const f = calm ? 1 : 1 - Math.exp(-dt / 170);
  y += (scrollY - y) * f; ptr[0] += (aim[0] - ptr[0]) * .04; ptr[1] += (aim[1] - ptr[1]) * .04;

  let i = 0; while (i < marks.length - 2 && y >= marks[i + 1].y) i++;
  const a = marks[i], b = marks[i + 1], t = clamp((y - a.y) / Math.max(1, b.y - a.y));
  sky?.render(now / 1000, a.shot, b.shot, t, ptr);

  const h = clamp(y / innerHeight, 0, 1.6);
  scene.style.transform = `translateY(${h * 34}vh) scale(${1 + h * .32})`;
  scene.style.visibility = h > 1.45 ? 'hidden' : '';

  const cur = (t < .5 ? a : b).s, words = !cur.matches('.hero,.shot,.still');
  const hold = clamp(1.9 - Math.abs(y - (t < .5 ? a : b).y) / (cur.offsetHeight / 2 + innerHeight * .1) * 1.4);
  shade.style.opacity = words ? hold : 0;
  if (words) shade.dataset.side = cur.classList.contains('right') ? 'right' : 'left';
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
