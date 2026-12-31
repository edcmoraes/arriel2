// Modo avaliação (tarefas guiadas + NASA Raw TLX) e modo instrutor
// Usa a API exposta pelo index.html em window.viewer.

import * as Envio from './envio.js';

const V = window.viewer;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CONFIG_URL = 'avaliacao_config.json';

const TLX = [
  { k: 'mental', t: 'Demanda mental', q: 'Quanto esforço mental (pensar, lembrar, comparar) foi preciso para fazer as tarefas deste bloco?', a: ['Muito baixa', 'Muito alta'] },
  { k: 'fisica', t: 'Demanda física', q: 'Quanto esforço deu manipular o modelo (girar, aproximar, deixar peças transparentes)?', a: ['Muito baixa', 'Muito alta'] },
  { k: 'temporal', t: 'Demanda temporal', q: 'Quanta pressa ou pressão de tempo você sentiu?', a: ['Muito baixa', 'Muito alta'] },
  { k: 'desempenho', t: 'Desempenho', q: 'Quão bem você acha que fez as tarefas? (esquerda = perfeito, direita = fracasso)', a: ['Perfeito', 'Fracasso'] },
  { k: 'esforco', t: 'Esforço', q: 'Quanto você teve que se esforçar para chegar a esse resultado?', a: ['Muito baixo', 'Muito alto'] },
  { k: 'frustracao', t: 'Frustração', q: 'Quanto você se sentiu inseguro, irritado ou estressado?', a: ['Muito baixa', 'Muito alta'] },
];
const LIKERT = ['Discordo totalmente', 'Discordo', 'Neutro', 'Concordo', 'Concordo totalmente'];

let cfg = null;      // configuração carregada
let S = null;        // sessão do aluno em andamento
let draft = null;    // cópia em edição no modo instrutor
let timerId = null;

// ---------- Painel e janela ----------
const panel = document.createElement('div');
panel.id = 'evalPanel';
$('main').appendChild(panel);
const modal = document.createElement('div');
modal.id = 'evalModal';
$('main').appendChild(modal);

function showPanel(html) { panel.innerHTML = html; panel.style.display = 'flex'; }
function hidePanel() { panel.style.display = 'none'; panel.innerHTML = ''; }
function showModal(html) { modal.innerHTML = `<div class="card">${html}</div>`; modal.classList.add('show'); }
function hideModal() { modal.classList.remove('show'); modal.innerHTML = ''; }

async function loadConfig() {
  const r = await fetch(CONFIG_URL + '?t=' + Date.now());
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const c = await r.json();
  normalize(c);
  return c;
}
function normalize(c) {
  c.blocos = Array.isArray(c.blocos) ? c.blocos : [];
  c.itens_extras = Array.isArray(c.itens_extras) ? c.itens_extras : [];
  if (typeof c.treino !== 'boolean') c.treino = true;
  c.blocos.forEach(b => {
    if (typeof b.embaralhar !== 'boolean') b.embaralhar = true;
    b.tarefas = Array.isArray(b.tarefas) ? b.tarefas : [];
    b.tarefas.forEach(t => {
      t.pecas_corretas = Array.isArray(t.pecas_corretas) ? t.pecas_corretas : [];
      t.opcoes = Array.isArray(t.opcoes) ? t.opcoes : [];
      if (typeof t.correta !== 'number') t.correta = -1;
    });
  });
}

const fmtTime = s => { s = Math.max(0, Math.round(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const num = v => (Math.round(v * 10) / 10).toString().replace('.', ',');

// Ordem sorteada para cada aluno. Cada opção continua com o número original, então o gabarito e a planilha não mudam.
function sortear(n) {
  const o = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
  return o;
}
// Na tela pequena, o motor e o painel dividem o espaço só enquanto o aluno usa o 3D.
const usando3D = v => document.body.classList.toggle('eval-3d', v);

// ---------- Botão na barra ----------
const btn = document.createElement('button');
btn.id = 'vEval';
btn.textContent = '📝 Modo avaliação';
$('toolbar').insertBefore(btn, $('vHelp'));
btn.onclick = () => { if (S) return; if (draft) return; openStart(); };

// ---------- Contagem de uso da transparência ----------
function countT() { if (S && S.task) S.task.transp++; else if (S && S.treino) treinoTransp(); }
$('globalOp').addEventListener('change', countT);
$('selOp').addEventListener('change', countT);
['btnHide', 'btnIsolate', 'btnXray'].forEach(id => $(id).addEventListener('click', countT));
$('groups').addEventListener('click', e => { if (e.target.closest('.gHead .eye')) countT(); });
$('groups').addEventListener('change', e => { if (e.target.classList.contains('gOp')) countT(); });

window.addEventListener('viewer-selecao', () => {
  if (S && S.task) updateMarked();
  else if (S && S.treino) treinoPeca();
  if (draft) updateInstructorSel();
});

// ================= ALUNO =================
async function openStart() {
  try { cfg = await loadConfig(); }
  catch (e) { showModal(`<h3>Não foi possível abrir a avaliação</h3><p>O arquivo <b>avaliacao_config.json</b> não foi encontrado ou está com erro.</p><div class="eRight"><button class="primary" id="eClose">Fechar</button></div>`); $('eClose').onclick = hideModal; return; }
  const urlEnvio = await Envio.lerUrl();
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const mostraInstrutor = !urlEnvio || local;   // publicado na internet, o aluno não vê o editor (nem o gabarito nele)
  const total = cfg.blocos.reduce((n, b) => n + b.tarefas.length, 0);
  const semPeca = cfg.blocos.reduce((n, b) => n + b.tarefas.filter(t => !t.pecas_corretas.length).length, 0);
  showModal(`
    <h3>📝 Modo avaliação</h3>
    <p class="eMuted">${cfg.blocos.length} blocos, ${total} tarefas. Ao final de cada bloco há um questionário rápido sobre como foi fazer as tarefas.</p>
    <label class="eLbl">Nome do aluno</label>
    <input type="text" id="eAluno" autocomplete="off" placeholder="Nome e sobrenome">
    <label class="eLbl">Turma (opcional)</label>
    <input type="text" id="eTurma" autocomplete="off">
    <label class="eLbl">Momento</label>
    <select id="eMomento">
      <option>Antes do treinamento</option>
      <option>Depois do treinamento</option>
      <option>Outro</option>
    </select>
    ${urlEnvio && !Envio.enderecoValido(urlEnvio) ? '<p class="eWarn">⚠ O endereço em envio_config.json não está correto. Avise o instrutor: os resultados não serão enviados.</p>' : ''}
    ${semPeca && mostraInstrutor ? `<p class="eWarn">⚠ ${semPeca} de ${total} tarefas ainda não têm a peça correta marcada pelo instrutor. Nelas, a peça clicada é registrada, mas o acerto não é calculado.</p>` : ''}
    <div class="eRow">
      ${mostraInstrutor ? '<button id="eInstr" class="eLink">⚙ Configurar tarefas (instrutor)</button>' : ''}
      <span style="flex:1"></span>
      <button id="eCancel">Cancelar</button>
      <button id="eStart" class="primary">Começar</button>
    </div>`);
  $('eAluno').focus();
  $('eCancel').onclick = hideModal;
  if (mostraInstrutor) $('eInstr').onclick = () => { hideModal(); openInstructor(); };
  $('eStart').onclick = () => {
    const aluno = $('eAluno').value.trim();
    if (!aluno) { $('eAluno').focus(); $('eAluno').classList.add('err'); return; }
    const turma = $('eTurma').value.trim(), momento = $('eMomento').value;
    hideModal();
    startSession(aluno, turma, momento);
  };
  $('eAluno').onkeydown = e => { if (e.key === 'Enter') $('eStart').click(); };
}

function startSession(aluno, turma, momento) {
  S = { id: Envio.novoId(), aluno, turma, momento, inicio: new Date(), b: 0, t: 0, linhas: [], blocos: [], extras: [], task: null, blockT0: 0 };
  document.body.classList.add('eval-on');
  V.desviar(206);
  if (cfg.treino) showTreino(); else showBlockIntro();
}

function resetScene() {
  V.select(null); V.resetParts(); V.setView('reset');
}

// Treino: ensina os comandos antes do cronômetro. Nada daqui é gravado, contado ou enviado.
const TREINO = { pecas: ['Cylinder06', 'Object03'], nome: 'DUTO DE ESCAPAMENTO', onde: 'É o tubo grande na traseira do motor, por onde saem os gases.',
  pergunta: 'Qual botão deixa o resto do motor transparente, para ver a peça marcada?', opcoes: ['Ocultar peça', 'Ver através', 'Vista inicial'], correta: 1 };
function showTreino() {
  resetScene(); usando3D(true);
  S.treino = { peca: false, transp: false, resp: false };
  showPanel(`
    <div class="eHead"><span>Treino · não vale nota</span><button id="eQuit" class="eLink">Sair</button></div>
    <div class="eBody">
      <p>Pratique os comandos antes de começar. Sem cronômetro, e nada daqui é gravado.</p>
      <div class="eQ">Localize o ${TREINO.nome}.</div>
      <p class="eMuted">${TREINO.onde}</p>
      <div class="eStep"><b>1.</b> Arraste para girar o motor e clique na peça.</div>
      <div id="tPeca" class="eMarked" aria-live="polite">Nenhuma peça marcada ainda.</div>
      <div class="eStep"><b>2.</b> Mexa na barra de transparência para ver o motor por dentro.</div>
      <div id="tTransp" class="eMarked" aria-live="polite">Ainda não usada.</div>
      <div class="eStep"><b>3.</b> ${TREINO.pergunta}</div>
      <div class="eOpts">${TREINO.opcoes.map((o, i) => `<label class="eOpt"><input type="radio" name="tOpt" value="${i}"> <span>${o}</span></label>`).join('')}</div>
      <div id="tResp" class="eMarked" style="margin-top:8px;display:none" aria-live="polite"></div>
    </div>
    <div class="eFoot"><button id="tVai">Pular treino ▶</button></div>`);
  $('eQuit').onclick = quit;
  $('tVai').onclick = () => { S.treino = null; showBlockIntro(); };
  panel.querySelectorAll('input[name=tOpt]').forEach(r => r.onchange = () => {
    const ok = +r.value === TREINO.correta, el = $('tResp');
    el.style.display = 'block'; el.classList.toggle('ok', ok);
    el.textContent = ok ? '✔ Isso. "Ver através" destaca a peça marcada.' : 'Ainda não. Marque uma peça, teste os botões e tente de novo.';
    if (ok) S.treino.resp = true;
    treinoPronto();
  });
}
function treinoPeca() {
  const s = V.getSelected(), el = $('tPeca'); if (!el) return;
  const ok = !!s && TREINO.pecas.includes(s.id);
  el.classList.toggle('ok', ok);
  el.textContent = ok ? '✔ Peça certa. Na avaliação, o acerto não aparece na hora.' : s ? 'Esta é outra peça. Gire o motor e tente de novo.' : 'Nenhuma peça marcada ainda.';
  if (ok) S.treino.peca = true;
  treinoPronto();
}
function treinoTransp() {
  S.treino.transp = true;
  const el = $('tTransp'); if (el) { el.classList.add('ok'); el.textContent = '✔ Transparência usada. "Restaurar peças" desfaz.'; }
  treinoPronto();
}
function treinoPronto() {
  const t = S.treino, b = $('tVai'); if (!t || !b) return;
  const ok = t.peca && t.transp && t.resp;
  b.textContent = ok ? 'Ir para a avaliação ▶' : 'Pular treino ▶'; b.classList.toggle('primary', ok);
}

function showBlockIntro() {
  const b = cfg.blocos[S.b];
  resetScene(); usando3D(false);
  stopTimer();
  showPanel(`
    <div class="eHead"><span>Bloco ${S.b + 1} de ${cfg.blocos.length}</span><button id="eQuit" class="eLink">Sair</button></div>
    <div class="eBody">
      <h3>${esc(b.titulo)}</h3>
      <p>${esc(b.instrucao || '')}</p>
      <p class="eMuted">${b.tarefas.length} tarefas · tempo sugerido: ${b.tempo_sugerido_min || '?'} min. O tempo começa a contar quando você clicar em "Começar bloco".</p>
    </div>
    <div class="eFoot"><button id="eGo" class="primary">Começar bloco ▶</button></div>`);
  $('eQuit').onclick = quit;
  $('eGo').onclick = () => {
    S.blocos[S.b] = { titulo: b.titulo, tempo_s: 0, pecas_certas: 0, pecas_total: 0, resp_certas: 0, resp_total: 0, dicas: 0, transp: 0, puladas: 0, tlx: {} };
    S.blockT0 = performance.now(); S.t = 0;
    if (b.tarefas.length) showTask(); else showTLX();
  };
}

function showTask() {
  const b = cfg.blocos[S.b], t = b.tarefas[S.t];
  resetScene(); usando3D(true);
  const ordem = b.embaralhar ? sortear(t.opcoes.length) : [...t.opcoes.keys()];
  S.task = { t0: performance.now(), transp: 0, dica: false, part: null, opcao: -1 };
  const marcar = t.marcar_peca !== false;
  showPanel(`
    <div class="eHead"><span>Bloco ${S.b + 1} · Tarefa ${S.t + 1} de ${b.tarefas.length}</span><span id="eClock" class="eClock">⏱ 00:00</span><button id="eQuit" class="eLink">Sair</button></div>
    <div class="eBody">
      <div class="eQ">${esc(t.pergunta)}</div>
      ${marcar ? `<div class="eStep"><b>1.</b> Clique na peça no motor 3D. Use girar, zoom e transparência à vontade.</div>
      <div id="eMarked" class="eMarked">Nenhuma peça marcada ainda.</div>` : ''}
      ${t.opcoes.length ? `<div class="eStep"><b>${marcar ? 2 : 1}.</b> ${esc(t.pergunta_opcoes || 'Escolha a resposta:')}</div>
      <div class="eOpts">${ordem.map(i => `<label class="eOpt"><input type="radio" name="eOpt" value="${i}"> <span>${esc(t.opcoes[i])}</span></label>`).join('')}</div>` : ''}
      ${t.pedir_explicacao ? `<div class="eStep"><b>${1 + (marcar ? 1 : 0) + (t.opcoes.length ? 1 : 0)}.</b> Explique com suas palavras (opcional):</div>
      <textarea id="eExpl" rows="3"></textarea>` : ''}
      ${t.dica ? `<div id="eDicaBox" class="eDica" style="display:none">💡 ${esc(t.dica)}</div>` : ''}
    </div>
    <div class="eFoot">
      ${t.dica ? '<button id="eDica">💡 Ver dica</button>' : ''}
      <button id="eSkip">Não sei / pular</button>
      <button id="eNext" class="primary" disabled>Próxima ▶</button>
    </div>`);
  $('eQuit').onclick = quit;
  if (t.dica) $('eDica').onclick = () => { S.task.dica = true; $('eDicaBox').style.display = 'block'; $('eDica').disabled = true; };
  panel.querySelectorAll('input[name=eOpt]').forEach(r => r.onchange = () => { S.task.opcao = +r.value; updateNext(); });
  $('eSkip').onclick = () => finishTask(true);
  $('eNext').onclick = () => finishTask(false);
  startTimer();
  updateMarked();
}

function updateMarked() {
  const t = cfg.blocos[S.b].tarefas[S.t];
  const sel = V.getSelected();
  if (t.marcar_peca !== false) {
    S.task.part = sel;
    const el = $('eMarked');
    if (el) {
      el.classList.toggle('ok', !!sel);
      el.textContent = sel ? '✔ Peça marcada. Se quiser trocar, é só clicar em outra peça.' : 'Nenhuma peça marcada ainda.';
    }
  }
  updateNext();
}
function updateNext() {
  const t = cfg.blocos[S.b].tarefas[S.t];
  const okPeca = t.marcar_peca === false || !!S.task.part;
  const okOpc = !t.opcoes.length || S.task.opcao >= 0;
  const n = $('eNext'); if (n) n.disabled = !(okPeca && okOpc);
}

function startTimer() {
  stopTimer();
  const b = cfg.blocos[S.b];
  const tick = () => {
    const el = $('eClock'); if (!el) return;
    const s = (performance.now() - S.blockT0) / 1000;
    el.textContent = '⏱ ' + fmtTime(s);
    el.classList.toggle('late', b.tempo_sugerido_min && s > b.tempo_sugerido_min * 60);
  };
  tick(); timerId = setInterval(tick, 1000);
}
function stopTimer() { clearInterval(timerId); timerId = null; }

function finishTask(skipped) {
  const b = cfg.blocos[S.b], t = b.tarefas[S.t], B = S.blocos[S.b], k = S.task;
  const tempo = (performance.now() - k.t0) / 1000;
  const marcar = t.marcar_peca !== false;
  const part = skipped ? null : k.part;
  let pecaOk = '';
  if (marcar) {
    if (!part) pecaOk = 'não respondeu';
    else if (!t.pecas_corretas.length) pecaOk = 'sem gabarito';
    else pecaOk = t.pecas_corretas.includes(part.id) ? 'sim' : 'não';
    if (t.pecas_corretas.length) { B.pecas_total++; if (pecaOk === 'sim') B.pecas_certas++; }
  }
  const opc = skipped ? -1 : k.opcao;
  let respOk = '';
  if (t.opcoes.length) {
    if (opc < 0) respOk = 'não respondeu';
    else if (t.correta < 0) respOk = 'sem gabarito';
    else respOk = opc === t.correta ? 'sim' : 'não';
    if (t.correta >= 0) { B.resp_total++; if (respOk === 'sim') B.resp_certas++; }
  }
  const expl = (!skipped && $('eExpl')) ? $('eExpl').value.trim() : '';
  if (skipped) B.puladas++;
  if (k.dica) B.dicas++;
  B.transp += k.transp;
  S.linhas.push({
    bloco: S.b + 1, tipo: 'tarefa', item: `Tarefa ${S.t + 1}${skipped ? ' (pulada)' : ''}`, pergunta: t.pergunta,
    peca_marcada: part ? V.nameOf(part) + (part.id !== V.nameOf(part) ? ` [${part.id}]` : '') : '',
    peca_correta: pecaOk, resposta: opc >= 0 ? t.opcoes[opc] : '', resposta_correta: respOk,
    explicacao: expl, tempo_s: num(tempo), usou_dica: k.dica ? 'sim' : 'não', usos_transparencia: k.transp,
  });
  S.task = null;
  S.t++;
  if (S.t < b.tarefas.length) showTask();
  else { B.tempo_s = (performance.now() - S.blockT0) / 1000; stopTimer(); showTLX(); }
}

function showTLX() {
  const b = cfg.blocos[S.b];
  resetScene(); usando3D(false);
  const touched = new Set();
  showPanel(`
    <div class="eHead"><span>Bloco ${S.b + 1} concluído · Questionário</span></div>
    <div class="eBody">
      <p>Pense nas tarefas de <b>${esc(b.titulo)}</b> que você acabou de fazer. Arraste cada barra para indicar como foi. Não existe resposta certa.</p>
      ${TLX.map(x => `
        <div class="eTlx" data-k="${x.k}">
          <div class="eTlxT">${x.t} <span class="eTlxV" id="tv_${x.k}">—</span></div>
          <div class="eTlxQ">${x.q}</div>
          <input type="range" class="slider eUntouched" min="0" max="100" step="5" value="50" id="tl_${x.k}">
          <div class="eAnch"><span>${x.a[0]}</span><span>${x.a[1]}</span></div>
        </div>`).join('')}
    </div>
    <div class="eFoot"><span id="eTlxMsg" class="eMuted">Responda as 6 barras para continuar.</span><button id="eTlxOk" class="primary" disabled>Continuar ▶</button></div>`);
  TLX.forEach(x => {
    const r = $('tl_' + x.k);
    const mark = () => { touched.add(x.k); r.classList.remove('eUntouched'); $('tv_' + x.k).textContent = r.value; if (touched.size === TLX.length) { $('eTlxOk').disabled = false; $('eTlxMsg').textContent = ''; } };
    r.addEventListener('input', mark); r.addEventListener('pointerdown', () => setTimeout(mark, 0));
  });
  $('eTlxOk').onclick = () => {
    const B = S.blocos[S.b];
    let soma = 0;
    TLX.forEach(x => { const v = +$('tl_' + x.k).value; B.tlx[x.k] = v; soma += v; S.linhas.push({ bloco: S.b + 1, tipo: 'tlx', item: x.t, resposta: v }); });
    B.tlx.media = soma / TLX.length;
    S.linhas.push({ bloco: S.b + 1, tipo: 'tlx_media', item: 'Raw TLX (média dos 6 itens)', resposta: num(B.tlx.media) });
    S.linhas.push({
      bloco: S.b + 1, tipo: 'bloco_total', item: b.titulo,
      peca_correta: B.pecas_total ? `${B.pecas_certas}/${B.pecas_total}` : 'sem gabarito',
      resposta_correta: B.resp_total ? `${B.resp_certas}/${B.resp_total}` : 'sem gabarito',
      tempo_s: num(B.tempo_s), usou_dica: B.dicas, usos_transparencia: B.transp,
    });
    S.b++;
    if (S.b < cfg.blocos.length) showBlockIntro();
    else if (cfg.itens_extras.length) showExtras();
    else finishSession();
  };
}

function showExtras() {
  showPanel(`
    <div class="eHead"><span>Últimas perguntas</span></div>
    <div class="eBody">
      <p>Marque o quanto você concorda com cada frase.</p>
      ${cfg.itens_extras.map((q, i) => `
        <div class="eTlx"><div class="eTlxQ"><b>${esc(q)}</b></div>
        <div class="eLik">${LIKERT.map((l, j) => `<label><input type="radio" name="ex${i}" value="${j + 1}"><span>${j + 1}</span><small>${l}</small></label>`).join('')}</div></div>`).join('')}
    </div>
    <div class="eFoot"><button id="eExOk" class="primary" disabled>Finalizar ▶</button></div>`);
  const check = () => { $('eExOk').disabled = !cfg.itens_extras.every((_, i) => panel.querySelector(`input[name=ex${i}]:checked`)); };
  panel.querySelectorAll('.eLik input').forEach(r => r.onchange = check);
  $('eExOk').onclick = () => {
    cfg.itens_extras.forEach((q, i) => {
      const v = +panel.querySelector(`input[name=ex${i}]:checked`).value;
      S.extras[i] = v;
      S.linhas.push({ bloco: '', tipo: 'extra', item: `Extra ${i + 1}`, pergunta: q, resposta: `${v} - ${LIKERT[v - 1]}` });
    });
    finishSession();
  };
}

// ---------- CSV ----------
const COLS = ['aluno', 'turma', 'momento', 'data', 'bloco', 'tipo', 'item', 'pergunta', 'peca_marcada', 'peca_correta', 'resposta', 'resposta_correta', 'explicacao', 'tempo_s', 'usou_dica', 'usos_transparencia'];
function cell(v) {
  let s = String(v ?? '');
  if (/^[=+\-@]/.test(s)) s = "'" + s;            // evita fórmulas no Excel
  if (/[;"\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}
const dataStr = d => d.toLocaleString('pt-BR');
function buildCSV() {
  const base = { aluno: S.aluno, turma: S.turma, momento: S.momento, data: dataStr(S.inicio) };
  return [COLS.join(';'), ...S.linhas.map(l => COLS.map(c => cell(c in l ? l[c] : base[c])).join(';'))].join('\r\n') + '\r\n';
}
function buildResumo() {
  const cab = ['data', 'aluno', 'turma', 'momento'], lin = [dataStr(S.inicio), S.aluno, S.turma, S.momento];
  S.blocos.forEach((B, i) => {
    const p = `b${i + 1}_`;
    cab.push(p + 'tempo_s', p + 'pecas_certas', p + 'pecas_com_gabarito', p + 'respostas_certas', p + 'respostas_com_gabarito', p + 'dicas', p + 'puladas', p + 'usos_transparencia',
      ...TLX.map(x => p + 'tlx_' + x.k), p + 'tlx_media');
    lin.push(num(B.tempo_s), B.pecas_certas, B.pecas_total, B.resp_certas, B.resp_total, B.dicas, B.puladas, B.transp, ...TLX.map(x => B.tlx[x.k]), num(B.tlx.media));
  });
  cfg.itens_extras.forEach((_, i) => { cab.push('extra' + (i + 1)); lin.push(S.extras[i] ?? ''); });
  return { cabecalho: cab.join(';'), linha: lin.map(cell).join(';'), cab, lin };
}
// Pacote para a planilha: números vão como número, para dar para somar e tirar média
const paraNumero = v => typeof v === 'string' && /^\d+(,\d+)?$/.test(v) ? Number(v.replace(',', '.')) : v;
function buildPacote(resumo) {
  return {
    id: S.id, aluno: S.aluno, turma: S.turma, momento: S.momento, inicio: S.inicio.toISOString(),
    resumo: resumo.cab.map((c, i) => [c, paraNumero(resumo.lin[i])]).slice(4),
    colunas: COLS.slice(4),
    respostas: S.linhas.map(l => COLS.slice(4).map(c => {
      const v = l[c] ?? '';
      return c === 'tempo_s' || (c === 'resposta' && l.tipo.startsWith('tlx')) ? paraNumero(v) : v;
    })),
  };
}
function download(name, text) {
  const blob = new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function finishSession() {
  const csv = buildCSV(), resumo = buildResumo();
  const nomeArq = 'avaliacao_' + S.aluno.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_') + '.csv';
  showPanel(`<div class="eHead"><span>Avaliação concluída</span></div><div class="eBody"><p>Salvando o resultado…</p></div>`);
  let msg, ok = false;
  const id = S.id, urlEnvio = await Envio.lerUrl();
  const MSG_ENVIADO = '✔ Suas respostas foram enviadas ao instrutor. Não precisa fazer mais nada.';
  if (urlEnvio !== '') {                       // publicado na internet: vai para a planilha do instrutor
    Envio.guardar(buildPacote(resumo));
    await Envio.enviarPendentes();
    if (Envio.estaPendente(id)) await Envio.enviarPendentes();   // segunda tentativa imediata
    ok = !Envio.estaPendente(id);
    msg = ok ? MSG_ENVIADO : `<span class="eWarn">⚠ Suas respostas ainda não foram enviadas, mas estão guardadas neste aparelho. Verifique a internet e deixe esta página aberta: o envio é repetido sozinho. Se fechar, abra o site de novo neste mesmo aparelho e navegador.</span>`;
  } else {                                     // servidor Python local
    try {
      const r = await fetch('api/resultado', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aluno: S.aluno, csv, resumo: { cabecalho: resumo.cabecalho, linha: resumo.linha } }) });
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error(j.erro || 'HTTP ' + r.status);
      ok = true;
      msg = `✔ Resultado salvo no computador do instrutor, na pasta <b>resultados</b> (${esc(j.arquivo)}).` + (j.aviso ? `<br><span class="eWarn">${esc(j.aviso)}</span>` : '');
    } catch (e) {
      msg = `<span class="eWarn">⚠ Não foi possível salvar no servidor (${esc(e.message)}). Use o botão abaixo para baixar o arquivo e entregue ao instrutor.</span>`;
    }
  }
  const B = S.blocos;
  showPanel(`
    <div class="eHead"><span>Avaliação concluída</span></div>
    <div class="eBody">
      <h3>Obrigado, ${esc(S.aluno)}!</h3>
      <p id="eEnvio">${msg}</p>
      <table class="eSum">
        <tr><th></th>${B.map((_, i) => `<th>Bloco ${i + 1}</th>`).join('')}</tr>
        <tr><td>Tempo</td>${B.map(b => `<td>${fmtTime(b.tempo_s)}</td>`).join('')}</tr>
        <tr><td>Peças certas</td>${B.map(b => `<td>${b.pecas_total ? b.pecas_certas + '/' + b.pecas_total : '—'}</td>`).join('')}</tr>
        <tr><td>Respostas certas</td>${B.map(b => `<td>${b.resp_total ? b.resp_certas + '/' + b.resp_total : '—'}</td>`).join('')}</tr>
        <tr><td>Carga (TLX 0–100)</td>${B.map(b => `<td>${num(b.tlx.media)}</td>`).join('')}</tr>
      </table>
    </div>
    <div class="eFoot">${ok && urlEnvio !== '' ? '' : `<button id="eDl"${ok ? '' : ' class="primary"'}>⬇ Baixar CSV</button>`}<button id="eEnd" class="primary">Fechar</button></div>`);
  if ($('eDl')) $('eDl').onclick = () => download(nomeArq, csv);
  if (!ok && urlEnvio !== '') {
    const aoEnviar = () => {
      if (Envio.estaPendente(id)) return;
      window.removeEventListener('envio-concluido', aoEnviar);
      if (S && S.id === id && $('eEnvio')) { $('eEnvio').textContent = MSG_ENVIADO; $('eDl')?.remove(); }
    };
    window.addEventListener('envio-concluido', aoEnviar);
    aoEnviar();
  }
  $('eEnd').onclick = endSession;
}

function quit() {
  if (!confirm('Sair da avaliação? As respostas deste aluno não serão salvas.')) return;
  endSession();
}
function endSession() {
  stopTimer(); S = null; hidePanel(); usando3D(false); document.body.classList.remove('eval-on'); V.desviar(0); resetScene();
}

// ================= INSTRUTOR =================
async function openInstructor() {
  try { draft = await loadConfig(); }
  catch { draft = { versao: 1, treino: true, observacao: '', blocos: [], itens_extras: [] }; }
  document.body.classList.add('instr-on'); usando3D(true); V.desviar(206);
  renderInstructor();
}

function renderInstructor() {
  const scroll = panel.querySelector('.eBody')?.scrollTop || 0;
  showPanel(`
    <div class="eHead"><span>⚙ Configurar avaliação</span><button id="iClose" class="eLink">Fechar</button></div>
    <div class="eBody">
      <p class="eMuted">Para marcar a peça correta de uma tarefa: clique na peça no motor 3D e depois em <b>＋ Peça selecionada</b> na tarefa. Pode marcar várias peças (ex.: todas as partes do compressor). Os nomes dados às peças não aparecem para o aluno durante a avaliação.</p>
      <div id="iSel" class="eMarked"></div>
      <label class="eLbl">Observação (só para o instrutor)</label>
      <textarea rows="3" data-f="observacao">${esc(draft.observacao || '')}</textarea>
      <label class="eLbl"><input type="checkbox" data-f="treino" ${draft.treino ? 'checked' : ''}> Mostrar a tarefa de treino antes do Bloco 1 (não vale nota)</label>
      ${draft.blocos.map((b, bi) => `
        <div class="iBlock">
          <div class="iBlockH">Bloco ${bi + 1} <span style="flex:1"></span><button class="eLink" data-act="delB" data-b="${bi}">🗑 Remover bloco</button></div>
          <label class="eLbl">Título</label><input type="text" data-b="${bi}" data-f="titulo" value="${esc(b.titulo)}">
          <label class="eLbl">Instrução para o aluno</label><textarea rows="2" data-b="${bi}" data-f="instrucao">${esc(b.instrucao || '')}</textarea>
          <label class="eLbl">Tempo sugerido (min)</label><input type="text" data-b="${bi}" data-f="tempo_sugerido_min" value="${esc(b.tempo_sugerido_min ?? '')}" style="width:90px">
          <label class="eLbl"><input type="checkbox" data-b="${bi}" data-f="embaralhar" ${b.embaralhar ? 'checked' : ''}> Embaralhar as opções de resposta para cada aluno</label>
          ${b.tarefas.map((t, ti) => `
            <details class="iTask"${t._open ? ' open' : ''} data-b="${bi}" data-t="${ti}">
              <summary><b>${ti + 1}.</b> <span class="iQ">${esc(t.pergunta || '(sem pergunta)')}</span> ${t.pecas_corretas.length ? '<span class="iOk">✔ peça</span>' : '<span class="iNo">sem peça</span>'}</summary>
              <label class="eLbl">Pergunta / tarefa</label><input type="text" data-b="${bi}" data-t="${ti}" data-f="pergunta" value="${esc(t.pergunta)}">
              <label class="eLbl">Peças corretas</label>
              <div class="iChips">${t.pecas_corretas.map((id, pi) => `<span class="iChip" data-act="show" data-id="${esc(id)}">${esc(V.nameById(id))}<button class="eLink" data-act="delP" data-b="${bi}" data-t="${ti}" data-p="${pi}" title="Remover">✕</button></span>`).join('') || '<span class="eMuted">nenhuma</span>'}</div>
              <div class="eRow"><button data-act="addP" data-b="${bi}" data-t="${ti}">＋ Peça selecionada</button><button data-act="clrP" data-b="${bi}" data-t="${ti}">Limpar peças</button></div>
              <label class="eLbl"><input type="checkbox" data-b="${bi}" data-t="${ti}" data-f="marcar_peca" ${t.marcar_peca !== false ? 'checked' : ''}> Aluno precisa clicar numa peça</label>
              <label class="eLbl">Pergunta de múltipla escolha</label><input type="text" data-b="${bi}" data-t="${ti}" data-f="pergunta_opcoes" value="${esc(t.pergunta_opcoes || '')}">
              <label class="eLbl">Opções (uma por linha; deixe vazio para não ter)</label><textarea rows="4" data-b="${bi}" data-t="${ti}" data-f="opcoes">${esc(t.opcoes.join('\n'))}</textarea>
              <label class="eLbl">Resposta certa</label>
              <select data-b="${bi}" data-t="${ti}" data-f="correta"><option value="-1">(sem gabarito)</option>${t.opcoes.map((o, oi) => `<option value="${oi}" ${oi === t.correta ? 'selected' : ''}>${oi + 1}. ${esc(o)}</option>`).join('')}</select>
              <label class="eLbl">Dica</label><textarea rows="2" data-b="${bi}" data-t="${ti}" data-f="dica">${esc(t.dica || '')}</textarea>
              <label class="eLbl"><input type="checkbox" data-b="${bi}" data-t="${ti}" data-f="pedir_explicacao" ${t.pedir_explicacao ? 'checked' : ''}> Pedir explicação por escrito</label>
              <div class="eRow"><button data-act="up" data-b="${bi}" data-t="${ti}">▲</button><button data-act="down" data-b="${bi}" data-t="${ti}">▼</button><span style="flex:1"></span><button data-act="delT" data-b="${bi}" data-t="${ti}">🗑 Remover tarefa</button></div>
            </details>`).join('')}
          <button data-act="addT" data-b="${bi}" style="margin-top:8px">＋ Nova tarefa</button>
        </div>`).join('')}
      <button data-act="addB" style="margin-top:10px">＋ Novo bloco</button>
      <label class="eLbl" style="margin-top:14px">Frases extras no final (uma por linha, resposta de 1 a 5)</label>
      <textarea rows="3" data-f="itens_extras">${esc(draft.itens_extras.join('\n'))}</textarea>
    </div>
    <div class="eFoot">
      <button id="iSave" class="primary">💾 Salvar</button>
      <button id="iDown">⬇ Baixar</button>
      <button id="iLoad">⬆ Carregar</button>
      <input type="file" id="iFile" accept=".json,application/json" style="display:none">
    </div>`);
  panel.querySelector('.eBody').scrollTop = scroll;
  updateInstructorSel();
  panel.querySelectorAll('details.iTask').forEach(d => d.addEventListener('toggle', () => { draft.blocos[d.dataset.b].tarefas[d.dataset.t]._open = d.open; }));
  $('iClose').onclick = () => { if (confirm('Fechar o editor? Alterações não salvas serão perdidas.')) closeInstructor(); };
  $('iSave').onclick = saveConfig;
  $('iDown').onclick = () => {
    const blob = new Blob([JSON.stringify(clean(draft), null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'avaliacao_config.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('iLoad').onclick = () => $('iFile').click();
  $('iFile').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const c = JSON.parse(await f.text()); normalize(c); draft = c; renderInstructor(); V.toast('Arquivo carregado (falta salvar)'); }
    catch { alert('Arquivo de configuração inválido.'); }
  };
}

function updateInstructorSel() {
  const el = $('iSel'); if (!el) return;
  const s = V.getSelected();
  el.classList.toggle('ok', !!s);
  el.textContent = s ? 'Peça selecionada: ' + V.nameOf(s) : 'Nenhuma peça selecionada no 3D.';
}

// edição de campos
panel.addEventListener('change', e => {
  if (!draft) return;
  const el = e.target, f = el.dataset.f; if (!f) return;
  const b = el.dataset.b, t = el.dataset.t;
  if (b === undefined) {
    if (f === 'itens_extras') draft.itens_extras = el.value.split('\n').map(s => s.trim()).filter(Boolean);
    else draft[f] = el.type === 'checkbox' ? el.checked : el.value;
    return;
  }
  const obj = t === undefined ? draft.blocos[b] : draft.blocos[b].tarefas[t];
  if (el.type === 'checkbox') obj[f] = el.checked;
  else if (f === 'opcoes') {
    const old = obj.opcoes[obj.correta];
    obj.opcoes = el.value.split('\n').map(s => s.trim()).filter(Boolean);
    obj.correta = old !== undefined ? obj.opcoes.indexOf(old) : -1;
    const sel = el.parentElement.querySelector('select[data-f=correta]');
    if (sel) sel.innerHTML = '<option value="-1">(sem gabarito)</option>' + obj.opcoes.map((o, oi) => `<option value="${oi}" ${oi === obj.correta ? 'selected' : ''}>${oi + 1}. ${esc(o)}</option>`).join('');
  } else if (f === 'correta') obj.correta = +el.value;
  else if (f === 'tempo_sugerido_min') obj[f] = parseFloat(el.value.replace(',', '.')) || 0;
  else {
    obj[f] = el.value;
    if (f === 'pergunta') { const q = el.closest('details')?.querySelector('summary .iQ'); if (q) q.textContent = el.value || '(sem pergunta)'; }
  }
});

// envio que tinha ficado pendente e foi concluído depois
window.addEventListener('envio-concluido', () => { if (!S) V.toast('Respostas pendentes enviadas ao instrutor'); });

// botões do editor
panel.addEventListener('click', e => {
  if (!draft) return;
  const el = e.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act, b = +el.dataset.b, t = +el.dataset.t;
  if (act !== 'show') e.preventDefault();
  const tasks = draft.blocos[b]?.tarefas;
  switch (act) {
    case 'show': { const p = V.partById(el.dataset.id); if (p) { V.select(p); V.focusPart(p); } return; }
    case 'addP': {
      const s = V.getSelected();
      if (!s) { alert('Primeiro clique na peça no motor 3D.'); return; }
      if (!tasks[t].pecas_corretas.includes(s.id)) tasks[t].pecas_corretas.push(s.id);
      tasks[t]._open = true; break;
    }
    case 'delP': e.stopPropagation(); tasks[t].pecas_corretas.splice(+el.dataset.p, 1); break;
    case 'clrP': tasks[t].pecas_corretas = []; break;
    case 'up': if (t > 0) [tasks[t - 1], tasks[t]] = [tasks[t], tasks[t - 1]]; break;
    case 'down': if (t < tasks.length - 1) [tasks[t + 1], tasks[t]] = [tasks[t], tasks[t + 1]]; break;
    case 'delT': if (!confirm('Remover esta tarefa?')) return; tasks.splice(t, 1); break;
    case 'addT': tasks.push({ pergunta: 'Localize a …', pecas_corretas: [], pergunta_opcoes: '', opcoes: [], correta: -1, dica: '', pedir_explicacao: false, _open: true }); break;
    case 'addB': draft.blocos.push({ titulo: 'Novo bloco', instrucao: '', tempo_sugerido_min: 10, tarefas: [] }); break;
    case 'delB': if (!confirm('Remover o bloco inteiro?')) return; draft.blocos.splice(b, 1); break;
    default: return;
  }
  renderInstructor();
});

function clean(c) {
  return JSON.parse(JSON.stringify(c, (k, v) => k === '_open' ? undefined : v));
}
async function saveConfig() {
  // garante que o campo em edição foi lido
  if (document.activeElement && panel.contains(document.activeElement)) document.activeElement.dispatchEvent(new Event('change', { bubbles: true }));
  try {
    const r = await fetch('api/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(clean(draft)) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.erro || 'HTTP ' + r.status);
    V.toast('Configuração salva');
  } catch (e) {
    alert('Não foi possível salvar: ' + e.message + '\n\nUse o botão "Baixar" e copie o arquivo avaliacao_config.json para a pasta do visualizador.');
  }
}
function closeInstructor() { draft = null; hidePanel(); usando3D(false); document.body.classList.remove('instr-on'); V.desviar(0); }

// ---------- Barra compacta para celular e tablet ----------
// Repassa os toques para os controles da barra lateral, que fica escondida na tela pequena.
const ferr = document.createElement('div');
ferr.id = 'evalFerr';
ferr.innerHTML = `
  <label>Transparência <input type="range" class="slider" id="fOp" min="0" max="100" value="0"></label>
  <div><button data-c="btnHide" data-sel>Ocultar</button><button data-c="btnXray" data-sel>Ver através</button><button data-c="btnResetAll">Restaurar</button><button data-c="vReset" aria-label="Vista inicial">⟲</button></div>`;
$('main').appendChild(ferr);
const fOp = $('fOp'), gOp = $('globalOp');
['input', 'change'].forEach(ev => fOp.addEventListener(ev, () => { gOp.value = fOp.value; gOp.dispatchEvent(new Event(ev, { bubbles: true })); }));
ferr.querySelectorAll('button').forEach(b => { b.onclick = () => $(b.dataset.c).click(); });
V.onFrame(() => {
  if (!document.body.classList.contains('eval-3d')) return;
  if (document.activeElement !== fOp || fOp.value !== gOp.value) fOp.value = gOp.value;
  const sem = !V.getSelected();
  ferr.querySelectorAll('[data-sel]').forEach(b => { if (b.disabled !== sem) b.disabled = sem; });
});
