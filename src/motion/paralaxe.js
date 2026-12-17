// Paralaxe: fotos soltas e fotos de tela cheia andam mais devagar que a página (presas à rolagem: é imagem).
import gsap from 'gsap';

export function criarParalaxe({ reduzido }) {
  if (reduzido) return;
  const mm = gsap.matchMedia();
  mm.add('(min-width: 761px)', () => {
    document.querySelectorAll('[data-paralaxe]').forEach((el) => {
      const f = parseFloat(el.dataset.paralaxe) || 0.85;
      const d = () => (1 - f) * innerHeight * 0.55;
      gsap.fromTo(el, { y: () => d() }, {
        y: () => -d(), ease: 'none',
        scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
      });
    });
  });
  document.querySelectorAll('.foto-cheia img').forEach((img) => {
    gsap.fromTo(img, { yPercent: -6 }, {
      yPercent: 6, ease: 'none',
      scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
    });
  });
  // os recortes sobem um pouco mais devagar que o título atrás deles
  document.querySelectorAll('.artista__recorte, .era__recorte').forEach((img) => {
    gsap.fromTo(img, { yPercent: 8 }, {
      yPercent: 0, ease: 'none',
      scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'top top', scrub: true },
    });
  });
}
