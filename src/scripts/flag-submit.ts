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
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.scale(dpr, dpr);

  const pieces = Array.from({ length: 90 }, () => ({
    x: w * (0.15 + Math.random() * 0.7),
    y: h * 0.35 + (Math.random() - 0.5) * 40,
    vx: (Math.random() - 0.5) * 7,
    vy: -6 - Math.random() * 7,
    size: 5 + Math.random() * 5,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    color: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0],
  }));

  const start = performance.now();
  const DURATION = 1500;
  const tick = (now: number): void => {
    const t = now - start;
    ctx.clearRect(0, 0, w, h);
    const fade = Math.max(0, 1 - t / DURATION);
    for (const p of pieces) {
      p.vy += 0.22; // gravity
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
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
