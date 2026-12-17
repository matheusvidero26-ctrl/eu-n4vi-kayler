// A troca do hero pelo retrato dentro do quadro: o retrato chega em ladrilhos de espelho que viram um a um (a mesma
// linguagem do globo), do rosto para as bordas. Por marco, nunca preso à rolagem: tocada para a frente ou para trás.
//
// criarLadrilhos({ canvas, src, posY, cores }) → { revela(), esconde(), redimensiona(), pronto }
export function criarLadrilhos({ canvas, src, posY = 0.18, aoTerminar }) {
  const ctx = canvas.getContext('2d');
  let foto = null;
  let W = 0, H = 0, dpr = 1;
  let lado = 0, cols = 0, rows = 0;
  let ordem = []; // atraso de cada ladrilho (s)
  let t = 0; // tempo da animação (s); 0 = nada, fim = tudo
  let alvo = 0;
  let fim = 1;
  let pedido = 0;
  let ultimo = 0;
  const DUR = 0.36; // cada ladrilho

  const css = getComputedStyle(document.documentElement);
  const flash = css.getPropertyValue('--hero-titulo').trim() || '#f1d9a8';
  const brilho = css.getPropertyValue('--papel').trim() || '#f4ecdf';

  // a foto chega como ImageBitmap de um Blob (decodifica fora da linha principal)
  const pronto = fetch(src)
    .then((r) => r.blob())
    .then((b) => createImageBitmap(b))
    .then((bmp) => { foto = bmp; desenha(); })
    .catch(() => {});

  function redimensiona() {
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    if (!W || !H) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    cols = W < 260 ? 6 : 8;
    lado = W / cols;
    rows = Math.ceil(H / lado);
    // ordem: do rosto (centro, um quarto da altura) para fora, com um pouco de sorte
    let s = 7;
    const sorte = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    ordem = [];
    let maior = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const dx = (c + 0.5) / cols - 0.5;
        const dy = ((r + 0.5) * lado) / H - 0.26;
        const d = Math.hypot(dx * (W / H), dy);
        const atraso = d * 0.95 + sorte() * 0.22;
        ordem.push(atraso);
        maior = Math.max(maior, atraso);
      }
    }
    fim = maior + DUR;
    desenha();
  }

  // recorte da foto em "cover" com o mesmo enquadramento do <img> (object-position 50% posY)
  function fonte() {
    const fw = foto.width, fh = foto.height;
    const esc = Math.max(W / fw, H / fh);
    const sw = W / esc, sh = H / esc;
    return { sx: (fw - sw) / 2, sy: (fh - sh) * posY, esc };
  }

  function desenha() {
    if (!W) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!foto || t <= 0) return;
    const f = fonte();
    for (let r = 0, i = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++, i++) {
        const u = Math.min(1, Math.max(0, (t - ordem[i]) / DUR));
        if (u <= 0) continue;
        const x = c * lado, y = r * lado;
        const h = Math.min(lado, H - y);
        // o ladrilho vira em volta do eixo vertical: abre de uma fresta até a largura inteira
        const abre = Math.sin((u * Math.PI) / 2);
        const w = lado * abre;
        const xm = x + (lado - w) / 2;
        ctx.drawImage(foto, f.sx + x / f.esc, f.sy + y / f.esc, lado / f.esc, h / f.esc, xm, y, w + 0.6, h + 0.6);
        // o reflexo: acende no lima, passa pelo claro e some
        if (u < 1) {
          const a = Math.pow(1 - u, 1.6);
          ctx.globalAlpha = a;
          ctx.fillStyle = u < 0.45 ? flash : brilho;
          ctx.fillRect(xm, y, w + 0.6, h + 0.6);
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  function passo(agora) {
    pedido = 0;
    const dt = Math.min(0.05, ultimo ? (agora - ultimo) / 1000 : 0.016);
    ultimo = agora;
    const vel = alvo > t ? 1 : 1.7; // esconder é mais rápido
    t = alvo > t ? Math.min(alvo, t + dt * vel) : Math.max(alvo, t - dt * vel);
    desenha();
    if (t !== alvo) pedido = requestAnimationFrame(passo);
    else aoTerminar?.(t >= fim);
  }
  function anda() {
    if (!pedido) {
      ultimo = 0;
      pedido = requestAnimationFrame(passo);
    }
  }

  redimensiona();
  return {
    pronto,
    redimensiona,
    revela(instantaneo) {
      alvo = fim;
      if (instantaneo) { t = fim; desenha(); aoTerminar?.(true); return; }
      anda();
    },
    esconde(instantaneo) {
      alvo = 0;
      if (instantaneo) { t = 0; desenha(); aoTerminar?.(false); return; }
      anda();
    },
  };
}
