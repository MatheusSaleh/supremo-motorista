# Multiplayer (o jogo é sempre online)

Vários jogadores dirigindo pela mesma Brasília, vendo os carros e os personagens uns dos outros e os mesmos perseguidores.
Todo mundo entra online: o jogador monta o personagem na tela de abertura e, ao confirmar, já cai numa sala.
Corridas, polarização, Suspeição, carreira e campanha continuam individuais.

```
navegador ── https ──> matheussaleh.com.br/jogo   (Vercel: o jogo, estático — nada muda)
    └────── wss ─────> mp.matheussaleh.com.br     (VPS: server/, Node.js + WebSocket)
```

## Como funciona

- **A cidade não precisa ser sincronizada:** é gerada com semente fixa (`src/core/random.ts`), igual em
  todos os clientes. Clima, hora e feriados vêm das mesmas APIs reais.
- **Cada cliente manda no próprio carro** (*client-authoritative*) e envia o estado 20× por segundo:
  posição, rotação, velocidade, esterço, flags (freio, ré, turbo, buzina, a pé, no ar) e espaço.
  São 27 bytes até o servidor e 29 no repasse com o id.
- **O servidor valida e repassa:** confere o formato, a posição e o código de espaço, exige o bit
  `ON_FOOT` nos andares de bolso e carimba o id de quem mandou antes do repasse à sala (até 8 jogadores).
- **Os carros remotos** (`src/net/RemotePlayer.ts`) são desenhados 100 ms no passado e interpolados
  entre os estados recebidos, o que deixa o movimento liso mesmo com a internet oscilando. Se os pacotes
  atrasam, o carro é projetado para frente por até 250 ms. Saltos grandes (tecla R, troca de carro)
  teleportam em vez de arrastar.
- **Uma garagem para cada um:** as Garagens do Tribunal são 8, numa rua de serviço saindo da pista do
  Eixo (`GARAGES` em `src/world/city/layout.ts`). O servidor dá
  a cada jogador a menor garagem livre da sala, e a frota e o Josué vão para lá. Oficina, lavagem,
  imunidade e o começo de cada dia usam a garagem do jogador.
- **Colisão:** cada carro remoto tem um corpo cinemático no Rapier. O seu carro bate nele e sente o
  tranco do seu lado; o outro jogador sente do lado dele.
- **A pé:** o outro jogador é um avatar animado (`src/player/Avatar.ts`, o mesmo componente do jogador
  local, sem física — a vitrine também pode usá-lo), interpolado pelo mesmo `SnapshotBuffer` dos carros.
  Ele clona o esqueleto e os clips do personagem já carregado (nada de baixar outro modelo) e veste o
  visual que a pessoa montou (seção abaixo). A cor do apelido e do minimapa também vem do visual. Quem
  chega sem visual válido recebe uma cara de `REMOTE_PERSONAS` (`src/data/elenco.ts`), estável pelo id. A
  animação (parado, andando, correndo, no ar) sai da velocidade recebida no estado e do bit `AIRBORNE`
  de `FLAG`, com os mesmos limiares do jogador local (`moveStateFromSpeed` em `src/player/PlayerState.ts`).
- **No carro:** o motorista aparece sentado (`SeatedDriver`), com o mesmo visual, até 70 m de distância.
- **Servidor fora do ar ou lotado:** a cidade para e a tela de espera (`src/hud/OnlineGate.ts`) cobre o
  jogo. Ele tenta de novo sozinho (1 s, 2 s, 4 s… até 10 s), também quando o jogador volta para a aba ou
  aperta **Tentar agora**, e continua de onde parou. **Sem servidor no ar, ninguém joga.**

## Personagem do jogador

- **Tela de criação** (`src/hud/CharacterCreator.ts` + `src/player/CreatorStage.ts`): abre em toda entrada,
  já com o último personagem montado (na primeira vez, um sorteado). Também abre pelo menu principal
  (**Meu personagem**) e por **Pausa → Online → Mudar meu personagem**.
- **Opções:** todas em `FIELDS`, em `src/data/visual.ts`. A tela, o sorteio e o código nascem dessa lista;
  os nomes ficam em `src/data/i18n/pt-BR.visual.ts`. O desenho das peças é `src/player/cabecudo.ts`.
- **Código do visual:** as escolhas viram um texto curto (`encodeLook`), salvo em `Settings.look` e enviado no
  `hello.look`. O servidor só confere tamanho e caracteres (`cleanLook`) e repassa em `PeerInfo.look`; quem
  recebe interpreta com `decodeLook`, que recusa código inválido.
- **Troca durante o jogo:** mensagem `look`, no máximo uma por segundo, e a sala inteira vê na hora.
- **Campo novo:** acrescente em `FIELDS` e troque `LOOK_VERSION`. Os códigos salvos antes disso são ignorados,
  e cada jogador monta o personagem de novo.

## Interiores compartilhados

- O campo `space` identifica a cidade (código 0, incluindo os saguões contínuos) ou um andar de bolso.
  Jogadores da mesma sala e no mesmo andar veem os avatares animados e os apelidos uns dos outros na
  cena desse interior. Jogadores em outro espaço ficam ocultos.
- A pose usa a posição real do personagem. Na entrada, na saída e na troca de andar, o cliente envia
  a pose imediatamente e o `SnapshotBuffer` limpa o histórico ao receber o novo espaço. O avatar muda
  de posição sem deslizar pelo trajeto. O marcador local do minimapa continua na entrada.
- Cada cliente monta os NPCs do andar e acompanha o próprio atendimento, com sua senha e seu
  documento. O progresso do despacho, os diálogos e as recompensas são individuais.

## Perseguidores compartilhados

Todos veem os mesmos carros das facções e da imprensa. Polarização e suspeição continuam de cada um:

- **Cada perseguidor tem um alvo:** o jogador que o atraiu (pelo próprio calor ou pela própria
  suspeição). Tomates, fotos, batidas e despistes só afetam esse jogador. Os outros veem a perseguição
  passar e podem bater nos carros.
- **Anfitrião:** o servidor escolhe um jogador por sala (o mais antigo). O computador dele roda a IA e a
  física de todos os perseguidores (`factions/Pursuers.ts`, modo autoridade) e transmite as poses
  20× por segundo. Os outros ficam em modo réplica: desenham as poses interpoladas, com corpo cinemático.
- **Pedidos:** cada jogador manda ao anfitrião quantos perseguidores quer (`want`), calculado do mesmo
  jeito que no solo (`allocateWants`). O anfitrião divide o pool (6 carros, `PURSUER_MODELS`) entre a sala.
- **Eventos:** o anfitrião manda a cada alvo só o que o atinge (`pev`: spawn, escape, photo, tomato,
  ram) e a todos os tomates em voo (`tomato`, só visual). Buzinas e flashes viajam como bits que trocam de
  valor nas poses.
- **Imunidade da garagem e novo dia:** o jogador manda `clear` e o anfitrião tira os perseguidores dele.
- **Andares de bolso:** a perseguição compartilhada pausa para quem entra. Os carros daquele alvo
  saem de cena, liberam vagas no pool e podem voltar quando o jogador sair, conforme o calor e a
  suspeição. O anfitrião continua simulando a perseguição dos demais de dentro do andar.
- **Troca de anfitrião:** se ele sair, o servidor avisa a sala (`host`) e o próximo assume. As
  perseguições em andamento recomeçam do zero (quem ainda estiver "quente" volta a ser perseguido).
- **Sozinho na sala:** o próprio jogo é o anfitrião de um alvo só.

Limitações conhecidas:
- Com o anfitrião pausado, os perseguidores param para todos.
- Se o anfitrião tiver internet ruim ou poucos quadros por segundo, os perseguidores ficam travados
  para todos.

| Arquivo | Papel |
| --- | --- |
| `src/net/protocol.ts` | Mensagens e formato binário (compartilhado com o servidor) |
| `src/net/NetClient.ts` | WebSocket do navegador, reconexão |
| `src/net/SnapshotBuffer.ts` | Fila de estados recebidos e interpolação (jogadores e perseguidores) |
| `src/net/RemotePlayer.ts` | Carro remoto, corpo cinemático, avatar a pé, apelido |
| `src/player/Avatar.ts` + `src/data/visual.ts` | Avatar animado reutilizável (sem Rapier) e o visual montado por cada jogador |
| `src/hud/CharacterCreator.ts` + `src/player/CreatorStage.ts` | Tela de criação do personagem |
| `src/hud/OnlineGate.ts` | Tela de espera enquanto não há conexão |
| `src/net/Multiplayer.ts` | Liga tudo ao `Game`; papel na sala (offline, anfitrião, réplica) e perseguição |
| `src/factions/Pursuers.ts` | Perseguidores: IA com vários alvos (anfitrião) ou réplica |
| `server/index.ts` | Servidor: salas, repasse, limites |

O apelido é escolhido na tela de personagem e pode ser trocado em **Pausa → Online**.

## Espectadores (a vitrine)

O topo de matheussaleh.com.br assiste sem jogar: em vez do `hello`, a conexão manda
`{ type: 'watch', version }` e o servidor responde com um `welcome` de espectador (`{ type: 'welcome', watch: true }`),
sem id de jogador, sala, garagem ou anfitrião.

- **Fora das salas:** espectador não conta no `ROOM_SIZE`, não recebe garagem e nunca vira anfitrião.
- **Só recebe poses:** estados de jogadores e perseguidores de **todas** as salas, a no máximo 10 por
  segundo por fonte (`WATCH_RATE`), e o `leave` (só com o id) quando um jogador sai. Apelidos nunca vão
  para espectadores: a página é pública, então só viajam id e estado. Com várias salas, os slots de
  perseguidores se repetem entre salas; quem assiste trata cada pacote como o conjunto atual da área.
- **Filtro de área:** o servidor lê o x/z de cada pose e só repassa ao espectador o que estiver a até
  800 m do escritório (`WATCH_SITE`/`WATCH_RADIUS_M` em `src/net/protocol.ts`, o mesmo ponto de `OFFICE`
  em `src/world/office/geometry.ts`). Poses dos jogadores só vão para a vitrine quando estão na cidade.
- **Limite próprio:** `MAX_WATCHERS` (padrão 300), separado do `MAX_CLIENTS` dos jogadores, para os
  visitantes do portfólio nunca ocuparem a vaga de quem quer jogar — e vice-versa.
- **Não manda nada:** qualquer mensagem do espectador além do pong do WebSocket é descartada; pose
  (binário) desconecta na hora e insistir em JSON também. O `NetClient` tem o modo `watch` para isso
  (4º argumento do construtor): manda o `watch` ao abrir, ignora qualquer tentativa de envio de estado
  e reconecta com a mesma espera crescente do modo jogador.
- O log do servidor conta os espectadores a cada entrada e saída (`espectador entrou (N/300 espectadores)`).

Teste: `node tools/teste-espectadores.mjs` sobe o servidor e simula 2 jogadores + 50 espectadores com
atraso de 150 ms, além dos limites separados.

### Quem joga aparece na vitrine

A vitrine (`src/vitrine/LiveVisitors.ts`) desenha essas poses ao vivo:

- **Conexão:** só depois do primeiro quadro (`supremo-vitrine:ready`) e com a cena à vista. No
  `supremo-vitrine:pause` do portfólio, desliga após ~10 s; no `resume`, religa. Sem servidor (ou com
  erro), nada aparece e nenhum aviso vai para a página. `?mp=ws://localhost:8787` troca o servidor;
  sem ele, vale a mesma URL do jogo (`config.multiplayer.url`).
- **Na sala:** quem está a pé é convertido com `worldToRoom` (com o piso do jogo, de relevo, para o
  resultado local bater com a sala plana) e desenhado com o `Avatar` dos jogadores remotos, no lugar
  exato — no máximo 4 de cada vez (os mais perto da cadeira). Sem apelidos e sem nenhum texto de
  jogador: o servidor nem os manda. Quem gruda na lente (até 1 m em planta) fica semitransparente, e
  colado nela (até 0,4 m) some, para ninguém tampar a cena.
- **Pela janela:** carros de jogadores e perseguidores com a geometria simples do tráfego
  (`src/vehicle/simpleCarGeometry.ts`) num `InstancedMesh` só, na cidade plana (o y do jogo vira a
  altura da rua plana), com faixas de farol e lanterna que acendem à noite como no jogo (freio mais
  forte, ré branca). Nenhum modelo de carro é baixado. Só o que cai no enquadramento atual é desenhado.
- **Reações:** visitante que entra na sala ganha uma olhada do Josué; a ~2 m da cadeira, um aceno —
  no máximo uma reação de cada tipo a cada ~20 s por jogador. E a vitrine avisa o portfólio com
  `{ type: 'supremo-vitrine:players', count }` quando muda quanta gente joga perto da sala (ele decide
  se mostra o selo "N jogando agora").

As decisões puras (sala, teto, lente, esperas) moram em `src/vitrine/liveLogic.ts`, sem three.js, com
teste próprio: `node tools/teste-vitrine-ao-vivo.mjs`.

## Rodar localmente

Requisito: Node.js 24 ou mais novo (roda o TypeScript do servidor direto, sem build).

```bash
npm --prefix server install         # só na primeira vez
npm run dev                         # jogo em http://localhost:5173 e servidor em ws://localhost:8787
```

O `npm run dev` sobe o servidor junto, se a porta 8787 estiver livre (`localOnlineServer` em
`vite.config.ts`). Para mexer no servidor, rode antes `npm run server`, que reinicia ao salvar.

Abra o jogo em duas abas (ou dois navegadores), monte um personagem em cada uma e entre num carro.

Para conferir os interiores, leve os dois jogadores até o elevador da Repartição. Suba com um de cada
vez e confira os avatares no mesmo andar. Troque de andar e desça com um deles para conferir a
visibilidade e a troca instantânea de posição. Com o anfitrião no andar de bolso, provoque uma
perseguição com o outro jogador na cidade. Tire uma senha em cada cliente para conferir o atendimento
independente.

Para testar internet ruim, simule atraso e perda no repasse:

```bash
SIM_LATENCY_MS=150 SIM_LOSS=0.05 node server/index.ts
```

Checagem de tipos do servidor: `npm run typecheck:server`.

## Configuração

| Onde | Variável | Padrão |
| --- | --- | --- |
| Jogo (build) | `VITE_MP_URL` | `wss://mp.matheussaleh.com.br` (em dev: `ws://localhost:8787`) |
| Servidor | `PORT` | `8787` |
| Servidor | `ALLOWED_ORIGINS` | site, `supremo-motorista.vercel.app`, `app://game` (desktop); localhost sempre liberado |
| Servidor | `MAX_CLIENTS` | `200` jogadores (o `server/docker-compose.yml` de produção usa `40`) |
| Servidor | `MAX_WATCHERS` | `300` espectadores da vitrine (limite separado do `MAX_CLIENTS`) |

**Limites do servidor:**
- até 80 mensagens por segundo por jogador; quem insiste além disso é desconectado;
- pacotes de no máximo 1 KB;
- `hello` (jogador) ou `watch` (espectador) obrigatório em 5 s;
- espectadores: até `MAX_WATCHERS`, só poses a até 800 m do escritório a 10/s por fonte, sem apelidos, e qualquer envio além do pong derruba a conexão;
- ping a cada 10 s, e quem não responde cai;
- apelidos limpos: até 16 caracteres, só letras, números, espaço, `.`, `-` e `_`;
- poses de perseguidores, eventos e tomates só são aceitos do anfitrião da sala.

## Instalar na VPS

O servidor roda num container (`server/Dockerfile` e `server/docker-compose.yml`), atrás do Nginx da
VPS e do Cloudflare. Assim o Node não precisa ser instalado na máquina, e o multiplayer fica isolado dos
outros serviços dela: rede própria, porta só em `127.0.0.1`, usuário sem privilégios, sistema de
arquivos só leitura e limites de memória (128 MB), CPU (30% de um núcleo) e conexões (40).

```
navegador ── wss ──> Cloudflare (proxy) ── https ──> Nginx da VPS ── ws ──> 127.0.0.1:8787 (container)
```

Os comandos supõem Ubuntu com Docker e Nginx já instalados, o domínio `matheussaleh.com.br` no
Cloudflare e um usuário no grupo `docker`.

> **Firewall:** não é preciso abrir nada. Se a VPS só aceita as portas 80/443 vindas do Cloudflare,
> **não rode** `ufw allow 'Nginx Full'`: isso abre essas portas para a internet inteira e expõe todos os
> sites da máquina sem passar pelo Cloudflare. A porta 8787 nunca é aberta: só o Nginx fala com ela.

### 1. DNS e certificado (Cloudflare)

1. **DNS → Registros:** registro **A** `mp` → IP da VPS, com o proxy **ligado** (nuvem laranja). O
   Cloudflare repassa WebSocket em todos os planos, e o ping de 10 s do servidor mantém a conexão aberta
   (o Cloudflare fecha conexões paradas por mais de 100 s).
2. **SSL/TLS → Visão geral:** modo **Completo (estrito)**.
3. **SSL/TLS → Servidor de origem → Criar certificado:** RSA, nomes `*.matheussaleh.com.br` e
   `matheussaleh.com.br`, 15 anos. Salve na VPS:

```bash
sudo mkdir -p /etc/ssl/cloudflare && sudo chmod 700 /etc/ssl/cloudflare
sudo nano /etc/ssl/cloudflare/matheussaleh-origin.pem   # "Certificado de origem"
sudo nano /etc/ssl/cloudflare/matheussaleh-origin.key   # "Chave privada" (só aparece uma vez)
sudo chmod 600 /etc/ssl/cloudflare/matheussaleh-origin.*
```

O certificado de origem só é aceito pelo Cloudflare, por isso o proxy precisa ficar ligado. Se já houver
um certificado para `*.matheussaleh.com.br` na máquina, use o mesmo.

### 2. Código e container

```bash
sudo mkdir -p /opt/supremo-mp && sudo chown "$USER" /opt/supremo-mp
git clone --depth 1 https://github.com/MatheusSaleh/supremo-motorista.git /opt/supremo-mp/app
cd /opt/supremo-mp/app/server
ss -ltnp | grep ':8787' || echo "8787 livre"            # se estiver ocupada: MP_PORT=8788 no comando abaixo
COMPOSE_PARALLEL_LIMIT=1 nice -n 19 docker compose up -d --build
docker compose ps                                       # "healthy" depois de uns 10 s
docker compose logs mp                                  # "multiplayer ouvindo na porta 8787"
```

Conferências de isolamento:

```bash
ss -ltnp | grep 8787                                    # só 127.0.0.1:8787
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8787/   # 426: o servidor só fala WebSocket
docker stats --no-stream supremo-mp                     # limite de 128 MiB
```

### 3. Nginx (wss://)

Use [`server/nginx.conf.example`](../server/nginx.conf.example). Ele só deixa passar o WebSocket na raiz
(o resto é fechado sem resposta) e limita conexões por IP: até 4 abertas e 20 novas por minuto. Sem
isso, um único cliente poderia ocupar as 40 vagas do servidor.

```bash
sudo cp /opt/supremo-mp/app/server/nginx.conf.example /etc/nginx/sites-available/mp.matheussaleh.com.br
sudo ln -s /etc/nginx/sites-available/mp.matheussaleh.com.br /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

Os limites por IP dependem de o Nginx enxergar o IP real do jogador, e não o do Cloudflare
(`real_ip_header CF-Connecting-IP` com as faixas do Cloudflare em `set_real_ip_from`).

### 4. Testar

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://mp.matheussaleh.com.br/   # 520 ou 444: sem WebSocket, fechado
```

Abra o jogo no site em dois navegadores, monte um personagem em cada um e confira se um vê o carro
do outro. Logs: `cd /opt/supremo-mp/app/server && docker compose logs -f mp`.

### Atualizar

```bash
cd /opt/supremo-mp/app && git pull
cd server && COMPOSE_PARALLEL_LIMIT=1 nice -n 19 docker compose up -d --build
docker image prune -f
```

Se `PROTOCOL_VERSION` mudar, quem estiver com a página antiga recebe o aviso para recarregar. Como o jogo
não roda sem servidor, **atualize o servidor e o site juntos**: com versões diferentes, ninguém entra.

O limite de `MAX_CLIENTS` agora vale para todo o público do jogo, e não só para quem ligava o online. Com 40
vagas, a 41ª pessoa fica na tela de espera. Antes de divulgar, aumente o limite e acompanhe a CPU.
