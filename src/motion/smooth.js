// Lenis no relógio do GSAP. Sem Lenis com movimento reduzido. No toque, a rolagem é a nativa do aparelho (sem
// syncTouch): o script nunca briga com o dedo nem com a inércia do iOS.
import gsap from 'gsap';
import Lenis from 'lenis';

export const REDUZIDO = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function criarScroll() {
  if (REDUZIDO) return null;
  // lerp baixo: a página desliza e assenta, sem tranco nas cenas presas
  const lenis = new Lenis({ lerp: 0.08, wheelMultiplier: 1, smoothWheel: true, syncTouch: false });
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  return lenis;
}
