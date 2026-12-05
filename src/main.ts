// Step 4 of "Pelican on a bike": a chase camera behind the pelican. Lean left and right with the arrows;
// leaning while moving steers the bike across the road. Pedal with A and D in turn, brake with Space or S.

const DEG = Math.PI / 180;
const KMH_PER_MS = 3.6;

// Speeds are in metres per second, distances in metres
const MAX_SPEED = 80 / KMH_PER_MS; // exactly 80 km/h on the speedometer
const STROKE_PUSH = 2.1; // m/s added by one correct pedal stroke: four a second reaches the top speed
const BRAKE_DECEL = 29; // m/s² while braking
const COAST_DECEL = 1.7; // m/s² when rolling
const DRAG = 0.25; // per second, times the speed: air and rolling resistance

// Balance: arrows tip the bike at LEAN_RATE; when slow, the bike tips further by itself (FALL_GAIN);
// at speed it rights itself (RIGHT_GAIN). Past FALL_ANGLE it falls.
const LEAN_RATE = 90; // degrees per second while an arrow is held
const FALL_GAIN = 0.6; // per second, times the lean, at a standstill
const RIGHT_GAIN = 4; // per second, times the lean, at full stability
const STABLE_SPEED = 9; // m/s (about 32 km/h) at which the bike is fully stable
const FALL_ANGLE = 40; // degrees past which the bike falls over
const FALL_VIS_RATE = 150; // degrees per second, how fast the fallen bike turns onto its side

// Steering
const STEER_GAIN = 2.2; // m/s sideways at full speed and a 45 degree lean, scaled by tan(lean)
const ROAD_HALF = 2.2; // half the width of the road, in metres
const EDGE = ROAD_HALF - 0.6; // the bike can go this far from the middle, then it hits the edge

// Camera and perspective
const W = 900;
const HORIZON = 150; // y of the horizon in the scene
const FOCAL = 420; // scene pixels at 1 metre
const CAM_H = 1.3; // camera height, metres
const BIKE_Z = 3; // distance from the camera to the bike, metres
const NEAR = 2.5; // nearest road point drawn, metres
const LOOP = 60; // the dashes repeat every 60 metres; the road is drawn out to this distance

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

const MESSAGE_MS = 900; // how long a message such as "wrong foot" stays on the status line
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
      <rect x="0" y="${HORIZON}" width="${W}" height="${360 - HORIZON}" fill="#7fbf4d" />
      <polygon id="road" fill="#42424a" />
      <polyline id="edge-l" fill="none" stroke="#e9e4d6" stroke-width="4" />
      <polyline id="edge-r" fill="none" stroke="#e9e4d6" stroke-width="4" />
      <g id="dashes" fill="#f4f4ee"></g>
      <g id="posts" fill="#7a5a2a"></g>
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
  <p class="hint">Pedałuj naprzemiennie A i D. Strzałki ← → przechylają rower, żeby się nie przewrócił; w ruchu skręca na drodze. Enter po upadku.
    Spacja albo S hamuje. Na telefonie dotknij pedałów na zmianę i przytrzymaj „Hamuj”.</p>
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
const hillsG = $<SVGGElement>('#hills');
const rider = $<SVGGElement>('#rider');
const speedEl = $<HTMLElement>('#speed');
const distEl = $<HTMLElement>('#dist');
const statusEl = $<HTMLElement>('#status');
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
let lean = 0; // degrees, positive leans right
let fallen = false;
let fallDir = 1;
let bikeX = 0; // metres from the middle of the road, positive is right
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

// One pedal stroke: it counts only when it is the foot whose turn it is
function stroke(foot: Foot, now: number): void {
  if (fallen) return;
  if (foot !== nextFoot) {
    showMessage(`Nie ten pedał. Teraz ${footName(nextFoot)}.`, now);
    return;
  }
  speed = Math.min(MAX_SPEED, speed + STROKE_PUSH);
  nextFoot = foot === 'L' ? 'R' : 'L';
  updateNextFoot();
}

// Perspective projection: x is metres from the middle of the road, z is metres ahead of the camera
const wrap = (v: number, m: number): number => ((v % m) + m) % m;
const sx = (x: number, z: number): number => W / 2 + ((x - bikeX) * FOCAL) / z;
const sy = (z: number): number => HORIZON + (CAM_H * FOCAL) / z;

function setPoly(el: Element, pts: [number, number][]): void {
  el.setAttribute('points', pts.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' '));
}

function drawRoad(): void {
  setPoly(roadEl, [
    [sx(-ROAD_HALF, NEAR), sy(NEAR)],
    [sx(ROAD_HALF, NEAR), sy(NEAR)],
    [sx(ROAD_HALF, LOOP), sy(LOOP)],
    [sx(-ROAD_HALF, LOOP), sy(LOOP)],
  ]);
  setPoly(edgeL, [
    [sx(-ROAD_HALF, NEAR), sy(NEAR)],
    [sx(-ROAD_HALF, LOOP), sy(LOOP)],
  ]);
  setPoly(edgeR, [
    [sx(ROAD_HALF, NEAR), sy(NEAR)],
    [sx(ROAD_HALF, LOOP), sy(LOOP)],
  ]);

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
    setPoly(el, [
      [sx(-DASH_HALF_W, a), sy(a)],
      [sx(DASH_HALF_W, a), sy(a)],
      [sx(DASH_HALF_W, b), sy(b)],
      [sx(-DASH_HALF_W, b), sy(b)],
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
    const w = (POST_HALF_W * 2 * FOCAL) / z;
    const top = sy(z) - (POST_H * FOCAL) / z;
    el.setAttribute('x', (sx(side * POST_OFFSET, z) - w / 2).toFixed(1));
    el.setAttribute('y', top.toFixed(1));
    el.setAttribute('width', w.toFixed(1));
    el.setAttribute('height', (sy(z) - top).toFixed(1));
  }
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

  // Balance: the arrows tip the bike, a slow bike tips further by itself, a fast one rights itself
  const stability = Math.min(1, speed / STABLE_SPEED);
  if (fallen) {
    lean = fallDir * Math.min(90, Math.abs(lean) + FALL_VIS_RATE * dt);
  } else {
    const input = (held.leanRight ? 1 : 0) - (held.leanLeft ? 1 : 0);
    const leanRate = input * LEAN_RATE + (FALL_GAIN * (1 - stability) - RIGHT_GAIN * stability) * lean;
    lean += leanRate * dt;
    if (Math.abs(lean) >= FALL_ANGLE) {
      fallen = true;
      fallDir = Math.sign(lean);
      speed = 0;
    }
  }
  statusEl.classList.toggle('fallen', fallen);

  // Steering: a lean at speed moves the bike sideways across the road
  const steer = STEER_GAIN * (speed / MAX_SPEED) * Math.tan(lean * DEG);
  let nextX = bikeX + steer * dt;
  const hitEdge = Math.abs(nextX) > EDGE && Math.sign(nextX) === Math.sign(steer);
  if (hitEdge) {
    nextX = Math.sign(nextX) * EDGE;
    speed *= 1 - 0.8 * dt;
    showMessage('Uważaj, krawędź drogi!', now);
  }
  bikeX = nextX;
  scene.dataset['lateral'] = bikeX.toFixed(2);

  drawRoad();
  hillsG.setAttribute('transform', `translate(${(-bikeX * 14).toFixed(1)} 0)`);

  // The bike stays in front of the camera; it leans around its contact point with the road
  const bob = speed > 0.3 ? Math.sin(now / 160) * 1.2 : 0;
  rider.setAttribute(
    'transform',
    `translate(${W / 2} ${(340 + bob).toFixed(1)}) rotate(${lean.toFixed(2)}) scale(0.95) translate(-120 -232)`,
  );

  const kmh = Math.round(speed * KMH_PER_MS);
  speedEl.textContent = `${kmh} km/h`;
  distEl.textContent = `${Math.floor(travelled)} m`;

  if (fallen) {
    setStatus('Przewróciłeś się! Naciśnij Enter, żeby zacząć od nowa.');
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

  requestAnimationFrame(frame);
}

// Keyboard
const footOf = (code: string): Foot | null => {
  if (code === 'KeyA') return 'L';
  if (code === 'KeyD') return 'R';
  return null;
};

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

function resetAfterFall(): void {
  fallen = false;
  lean = 0;
  speed = 0;
  bikeX = 0;
  nextFoot = 'L';
  message = '';
  messageUntil = 0;
  updateNextFoot();
}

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
requestAnimationFrame((now) => {
  lastFrame = now;
  requestAnimationFrame(frame);
});
