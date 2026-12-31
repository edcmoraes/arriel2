// Instrução guiada: passo a passo para o aluno ou mecânico estudar o motor sozinho.
// Usa a API exposta pelo index.html em window.viewer. Para mudar textos e perguntas, edite PASSOS.
import * as THREE from 'three';

const V = window.viewer;
const $ = id => document.getElementById(id);
const CHAVE = 'arriel2_guia_v1';
const EIXO_Y = 0.79;                       // altura do eixo do gerador de gás no modelo
const LARANJA = '#f2a900', AZUL = '#4aa3ff', VERDE = '#5fd08a', CINZA = '#8f9aa6', ROSA = '#e07a9a';

// Direções da câmera: +x = lado direito do motor, -z = frente (entrada de ar), +z = trás (escapamento)
const DIR_FRENTE = [0.55, 0.35, -1], DIR_LADO = [1, 0.25, 0.05], DIR_TRAS = [0.6, 0.4, 1], ESQ_FRENTE = [-1, 0.35, -0.7];

const EIXO_GG = ['Sphere01', 'Object17', 'Line01', 'Line08', 'Object12'];
const EIXO_TL = ['Object09', 'Object02'];
const MODULOS = [
  { t: 'M01 Eixo de transmissão e caixa de acessórios', ids: ['Cylinder04', 'Cylinder242', 'Cylinder239', 'Object18'], cor: AZUL },
  { t: 'M02 Compressor axial', ids: ['Sphere01', 'Object418', 'Box04', 'Object17', 'Line03', 'Line04', 'Line10'], cor: VERDE },
  { t: 'M03 Gerador de gás', ids: ['ww', 'Line01', 'Object01', 'Line06', 'Line08', 'Object12'], cor: LARANJA },
  { t: 'M04 Turbina livre', ids: ['Object09', 'Line09', 'Object04', 'Object22', 'Object23', 'Object24', 'Object10', 'Sphere02'], cor: ROSA },
  { t: 'M05 Caixa de redução', ids: ['Cylinder245', 'Object02', 'Cylinder03', 'Object421', 'Cylinder241', 'Shape01'], cor: '#b58cff' },
];
const SISTEMAS = [
  { t: 'Combustível', ids: ['Object436', 'Object438', 'Object75', 'Object40', 'Cylinder247', 'Object25', 'Object769', 'Object62', 'Object63', 'Line50', 'Object21', 'Object59'], cor: LARANJA, dir: ESQ_FRENTE,
    x: 'A unidade de combustível dosa o combustível. O bloco de válvulas, em cima do motor, o envia aos injetores.' },
  { t: 'Ignição', ids: ['Box24', 'Object11', 'Shape04', 'Shape05', 'Shape06', 'Cylinder05', 'Cylinder297', 'Cylinder300', 'Cylinder265', 'Object58', 'Cylinder301'], cor: ROSA, dir: [0.8, 0.9, -0.8],
    x: 'A caixa de ignição gera alta tensão. Dois cabos levam essa tensão às velas, uma de cada lado da câmara.' },
  { t: 'Sangria de ar', ids: ['Cylinder276', 'Shape26', 'Line49'], cor: VERDE, dir: [0.7, 0.9, -0.9],
    x: 'A válvula de sangria solta parte do ar do compressor em baixa rotação, para o escoamento não se descolar das palhetas.' },
  { t: 'Temperatura', ids: ['Cylinder258', 'Cylinder259', 'Cylinder260', 'Cylinder261', 'Cylinder270', 'Cylinder272', 'Cylinder273', 'Line29', 'Line38', 'Line37', 'Line39', 'Box22', 'Box23'], cor: AZUL, dir: [-0.8, 0.7, 0.5],
    x: 'Os termopares ficam em volta da carcaça e medem a temperatura dos gases entre as duas turbinas.' },
];

const pinta = (ids, cor = LARANJA) => Object.fromEntries(ids.map(i => [i, cor]));
const PASSOS = [
  {
    t: 'Antes de começar',
    obj: 'Ao final, você vai explicar como o ar e a potência percorrem o Arriel 2 e onde ficam as partes principais.',
    x: 'São 11 passos curtos. Em cada um: leia, faça a ação no modelo 3D e responda à pergunta. Vá no seu ritmo. Se fechar, você continua de onde parou neste mesmo navegador.',
    acao: 'Treine agora: arraste para girar e use a roda do mouse (ou pinça) para aproximar.',
    aviso: true, cena: () => { V.resetParts(); V.setView('reset'); },
  },
  {
    t: 'Frente e trás', obj: 'Orientar-se no motor.',
    x: 'O ar entra pela frente e sai por trás, pelo escapamento. "Direito" e "esquerdo" são vistos por quem está atrás do motor, olhando para a frente.',
    acao: 'Clique no duto de escapamento, em laranja. Depois gire até ver a entrada de ar.',
    alvos: ['Cylinder06'], cena: () => { V.destacar(pinta(['Cylinder06', 'Object03']), 0.55); V.setView('side'); },
    q: 'Você está atrás do motor, olhando para a frente. O que está mais perto de você?',
    op: ['A entrada de ar', 'O escapamento', 'A caixa de acessórios'], c: 1,
    e: 'O escapamento fica na traseira. A entrada de ar e a caixa de acessórios ficam na frente.',
  },
  {
    t: 'O caminho do ar', obj: 'Ver, em sequência, o que acontece com o ar.',
    x: 'O ar é comprimido, recebe combustível, queima e se expande. Os gases giram as turbinas e saem pelo escapamento. As cores mostram a mudança de temperatura e são ilustrativas.',
    acao: 'Observe os números de 1 a 7 e acompanhe uma partícula do começo ao fim.',
    fluxo: true, cena: () => { V.resetParts(); V.setView('side'); },
    q: 'Por que o ar é comprimido antes de receber o combustível?',
    op: ['Para resfriar as turbinas', 'Para diminuir o peso do motor', 'Para que a queima aconteça em alta pressão e os gases possam realizar trabalho ao se expandir'], c: 2,
    e: 'Sem compressão, os gases quentes teriam pouca pressão para se expandir nas turbinas.',
  },
  {
    t: 'Compressor axial', obj: 'Reconhecer o primeiro estágio de compressão.',
    x: 'O rotor axial tem palhetas como as de um ventilador: o ar segue quase paralelo ao eixo. Logo atrás, palhetas fixas (o difusor) endireitam o ar.',
    acao: 'Clique no rotor, em laranja. As palhetas fixas estão em azul.',
    alvos: ['Sphere01'], cena: () => { V.destacar({ ...pinta(['Sphere01']), ...pinta(['Box04', 'Line04'], AZUL) }); V.olhar(['Sphere01', 'Box04'], DIR_FRENTE, 4); },
    q: 'O que fazem as palhetas fixas atrás do rotor?',
    op: ['Endireitam o ar e transformam parte da velocidade em pressão', 'Giram mais rápido que o rotor', 'Injetam combustível no ar'], c: 0,
    e: 'O rotor acelera o ar. O difusor não gira: ele reduz a velocidade e aumenta a pressão.',
  },
  {
    t: 'Compressor centrífugo', obj: 'Diferenciar o fluxo centrífugo do axial.',
    x: 'Aqui o ar entra perto do centro e é lançado para a borda. Por isso o rotor tem forma de cone, com palhetas curvas.',
    acao: 'Clique no rotor e gire o modelo para ver as palhetas curvas.',
    alvos: ['Line01'], cena: () => { V.destacar({ ...pinta(['Line01']), ...pinta(['Sphere01'], CINZA) }); V.olhar(['Line01'], DIR_FRENTE, 4); },
    q: 'Em que direção o ar sai do rotor centrífugo?',
    op: ['Para trás, paralelo ao eixo', 'Para fora, afastando-se do eixo', 'De volta para a frente'], c: 1,
    e: 'O ar sai pela borda do rotor, para fora. Depois a carcaça o conduz para a câmara de combustão.',
  },
  {
    t: 'Câmara de combustão', obj: 'Entender onde a energia é adicionada.',
    x: 'A câmara é um anel em volta do eixo. Só uma parte do ar participa da queima. O restante entra pelos furos, protege as paredes e reduz a temperatura dos gases.',
    acao: 'Clique na câmara e aproxime para ver os furos.',
    alvos: ['Object01'], cena: () => { V.destacar({ ...pinta(['Object01']), ...pinta(['Line08'], CINZA) }); V.olhar(['Object01'], [0.8, 0.4, 0.9], 3.4); },
    q: 'Se o ar que resfria não entrasse pelos furos, qual seria o maior risco?',
    op: ['O motor consumiria menos combustível', 'O compressor pararia de girar', 'As paredes da câmara e a turbina superaquecerem'], c: 2,
    e: 'Os gases da chama são quentes demais para o metal. O ar extra baixa a temperatura antes da turbina.',
  },
  {
    t: 'Turbina do gerador de gás', obj: 'Saber o que esta turbina aciona.',
    x: 'Os gases passam primeiro por esta turbina, de um estágio. Ela usa parte da energia para girar os dois compressores e a caixa de acessórios.',
    acao: 'Clique na turbina, em laranja. Siga o eixo cinza até os compressores.',
    alvos: ['Object12'], cena: () => { V.destacar({ ...pinta(['Object12']), ...pinta(['Line08', 'Line01', 'Object17', 'Sphere01'], CINZA) }); V.olhar(EIXO_GG, DIR_LADO, 3); },
    q: 'Se esta turbina perder rotação, o que acontece com os compressores?',
    op: ['Perdem rotação também, porque estão no mesmo conjunto', 'Nada, porque são independentes', 'Giram mais rápido'], c: 0,
    e: 'Turbina e compressores formam o gerador de gás e giram juntos.',
  },
  {
    t: 'Turbina livre', obj: 'Entender de onde vem a potência para o helicóptero.',
    x: 'Depois da primeira turbina, os gases ainda têm energia. A turbina livre a transforma na potência que vai para o rotor do helicóptero.',
    acao: 'Clique na turbina livre, em laranja. Veja que o eixo dela segue para trás.',
    alvos: ['Object09'], cena: () => { V.destacar({ ...pinta(['Object09']), ...pinta(['Object12', 'Line08'], CINZA) }); V.olhar(['Object09', 'Object12'], DIR_LADO, 3); },
    q: 'O que faz a turbina livre girar?',
    op: ['Uma engrenagem ligada ao compressor', 'O motor de arranque', 'Os gases que passaram pela primeira turbina'], c: 2,
    e: 'A ligação entre as duas turbinas é só pelos gases. Por isso ela se chama "livre".',
  },
  {
    t: 'Dois eixos independentes', obj: 'Diferenciar os dois conjuntos rotativos.',
    x: 'Azul: gerador de gás (rotação N1). Laranja: turbina livre (rotação N2). Eles não têm ligação mecânica entre si. Velocidades e sentidos desta animação são ilustrativos.',
    acao: 'Use os botões para girar um conjunto de cada vez.',
    giro: true, cena: () => { V.destacar({ ...pinta(EIXO_GG, AZUL), ...pinta(EIXO_TL) }, 0.04); V.olhar([...EIXO_GG, ...EIXO_TL], DIR_LADO, 2.6); },
    q: 'Na partida, o arranque gira o gerador de gás. Por que a turbina livre não gira junto na mesma hora?',
    op: ['Porque ela tem um freio próprio', 'Porque só começa a girar quando os gases têm energia suficiente', 'Porque o eixo dela ainda está travado pela caixa de redução'], c: 1,
    e: 'O arranque move só o gerador de gás. A turbina livre depende da passagem dos gases.',
  },
  {
    t: 'Caixa de redução', obj: 'Seguir a potência da turbina até a saída.',
    x: 'A turbina livre gira rápido demais para o helicóptero. As engrenagens reduzem a rotação e aumentam o torque. Depois, o eixo de transmissão leva a potência para a frente do motor.',
    acao: 'Clique, na ordem da potência: 1) pinhão pequeno, 2) roda grande do meio, 3) engrenagem de saída, embaixo, 4) eixo comprido.',
    sequencia: ['Object02', 'Cylinder03', 'Cylinder241', 'Cylinder242'],
    cena: () => { V.destacar({ ...pinta(['Object09'], CINZA), ...pinta(['Object02']), ...pinta(['Cylinder03', 'Object421'], VERDE), ...pinta(['Cylinder241'], AZUL), ...pinta(['Cylinder242'], ROSA) }, 0.05); V.olhar(['Object02', 'Cylinder03', 'Cylinder241'], [1, 0.3, 0.9], 4.2); },
    q: 'Uma engrenagem pequena aciona uma grande. O que acontece na grande?',
    op: ['Gira mais devagar, com mais torque', 'Gira mais rápido, com mais torque', 'Gira na mesma rotação'], c: 0,
    e: 'É assim que a caixa troca rotação por torque (descontadas as pequenas perdas).',
  },
  {
    t: 'Os cinco módulos', obj: 'Ligar o que você viu à divisão usada na manutenção.',
    x: 'O motor é dividido em cinco módulos, o que permite trocar um módulo sem desmontar o motor inteiro. O escapamento não faz parte de nenhum deles.',
    acao: 'Toque em cada módulo para destacá-lo.',
    fichas: MODULOS, cena: () => { V.destacar(Object.assign({}, ...MODULOS.map(m => pinta(m.ids, m.cor))), 0.05); V.setView('side'); },
    q: 'Qual é a principal vantagem de um motor modular para a manutenção?',
    op: ['O motor não precisa mais de inspeção', 'É possível substituir só o módulo com problema', 'Todos os módulos têm a mesma vida útil'], c: 1,
    e: 'Cada módulo tem seus próprios limites e registros. A inspeção continua obrigatória, conforme o manual.',
  },
  {
    t: 'Sistemas em volta do motor', obj: 'Localizar os acessórios e lidar com nomes ainda não confirmados.',
    x: 'Toque em cada sistema. Os nomes destas peças são prováveis: foram deduzidos do modelo 3D e devem ser conferidos no manual.',
    acao: 'Compare a posição de cada sistema com um motor real ou com a figura do manual.',
    fichas: SISTEMAS, cena: () => { V.destacar(Object.assign({}, ...SISTEMAS.map(m => pinta(m.ids, m.cor))), 0.12); V.setView('reset'); },
    q: 'Uma peça aparece aqui como "Provável". O que fazer antes de usar esse nome no trabalho?',
    op: ['Usar o nome, porque o modelo 3D é suficiente', 'Perguntar a um colega e anotar', 'Conferir no manual de manutenção da variante do motor'], c: 2,
    e: 'O manual aprovado da variante, na revisão em vigor, é a referência. Este visualizador serve para estudo.',
  },
];

// ---------- Interface ----------
const estilo = document.createElement('style');
estilo.textContent = `
  #guiaPanel { position: absolute; top: 64px; right: 12px; bottom: 12px; width: 400px; max-width: calc(100% - 24px); background: var(--panel);
    border: 1px solid var(--line); border-radius: 14px; display: none; flex-direction: column; z-index: 6; box-shadow: 0 8px 30px rgba(0,0,0,.45); }
  body.guia-on #guiaPanel { display: flex; }
  body.guia-on #hint, body.guia-on #vFluxo, body.eval-on #vGuia, body.instr-on #vGuia, body.guia-on #vEval, body.guia-on #vGuia { display: none; }
  #guiaPanel .gdTopo { display: flex; align-items: center; gap: 10px; padding: 10px 14px 6px; color: var(--muted); font-size: 13px; }
  #guiaPanel .gdTopo span { flex: 1; }
  #guiaPanel .gdBarra { height: 5px; background: var(--panel2); margin: 0 14px; border-radius: 3px; overflow: hidden; }
  #guiaPanel .gdBarra i { display: block; height: 100%; background: var(--accent); }
  #guiaPanel .gdCorpo { flex: 1; overflow-y: auto; padding: 10px 16px 14px; line-height: 1.5; }
  #guiaPanel h3 { margin: 2px 0 6px; font-size: 20px; }
  #guiaPanel p { margin: 0 0 10px; }
  #guiaPanel .gdObj { color: var(--accent); }
  #guiaPanel .gdAcao { padding: 10px 12px; border-radius: 8px; background: #22384e; border: 1px solid #3f6488; margin-bottom: 10px; }
  #guiaPanel .gdRet { margin-top: 6px; font-weight: 600; } #guiaPanel .gdRet:empty { display: none; }
  #guiaPanel .gdAviso { padding: 10px 12px; border-radius: 8px; border: 1px solid #7a5a24; background: #3a2f1c; font-size: 14px; }
  #guiaPanel .gdBts { display: flex; flex-direction: column; gap: 6px; margin-bottom: 10px; }
  #guiaPanel .gdBts button { text-align: left; display: flex; gap: 8px; align-items: center; }
  #guiaPanel .gdQ { font-weight: 700; margin: 14px 0 8px; }
  #guiaPanel .gdOp { display: block; width: 100%; text-align: left; margin-bottom: 6px; }
  #guiaPanel .gdOp:disabled { opacity: 1; cursor: default; }
  #guiaPanel .gdOp.certa { border-color: var(--ok); background: #1f3a28; } #guiaPanel .gdOp.errada { border-color: #ff7b72; background: #43262a; }
  #guiaPanel .gdExp { padding: 10px 12px; border-radius: 8px; background: var(--panel2); }
  #guiaPanel .gdPe { display: flex; gap: 8px; padding: 10px 14px; border-top: 1px solid var(--line); }
  #guiaPanel .gdPe span { flex: 1; }
  #guiaPanel .gdSair { background: none; border: none; color: var(--muted); text-decoration: underline; padding: 4px; }
`;
document.head.appendChild(estilo);

const painel = document.createElement('div');
painel.id = 'guiaPanel'; painel.setAttribute('role', 'region'); painel.setAttribute('aria-label', 'Instrução guiada');
$('main').appendChild(painel);
const btn = document.createElement('button');
btn.id = 'vGuia'; btn.textContent = '🎓 Instrução guiada'; btn.title = 'Estudar o motor passo a passo';
$('toolbar').insertBefore(btn, $('vSpin'));

// ---------- Estado ----------
let ligado = false, i = 0, resp = {}, feitos = 0;
function ler() { try { const d = JSON.parse(localStorage.getItem(CHAVE)); return d && PASSOS[d.i] ? d : null; } catch { return null; } }
function gravar() { try { localStorage.setItem(CHAVE, JSON.stringify({ i, resp })); } catch { /* sem armazenamento: só não retoma */ } }

// ---------- Giro dos dois conjuntos ----------
const conjuntos = [{ ids: EIXO_GG, vel: 2.6, on: false }, { ids: EIXO_TL, vel: -1.7, on: false }];
function montarGiro(c) {
  if (c.pivo) return;
  c.pivo = new THREE.Group(); c.pivo.position.set(0, EIXO_Y, 0); V.scene.add(c.pivo); c.pivo.updateMatrixWorld(true);
  c.pecas = c.ids.map(id => V.partById(id)?.mesh).filter(Boolean)
    .map(m => ({ m, pai: m.parent, p: m.position.clone(), q: m.quaternion.clone(), s: m.scale.clone() }));
  c.pecas.forEach(x => c.pivo.attach(x.m));
}
function desmontarGiro() {
  conjuntos.forEach(c => {
    c.on = false; if (!c.pivo) return;
    c.pecas.forEach(x => { x.pai.add(x.m); x.m.position.copy(x.p); x.m.quaternion.copy(x.q); x.m.scale.copy(x.s); x.m.updateMatrixWorld(true); });
    V.scene.remove(c.pivo); c.pivo = null;
  });
}

const fluxoLigado = () => document.body.classList.contains('fluxo-on');
function fluxo(v) { if (fluxoLigado() !== v) $('vFluxo').click(); }

// ---------- Passos ----------
function mostrar() {
  const p = PASSOS[i];
  desmontarGiro(); V.select(null); fluxo(false); feitos = 0;
  p.cena(); if (p.fluxo) fluxo(true);
  painel.innerHTML = `
    <div class="gdTopo"><span>${i ? `Passo ${i} de ${PASSOS.length - 1}` : 'Instrução guiada'}</span><button class="gdSair" id="gdSair">Sair</button></div>
    <div class="gdBarra"><i style="width:${i / (PASSOS.length - 1) * 100}%"></i></div>
    <div class="gdCorpo">
      <h3>${p.t}</h3>
      <p class="gdObj">${p.obj}</p>
      <p>${p.x}</p>
      <div class="gdAcao">👉 ${p.acao}<div class="gdRet" id="gdRet" aria-live="polite"></div></div>
      ${p.giro ? '<div class="gdBts"><button data-giro="0">↻ Girar o gerador de gás (azul)</button><button data-giro="1">↻ Girar a turbina livre (laranja)</button></div>' : ''}
      ${p.fichas ? `<div class="gdBts">${p.fichas.map((f, k) => `<button data-ficha="${k}"><span class="swatch" style="background:${f.cor}"></span>${f.t}</button>`).join('')}</div><p id="gdFicha"></p>` : ''}
      ${p.aviso ? '<div class="gdAviso">⚠ Material didático, sem vínculo com a Safran. Os nomes das peças foram deduzidos do modelo 3D. Não substitui o manual de manutenção nem o treinamento formal.</div>' : ''}
      ${p.q ? `<div class="gdQ">Verifique: ${p.q}</div>${p.op.map((o, k) => `<button class="gdOp" data-op="${k}">${o}</button>`).join('')}<div id="gdExp" aria-live="polite"></div>` : ''}
    </div>
    <div class="gdPe">${i ? '<button id="gdVolta">◀ Voltar</button>' : ''}<span></span><button id="gdVai" class="primary"></button></div>`;
  $('gdSair').onclick = sair;
  if (i) $('gdVolta').onclick = () => { i--; gravar(); mostrar(); };
  $('gdVai').onclick = () => { if (i < PASSOS.length - 1) { i++; gravar(); mostrar(); } else final(); };
  painel.querySelectorAll('[data-op]').forEach(b => b.onclick = () => { if (!(i in resp)) { resp[i] = +b.dataset.op; gravar(); corrigir(true); } });
  painel.querySelectorAll('[data-giro]').forEach(b => b.onclick = () => {
    const c = conjuntos[b.dataset.giro]; montarGiro(c); c.on = !c.on; b.classList.toggle('on', c.on); b.setAttribute('aria-pressed', String(c.on));
  });
  painel.querySelectorAll('[data-ficha]').forEach(b => b.onclick = () => {
    const f = p.fichas[b.dataset.ficha]; V.select(null);
    painel.querySelectorAll('[data-ficha]').forEach(o => o.classList.toggle('on', o === b));
    V.destacar(pinta(f.ids, f.cor)); V.olhar(f.ids, f.dir || DIR_LADO, 3.2); $('gdFicha').textContent = f.x || '';
  });
  corrigir(false);
}

function corrigir(rolar) {
  const p = PASSOS[i], r = resp[i], respondida = i in resp;
  $('gdVai').textContent = !i ? 'Começar ▶' : p.q && !respondida ? 'Pular ▶' : i === PASSOS.length - 1 ? 'Concluir ✔' : 'Próximo ▶';
  $('gdVai').classList.toggle('primary', !p.q || respondida);
  if (!p.q || !respondida) return;
  painel.querySelectorAll('[data-op]').forEach(b => {
    b.disabled = true; b.classList.toggle('certa', +b.dataset.op === p.c); b.classList.toggle('errada', +b.dataset.op === r && r !== p.c);
  });
  $('gdExp').innerHTML = `<div class="gdExp"><b>${r === p.c ? '✔ Certo.' : '✘ Ainda não. A resposta certa está em verde.'}</b> ${p.e}</div>`;
  if (rolar) $('gdExp').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

window.addEventListener('viewer-selecao', () => {
  const s = ligado && V.getSelected(), p = PASSOS[i], r = $('gdRet');
  if (!s || !r) return;
  const nome = V.nameOf(s);
  if (p.sequencia) {
    if (feitos >= p.sequencia.length) return;
    if (s.id === p.sequencia[feitos]) { feitos++; r.textContent = `✔ ${feitos} de ${p.sequencia.length}: ${nome}` + (feitos === p.sequencia.length ? '. Sequência completa!' : ''); }
    else if (!p.sequencia.slice(0, feitos).includes(s.id)) r.textContent = `Esta é: ${nome}. Procure o item ${feitos + 1}.`;
  } else if (p.alvos) r.textContent = p.alvos.includes(s.id) ? `✔ Isso mesmo: ${nome}.` : `Esta é: ${nome}. Procure a peça em laranja.`;
  else r.textContent = `Você clicou em: ${nome}.`;
});

function final() {
  desmontarGiro(); fluxo(false); V.select(null); V.resetParts(); V.setView('reset');
  const qs = PASSOS.map((p, k) => k).filter(k => PASSOS[k].q), certas = qs.filter(k => resp[k] === PASSOS[k].c);
  const rever = qs.filter(k => resp[k] !== PASSOS[k].c);
  painel.innerHTML = `
    <div class="gdTopo"><span>Instrução concluída</span><button class="gdSair" id="gdSair">Sair</button></div>
    <div class="gdCorpo"><h3>Você acertou ${certas.length} de ${qs.length}</h3>
      <p>Este resultado é só para você. Ele não é enviado a ninguém.</p>
      ${rever.length ? `<p>Vale rever:</p><div class="gdBts">${rever.map(k => `<button data-ir="${k}">${k}. ${PASSOS[k].t}</button>`).join('')}</div>` : '<p>Tente agora explicar a um colega, sem olhar, o caminho do ar e o caminho da potência.</p>'}
    </div>
    <div class="gdPe"><button id="gdRef">↺ Refazer tudo</button><span></span><button id="gdFim" class="primary">Fechar</button></div>`;
  $('gdSair').onclick = $('gdFim').onclick = () => { i = 0; resp = {}; gravar(); sair(); };
  $('gdRef').onclick = () => { i = 0; resp = {}; gravar(); mostrar(); };
  painel.querySelectorAll('[data-ir]').forEach(b => b.onclick = () => { i = +b.dataset.ir; delete resp[i]; gravar(); mostrar(); });
}

function entrar() {
  if (ligado || !V.pronto()) return;
  const d = ler(); i = d ? d.i : 0; resp = d ? d.resp || {} : {};
  ligado = true; document.body.classList.add('guia-on'); V.desviar(206); mostrar();
}
function sair() {
  if (!ligado) return;
  ligado = false; desmontarGiro(); fluxo(false);
  document.body.classList.remove('guia-on'); V.desviar(0); painel.innerHTML = '';
  V.select(null); V.resetParts(); V.setView('reset');
}
btn.onclick = entrar;

let tAntes = 0;
V.onFrame(t => {
  const dt = Math.min(0.1, (t - tAntes) / 1000); tAntes = t;
  if (!ligado) return;
  // na avaliação o guia daria as respostas: fecha
  if (document.body.classList.contains('eval-on') || document.body.classList.contains('instr-on')) { sair(); return; }
  conjuntos.forEach(c => { if (c.on && c.pivo) c.pivo.rotation.z += c.vel * dt; });
});
