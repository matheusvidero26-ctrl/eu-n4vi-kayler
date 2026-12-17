// A nav (cor conforme o fundo que passa atrás dela), o menu de tela cheia e o player do disco novo.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { linhas } from './entradas.js';

const html = document.documentElement;

// ---------- cor da nav ----------
// cada seção diz se a nav fica clara ou escura sobre ela (data-nav); as posições ficam guardadas a cada refresh e a
// troca roda no evento de rolagem, sem medir o DOM a cada quadro. A capa muda o próprio data-nav no meio do curso.
export function criarCorDaNav({ lenis }) {
  const zonas = [...document.querySelectorAll('[data-nav]')];
  let caixas = [];
  const mede = () => {
    const y = lenis ? lenis.scroll : scrollY;
    caixas = zonas.map((z) => {
      const r = z.getBoundingClientRect();
      return { z, topo: r.top + y, pe: r.bottom + y };
    });
  };
  const LINHA = 32; // a altura do meio da nav
  const confere = () => {
    const y = (lenis ? lenis.scroll : scrollY) + LINHA;
    let cor = 'claro';
    for (const c of caixas) if (y >= c.topo && y < c.pe) cor = c.z.dataset.nav;
    html.classList.toggle('nav-escura', cor === 'escuro');
  };
  ScrollTrigger.addEventListener('refresh', () => { mede(); confere(); });
  if (lenis) lenis.on('scroll', confere);
  else addEventListener('scroll', confere, { passive: true });
  mede();
  confere();
  return { confere };
}

// ---------- foco preso num diálogo ----------
function prendeFoco(caixa, e) {
  if (e.key !== 'Tab') return;
  const itens = [...caixa.querySelectorAll('a[href], button:not([disabled]), input')].filter((el) => el.offsetParent !== null);
  if (!itens.length) return;
  const primeiro = itens[0];
  const ultimo = itens[itens.length - 1];
  if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
  else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
}

// ---------- menu de tela cheia ----------
export function criarMenu({ lenis, reduzido }) {
  const menu = document.getElementById('menu');
  const botao = document.querySelector('.topo__abre-menu');
  if (!menu || !botao) return null;
  const links = [...menu.querySelectorAll('.menu__link')];
  const foto = menu.querySelector('.menu__foto');
  const pe = menu.querySelector('.menu__pe');
  let aberto = false;
  let tl;

  function abre() {
    if (aberto) return;
    aberto = true;
    fechaPlayer?.();
    menu.hidden = false;
    botao.setAttribute('aria-expanded', 'true');
    lenis?.stop();
    tl?.kill();
    links.forEach((l) => gsap.set(l.querySelector('.linha > span'), { y: 0, yPercent: 118, opacity: 1 }));
    if (reduzido) {
      gsap.set(menu, { clipPath: 'inset(0% 0% 0% 0%)' });
      links.forEach((l) => gsap.set(l.querySelector('.linha > span'), { yPercent: 0 }));
    } else {
      tl = gsap.timeline()
        .fromTo(menu, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.7, ease: 'expo.inOut' })
        .to(links.map((l) => l.querySelector('.linha > span')), { yPercent: 0, duration: 0.9, ease: 'expo.out', stagger: 0.05 }, 0.38)
        .fromTo(foto, { opacity: 0, rotate: -4, scale: 0.92 }, { opacity: 1, rotate: 2.5, scale: 1, duration: 0.9, ease: 'expo.out' }, 0.45)
        .fromTo(pe, { opacity: 0 }, { opacity: 1, duration: 0.5 }, 0.6);
    }
    requestAnimationFrame(() => links[0]?.focus({ preventScroll: true }));
  }
  function fecha({ devolveFoco = true } = {}) {
    if (!aberto) return;
    aberto = false;
    botao.setAttribute('aria-expanded', 'false');
    lenis?.start();
    tl?.kill();
    const some = () => { menu.hidden = true; };
    if (reduzido) some();
    else tl = gsap.timeline({ onComplete: some }).to(menu, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.55, ease: 'expo.inOut' });
    if (devolveFoco) botao.focus({ preventScroll: true });
  }

  botao.addEventListener('click', () => (aberto ? fecha() : abre()));
  menu.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') fecha();
    prendeFoco(menu, e);
  });
  // os links do menu fecham e levam até a seção (a rolagem volta antes do salto)
  menu.querySelectorAll('[data-fecha-menu]').forEach((el) =>
    el.addEventListener('click', (e) => {
      const href = el.getAttribute('href');
      fecha({ devolveFoco: !href });
      if (href?.startsWith('#')) {
        e.preventDefault();
        setTimeout(() => vaiPara(href, lenis), reduzido ? 0 : 420);
      }
    }),
  );
  return { abre, fecha };
}

// ---------- player do disco novo ----------
let fechaPlayer = null;
export function criarPlayer({ reduzido }) {
  const caixa = document.getElementById('ouvir');
  const gatilhos = [...document.querySelectorAll('[data-ouvir]')];
  if (!caixa || !gatilhos.length) return null;
  const cartao = caixa.querySelector('.ouvir__cartao');
  let aberto = false;
  let quem = null;

  function abre(origem) {
    quem = origem;
    if (aberto) return;
    aberto = true;
    caixa.hidden = false;
    gatilhos.forEach((g) => g.setAttribute('aria-expanded', 'true'));
    if (!reduzido) gsap.fromTo(cartao, { opacity: 0, y: -16, rotate: -1.5 }, { opacity: 1, y: 0, rotate: 0, duration: 0.55, ease: 'expo.out' });
    requestAnimationFrame(() => caixa.querySelector('.ouvir__plataforma')?.focus({ preventScroll: true }));
  }
  function fecha({ devolveFoco = true } = {}) {
    if (!aberto) return;
    aberto = false;
    gatilhos.forEach((g) => g.setAttribute('aria-expanded', 'false'));
    const some = () => { caixa.hidden = true; };
    if (reduzido) some();
    else gsap.to(cartao, { opacity: 0, y: -10, duration: 0.25, ease: 'power2.in', onComplete: some });
    if (devolveFoco) quem?.focus({ preventScroll: true });
  }
  fechaPlayer = () => fecha({ devolveFoco: false });
  gatilhos.forEach((g) => g.addEventListener('click', (e) => {
    e.stopPropagation();
    aberto ? fecha() : abre(g);
  }));
  caixa.querySelector('[data-fecha-ouvir]').addEventListener('click', () => fecha());
  caixa.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') fecha();
  });
  // clique fora fecha
  document.addEventListener('click', (e) => {
    if (aberto && !caixa.contains(e.target)) fecha({ devolveFoco: false });
  });
  return { abre, fecha };
}

// ---------- âncoras: rolagem suave até a seção ----------
export function vaiPara(href, lenis) {
  const alvo = document.querySelector(href);
  if (!alvo) return;
  // no toque a rolagem é a nativa (o Lenis não conduz o dedo): o salto também
  if (lenis && !html.classList.contains('toque')) lenis.scrollTo(alvo, { offset: href === '#inicio' ? 0 : -8, duration: 1.6 });
  else scrollTo({ top: href === '#inicio' ? 0 : alvo.getBoundingClientRect().top + scrollY - 8, behavior: 'smooth' });
}
export function ancoras({ lenis }) {
  document.querySelectorAll('a[href^="#"]:not([data-fecha-menu])').forEach((a) =>
    a.addEventListener('click', (e) => {
      const href = a.getAttribute('href');
      if (href.length < 2 || !document.querySelector(href)) return;
      e.preventDefault();
      vaiPara(href, lenis);
      if (href !== '#inicio') document.querySelector(href)?.setAttribute('tabindex', '-1');
    }),
  );
}
export { linhas };
