import { spring } from 'motion';
import { animate } from 'motion/mini';

/** People can switch animation off on their phone or laptop. Everything here then shows its end state at once. */
export const calm = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
const play = (element, keyframes, options) => {
  if (!element?.animate || calm()) return undefined;   // no animation support, or not wanted
  return animate(element, keyframes, options);
};
const bouncy = { type: spring, stiffness: 420, damping: 27 };

/** A dialog springs up while the page behind it dims. */
export const openDialog = (backdrop, box) => {
  play(backdrop, { opacity: [0, 1] }, { duration: .14 });
  play(box, { transform: ['translateY(48px) scale(.93)', 'translateY(0px) scale(1)'] }, bouncy);
};
/** A tapped product gives way and springs back, so the cashier sees which one was added. */
export const press = (tile) => { play(tile, { transform: ['scale(.94)', 'scale(1)'] }, { type: spring, stiffness: 520, damping: 18 }); };
/** Wrong password. */
export const shake = (element) => { play(element, { transform: ['translateX(0px)', 'translateX(-9px)', 'translateX(8px)', 'translateX(-5px)', 'translateX(3px)', 'translateX(0px)'] }, { duration: .34 }); };
export const slideTo = (element, from, to) => { play(element, { transform: [`translateY(${from}px)`, `translateY(${to}px)`] }, bouncy); };
/** The store shutter on the sign-in page. It only covers the picture, never the form. */
export const rollUp = (shutter) => play(shutter, { transform: ['translateY(0%)', 'translateY(-101%)'] }, { duration: .95, delay: .25, ease: [.6, 0, .25, 1] });

/** Sends a copy of the tapped product into the order. Only a picture: the order itself has already changed. */
export function flyTo(tile, target) {
  if (!tile?.animate || !target || calm()) return;
  const from = tile.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  if (!to.width || !from.width) return;
  const copy = tile.cloneNode(true);
  copy.classList.add('is-flying');
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  Object.assign(copy.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
  document.body.append(copy);
  const x = to.left + to.width / 2 - from.left - from.width / 2;
  const y = to.top + Math.min(to.height / 2, 70) - from.top - from.height / 2;
  const flight = copy.animate([
    { transform: 'none', opacity: 1 },
    { transform: `translate(${x * .45}px, ${Math.min(y * .3, 0) - 50}px) rotate(8deg) scale(.8)`, opacity: 1, offset: .45 },
    { transform: `translate(${x}px, ${y}px) rotate(-4deg) scale(.25)`, opacity: .3 },
  ], { duration: 420, easing: 'cubic-bezier(.4, 0, .5, 1)' });
  flight.onfinish = () => copy.remove();
  flight.oncancel = () => copy.remove();
}
