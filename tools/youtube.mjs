// Posta um vídeo de "Videos Prontos" no YouTube (Shorts), pela API oficial.
// Usa o título e a descrição do arquivo "NN - Nome - DESCRICAO.txt" que fica ao lado do vídeo.
//
// Uso:
//   node tools/youtube.mjs --proximo                 sobe o próximo vídeo ainda não postado (privado)
//   node tools/youtube.mjs "Videos Prontos/01 - ....mp4"
//   node tools/youtube.mjs --proximo --publico       publica de verdade (sem isso, sobe como PRIVADO)
//   node tools/youtube.mjs --proximo --simular       só mostra o que seria enviado
//   node tools/youtube.mjs --proximo --agendar=12:30 sobe e agenda para publicar às 12:30 (horário de Brasília);
//                                                    se a hora de hoje já passou, agenda para amanhã
//   node tools/youtube.mjs --lista                   mostra o que já foi e o que falta
//
// Antes de tudo, siga credenciais/LEIA-ME.txt (criar o acesso no Google uma vez).
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PASTA_CRED = path.join(RAIZ, 'credenciais');
const ARQ_CLIENTE = path.join(PASTA_CRED, 'google-cliente.json');
const ARQ_TOKEN = path.join(PASTA_CRED, 'youtube-token.json');
const PASTA_VIDEOS = path.join(RAIZ, 'Videos Prontos');
const ARQ_POSTADOS = path.join(PASTA_VIDEOS, 'postados.json');
// upload: subir vídeos; force-ssl: o YouTube só deixa ler comentários com ela (tools/votos.mjs conta os votos das séries)
const ESCOPO = 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.force-ssl';

const args = process.argv.slice(2);
const tem = (flag) => args.includes(flag);
const pedido = args.find((a) => !a.startsWith('--'));

function falar(t) { console.log(t); }
function parar(t) { console.error(`\nERRO: ${t}`); process.exit(1); }

// ---------- lista de vídeos ----------
function lerPostados() {
  try { return JSON.parse(fs.readFileSync(ARQ_POSTADOS, 'utf8')); } catch { return {}; }
}
function gravarPostados(d) { fs.writeFileSync(ARQ_POSTADOS, JSON.stringify(d, null, 2), 'utf8'); }
function videos() {
  return fs.readdirSync(PASTA_VIDEOS).filter((n) => /\.mp4$/i.test(n)).sort();
}

// ---------- textos ----------
function lerTextos(nomeVideo) {
  const arquivo = path.join(PASTA_VIDEOS, nomeVideo.replace(/\.mp4$/i, ' - DESCRICAO.txt'));
  if (!fs.existsSync(arquivo)) parar(`Não achei a descrição: ${path.basename(arquivo)}`);
  const t = fs.readFileSync(arquivo, 'utf8').replace(/\r/g, '');
  const titulo = (t.match(/T[ÍI]TULO:\s*\n([\s\S]*?)\n\s*\n/i) || [])[1]?.trim();
  const descricao = (t.match(/DESCRI[ÇC][ÃA]O:\s*\n([\s\S]*?)(?:\n=====|$)/i) || [])[1]?.trim();
  if (!titulo || !descricao) parar('Não consegui ler TÍTULO e DESCRIÇÃO do arquivo de descrição.');
  const tags = [...new Set((descricao.match(/#[\p{L}\p{N}_]+/gu) || []).map((h) => h.slice(1)))].slice(0, 15);
  return { titulo: titulo.slice(0, 100), descricao: descricao.slice(0, 4900), tags };
}

// ---------- acesso Google (OAuth, janela do navegador, uma vez) ----------
function lerCliente() {
  // na automação (GitHub Actions) as chaves vêm dos segredos, não de arquivo
  if (process.env.GOOGLE_CLIENT_JSON) {
    const j = JSON.parse(process.env.GOOGLE_CLIENT_JSON);
    const c = j.installed || j.web || j;
    if (!c.client_id || !c.client_secret) parar('O segredo GOOGLE_CLIENT_JSON está incompleto.');
    return c;
  }
  if (!fs.existsSync(ARQ_CLIENTE)) parar('Falta o arquivo credenciais/google-cliente.json. Siga o credenciais/LEIA-ME.txt.');
  const j = JSON.parse(fs.readFileSync(ARQ_CLIENTE, 'utf8'));
  const c = j.installed || j.web || j;
  if (!c.client_id || !c.client_secret) parar('O google-cliente.json está incompleto (faltam client_id e client_secret).');
  return c;
}
function abrirNavegador(url) {
  spawn('rundll32', ['url.dll,FileProtocolHandler', url], { detached: true, stdio: 'ignore' }).unref();
}
async function pedirToken(corpo) {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(corpo)
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error_description || d.error || `Google respondeu ${r.status}`);
  return d;
}
async function entrar(cliente) {
  const estado = crypto.randomBytes(16).toString('hex');
  const verificador = crypto.randomBytes(48).toString('base64url');
  const desafio = crypto.createHash('sha256').update(verificador).digest('base64url');
  const servidor = http.createServer();
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const porta = servidor.address().port;
  const volta = `http://127.0.0.1:${porta}`;
  const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    client_id: cliente.client_id, redirect_uri: volta, response_type: 'code', scope: ESCOPO,
    access_type: 'offline', prompt: 'consent', state: estado, code_challenge: desafio, code_challenge_method: 'S256'
  });
  falar('\nVou abrir o navegador para você autorizar o canal. Se não abrir, copie este endereço:\n' + url + '\n');
  abrirNavegador(url);
  const codigo = await new Promise((ok, falha) => {
    const limite = setTimeout(() => falha(new Error('Passaram 5 minutos sem autorizar.')), 5 * 60 * 1000);
    servidor.on('request', (req, res) => {
      const u = new URL(req.url, volta);
      if (u.searchParams.get('state') !== estado || !u.searchParams.get('code')) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Pedido inválido.'); return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<h2>Pronto! Pode fechar esta aba e voltar ao terminal.</h2>');
      clearTimeout(limite); ok(u.searchParams.get('code'));
    });
  }).finally(() => servidor.close());
  const t = await pedirToken({
    client_id: cliente.client_id, client_secret: cliente.client_secret, code: codigo,
    code_verifier: verificador, grant_type: 'authorization_code', redirect_uri: volta
  });
  if (!t.refresh_token) throw new Error('O Google não devolveu a permissão permanente. Tente de novo.');
  const guardado = { refresh_token: t.refresh_token };
  fs.mkdirSync(PASTA_CRED, { recursive: true });
  fs.writeFileSync(ARQ_TOKEN, JSON.stringify(guardado), 'utf8');
  return t.access_token;
}
export async function tokenDeAcesso() {
  const cliente = lerCliente();
  if (process.env.YOUTUBE_REFRESH_TOKEN) {
    // automação: nunca abre navegador; se a autorização venceu, para e avisa
    try {
      const t = await pedirToken({ client_id: cliente.client_id, client_secret: cliente.client_secret, refresh_token: process.env.YOUTUBE_REFRESH_TOKEN, grant_type: 'refresh_token' });
      return t.access_token;
    } catch (e) {
      parar(`A autorização do YouTube venceu ou foi recusada (${e.message}). É preciso autorizar de novo no PC e atualizar o segredo YOUTUBE_REFRESH_TOKEN.`);
    }
  }
  if (!fs.existsSync(ARQ_TOKEN)) return entrar(cliente);
  const { refresh_token } = JSON.parse(fs.readFileSync(ARQ_TOKEN, 'utf8'));
  try {
    const t = await pedirToken({ client_id: cliente.client_id, client_secret: cliente.client_secret, refresh_token, grant_type: 'refresh_token' });
    return t.access_token;
  } catch (e) {
    falar(`A autorização antiga não vale mais (${e.message}). Vou pedir de novo.`);
    return entrar(cliente);
  }
}

// ---------- envio ----------
// "12:30" em horário de Brasília -> data/hora no formato do YouTube (UTC). O Brasil não tem horário de verão (UTC-3).
function horarioAgendado(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
  if (!m || +m[1] > 23 || +m[2] > 59) parar('Use --agendar=HH:MM, por exemplo --agendar=12:30');
  const agora = new Date();
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora);
  let alvo = new Date(`${hoje}T${m[1].padStart(2, '0')}:${m[2]}:00-03:00`);
  if (alvo.getTime() < agora.getTime() + 10 * 60 * 1000) alvo = new Date(alvo.getTime() + 24 * 3600 * 1000);
  return alvo.toISOString();
}

async function enviar(token, nomeVideo, textos, publico, publicarEm) {
  const caminho = path.join(PASTA_VIDEOS, nomeVideo);
  const dados = fs.readFileSync(caminho);
  const metadados = {
    snippet: { title: textos.titulo, description: textos.descricao, tags: textos.tags, categoryId: '27', defaultLanguage: 'pt', defaultAudioLanguage: 'pt' },
    // agendado: o YouTube exige "privado" + publishAt; ele publica sozinho na hora marcada
    status: { privacyStatus: publicarEm ? 'private' : (publico ? 'public' : 'private'), selfDeclaredMadeForKids: false, containsSyntheticMedia: true, ...(publicarEm ? { publishAt: publicarEm } : {}) }
  };
  const inicio = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Length': String(dados.length), 'X-Upload-Content-Type': 'video/mp4'
    },
    body: JSON.stringify(metadados)
  });
  if (!inicio.ok) {
    const e = await inicio.json().catch(() => ({}));
    parar(`O YouTube recusou o início do envio (${inicio.status}): ${e.error?.message || 'sem detalhe'}`);
  }
  const destino = inicio.headers.get('location');
  falar(`Enviando ${(dados.length / 1048576).toFixed(1)} MB...`);
  const r = await fetch(destino, { method: 'PUT', headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(dados.length) }, body: dados });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) parar(`O envio falhou (${r.status}): ${d.error?.message || 'sem detalhe'}`);
  return d.id;
}

// ---------- principal ----------
// (só roda quando este arquivo é chamado direto; o tools/votos.mjs importa o tokenDeAcesso sem disparar nada)
const chamadoDireto = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (!chamadoDireto) { /* importado como módulo */ } else {
// --autorizar: pede uma autorização nova (abre o navegador) e só guarda, sem enviar vídeo
if (tem('--autorizar')) {
  await entrar(lerCliente());
  falar('\nPronto! Autorização nova guardada em credenciais/youtube-token.json.');
  process.exit(0);
}
// --copiar-token / --copiar-cliente: põe o valor do segredo na área de transferência (para colar no GitHub sem abrir arquivos)
if (tem('--copiar-token') || tem('--copiar-cliente')) {
  const texto = tem('--copiar-token')
    ? JSON.parse(fs.readFileSync(ARQ_TOKEN, 'utf8')).refresh_token
    : JSON.stringify(JSON.parse(fs.readFileSync(ARQ_CLIENTE, 'utf8')));
  if (!texto) parar('Não achei o valor para copiar.');
  const p = spawn('clip', [], { stdio: ['pipe', 'ignore', 'ignore'] });
  p.stdin.end(texto);
  await new Promise((ok) => p.on('close', ok));
  falar(`Copiado! Agora cole (Ctrl+V) no campo "Secret" do GitHub: ${tem('--copiar-token') ? 'YOUTUBE_REFRESH_TOKEN' : 'GOOGLE_CLIENT_JSON'}.`);
  process.exit(0);
}
const postados = lerPostados();
if (tem('--lista')) {
  for (const v of videos()) falar(`${postados[v] ? 'JÁ POSTADO ' : 'pendente   '} ${v}${postados[v] ? '  ' + postados[v].link : ''}`);
  process.exit(0);
}
let nome = pedido ? path.basename(pedido) : null;
if (!nome && tem('--proximo')) nome = videos().find((v) => !postados[v]);
if (!nome) parar('Diga qual vídeo (ou use --proximo). Para ver a lista: --lista');
if (!fs.existsSync(path.join(PASTA_VIDEOS, nome))) parar(`Vídeo não encontrado em Videos Prontos: ${nome}`);
if (postados[nome]) parar(`Esse vídeo já foi postado: ${postados[nome].link}`);

const textos = lerTextos(nome);
const publico = tem('--publico');
const argAgendar = args.find((a) => a.startsWith('--agendar='));
const publicarEm = argAgendar ? horarioAgendado(argAgendar.split('=')[1]) : null;
const quando = publicarEm ? new Date(publicarEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) : '';
falar(`Vídeo:   ${nome}\nTítulo:  ${textos.titulo}\nVisível: ${publicarEm ? 'agendado para ' + quando + ' (Brasília)' : (publico ? 'PÚBLICO' : 'privado (só você vê)')}\nTags:    ${textos.tags.join(', ')}\n`);
if (tem('--simular')) { falar('Simulação: nada foi enviado.'); process.exit(0); }

const token = await tokenDeAcesso();
const id = await enviar(token, nome, textos, publico, publicarEm);
const link = `https://www.youtube.com/shorts/${id}`;
postados[nome] = { id, link, publico, agendadoPara: publicarEm, em: new Date().toISOString() };
gravarPostados(postados);
if (publicarEm) {
  falar(`\nPronto! Agendado para ${quando} (Brasília): ${link}\nAté lá ele fica privado. O YouTube publica sozinho na hora marcada.`);
} else {
  falar(`\nPronto! ${publico ? 'Publicado' : 'Enviado como privado'}: ${link}`);
  if (!publico) falar('Confira no YouTube Studio e, se estiver bom, mude para Público lá (ou rode de novo com --publico em outro vídeo).');
}
}
