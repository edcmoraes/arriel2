// Fluxo de ar: animação didática do caminho do ar pelo motor (botão "Fluxo de ar").
// Usa a API exposta pelo index.html em window.viewer.
//
// O caminho foi traçado sobre a geometria do próprio modelo: cada estação abaixo é um corte do
// canal de passagem do ar, do lado do eixo (cubo) até o lado da carcaça. Unidades do modelo;
// r é a distância ao eixo do gerador de gás, que passa por x = 0, y = EIXO_Y. O ar vai de -z para +z.
import * as THREE from 'three';

const V = window.viewer;
const $ = id => document.getElementById(id);
const EIXO_Y = 0.79;
const OPACIDADE_COM_FLUXO = 0.2;   // o motor fica translúcido para o ar aparecer
const DURACAO = 11;                // segundos para o ar atravessar o motor
const N_CAMINHOS = 420, N_AMOSTRAS = 320, PARTICULAS_POR_CAMINHO = 5, CAUDA = 16;

const ETAPAS = [
  { n: 1, t: 'Entrada de ar', p: [0, 1.22, -4.35] },
  { n: 2, t: 'Compressor axial', p: [0, 1.25, -3.54] },
  { n: 3, t: 'Compressor centrífugo', p: [0, 1.62, -1.68] },
  { n: 4, t: 'Câmara de combustão', p: [0, 1.80, -0.85] },
  { n: 5, t: 'Turbina do gerador de gás', p: [0, 1.36, 0.0] },
  { n: 6, t: 'Turbina livre (potência)', p: [0, 1.43, 1.45] },
  { n: 7, t: 'Escapamento', p: [0, 1.95, 3.7] },
];

// Estação: [zCubo, rCubo, zCarcaça, rCarcaça, temperatura 0..1, giro (rad), velocidade relativa]
const COMPRESSAO = [
  [-5.30, 0.15, -5.10, 1.45, 0.00, 0.0, 0.7],
  [-4.40, 0.14, -4.25, 0.95, 0.00, 0.0, 0.9],
  [-3.90, 0.30, -3.72, 0.59, 0.00, 0.0, 1.2],
  [-3.54, 0.33, -3.54, 0.55, 0.04, 0.2, 1.4],
  [-3.10, 0.40, -3.10, 0.60, 0.10, 0.5, 1.2],
  [-2.60, 0.38, -2.60, 0.59, 0.10, 0.55, 1.1],
  [-2.30, 0.40, -2.30, 0.50, 0.10, 0.55, 1.1],
  [-2.05, 0.48, -2.05, 0.56, 0.12, 0.65, 1.2],
  [-1.82, 0.53, -1.86, 0.58, 0.16, 0.95, 1.4],
  [-1.68, 0.67, -1.74, 0.71, 0.22, 1.35, 1.6],
  [-1.57, 0.92, -1.65, 0.95, 0.30, 1.75, 1.6],
  [-1.52, 1.15, -1.59, 1.18, 0.32, 1.95, 1.2],
];
// Parte do ar entra pela frente da câmara…
const RAMO_FRENTE = [
  [-1.42, 1.20, -1.46, 1.27, 0.32, 2.0, 0.8],
  [-1.38, 1.02, -1.44, 1.04, 0.32, 2.0, 0.7],
  [-1.36, 0.86, -1.42, 0.82, 0.33, 2.0, 0.7],
  [-1.22, 0.76, -1.22, 0.70, 0.50, 2.0, 0.6],
  [-1.10, 0.92, -1.14, 0.94, 0.85, 2.0, 0.5],
];
// …e parte contorna a câmara por fora e entra pelos furos de diluição.
const RAMO_FORA = [
  [-1.42, 1.30, -1.45, 1.36, 0.32, 2.0, 0.9],
  [-1.15, 1.31, -1.15, 1.40, 0.32, 2.0, 0.8],
  [-0.80, 1.36, -0.80, 1.40, 0.32, 2.0, 0.8],
  [-0.55, 1.31, -0.50, 1.34, 0.33, 2.0, 0.7],
  [-0.60, 1.16, -0.55, 1.18, 0.45, 2.0, 0.6],
];
// Dentro da câmara o ar dá uma volta (recirculação) enquanto queima.
function voltaCombustao(angIni, voltas) {
  const out = [], n = Math.round(voltas * 8);
  for (let i = 0; i <= n; i++) {
    const a = angIni - (i / n) * voltas * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    out.push([-0.86 + 0.10 * c, 0.99 + 0.08 * s, -0.86 + 0.23 * c, 0.99 + 0.20 * s,
      Math.min(1, 0.85 + i / n * 0.3), 2.0, 0.5]);
  }
  return out;
}
const TURBINAS = [
  [-0.42, 0.56, -0.38, 0.72, 0.97, 2.0, 0.9],
  [-0.12, 0.54, -0.12, 0.65, 0.92, 2.35, 1.4],
  [0.00, 0.50, 0.00, 0.61, 0.82, 2.55, 1.5],
  [0.16, 0.57, 0.16, 0.67, 0.76, 2.6, 1.3],
  [0.50, 0.57, 0.50, 0.68, 0.74, 2.6, 1.2],
  [0.82, 0.58, 0.82, 0.76, 0.72, 2.75, 1.3],
  [1.15, 0.57, 1.15, 0.80, 0.68, 3.0, 1.3],
  [1.45, 0.47, 1.45, 0.80, 0.60, 3.1, 1.3],
  [1.80, 0.46, 1.80, 0.86, 0.55, 3.14, 1.1],
  [2.10, 0.48, 2.10, 0.92, 0.54, 3.14, 1.0],
];
// Bocal de escapamento: em meia-lua e inclinado para cima.
// [z, topo externo, raio externo, topo interno, x da ponta, y da ponta]
const ESCAPE = [
  [2.65, 1.97, 1.09, 1.27, 0.95, 0.25],
  [3.30, 2.30, 1.25, 1.31, 0.97, 0.30],
  [3.80, 2.50, 1.36, 1.32, 1.07, 0.35],
  [4.50, 2.82, 1.48, 1.33, 1.15, 0.40],
  [5.30, 3.18, 1.62, 1.42, 1.25, 0.48],
  [6.30, 3.62, 1.80, 1.55, 1.36, 0.58],
];

const mix = (a, b, k) => a + (b - a) * k;
function catmull(a, b, c, d, t) {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
}
// interpola uma lista de vetores numéricos, `sub` pontos por trecho
function suavizar(lista, sub) {
  const out = [];
  for (let i = 0; i < lista.length - 1; i++) {
    const p0 = lista[Math.max(0, i - 1)], p1 = lista[i], p2 = lista[i + 1], p3 = lista[Math.min(lista.length - 1, i + 2)];
    for (let j = 0; j < sub; j++) out.push(p1.map((_, k) => catmull(p0[k], p1[k], p2[k], p3[k], j / sub)));
  }
  out.push(lista[lista.length - 1].slice());
  return out;
}

// Um caminho completo: ang (-π..π, 0 = topo) e u (0 = cubo, 1 = carcaça). Pontos [x, y, z, temp, vel].
function caminho(ang, u, porFora, voltas) {
  const ests = [...COMPRESSAO, ...(porFora ? RAMO_FORA : RAMO_FRENTE),
    ...voltaCombustao(porFora ? Math.PI * 0.2 : Math.PI * 1.0, voltas), ...TURBINAS];
  const giroFinal = TURBINAS[TURBINAS.length - 1][5];
  const cil = ests.map(e => [mix(e[0], e[2], u), mix(e[1], e[3], u), ang + e[5] - giroFinal, e[4], e[6]]);
  const pts = suavizar(cil, 10).map(([z, r, a, t, v]) => [Math.sin(a) * r, EIXO_Y + Math.cos(a) * r, z, t, v]);
  const s = Math.sign(ang) || 1, q = Math.abs(ang) / Math.PI * 0.86;
  const fim = ESCAPE.map(([z, topo, R, topoInt, px, py], i) => {
    const a = q * 2.18;                                         // arco externo
    const ex = Math.sin(a) * R, ey = topo - R + Math.cos(a) * R;
    const ix = px * q, iy = topoInt - (topoInt - py) * q * q;    // arco interno
    return [s * mix(ix, ex, u), mix(iy, ey, u), z, 0.52 - 0.004 * i, 1.1];
  });
  const cauda = suavizar([pts[pts.length - 8], pts[pts.length - 1], ...fim], 12).slice(13);
  return pts.concat(cauda);
}

// Reamostra em passos iguais de TEMPO, para a velocidade variar ao longo do motor.
function reamostrar(pts, n, destino, off) {
  const T = [0];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    T.push(T[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / Math.max(0.3, (a[4] + b[4]) / 2));
  }
  const total = T[T.length - 1];
  for (let i = 0, k = 0; i < n; i++) {
    const t = total * i / (n - 1);
    while (k < pts.length - 2 && T[k + 1] < t) k++;
    const f = Math.min(1, (t - T[k]) / Math.max(1e-6, T[k + 1] - T[k]));
    for (let c = 0; c < 4; c++) destino[off + i * 4 + c] = mix(pts[k][c], pts[k + 1][c], f);
  }
}

// sorteio repetível (a animação fica igual em todos os computadores)
let semente = 7;
const sorteio = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };

const uniforms = { uT: { value: 0 }, uTex: { value: null }, uPx: { value: 1 } };

function criarParticulas() {
  const dados = new Float32Array(N_CAMINHOS * N_AMOSTRAS * 4);
  for (let i = 0; i < N_CAMINHOS; i++) {
    const ang = ((i * 0.6180339887) % 1 * 2 - 1) * Math.PI;
    const u = 0.12 + 0.76 * sorteio();
    const porFora = i % 5 < 2;
    reamostrar(caminho(ang, u, porFora, porFora ? 1.0 : 1.35), N_AMOSTRAS, dados, i * N_AMOSTRAS * 4);
  }
  const tex = new THREE.DataTexture(dados, N_AMOSTRAS, N_CAMINHOS, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  uniforms.uTex.value = tex;

  const total = N_CAMINHOS * PARTICULAS_POR_CAMINHO * CAUDA;
  const attr = new Float32Array(total * 3);
  let o = 0;
  for (let i = 0; i < N_CAMINHOS; i++) {
    const f0 = sorteio();
    for (let k = 0; k < PARTICULAS_POR_CAMINHO; k++) {
      for (let c = CAUDA - 1; c >= 0; c--) { attr[o++] = i; attr[o++] = f0 + k / PARTICULAS_POR_CAMINHO; attr[o++] = c / CAUDA; }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(attr, 3)); // (caminho, fase, posição na cauda)
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `
      uniform sampler2D uTex; uniform float uT, uPx;
      varying vec4 vCor;
      vec3 rampa(float t) {
        vec3 a = vec3(.23,.62,1.), b = vec3(.33,.92,.80), c = vec3(1.,.36,.20), d = vec3(1.,.62,.16), e = vec3(1.,.95,.62);
        if (t < .32) return mix(a, b, t / .32);
        if (t < .50) return mix(b, c, (t - .32) / .18);
        if (t < .78) return mix(c, d, (t - .50) / .28);
        return mix(d, e, clamp((t - .78) / .22, 0., 1.));
      }
      void main() {
        float s = fract(position.y + uT) - position.z * .020;
        float x = clamp(s, 0., 1.) * ${(N_AMOSTRAS - 1).toFixed(1)};
        int i = int(floor(x)), l = int(position.x + .5);
        vec4 A = texelFetch(uTex, ivec2(i, l), 0);
        vec4 B = texelFetch(uTex, ivec2(min(i + 1, ${N_AMOSTRAS - 1}), l), 0);
        vec4 P = mix(A, B, fract(x));
        vec4 mv = modelViewMatrix * vec4(P.xyz, 1.);
        gl_Position = projectionMatrix * mv;
        float alfa = s < 0. ? 0. : smoothstep(0., .05, s) * (1. - smoothstep(.88, 1., s));
        vCor = vec4(rampa(P.w), alfa * pow(1. - position.z, 1.3));
        gl_PointSize = max(1.5, .042 * (1. - .55 * position.z) * uPx / -mv.z);
      }`,
    fragmentShader: `
      varying vec4 vCor;
      void main() {
        float d = length(gl_PointCoord - .5) * 2.;
        gl_FragColor = vec4(vCor.rgb, vCor.a * (1. - smoothstep(.55, 1., d)));
        if (gl_FragColor.a < .01) discard;
      }`,
  });
  const p = new THREE.Points(geo, mat);
  p.frustumCulled = false; p.renderOrder = 3;
  return p;
}

// Brilho da combustão: anel de manchas alaranjadas que tremulam dentro da câmara.
function criarChama() {
  const n = 72, a = new Float32Array(n * 3), f = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const ang = i / n * Math.PI * 2, r = 0.92 + 0.12 * sorteio();
    a.set([Math.sin(ang) * r, EIXO_Y + Math.cos(ang) * r, -0.95 + 0.25 * sorteio()], i * 3);
    f[i] = sorteio() * 6.28;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(a, 3));
  geo.setAttribute('fase', new THREE.BufferAttribute(f, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float fase; uniform float uT, uPx; varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mv;
        vA = .10 + .05 * sin(uT * 90. + fase) + .03 * sin(uT * 211. + fase * 3.);
        gl_PointSize = .5 * uPx / -mv.z;
      }`,
    fragmentShader: `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - .5) * 2.;
        gl_FragColor = vec4(1., .45, .08, vA * pow(max(0., 1. - d), 1.5));
      }`,
  });
  const p = new THREE.Points(geo, mat);
  p.frustumCulled = false; p.renderOrder = 2;
  return p;
}

function criarNumero(e) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fillStyle = '#1b1f24'; g.fill();
  g.lineWidth = 4; g.strokeStyle = '#f2a900'; g.stroke();
  g.fillStyle = '#fff'; g.font = 'bold 36px "Segoe UI", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(e.n, 32, 34);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, sizeAttenuation: false }));
  s.position.set(...e.p); s.scale.setScalar(0.026); s.renderOrder = 4;
  return s;
}

// ---------- Interface ----------
const estilo = document.createElement('style');
estilo.textContent = `
  #fluxoLeg { position: absolute; left: 12px; bottom: 12px; width: 226px; background: rgba(35,41,49,.92); border: 1px solid var(--line);
    border-radius: 12px; padding: 10px 12px; font-size: 13px; display: none; pointer-events: none; }
  body.fluxo-on #fluxoLeg { display: block; }
  #fluxoLeg b { display: block; margin-bottom: 6px; }
  #fluxoLeg ol { list-style: none; margin: 0 0 8px; padding: 0; }
  #fluxoLeg li { display: flex; align-items: center; gap: 8px; padding: 2px 0; }
  #fluxoLeg li span { width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--accent); display: inline-flex;
    align-items: center; justify-content: center; font-size: 11px; font-weight: 700; flex: none; }
  #fluxoLeg .barra { height: 8px; border-radius: 4px; background: linear-gradient(90deg, #3b9eff, #54ebcc 32%, #ff5c33 50%, #ff9e29 78%, #fff29e); }
  #fluxoLeg .pontas { display: flex; justify-content: space-between; color: var(--muted); font-size: 12px; margin-top: 2px; }
  body.eval-on #vFluxo { display: none; }
  @media (max-width: 1300px) { body.fluxo-on #hint { display: none; } }
  @media (max-width: 800px) { #fluxoLeg { width: auto; padding: 6px 10px; } #fluxoLeg ol, #fluxoLeg b { display: none; } #fluxoLeg .barra { width: 130px; } }
`;
document.head.appendChild(estilo);

const leg = document.createElement('div');
leg.id = 'fluxoLeg';
leg.innerHTML = `<b>Caminho do ar</b><ol>${ETAPAS.map(e => `<li><span>${e.n}</span>${e.t}</li>`).join('')}</ol>
  <div class="barra"></div><div class="pontas"><span>ar frio</span><span>gás quente</span></div>`;
$('main').appendChild(leg);

const btn = document.createElement('button');
btn.id = 'vFluxo'; btn.textContent = '💨 Fluxo de ar';
btn.title = 'Liga/desliga a animação do ar passando pelo motor (tecla F)';
btn.setAttribute('aria-pressed', 'false');
$('toolbar').insertBefore(btn, $('vSpin'));

let grupo = null, ligado = false, opAntes = 1, tAntes = 0;
const tam = new THREE.Vector2();

function ligar(v) {
  if (v === ligado || (v && !V.pronto())) return;
  ligado = v;
  if (v) {
    if (!grupo) { grupo = new THREE.Group(); grupo.add(criarChama(), criarParticulas(), ...ETAPAS.map(criarNumero)); V.scene.add(grupo); }
    opAntes = V.getGlobalOp();
    if (opAntes > OPACIDADE_COM_FLUXO) V.setGlobalOp(OPACIDADE_COM_FLUXO);
  } else if (V.getGlobalOp() === OPACIDADE_COM_FLUXO) {
    V.setGlobalOp(opAntes);   // só volta se a pessoa não mexeu na barra enquanto o fluxo estava ligado
  }
  grupo.visible = v;
  btn.classList.toggle('on', v);
  btn.setAttribute('aria-pressed', String(v));
  document.body.classList.toggle('fluxo-on', v);
}
btn.onclick = () => ligar(!ligado);
window.addEventListener('keydown', e => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  if ((e.key === 'f' || e.key === 'F') && !document.body.classList.contains('eval-on')) ligar(!ligado);
});

V.onFrame((t, renderer, camera) => {
  const dt = Math.min(0.1, (t - tAntes) / 1000); tAntes = t;
  if (!ligado) return;
  // na avaliação os nomes das etapas dariam a resposta: desliga
  if (document.body.classList.contains('eval-on')) { ligar(false); return; }
  uniforms.uT.value = (uniforms.uT.value + dt / DURACAO) % 1000;
  renderer.getDrawingBufferSize(tam);
  uniforms.uPx.value = tam.y * camera.projectionMatrix.elements[5] / 2;
});
