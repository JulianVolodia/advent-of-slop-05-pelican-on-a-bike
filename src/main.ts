// Step 2.5 of "Pelican on a bike": a bike on a road. No pelican yet.
// The road scrolls past a bike that stays in place; the wheels turn with the distance covered.

const PX_PER_M = 14.5; // scene pixels per metre, so speed in km/h is physically consistent
const MAX_SPEED = (80 * PX_PER_M) / 3.6; // px per second, exactly 80 km/h on the speedometer
const PEDAL_ACCEL = 210; // px per second squared while pedalling
const BRAKE_DECEL = 420; // px per second squared while braking
const COAST_DECEL = 45; // px per second squared when nothing is pressed
const WHEEL_R = 34; // wheel radius in SVG units

const keys = { pedal: false, brake: false };

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

app.innerHTML = `
  <section class="ride" aria-label="Rower na drodze">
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
    <p class="status" id="status" role="status">Pedałuj, żeby ruszyć.</p>
  </div>

  <div class="controls">
    <button type="button" class="secondary" id="brake">Hamuj (←)</button>
    <button type="button" id="pedal">Pedałuj (→)</button>
  </div>
  <p class="hint">Strzałki ← i → albo klawisze A i D. Na telefonie przytrzymaj przyciski.</p>
`;

const $ = <T extends Element>(sel: string): T => {
  const el = app.querySelector<T>(sel);
  if (el === null) throw new Error(`Missing ${sel}`);
  return el;
};

const bikeWrap = $<HTMLElement>('#bike-wrap');
const rearSpokes = $<SVGGElement>('#rear-spokes');
const frontSpokes = $<SVGGElement>('#front-spokes');
const crank = $<SVGGElement>('#crank');
const lines = $<HTMLElement>('.lines');
const grass = $<HTMLElement>('.grass');
const hills = $<HTMLElement>('.hills');
const speedEl = $<HTMLElement>('#speed');
const distEl = $<HTMLElement>('#dist');
const statusEl = $<HTMLElement>('#status');

// Scene state
let speed = 0; // px per second
let travelled = 0; // px along the road
let lastFrame = performance.now();
let moving = false;
let lastStatus = '';

function setStatus(text: string): void {
  if (text !== lastStatus) {
    statusEl.textContent = text;
    lastStatus = text;
  }
}

function frame(now: number): void {
  const dt = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;

  if (keys.pedal) speed += PEDAL_ACCEL * dt;
  if (keys.brake) speed -= BRAKE_DECEL * dt;
  if (!keys.pedal && !keys.brake) speed -= COAST_DECEL * dt;
  speed = Math.min(MAX_SPEED, Math.max(0, speed));

  travelled += speed * dt;
  const deg = (travelled / WHEEL_R) * (180 / Math.PI);

  rearSpokes.setAttribute('transform', `rotate(${deg} 60 120)`);
  frontSpokes.setAttribute('transform', `rotate(${deg} 180 120)`);
  crank.setAttribute('transform', `rotate(${deg} 120 115)`);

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

  if (keys.pedal) setStatus(speed >= MAX_SPEED ? 'Jedziesz z maksymalną prędkością!' : 'Jedziesz!');
  else if (keys.brake && speed > 0) setStatus('Hamujesz.');
  else if (speed > 1) setStatus('Toczysz się.');
  else setStatus(travelled > 0 ? 'Stoisz. Pedałuj, żeby ruszyć.' : 'Pedałuj, żeby ruszyć.');

  requestAnimationFrame(frame);
}

// Keyboard
const pedalKeys = ['ArrowRight', 'KeyD'];
const brakeKeys = ['ArrowLeft', 'KeyA'];

window.addEventListener('keydown', (e) => {
  if (pedalKeys.includes(e.code)) {
    keys.pedal = true;
    e.preventDefault();
  } else if (brakeKeys.includes(e.code)) {
    keys.brake = true;
    e.preventDefault();
  }
});

window.addEventListener('keyup', (e) => {
  if (pedalKeys.includes(e.code)) keys.pedal = false;
  if (brakeKeys.includes(e.code)) keys.brake = false;
});

window.addEventListener('blur', () => {
  keys.pedal = false;
  keys.brake = false;
});

// Buttons, for touch and mouse: hold to keep pressing
function holdButton(btn: HTMLElement, key: 'pedal' | 'brake'): void {
  const down = (e: PointerEvent): void => {
    e.preventDefault();
    keys[key] = true;
  };
  const up = (): void => {
    keys[key] = false;
  };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('pointerleave', up);
}

holdButton($<HTMLElement>('#pedal'), 'pedal');
holdButton($<HTMLElement>('#brake'), 'brake');

requestAnimationFrame((now) => {
  lastFrame = now;
  requestAnimationFrame(frame);
});
