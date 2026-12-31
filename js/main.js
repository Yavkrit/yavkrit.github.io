import { createUniverse } from './universe.js?v=10';
import { lifiBench } from './lime.js?v=10';
import { starPortrait } from './portrait.js?v=10';
import { scanDemo } from './scan.js?v=10';

const $ = s => document.querySelector(s), root = document.documentElement;
root.classList.add('js');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

let sky = null;
try { sky = createUniverse($('#sky'), { still: calm }); } catch (e) { console.error(e); }
if (!sky) root.classList.add('nogl');
if (location.hostname === 'localhost') window.sky = sky;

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
let days = 0, daysNow = 0, drift = 0;                     // scrolling past the end turns the sky instead of stopping
const atEnd = () => scrollY > root.scrollHeight - innerHeight - 4;
const setPlay = on => {
  playing = on; filmY = scrollY;
  play.setAttribute('aria-pressed', on); play.lastElementChild.textContent = on ? 'Pause' : 'Auto-scroll';
  root.style.scrollBehavior = 'auto';
};
play.onclick = () => { if (!playing && atEnd()) { days = 0; scrollTo(0, 0); } setPlay(!playing); };
// Going back up never has to unwind the days: whole days are dropped and the page moves at once.
let arrived = 0;                                    // when the page reached its end; a scroll that is still running does not count
const past = d => {
  // The first evening goes slowly: landing in the evening light, then dusk, then night. After that the days run faster.
  if (d > 0) { if (atEnd() && performance.now() - arrived > 900) days += Math.min(d, .25) * (days < .8 ? .16 : .7); return; }
  const all = daysNow + drift; if (!all && !days) return;
  daysNow = all - Math.round(all / 6.28319) * 6.28319; days = drift = 0;
};
addEventListener('wheel', e => {
  if (e.target.closest?.('textarea')) return;
  const d = e.deltaY * (e.deltaMode ? 30 : 1) / 900;
  past(d);
}, { passive: true });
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
  const col = t.querySelector('.col'), tall = col && col.offsetHeight > innerHeight * .78;      // start tall sections at their heading
  const y = tall ? t.offsetTop + col.offsetTop - Math.max(104, innerHeight * .13) : marks.find(m => m.s === t).y;
  scrollTo({ top: t.id === 'top' ? 0 : y, behavior });
  return true;
};
document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  if (!visit(a.hash, calm ? 'auto' : 'smooth')) return;
  e.preventDefault(); setPlay(false); history.replaceState(null, '', a.hash);
}));
addEventListener('load', () => visit(location.hash, 'auto'));

// Fetch and decode the pictures early, so none is unpacked in the middle of a scroll.
addEventListener('load', () => setTimeout(() => document.querySelectorAll('img[loading=lazy]').forEach(i => { i.loading = 'eager'; i.decode?.().catch(() => {}); }), 1500));
lifiBench();
scanDemo();
const gather = starPortrait($('#stars'), calm), starsAt = $('#stars').closest('section');

// ---- contact
const MAIL = 'yvashishtha04@gmail.com';
$('#copy').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(MAIL); b.textContent = 'Copied'; } catch { b.textContent = 'Select it instead'; } setTimeout(() => b.textContent = 'Copy', 1800); };
// Messages go through the same Resend function that serves yavkrit.in.
const form = $('#write'), said = $('#said');
form.onsubmit = async e => {
  e.preventDefault();
  const v = n => form.elements[n].value.trim(), name = v('name'), email = v('email'), message = v('message');
  const bad = !name ? ['name', 'Please add your name.'] : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? ['email', 'Please check the email address.'] : message.length < 10 ? ['message', 'Please write a little more.'] : null;
  for (const n of ['name', 'email', 'message']) form.elements[n].toggleAttribute('aria-invalid', false);
  if (bad) { said.textContent = bad[1]; form.elements[bad[0]].setAttribute('aria-invalid', 'true'); form.elements[bad[0]].focus(); return; }
  if (form.elements.company.value) { said.textContent = 'Message sent. Thank you.'; form.reset(); return; }
  const [firstName, ...rest] = name.split(/\s+/), stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15000), b = form.querySelector('[type=submit]');
  b.disabled = true; said.textContent = 'Sending…';
  try {
    const r = await fetch('https://yavkritportfolio.site/.netlify/functions/send-email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: stop.signal, body: JSON.stringify({ firstName, lastName: rest.join(' '), email, message, source: location.hostname }) });
    if (!r.ok) throw new Error(r.status);
    said.textContent = 'Message sent. Thank you, I will reply by email.'; form.reset();
  } catch {
    const a = document.createElement('a'); a.textContent = 'Send it from your email app'; a.href = `mailto:${MAIL}?subject=${encodeURIComponent('Message from ' + name)}&body=${encodeURIComponent(message + '\n\n' + name + '\n' + email)}`;
    said.replaceChildren('It could not be sent from here. ', a, '. Your text is still in the form.');
  } finally { clearTimeout(timer); b.disabled = false; }
};
const film = $('video');
new IntersectionObserver(([e]) => { if (!e.isIntersecting) film.pause(); }).observe(film);
film.addEventListener('play', () => setPlay(false));

// ---- the loop
const scene = $('.scene'), shade = $('.shade'), ptr = [0, 0], aim = [0, 0];
addEventListener('pointermove', e => { if (!calm && e.pointerType === 'mouse') { aim[0] = e.clientX / innerWidth * 2 - 1; aim[1] = 1 - e.clientY / innerHeight * 2; } }, { passive: true });
const alt = $('#alt'), tagCity = $('#tagCity'), tagLab = $('#tagLab'), tagSector = $('#tagSector'), opened = performance.now(); let born = opened;
let opening = !!sky && !calm && scrollY < 30 && location.hash.length < 2;
if (!opening) root.classList.add('landed');
if (sky) { const c = sky.calibrate(); console.info('sky', JSON.stringify(c)); }
// During the opening every block of text is drawn once, almost invisibly, so the browser has its letters, buttons and
// pictures ready and the first scroll does not stop to make them.
const cols = [...document.querySelectorAll('.col')]; let warmed = -1;
const warm = k => {
  const i = Math.min(cols.length, Math.floor(k * 1.25 * cols.length)); if (i === warmed) return;
  if (cols[warmed]) cols[warmed].style.cssText = '';
  warmed = i; const c = cols[i]; if (!c) return;
  c.style.cssText = `transition:none;opacity:.004;transform:translateY(${scrollY + 20 - c.getBoundingClientRect().top - scrollY}px)`;
};
let quiet = 0, y = scrollY, last = performance.now(), sum = 0, count = 0;

function frame(now) {
  const dt = Math.min(100, now - last); last = now;
  if (playing) {
    const near = sections.some(s => !s.classList.contains('shot') && s.classList.contains('seen') && s.id !== 'top');
    if (atEnd()) days += dt / (days < .8 ? 30000 : 9000);
    else { filmY += dt / 1000 * innerHeight * (near ? .115 : .27); scrollTo(0, filmY); }
  }
  const f = calm ? 1 : 1 - Math.exp(-dt / 170);
  y += (scrollY - y) * f; ptr[0] += (aim[0] - ptr[0]) * .04; ptr[1] += (aim[1] - ptr[1]) * .04;

  let i = 0; while (i < marks.length - 2 && y >= marks[i + 1].y) i++;
  const a = marks[i], b = marks[i + 1], t = clamp((y - a.y) / Math.max(1, b.y - a.y));
  daysNow += (days - daysNow) * f;
  const idle = !calm && atEnd() && days >= 0 ? drift += dt / 1000 * .006 : drift;
  if (sky) sky.extra = daysNow + idle;
  if (opening && sky && !sky.loaded && now - opened < 7000) born = now;           // the film starts when Earth has its map
  const k = (now - born) / 4600;
  if (opening) warm(k);
  if (opening && (k >= 1 || y > 30)) { opening = false; warm(9); root.classList.add('landed'); }
  const moved = playing || opening || Math.abs(scrollY - y) > .6 || Math.abs(aim[0] - ptr[0]) + Math.abs(aim[1] - ptr[1]) > .02 || Math.abs(days - daysNow) > .002;
  if (!atEnd()) arrived = now;
  if (moved) quiet = now;
  if (!sky?.settle(now - quiet > 220)) { /* the last picture stays */ }
  else if (opening && k === 0 && !sky.loaded) { /* still dark */ }
  else if (opening && k < .74) sky.opening(now / 1000, clamp(k / .74));
  else sky?.render(now / 1000, a.shot, b.shot, t, ptr);
  root.style.setProperty('--veil', opening ? clamp(1 - Math.abs(k - .74) / .22) : 0);

  const at = sky?.altitude(a.shot, b.shot, t), km = at?.km;
  alt.textContent = km == null || opening ? '' : km < 1 ? `${Math.round(km * 1000)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString('en-IN')} km`;
  if (alt.textContent && at.note) alt.textContent += `, ${at.note}`;
  alt.style.opacity = km > .005 && b.shot !== 'dusk' ? 1 : 0;

  // labels pinned to a place in the scene
  const pin = (el, at, show) => { el.style.opacity = at && show ? 1 : 0; if (at) el.style.transform = `translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px)`; };
  const words0 = root.classList.contains('reading');
  pin(tagCity, sky?.where('city'), (opening && k > .2 && k < .64) || (!opening && !words0 && km == null && !(a.shot === 'return' && t < .4) && !(b.shot === 'return' && t > .6)) || (words0 && innerWidth > 1100 && /home$|home2/.test((t < .5 ? a : b).shot)));
  const down = a.shot === 'dive' && !opening && t < .8;
  if (down) tagCity.style.opacity = km > 9 ? 1 : 0;
  pin(tagSector, sky?.where('city'), down && km <= 9);
  pin(tagLab, sky?.where([-15, 35, -55]), !opening && innerWidth > 820 && km != null && (a.shot === 'dawn' ? t < .9 : b.shot === 'dusk' && t > .45));
  const sr = starsAt.getBoundingClientRect(), mid = Math.abs(sr.top + sr.height / 2 - innerHeight / 2) / innerHeight;
  gather(calm ? 1 : clamp(1.35 - mid * 1.9));

  const last_ = marks[marks.length - 1], home = clamp((last_.y - y) / innerHeight / .9, 0, 1.6), h = Math.min(clamp(y / innerHeight, 0, 1.6), home);
  scene.style.transform = `translateY(${h * h * 70}vh) scale(${1 + h * .12})`;
  scene.style.opacity = opening && k < .74 ? 0 : 1;               // never hidden: building this layer again would drop frames
  if (sky && h < 1.2) {
    const up = sky.sunAt(home < 1.2 && y > innerHeight * 3 ? 2.90 + sky.extra : .105)[1], lit = clamp((up + .24) / .3), noon = clamp((up - .1) / .5);
    scene.style.filter = `brightness(${(.2 + .8 * lit + .35 * noon).toFixed(3)}) saturate(${(.55 + .45 * lit).toFixed(3)})`;
  }

  const cur = (t < .5 ? a : b).s, words = !cur.matches('.hero,.shot,.still');
  const hold = clamp(1.9 - Math.abs(y - (t < .5 ? a : b).y) / (cur.offsetHeight / 2 + innerHeight * .1) * 1.4);
  shade.style.opacity = words ? hold : 0;
  root.classList.toggle('reading', words && hold > .25);
  if (words) shade.dataset.side = cur.classList.contains('right') ? 'right' : cur.classList.contains('mid') ? 'both' : 'left';
  links.forEach(l => l.hash.slice(1) === cur.id ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'));

  if (sky && moved && dt < 100 && now > 2500) { sum += dt; if (++count === 40) { sky.tune(sum / count); sum = count = 0; } }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
