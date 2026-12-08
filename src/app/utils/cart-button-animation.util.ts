const CART_TARGET = '[data-cart-target]';
const CART_COUNT = '[data-cart-count]';
const DEFAULT_COLOR = '#4a7a1c';
const PRE_DRIVE = 470;
const DRIVE = 1100;
const RESET_AFTER = 1300;

const rand = (min: number, max: number): number =>
  min + Math.random() * (max - min);

function relativeRect(el: Element, base: Element) {
  const a = el.getBoundingClientRect();
  const o = base.getBoundingClientRect();

  return { x: a.left - o.left, y: a.top - o.top, h: a.height };
}

function particle(btn: HTMLElement, radius: string): HTMLSpanElement {
  const p = document.createElement('span');

  Object.assign(p.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    zIndex: '1',
    background: 'currentColor',
    borderRadius: radius,
    pointerEvents: 'none',
  });
  btn.appendChild(p);

  return p;
}

function streak(btn: HTMLElement, cart: HTMLElement): void {
  const c = relativeRect(cart, btn);
  const x = c.x + 2;
  const y = c.y + c.h * rand(0.3, 0.8);
  const dx = -rand(25, 55);
  const dy = rand(-14, 14);
  const angle = Math.atan2(dy, -dx) * -57.3;
  const p = particle(btn, '2px');

  p.style.width = `${rand(8, 18)}px`;
  p.style.height = '2.5px';
  p.animate(
    [
      {
        transform: `translate(${x}px,${y}px) rotate(${angle}deg) scaleX(1)`,
        opacity: 0.85,
      },
      {
        transform: `translate(${x + dx}px,${y + dy}px) rotate(${angle}deg) scaleX(.2)`,
        opacity: 0,
      },
    ],
    { duration: rand(380, 600), easing: 'cubic-bezier(.2,.7,.4,1)' },
  ).finished.then(() => p.remove());
}

function puff(btn: HTMLElement, cart: HTMLElement): void {
  const c = relativeRect(cart, btn);
  const size = rand(5, 9);
  const x = c.x + rand(0, 8);
  const y = c.y + c.h - size / 2;
  const p = particle(btn, '50%');

  p.style.width = p.style.height = `${size}px`;
  p.animate(
    [
      { transform: `translate(${x}px,${y}px) scale(.4)`, opacity: 0.45 },
      {
        transform: `translate(${x - rand(10, 26)}px,${y - rand(4, 14)}px) scale(2.2)`,
        opacity: 0,
      },
    ],
    { duration: rand(450, 700), easing: 'ease-out' },
  ).finished.then(() => p.remove());
}

function findHeaderCart(): HTMLElement | null {
  return (
    Array.from(document.querySelectorAll<HTMLElement>(CART_TARGET)).find(
      el => el.getBoundingClientRect().width > 0,
    ) ?? null
  );
}

function bumpHeader(target: HTMLElement | null): void {
  if (!target) return;

  target.animate(
    [
      { transform: 'rotate(0)' },
      { transform: 'rotate(-14deg)' },
      { transform: 'rotate(10deg)' },
      { transform: 'rotate(-6deg)' },
      { transform: 'rotate(3deg)' },
      { transform: 'rotate(0)' },
    ],
    { duration: 500, easing: 'ease' },
  );
  target
    .closest('a, button')
    ?.querySelector<HTMLElement>(CART_COUNT)
    ?.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.6)' },
        { transform: 'scale(1)' },
      ],
      { duration: 400, easing: 'ease' },
    );
}

function flyToHeader(btn: HTMLElement, color: string): void {
  const target = findHeaderCart();

  if (!target) return;

  const a = btn.getBoundingClientRect();
  const h = target.getBoundingClientRect();
  const x0 = a.right - 30;
  const y0 = a.top + a.height / 2 - 6;
  const x1 = h.left + h.width / 2 - 6;
  const y1 = h.top + h.height / 2 - 6;
  const flyer = document.createElement('span');

  Object.assign(flyer.style, {
    position: 'fixed',
    left: '0',
    top: '0',
    zIndex: '9999',
    width: '12px',
    height: '12px',
    borderRadius: '50%',
    background: color,
    boxShadow: 'inset 0 0 0 3px rgba(0, 0, 0, 0.28)',
    pointerEvents: 'none',
  });
  document.body.appendChild(flyer);
  flyer
    .animate(
      [
        { transform: `translate(${x0}px,${y0}px) scale(.6)`, opacity: 0 },
        {
          transform: `translate(${(x0 + x1) / 2 + 20}px,${Math.min(y0, y1) - 40}px) scale(1.2)`,
          opacity: 1,
          offset: 0.5,
        },
        { transform: `translate(${x1}px,${y1}px) scale(.5)`, opacity: 0.9 },
      ],
      { duration: 600, easing: 'cubic-bezier(.4,0,.6,1)' },
    )
    .finished.then(() => {
      flyer.remove();
      bumpHeader(target);
    });
}

export function playCartAnimation(
  btn: HTMLElement,
  color: string = DEFAULT_COLOR,
): Promise<void> {
  const cart = btn.querySelector<HTMLElement>('.cart-btn__cart');
  const body = btn.querySelector<HTMLElement>('.cart-btn__body');
  const spool = btn.querySelector<HTMLElement>('.cart-btn__spool');
  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches;

  return new Promise(resolve => {
    if (reduceMotion || !cart || !body) {
      btn.classList.add('is-ok');
      bumpHeader(findHeaderCart());
      setTimeout(() => {
        btn.classList.remove('is-ok');
        resolve();
      }, RESET_AFTER);

      return;
    }

    btn.style.setProperty('--cart-distance', `${btn.offsetWidth + 40}px`);
    btn.classList.add('is-press');

    spool?.animate(
      [
        { transform: 'translateY(-34px)', opacity: 0 },
        { transform: 'translateY(-34px)', opacity: 1, offset: 0.2 },
        { transform: 'translateY(0)', opacity: 1 },
      ],
      { duration: 300, easing: 'cubic-bezier(.5,0,1,1)', fill: 'forwards' },
    );

    setTimeout(() => {
      btn.classList.remove('is-press');
      body.animate(
        [
          { transform: 'translateY(0)' },
          { transform: 'translateY(3px) scaleY(.88)' },
          { transform: 'translateY(0)' },
        ],
        { duration: 160 },
      );
    }, 300);

    setTimeout(() => {
      btn.classList.add('is-go');
      setTimeout(() => {
        for (let i = 0; i < 5; i++) puff(btn, cart);
      }, 200);

      const start = performance.now();
      let last = 0;
      const loop = (t: number): void => {
        const progress = (t - start) / DRIVE;

        if (progress > 0.3 && progress < 0.95 && t - last > 30) {
          last = t;
          streak(btn, cart);
          if (Math.random() < 0.6) streak(btn, cart);
          if (Math.random() < 0.25) puff(btn, cart);
        }

        if (progress < 1) requestAnimationFrame(loop);
      };

      requestAnimationFrame(loop);

      setTimeout(() => {
        btn.classList.add('is-ok');
        flyToHeader(btn, color);
      }, DRIVE - 40);
    }, PRE_DRIVE);

    setTimeout(
      () => {
        spool?.getAnimations().forEach(a => a.cancel());
        btn.classList.remove('is-go', 'is-ok');
        resolve();
      },
      PRE_DRIVE + DRIVE + RESET_AFTER,
    );
  });
}
