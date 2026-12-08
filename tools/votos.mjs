// Olho na Fresta: lê os comentários do último episódio postado de cada série, conta os votos e anota a opção
// vencedora no VOTOS.md da série (só se a linha ainda estiver vazia). Adaptado do tools/votos.mjs do Cenário Extremo.
//
// Uso:
//   node tools/votos.mjs            conta e anota
//   node tools/votos.mjs --simular  só mostra a contagem, não muda nada
//   node tools/votos.mjs --testar   conta mesmo se já estiver anotado, sem gravar
//
// Regras da contagem:
//   - as opções são PALAVRAS (ex.: ABRIR / QUIETO), escritas na linha do episódio: "A: ABRIR / B: QUIETO";
//   - vale também "A" ou "B", "letra A", "opção B"...;
//   - um voto por pessoa (vale o último comentário dela); comentários do próprio canal não contam;
//   - um comentário que cita as duas opções não conta;
//   - empate ou nenhum voto: a linha fica vazia e a rotina segue a opção padrão da bíblia.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tokenDeAcesso } from './youtube.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PASTA_SERIES = path.join(RAIZ, 'series');
const ARQ_POSTADOS = path.join(RAIZ, 'Videos Prontos', 'postados.json');
const testar = process.argv.includes('--testar');
const simular = testar || process.argv.includes('--simular');

const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
const limpar = (t) => semAcento(t).replace(/[^A-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** o voto de um comentário: "A", "B" ou null */
export function votoDe(texto, opcoes) {
  const t = ` ${limpar(texto)} `;
  if (!t.trim()) return null;
  const cita = {};
  for (const [k, palavra] of Object.entries(opcoes)) {
    if (!palavra) continue;
    // a palavra da opção e as formas dela ("ABRE", "ABRIRIA", "QUIETA", "QUIETINHO"...): compara pelo começo
    const p = limpar(palavra).split(' ')[0];
    const raiz = p.slice(0, p.length <= 5 ? 3 : p.length - 2); // ABRIR -> ABR (abre, abriria); QUIETO -> QUIE
    cita[k] = new RegExp(`\\b${raiz}\\w*\\b`).test(t);
  }
  if (cita.A && !cita.B) return 'A';
  if (cita.B && !cita.A) return 'B';
  if (cita.A && cita.B) return null;
  const s = t.trim();
  if (s === 'A' || s === 'B') return s;
  const m = s.match(/\b(?:LETRA|OPCAO|VOTO|ESCOLHO|VAI DE|VOU DE|TIME)\s+([AB])\b/);
  return m ? m[1] : null;
}

async function comentarios(token, videoId) {
  const lista = [];
  let pagina = '';
  do {
    const url = 'https://www.googleapis.com/youtube/v3/commentThreads?' + new URLSearchParams({
      part: 'snippet', videoId, maxResults: '100', textFormat: 'plainText', order: 'time', ...(pagina ? { pageToken: pagina } : {})
    });
    const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const d = await r.json().catch(() => ({}));
    if (r.status === 403 && /insufficient|scope/i.test(JSON.stringify(d))) throw new Error('a autorização do YouTube não tem permissão para ler comentários. Rode "node tools/youtube.mjs --autorizar" e atualize o segredo YOUTUBE_REFRESH_TOKEN.');
    if (r.status === 403 && /commentsDisabled/i.test(JSON.stringify(d))) return lista;
    if (!r.ok) throw new Error(`o YouTube respondeu ${r.status}: ${d.error?.message || 'sem detalhe'}`);
    for (const it of d.items || []) {
      const s = it.snippet.topLevelComment.snippet;
      lista.push({ autor: s.authorChannelId?.value || s.authorDisplayName, dono: s.authorChannelId?.value === it.snippet.channelId, texto: s.textOriginal || s.textDisplay || '', quando: s.publishedAt });
    }
    pagina = d.nextPageToken || '';
  } while (pagina && lista.length < 2000);
  return lista;
}

const chamadoDireto = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (chamadoDireto) {
  const hoje = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short' }).format(new Date());
  const postados = fs.existsSync(ARQ_POSTADOS) ? JSON.parse(fs.readFileSync(ARQ_POSTADOS, 'utf8')) : {};
  let token = null;
  for (const nome of fs.readdirSync(PASTA_SERIES)) {
    const arq = path.join(PASTA_SERIES, nome, 'VOTOS.md');
    if (!fs.existsSync(arq)) continue;
    const texto = fs.readFileSync(arq, 'utf8');
    const titulo = (texto.match(/^#\s*Votos do público:\s*(.+)$/m) || [])[1]?.trim();
    if (!titulo) continue;
    // último episódio postado desta série: "Videos Prontos/<Série> - Parte N.mp4"
    const eps = Object.entries(postados)
      .map(([arquivo, info]) => {
        const m = semAcento(arquivo).match(/PARTE\s+(\d+)\.MP4$/);
        return m && semAcento(arquivo).startsWith(semAcento(titulo)) ? { ep: +m[1], id: info.id } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.ep - a.ep);
    if (!eps.length) { console.log(`${titulo}: nenhum episódio postado ainda.`); continue; }
    const { ep, id } = eps[0];
    const linhaRe = new RegExp(`^\\|\\s*${ep}\\s*\\|([^|]*)\\|([^|]*)\\|([^|]*)\\|\\s*$`, 'm');
    const linha = texto.match(linhaRe);
    if (!linha) { console.log(`${titulo}: a parte ${ep} não tem decisão no VOTOS.md.`); continue; }
    if (linha[2].trim() && !testar) { console.log(`${titulo}: o voto da parte ${ep} já está anotado (${linha[2].trim()}).`); continue; }
    const decisao = linha[1];
    const opcoes = { A: (decisao.match(/A:\s*([^/]+)/) || [])[1]?.trim(), B: (decisao.match(/B:\s*(.+)$/) || [])[1]?.trim() };
    token ??= await tokenDeAcesso();
    const lista = await comentarios(token, id);
    const porPessoa = new Map();
    for (const c of lista.sort((a, b) => a.quando.localeCompare(b.quando))) {
      if (c.dono) continue;
      const v = votoDe(c.texto, opcoes);
      if (v) porPessoa.set(c.autor, v);
    }
    const conta = { A: 0, B: 0 };
    for (const v of porPessoa.values()) conta[v]++;
    console.log(`${titulo} · Parte ${ep} (https://www.youtube.com/shorts/${id}): ${lista.length} comentários, ${opcoes.A}=${conta.A}, ${opcoes.B}=${conta.B}`);
    if (conta.A === conta.B) { console.log('  Empate ou nenhum voto: fica a opção padrão da bíblia.'); continue; }
    const vencedora = conta.A > conta.B ? 'A' : 'B';
    const nova = `| ${ep} |${decisao}| ${vencedora} | ${hoje} (contagem automática: ${opcoes.A} ${conta.A} x ${opcoes.B} ${conta.B}) |`;
    if (simular) { console.log(`  Simulação: anotaria ${vencedora} (${opcoes[vencedora]}).`); continue; }
    fs.writeFileSync(arq, texto.replace(linhaRe, nova), 'utf8');
    console.log(`  Anotado: ${vencedora} (${opcoes[vencedora]}) venceu.`);
  }
}
