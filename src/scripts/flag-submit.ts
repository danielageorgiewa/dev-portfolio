// Progressive enhancement for the "submit the flag" box (components/blog/FlagSubmit.astro).
// The guess is hashed in the browser and compared to the SHA-256 the page carries; nothing is
// sent anywhere and nothing is stored. The guess is only ever read as a string and written to
// the status line with textContent, so there is no injection surface. Without this script the
// box still reads fine and the form submits nowhere.

const CONFETTI_COLORS = ['#b3202a', '#2f8f5b', '#e0675c', '#bfa77a', '#f2f0ed'];

async function sha256Hex(value: string): Promise<string | null> {
  if (!globalThis.crypto?.subtle) return null;
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function burst(canvas: HTMLCanvasElement): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.scale(dpr, dpr);

  // Full-screen snowfall of confetti: pieces stream in from above the top edge, staggered by a
  // start delay so it keeps falling for a few seconds rather than popping all at once.
  const EMIT = 2600; // how long new pieces keep appearing (ms)
  const FALL = 2600; // longest a piece stays on screen after it appears (ms)
  const DURATION = EMIT + FALL;
  const pieces = Array.from({ length: 320 }, () => ({
    x: Math.random() * w,
    y: -20 - Math.random() * h * 0.5,
    vx: (Math.random() - 0.5) * 1.4,
    vy: 2.6 + Math.random() * 3.8,
    size: 7 + Math.random() * 8,
    rot: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 0.24,
    sway: 0.4 + Math.random() * 1.1,
    phase: Math.random() * Math.PI * 2,
    delay: Math.random() * EMIT,
    color: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0],
  }));

  const start = performance.now();
  let last = start;
  const tick = (now: number): void => {
    const dt = Math.min((now - last) / 16.67, 2.5); // frames elapsed, capped
    last = now;
    const t = now - start;
    ctx.clearRect(0, 0, w, h);
    const fade = t > DURATION - 700 ? Math.max(0, (DURATION - t) / 700) : 1;
    for (const p of pieces) {
      if (t < p.delay) continue;
      p.x += (p.vx + Math.sin((t - p.delay) / 220 + p.phase) * p.sway) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      if (p.y - p.size > h) continue;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.55);
      ctx.restore();
    }
    if (t < DURATION) requestAnimationFrame(tick);
    else ctx.clearRect(0, 0, w, h);
  };
  requestAnimationFrame(tick);
}

function wire(box: HTMLElement): void {
  const form = box.querySelector<HTMLFormElement>('[data-flag-form]');
  const input = box.querySelector<HTMLInputElement>('[data-flag-input]');
  const status = box.querySelector<HTMLElement>('[data-flag-status]');
  const canvas = box.querySelector<HTMLCanvasElement>('[data-flag-confetti]');
  const targets = new Set((box.dataset.sha256 ?? '').toLowerCase().split(/\s+/).filter(Boolean));
  if (!form || !input || !status || targets.size === 0) return;

  const setState = (state: 'solved' | 'wrong' | 'none', message = ''): void => {
    box.classList.toggle('is-solved', state === 'solved');
    box.classList.toggle('is-wrong', state === 'wrong');
    status.textContent = message;
  };

  // A new keystroke clears a previous "wrong", so the message tracks the current guess.
  input.addEventListener('input', () => {
    if (box.classList.contains('is-wrong')) setState('none');
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const guess = input.value.trim();
    if (!guess) return;
    const hex = await sha256Hex(guess);
    if (hex === null) return; // no SubtleCrypto (insecure context): leave the box untouched
    if (targets.has(hex)) {
      setState('solved', box.dataset.success ?? '');
      if (canvas) burst(canvas);
    } else {
      setState('wrong', box.dataset.wrong ?? '');
    }
  });
}

export function initFlagSubmit(): void {
  for (const box of document.querySelectorAll<HTMLElement>('[data-flag-box]')) wire(box);
}
