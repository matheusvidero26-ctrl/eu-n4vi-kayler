// Rodapé: o segundo globo (só roda quando aparece).
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { criarGlobo } from '../gl/globo.js';

export function criarRodape({ lenis, reduzido }) {
  const rodape = document.querySelector('.rodape');
  if (!rodape) return;
  const canvas = rodape.querySelector('.rodape__globo');
  let globo = null;
  // o globo do rodapé nasce perto de aparecer (não pesa na abertura)
  ScrollTrigger.create({
    trigger: rodape,
    start: 'top 180%',
    end: 'bottom top',
    onToggle: (st) => {
      if (st.isActive && !globo) {
        globo = criarGlobo({ canvas, modo: 'rodape', reduzido, fundo: '--rodape' });
        globo?.acende();
      }
      globo?.ativo(st.isActive);
    },
  });
  if (lenis) lenis.on('scroll', ({ velocity }) => globo?.empurra(velocity));
}
