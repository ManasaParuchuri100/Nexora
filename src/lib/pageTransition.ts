import { flushSync } from 'react-dom';

/**
 * Page to page transition.
 *
 * - The page area cross fades while the sidebar and top bar stay put (they are separate transition groups).
 * - When the person pressed a text link to get here, that link morphs into the new page's heading.
 * - New content rises in a short stagger (see .nx-nav-enter in index.css).
 * Browsers without the View Transitions API, and people who prefer reduced motion, get the stagger or nothing at all.
 */

type ViewTransition = { finished: Promise<void> };
type DocWithVT = Document & { startViewTransition?: (update: () => void | Promise<void>) => ViewTransition };

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let trigger: { el: Element; at: number } | null = null;
let active = false;

if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', e => {
    const el = (e.target as Element | null)?.closest('button, a, [role="button"]');
    if (el) trigger = { el, at: performance.now() };
  }, true);
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && document.activeElement) trigger = { el: document.activeElement, at: performance.now() };
  }, true);
}

/** True while a transition is updating the page, so callers can scroll without animating. */
export const isViewTransitioning = () => active;

const setName = (el: Element | null, name: string | null) => {
  if (!el) return;
  if (name) (el as HTMLElement).style.setProperty('view-transition-name', name);
  else (el as HTMLElement).style.removeProperty('view-transition-name');
};

function markEntering() {
  const main = document.querySelector('main');
  if (!main) return;
  main.classList.remove('nx-nav-enter');
  void (main as HTMLElement).offsetWidth;
  main.classList.add('nx-nav-enter');
  window.setTimeout(() => main.classList.remove('nx-nav-enter'), 1100);
}

/** Run a navigation `update` (React state changes) inside the page transition. */
export function transitionPage(update: () => void) {
  const doc = document as DocWithVT;
  if (reduced()) { update(); return; }
  if (!doc.startViewTransition || active) { markEntering(); update(); return; }

  // Only a text link morphs into the heading. Buttons and sidebar items just cross fade.
  const recent = trigger && performance.now() - trigger.at < 1500 && document.contains(trigger.el) ? trigger.el : null;
  const source = recent?.closest('.nx-link, .nx-inline-link, [data-morph]') ?? null;

  const chrome: Array<[Element | null, string]> = [
    [document.querySelector('aside'), 'nx-sidebar'],
    [document.querySelector('header'), 'nx-topbar'],
    [document.querySelector('main'), 'nx-main'],
  ];
  chrome.forEach(([el, name]) => setName(el, name));
  setName(source, 'nx-morph');

  let heading: Element | null = null;
  active = true;
  const t = doc.startViewTransition(() => {
    markEntering();
    flushSync(update);
    // The elements may have been replaced, so look them up again.
    setName(document.querySelector('aside'), 'nx-sidebar');
    setName(document.querySelector('header'), 'nx-topbar');
    setName(document.querySelector('main'), 'nx-main');
    if (source) {
      setName(source, null);
      heading = document.querySelector('main h1');
      setName(heading, 'nx-morph');
    }
    active = false;
  });

  const cleanup = () => {
    active = false;
    ['aside', 'header', 'main'].forEach(s => setName(document.querySelector(s), null));
    setName(source, null);
    setName(heading ?? document.querySelector('main h1'), null);
  };
  t.finished.then(cleanup, cleanup);
}
