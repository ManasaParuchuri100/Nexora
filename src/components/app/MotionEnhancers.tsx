import { useEffect } from 'react';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------------------------------------------------------------------------------------
   Tab pill glide: one indicator per tab list, the same everywhere. Its front edge (the one in the
   direction of travel) arrives first and the back edge catches up, so the pill stretches as it moves.
   --------------------------------------------------------------------------------------------- */
const FRONT_MS = 300;
const BACK_MS = 720;
const FRONT_EASE = 'cubic-bezier(.22, 1, .36, 1)';
const BACK_EASE = 'cubic-bezier(.4, .1, .2, 1)';

interface GlideState { el: HTMLElement; left: number }
interface Placed { left: number; right: number; top: number; height: number; at: number }
/** Some tab lists are rebuilt when their tab is chosen (Content: Create, Schedule, Library live in different views).
 *  Remember where each list's indicator last was, so the new copy can glide from there. Keyed by the list's label. */
const lastPlaced = new Map<string, Placed>();
const glides = new WeakMap<HTMLElement, GlideState>();
const tracked = new Set<HTMLElement>();
/** Re-places the indicator when a tab changes size, for example when its count grows. */
let sizeWatcher: ResizeObserver | null = null;

const tabsOf = (list: HTMLElement) => Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]'));

function ensureGlide(list: HTMLElement): GlideState | null {
  let g = glides.get(list);
  if (tabsOf(list).length < 2) return g ?? null;
  if (!g || !list.contains(g.el)) {
    const el = document.createElement('span');
    el.setAttribute('aria-hidden', 'true');
    el.className = 'nx-glide';
    list.appendChild(el);
    g = { el, left: -1 };
    const prev = lastPlaced.get(list.getAttribute('aria-label') ?? '');
    if (prev && performance.now() - prev.at < 1500) {
      // Start where the previous copy of this list ended, without animating.
      Object.assign(el.style, { transition: 'none', left: `${prev.left}px`, right: `${prev.right}px`, top: `${prev.top}px`, height: `${prev.height}px`, opacity: '1' });
      g.left = prev.left;
      void el.offsetWidth;
    }
    glides.set(list, g);
    list.classList.add('nx-glide-host');
  }
  return g;
}

function placeGlide(list: HTMLElement) {
  const g = ensureGlide(list);
  if (!g) return;
  const all = tabsOf(list);
  all.forEach(t => sizeWatcher?.observe(t));
  const sel = all.find(t => t.getAttribute('aria-selected') === 'true');
  if (!sel || sel.offsetWidth === 0) { g.el.style.opacity = '0'; return; }

  const left = sel.offsetLeft;
  const right = list.clientWidth - (sel.offsetLeft + sel.offsetWidth);
  const first = g.left < 0;
  const movingRight = left > g.left;
  const edge = (front: boolean) => (front ? `${FRONT_MS}ms ${FRONT_EASE}` : `${BACK_MS}ms ${BACK_EASE}`);
  g.el.style.transition = first || reduced()
    ? 'none'
    : `left ${edge(!movingRight)}, right ${edge(movingRight)}, top ${FRONT_MS}ms ${FRONT_EASE}, height ${FRONT_MS}ms ${FRONT_EASE}, opacity .2s`;
  g.el.style.left = `${left}px`;
  g.el.style.right = `${right}px`;
  g.el.style.top = `${sel.offsetTop}px`;
  g.el.style.height = `${sel.offsetHeight}px`;
  g.el.style.opacity = '1';
  g.left = left;
  lastPlaced.set(list.getAttribute('aria-label') ?? '', { left, right, top: sel.offsetTop, height: sel.offsetHeight, at: performance.now() });
}

/* ---------------------------------------------------------------------------------------------
   Origin aware menus: a menu or popover grows from the control that opened it.
   --------------------------------------------------------------------------------------------- */
const MENU_SELECTOR = '[role="menu"], [role="listbox"], .nx-menu, .absolute.shadow-pop, .absolute.shadow-lg.border';
let lastTrigger: { el: Element; at: number } | null = null;

function growMenu(menu: HTMLElement) {
  if (reduced() || menu.classList.contains('pointer-events-none') || menu.dataset.nxGrown) return;
  if (!menu.querySelector('button, a, input, [role="option"], [role="menuitem"]')) return;
  const trigger = lastTrigger && performance.now() - lastTrigger.at < 1500 && document.contains(lastTrigger.el) ? lastTrigger.el : null;
  const m = menu.getBoundingClientRect();
  if (m.width === 0) return;
  let ox = m.width / 2, oy = 0;
  if (trigger) {
    const t = trigger.getBoundingClientRect();
    ox = t.left + t.width / 2 - m.left;
    oy = t.top + t.height / 2 - m.top;
  }
  ox = Math.max(-40, Math.min(m.width + 40, ox));
  oy = Math.max(-40, Math.min(m.height + 40, oy));
  menu.dataset.nxGrown = '1';
  menu.style.transformOrigin = `${ox.toFixed(0)}px ${oy.toFixed(0)}px`;
  menu.classList.add('nx-menu-in');
}

/** Mount once near the root. Adds the tab glide and the origin aware menu growth to the whole app. */
export default function MotionEnhancers() {
  useEffect(() => {
    let queued = false;
    const refreshGlides = () => {
      queued = false;
      document.querySelectorAll<HTMLElement>('[role="tablist"]').forEach(list => { tracked.add(list); placeGlide(list); });
      tracked.forEach(l => { if (!document.contains(l)) tracked.delete(l); });
    };
    const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(refreshGlides); } };
    sizeWatcher = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);

    const observer = new MutationObserver(records => {
      let glideDirty = false;
      for (const r of records) {
        if (r.type === 'attributes') { glideDirty = true; continue; }
        r.addedNodes.forEach(n => {
          if (!(n instanceof HTMLElement)) return;
          if (n.classList.contains('nx-glide')) return;
          glideDirty = true;
          if (n.matches(MENU_SELECTOR)) growMenu(n);
          n.querySelectorAll<HTMLElement>(MENU_SELECTOR).forEach(growMenu);
        });
      }
      if (glideDirty) schedule();
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected'] });

    const down = (e: Event) => {
      const t = (e.target as Element | null)?.closest('button, [role="button"], a, [aria-haspopup]');
      if (t) lastTrigger = { el: t, at: performance.now() };
    };
    const key = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && document.activeElement) lastTrigger = { el: document.activeElement, at: performance.now() };
    };
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('keydown', key, true);
    const onResize = () => schedule();
    window.addEventListener('resize', onResize);
    schedule();
    return () => {
      observer.disconnect();
      sizeWatcher?.disconnect();
      sizeWatcher = null;
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('keydown', key, true);
      window.removeEventListener('resize', onResize);
    };
  }, []);
  return null;
}
