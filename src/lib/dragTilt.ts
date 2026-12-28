import type React from 'react';

const BLANK = (() => {
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  return img;
})();

/**
 * Replaces the browser's drag ghost with a copy of the dragged element that follows the pointer
 * and swings like a pendulum hung from the spot you grabbed. The faster the pointer moves
 * sideways, the further it swings; it hangs straight again once you slow down. Drop handling stays
 * with the native drag events, so existing drop targets keep working.
 */
export function startTiltDrag(e: React.DragEvent<HTMLElement>): void {
  const src = e.currentTarget;
  if (!BLANK || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  e.dataTransfer.setDragImage(BLANK, 0, 0);

  const rect = src.getBoundingClientRect();
  const grabX = e.clientX - rect.left;
  const grabY = e.clientY - rect.top;

  const ghost = src.cloneNode(true) as HTMLElement;
  ghost.removeAttribute('id');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.classList.add('nx-drag-ghost');
  Object.assign(ghost.style, {
    position: 'fixed', left: '0px', top: '0px', width: `${rect.width}px`, height: `${rect.height}px`,
    margin: '0', transition: 'none', animation: 'none', pointerEvents: 'none', zIndex: '9999', transformOrigin: `${grabX}px ${grabY}px`, willChange: 'transform',
  });
  document.body.appendChild(ghost);

  const previousOpacity = src.style.opacity;
  src.style.opacity = '0.35';

  let tx = e.clientX, ty = e.clientY;
  let x = e.clientX, y = e.clientY;
  let angle = 0;
  let frame = 0;

  const onOver = (ev: DragEvent) => {
    if (ev.clientX === 0 && ev.clientY === 0) return;
    tx = ev.clientX; ty = ev.clientY;
  };

  const tick = () => {
    const px = x;
    x += (tx - x) * 0.4;
    y += (ty - y) * 0.4;
    const velocity = x - px;
    const target = Math.max(-16, Math.min(16, velocity * 1.1));
    angle += (target - angle) * 0.18;
    ghost.style.transform = `translate3d(${x - grabX}px, ${y - grabY}px, 0) rotate(${angle.toFixed(2)}deg)`;
    frame = requestAnimationFrame(tick);
  };

  const finish = () => {
    cancelAnimationFrame(frame);
    document.removeEventListener('dragover', onOver, true);
    document.removeEventListener('dragend', finish, true);
    document.removeEventListener('drop', finish, true);
    ghost.remove();
    src.style.opacity = previousOpacity;
  };

  document.addEventListener('dragover', onOver, true);
  document.addEventListener('dragend', finish, true);
  document.addEventListener('drop', finish, true);
  frame = requestAnimationFrame(tick);
  window.setTimeout(finish, 60000);
}
