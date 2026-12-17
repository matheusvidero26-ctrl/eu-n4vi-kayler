// O ano-odômetro das linhas do tempo: cada dígito é uma coluna 0–9 que rola por transição CSS (muda de alvo no meio
// se a rolagem voltar). O ano troca por marco quando cada entrada chega ao meio da tela, nunca preso à rolagem.
import { ScrollTrigger } from 'gsap/ScrollTrigger';

function montaAno(el, ano) {
  el.textContent = '';
  const rolos = [...String(ano)].map(() => {
    const dig = document.createElement('span');
    dig.className = 'tempo__digito';
    const rolo = document.createElement('span');
    rolo.className = 'tempo__rolo';
    for (let d = 0; d <= 9; d++) {
      const s = document.createElement('span');
      s.textContent = d;
      rolo.append(s);
    }
    dig.append(rolo);
    el.append(dig);
    return { dig, rolo };
  });
  return rolos;
}

export function criarLinhas() {
  document.querySelectorAll('[data-linha]').forEach((secao) => {
    const anoEl = secao.querySelector('.tempo__ano');
    const itens = [...secao.querySelectorAll('.tempo__item')];
    if (!anoEl || !itens.length) return;
    const primeiro = anoEl.dataset.ano;
    const rolos = montaAno(anoEl, primeiro);
    const mostra = (ano) => {
      [...String(ano)].forEach((c, i) => {
        const d = +c;
        rolos[i].rolo.style.transform = `translateY(${-d * 10}%)`;
        // o 1 é estreito na Anton: a coluna dele encolhe para o ano não ficar com buraco
        rolos[i].dig.classList.toggle('tempo__digito--um', d === 1);
      });
    };
    mostra(primeiro);
    itens.forEach((item, i) => {
      ScrollTrigger.create({
        trigger: item,
        // no celular o ano fica no alto (faixa sob a nav): troca quando a entrada chega perto dele
        start: () => (matchMedia('(max-width: 760px)').matches ? 'top 40%' : 'top 62%'),
        onEnter: () => mostra(item.dataset.ano),
        onLeaveBack: () => mostra(i ? itens[i - 1].dataset.ano : primeiro),
      });
    });
  });
}
