// A borda de cada seção de cor: uma onda sonora (barras de altura variável, cantos redondos) desenhada no SVG, sempre
// igual para a mesma semente. Fica no alto da seção e sobe por cima da anterior junto com a página.
const NS = 'http://www.w3.org/2000/svg';

function sorteio(semente) {
  let s = (semente * 9301 + 49297) % 233280;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

export function criarOndas() {
  document.querySelectorAll('.onda').forEach((onda) => {
    const semente = +onda.dataset.semente || 1;
    const sorte = sorteio(semente);
    const L = 1440, A = 100;
    const passo = 9, barra = 5.4;
    const f = [sorte() * 6, sorte() * 6, sorte() * 6];
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${L} ${A}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('focusable', 'false');
    let d = `M0 ${A} L0 ${A - 3} L${L} ${A - 3} L${L} ${A} Z `;
    for (let x = 0; x < L; x += passo) {
      // o envelope (três senoides) dá o desenho da onda; o sorteio dá a vibração de cada barra
      const e = 0.5 + 0.26 * Math.sin(x * 0.0071 + f[0]) + 0.16 * Math.sin(x * 0.023 + f[1]) + 0.08 * Math.sin(x * 0.061 + f[2]);
      const h = Math.max(6, Math.min(A, A * (0.12 + 0.88 * Math.max(0, Math.min(1, e + (sorte() - 0.5) * 0.34)))));
      const r = barra / 2;
      const y = A - h;
      d += `M${x} ${A} L${x} ${y + r} A${r} ${r} 0 0 1 ${x + barra} ${y + r} L${x + barra} ${A} Z `;
    }
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'currentColor');
    svg.append(path);
    onda.append(svg);
  });
}
