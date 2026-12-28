import { useEffect } from 'react';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------------------------------------------------------------------------------------
   Tab pill glide: one indicator per tab list. Its front edge moves first and the back edge
   catches up, so it stretches as it travels.
   --------------------------------------------------------------------------------------------- */
interface GlideState { el: HTMLElement; mode: 'pill' | 'line'; left: number; right: number }
const glides = new WeakMap<HTMLElement, GlideState>();
const tracked = new Set<HTMLElement>();

function ensureGlide(list: HTMLElement): GlideState | null {
  let g = glides.get(list);
  const tabs = Array.from(list.querySelectorAll<HTMLElement>(':scope > [role="tab"]'));
  if (tabs.length < 2) return g ?? null;
  const mode: 'pill' | 'line' = tabs.some(t => t.classList.contains('nx-tab')) ? 'pill' : 'line';
  if (!g || !list.contains(g.el)) {
    const el = document.createElement('span');
    el.setAttribute('aria-hidden', 'true');
    el.className = `nx-glide nx-glide-${mode}`;
    list.appendChild(el);
    g = { el, mode, left: -1, right: -1 };
    glides.set(list, g);
    list.classList.add('nx-glide-host');
    list.dataset.glide = mode;
  }
  return g;
}

function placeGlide(list: HTMLElement) {
  const g = ensureGlide(list);
  if (!g) return;
  const tabs = Array.from(list.querySelectorAll<HTMLElement>(':scope > [role="tab"]'));
  const sel = tabs.find(t => t.getAttribute('aria-selected') === 'true');
  if (!sel || sel.offsetWidth === 0) { g.el.style.opacity = '0'; return; }

  // The built in active styling is replaced by the moving indicator.
  tabs.forEach(t => {
    if (g.mode === 'line') t.style.setProperty('border-bottom-color', 'transparent', 'important');
    else { t.style.setProperty('background-color', 'transparent', 'important'); t.style.setProperty('box-shadow', 'none', 'important'); }
  });

  const left = sel.offsetLeft;
  const right = list.clientWidth - (sel.offsetLeft + sel.offsetWidth);
  const top = g.mode === 'line' ? sel.offsetTop + sel.offsetHeight - 2 : sel.offsetTop;
  const height = g.mode === 'line' ? 2 : sel.offsetHeight;
  const first = g.left < 0;
  const movingRight = left > g.left;
  const quick = '180ms';
  const slow = '340ms';
  // Front edge (the one in the direction of travel) uses the short duration.
  g.el.style.transitionDuration = first || reduced() ? '0ms' : movingRight ? `${slow}, ${quick}, 220ms, 220ms` : `${quick}, ${slow}, 220ms, 220ms`;
  g.el.style.left = `${left}px`;
  g.el.style.right = `${right}px`;
  g.el.style.top = `${top}px`;
  g.el.style.height = `${height}px`;
  g.el.style.opacity = '1';
  g.left = left; g.right = right;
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
      document.removeEventListener('pointerdown', down, true);
      document.removeEventListener('keydown', key, true);
      window.removeEventListener('resize', onResize);
    };
  }, []);
  return null;
}
