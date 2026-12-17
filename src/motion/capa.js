// A capa presa (CSS sticky, 190svh de curso): o hero do disco encolhe até o quadro do retrato, o nome entra em duas
// metades, os ladrilhos viram o retrato e as eras aparecem. Presos à rolagem: o recorte, a escala do globo e as
// metades do nome (imagem e posição). Por marco: os ladrilhos e as eras (texto nunca preso à rolagem).
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { criarGlobo, quadro } from '../gl/globo.js';
import { criarLadrilhos } from '../gl/ladrilhos.js';
import { criarNuvens } from './nuvens.js';
import { linhas } from './entradas.js';

const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (v) => v * v * (3 - 2 * v);
const sai = (v) => 1 - Math.pow(1 - v, 3);

export function criarCapa({ lenis, reduzido }) {
  const capa = document.querySelector('.capa');
  if (!capa) return null;
  const palco = capa.querySelector('.capa__palco');
  const cena = capa.querySelector('.capa__cena');
  const mundo = capa.querySelector('.capa__mundo');
  const titulo = capa.querySelector('.capa__titulo');
  const frente = capa.querySelector('.capa__frente');
  const moldura = capa.querySelector('.capa__moldura');
  const [palavraE, palavraD] = capa.querySelectorAll('.capa__palavra');
  const eras = [...capa.querySelectorAll('.capa__eras [data-entra]')];
  const canvasGlobo = capa.querySelector('.capa__globo');

  const globo = criarGlobo({ canvas: canvasGlobo, modo: 'hero', reduzido, ceu: true });
  const nuvens = criarNuvens(cena, { reduzido });
  const ladrilhos = criarLadrilhos({
    posY: 0.45,
    canvas: capa.querySelector('.capa__ladrilhos'),
    src: capa.querySelector('.capa__retrato').getAttribute('src'),
    aoTerminar: (cheio) => capa.classList.toggle('is-retrato', cheio),
  });

  // ---------- medidas ----------
  let W = 0, H = 0, curso = 1;
  let fx = 0, fy = 0, fw = 0, fh = 0; // o quadro final
  let bx = 0, by = 0, sF = 1; // centro do globo na tela e a escala final do mundo
  let empilhado = false;
  function mede() {
    W = palco.clientWidth;
    H = palco.clientHeight;
    curso = Math.max(1, capa.offsetHeight - H);
    moldura.style.cssText = '';
    const r = moldura.getBoundingClientRect();
    const p = palco.getBoundingClientRect();
    fx = r.left - p.left; fy = r.top - p.top; fw = r.width; fh = r.height;
    const q = quadro('hero', W, H);
    bx = q.cx * W; by = q.cy * H;
    // o globo ocupa ~64% da largura do quadro no fim
    sF = (0.64 * fw) / (q.diam * H);
    mundo.style.transformOrigin = `${bx}px ${by}px`;
    empilhado = W / H < 0.9;
    ladrilhos.redimensiona();
    aplica(ultimoP, true);
  }

  // ---------- o curso ----------
  let ultimoP = 0;
  let mostrouRetrato = false;
  let mostrouEras = false;
  function aplica(p, forca = false) {
    ultimoP = p;
    const rolado = p * curso;
    // 0–0,5: a cena encolhe até o quadro
    let e = suave(lim(p / 0.5));
    if (reduzido) e = p > 0.2 ? 1 : 0;
    // o recorte e o fio do quadro
    const t = fy * e, l = fx * e, rr = (W - fx - fw) * e, b = (H - fy - fh) * e;
    cena.style.clipPath = `inset(${t}px ${rr}px ${b}px ${l}px)`;
    capa.classList.toggle('is-quadro', e > 0.015);
    if (e < 0.999) moldura.style.cssText = `left:${l}px;top:${t}px;width:${W - l - rr}px;height:${H - t - b}px`;
    else if (moldura.style.cssText) moldura.style.cssText = '';
    // o mundo do globo desce até o meio do quadro e encolhe
    const s = 1 + (sF - 1) * e;
    const cx = fx + fw / 2, cy = fy + fh / 2;
    mundo.style.transform = `translate3d(${(cx - bx) * e}px, ${(cy - by) * e}px, 0) scale(${s})`;
    // o título, a data e o botão sobem com a página
    const sobe = reduzido ? (e ? H * 1.2 : 0) : Math.min(rolado, H * 1.25);
    titulo.style.transform = frente.style.transform = `translate3d(0, ${-sobe}px, 0)`;
    // as metades do nome entram das bordas
    const n = reduzido ? e : sai(lim((p - 0.1) / 0.4));
    const longe = empilhado ? W * 0.75 : W * 0.5;
    palavraE.style.transform = `translate3d(${-(1 - n) * longe}px, 0, 0)`;
    palavraD.style.transform = `translate3d(${(1 - n) * longe}px, 0, 0)`;
    // a nav escurece quando o papel aparece atrás dela
    capa.dataset.nav = e > 0.55 ? 'escuro' : 'claro';
    // marcos: o retrato (com folga para não ficar indo e voltando no limite) e as eras
    if (!mostrouRetrato && p > 0.55) {
      mostrouRetrato = true;
      capa.classList.remove('is-retrato');
      ladrilhos.revela(reduzido || forca);
    } else if (mostrouRetrato && p < 0.5) {
      mostrouRetrato = false;
      capa.classList.remove('is-retrato');
      ladrilhos.esconde(reduzido || forca);
    }
    if (!mostrouEras && p > 0.62) {
      mostrouEras = true;
      eras.forEach((el, i) => linhas(el, true, { atraso: i * 0.08, instantaneo: reduzido || forca }));
    } else if (mostrouEras && p < 0.56) {
      mostrouEras = false;
      eras.forEach((el) => linhas(el, false, { instantaneo: reduzido || forca }));
    }
    // o globo e as nuvens só rodam enquanto aparecem
    globo?.ativo(visivel && p < 0.66);
    nuvens.ativo(visivel && p < 0.66);
  }

  let visivel = true;
  ScrollTrigger.create({
    trigger: capa,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (st) => aplica(st.progress),
    onRefresh: (st) => aplica(st.progress, true),
  });
  // fora da tela (rolou para baixo da capa), o globo para
  ScrollTrigger.create({
    trigger: capa,
    start: 'top bottom',
    end: 'bottom top',
    onToggle: (st) => {
      visivel = st.isActive;
      globo?.ativo(visivel && ultimoP < 0.66);
      nuvens.ativo(visivel && ultimoP < 0.66);
    },
  });
  if (lenis) lenis.on('scroll', ({ velocity }) => globo?.empurra(velocity));

  mede();
  ScrollTrigger.addEventListener('refreshInit', () => { moldura.style.cssText = ''; });
  addEventListener('resize', () => requestAnimationFrame(mede));

  return {
    globo,
    // a abertura: o título sobe da máscara, o globo acende como refletor e os pontos se espalham
    abre() {
      const pecas = capa.querySelectorAll('.abre');
      const [tituloAbre, ...resto] = pecas;
      globo?.ativo(true);
      if (reduzido) {
        gsap.set(pecas, { opacity: 1 });
        gsap.set(canvasGlobo, { opacity: 1 });
        globo?.acende();
        return;
      }
      const tl = gsap.timeline();
      tl.fromTo(tituloAbre, { yPercent: 104, opacity: 1 }, { yPercent: 0, duration: 1.15, ease: 'expo.out' }, 0)
        .fromTo(canvasGlobo, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 1.1, ease: 'power3.out' }, 0.15)
        .add(() => globo?.acende(), 0.5)
        .fromTo(resto, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out', stagger: 0.08 }, 0.75);
    },
  };
}
