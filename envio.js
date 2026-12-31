// Envio automático dos resultados para a planilha Google do instrutor.
// O endereço fica em envio_config.json. Se estiver vazio, o Modo avaliação usa o servidor Python local.
// Cada resultado é guardado neste navegador ANTES do envio e só é apagado quando a planilha confirma.

const CHAVE = 'arriel2_envios_pendentes';
const ESPERA_MS = 60000;
let url = null;               // null = ainda não foi possível ler; '' = envio pela internet desligado
let memoria = [];             // reserva caso o navegador bloqueie o localStorage
let enviando = null;

export const enderecoValido = u => /^https:\/\/script\.google\.com\/.+\/exec$/.test(u) || /^http:\/\/localhost[:/]/.test(u);

export async function lerUrl() {
  if (url !== null) return url;
  try {
    const r = await fetch('envio_config.json?t=' + Date.now());
    if (r.ok) url = String((await r.json()).url_planilha || '').trim();
    else if (r.status === 404) url = '';
  } catch (e) {
    if (e instanceof SyntaxError) { console.error('envio_config.json com erro de escrita', e); url = 'arquivo inválido'; }
  }
  return url;
}

function ler() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || memoria; } catch { return memoria; }
}
function gravar(lista) {
  memoria = lista;
  try { lista.length ? localStorage.setItem(CHAVE, JSON.stringify(lista)) : localStorage.removeItem(CHAVE); } catch { /* fica só na memória */ }
}
export const novoId = () => Date.now().toString(36) + '-' + Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
export const pendentes = () => ler().length;
export const estaPendente = id => ler().some(p => p.id === id);
export function guardar(pacote) { gravar([...ler().filter(p => p.id !== pacote.id), pacote]); }

async function enviarUm(destino, pacote) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ESPERA_MS);
  try {
    // text/plain evita a consulta prévia (CORS preflight), que o Google Apps Script não responde
    const r = await fetch(destino, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(pacote), signal: c.signal });
    const j = await r.json();
    if (!j.ok) throw new Error(j.erro || 'a planilha recusou o envio');
  } finally { clearTimeout(t); }
}

// Tenta enviar tudo o que está guardado. Repetir é seguro: a planilha ignora um id já recebido.
export function enviarPendentes() {
  if (enviando) return enviando;
  enviando = (async () => {
    if (!ler().length) return;
    const destino = await lerUrl();
    if (!destino || !enderecoValido(destino)) return;
    let enviados = 0;
    for (const p of ler()) {
      try { await enviarUm(destino, p); }
      catch (e) { console.warn('Envio não concluído, será repetido:', e.message); continue; }
      gravar(ler().filter(x => x.id !== p.id));
      enviados++;
    }
    if (enviados) window.dispatchEvent(new CustomEvent('envio-concluido'));
  })().finally(() => { enviando = null; });
  return enviando;
}

window.addEventListener('online', enviarPendentes);
setInterval(enviarPendentes, 60000);
enviarPendentes();
