// Entradas por marco: o texto sobe de dentro da máscara (.linha > span) ou aparece suave ([data-entra="suave"]), com
// duração fixa, nunca preso à rolagem. Volta a esconder só quando o bloco sai por baixo da tela (rolando para cima),
// para tocar de novo na volta; nunca some enquanto está à vista.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const spans = (el) => el.querySelectorAll('.linha > span');

export function linhas(el, mostra, { atraso = 0, instantaneo = false } = {}) {
  if (el.matches('[data-entra="suave"]')) {
    gsap.killTweensOf(el);
    if (instantaneo) return gsap.set(el, { opacity: mostra ? 1 : 0, y: 0 });
    return mostra
      ? gsap.fromTo(el, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', delay: atraso })
      : gsap.to(el, { opacity: 0, duration: 0.25, ease: 'power1.in' });
  }
  const alvos = spans(el);
  gsap.killTweensOf(alvos);
  if (instantaneo) return gsap.set(alvos, { yPercent: mostra ? 0 : 100, opacity: mostra ? 1 : 0 });
  if (mostra) {
    // o acento é o ponto mais alto da linha: a linha só acende quando as maiúsculas chegam à borda
    gsap.to(alvos, { yPercent: 0, duration: 0.95, ease: 'expo.out', stagger: 0.075, delay: atraso });
    gsap.to(alvos, { opacity: 1, duration: 0.2, ease: 'none', stagger: 0.075, delay: atraso + 0.09 });
  } else {
    gsap.to(alvos, { yPercent: 100, duration: 0.34, ease: 'power3.in', stagger: 0.03 });
    gsap.to(alvos, { opacity: 0, duration: 0.12, delay: 0.24, stagger: 0.03 });
  }
}

export function entradas({ reduzido }) {
  const todos = [...document.querySelectorAll('[data-entra]')];
  todos.forEach((el) => {
    if (el.matches('[data-entra="suave"]')) gsap.set(el, { opacity: 0 });
    else gsap.set(spans(el), { y: 0, yPercent: 100, opacity: 0 });
  });
  todos
    .filter((el) => !el.closest('[data-entra-manual]'))
    .forEach((el) => {
      const atraso = parseFloat(el.dataset.atraso || '0');
      ScrollTrigger.create({
        trigger: el,
        start: 'top 90%',
        onEnter: () => linhas(el, true, { atraso, instantaneo: reduzido }),
      });
      ScrollTrigger.create({
        trigger: el,
        start: 'top bottom',
        onLeaveBack: () => linhas(el, false, { instantaneo: true }),
      });
    });
}
