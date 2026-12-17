// O globo espelhado do hero: ladrilhos de espelho (InstancedMesh) numa esfera que gira devagar pendurada numa corrente,
// refletindo uma sala nas cores do tema, e os pontos de luz que ele joga na parede do fundo (que é o próprio hero: os
// pontos passam por cima do título). Tudo ao vivo no Three.js, sem textura nem modelo.
//
// criarGlobo({ canvas, modo: 'hero' | 'rodape', reduzido, fundo: variável CSS da cor da sala, ceu })
// ceu: o globo do hero pendurado num céu de fim de tarde. Reflete o céu, as nuvens pêssego e o chão; sem pontos de
// luz no céu (no fundo claro eles viravam confete).
// O mouse mexe na bola (no hero e no rodapé): passar por ela dá um tapa (gira e balança) e dá para arrastá-la, que segue
// no embalo ao soltar.
//   → { acende(), ativo(bool), empurra(vel), redimensiona() }
import * as THREE from 'three';

// cores do tema (as mesmas variáveis do CSS), em sRGB 0–1: o shader faz a conta direto nelas
function cor(nome) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(v) || [0, '80', '80', '80'];
  return new THREE.Vector3(parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255);
}

// sorteio com semente: o globo sai igual em toda visita (e nos prints)
function sorteio(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VERT_LADRILHO = /* glsl */ `
  attribute float aSorte;
  varying vec3 vN;
  varying vec3 vW;
  varying vec2 vUv;
  varying float vSorte;
  void main() {
    mat4 m = modelMatrix * instanceMatrix;
    vec4 w = m * vec4(position, 1.0);
    vN = normalize(mat3(m) * vec3(0.0, 0.0, 1.0));
    vW = w.xyz;
    vUv = uv;
    vSorte = aSorte;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const FRAG_LADRILHO = /* glsl */ `
  uniform vec3 uFundo;
  uniform vec3 uTitulo;
  uniform vec3 uDestaque;
  uniform vec3 uPapel;
  uniform vec3 uTinta;
  uniform vec3 uLuz;
  uniform float uTempo;
  uniform float uLiga;
  uniform float uCeu;
  varying vec3 vN;
  varying vec3 vW;
  varying vec2 vUv;
  varying float vSorte;

  // a sala em volta do globo, vista pelo reflexo: paredes prateadas na cor da seção, chão e teto escuros, luzinhas
  // espalhadas e o refletor do teto. As luzes de cor (título e destaque) chegam quebradas: cada espelho é colado um
  // pouco torto, então numa mesma região uns acendem e outros não
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec3 sala(vec3 r) {
    float az = atan(r.z, r.x);
    vec3 parede = mix(vec3(0.72, 0.71, 0.78), uFundo, 0.36);
    vec3 c = mix(uTinta * 0.55 + uFundo * 0.2, parede, smoothstep(-0.6, -0.05, r.y));
    c = mix(c, uTinta * 0.6 + uFundo * 0.3, smoothstep(0.45, 0.95, r.y));
    // o que há pela sala, em pedaços pequenos: vizinhos pegam pedaços mais claros e mais escuros
    vec2 gm = vec2(az * 5.0, r.y * 6.5);
    float m = hash(floor(gm));
    c *= 0.48 + 1.0 * m * m;
    // as luzes de cor, de trás e dos lados, quebradas espelho a espelho
    float qual = hash(floor(gm) + 11.3);
    float luzA = smoothstep(0.6, 0.92, dot(r, normalize(vec3(-0.7, -0.25, -0.65))));
    float luzB = smoothstep(0.6, 0.92, dot(r, normalize(vec3(0.75, -0.2, -0.62))));
    c = mix(c, uTitulo, luzA * step(0.58, qual) * 0.92);
    c = mix(c, uDestaque, luzB * step(qual, 0.42) * 0.92);
    // luzinhas pela sala: o espelho que acerta uma delas acende
    vec2 g = vec2(az * 8.0, r.y * 10.0);
    float h = hash(floor(g));
    vec2 f = fract(g) - 0.5;
    float ponto = smoothstep(0.34, 0.12, length(f)) * step(0.83, h);
    c = mix(c, mix(uPapel, uTitulo, step(0.94, h)) * 1.15, ponto);
    // o refletor do teto
    c += vec3(1.0, 0.98, 0.93) * 1.8 * uLiga * smoothstep(0.972, 0.995, dot(r, uLuz));
    return c;
  }

  // o céu em volta do globo: azul que clareia no horizonte, nuvens pêssego numa faixa acima dele e um chão escuro
  float ruido(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  vec3 ceu(vec3 r) {
    float az = atan(r.z, r.x);
    // prata: o céu chega mais claro que é, e o chão é um azul médio, não preto
    vec3 horizonte = mix(uFundo, uTitulo, 0.6);
    vec3 c = mix(horizonte, mix(uFundo, uTitulo, 0.12), smoothstep(0.02, 0.75, r.y));
    vec3 chao = mix(uTinta, uFundo, 0.72);
    c = mix(chao, c, smoothstep(-0.45, -0.02, r.y));
    // nuvens: ruído esticado na horizontal, só numa faixa acima do horizonte e na frente (a luz vem de lá)
    float n = ruido(vec2(az * 2.4, r.y * 4.5)) * 0.65 + ruido(vec2(az * 6.0 + 3.1, r.y * 12.0)) * 0.35;
    float faixa = smoothstep(-0.08, 0.1, r.y) * smoothstep(0.8, 0.36, r.y);
    float nuvem = smoothstep(0.44, 0.6, n) * faixa;
    vec3 corN = mix(uDestaque * 0.92, mix(uDestaque, uTitulo, 0.65), smoothstep(0.66, 0.85, n));
    c = mix(c, corN, nuvem);
    // espelho de verdade tem contraste: uns pegam o céu claro, outros um pedaço escuro do chão ou da sombra
    vec2 gm = vec2(az * 7.0, r.y * 9.0);
    float m = hash(floor(gm));
    c *= 0.7 + 0.6 * m;
    c = mix(c, uTinta, step(0.9, hash(floor(gm) + 4.7)) * 0.55);
    // o sol baixo
    c += vec3(1.0, 0.97, 0.9) * 1.7 * uLiga * smoothstep(0.972, 0.995, dot(r, uLuz));
    return c;
  }

  void main() {
    vec3 n = normalize(vN);
    vec3 v = normalize(vW - cameraPosition);
    vec3 r = reflect(v, n);
    vec3 c = (uCeu > 0.5 ? ceu(r) : sala(r)) * (0.45 + 0.55 * uLiga);
    // borda do globo: o espelho rasante reflete mais (fresnel)
    float rasante = pow(1.0 - max(dot(-v, n), 0.0), 3.0);
    c = mix(c, c * 1.25 + uFundo * 0.25, rasante);
    // cintilação: o ladrilho acende quando o reflexo cruza o refletor, e alguns piscam sozinhos
    float pisca = pow(max(dot(r, uLuz), 0.0), 90.0) * (0.5 + 0.5 * sin(uTempo * 2.2 + vSorte * 41.0));
    float estrela = step(0.985, fract(vSorte * 97.0 + floor(uTempo * 1.6 + vSorte * 13.0) * 0.618));
    c += vec3(1.0, 0.99, 0.94) * (pisca * 2.6 + estrela * 0.9) * uLiga;
    // prata que varia de ladrilho para ladrilho (no céu, mais: é o que faz parecer espelho e não azulejo)
    c *= uCeu > 0.5 ? 0.78 + 0.42 * vSorte * vSorte : 0.86 + 0.24 * vSorte;
    // bisel: a borda do espelho escurece até o rejunte
    vec2 q = min(vUv, 1.0 - vUv);
    c *= mix(0.38, 1.0, smoothstep(0.0, 0.12, min(q.x, q.y)));
    gl_FragColor = vec4(c, 1.0);
  }
`;

const VERT_PONTO = /* glsl */ `
  attribute float aBrilho;
  attribute float aTam;
  attribute float aTom;
  attribute float aGiro;
  uniform float uEscala;
  varying float vBrilho;
  varying float vTom;
  varying float vGiro;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aTam * uEscala / -mv.z;
    vBrilho = aBrilho;
    vTom = aTom;
    vGiro = aGiro;
  }
`;

// cada ponto soma luz ao que está atrás (alfa 0): clareia o fundo escuro e o título, nunca escurece
const FRAG_PONTO = /* glsl */ `
  uniform vec3 uCorA;
  uniform vec3 uCorB;
  varying float vBrilho;
  varying float vTom;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0 || vBrilho < 0.002) discard;
    float miolo = smoothstep(1.0, 0.8, d);
    float halo = (1.0 - d) * 0.22;
    vec3 cor = mix(uCorA, uCorB, vTom);
    gl_FragColor = vec4(cor * (miolo * 0.95 + halo) * vBrilho, 0.0);
  }
`;

// no céu: uma mancha borrada e esticada (o reflexo de um espelho torto numa superfície longe), por cima do que está
// atrás, na cor da luz
const FRAG_MANCHA = /* glsl */ `
  uniform vec3 uCorA;
  uniform vec3 uCorB;
  varying float vBrilho;
  varying float vTom;
  varying float vGiro;
  void main() {
    if (vBrilho < 0.002) discard;
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float s = sin(vGiro);
    float k = cos(vGiro);
    p = mat2(k, -s, s, k) * p;
    // mais comprida que alta, com o miolo um pouco de lado (a luz arrasta)
    float d = length(vec2(p.x + 0.12, p.y * 2.6));
    float a = smoothstep(0.95, 0.2, d) * min(1.0, vBrilho * 1.7) * 0.8;
    if (a < 0.004) discard;
    vec3 cor = mix(uCorA, uCorB, vTom);
    gl_FragColor = vec4(cor * a, a);
  }
`;

// o brilho em estrela: o espelho que joga o refletor do teto direto em quem olha vira uma estrela de quatro pontas
const VERT_ESTRELA = /* glsl */ `
  attribute float aForca;
  attribute float aGiro;
  uniform float uEscala;
  varying float vForca;
  varying float vGiro;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aForca > 0.01 ? uEscala * (0.45 + 0.55 * aForca) / -mv.z : 0.0;
    vForca = aForca;
    vGiro = aGiro;
  }
`;
const FRAG_ESTRELA = /* glsl */ `
  varying float vForca;
  varying float vGiro;
  void main() {
    if (vForca < 0.01) discard;
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float s = sin(vGiro);
    float k = cos(vGiro);
    p = mat2(k, -s, s, k) * p;
    float a = abs(p.x);
    float b = abs(p.y);
    float raios = exp(-b * 70.0) * pow(max(0.0, 1.0 - a), 1.5) + exp(-a * 70.0) * pow(max(0.0, 1.0 - b), 1.5);
    float diagonais = (exp(-abs(p.x - p.y) * 50.0) + exp(-abs(p.x + p.y) * 50.0)) * pow(max(0.0, 1.0 - length(p) * 2.2), 2.0) * 0.4;
    float miolo = exp(-dot(p, p) * 90.0) + exp(-dot(p, p) * 14.0) * 0.25;
    float v = (raios * 1.7 + diagonais * 1.4 + miolo * 1.6) * sqrt(vForca);
    gl_FragColor = vec4(vec3(1.0, 0.98, 0.93) * v, 0.0);
  }
`;

// onde fica o globo em cada modo: centro (fração da tela) e diâmetro (fração da altura)
export function quadro(modo, w, h) {
  const retrato = w / h < 0.9;
  if (modo === 'rodape') {
    const d = retrato ? Math.min(0.78 * w, 0.42 * h) : Math.min(0.62 * h, 0.4 * w);
    return { cx: 0.5, cy: retrato ? 0.56 : 0.58, diam: d / h };
  }
  // hero: pendurado no céu no meio, acima do BRILHO; a parte de baixo passa na frente das letras
  if (retrato) {
    const d = Math.min(0.46 * w, 0.21 * h);
    return { cx: 0.5, cy: 0.195, diam: d / h };
  }
  const d = Math.min(0.335 * h, 0.26 * w);
  return { cx: 0.5, cy: 0.272, diam: d / h };
}

export function criarGlobo({ canvas, modo = 'hero', reduzido = false, fundo = '--hero', ceu: noCeu = false }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null; // sem WebGL: fica o hero sem o globo (o título e a cor seguram)
  }
  renderer.setClearColor(0x000000, 0);
  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  const TAN = Math.tan(THREE.MathUtils.degToRad(15));
  const PAREDE = -5.5; // z da parede do fundo (o globo fica em z = 0, raio 1)

  const cores = noCeu
    ? { fundo: cor('--ceu'), titulo: cor('--ceu-titulo'), destaque: cor('--nuvem'), papel: cor('--ceu-titulo'), tinta: cor('--ceu-tinta') }
    : { fundo: cor(fundo), titulo: cor('--hero-titulo'), destaque: cor('--destaque'), papel: cor('--papel'), tinta: cor('--tinta') };

  // ---------- os ladrilhos ----------
  const sorte = sorteio(1607);
  const R = 1;
  const PASSO = 0.083; // de centro a centro
  const LADO = 0.072;
  const ladrilhos = [];
  const aneis = Math.round((Math.PI * R) / PASSO);
  for (let i = 0; i < aneis; i++) {
    const lat = -Math.PI / 2 + ((i + 0.5) * Math.PI) / aneis;
    const raio = Math.cos(lat) * R;
    const n = Math.max(3, Math.round((2 * Math.PI * raio) / PASSO));
    const largura = Math.min(LADO, (2 * Math.PI * raio) / n - 0.011);
    const fase = sorte() * Math.PI * 2;
    for (let j = 0; j < n; j++) ladrilhos.push({ lat, lon: fase + (j * 2 * Math.PI) / n, largura });
  }
  const geo = new THREE.PlaneGeometry(1, 1);
  const uLadrilho = {
    uFundo: { value: cores.fundo }, uTitulo: { value: cores.titulo }, uDestaque: { value: cores.destaque },
    uPapel: { value: cores.papel }, uTinta: { value: cores.tinta },
    uLuz: { value: new THREE.Vector3(0.1, 1, 0.34).normalize() },
    uTempo: { value: 0 }, uLiga: { value: reduzido ? 1 : 0 }, uCeu: { value: noCeu ? 1 : 0 },
  };
  const malha = new THREE.InstancedMesh(
    geo,
    new THREE.ShaderMaterial({ uniforms: uLadrilho, vertexShader: VERT_LADRILHO, fragmentShader: FRAG_LADRILHO }),
    ladrilhos.length,
  );
  const sortes = new Float32Array(ladrilhos.length);
  const normais = new Float32Array(ladrilhos.length * 3); // normal de cada ladrilho no espaço do globo
  const lugares = new Float32Array(ladrilhos.length * 3); // centro de cada ladrilho no espaço do globo
  const boneco = new THREE.Object3D();
  const alvo = new THREE.Vector3();
  ladrilhos.forEach((l, i) => {
    const nx = Math.cos(l.lat) * Math.sin(l.lon);
    const ny = Math.sin(l.lat);
    const nz = Math.cos(l.lat) * Math.cos(l.lon);
    boneco.position.set(nx * R, ny * R, nz * R);
    lugares.set([nx * R, ny * R, nz * R], i * 3);
    alvo.set(nx * 2, ny * 2, nz * 2);
    boneco.lookAt(alvo);
    // cada espelho colado um pouco torto: vizinhos refletem pedaços diferentes da sala
    const torto = noCeu ? 0.12 : 0.26;
    boneco.rotateX((sorte() - 0.5) * torto);
    boneco.rotateY((sorte() - 0.5) * torto);
    boneco.scale.set(l.largura, LADO, 1);
    boneco.updateMatrix();
    malha.setMatrixAt(i, boneco.matrix);
    sortes[i] = sorte();
    const nn = new THREE.Vector3(0, 0, 1).applyQuaternion(boneco.quaternion);
    normais.set([nn.x, nn.y, nn.z], i * 3);
  });
  geo.setAttribute('aSorte', new THREE.InstancedBufferAttribute(sortes, 1));
  malha.instanceMatrix.needsUpdate = true;

  // miolo escuro atrás dos espelhos (o rejunte)
  const miolo = new THREE.Mesh(
    new THREE.SphereGeometry(R * 0.985, 48, 32),
    new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(cores.tinta.x * 0.6, cores.tinta.y * 0.6, cores.tinta.z * 0.6, THREE.SRGBColorSpace) }),
  );

  // corrente e o encaixe no alto do globo; a corrente some antes de chegar à nav
  const corMetal = new THREE.Vector3(
    cores.tinta.x * 0.5 + cores.papel.x * 0.3, cores.tinta.y * 0.5 + cores.papel.y * 0.3, cores.tinta.z * 0.5 + cores.papel.z * 0.3,
  );
  // some pela altura na tela (uSome, em NDC): no hero antes da nav, no rodapé antes da seção de cima
  const uCorrente = { uCor: { value: corMetal }, uSome: { value: new THREE.Vector2(0.4, 0.84) } };
  const corrente = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0075, 0.0075, 1, 8, 1, true),
    new THREE.ShaderMaterial({
      uniforms: uCorrente,
      vertexShader: 'varying float vY; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vY = gl_Position.y / gl_Position.w; }',
      fragmentShader: 'uniform vec3 uCor; uniform vec2 uSome; varying float vY; void main() { gl_FragColor = vec4(uCor, 1.0 - smoothstep(uSome.x, uSome.y, vY)); }',
      transparent: true, depthWrite: false,
    }),
  );
  const metal = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(corMetal.x, corMetal.y, corMetal.z, THREE.SRGBColorSpace) });
  const encaixe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.1, 20), metal);

  const globo = new THREE.Group();
  globo.add(malha, miolo);
  const pendulo = new THREE.Group(); // gira em volta do ponto em que a corrente prende
  pendulo.add(globo, corrente, encaixe);
  cena.add(pendulo);

  // ---------- os pontos de luz na parede ----------
  // um ponto por espelho que pega o refletor do teto e devolve a luz para a parede do fundo
  const emissores = [];
  for (let i = 0; i < ladrilhos.length; i++) emissores.push(i);
  const nP = emissores.length;
  const posP = new Float32Array(nP * 3);
  const brilhoP = new Float32Array(nP);
  const tamP = new Float32Array(nP);
  const tomP = new Float32Array(nP);
  const sorteP = new Float32Array(nP);
  const giroP = new Float32Array(nP);
  for (let k = 0; k < nP; k++) {
    tomP[k] = sorte() < 0.62 ? sorte() * 0.25 : 0.7 + sorte() * 0.3;
    sorteP[k] = 0.55 + sorte() * 0.45;
    giroP[k] = (sorte() - 0.5) * 0.9;
  }
  const geoP = new THREE.BufferGeometry();
  geoP.setAttribute('position', new THREE.BufferAttribute(posP, 3).setUsage(THREE.DynamicDrawUsage));
  geoP.setAttribute('aBrilho', new THREE.BufferAttribute(brilhoP, 1).setUsage(THREE.DynamicDrawUsage));
  geoP.setAttribute('aTam', new THREE.BufferAttribute(tamP, 1).setUsage(THREE.DynamicDrawUsage));
  geoP.setAttribute('aTom', new THREE.BufferAttribute(tomP, 1));
  geoP.setAttribute('aGiro', new THREE.BufferAttribute(giroP, 1));
  const uPonto = noCeu
    ? { uEscala: { value: 1 }, uCorA: { value: cores.titulo }, uCorB: { value: cores.destaque } }
    : { uEscala: { value: 1 }, uCorA: { value: cores.titulo }, uCorB: { value: cores.papel } };
  const pontos = new THREE.Points(
    geoP,
    new THREE.ShaderMaterial(noCeu
      ? {
        uniforms: uPonto, vertexShader: VERT_PONTO, fragmentShader: FRAG_MANCHA,
        transparent: true, depthWrite: false,
        blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
      }
      : {
        uniforms: uPonto, vertexShader: VERT_PONTO, fragmentShader: FRAG_PONTO,
        transparent: true, depthWrite: false,
        blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      }),
  );
  pontos.frustumCulled = false;
  if (!noCeu) cena.add(pontos);

  const nE = ladrilhos.length;
  const posE = new Float32Array(nE * 3);
  const forcaE = new Float32Array(nE);
  const giroE = new Float32Array(nE);
  const sorteE = new Float32Array(nE);
  for (let k = 0; k < nE; k++) sorteE[k] = sorte();
  const geoE = new THREE.BufferGeometry();
  geoE.setAttribute('position', new THREE.BufferAttribute(posE, 3).setUsage(THREE.DynamicDrawUsage));
  geoE.setAttribute('aForca', new THREE.BufferAttribute(forcaE, 1).setUsage(THREE.DynamicDrawUsage));
  geoE.setAttribute('aGiro', new THREE.BufferAttribute(giroE, 1).setUsage(THREE.DynamicDrawUsage));
  const uEstrela = { uEscala: { value: 1 } };
  const estrelas = new THREE.Points(
    geoE,
    new THREE.ShaderMaterial({
      uniforms: uEstrela, vertexShader: VERT_ESTRELA, fragmentShader: FRAG_ESTRELA,
      transparent: true, depthWrite: false, depthTest: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    }),
  );
  estrelas.frustumCulled = false;
  estrelas.renderOrder = 10;
  cena.add(estrelas);

  // ---------- medidas ----------
  let W = 1;
  let H = 1;
  let ancora = 0; // y do ponto em que a corrente prende (acima da tela)
  let centroY = 0;
  function redimensiona() {
    W = canvas.clientWidth || innerWidth;
    H = canvas.clientHeight || innerHeight;
    // no celular o teto é 1,5 (os ladrilhos continuam nítidos e a GPU sobra para a rolagem)
    const dpr = Math.min(devicePixelRatio || 1, W < 800 || document.documentElement.classList.contains('toque') ? 1.5 : 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    const q = quadro(modo, W, H);
    // distância da câmera que dá ao globo o diâmetro pedido
    const dist = 1 / (q.diam * TAN);
    camera.aspect = W / H;
    camera.position.set(0, 0, dist);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    const meiaAltura = dist * TAN;
    const meiaLargura = meiaAltura * camera.aspect;
    centroY = (1 - 2 * q.cy) * meiaAltura;
    const centroX = (2 * q.cx - 1) * meiaLargura;
    ancora = meiaAltura + 0.3;
    pendulo.position.set(centroX, ancora, 0);
    globo.position.set(0, centroY - ancora, 0);
    const comp = ancora - (centroY + R) - 0.04;
    corrente.scale.set(1, Math.max(0.01, comp), 1);
    corrente.position.set(0, -comp / 2, 0);
    encaixe.position.set(0, centroY - ancora + R + 0.02, 0);
    // tamanho do ponto em px: proporcional à altura do canvas
    uPonto.uEscala.value = H * dpr * 0.0105;
    uEstrela.uEscala.value = H * dpr * 0.75 * (modo === 'hero' ? 1 : 0.85);
    // a corrente some acima do globo: no hero chega perto da nav; no rodapé fica curta
    const topo = 1 - 2 * (q.cy - q.diam / 2);
    uCorrente.uSome.value.set(topo + 0.06, modo === 'hero' ? 0.84 : Math.min(0.7, topo + 0.3));
    pinta();
  }

  // ---------- movimento ----------
  let giro = 0;
  const BASE = THREE.MathUtils.degToRad(12); // o giro de sempre
  let omega = BASE; // o giro agora (rad/s): o tapa e o arrasto mudam, e ele volta devagar ao de sempre
  let extra = 0; // giro a mais enquanto a página rola
  const mola = { z: 0, vz: 0 }; // o balanço do pêndulo (só para os lados)
  let liga = reduzido ? 1 : 0;
  let ligaAlvo = reduzido ? 1 : 0;
  let ligadoEm = 0;
  let tempo = 0;

  const L = new THREE.Vector3(0.1, 1, 0.34).normalize(); // de onde vem a luz que bate no globo (refletor no teto)
  const q = new THREE.Quaternion();
  const centro = new THREE.Vector3();
  const nW = new THREE.Vector3();
  const pW = new THREE.Vector3();

  function atualizaPontos() {
    globo.getWorldQuaternion(q);
    globo.getWorldPosition(centro);
    for (let k = 0; k < nP; k++) {
      const i = emissores[k];
      nW.set(normais[i * 3], normais[i * 3 + 1], normais[i * 3 + 2]).applyQuaternion(q);
      const ndl = nW.dot(L);
      let b = 0;
      if (!noCeu && ndl > 0.04) {
        // reflexo: R = 2(n·L)n − L
        const rx = 2 * ndl * nW.x - L.x;
        const ry = 2 * ndl * nW.y - L.y;
        const rz = 2 * ndl * nW.z - L.z;
        if (rz < -0.1) {
          const px = centro.x + nW.x * R;
          const py = centro.y + nW.y * R;
          const pz = centro.z + nW.z * R;
          const t = (PAREDE - pz) / rz;
          posP[k * 3] = px + t * rx;
          posP[k * 3 + 1] = py + t * ry;
          posP[k * 3 + 2] = PAREDE;
          // luz mais fraca no raio rasante e longe do globo; o feixe abre com a distância
          b = Math.pow(ndl, 0.6) * Math.min(1, -rz * 1.8) * sorteP[k] * Math.max(0, 1 - t / (noCeu ? 10 : 18)) * 1.25;
          tamP[k] = noCeu ? 34 + t * 5 : 9 + t * 1.5;
        }
      }
      brilhoP[k] = b * liga;

      // a estrela: o reflexo do refletor que cai bem na câmera
      pW.set(lugares[i * 3], lugares[i * 3 + 1], lugares[i * 3 + 2]).applyQuaternion(q).add(centro);
      let vx = pW.x - camera.position.x;
      let vy = pW.y - camera.position.y;
      let vz = pW.z - camera.position.z;
      const vl = Math.hypot(vx, vy, vz);
      vx /= vl; vy /= vl; vz /= vl;
      const vn = vx * nW.x + vy * nW.y + vz * nW.z;
      let e = 0;
      if (vn < -0.3) {
        const g = (vx - 2 * vn * nW.x) * L.x + (vy - 2 * vn * nW.y) * L.y + (vz - 2 * vn * nW.z) * L.z;
        if (g > 0.984) e = Math.pow((g - 0.984) / 0.016, 1.6) * (0.7 + 0.3 * Math.sin(tempo * 5 + sorteE[k] * 40));
      }
      forcaE[k] = e * liga;
      if (e > 0) {
        posE[k * 3] = pW.x; posE[k * 3 + 1] = pW.y; posE[k * 3 + 2] = pW.z;
        giroE[k] = (sorteE[k] - 0.5) * 0.5 + tempo * 0.35;
      }
    }
    geoE.attributes.position.needsUpdate = true;
    geoE.attributes.aForca.needsUpdate = true;
    geoE.attributes.aGiro.needsUpdate = true;
    geoP.attributes.position.needsUpdate = true;
    geoP.attributes.aBrilho.needsUpdate = true;
    geoP.attributes.aTam.needsUpdate = true;
  }

  function pinta() {
    pendulo.rotation.set(0, 0, mola.z);
    globo.rotation.y = giro;
    cena.updateMatrixWorld();
    atualizaPontos();
    uLadrilho.uTempo.value = tempo;
    uLadrilho.uLiga.value = liga;
    if (compilado) renderer.render(cena, camera);
  }

  // ---------- o mouse ----------
  // Uma bola pesada pendurada: o motor gira devagar e sempre igual. A mão que passa por cima dela (só dentro da bola)
  // arrasta a superfície pelo atrito: o giro puxa para a velocidade da mão, macio, e depois volta ao do motor em ~3 s,
  // sem tranco nem inversão seca. O mesmo gesto dá um empurrão pequeno no pêndulo (balança para os lados, poucos
  // graus, assenta em duas idas e voltas). Arrastar segura a bola e gira na mão; ao soltar, segue no embalo.
  // A velocidade do cursor é filtrada (a dos eventos vem aos trancos).
  const interage = !reduzido;
  const cursor = { x: -1e4, y: -1e4, px: 0, tem: false, vx: 0 };
  const arrasto = { ativo: false, id: 0, x: 0, raio: 1, alvo: 0, vel: 0, ultimo: 0 };
  const lim = (v, a) => Math.max(-a, Math.min(a, v));
  // a bola na tela (o mundo encolhe e desce com a rolagem: o retângulo do canvas já traz isso)
  function bolaNaTela() {
    const r = canvas.getBoundingClientRect();
    const qd = quadro(modo, W, H);
    return { x: r.left + qd.cx * r.width, y: r.top + qd.cy * r.height, raio: (qd.diam * r.height) / 2 };
  }
  const naBola = (x, y, b = bolaNaTela()) => Math.hypot(x - b.x, y - b.y) < b.raio;
  if (interage) {
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      cursor.x = e.clientX;
      cursor.y = e.clientY;
      if (!cursor.tem) { cursor.px = cursor.x; cursor.tem = true; }
      if (!arrasto.ativo) canvas.style.cursor = naBola(e.clientX, e.clientY) ? 'grab' : '';
    }, { passive: true });
    canvas.addEventListener('pointerdown', (e) => {
      const b = bolaNaTela();
      if (!naBola(e.clientX, e.clientY, b)) return;
      Object.assign(arrasto, { ativo: true, id: e.pointerId, x: e.clientX, raio: b.raio, alvo: giro, vel: omega, ultimo: performance.now() });
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!arrasto.ativo || e.pointerId !== arrasto.id) return;
      // a superfície acompanha a mão (um pouco menos que 1:1: a bola é pesada)
      arrasto.alvo += ((e.clientX - arrasto.x) / arrasto.raio) * 0.85;
      arrasto.x = e.clientX;
      arrasto.ultimo = performance.now();
    });
    const solta = (e) => {
      if (!arrasto.ativo || e.pointerId !== arrasto.id) return;
      arrasto.ativo = false;
      // o embalo é o do fim do gesto: parou antes de soltar, sobra pouco
      const parado = (performance.now() - arrasto.ultimo) / 1000;
      omega = lim(arrasto.vel * Math.exp(-parado / 0.12), 6);
      canvas.style.cursor = e.pointerType === 'mouse' && naBola(e.clientX, e.clientY) ? 'grab' : '';
    };
    canvas.addEventListener('pointerup', solta);
    canvas.addEventListener('pointercancel', solta);
  }

  let ativo = false;
  let ultimo = 0;
  let pedido = 0;
  function quadroLoop(agora) {
    pedido = 0;
    if (!ativo) return;
    const dt = Math.min(0.05, ultimo ? (agora - ultimo) / 1000 : 0.016);
    ultimo = agora;
    tempo += dt;
    if (!reduzido) {
      // velocidade do cursor, filtrada (px/s)
      if (cursor.tem) {
        const v = (cursor.x - cursor.px) / dt;
        cursor.vx += (v - cursor.vx) * (1 - Math.exp(-dt * 14));
        cursor.px = cursor.x;
      }
      if (arrasto.ativo) {
        // segurando: o giro persegue a mão, macio; a velocidade medida vira o embalo de soltar
        const antes = giro;
        giro += (arrasto.alvo - giro) * (1 - Math.exp(-dt * 16));
        arrasto.vel += ((giro - antes) / dt - arrasto.vel) * (1 - Math.exp(-dt * 10));
      } else {
        // a mão passando por cima: atrito puxa o giro para a velocidade da superfície sob ela
        let atrito = 0;
        if (interage && cursor.tem && Math.abs(cursor.vx) > 30) {
          const b = bolaNaTela();
          if (naBola(cursor.x, cursor.y, b)) {
            atrito = 1;
            const sup = lim(cursor.vx / b.raio, 5);
            omega += (sup - omega) * (1 - Math.exp(-dt * 3.2));
            mola.vz = lim(mola.vz + (cursor.vx / b.raio) * 0.035 * dt, 0.1);
          }
        }
        // o motor traz de volta ao giro de sempre, devagar (constante de ~1,2 s)
        if (!atrito) omega += (BASE - omega) * (1 - Math.exp(-dt * 0.8));
        extra += (0 - extra) * Math.min(1, dt * 1.6);
        giro += (omega + extra) * dt;
      }
      // pêndulo pesado: período ~2,6 s, assenta em duas idas e voltas, poucos graus (o teto está na velocidade, não na
      // posição: nada bate num limite)
      mola.vz += (-5.8 * mola.z - 1.5 * mola.vz) * dt;
      mola.z += mola.vz * dt;
      // a luz acende como refletor de palco: sobe, falha uma vez e firma
      if (ligaAlvo > 0) {
        const s = (agora - ligadoEm) / 1000;
        liga = s < 0.16 ? s / 0.16 * 0.75 : s < 0.3 ? 0.75 - (s - 0.16) / 0.14 * 0.5 : Math.min(1, 0.25 + (s - 0.3) / 0.45 * 0.75);
      }
    }
    pinta();
    pedido = requestAnimationFrame(quadroLoop);
  }

  // os shaders compilam fora da thread principal (KHR_parallel_shader_compile): a abertura não trava esperando a GPU
  let compilado = false;
  const primeiro = () => { compilado = true; pinta(); };
  renderer.compileAsync(cena, camera).then(primeiro, primeiro);
  redimensiona();
  let espera;
  addEventListener('resize', () => {
    clearTimeout(espera);
    espera = setTimeout(redimensiona, 80);
  });

  return {
    canvas,
    redimensiona,
    // liga o refletor (abertura do hero)
    acende() {
      ligaAlvo = 1;
      ligadoEm = performance.now();
      if (reduzido) { liga = 1; pinta(); }
    },
    // roda só quando aparece; parado, o canvas fica com o último quadro
    ativo(sim) {
      if (sim === ativo) return;
      ativo = sim;
      if (ativo && !reduzido && !pedido) {
        ultimo = 0;
        pedido = requestAnimationFrame(quadroLoop);
      } else if (ativo && reduzido) pinta();
    },
    // a rolagem dá um empurrão no giro
    empurra(vel) {
      extra = Math.min(2.2, Math.max(extra, Math.abs(vel) * 0.0035));
    },
  };
}
