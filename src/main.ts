import '@fontsource/saira-semi-condensed/400.css';
import '@fontsource/saira-semi-condensed/600.css';
import './style.css';
import { Ticker } from './audio/ticker';
import { FAULTS, LEVELS, LOW_AMPLITUDE, PRACTICE, READ_ROUNDS, STEADY_SECONDS, TARGETS, TASKS, faultyWatch, following, judge, levelWatch, outcome, resumeAt, type Difficulty, type Fault, type LevelId, type Outcome, type Setup } from './game/levels';
import { fill, languages, pickLanguage } from './i18n';
import type { Messages } from './i18n/en';
import { catalog, defaultMovement, movements } from './movements';
import type { Lever, MovementView, Shot } from './scene/view';
import type { Position } from './sim/movement';
import { Rng } from './sim/rng';
import { Timegrapher, type Reading } from './sim/timegrapher';
import { Watch } from './sim/watch';
import { LCD_H, LCD_W, drawLcd, signed } from './ui/lcd';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

// --- saved preferences and progress ------------------------------------------
/** `chosenLanguage` is set only when the player picks one; until then the browser decides. */
interface Saved { chosenLanguage: string | null; movement: string; difficulty: Difficulty; level: LevelId; passed: string[] }
const saved: Saved = { chosenLanguage: null, movement: defaultMovement, difficulty: 'beginner', level: 'levers', passed: [] };
try { Object.assign(saved, JSON.parse(localStorage.getItem('watch-regulation') ?? '{}')); } catch { /* private window */ }
// Saved by the first version, when this choice was called hobbyist
if ((saved.difficulty as string) === 'hobbyist') saved.difficulty = 'enthusiast';
saved.passed = saved.passed.map((k) => k.replace('hobbyist:', 'enthusiast:'))
  .map((k) => (k.includes('/') ? k : `nh35/${k}`)); // from when there was only one movement
let language = pickLanguage(saved.chosenLanguage, navigator.language);
if (!(saved.difficulty in TARGETS)) saved.difficulty = 'beginner';
if (!LEVELS.includes(saved.level)) saved.level = 'levers';
if (!movements[saved.movement]) saved.movement = defaultMovement;
let spec = movements[saved.movement]!;
const save = () => { try { localStorage.setItem('watch-regulation', JSON.stringify(saved)); } catch { /* private window */ } };

// --- state -------------------------------------------------------------------
let watch: Watch;
let graph = new Timegrapher(spec.vph);
let reading: Reading | null = null;
let lever: Lever = 'regulator', fine = false, slow = false, hold = false, shot: Shot = 'close';
let home = location.hash !== '#play';
let tutorial = { step: 0, tried: false };
let hint = '';
let result: { outcome: Outcome; rate: number; beatErrorMs: number } | null = null;
/** When the readings came within the targets, in ms. `checked` stops a dismissed result from coming straight back. */
let steadySince: number | null = null, checked = false;
let read: { faults: Fault[]; round: number; score: number; answer: Fault | null; finished: boolean };
// A new watch every time; ?seed=5 repeats a session exactly
const seeds = new Rng(Number(new URLSearchParams(location.search).get('seed')) || Date.now());
const ticker = new Ticker();
let view: MovementView | null = null;

const t = (): Messages => languages[language]!.messages;
const num = (v: number, digits = 0) => v.toLocaleString(languages[language]!.locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
const signedLocal = (v: number) => (Math.round(v) < 0 ? '−' : '+') + num(Math.abs(Math.round(v)));

// --- game flow ---------------------------------------------------------------
function placeWatch() {
  const seed = Math.floor(seeds.next() * 1e9);
  const s: Setup = saved.level === 'levers' ? { condition: {}, liftAngle: spec.liftAngleDeg, seed } : saved.level === 'read'
    ? faultyWatch(read.faults[read.round]!, saved.difficulty, seed, spec)
    : levelWatch(saved.level, saved.difficulty, seed, spec);
  watch = new Watch(spec, s.condition, s.seed);
  const period = graph.periodSeconds;
  graph = new Timegrapher(spec.vph);
  graph.liftAngle = s.liftAngle; graph.periodSeconds = period;
  // The instrument has been listening for a while already
  for (const b of watch.advance(24)) graph.hear(b);
  reading = graph.reading(); hint = ''; result = null; hold = false; steadySince = null; checked = false;
}
function start(level: LevelId) {
  saved.level = level; save();
  if (level === 'read') read = { faults: [...seeds.shuffle(FAULTS), ...seeds.shuffle(FAULTS)].slice(0, READ_ROUNDS), round: 0, score: 0, answer: null, finished: false };
  tutorial = { step: 0, tried: false };
  if (level === 'levers') { fine = false; if (shot === 'whole') { shot = 'close'; view?.setShot(shot); } }
  pick(level === 'beat' ? 'stud' : 'regulator');
  placeWatch(); paint();
}
/** Start screen or game. The address decides, so the browser's back button works. */
function route() {
  home = location.hash !== '#play';
  document.body.classList.toggle('home', home);
  shot = home ? 'home' : 'close';
  view?.setShot(shot);
  start(saved.level);
  scrollTo(0, 0);
}
const passKey = (l: LevelId) => `${spec.id}/${saved.difficulty}:${l}`;
const isPassed = (l: LevelId) => saved.passed.includes(passKey(l));
const next = () => following(saved.level, saved.difficulty, isPassed);
/** Leaves the start screen for a level. */
function play(l: LevelId) { saved.level = l; save(); location.hash = 'play'; }
function markPassed() { if (!saved.passed.includes(passKey(saved.level))) saved.passed.push(passKey(saved.level)); save(); }

const tutorialLever = (): Lever | null => ([null, 'regulator', 'stud', null] as const)[tutorial.step] ?? null;
function tutorialStep(to: number) {
  if (to >= t().tutorial.steps.length) { markPassed(); start(next()); return; }
  tutorial = { step: to, tried: false };
  lever = tutorialLever() ?? lever;
  placeWatch(); paint(); // each step starts from a healthy watch
}
function answer(f: Fault) {
  if (read.answer) return;
  read.answer = f;
  if (f === read.faults[read.round]) read.score++;
  paint();
}
function nextRound() {
  if (read.round + 1 < READ_ROUNDS) { read.round++; read.answer = null; placeWatch(); }
  else { read.finished = true; if (read.score >= READ_ROUNDS - 1) markPassed(); }
  paint();
}
/** Checks the watch by itself once the display has stayed within the targets for a while. */
function watchSteadiness(now: number) {
  if (home || hold || result || checked || saved.level === 'read' || saved.level === 'levers') return;
  if (!reading || !judge(reading, saved.difficulty).pass) steadySince = null;
  else steadySince ??= now;
  $('steady').classList.toggle('on', steadySince !== null);
  if (steadySince === null || now - steadySince < STEADY_SECONDS * 1000) return;
  const o = outcome(watch, saved.difficulty), truth = watch.truth({ wind: 1, position: 'dialUp' });
  result = { outcome: o, ...(o === 'pass' && !judge(truth, saved.difficulty).pass ? reading! : truth) };
  steadySince = null; checked = true; hint = '';
  if (o === 'pass') markPassed();
  paint();
}
/** The watch was changed: measure afresh, and check it again when it settles. */
function changed() {
  graph.restart(); reading = null; steadySince = null; checked = false;
  if (result && result.outcome !== 'pass') { result = null; paint(); }
}
function giveHint(): string {
  const h = t().hints, g = TARGETS[saved.difficulty];
  if (saved.level === 'read') return fill(h.read, { n: LOW_AMPLITUDE });
  if (!reading) return h.wait;
  if (graph.liftAngle !== spec.liftAngleDeg) return fill(h.lift, { a: num(graph.liftAngle), b: num(spec.liftAngleDeg) });
  if (watch.wind < 0.6) return h.wind;
  if (watch.magnetised) return h.demag;
  if (reading.beatErrorMs > g.beatErrorMs) return saved.level === 'rate' ? h.beatWithStud : h.beatMove;
  if (Math.abs(reading.rate) <= g.rate) return h.ready;
  if (Math.abs(reading.rate) < 20 && !fine) return h.fineStep;
  return reading.rate > 0 ? h.fast : h.slow;
}

// --- levers ------------------------------------------------------------------
function pick(l: Lever) {
  lever = l; view?.select(home || saved.level === 'read' ? null : saved.level === 'levers' ? tutorialLever() : l);
  for (const k of ['regulator', 'stud'] as const) $(`pick-${k}`).setAttribute('aria-pressed', String(k === l));
  const easy = saved.difficulty === 'beginner', faster = easy ? t().faster : t().plus, slower = easy ? t().slower : t().minus;
  const [ccw, cw] = l === 'stud' ? [t().right, t().left] : spec.fasterDirection > 0 ? [faster, slower] : [slower, faster];
  $('ccw').querySelector('span')!.textContent = ccw;
  $('cw').querySelector('span')!.textContent = cw;
}
function turn(l: Lever, deg: number) {
  if (result?.outcome === 'pass') return;
  if (saved.level === 'levers' && l !== tutorialLever()) return;
  const moved = l === 'regulator' ? watch.moveRegulator(deg) : watch.moveStud(deg);
  if (moved && !hold) changed();
  if (saved.level === 'levers' && !tutorial.tried && Math.abs(l === 'regulator' ? watch.regulatorDeg : watch.studDeg) > (l === 'regulator' ? 1.95 : 2.95)) { tutorial.tried = true; paint(); }
}
/** Geared down so that a finger can place a lever to a tenth of a degree. */
const drag = (l: Lever, px: number) => turn(l, px * (fine ? 0.015 : 0.06));

// --- page --------------------------------------------------------------------
const button = (id: string, label: string, cls = '', attrs = '') => `<button id="${id}" class="${cls}" ${attrs}>${label}</button>`;
/** Wording for this movement where it differs from the general text. */
const own = () => (t().own as Record<string, Partial<Messages['own'][keyof Messages['own']]>>)[spec.id] ?? {};
function taskHtml(): string {
  const m = t(), l = saved.level;
  if (l === 'levers') {
    const s = m.tutorial.steps[tutorial.step]!, n = m.tutorial.steps.length, end = tutorial.step === n - 1;
    return `<p class="small">${fill(m.tutorial.stepOf, { n: tutorial.step + 1, m: n })}</p><h2>${s.title}</h2><p>${fill((tutorialLever() === 'regulator' && own().regulatorText) || s.text, { n: num(spec.vph / 3600) })}</p>
      ${s.task ? `<ul class="goals live"><li class="${tutorial.tried ? 'met' : ''}">${s.task}</li></ul>` : ''}
      <div class="row">${tutorial.step ? button('tutorial-back', m.tutorial.back) : ''}${button('tutorial-next', end ? m.tutorial.finish : m.tutorial.next, 'main')}</div>`;
  }
  if (l === 'read') {
    const f = read.faults[read.round]!;
    if (read.finished) {
      const ok = read.score >= READ_ROUNDS - 1;
      return `<h2>${fill(m.score, { n: read.score, m: READ_ROUNDS })}</h2><p>${ok ? m.readPass : m.readFail}</p><div class="row">${ok ? button('next-level', fill(m.nextLevel, { l: m.levels[next()] }), 'main') : ''}${button('again', m.again, ok ? '' : 'main')}</div>`;
    }
    const right = read.answer === f;
    return `<h2>${m.question}</h2><p>${m.brief.read}</p><p class="small">${fill(m.watchOf, { n: read.round + 1, m: READ_ROUNDS })}</p>
      <div class="row">${FAULTS.map((k) => button(`fault-${k}`, m.faults[k], read.answer && k === f ? 'right' : '', read.answer ? 'disabled' : '')).join('')}</div>
      ${read.answer ? `<div class="say" role="status"><p><b>${right ? m.correct : fill(m.wrong, { a: m.faults[f] })}</b></p><p>${fill(m.explain[f], { n: LOW_AMPLITUDE })}</p></div>${button('next', m.next, 'main')}` : saved.difficulty === 'beginner' ? button('hint', m.hint) : ''}${hintHtml()}`;
  }
  const g = TARGETS[saved.difficulty], hard = saved.difficulty === 'enthusiast';
  const extras = hard;
  const n = (TASKS as readonly LevelId[]).indexOf(l) + 1;
  return `${n ? `<p class="small">${fill(m.taskOf, { n, m: TASKS.length })}</p>` : ''}<h2>${m.levels[l]}</h2><p>${m.brief[l]}</p>${hard && l !== 'bench' ? `<p>${m.briefEnthusiast}</p>` : ''}
    ${extras ? `<div class="row">${button('wind', m.wind)}${l === 'bench' ? `${button('demag', m.demag)}<select id="position" aria-label="${m.position}">${spec.positions.map((p) => `<option value="${p}" ${p === watch.position ? 'selected' : ''}>${m.positions[p]}</option>`).join('')}</select>` : ''}</div>` : ''}
    <ul class="goals ${hard ? '' : 'live'}"><li id="goal-rate">${fill(m.goalRate, { n: g.rate })}</li><li id="goal-beat">${fill(m.goalBeat, { n: num(g.beatErrorMs, 1) })}</li></ul>
    ${extras ? `<p class="small">${m.judgedAt}</p>` : ''}
    ${hard || result ? '' : `<div class="row">${button('hint', m.hint)}</div>`}${hintHtml()}`;
}
const hintHtml = () => (hint ? `<div class="say" role="status"><p>${hint}</p></div>` : '');
function resultHtml(): string {
  if (!result) return '';
  const m = t(), l = saved.level as Exclude<LevelId, 'read' | 'levers'>;
  const numbers = `<p>${fill(m.result, { rate: signedLocal(result.rate), beat: num(result.beatErrorMs, 1) })}</p>`;
  if (result.outcome !== 'pass') return `<h2>${m.fail}</h2><p>${m.failWhy[result.outcome]}</p><div class="row">${button('adjust', m.adjust, 'main')}</div>`;
  return `<h2>${m.pass}</h2>${numbers}<p>${m.why[l]}</p>
    <div class="row">${l !== 'bench' ? button('next-level', fill(m.nextLevel, { l: m.levels[next()] }), 'main') : ''}${button('again', m.again, l === 'bench' ? 'main' : '')}</div>`;
}
function look(path: string): string {
  return path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], t()) as string;
}
function paint() {
  const m = t();
  document.documentElement.lang = language;
  document.title = m.title;
  document.querySelectorAll<HTMLElement>('[data-t]').forEach((e) => { e.textContent = fill(look(e.dataset.t!), { m: spec.name }); });
  $('drag-hint').textContent = own().dragHint ?? m.dragHint;
  document.querySelectorAll<HTMLElement>('[data-label]').forEach((e) => { e.setAttribute('aria-label', look(e.dataset.label!)); });
  $('practice').innerHTML = `<b>${m.home.practice}</b>${PRACTICE.map((l) => button(`practice-${l}`, m.levels[l])).join('')}`;
  document.body.classList.toggle('easy', saved.difficulty === 'beginner');
  $<HTMLInputElement>(`who-${saved.difficulty}`).checked = true;
  const soon = catalog.map((g) => ({ ...g, movements: g.movements.filter((x) => !movements[x.id ?? '']) })).filter((g) => g.movements.length);
  $('catalog').innerHTML = catalog.flatMap((g) => g.movements.filter((x) => movements[x.id ?? '']).map((x) =>
    `<label><input type="radio" name="movement" id="movement-${x.id}" value="${x.id}" ${x.id === saved.movement ? 'checked' : ''}><span><b>${x.name}</b><small>${g.maker}</small></span></label>`)).join('')
    + `<div class="soon"><p>${m.home.soon}</p>${soon.map((g) => `<div role="group" aria-label="${g.maker}"><b>${g.maker}</b>${g.movements.map((x) => `<label><input type="radio" name="movement" disabled><span>${x.name}</span></label>`).join('')}</div>`).join('')}</div>`;
  const begun = saved.passed.some((k) => k.startsWith(`${spec.id}/${saved.difficulty}:`));
  $('start').textContent = begun ? fill(m.home.resume, { l: m.levels[resumeAt(saved.difficulty, isPassed)] }) : m.home.start;
  $('step').textContent = fine ? m.fine : m.coarse;
  $('shot').textContent = shot === 'close' ? m.shot.whole : m.shot.close;
  $('hold').textContent = hold ? m.device.run : m.device.hold;
  $('lift-down').setAttribute('aria-label', `${m.device.lift} −`); $('lift-up').setAttribute('aria-label', `${m.device.lift} +`);
  const teaching = saved.level === 'levers' && !home;
  document.body.classList.toggle('tutorial', teaching);
  $('levers').style.display = saved.level === 'read' || (teaching && !tutorialLever()) ? 'none' : '';
  for (const k of ['regulator', 'stud'] as const) $(`tag-${k}`).classList.toggle('on', tutorialLever() === k);
  pick(lever);
  $('task').innerHTML = taskHtml();
  $('result').innerHTML = home ? '' : resultHtml();
  $('result').className = result ? result.outcome : '';
  document.body.classList.toggle('judged', !!result && !home);
  $('steady').classList.remove('on');
  shown = ''; refreshNumbers();
}
let shown = '';
function refreshNumbers() {
  const m = t(), r = reading;
  const label = `${m.device.reading}: ${r ? `${signed(r.rate, 0)} s/d, ${Math.round(r.amplitude)}°, ${r.beatErrorMs.toFixed(1)} ms` : m.device.waiting}`;
  if (label === shown) return;
  shown = label;
  $('lcd').setAttribute('aria-label', label);
  if (saved.level === 'read' || saved.level === 'levers') return;
  const v = r && judge(r, saved.difficulty);
  $('goal-rate')?.classList.toggle('met', !!v?.rate);
  $('goal-beat')?.classList.toggle('met', !!v?.beatError);
}

const toggle = (id: string, on: boolean) => $(id).setAttribute('aria-pressed', String(on));
document.addEventListener('click', (e) => {
  const id = (e.target as HTMLElement).closest('button')?.id;
  if (!id) return;
  const step = fine ? 0.1 : 1;
  const actions: Record<string, () => void> = {
    start: () => play(resumeAt(saved.difficulty, isPassed)), menu: () => { location.hash = ''; },
    'tutorial-next': () => tutorialStep(tutorial.step + 1), 'tutorial-back': () => tutorialStep(tutorial.step - 1),
    'pick-regulator': () => pick('regulator'), 'pick-stud': () => pick('stud'),
    ccw: () => turn(lever, step), cw: () => turn(lever, -step),
    step: () => { fine = !fine; $('step').textContent = fine ? t().fine : t().coarse; },
    shot: () => { shot = shot === 'close' ? 'whole' : 'close'; view?.setShot(shot); $('shot').textContent = shot === 'close' ? t().shot.whole : t().shot.close; },
    rotor: () => { const on = $('rotor').getAttribute('aria-pressed') !== 'true'; toggle('rotor', on); view?.setRotor(on); },
    slow: () => { slow = !slow; toggle('slow', slow); },
    sound: () => { void ticker.toggle().then((on) => toggle('sound', on), () => toggle('sound', false)); },
    'lift-down': () => graph.setLiftAngle(graph.liftAngle - 1), 'lift-up': () => graph.setLiftAngle(graph.liftAngle + 1),
    period: () => graph.nextPeriod(), clear: () => { graph.clear(); reading = null; },
    hold: () => { hold = !hold; if (!hold) graph.clear(); $('hold').textContent = hold ? t().device.run : t().device.hold; },
    wind: () => { watch.windFully(); changed(); }, demag: () => { watch.demagnetise(); changed(); },
    hint: () => { hint = giveHint(); paint(); }, adjust: () => { result = null; paint(); }, next: nextRound,
    again: () => start(saved.level), 'next-level': () => { start(next()); scrollTo(0, 0); },
  };
  if (id.startsWith('practice-')) play(id.slice(9) as LevelId);
  else if (id.startsWith('fault-')) answer(id.slice(6) as Fault);
  else actions[id]?.();
});
document.addEventListener('change', (e) => {
  const s = e.target as HTMLSelectElement;
  if (s.id === 'language') { saved.chosenLanguage = language = s.value; hint = ''; save(); paint(); }
  if (s.name === 'difficulty') { saved.difficulty = s.value as Difficulty; save(); start(saved.level); }
  if (s.name === 'movement') { saved.movement = s.value; spec = movements[s.value]!; save(); view?.setMovement(spec.id); start(saved.level); }
  if (s.id === 'position') { watch.setPosition(s.value as Position); changed(); }
});
document.addEventListener('keydown', (e) => {
  if (home || saved.level === 'read' || (e.target as HTMLElement).tagName === 'SELECT') return;
  const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (dir) { e.preventDefault(); turn(lever, dir * (fine ? 0.1 : 1)); }
});
$('language').innerHTML = Object.entries(languages).map(([k, l]) => `<option value="${k}" ${k === language ? 'selected' : ''}>${l.name}</option>`).join('');

// --- loop --------------------------------------------------------------------
const lcd = $<HTMLCanvasElement>('lcd').getContext('2d')!;
const pixels = document.createElement('canvas'); pixels.width = LCD_W; pixels.height = LCD_H;
const px = pixels.getContext('2d')!;
/** Enlarges the picture and draws the gaps between LCD dots. */
function showLcd() {
  drawLcd(px, graph, reading, spec.vph, watch.time, hold);
  // Whole device pixels per LCD dot, so that dots stay even at any size
  const c = lcd.canvas, k = Math.max(1, Math.round((c.clientWidth * devicePixelRatio) / LCD_W));
  if (c.width !== LCD_W * k) { c.width = LCD_W * k; c.height = LCD_H * k; }
  lcd.imageSmoothingEnabled = false; lcd.drawImage(pixels, 0, 0, c.width, c.height);
  if (k < 3) return;
  lcd.fillStyle = 'rgba(8,24,120,.3)';
  for (let x = k - 1; x < c.width; x += k) lcd.fillRect(x, 0, 1, c.height);
  for (let y = k - 1; y < c.height; y += k) lcd.fillRect(0, y, c.width, 1);
}

let last = performance.now(), nextReading = 0, angle = 0;
function frame(now: number) {
  requestAnimationFrame(frame);
  const real = Math.min(1, (now - last) / 1000); last = now;
  const teaching = saved.level === 'levers' && !home;
  const slowed = teaching ? tutorial.step === 0 : slow;
  const beats = watch.advance(watch.time + real * (slowed ? 0.08 : 1));
  if (!hold) for (const b of beats) graph.hear(b);
  if (!home) ticker.play(beats, watch.time);
  if (now > nextReading) {
    nextReading = now + 250;
    if (!hold) reading = graph.reading();
    refreshNumbers(); showLcd(); watchSteadiness(now);
  }
  const before = angle; angle = watch.balanceAngle();
  view?.render({ balance: angle, blur: slowed ? 0 : angle - before, regulator: watch.regulatorDeg, stud: watch.studDeg }, real);
  if (teaching && view) for (const k of ['regulator', 'stud'] as const) {
    const at = view.tip(k);
    // Beside the lever; under it where a narrow phone leaves no room, so that it never covers the part
    const tag = $(`tag-${k}`), w = tag.offsetWidth, beside = k === 'stud' ? at.x - 24 - w : at.x + 24;
    const x = Math.max(8, Math.min($('stage').clientWidth - w - 8, beside));
    tag.style.transform = `translate(${x}px,${at.y + (Math.abs(x - beside) > 4 ? 26 : -13)}px)`;
  }
}
addEventListener('hashchange', route);
route();
requestAnimationFrame(frame);
// The page is usable before the 3D code has loaded
void document.fonts.load('600 74px "Saira Semi Condensed"').catch(() => null).then(() => import('./scene/view')).then(({ MovementView }) => {
  view = new MovementView($<HTMLCanvasElement>('scene'), spec.id, { select: pick, drag: (l, p) => { if (!home && saved.level !== 'read') drag(l, p); } });
  view.setShot(shot); pick(lever);
}).catch((e: unknown) => { console.error(e); $('nogl').hidden = false; $('scene').hidden = true; });
