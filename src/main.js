// N4VI. O CSS não entra por aqui: vem em <link> no index.html (importado pelo JS, a página apareceria crua).
window.__siteVivo = true; // avisa a trava do index.html que o JS subiu
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { criarScroll, REDUZIDO } from './motion/smooth.js';
import { criarGuia } from './motion/guia.js';
import './motion/rolando.js';
import { scrollbar } from './motion/scrollbar.js';
import { entradas } from './motion/entradas.js';
import { criarCorDaNav, criarMenu, criarPlayer, ancoras } from './motion/topo.js';
import { criarCapa } from './motion/capa.js';
import { criarLinhas } from './motion/linha.js';
import { criarSelo } from './motion/selo.js';
import { criarOndas } from './motion/ondas.js';
import { criarParalaxe } from './motion/paralaxe.js';
import { criarRodape } from './motion/rodape.js';

gsap.registerPlugin(ScrollTrigger);
const html = document.documentElement;
const lenis = criarScroll();
window.__lenis = lenis; // para os testes headless rolarem a página
if (lenis) lenis.on('scroll', ScrollTrigger.update);
criarGuia({ lenis });
scrollbar({ lenis });

criarOndas();
entradas({ reduzido: REDUZIDO });
const capa = criarCapa({ lenis, reduzido: REDUZIDO });
criarLinhas();
criarSelo({ reduzido: REDUZIDO });
criarParalaxe({ reduzido: REDUZIDO });
criarRodape({ lenis, reduzido: REDUZIDO });
criarCorDaNav({ lenis });
criarMenu({ lenis, reduzido: REDUZIDO });
criarPlayer({ reduzido: REDUZIDO });
ancoras({ lenis });

// a abertura espera as fontes (o título do hero é a Anton) e no máximo 2,5 s. O refresh (medidas com a fonte certa)
// vem antes e a abertura só começa no quadro seguinte: o tempo gasto medindo não come a subida do título
Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]).then(() => {
  ScrollTrigger.refresh();
  requestAnimationFrame(() => {
    capa?.abre();
    requestAnimationFrame(() => requestAnimationFrame(() => html.classList.add('assentou')));
  });
});
