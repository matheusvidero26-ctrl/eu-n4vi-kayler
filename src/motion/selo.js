// 2016: o selo do primeiro disco cresce de um adesivo até cobrir a tela, preso à rolagem (é forma, não texto).
// Os tamanhos saem da tela de cada um: o adesivo começa com ~1/5 do lado menor e termina com o anel já fora dos
// cantos, então a tela fica coberta em qualquer proporção. O crescimento é em escala logarítmica, com a mesma
// sensação de zoom em qualquer tamanho. O "2016" cresce junto até um teto e, com a tela já coberta, se parte por
// marco (por tempo, não pela rolagem): o "20" e o "16" voam do selo para as bordas e o nome do disco sobe.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { linhas } from './entradas.js';

const PONTA = 96.2; // raio das pontas da estrela (o viewBox tem 100 de raio)
const VALE = 80; // raio dos vales: a partir daqui a estrela cobre o círculo inteiro
const ANEL = 74;
const FIM = 0.62; // fração do trilho em que o selo termina de crescer
const PARTE = 0.66; // marco em que o "2016" se parte
const JUNTA = 0.58; // marco em que ele volta, rolando para cima
const curva = gsap.parseEase('power1.inOut');

export function criarSelo({ reduzido }) {
  const secao = document.querySelector('.selo');
  if (!secao) return;
  const trilho = secao.querySelector('.selo__trilho');
  const forma = secao.querySelector('.selo__forma');
  const ano = secao.querySelector('.selo__ano');
  const lados = [...secao.querySelectorAll('.selo__lado')];
  const textos = [...secao.querySelectorAll('.selo__miolo [data-entra]')];

  let raio = 0; // meia diagonal da tela: até onde o selo precisa cobrir
  let k0 = 0; // px por unidade do viewBox no começo e no fim
  let k1 = 1;
  let kTeto = 1; // a partir daqui o "2016" para de crescer
  let progresso = 0;
  let coberto = false;
  let partido = false;

  const mede = () => {
    const w = innerWidth;
    const h = innerHeight;
    raio = Math.hypot(w, h) / 2;
    k1 = (raio * 1.06) / ANEL;
    forma.style.width = forma.style.height = `${200 * k1}px`;
    const adesivo = Math.min(220, Math.max(120, 0.22 * Math.min(w, h)));
    k0 = adesivo / (2 * PONTA);
    // o "2016" chega no máximo a 62% da largura e a 30% da altura da tela
    const largura = ano.getComputedTextLength() || 64;
    kTeto = Math.min((0.62 * w) / largura, (0.3 * h) / 30);
  };

  const desenha = () => {
    const t = Math.min(1, progresso / FIM);
    const e = reduzido ? (progresso > 0.3 ? 1 : 0) : curva(t);
    const k = k0 * Math.pow(k1 / k0, e);
    forma.style.transform = `scale(${k / k1}) rotate(${-24 * (1 - e)}deg)`;
    const c = Math.min(1, kTeto / k);
    ano.setAttribute('transform', `scale(${c})`);
    const cobre = k * VALE >= raio * 1.01;
    if (cobre !== coberto) { coberto = cobre; secao.classList.toggle('is-coberto', cobre); }
  };

  // caixa da tinta de um texto HTML (ascendente a descendente da fonte, sem a altura de linha)
  const caixa = (el) => {
    const r = document.createRange();
    r.selectNodeContents(el);
    return r.getBoundingClientRect();
  };

  // o "20" e o "16" saem do lugar exato das duas metades do "2016" do selo e voam até as bordas
  const parte = (sim) => {
    if (sim === partido) return;
    partido = sim;
    gsap.killTweensOf([ano, ...lados]);
    if (!sim) {
      gsap.to(lados, { opacity: 0, duration: reduzido ? 0 : 0.22, ease: 'power1.in' });
      gsap.to(ano, { opacity: 1, duration: reduzido ? 0 : 0.3, ease: 'power1.out' });
      textos.forEach((el) => linhas(el, false, { instantaneo: reduzido }));
      return;
    }
    textos.forEach((el, i) => linhas(el, true, { atraso: reduzido ? 0 : 0.42 + i * 0.06, instantaneo: reduzido }));
    gsap.set(ano, { opacity: 0 });
    if (reduzido) { gsap.set(lados, { opacity: 1, x: 0, y: 0, scale: 1 }); return; }
    const ctm = ano.getScreenCTM();
    const ponto = (x, y) => new DOMPoint(x, y).matrixTransform(ctm);
    const bb = ano.getBBox();
    const meio = bb.y + bb.height / 2;
    const alto = ponto(0, bb.y + bb.height).y - ponto(0, bb.y).y;
    const x0 = ano.getStartPositionOfChar(0).x;
    const x2 = ano.getStartPositionOfChar(2).x;
    const xf = x0 + ano.getComputedTextLength();
    const cor = getComputedStyle(secao).getPropertyValue('--destaque-titulo').trim();
    [[lados[0], x0, x2], [lados[1], x2, xf]].forEach(([el, a, b], i) => {
      gsap.set(el, { x: 0, y: 0, scale: 1, clearProps: 'color' });
      const tinta = getComputedStyle(el).color;
      const caixaEl = el.getBoundingClientRect();
      const r = caixa(el);
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const de = ponto((a + b) / 2, meio);
      gsap.set(el, { transformOrigin: `${cx - caixaEl.left}px ${cy - caixaEl.top}px` });
      gsap.fromTo(
        el,
        { x: de.x - cx, y: de.y - cy, scale: alto / r.height, color: cor, opacity: 1 },
        { x: 0, y: 0, scale: 1, color: tinta, duration: 1.05, ease: 'expo.inOut', delay: i * 0.04, clearProps: 'color' },
      );
    });
  };

  mede();
  desenha();
  ScrollTrigger.create({
    trigger: trilho,
    start: 'top top',
    end: 'bottom bottom',
    onRefresh: (st) => { mede(); progresso = st.progress; desenha(); },
    onUpdate: (st) => {
      progresso = st.progress;
      desenha();
      if (!partido && progresso > PARTE) parte(true);
      else if (partido && progresso < JUNTA) parte(false);
    },
  });
}
