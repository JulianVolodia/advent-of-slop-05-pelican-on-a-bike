// Step 5 of "Pelican on a bike": a chase camera behind the pelican on a curving road.
// Lean left and right with the arrows to keep balance and steer; too close to the edge, or leaning too far, and it falls.

const DEG = Math.PI / 180;
const KMH_PER_MS = 3.6;

// Speeds are in metres per second, distances in metres
const MAX_SPEED = 80 / KMH_PER_MS; // exactly 80 km/h on the speedometer
const STROKE_PUSH = 2.1; // m/s added by one correct pedal stroke: four a second reaches the top speed
const PEDAL_ROCK = 2.5; // degrees the pelican rocks towards the pedal that was pressed; only shown, not balance
const BRAKE_DECEL = 29; // m/s² while braking
const COAST_DECEL = 1.7; // m/s² when rolling
const DRAG = 0.25; // per second, times the speed: air and rolling resistance

// Balance: arrows tip the bike at LEAN_RATE; when slow, the bike tips further by itself (FALL_GAIN);
// at speed the lean holds where it was left (no self-righting). Past FALL_ANGLE it falls.
const INITIAL_LEAN = -0.1; // degrees: the pelican is never quite upright
const LEAN_RATE = 40; // degrees per second while an arrow is held: a short press is a small lean
const FALL_GAIN = 0.9; // per second, times the lean, at a standstill: gravity
const STABLE_SPEED = 9; // m/s (about 32 km/h) at which the bike is fully stable
const FALL_ANGLE = 40; // degrees past which the bike falls over
const FALL_VIS_RATE = 150; // degrees per second, how fast the fallen bike turns onto its side

// Steering and the road
const STEER_GAIN = 3.5; // m/s sideways at full speed, scaled by tan(lean)
const ROAD_HALF = 2.2; // half the width of the road, in metres
const WARN_EDGE = 1.2; // from this distance from the middle, a warning shows
const EDGE = 1.6; // from this distance from the middle, the bike hits the edge and falls
// The road centre, in metres from the middle of the world, at a point every CURVE_STEP metres.
// Between points it bends smoothly, so the bends come in both directions and at different strengths.
const CURVE_STEP = 45; // metres between the points
const CURVE_MAX_OFFSET = 1.5; // how far a point can sit from the middle of the world, metres
const CURVE_MAX_CHANGE = 3; // the most one point can change from the last, metres: the sharpest bend
const CURVE_COUNT = 12;

// A new random road on every page load: each point moves from the last one, to a random side
function randomCurve(): number[] {
  const knots = [0];
  for (let i = 1; i < CURVE_COUNT - 1; i++) {
    const prev = knots[i - 1] ?? 0;
    const sign = Math.random() < 0.5 ? -1 : 1;
    const change = sign * (0.6 + Math.random() * 0.4) * CURVE_MAX_CHANGE;
    knots.push(Math.max(-CURVE_MAX_OFFSET, Math.min(CURVE_MAX_OFFSET, prev + change)));
  }
  knots.push(0); // back to the middle, so the road loops smoothly
  return knots;
}
const CURVE_KNOTS = randomCurve();

// Camera and perspective
const W = 900;
const HORIZON = 150; // y of the horizon in the scene
const FOCAL = 420; // scene pixels at 1 metre
const CAM_H = 1.3; // camera height, metres
const BIKE_Z = 3; // distance from the camera to the bike, metres
const NEAR = 2.5; // nearest road point drawn, metres
const LOOP = 60; // the dashes repeat every 60 metres; the road is drawn out to this distance
const ROAD_Z = Array.from({ length: 16 }, (_, i) => NEAR * (LOOP / NEAR) ** (i / 15)); // samples along the road

// Road markings
const DASH_PERIOD = 3;
const DASH_LEN = 1.8;
const DASH_COUNT = LOOP / DASH_PERIOD;
const DASH_HALF_W = 0.05;
const POST_PERIOD = 6;
const POST_LOOP = 48;
const POST_COUNT = POST_LOOP / POST_PERIOD;
const POST_HALF_W = 0.07;
const POST_H = 1.3;
const POST_OFFSET = ROAD_HALF + 0.8;

const SNOW_FULL_M = 600; // metres until the snow covers everything
const SNOW_GUST = 8; // degrees per second of gusts at full snow: harder to hold the balance
const CHECKPOINT_M = 200; // a checkpoint gate across the road every this many metres
const GATE_H = 3.0; // height of the top of a gate, metres
const GATE_BAR_BOTTOM = 2.2; // height of the bottom of the banner, metres
const GATE_POST_W = 0.12; // width of a gate post, metres
const MESSAGE_MS = 900; // how long a message such as "wrong foot" stays on the status line
const BEST_KEY = 'pelican-on-a-bike.best-m'; // localStorage key: the best distance in metres before a fall
const NS = 'http://www.w3.org/2000/svg';

type Foot = 'L' | 'R';

const held = { leanLeft: false, leanRight: false, brakeKey: false, brakeButton: false };
let nextFoot: Foot = 'L';

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

app.innerHTML = `
  <section class="ride" aria-label="Pelikan na rowerze, widziany z tyłu">
    <svg class="scene" id="scene" data-lateral="0" viewBox="0 0 ${W} 360" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#8fd0f0" />
          <stop offset="1" stop-color="#d7f0fb" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="${W}" height="${HORIZON + 2}" fill="url(#sky)" />
      <g id="hills">
        <path d="M-900 150 Q-780 90 -660 150 T-420 150 T-180 150 T60 150 T300 150 T540 150 T780 150 T1020 150 T1260 150 T1500 150 T1740 150 V150 H-900 Z" fill="#7fb88a" />
      </g>
      <g id="santa" transform="translate(-200 60) scale(0.55)">
        <g stroke="#5a3a1a" stroke-width="1.5" stroke-linecap="round">
          <line x1="104" y1="70" x2="150" y2="64" fill="none" />
        </g>
        <g fill="#8b5a2b" stroke="#5a3a1a" stroke-width="1.5">
          <ellipse cx="180" cy="70" rx="14" ry="8" />
          <circle cx="192" cy="60" r="6" />
          <ellipse cx="214" cy="70" rx="14" ry="8" />
          <circle cx="226" cy="60" r="6" />
          <ellipse cx="248" cy="70" rx="14" ry="8" />
          <circle cx="260" cy="60" r="6" />
        </g>
        <g fill="none" stroke="#5a3a1a" stroke-width="1.5" stroke-linecap="round">
          <path d="M190 55 L186 46 M190 55 L195 46 M186 46 L182 42 M195 46 L199 42" />
          <path d="M224 55 L220 46 M224 55 L229 46 M220 46 L216 42 M229 46 L233 42" />
          <path d="M258 55 L254 46 M258 55 L263 46 M254 46 L250 42 M263 46 L267 42" />
        </g>
        <g fill="#d00000">
          <circle cx="198" cy="62" r="1.8" />
          <circle cx="232" cy="62" r="1.8" />
          <circle cx="266" cy="62" r="1.8" />
        </g>
        <path d="M100 70 L200 70 L196 86 Q150 96 104 88 Z" fill="#b8232f" stroke="#5a1a1a" stroke-width="1.5" />
        <path d="M100 70 Q150 62 200 70" fill="none" stroke="#e2ab2f" stroke-width="3" />
        <ellipse cx="140" cy="56" rx="16" ry="16" fill="#b8232f" stroke="#5a1a1a" stroke-width="1" />
        <rect x="124" y="62" width="32" height="4" fill="#2b2b30" />
        <circle cx="140" cy="36" r="10" fill="#f6d7b5" />
        <ellipse cx="140" cy="44" rx="9" ry="6" fill="#ffffff" />
        <path d="M130 30 Q140 4 160 26 Z" fill="#b8232f" />
        <circle cx="160" cy="26" r="4" fill="#ffffff" />
        <circle cx="137" cy="35" r="1.2" fill="#222" />
      </g>
      <rect x="0" y="${HORIZON}" width="${W}" height="${360 - HORIZON}" fill="#7fbf4d" id="grass" />
      <polygon id="road" fill="#42424a" />
      <polyline id="edge-l" fill="none" stroke="#e9e4d6" stroke-width="4" />
      <polyline id="edge-r" fill="none" stroke="#e9e4d6" stroke-width="4" />
      <g id="dashes" fill="#f4f4ee"></g>
      <g id="posts" fill="#7a5a2a"></g>
      <g id="gates"></g>
      <g id="snow"></g>
      <g id="rider">
        <g id="rider-pose">
          <ellipse cx="120" cy="190" rx="10" ry="42" fill="none" stroke="#1f1f24" stroke-width="7" />
          <ellipse cx="120" cy="190" rx="5" ry="36" fill="none" stroke="#8a8f98" stroke-width="1.5" />
          <rect x="104" y="144" width="32" height="8" rx="4" fill="#2b2b30" />
          <path d="M120 152 L120 190" stroke="#b8232f" stroke-width="6" stroke-linecap="round" />
          <path d="M110 100 L130 100 L128 70 L112 70 Z" fill="#f4f4f0" stroke="#9aa0a8" stroke-width="1.5" />
          <path d="M112 56 L120 14 L128 56 Z" fill="#f29b38" stroke="#b5651d" stroke-width="1.2" stroke-linejoin="round" />
          <path d="M113 60 Q120 76 127 60 Z" fill="#f7c15a" stroke="#b5651d" stroke-width="1" />
          <circle cx="120" cy="62" r="15" fill="#f4f4f0" stroke="#9aa0a8" stroke-width="1.5" />
          <ellipse cx="120" cy="118" rx="40" ry="26" fill="#f4f4f0" stroke="#9aa0a8" stroke-width="1.5" />
          <path d="M86 110 Q56 118 60 150 Q74 150 92 140 Z" fill="#d6dadf" stroke="#9aa0a8" stroke-width="1.2" />
          <path d="M154 110 Q184 118 180 150 Q166 150 148 140 Z" fill="#d6dadf" stroke="#9aa0a8" stroke-width="1.2" />
          <path d="M104 128 Q120 170 136 128 L146 150 Q120 188 94 150 Z" fill="#c9ccd0" stroke="#9aa0a8" stroke-width="1.2" stroke-linejoin="round" />
        </g>
      </g>
    </svg>
    <p class="best" id="best" title="Przytrzymaj, żeby wyzerować najlepszy wynik"><span class="best-fill"></span><span id="best-text"></span></p>
    <p class="checkpoint" id="checkpoint" aria-live="polite"></p>
  </section>

  <div class="hud">
    <p class="reading"><span id="speed">0 km/h</span> · <span id="dist">0 m</span></p>
    <p class="status" id="status" role="status">Zacznij od lewego pedału (A).</p>
  </div>

  <div class="controls">
    <button type="button" id="pedal-l" data-foot="L">Lewy pedał (A)</button>
    <button type="button" id="pedal-r" data-foot="R">Prawy pedał (D)</button>
    <button type="button" class="secondary" id="brake">Hamuj (Spacja)</button>
  </div>
  <p class="hint">Pedałuj naprzemiennie A i D. Strzałki ← → przechylają rower, żeby się nie przewrócił i skręcał na zakrętach.
    Nie wjeżdżaj za blisko krawędzi. Spacja albo S hamuje. Enter po upadku.
    Na telefonie dotknij pedałów na zmianę i przytrzymaj „Hamuj”.</p>
`;

const $ = <T extends Element>(sel: string): T => {
  const el = app.querySelector<T>(sel);
  if (el === null) throw new Error(`Missing ${sel}`);
  return el;
};

const scene = $<SVGSVGElement>('#scene');
const roadEl = $<SVGPolygonElement>('#road');
const edgeL = $<SVGPolylineElement>('#edge-l');
const edgeR = $<SVGPolylineElement>('#edge-r');
const dashesG = $<SVGGElement>('#dashes');
const postsG = $<SVGGElement>('#posts');
const gatesG = $<SVGGElement>('#gates');
const snowG = $<SVGGElement>('#snow');
const grassEl = $<SVGRectElement>('#grass');
const santaG = $<SVGGElement>('#santa');
const checkpointEl = $<HTMLElement>('#checkpoint');
const hillsG = $<SVGGElement>('#hills');
const rider = $<SVGGElement>('#rider');
const speedEl = $<HTMLElement>('#speed');
const distEl = $<HTMLElement>('#dist');
const statusEl = $<HTMLElement>('#status');
const bestEl = $<HTMLElement>('#best');
const bestText = $<HTMLElement>('#best-text');
const BEST_HOLD_MS = 1200; // how long the best score must be held down to reset it
let bestHoldTimer: number | undefined;

// The best distance is kept in the browser; storage can be blocked, so it is optional
function readBest(): number {
  try {
    const v = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

function writeBest(m: number): void {
  try {
    localStorage.setItem(BEST_KEY, String(m));
  } catch {
    // storage blocked: the score lasts until the page is closed
  }
}

let best = readBest();

function cancelBestHold(): void {
  bestEl.classList.remove('holding');
  if (bestHoldTimer !== undefined) window.clearTimeout(bestHoldTimer);
  bestHoldTimer = undefined;
}

function resetBest(): void {
  cancelBestHold();
  best = 0;
  writeBest(best);
  renderBest();
}

// Hold the best score down to reset it; the fill shows the progress, left to right
bestEl.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  cancelBestHold();
  bestEl.classList.add('holding');
  bestHoldTimer = window.setTimeout(resetBest, BEST_HOLD_MS);
});
bestEl.addEventListener('pointerup', cancelBestHold);
bestEl.addEventListener('pointerleave', cancelBestHold);
bestEl.addEventListener('pointercancel', cancelBestHold);

function renderBest(): void {
  bestText.textContent = `Najlepszy wynik: ${best} m`;
}
const pedalButtons: Record<Foot, HTMLElement> = { L: $('#pedal-l'), R: $('#pedal-r') };

function make(parent: Element): SVGElement {
  const el = document.createElementNS(NS, 'polygon');
  parent.appendChild(el);
  return el;
}

const dashEls: SVGElement[] = [];
for (let i = 0; i < DASH_COUNT; i++) dashEls.push(make(dashesG));

const postEls: SVGRectElement[] = [];
for (let i = 0; i < POST_COUNT * 2; i++) {
  const r = document.createElementNS(NS, 'rect');
  postsG.appendChild(r);
  postEls.push(r);
}

// Scene state
let speed = 0; // m/s
let travelled = 0; // m along the road
let lean = INITIAL_LEAN; // degrees, positive leans right
let pedalRock = 0;
let nextCheckpoint = 1; // the next checkpoint to pass // degrees added to the picture after a pedal stroke, fades out
let fallen = false;
let fallReason: 'lean' | 'edge' = 'lean';
let fallDir = 1;
let bikeX = 0; // metres from the middle of the road at the bike, positive is right
let camX = 0; // the camera's position across the world, follows the bike
let lastFrame = performance.now();
let lastStatus = '';
let message = '';
let messageUntil = 0;

function setStatus(text: string): void {
  if (text !== lastStatus) {
    statusEl.textContent = text;
    lastStatus = text;
  }
}

// "Next pedal" in the nominative, and "from the left pedal" in the genitive
function footName(foot: Foot): string {
  return foot === 'L' ? 'lewy pedał (A)' : 'prawy pedał (D)';
}

function footGenitive(foot: Foot): string {
  return foot === 'L' ? 'lewego pedału (A)' : 'prawego pedału (D)';
}

function showMessage(text: string, now: number): void {
  message = text;
  messageUntil = now + MESSAGE_MS;
}

function updateNextFoot(): void {
  pedalButtons.L.classList.toggle('next', nextFoot === 'L');
  pedalButtons.R.classList.toggle('next', nextFoot === 'R');
}

function fall(reason: 'lean' | 'edge', dir: number): void {
  fallen = true;
  fallReason = reason;
  fallDir = dir >= 0 ? 1 : -1;
  speed = 0;
  const distance = Math.floor(travelled);
  if (distance > best) {
    best = distance;
    writeBest(best);
    renderBest();
  }
}

// One pedal stroke: it counts only when it is the foot whose turn it is
function stroke(foot: Foot, now: number): void {
  if (fallen) return;
  if (foot !== nextFoot) {
    showMessage(`Nie ten pedał. Teraz ${footName(nextFoot)}.`, now);
    return;
  }
  speed = Math.min(MAX_SPEED, speed + STROKE_PUSH);
  pedalRock = foot === 'L' ? -PEDAL_ROCK : PEDAL_ROCK;
  nextFoot = foot === 'L' ? 'R' : 'L';
  updateNextFoot();
}

// The road swings from side to side as it goes on. s is the distance along the road, in metres.
// Returns the knot values around distance s, and the position t (0 to 1) between them
function curveAt(s: number): { a: number; b: number; t: number } {
  const u = s / CURVE_STEP;
  const i = Math.floor(u);
  const n = CURVE_KNOTS.length;
  const a = CURVE_KNOTS[((i % n) + n) % n] ?? 0;
  const b = CURVE_KNOTS[((i + 1) % n + n) % n] ?? 0;
  return { a, b, t: u - i };
}

const roadCentre = (s: number): number => {
  const { a, b, t } = curveAt(s);
  return a + (b - a) * (t * t * (3 - 2 * t)); // smoothstep: straight at each point
};
const roadSlope = (s: number): number => {
  const { a, b, t } = curveAt(s);
  return ((b - a) * (6 * t * (1 - t))) / CURVE_STEP;
};

type Gate = { posts: SVGRectElement[]; bar: SVGPolygonElement };
function makeGate(): Gate {
  const posts = [0, 1].map(() => {
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('fill', '#8b1a2b');
    gatesG.appendChild(r);
    return r;
  });
  const bar = document.createElementNS(NS, 'polygon');
  bar.setAttribute('fill', '#e2ab2f');
  bar.setAttribute('stroke', '#8b1a2b');
  bar.setAttribute('stroke-width', '2');
  gatesG.appendChild(bar);
  return { posts, bar };
}
const gates = [makeGate(), makeGate()];

// Gates ahead on the road; a gate slides down the screen and out at the bottom as the bike passes it
function drawGates(): void {
  const first = Math.floor(travelled / CHECKPOINT_M) + 1;
  gates.forEach((g, slot) => {
    const s = (first + slot) * CHECKPOINT_M;
    const z = s - travelled + BIKE_Z;
    if (z < NEAR || z > LOOP) {
      g.posts.forEach((p) => p.setAttribute('height', '0'));
      g.bar.setAttribute('points', '');
      return;
    }
    const c = roadCentre(s);
    const xl = c - ROAD_HALF;
    const xr = c + ROAD_HALF;
    const w = (GATE_POST_W * FOCAL) / z;
    const top = sy(z) - (GATE_H * FOCAL) / z;
    const postL = g.posts[0];
    const postR = g.posts[1];
    if (postL === undefined || postR === undefined) return;
    postL.setAttribute('x', (sx(xl, z) - w / 2).toFixed(1));
    postL.setAttribute('y', top.toFixed(1));
    postL.setAttribute('width', w.toFixed(1));
    postL.setAttribute('height', (sy(z) - top).toFixed(1));
    postR.setAttribute('x', (sx(xr, z) - w / 2).toFixed(1));
    postR.setAttribute('y', top.toFixed(1));
    postR.setAttribute('width', w.toFixed(1));
    postR.setAttribute('height', (sy(z) - top).toFixed(1));
    const barTop = sy(z) - (GATE_H * FOCAL) / z;
    const barBottom = sy(z) - (GATE_BAR_BOTTOM * FOCAL) / z;
    setPoly(g.bar, [
      [sx(xl, z), barTop],
      [sx(xr, z), barTop],
      [sx(xr, z), barBottom],
      [sx(xl, z), barBottom],
    ]);
  });
}

// The banner that flies in from the right, stays a moment, and flies out to the left
const checkpointFly: Keyframe[] = [
  { transform: 'translateX(100vw)', opacity: 0 },
  { transform: 'translateX(0)', opacity: 1, offset: 0.2 },
  { transform: 'translateX(0)', opacity: 1, offset: 0.7 },
  { transform: 'translateX(-100vw)', opacity: 0 },
];

function celebrateCheckpoint(k: number): void {
  checkpointEl.textContent = `Checkpoint ${k} · ${k * CHECKPOINT_M} m`;
  checkpointEl.getAnimations().forEach((a) => a.cancel());
  checkpointEl.animate(checkpointFly, { duration: 2400, easing: 'ease-in-out' });
}

// Perspective projection: x is metres across the world, z is metres ahead of the camera
const wrap = (v: number, m: number): number => ((v % m) + m) % m;
const sx = (x: number, z: number): number => W / 2 + ((x - camX) * FOCAL) / z;
const sy = (z: number): number => HORIZON + (CAM_H * FOCAL) / z;
// Distance along the road of the point z metres ahead of the camera
const roadS = (z: number): number => travelled - BIKE_Z + z;

function setPoly(el: Element, pts: [number, number][]): void {
  el.setAttribute('points', pts.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' '));
}

function drawRoad(): void {
  // Left and right edges of the road, sampled along its length so that the curve shows
  const left: [number, number][] = ROAD_Z.map((z) => [sx(roadCentre(roadS(z)) - ROAD_HALF, z), sy(z)]);
  const right: [number, number][] = ROAD_Z.map((z) => [sx(roadCentre(roadS(z)) + ROAD_HALF, z), sy(z)]);
  setPoly(roadEl, [...left, ...right.slice().reverse()]);
  setPoly(edgeL, left);
  setPoly(edgeR, right);

  // Dashes in the middle of the road, moving towards the camera as the bike goes on
  for (let i = 0; i < DASH_COUNT; i++) {
    const el = dashEls[i];
    if (el === undefined) continue;
    const z0 = wrap(i * DASH_PERIOD - travelled + BIKE_Z, LOOP);
    const a = Math.max(z0, NEAR);
    const b = Math.min(z0 + DASH_LEN, LOOP);
    if (b <= a) {
      el.setAttribute('points', '');
      continue;
    }
    const ca = roadCentre(roadS(a));
    const cb = roadCentre(roadS(b));
    setPoly(el, [
      [sx(ca - DASH_HALF_W, a), sy(a)],
      [sx(ca + DASH_HALF_W, a), sy(a)],
      [sx(cb + DASH_HALF_W, b), sy(b)],
      [sx(cb - DASH_HALF_W, b), sy(b)],
    ]);
  }

  // Posts on both sides of the road
  for (let i = 0; i < POST_COUNT * 2; i++) {
    const el = postEls[i];
    if (el === undefined) continue;
    const side = i < POST_COUNT ? -1 : 1;
    const j = i % POST_COUNT;
    const z = wrap(j * POST_PERIOD - travelled + BIKE_Z, POST_LOOP);
    if (z < NEAR) {
      el.setAttribute('height', '0');
      continue;
    }
    const x = roadCentre(roadS(z)) + side * POST_OFFSET;
    const w = (POST_HALF_W * 2 * FOCAL) / z;
    const top = sy(z) - (POST_H * FOCAL) / z;
    el.setAttribute('x', (sx(x, z) - w / 2).toFixed(1));
    el.setAttribute('y', top.toFixed(1));
    el.setAttribute('width', w.toFixed(1));
    el.setAttribute('height', (sy(z) - top).toFixed(1));
  }
}

// How deep the snow is: 0 at the start, 1 from SNOW_FULL_M on
const snowLevel = (): number => Math.min(1, travelled / SNOW_FULL_M);

// Mix two colours: t = 0 gives a, t = 1 gives b
function mix(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return (
    '#' +
    pa
      .map((v, i) => Math.round(v + ((pb[i] ?? v) - v) * t).toString(16).padStart(2, '0'))
      .join('')
  );
}

// The ground whitens as the snow builds up
function paintSnow(snow: number): void {
  roadEl.setAttribute('fill', mix('#42424a', '#eef3f7', snow * 0.8));
  grassEl.setAttribute('fill', mix('#7fbf4d', '#f4f8fb', snow * 0.85));
  hillsG.querySelector('path')?.setAttribute('fill', mix('#7fb88a', '#f4f8fb', snow * 0.8));
}

// Snowflakes falling down both sides of the scene
const FLAKE_D = 'M-3 0 L3 0 M0 -3 L0 3 M-2 -2 L2 2 M-2 2 L2 -2';
type Flake = { el: SVGPathElement; x0: number; y: number; v: number; phase: number };
const flakes: Flake[] = Array.from({ length: 160 }, () => {
  const el = document.createElementNS(NS, 'path');
  el.setAttribute('d', FLAKE_D);
  el.setAttribute('stroke', '#ffffff');
  el.setAttribute('stroke-width', '1.2');
  el.setAttribute('stroke-linecap', 'round');
  el.setAttribute('fill', 'none');
  el.setAttribute('opacity', '0.9');
  snowG.appendChild(el);
  // mostly at the sides, a few in the middle
  const side = Math.random() < 0.8;
  const x0 = side ? (Math.random() < 0.5 ? Math.random() * 190 : 710 + Math.random() * 190) : 190 + Math.random() * 520;
  return { el, x0, y: Math.random() * 360, v: 25 + Math.random() * 30, phase: Math.random() * Math.PI * 2 };
});

// The sleigh crosses the sky behind the hills, and the flakes fall
function animateWinter(now: number, dt: number): void {
  const t = now / 1000;
  const snow = snowLevel();
  paintSnow(snow);
  const visible = 70 + Math.round(snow * 90);
  for (const [i, f] of flakes.entries()) {
    f.el.setAttribute('opacity', i < visible ? '0.9' : '0');
    f.y += f.v * dt;
    if (f.y > 364) f.y = -6;
    const x = f.x0 + Math.sin(t * 1.2 + f.phase) * 10;
    f.el.setAttribute('transform', `translate(${x.toFixed(1)} ${f.y.toFixed(1)}) rotate(${((t * 40 + f.phase * 57) % 360).toFixed(0)})`);
  }
  const santaX = ((t * 37) % 1300) - 200;
  const santaY = 60 + Math.sin(t * 1.4) * 5;
  santaG.setAttribute('transform', `translate(${santaX.toFixed(1)} ${santaY.toFixed(1)}) scale(0.55)`);
}

function frame(now: number): void {
  const dt = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;

  // Speed: pedal strokes push, brake and drag slow down
  const braking = held.brakeKey || held.brakeButton;
  if (braking) speed -= BRAKE_DECEL * dt;
  speed -= (COAST_DECEL + DRAG * speed) * dt;
  speed = Math.min(MAX_SPEED, Math.max(0, speed));
  travelled += speed * dt;
  while (!fallen && travelled >= nextCheckpoint * CHECKPOINT_M) {
    celebrateCheckpoint(nextCheckpoint);
    nextCheckpoint++;
  }

  // Balance: the arrows tip the bike, a slow bike tips further by itself, a fast one rights itself
  const stability = Math.min(1, speed / STABLE_SPEED);
  if (fallen) {
    pedalRock = 0;
    lean = fallDir * Math.min(90, Math.abs(lean) + FALL_VIS_RATE * dt);
  } else {
    const input = (held.leanRight ? 1 : 0) - (held.leanLeft ? 1 : 0);
    // At a standstill the lean tips further by itself; at speed it holds where it was left
    // Deep snow: gravity pulls harder and gusts push the lean about
    const snowNow = snowLevel();
    const gust = snowNow * SNOW_GUST * Math.sin(now / 700);
    const leanRate = input * LEAN_RATE + FALL_GAIN * (1 + snowNow) * (1 - stability) * lean + gust;
    lean += leanRate * dt;
    if (Math.abs(lean) >= FALL_ANGLE) fall('lean', Math.sign(lean));
  }

  // Position on the road. Leaning steers across the road; the curve pushes the bike off its line
  // when it goes straight, so a bend has to be leaned into.
  if (!fallen) {
    const steer = STEER_GAIN * (speed / MAX_SPEED) * Math.tan(lean * DEG);
    bikeX += (steer - roadSlope(travelled) * speed) * dt;
    if (Math.abs(bikeX) >= EDGE) {
      fall('edge', Math.sign(bikeX));
    } else if (Math.abs(bikeX) >= WARN_EDGE) {
      showMessage('Uważaj, za blisko krawędzi!', now);
    }
  }
  camX = roadCentre(travelled) + bikeX;
  scene.dataset['lateral'] = bikeX.toFixed(2);
  statusEl.classList.toggle('fallen', fallen);

  drawRoad();
  drawGates();
  hillsG.setAttribute('transform', `translate(${(-camX * 14).toFixed(1)} 0)`);

  // The bike stays in front of the camera; it leans around its contact point with the road
  const bob = speed > 0.3 ? Math.sin(now / 160) * 1.2 : 0;
  pedalRock *= Math.exp(-dt * 10);
  rider.setAttribute(
    'transform',
    `translate(${W / 2} ${(340 + bob).toFixed(1)}) rotate(${(lean + pedalRock).toFixed(2)}) scale(0.95) translate(-120 -232)`,
  );

  const kmh = Math.round(speed * KMH_PER_MS);
  speedEl.textContent = `${kmh} km/h`;
  distEl.textContent = `${Math.floor(travelled)} m`;

  if (fallen) {
    setStatus(
      fallReason === 'edge'
        ? 'Wjechałeś za blisko krawędzi! Naciśnij Enter, żeby zacząć od nowa.'
        : 'Przewróciłeś się! Naciśnij Enter, żeby zacząć od nowa.',
    );
  } else if (now < messageUntil) {
    setStatus(message);
  } else if (Math.abs(lean) > 25) {
    setStatus('Rower się przechyla! Przechyl w drugą stronę.');
  } else if (braking && speed > 0) {
    setStatus('Hamujesz.');
  } else if (speed > 0.3 && held.leanRight) {
    setStatus('Skręcasz w prawo.');
  } else if (speed > 0.3 && held.leanLeft) {
    setStatus('Skręcasz w lewo.');
  } else if (speed > 0.3) {
    setStatus(speed >= MAX_SPEED ? 'Jedziesz z maksymalną prędkością!' : 'Jedziesz!');
  } else {
    setStatus(travelled > 0 ? `Stoisz. Następny: ${footName(nextFoot)}.` : `Zacznij od ${footGenitive(nextFoot)}.`);
  }

  animateWinter(now, dt);
  requestAnimationFrame(frame);
}

// Keyboard
const footOf = (code: string): Foot | null => {
  if (code === 'KeyA') return 'L';
  if (code === 'KeyD') return 'R';
  return null;
};

function resetAfterFall(): void {
  fallen = false;
  lean = INITIAL_LEAN;
  speed = 0;
  travelled = 0; // the current distance starts again; the best one is kept
  nextCheckpoint = 1;
  bikeX = 0;
  nextFoot = 'L';
  message = '';
  messageUntil = 0;
  updateNextFoot();
}

window.addEventListener('keydown', (e) => {
  const foot = footOf(e.code);
  if (foot !== null) {
    e.preventDefault();
    if (!e.repeat) stroke(foot, e.timeStamp);
  } else if (e.code === 'ArrowLeft') {
    e.preventDefault();
    held.leanLeft = true;
  } else if (e.code === 'ArrowRight') {
    e.preventDefault();
    held.leanRight = true;
  } else if (e.code === 'Space' || e.code === 'KeyS') {
    e.preventDefault();
    held.brakeKey = true;
  } else if (e.code === 'Enter' && fallen) {
    e.preventDefault();
    resetAfterFall();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft') held.leanLeft = false;
  if (e.code === 'ArrowRight') held.leanRight = false;
  if (e.code === 'Space' || e.code === 'KeyS') held.brakeKey = false;
});

window.addEventListener('blur', () => {
  held.leanLeft = false;
  held.leanRight = false;
  held.brakeKey = false;
  held.brakeButton = false;
});

// On-screen pedals: one press is one stroke, alternating sides
pedalButtons.L.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  stroke('L', e.timeStamp);
});
pedalButtons.R.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  stroke('R', e.timeStamp);
});

// On-screen brake: hold to keep braking
const brakeButton = $<HTMLElement>('#brake');
brakeButton.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  held.brakeButton = true;
});
const releaseBrake = (): void => {
  held.brakeButton = false;
};
brakeButton.addEventListener('pointerup', releaseBrake);
brakeButton.addEventListener('pointercancel', releaseBrake);
brakeButton.addEventListener('pointerleave', releaseBrake);

updateNextFoot();
renderBest();
requestAnimationFrame((now) => {
  lastFrame = now;
  requestAnimationFrame(frame);
});
