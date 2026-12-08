# Série: A Neblina (canal Olho na Fresta) — suspense em 1ª pessoa, o público decide

Bíblia da série. A rotina do Claude (a cada 2 dias) lê este arquivo, `EPISODIOS.md` e `VOTOS.md` antes de escrever a
próxima parte. **É ficção.** Toda descrição diz "História de ficção".

## Premissa
Uma neblina branca engoliu a cidade no meio da aula. Quem entra nela não volta. A neblina **imita vozes de quem você
ama** para te fazer sair (a "mãe" na porta da Parte 1). Você é um aluno preso na escola com a Bia e o professor.
Cada parte termina com uma decisão que o público vota nos comentários.

## Personagens (vozes do Gemini em `tools/voz_gemini.py`, tabela VOZES)
- **VOCE** — o protagonista; a câmera é o olho dele (1ª pessoa, braços na tela). Voz: Puck.
- **BIA** — melhor amiga, corajosa, desconfiada. Cabelo cacheado, blusa verde-água. Voz: Leda.
- **PROFESSOR** — sério, sabe mais do que conta. Camisa cinza-azulada, gravata vinho, bigode. Voz: Charon.
- **MAE** — a voz imitada pela neblina: doce demais, lenta, arrepiante. Nunca aparece; só a voz atrás de portas. Voz: Aoede.
- **CAIO** — colega que entrou na neblina na Parte 1. Só vulto/silhueta, olhar vazio (rosto "blank").

## Regras de escrita (pedidos do Pedro)
- **Duração:** 45 a 60 segundos de falas + 4,6 s da votação. Uns **11 a 14 falas** curtas.
- **Só diálogo**, sem narrador. Cada fala no formato `PERSONAGEM (jeito de falar): texto` (ver `partes/01/roteiro.txt`).
- **Clareza:** nunca use "ela/ele" quando puder confundir quem é (pedido do Pedro). Diga "a neblina", "a voz", etc.
- **Terror leve de Shorts:** suspense, sustos, mistério. Nada de sangue, morte mostrada ou violência.
- **Começo:** a 1ª fala já retoma o voto ("Abre logo!", se o público votou ABRIR) — sem "olá" nem resumo longo.
- **Pistas em tela:** mensagens no celular, localização, sombra no vidro da porta — 1 ou 2 por parte.
- **Fim:** gancho + votação com DUAS palavras em MAIÚSCULAS (ex.: ABRIR / QUIETO), cada uma com uma linha curta
  explicando ("deixa a 'mãe' entrar"). A tela mostra "O QUE VOCÊ FARIA? COMENTA UMA PALAVRA 👇" e
  "A mais votada decide a PARTE N+1".
- **Voto:** se `VOTOS.md` tiver a vencedora anotada, siga ela; se a linha estiver vazia (empate ou nenhum voto),
  siga a **opção padrão** (coluna "Padrão" de `EPISODIOS.md`) sem dizer que foi o público.

## Prender a atenção (o objetivo do canal, pedido do Pedro)
O canal existe para **chamar a atenção e deixar curioso**, para a pessoa assistir até o fim e querer a próxima parte.
Toda parte precisa passar nestas regras antes do commit:
- **Primeiros 2 segundos:** a 1ª fala já está no meio do perigo (um grito, uma ordem, uma pergunta assustada).
  Nada de apresentação. Quem passa o dedo tem que parar.
- **Uma pergunta aberta o tempo todo:** cada parte **responde uma** pergunta antiga e **abre uma nova, maior**.
  Nunca resolva o mistério principal (o que é a neblina, o que o professor esconde, o que houve com o Caio).
- **Pistas que deixam curioso:** algo que não bate (a localização no hospital, um nome errado na mensagem, o
  professor sabendo demais). Mostre a pista e não explique na hora.
- **Subida de tensão:** cada parte fica mais perigosa que a anterior. No meio da parte, um susto ou uma virada.
- **Corte no pico:** a última fala antes da votação é o momento de maior tensão (algo entra, alguém some, uma voz
  conhecida chama). Nunca termine numa cena calma.
- **Votação difícil:** as duas opções têm que ser tentadoras e arriscadas. Ninguém pode achar a resposta óbvia.
- **Ritmo:** falas curtas (até ~5 segundos cada), sem pausa morta, sem repetir o que o público já viu.
- **Título:** promete o mistério sem contar o final (ex.: "...e minha 'mãe' bateu na porta 😨"). Sempre com "(Parte N)".

## Visual
Bonecos 3D (`src/videos/dumont3d/chars.ts`), contorno preto, câmera em 1ª pessoa com lente olho de peixe, braços na
tela, selo "PARTE N", legendas brancas (a voz imitada em vermelho-claro itálico). Lugares já prontos: a sala de aula,
a quadra lá fora, a porta da sala, a neblina (paredão e no chão). Partes novas podem criar lugares novos (corredor,
pátio, portão, ônibus, hospital) copiando o jeito de `src/videos/neblina/world.ts`.

## Como cada parte é feita (pastas)
- `series/a-neblina/partes/NN/roteiro.txt` — as falas no formato do Gemini.
- `series/a-neblina/partes/NN/parte.json` — composição, pastas e nome do vídeo (ver a Parte 1).
- `series/a-neblina/partes/NN/DESCRICAO.txt` — TÍTULO e DESCRIÇÃO no formato do `tools/youtube.mjs`.
- `src/videos/neblina-pNN/` — as cenas da parte (cópia adaptada da parte anterior), com `lines_cena.json` (tempos
  planejados de cada fala). O GitHub gera as vozes de verdade e estica as cenas até elas sozinho.
- `audio/nebNN.py` — o som da parte (cópia adaptada de `audio/neb01.py`).
- Commit com `[postar]` na mensagem mudando o `parte.json` → o GitHub monta, confere e posta.
