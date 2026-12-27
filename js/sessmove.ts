/* Stedy · sessmove.ts (v0.10.331) : pendant la séance, l'écran passe d'un état à l'autre au lieu de sauter.
   L'écran est refait d'un bloc (innerHTML) : juste avant, on garde une copie de ce qui était affiché ; elle s'efface pendant que la suite arrive.
   Exercice → exercice : de côté. Série faite → repos : le bouton se coche, l'anneau s'ouvre. Repos → série : le mannequin revient.
   Dans le même exercice, seul ce qui change bouge : chiffres, barre d'avancement, série d'échauffement. Rien si les animations sont réduites. */
import { S } from './core.ts';
import { spin3d, snap3d } from './demo3d.ts';
import { inSess } from './pace.ts';
import { restOn } from './restbig.ts';
import { sessAt } from './session.ts';
import { warmAsk } from './sesswarm.ts';
import { ic } from './ui.ts';

type Was = { id: string; key: string; i: number; done: number; nums: string[]; bars: number[]; warm: string };
let WAS: Was | null = null;
/** Ce que l'écran de séance montre : le repos, un exercice, ou la fin. */
export const sessKey = () => (!S.active?.items || !inSess() ? '' : restOn() ? 'rest' : warmAsk() ? 'warm' : `ex${sessAt()}`);
/** Le passage à jouer entre deux états ('' : même écran). */
export function sessMove(a: string, b: string): '' | 'next' | 'prev' | 'rest' | 'back' {
  if (!a || !b || a === b) return '';
  if (a === 'warm') return 'next'; if (b === 'warm') return 'prev';   // v0.10.333
  if (b === 'rest') return 'rest'; if (a === 'rest') return 'back';
  const x = +a.slice(2), y = +b.slice(2); return y < 0 || (x >= 0 && y > x) ? 'next' : 'prev';
}
const calm = () => typeof document.querySelector !== 'function' || typeof Element === 'undefined' || typeof Element.prototype?.animate !== 'function' || document.hidden === true || matchMedia('(prefers-reduced-motion: reduce)').matches;
const OUT = 'cubic-bezier(.2, .8, .2, 1)', SPRING = 'cubic-bezier(.3, 1.35, .4, 1)';
const numsOf = (v: Element) => [...v.querySelectorAll('.s3-nums .big-num')].map((e) => e.firstChild?.textContent || '');
const barsOf = (v: Element) => [...v.querySelectorAll<HTMLElement>('.s3-bar u')].map((e) => parseFloat(e.style.width) || 0);
const read = (v: Element): Was => { const i = S.active.items?.length ? sessAt() : -1; return { id: S.active.id, key: sessKey(), i, done: S.active.items?.[i]?.setsDone || 0, nums: numsOf(v), bars: barsOf(v), warm: v.querySelector('.warm-next')?.textContent || '' }; };
let ghost: HTMLElement | null = null;
/** Avant de refaire l'écran : la copie de l'ancien, si on change d'état. */
export function sessFrom(v: HTMLElement): string {
  ghost?.remove(); ghost = null;
  if (!WAS || WAS.id !== S.active?.id || document.body.dataset.screen !== 'session' || calm() || document.querySelector('#flow')) return '';
  const mv = sessMove(WAS.key, sessKey()); if (!mv) return '';
  const r = v.getBoundingClientRect(), g = v.cloneNode(true) as HTMLElement, shot = snap3d();
  g.removeAttribute('id'); g.className = 's3-ghost'; g.setAttribute('aria-hidden', 'true'); g.inert = true;
  g.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id')); g.querySelectorAll('[data-action]').forEach((e) => e.removeAttribute('data-action')); g.querySelectorAll('[data-d3], [data-th], [data-since]').forEach((e) => { for (const k of ['data-d3', 'data-th', 'data-since']) e.removeAttribute(k); });
  const cv = g.querySelector('.d3 canvas'); if (cv) { if (shot) cv.replaceWith(shot); else cv.remove(); }
  // les couleurs du muscle d'avant restent sur la copie
  const st = getComputedStyle(document.documentElement); for (const k of ['--a1', '--a2', '--a3', '--btn1', '--btn2', '--glow']) g.style.setProperty(k, st.getPropertyValue(k));
  Object.assign(g.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, padding: getComputedStyle(v).padding });
  if (mv === 'rest') { const b = g.querySelector<HTMLElement>('.card.s3 > button.primary'); if (b && S.active.items[WAS.i]?.setsDone > WAS.done) { b.innerHTML = ic('check'); b.classList.add('s3-ok'); } }
  ghost = g; return mv;
}
const go = (e: Element | null | undefined, from: Keyframe, ms: number, delay = 0, easing = OUT) => e?.animate([from, { opacity: 1, transform: 'none' }], { duration: ms, delay, easing, fill: 'backwards' });
const list = (v: Element, q: string) => [...v.querySelectorAll(q)];
/** Le chiffre d'avant part, le nouveau arrive, dans le sens du changement. */
function roll(e: Element, old: string) {
  const t = e.firstChild; if (!t || t.nodeType !== 3) return;
  const now = t.textContent || '', num = (x: string) => parseFloat(x.replace(/[^\d.,-]/g, '').replace(',', '.')), d = num(now) < num(old) ? -1 : 1;
  const n = document.createElement('span'); n.className = 's3-n1'; t.replaceWith(n); n.append(now);
  const o = document.createElement('i'); o.textContent = old; o.setAttribute('aria-hidden', 'true'); n.append(o);
  const a = o.animate([{ opacity: 0.7, transform: 'none' }, { opacity: 0, transform: `translateY(${-d * 45}%)` }], { duration: 170, easing: 'ease-out', fill: 'forwards' }); a.onfinish = a.oncancel = () => o.remove();
  n.animate([{ transform: `translateY(${d * 28}%) scale(.94)` }, { transform: 'none' }], { duration: 260, easing: SPRING });
}
/** L'écran est refait : la suite arrive. */
export function sessTo(v: HTMLElement, mv: string) {
  if (!S.active?.items || !inSess()) { WAS = null; ghost = null; return; }
  const was = WAS, now = WAS = read(v), g = ghost; ghost = null;
  if (!was || was.id !== now.id || calm()) return;
  list(v, '.s3-bar u').forEach((u: any, k) => { const o = was.bars[k], n = now.bars[k]; if (was.bars.length === now.bars.length && o !== n) u.animate([{ width: `${o}%` }, { width: `${n}%` }], { duration: 620, delay: mv ? 160 : 0, easing: OUT, fill: 'backwards' }); });
  if (!mv) {
    if (now.key === 'rest') return;
    if (was.key !== now.key) return;
    list(v, '.s3-nums .big-num').forEach((e, k) => { if (was.nums.length === now.nums.length && was.nums[k] !== now.nums[k]) roll(e, was.nums[k]); });
    if (was.warm !== now.warm && now.warm) go(v.querySelector('.warm-next .grow'), { opacity: 0, transform: 'translateX(18px)' }, 320);
    if (was.done !== now.done) go(v.querySelector('.s3-hd h3'), { opacity: 0, transform: 'translateY(8px)' }, 300);
    return;
  }
  if (g) {
    v.parentElement!.insertBefore(g, v.nextSibling);
    const side = mv === 'next' ? -44 : mv === 'prev' ? 44 : 0, ok = !!g.querySelector('.s3-ok');
    const a = g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: side ? `translateX(${side}px)` : mv === 'rest' ? 'scale(.97)' : 'scale(1.03)' }], { duration: 180, delay: ok ? 130 : 0, easing: 'ease-out', fill: 'both' });
    a.onfinish = a.oncancel = () => g.remove();
    if (ok) g.querySelector('.s3-ok .ic')?.animate([{ transform: 'scale(.3)' }, { transform: 'scale(1.15)', offset: 0.7 }, { transform: 'scale(1)' }], { duration: 170, easing: 'ease-out' });
    const wait = ok ? 230 : 130;
    if (mv === 'rest') {
      go(v.querySelector('.s3-rt'), { opacity: 0, transform: 'translateY(10px)' }, 320, wait);
      go(v.querySelector('.s3-ring'), { opacity: 0, transform: 'scale(.78)' }, 520, wait, SPRING);
      go(v.querySelector('.s3-quick'), { opacity: 0, transform: 'translateY(20px)' }, 380, wait + 70);
      list(v, '.s3-rest ~ *').forEach((e, k) => go(e, { opacity: 0, transform: 'translateY(28px)' }, 420, wait + 120 + Math.min(k, 3) * 55));
      v.querySelector('.s3-after .s3-l > .ic')?.animate([{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 420, delay: wait + 260, easing: SPRING, fill: 'backwards' });
    } else {
      const x = side ? -side * 1.6 : 0, f = (d: number): Keyframe => ({ opacity: 0, transform: side ? `translateX(${x * d}px)` : `translateY(${26 * d}px)` });
      go(v.querySelector('.s3-scene > .d3'), side ? f(1) : { opacity: 0, transform: 'scale(.88)' }, 520, wait);
      list(v, '.s3-scene > button, .s3-name').forEach((e) => go(e, f(0.7), 400, wait + 50));
      list(v, '.s3-fit > .s3-scene ~ :not(.s3-name), .s3-fit ~ *, .s3-end, .s3-two').forEach((e, k) => go(e, f(0.6), 420, wait + 90 + Math.min(k, 3) * 45));
      spin3d(side ? -Math.sign(side) : 1);
    }
  }
}
/** Une réponse au doigt : le chiffre du repos bat une fois. */
export const beat = (e: any, k = 1.08) => { if (!calm()) e?.animate?.([{ transform: `scale(${k})` }, { transform: 'none' }], { duration: 340, easing: OUT }); };
