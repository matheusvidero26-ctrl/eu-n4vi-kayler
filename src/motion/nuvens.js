// As nuvens do hero atravessam o céu da esquerda para a direita em velocidade constante, cada camada na sua (as da
// frente bem mais depressa: é a profundidade), e voltam pela esquerda só depois de sair inteiras pela direita. Balançam
// um pouco na vertical e fogem do mouse na medida da profundidade (data-prof). Velocidades em data-vel, px/s numa
// tela de 1440 (escala com a largura). Só rodam enquanto o hero aparece; movimento reduzido: paradas.
export function criarNuvens(raiz, { reduzido }) {
  const nuvens = [...raiz.querySelectorAll('.capa__nuvem')].map((el, i) => ({
    el,
    vel: Number(el.dataset.vel) || 30,
    prof: Number(el.dataset.prof) || 0.3,
    x: 0, base: 0, w: 0,
    fase: i * 1.9,
    periodo: 6.5 + (i % 3) * 2.1,
  }));
  if (reduzido || !nuvens.length) return { ativo() {} };

  let W = 1;
  let escala = 1;
  function mede() {
    W = raiz.clientWidth || innerWidth;
    escala = Math.max(0.5, W / 1440);
    for (const n of nuvens) { n.base = n.el.offsetLeft; n.w = n.el.offsetWidth; }
  }

  // o mouse, suavizado
  const m = { x: 0, y: 0, sx: 0, sy: 0 };
  if (matchMedia('(hover: hover)').matches) {
    addEventListener('pointermove', (e) => {
      m.x = (e.clientX / innerWidth) * 2 - 1;
      m.y = (e.clientY / innerHeight) * 2 - 1;
    }, { passive: true });
  }

  let ativo = false;
  let pedido = 0;
  let ultimo = 0;
  let t = 0;
  function quadro(agora) {
    pedido = 0;
    if (!ativo) return;
    const dt = Math.min(0.05, ultimo ? (agora - ultimo) / 1000 : 0.016);
    ultimo = agora;
    t += dt;
    const k = 1 - Math.exp(-dt * 2.4);
    m.sx += (m.x - m.sx) * k;
    m.sy += (m.y - m.sy) * k;
    for (const n of nuvens) {
      if (!n.w) continue;
      n.x += n.vel * escala * dt;
      // saiu inteira pela direita (com folga para a fuga do mouse): volta inteira fora pela esquerda
      if (n.base + n.x > W + 90) n.x -= W + n.w + 180;
      const y = Math.sin((t * 2 * Math.PI) / n.periodo + n.fase) * 8 * escala;
      const px = -m.sx * n.prof * 70 * escala;
      const py = -m.sy * n.prof * 24 * escala;
      n.el.style.transform = `translate3d(${(n.x + px).toFixed(1)}px, ${(y + py).toFixed(1)}px, 0)`;
    }
    pedido = requestAnimationFrame(quadro);
  }

  mede();
  addEventListener('resize', () => requestAnimationFrame(mede));
  // a imagem que chega depois muda a largura medida
  for (const n of nuvens) if (!n.el.complete) n.el.addEventListener('load', mede, { once: true });

  return {
    ativo(sim) {
      if (sim === ativo) return;
      ativo = sim;
      if (ativo && !pedido) {
        ultimo = 0;
        pedido = requestAnimationFrame(quadro);
      }
    },
  };
}
