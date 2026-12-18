# Plano: interiores e missões de despacho

Objetivo: um segundo tipo de missão além das corridas. O Josué busca um documento dentro de um prédio
e entrega em outro. Para isso, o jogo ganha interiores com NPCs. Sem perder o desempenho da cidade
densa e sem quebrar o multiplayer. Rascunho em 21/11/2026, aguardando aprovação.

## Decisões do usuário (21/11/2026)

| Tema | Decisão |
|---|---|
| Tipo de interior | **Mescla:** o térreo é contínuo, no próprio prédio, sem corte. Os andares de cima são interiores "de bolso", com fade (ver abaixo). |
| Câmera | Terceira pessoa com zoom automático em lugar apertado. |
| Movimento | O jogador anda ou corre dentro dos prédios (os mesmos controles de fora). |
| Multiplayer | Dois jogadores podem entrar juntos no mesmo interior e se ver lá dentro. |

**Pressuposto ainda não confirmado:** o tempo da missão continua correndo lá dentro. Correr é o jeito de
ganhar tempo, e a burocracia (fila, carimbo) é a pressão.

## O loop: "Despacho"

1. O Rádio do Tribunal oferece um despacho no lugar de uma corrida: *"Buscar ofício no Protocolo de A e
   entregar no Gabinete de B"*.
2. O jogador dirige até A e estaciona na vaga marcada (beacon). O carro fica lá fora.
3. Ele entra pelo térreo (contínuo) e anda até o balcão ou o elevador.
4. **Burocracia:** pegar senha, esperar ser chamado, ir ao balcão certo, levar um carimbo de outro andar
   (elevador → interior de bolso).
5. Pega o documento. O HUD mostra o papel na mão e o modelo do Josué segura uma pasta.
6. Volta ao carro e dirige até B. Lá, entrega ao NPC certo, que às vezes "saiu para almoçar".
7. Recebe o pagamento: diária, bônus de tempo, penalidades e a reação do destinatário.

## Arquitetura

### Térreo contínuo (no mapa)
- Só nos **prédios de missão** (uma lista curta e escolhida, não todos). A casca do prédio continua
  mesclada e instanciada como hoje. O que muda é o térreo: em vez de pilotis vazios ou fachada fechada,
  vira um saguão aberto com vidro, portaria, balcão e elevadores.
- O saguão é uma peça do kit de interiores (abaixo), posicionada no lote pelo gerador determinístico.
  Os colisores do saguão são estáticos e baratos. A malha usa LOD: abaixo de uns 80 m vira só a
  fachada de vidro.
- Combina com Brasília: térreo livre sobre pilotis, portaria e guarita.

### Andares "de bolso" (fora do mapa)
- Ao apertar o botão do elevador (ou subir a escada): fade, teleporte para uma cena montada fora do mapa
  (y = −1000, cada interior numa coordenada fixa derivada do id do prédio), troca de iluminação
  (desliga céu, neblina e chuva e liga a luz interna), áudio abafado e música de elevador.
- **Os colisores só existem enquanto alguém está dentro.** São criados ao entrar e destruídos ao sair
  (ou mantidos em cache para os 2 ou 3 últimos).
- Para sair, a porta do elevador faz o fade de volta ao saguão.

### Kit de interiores (`src/world/interiors/`)
- Módulos de 4 m, como `CityKit.building`: recepção, corredor, balcão de protocolo, sala de espera
  (cadeiras e painel de senha), gabinete, copa e cartório. Os módulos se combinam a partir de uma seed,
  e a mesma seed gera o mesmo andar para todos os jogadores.
- Tipos de prédio na primeira leva: **repartição** (protocolo), **gabinete** (Tribunal),
  **sede do Banco Confiança S.A.** Depois: redação de jornal fictício e saguão de hotel.
- Peças repetidas (cadeiras, mesas, divisórias) são instanciadas, com poucas draw calls por andar.

### Câmera
- `CameraRig` já tem colisão por raycast. Lá dentro: distância máxima menor, pitch limitado, paredes
  e teto entram no raycast e a câmera se aproxima suavemente ao passar por porta ou corredor.
- Paredes entre a câmera e o jogador ficam semitransparentes (dithering), em vez de a câmera pular.

### NPCs internos
- Os NPCs com papel na missão (protocolista, secretária, assessor, segurança) usam `CharacterAsset` +
  `PASSENGER_LOOKS`, com animação parada e de digitar. A interação é com **E**, num balão de fala.
- Figurantes (a fila, gente sentada) reaproveitam os bonecos de `Pedestrians`.
- Piadas de burocracia: o segurança reclama se você correr ("aqui não é pista!"), mas não impede.
  O painel de senha chama todo mundo menos você. "O sistema caiu."
- Todo o texto vai em `src/data/` com chaves de i18n.

### `DispatchManager` (`src/missions/`)
- Fases: `offered → toPickup → insideA → toDropoff → insideB → result`.
- Fica em paralelo ao `RideManager`. O rádio sorteia entre corrida e despacho (os dois nunca ao mesmo
  tempo). Reaproveita `RideHud`, o minimapa, `Beacon` e `DirectionArrow`.
- Os dados de templates, prédios e cadeias de NPC ficam em `src/data/dispatch.ts`.

### Integração
| Sistema | Integração |
|---|---|
| Suspeição / Caixeta | Documento "sigiloso" sobe a suspeição com o tempo. O Caixeta pede despachos particulares. |
| Perseguidores | Esperam na porta enquanto o jogador está dentro, como imprensa de plantão. A porta dos fundos conta como fuga. |
| Carro | Fica estacionado. Complicação: guincho ou multa em vaga proibida. |
| Carreira | Pagamento e estatísticas do dia. Conquistas de despacho. |
| Save | Não salva no meio da missão, como as corridas. |

### Multiplayer (entrar juntos)
- O estado do jogador ganha um campo `space`: `0` = cidade, ou o id do interior e do andar.
- A coordenada de cada andar de bolso é fixa e determinística, então dois jogadores no mesmo
  `space` estão no mesmo lugar e se veem normalmente. Jogadores em outro `space` ficam ocultos.
- Os NPCs e o progresso da missão continuam **individuais** (as carreiras não se misturam). Os dois veem
  os mesmos NPCs, mas cada um tem a própria senha e o próprio documento.
- A perseguição compartilhada pausa para quem está dentro. O host continua rodando a IA para os outros.
- `PROTOCOL_VERSION` sobe, e o servidor só valida o campo novo.

## Regra de conteúdo

Instituições reais (PF, TST, PGR, INSS etc.) continuam só como cenário: **nunca são origem nem destino
de despacho** e não ganham interior jogável. Os despachos usam o Tribunal, o Banco Confiança S.A.,
autarquias e repartições fictícias e os setores comerciais.

## Fases

Acompanhamento no GitHub: épico #34.

| Fase | Tema | Situação |
|---|---|---|
| I1 (#27) | Infraestrutura: `InteriorManager`, `space`, fade/teleporte, luz e áudio internos, câmera de interior, uma sala de teste | ✅ |
| I2 (#28) | Kit de interiores + saguão contínuo em 3 tipos de prédio (repartição, gabinete, Banco Confiança) | ✅ |
| I3 (#29) | NPCs internos, interação com E, balões, cadeia de burocracia (senha, balcão, carimbo) | ✅ |
| I4 (#30) | `DispatchManager`: oferta no rádio, fases, HUD, minimapa, pagamento | ✅ |
| I5 (#31) | Complicações e integração: suspeição, perseguidores na porta, guincho, variações de documento | ✅ |
| I6 (#33) | Multiplayer no interior (`space` no protocolo, versão nova) | ⏳ |
| I7 (#32) | Polimento: áudio, balanceamento, conquistas, mais tipos de prédio | ⏳ |

Parar para teste ao fim de cada fase. `npm run build` precisa passar.

### I1 — infraestrutura (feito)
- `src/world/interiors/kit.ts` (`RoomKit`): cômodo com piso, teto e paredes com aberturas (verga e lambri),
  luminárias, janelas falsas (escurecem à noite), placas em canvas, portas de elevador e de gabinete,
  cadeiras de espera, mesas, arquivos, plantas e marcadores amarelos no chão. UV em escala de mundo
  (o granilite repete a cada 1 m).
- `src/world/interiors/spaces.ts`: o **Anexo de Protocolo do Tribunal** (fictício). O térreo tem balcão,
  painel de senha, espera e elevadores. O 2º andar tem um corredor estreito com gabinetes e a sala de
  despacho. Cada espaço tem um `slot` fixo: o bolso fica em (7000 + 120 × slot, 0, 7000).
- `src/world/interiors/InteriorManager.ts`: cena própria (luz hemisférica + pontuais, sem céu nem
  neblina), colisores criados ao entrar e removidos ao sair, portas da cidade (`Level.doors`), fade
  (`.screen-fade`), `anchor` (a porta por onde entrou) e `spaceId` (para a I6).
- A porta fica na fachada do Tribunal voltada para a praça, entre duas colunas, com um degrau
  (`praca.ts` → `buildAnexoDoor`).
- `Game`: **E** a pé usa porta/elevador antes do carro. O Josué e a câmera (com o ouvinte de áudio) mudam
  de cena. Minimapa, corridas, tráfego, pedestres, sombra e multiplayer usam a porta como posição
  enquanto ele está dentro. Saída automática no fim do dia e ao ir para o menu.
- Câmera (`cfg.camera.indoor`): até 3,6 m, pitch máx. 0,7, FOV 66 e colisão com paredes e teto. Ao
  atravessar uma porta, ela recomeça colada e se afasta suavemente (`CameraRig.snap`).
- Áudio: ambiente abafado e bem baixo, e música de saguão (faixa `saguao`).
- Medido (Chrome headless): 2º andar com cerca de 108 draw calls. Os colisores voltam ao número de antes
  ao sair.
- Testado no jogo (#27): rua → térreo → elevador → 2º andar → térreo → rua com **E** e com o botão de
  toque (`tb-e`), câmera do corredor estável a 3,6 m/FOV 66 sem atravessar parede, e saída automática
  no "Menu principal" e no fim do expediente (este último não saía: `endShift` agora chama
  `leaveInteriorNow` antes do contracheque).
- **Ainda não feito (fica para as próximas fases):** paredes semitransparentes entre câmera e Josué (a
  colisão já resolve nos dois andares de teste), instanciar os móveis (I2) e outros jogadores visíveis
  dentro do prédio (I6; hoje eles veem o Josué parado na porta).

### I2 — térreo contínuo e três prédios de missão (feito, #28)
- **Saguão contínuo como peça do kit** (`src/world/city/saguao.ts`): térreo aberto de vidro com
  portaria/balcão, espera, painel de senha e elevadores, montado no lote pelo gerador da cidade. A
  casca acima (palácio/torre) continua mesclada e instanciada como sempre. Balizadores no vão de
  entrada: passa o Josué a pé, o carro oficial fica de fora. Cada saguão assenta como peça rígida na
  cota mais alta do lote (fundação funda + degraus, como a torre do escritório): nivelado pela cota
  mínima, a grama atravessava o piso — o terreno varia até 1,4 m sob o Banco Confiança.
- **Três prédios, só fictícios** (`src/world/interiors/buildings.ts`): o Anexo de Protocolo (gabinete
  do Tribunal, 1 andar de bolso), a nova **Repartição Geral de Ofícios** na Via Sul (2 andares) e a
  sede do **Banco Confiança S.A.** (1 andar). A porta de bolso do Tribunal acabou: entra-se andando
  pelo saguão e o elevador leva ao bolso; ao descer, o Josué reaparece no saguão, que é o `anchor`
  dele no minimapa/multiplayer enquanto está lá em cima.
- **Kit em módulos de 4 m** (`src/world/interiors/floorPlan.ts`, lógica pura): corredor central,
  saguão do elevador e salas (recepção, protocolo, espera, gabinete, copa, cartório) combinadas pela
  seed fixa de cada andar — a mesma seed gera o mesmo andar para todos. Teste:
  `node tools/teste-interiores-i2.mjs`. O `spaces.ts` só traduz a planta para o `RoomKit`.
- **Móveis instanciados:** cadeiras, luminárias, caixilhos, puxadores, pilhas de papel e folhagens
  viraram `InstancedMesh` por material/geometria (`RoomKit.finish`). Medido no jogo (anexo-2, andar
  com 8 salas): 151 peças em 7 malhas instanciadas e ~104 draw calls no frame, contra as ~108 da
  salinha de duas peças da I1.
- **LOD:** móveis, placas e luminárias dos saguões têm `cullDistance` de 80 m; de longe sobra só a
  fachada de vidro e a casca.
- **Pedestres:** `occupy` no lote e `Level.keepOut` com os retângulos dos saguões — trechos de
  calçada que cruzam um saguão saem do grafo de passeio (`Pedestrians`).
- **Câmera:** `indoorAt` cobre os saguões (distância/pitch de interior). As paredes sólidas de
  saguões e andares têm material próprio com `alphaHash`; quando encurtar a câmera a deixaria colada
  no Josué, o `CameraRig` dissolve a parede em dithering em vez de atravessá-la.
- **Minimapa:** prédios de missão ganharam ícone próprio (`Landmark.icon = 'mission'`, folha de
  ofício com carimbo).
- Testado no jogo (Chrome headless, build `?debug`): entrar andando no saguão do Tribunal, elevador
  nos três prédios (inclusive Repartição 2º → 3º → 2º → saguão), `anchor` no saguão, LOD a 80 m e as
  draw calls acima. `npm run build` verde.

### I3 — NPCs, interação e cadeia de burocracia (feito, #29)
- **Cadeia em dados** (`src/data/bureaucracy.ts`, lógica pura): senha no totem do saguão → espera o
  painel chamar → balcão certo (a protocolista do térreo protocola) → carimbo em outro andar (o
  assessor, no gabinete principal do bolso) → volta ao balcão e recebe o documento. A senha vale só
  no prédio onde foi tirada, cada NPC responde conforme a etapa (a secretária é o "balcão errado"
  que aponta o caminho) e as falas fiadas rodam em rodízio sem repetir em sequência. Teste:
  `node tools/teste-interiores-i3.mjs`. A I4 (#30) reaproveita a mesma cadeia dentro do despacho;
  aqui ela anda sozinha, sem relógio nem pagamento.
- **NPCs com papel** (`src/world/interiors/npcs.ts`): protocolista, secretária, assessor e
  segurança com os modelos de passageiro (`CharacterAsset` + `PASSENGER_LOOKS`, visual estável por
  prédio/papel). De pé rodam o idle do `Avatar` e viram para o jogador de perto; sentados usam a
  pose final do clip `Sitting` congelada (o mixer roda uma vez, como no motorista ao volante), com
  o quadril assentado na cadeira. Os lugares saem da planta: o `spaces.ts` registra o NPC de cada
  sala ao mobiliá-la (o assessor está sempre no gabinete principal) e o `saguao.ts` expõe as
  âncoras do térreo (`Level.lobbies`). Cada NPC com papel tem cápsula de colisão própria.
- **Interação com E** na prioridade NPC/totem > porta/elevador > carro (`Game.interact` e o prompt
  seguem a mesma ordem), com o balão de fala do `RideHud` sobre a cabeça de quem fala e um aviso
  com o próximo passo a cada avanço da cadeia.
- **Painel de senha dinâmico** por saguão (canvas sobre a placa estática, redesenhado só quando o
  número muda): chama outras senhas a cada ~4,5 s, pula a sua sem dó, e só depois de 2–4 chamadas
  alheias chama a sua e libera o balcão. O totem de senhas é mobília nova do saguão.
- **Segurança anticorrida:** correr (Shift) perto de um segurança rende um "aqui não é pista!" em
  balão, com intervalo entre reclamações — sem nunca impedir o passo.
- **Figurantes** sentados nas cadeiras de espera (saguões e salas de espera dos andares): os
  bonecos baratos estilo `Pedestrians` em 4 `InstancedMesh`, matrizes calculadas uma única vez.
- **Desempenho:** no máximo 3 mixers rodando por saguão/andar (os NPCs de pé mais perto; os
  sentados não rodam mixer), saguões montam ao aproximar (80 m) e os andares de bolso montam ao
  entrar e desmontam ao sair, como os colisores. Medido no jogo (anexo-2, com os NPCs): 4 NPCs com
  papel, figurantes nas cadeiras e ~170 draw calls no frame do andar (a cena do bolso substitui a cidade).
- Textos todos em i18n (`pt-BR.interiors`), humor só de burocracia genérica. No Debug (Teleporte →
  Interiores): "painel: chamar minha senha" e "zerar a cadeia de burocracia".
- Testado no jogo (Chrome headless, build `?debug`, tudo pela tecla E): cadeia completa no Anexo
  (totem → painel → balcão → elevador → assessor → elevador → balcão), NPCs e teto de animados nos
  quatro andares e nos três saguões, e a reclamação do segurança correndo no saguão.
  `npm run build` verde; testes puros da I2 e da I3 verdes.

### I4 — missão de despacho (feito, #30)
- **Relógio dentro do prédio:** seguiu o pressuposto do plano: **corre** desde o aceite, também no
  saguão e nos andares de bolso. É uma constante (`DISPATCH_TIMING.clockRunsInside` em
  `src/data/dispatch.ts`); `false` pausa o tempo lá dentro.
- **`src/missions/DispatchManager.ts`**, em paralelo ao `RideManager`, com as fases
  `offered → toPickup → insideA → toDropoff → insideB → result`. "Dentro" = a pé no retângulo do saguão
  contínuo (`LobbyAnchors.rect` + cota do piso) ou num andar de bolso do prédio (`InteriorManager.buildingId`).
- **Rádio:** o `RideManager.offer` sorteia despacho (30%, só no lugar de corrida comum, nunca de favor) e
  delega ao `DispatchManager` pelo gancho `offerDispatch`. Enquanto o despacho existe (oferta, missão ou
  conta), `rides.callsAllowed` fica desligado; o `callsAllowed` da carreira vale para os dois.
  Enter/botão do rádio vão para `Game.acceptOffer` (atende o que estiver oferecido).
- **Buscar em A** é a cadeia da I3 inteira. Ao concluir, o `InteriorNpcs` emite `chainDone` com o prédio; se
  for A, o papel vai para a mão (se for outro prédio, aviso de "papel de outro prédio"). **Entregar em B** é
  falar com quem recebe (`recipient` do modelo: o assessor no gabinete ou a protocolista no balcão),
  pelo novo `InteriorNpcs.interceptor`; os outros NPCs apontam o caminho. Sem papel, a conversa é da cadeia.
- **HUD/minimapa:** a view tem o formato da `RideView` (o `RideHud` só ganhou o selo do papel): oferta no
  rádio com a etiqueta "Despacho", painel com "Na mão: o ofício", dicas por fase e "Atrasado! O prazo vence
  em N s". O minimapa aponta a porta. `Beacon` + uma **vaga marcada** pintada ("OFICIAL") a 14 m do vidro
  (`LobbyAnchors.parking` e `entrance`); a `DirectionArrow` aponta a vaga de carro e a porta a pé, e some
  dentro dos prédios (no bolso as coordenadas são outras).
- **Pasta na mão:** pasta de papelão com elástico presa ao osso da mão direita do Josué (compensa a escala
  do armature), visível com o papel na mão.
- **Pagamento** (`dispatchPayment`): diária R$ 300 + R$ 2/s que sobrar; atrasado, 40% da diária (até 75 s
  de tolerância); vencido, −R$ 120. Adicional noturno e as multas das corridas (batida, patrimônio, lago)
  com o seguro da Oficina. **Carreira:** `DayStats` ganhou despachos entregues/atrasados/vencidos (linha no
  contracheque), `totals.dispatches`; a hora extra espera o despacho e a manchete conta despachos como trabalho.
- **Save:** nada do despacho é salvo; ao carregar, ao ir para o menu ou no dia seguinte, ele some.
- **Só prédios fictícios:** `DISPATCH_BUILDINGS` = Anexo, Repartição, Banco Confiança (5 modelos em
  `DISPATCHES`). Teste puro: `node tools/teste-interiores-i4.mjs`. Debug: Teleporte → Interiores →
  "despacho do rádio agora".
- Testado no jogo (Chromium headless, build `?debug`): rádio sorteando despacho no lugar da corrida,
  aceite, vaga/farol/seta, cadeia em A (totem → painel → balcão → carimbo no bolso → elevador → balcão),
  papel na mão (selo e pasta), seta para B, balcão de B apontando o gabinete, entrega ao assessor no bolso
  de B, conta e estatística; também entrega atrasada, prazo vencido e oferta expirando. `npm run build`
  verde; testes puros da I2, I3 e I4 verdes.
- **Fica para a I5:** "saiu para almoçar", guincho/multa na vaga, perseguidores na porta, suspeição de
  papel sigiloso e variações de documento.

### I5 — complicações do despacho (feito, #31)
- **Documento sigiloso:** 25% dos despachos do rádio vêm carimbados "sigiloso" (etiqueta vermelha na oferta,
  "· SIGILOSO" no selo do papel). Com ele na mão, a suspeição sobe `SUSPICION.secretDoc` (0,3/s) e a foto
  da imprensa vale como flagrante. Paga um adicional de sigilo (R$ 120).
- **Despacho particular do Dr. Caixeta:** quando o celular dele toca, 35% das vezes (`FAVORS.dispatchChance`)
  o favor é um despacho em vez de corrida (`CAIXETA_DISPATCHES`: "o envelope pardo" do banco para um
  gabinete, ou "a procuração genérica" de volta ao banco; sempre sigiloso). Aceitar, recusar (deixar
  expirar) e entregar mexem na suspeição como os outros favores; paga "consultoria" (4× a diária da
  corrida, metade se atrasar), conta como favor no dia (manchete "favores", finais) e é cancelado no
  escândalo.
- **Imprensa de plantão:** dentro de um prédio de missão (saguão ou andar de bolso), o alvo dos
  perseguidores vira a porta da frente (`PursuitTarget.waiting`): eles chegam, param a ~20 m
  (`PURSUIT.waitDistance`) e esperam, sem tomate, sem foto, sem desistir, buzinando de vez em quando.
  Cada saguão ganhou uma **porta dos fundos** (parede lateral, placa "SAÍDA · FUNDOS", `LevelLift`
  `fundos-<prédio>`): sair por ela despacha todos que esperavam (`Pursuers.shakeOff`), com polarização e
  corrida contando como fuga. No Banco, a saída fica do lado de fora do embasamento maciço.
- **Vaga marcada:** com o Josué lá dentro e o carro a mais de 9 m da vaga (e a menos de 140 m do prédio),
  12 s rendem multa (R$ 80) e 50 s o guincho (R$ 250), que reboca o carro… até a vaga oficial. As duas
  cobranças entram na conta do despacho (`ParkingWatch`, relógio zera a cada visita).
- **Variações** (no máximo uma por despacho, peso por prédio, `pickTwist`; o rádio avisa na oferta e o
  prazo ganha folga): **"precisa de 3 carimbos"** (assessor, secretária e até o segurança, em qualquer
  ordem; a dica conta "1 de 3"), **"o sistema caiu"** (o balcão da origem fica 18 s fora do ar, uma vez)
  e **"o destinatário saiu para almoçar"** (quem recebe está ali, comendo, e só recebe 20 s depois da
  primeira conversa). As duas primeiras são regras da cadeia da I3 (`ChainRules`), que o Game copia do
  despacho a cada frame (`DispatchManager.chainRules`) — zerar a cadeia não apaga a variação.
- **Manchete:** dia com 3+ despachos entregues tem manchete própria da Gazeta da Tesourinha
  (`headlineKind` → `dispatches`), depois de escândalo, favores, perseguição e atrasos.
- Debug (Teleporte → Interiores): "variação do próximo", "próximo sigiloso", "despacho com a variação" e
  "despacho do Caixeta agora". Teste puro: `node tools/teste-interiores-i5.mjs`.
- Testado no jogo (Chromium headless, build `?debug`; a simulação avançada sem render, porque o
  headless desenha a ~1,5 fps): porta dos fundos nos três saguões (sai fora do prédio, no chão),
  três perseguidores parados a 17–21 m da porta sem sujar o carro e zerados ao sair pelos fundos,
  despacho do Caixeta (oferta no celular, suspeição +10 ao aceitar, conta de consultoria, favor no dia),
  carimbo do segurança em balão, almoço (20 s → 12 s → recebe) e multa + guincho com o carro de volta na
  vaga e as duas linhas na conta. `npm run build` verde; testes puros da I2 a I5 verdes.

## Riscos

- **Câmera em corredor estreito:** é o maior risco de sensação ruim. Por isso entra na I1, antes do conteúdo.
- **Desempenho dos saguões contínuos:** limitar aos prédios de missão e usar LOD.
- **Pedestres ambiente:** não devem atravessar os saguões. Os saguões viram obstáculo no grafo de calçadas.
