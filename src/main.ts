// Step 3 of "Pelican on a bike": pedal with A and D in turn, lean the pelican with the arrows.
// The road scrolls past a bike that stays in place; the wheels turn with the distance covered.

const PX_PER_M = 14.5; // scene pixels per metre, so speed in km/h is physically consistent
const MAX_SPEED = (80 * PX_PER_M) / 3.6; // px per second, exactly 80 km/h on the speedometer
const STROKE_PUSH = 30; // px per second added by one correct pedal stroke: four a second reaches the top speed
const BRAKE_DECEL = 420; // px per second squared while braking
const COAST_DECEL = 25; // px per second squared when rolling
const DRAG = 0.25; // per second, times the speed: air and rolling resistance
const WHEEL_R = 34; // wheel radius in SVG units
const MAX_LEAN = 25; // degrees the pelican can lean forward or back
const LEAN_SPEED = 90; // degrees per second while leaning
const MESSAGE_MS = 900; // how long a message such as "wrong foot" stays on the status line

type Foot = 'L' | 'R';

const held = { leanLeft: false, leanRight: false, brakeKey: false, brakeButton: false };
let nextFoot: Foot = 'L';

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

app.innerHTML = `
  <section class="ride" aria-label="Pelikan na rowerze">
    <div class="sky"></div>
    <div class="hills"></div>
    <div class="grass"></div>
    <div class="road"><div class="lines"></div></div>
    <div class="bike-wrap" id="bike-wrap">
      <svg class="bike" viewBox="0 -44 240 204" aria-hidden="true">
        <g class="frame" fill="none" stroke="#b8232f" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
          <path d="M60 120 L95 62" />
          <path d="M95 62 L120 115" />
          <path d="M95 62 L165 62" />
          <path d="M120 115 L165 62" />
          <path d="M165 62 L180 120" />
          <path d="M60 120 L120 115" />
          <path d="M165 62 L172 46 L188 46" />
          <path d="M84 56 L106 56" stroke="#2b2b30" />
        </g>
        <g fill="none" stroke="#1f1f24" stroke-width="7">
          <circle cx="60" cy="120" r="${WHEEL_R}" />
          <circle cx="180" cy="120" r="${WHEEL_R}" />
        </g>
        <g id="rear-spokes" stroke="#8a8f98" stroke-width="1.6">
          <path d="M26 120 L94 120" /><path d="M36 92 L84 148" /><path d="M36 148 L84 92" />
        </g>
        <g id="front-spokes" stroke="#8a8f98" stroke-width="1.6">
          <path d="M146 120 L214 120" /><path d="M156 92 L204 148" /><path d="M156 148 L204 92" />
        </g>
        <circle cx="60" cy="120" r="4" fill="#2b2b30" />
        <circle cx="180" cy="120" r="4" fill="#2b2b30" />
        <g id="crank" stroke="#2b2b30" stroke-width="4" stroke-linecap="round">
          <path d="M120 115 L120 136" />
          <path d="M110 136 L130 136" />
        </g>
        <circle cx="120" cy="115" r="5" fill="#2b2b30" />
        <g id="pelican" stroke-linejoin="round">
          <path d="M74 30 L50 18 L56 38 Z" fill="#c9ccd0" stroke="#9aa0a8" stroke-width="1.2" />
          <path d="M122 32 Q128 14 134 -2 L146 -2 Q142 18 138 36 Z" fill="#f4f4f0" stroke="#9aa0a8" stroke-width="1.5" />
          <ellipse cx="100" cy="36" rx="30" ry="17" fill="#f4f4f0" stroke="#9aa0a8" stroke-width="1.5" />
          <path d="M84 30 Q104 6 126 26 Q106 42 84 30 Z" fill="#d6dadf" stroke="#9aa0a8" stroke-width="1.2" />
          <circle cx="142" cy="-6" r="11" fill="#f4f4f0" stroke="#9aa0a8" stroke-width="1.5" />
          <path d="M150 -10 Q186 -6 210 8 Q186 10 152 6 Z" fill="#f29b38" stroke="#b5651d" stroke-width="1.2" />
          <path d="M152 6 Q180 22 172 34 Q160 20 150 12 Z" fill="#f7c15a" stroke="#b5651d" stroke-width="1.2" />
          <circle cx="146" cy="-8" r="2.4" fill="#111" />
          <path d="M122 36 L168 46" stroke="#f4f4f0" stroke-width="5" stroke-linecap="round" />
          <path d="M122 36 L168 46" stroke="#9aa0a8" stroke-width="0.8" stroke-linecap="round" />
        </g>
      </svg>
    </div>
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
  <p class="hint">Pedałuj naprzemiennie A i D. Strzałki ← → przechylają pelikana. Spacja albo S hamuje.
    Na telefonie dotknij pedałów na zmianę i przytrzymaj „Hamuj”.</p>
`;

const $ = <T extends Element>(sel: string): T => {
  const el = app.querySelector<T>(sel);
  if (el === null) throw new Error(`Missing ${sel}`);
  return el;
};

const bikeWrap = $<HTMLElement>('#bike-wrap');
const pelican = $<SVGGElement>('#pelican');
const rearSpokes = $<SVGGElement>('#rear-spokes');
const frontSpokes = $<SVGGElement>('#front-spokes');
const crank = $<SVGGElement>('#crank');
const lines = $<HTMLElement>('.lines');
const grass = $<HTMLElement>('.grass');
const hills = $<HTMLElement>('.hills');
const speedEl = $<HTMLElement>('#speed');
const distEl = $<HTMLElement>('#dist');
const statusEl = $<HTMLElement>('#status');
const pedalButtons: Record<Foot, HTMLElement> = { L: $('#pedal-l'), R: $('#pedal-r') };

// Scene state
let speed = 0; // px per second
let travelled = 0; // px along the road
let lean = 0; // degrees, positive leans forward (towards the handlebars)
let lastFrame = performance.now();
let moving = false;
let lastStatus = '';
let message = '';
let messageUntil = 0;

function setStatus(text: string): void {
  if (text !== lastStatus) {
    statusEl.textContent = text;
    lastStatus = text;
  }
}

// "Next pedal: left (A)" in the nominative, and "from the left pedal (A)" in the genitive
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
  if (foot !== nextFoot) {
    showMessage(`Nie ten pedał. Teraz ${footName(nextFoot)}.`, now);
    return;
  }
  speed = Math.min(MAX_SPEED, speed + STROKE_PUSH);
  nextFoot = foot === 'L' ? 'R' : 'L';
  updateNextFoot();
}

function frame(now: number): void {
  const dt = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;

  const braking = held.brakeKey || held.brakeButton;
  if (braking) speed -= BRAKE_DECEL * dt;
  speed -= (COAST_DECEL + DRAG * speed) * dt;
  speed = Math.min(MAX_SPEED, Math.max(0, speed));

  travelled += speed * dt;
  const deg = (travelled / WHEEL_R) * (180 / Math.PI);

  rearSpokes.setAttribute('transform', `rotate(${deg} 60 120)`);
  frontSpokes.setAttribute('transform', `rotate(${deg} 180 120)`);
  crank.setAttribute('transform', `rotate(${deg} 120 115)`);

  // Lean: move towards the target while an arrow is held, spring back to upright otherwise
  const leanTarget = ((held.leanRight ? 1 : 0) - (held.leanLeft ? 1 : 0)) * MAX_LEAN;
  const step = LEAN_SPEED * dt;
  lean += Math.max(-step, Math.min(step, leanTarget - lean));
  pelican.setAttribute('transform', `rotate(${lean} 100 50)`);

  lines.style.backgroundPositionX = `${-(travelled % 80)}px`;
  grass.style.backgroundPositionX = `${-(travelled % 150)}px`;
  hills.style.backgroundPositionX = `${-((travelled * 0.25) % 320)}px`;

  const kmh = Math.round((speed * 3.6) / PX_PER_M);
  speedEl.textContent = `${kmh} km/h`;
  distEl.textContent = `${Math.floor(travelled / PX_PER_M)} m`;

  const isMoving = speed > 1;
  if (isMoving !== moving) {
    moving = isMoving;
    bikeWrap.classList.toggle('moving', moving);
  }

  if (now < messageUntil) {
    setStatus(message);
  } else if (braking && speed > 0) {
    setStatus('Hamujesz.');
  } else if (speed > 1) {
    setStatus(speed >= MAX_SPEED ? 'Jedziesz z maksymalną prędkością!' : 'Jedziesz!');
  } else {
    setStatus(travelled > 0 ? `Stoisz. Następny: ${footName(nextFoot)}.` : `Zacznij od ${footGenitive(nextFoot)}.`);
  }

  requestAnimationFrame(frame);
}

// Keyboard
const isFootKey = (code: string): boolean => code === 'KeyA' || code === 'KeyD';
const footOf = (code: string): Foot => (code === 'KeyA' ? 'L' : 'R');

window.addEventListener('keydown', (e) => {
  if (isFootKey(e.code)) {
    e.preventDefault();
    if (!e.repeat) stroke(footOf(e.code), e.timeStamp);
  } else if (e.code === 'ArrowLeft') {
    e.preventDefault();
    held.leanLeft = true;
  } else if (e.code === 'ArrowRight') {
    e.preventDefault();
    held.leanRight = true;
  } else if (e.code === 'Space' || e.code === 'KeyS') {
    e.preventDefault();
    held.brakeKey = true;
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
requestAnimationFrame((now) => {
  lastFrame = now;
  requestAnimationFrame(frame);
});
