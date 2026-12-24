# Bíblia visual, de personagens e de vozes — Brasil por Dentro / Uma Vida em Brasília

**Versão:** 1.1 · **Status:** aprovada para a fase de fundação · **Origem:** [S02 (#125)](https://github.com/MatheusSaleh/supremo-motorista/issues/125), épico [Supremo Studio / Brasil por Dentro (#121)](https://github.com/MatheusSaleh/supremo-motorista/issues/121)

Esta bíblia é a fonte única de aparência, voz, cenário e continuidade dos vídeos do canal. Ela
cataloga **somente o que já existe no jogo** — nenhum personagem, veículo ou cenário foi inventado
aqui. Onde o jogo sorteia (cor de terno, rosto de passageiro) ou ainda não decide (voz), a bíblia
fixa uma escolha estável para o canal e registra a decisão no §13, sem mudar o gameplay.

Ordem de autoridade em caso de conflito: [manual editorial](EDITORIAL.md) (tom, sátira, formatos),
esta bíblia (imagem, voz, continuidade), [CREDITS.md](../CREDITS.md) (licenças),
[licença de conteúdo](../LICENSE-CONTEUDO.md) e o código citado em cada ficha. O inventário
legível por máquina é o [catálogo do Studio](catalogo-studio.json), validado por
`node scripts/validar-catalogo-studio.mjs`. Esta bíblia não autoriza publicar conteúdo nem
contratar vozes ou serviços (§12).

Histórico de versões:

| Versão | Data | Mudança |
|---|---|---|
| 1.0 | 2026-12-23 | Versão inicial da S02: fichas de personagens e vozes fictícias, cenários/cabine/veículos/Gazeta/rádio, paleta, luz, tipografia, miniaturas, enquadramentos 9:16 e 16:9 com a mesma cena nos dois formatos, rigs/animações/props, auditoria de licenças para uso audiovisual e fichas de continuidade. |
| 1.1 | 2026-12-23 | Ensaio de voz local no teste `teste-juros-caixeta`: síntese temporária Microsoft Daniel, registrada no CREDITS. O desenho oficial das vozes permanece o da S17; esta entrega não troca o timbre aprovado. |

Toda mudança de aparência fixa, voz ou paleta sobe a versão, entra na tabela acima e atualiza o
catálogo JSON no mesmo pull request. Roteiros e storyboards citam a versão usada
(ex.: "contra BIBLIA-VISUAL 1.0 + EDITORIAL 1.0").

## 1. Princípios visuais

1. **O vídeo parece o jogo.** A identidade é a Brasília procedural de `src/world/city/`, os dois
   modelos de personagem e a frota gerada em código. Nada de asset novo só para o canal sem entrar
   antes no [CREDITS.md](../CREDITS.md) e nesta bíblia.
2. **Reconhecível em 1 segundo, sem som.** Silhueta do carro oficial, terno creme do Caixeta,
   manchete da Gazeta em papel creme ou a cabine em POV dizem de que universo é a cena antes da
   primeira fala.
3. **Real só como cenário.** Marcos e instituições reais aparecem e podem ser nomeados como
   cenário visual/geográfico; nunca viram personagem, alvo, origem ou destino de piada
   ([manual editorial §2](EDITORIAL.md), regra também codificada em `src/data/rides.ts`).
4. **Pastelão legível.** Gestos largos dentro do que o rig permite (§9), câmera perto no vertical,
   legenda integral e contraste alto. Expressão facial animada não existe no rig atual: emoção se
   lê por postura, cabeça, enquadramento, fala e legenda — nunca prometa close de rosto "atuando".
5. **Dois formatos, uma cena.** Vertical e horizontal são composições próprias da mesma cena
   (§8), não um crop do outro.

## 2. Personagens — quem existe (e quem não entra)

Elenco fechado desta versão. Personagem novo exige nova versão desta bíblia e passa no teste de
identificabilidade do [manual editorial §2](EDITORIAL.md): se um espectador consegue apontar uma
pessoa real, está reprovado.

| Id (catálogo) | Nome em cena | Papel no universo | Fonte no jogo |
|---|---|---|---|
| `josue` | Josué | Motorista do Tribunal; protagonista e ponto de vista | jogador (`src/player/`, `config.character`) |
| `caixeta` | Dr. Rubens Caixeta | Banqueiro fictício do Banco Confiança S.A. | `src/data/banker.ts`, `pt-BR.banker.ts` |
| `tiburcio` | Ministro Tibúrcio Pompeu — **o Orador** | Ministro fictício; discursa sem parar | `src/data/rides.ts`, `archetypes.ts` |
| `clotilde` | Ministra Clotilde Vistas — **a Palestrante** | Ministra fictícia; para no caminho para "palestrar" | idem |
| `anselmo` | Ministro Anselmo Recurso — **o Novato** | Ministro fictício recém-chegado; medroso ou empolgado | idem |
| `dulce` | Ministra Dulce Liminar — **a Presidente** | Presidente fictícia do Tribunal; sempre com pressa | idem |
| `euclides` | Ministro Euclides Embargo — **o Discreto** | Ministro fictício; paga para não ser visto | idem |
| `atendimento.*` | Protocolista, Secretaria, Assessor, Segurança | Papéis de guichê da cadeia de burocracia | `src/data/bureaucracy.ts` (`NpcRole`) |
| `faccao.vermelhos` / `faccao.amarelos` | Vermelhos / Amarelos | Facções fictícias (cores, bandeiras, carros) | `src/data/factions.ts` |
| `imprensa` | Carro da Gazeta da Tesourinha | Imprensa fictícia que segue e fotografa (flash) | `PRESS` em `src/data/banker.ts` |
| `figurantes` | Fila, espera, pedestres, tráfego | multidão barata (instancing) | interiores e `src/world/city/vida.ts` |
| `narrador` | Narrador (só voz) | Segunda pessoa dos episódios longos | formato do [manual editorial §6](EDITORIAL.md) |

O apelido de arquétipo (Orador, Palestrante…) é a forma curta usada em roteiro, legenda e
miniatura; o nome completo fictício aparece na primeira vez que o personagem entra num episódio
longo e na ficha de continuidade. Os ministros não têm nome de pessoa real nem biografia fora
destas fichas.

### 2.1 Aparência fixa por personagem

Há **duas malhas** e um sistema de recoloração de terno/pele (`src/player/outfit.ts`). No jogo, o
passageiro sorteia malha e cor; **no canal, a tabela abaixo é fixa** — é o que permite reconhecer
quem é quem de costas, no banco de trás e na miniatura. `suit`/`skin` multiplicam as texturas;
`fabric` recolore o tecido para o hex indicado.

| Personagem | Malha (`public/models/characters/`) | Terno fixo | Pele | Sinal de reconhecimento |
|---|---|---|---|---|
| Josué | `executivo.glb` | original, quase preto (`suit [1,1,1]`, sem `fabric`) | original | é quem dirige; mãos no volante (IK) |
| Dr. Caixeta | `executivo.glb` (sempre) | **creme** `fabric 0xe8dcc0`, `suit [1,1,1]` | `[1.05, 0.98, 0.92]` | terno creme inconfundível de longe (`CAIXETA.look`) |
| Tibúrcio (Orador) | `executivo.glb` | azul-marinho `suit [0.9, 1.15, 2.3]` | `[1, 1, 1]` | fala gesticulando para uma plateia que não existe |
| Clotilde (Palestrante) | `passageiro-eric.glb` | grafite `suit [1.25, 1.25, 1.3]` | `[1.12, 1.05, 1]` | desce no meio do caminho para a "palestra rápida" |
| Anselmo (Novato) | `passageiro-eric.glb` | marrom `suit [1.9, 1.45, 1.05]` | `[0.72, 0.62, 0.56]` | segura no banco; o humor (medo/euforia) é da fala, não da roupa |
| Dulce (Presidente) | `executivo.glb` | verde-oliva escuro `suit [1.3, 1.6, 1.3]` | `[0.85, 0.76, 0.68]` | pressa permanente; nunca aparece relaxada |
| Euclides (Discreto) | `passageiro-eric.glb` | cinza `suit [2.1, 2.1, 2.2]` | `[1.2, 1.12, 1.06]` | abaixado no banco em área movimentada |
| Atendimento (4 papéis) | malhas de passageiro, rodando os 5 `PASSENGER_LOOKS` | qualquer um, **exceto** creme e o preto do Josué | conforme o look | atrás de guichê/mesa; papel dito na legenda |
| Figurantes | bonecos de instancing / looks remotos | variado | variado | nunca com o terno creme nem em close com fala |

Limite assumido: as duas malhas são masculinas e de terno. Clotilde e Dulce são personagens
femininas nos textos do jogo, mas **não há malha feminina licenciada no acervo**; até existir uma
registrada no CREDITS, elas são interpretadas pelo rig disponível e identificadas por nome, voz
(§4) e legenda — sem peruca, sem "fantasia" e sem piada sobre a aparência. Registrar qualquer
malha nova exige o fluxo de [ASSETS.md](ASSETS.md) (conversor + CREDITS + nova versão da bíblia).

Trocar a cor fixa de um personagem entre episódios é erro de continuidade (§10), não variação de
figurino. Figurino alternativo (ex.: chuva, feriado) só entra como linha nova nesta tabela.

## 3. Personalidade, bordões e limites de atuação

Os bordões abaixo vêm das falas já escritas do jogo (`src/data/i18n/`) — são citações de
referência para o roteirista reconhecer a voz escrita de cada um, não roteiro pronto. Fala nova
de canal segue o [manual editorial](EDITORIAL.md); fala que entrar no jogo volta para o i18n.

### Josué — `josue`

- **Personalidade:** trabalhador que já viu de tudo do banco do motorista. Traduz solenidade para
  a lógica da rua em frase curta; nunca é o ingênuo nem o vilão. A punchline costuma ser dele.
- **Bordões de referência (exemplos do manual editorial §11):** "Fila é igual tesourinha: quem
  troca toda hora chega por último fazendo mais caminho." · "A gente não abrasileirou o robô. O
  robô é que protocolou a gente."
- **Nunca:** discurso solene, jargão sem tradução, crueldade com passageiro, opinião partidária.

### Dr. Rubens Caixeta — `caixeta`

- **Personalidade:** banqueiro fictício afável e escorregadio; tudo é "consultoria", "ativo" ou
  "liquidez". Paga favores e nega que aconteceram. O humor é o contraste entre a fala de mercado
  e a conta miúda da corrida.
- **Bordões (do jogo):** "Discrição é o nosso maior ativo." · "Tempo é dinheiro, e dinheiro é
  comigo." · "Isso nunca aconteceu." · por SMS, sobre a maleta: "É papelada. Muita papelada.
  Papel caro."
- **Nunca:** conselho financeiro de verdade, nome de banco/produto real, ameaça crível.

### Ministro Tibúrcio Pompeu, o Orador — `tiburcio` (Vermelhos)

- **Personalidade:** discursa para qualquer plateia, inclusive o semáforo; discurso interrompido
  (batida, salto, buzina) é ofensa pessoal e motivo para recomeçar do preâmbulo.
- **Bordões:** "Permita-me uma breve consideração de quarenta minutos." · "Fui INTERROMPIDO! Isso
  é cerceamento de palavra!" · "…e é por isso que eu voto com o relator."
- **Regra de cena herdada do jogo:** discurso a cada 9–15 s, ~7 s cada (`ARCHETYPE_RULES.orador`)
  — no Short, um discurso inteiro já ocupa o trecho de conflito.

### Ministra Clotilde Vistas, a Palestrante — `clotilde` (Amarelos)

- **Personalidade:** agenda paralela permanente; toda corrida tem uma "palestra rápida" no meio,
  com autógrafo e livro vendido na volta.
- **Bordões:** "Tenho uma palestra de 'só cinco minutos'." · "Palestra dada, autógrafo assinado,
  livro vendido. Pode ir."
- **Regra de cena:** a parada (2,5 s no jogo) é o ponto de virada visual: desce, some da porta de
  um cenário fictício, volta aplaudida por ninguém visível.

### Ministro Anselmo Recurso, o Novato — `anselmo` (neutro)

- **Personalidade:** recém-empossado em dois humores sorteados no jogo (50/50): **medroso**
  (salto/derrapagem/velocidade custam gorjeta) ou **empolgado** (valem o dobro). O roteiro declara
  o humor na ficha e **não troca no meio do episódio**.
- **Bordões:** medroso — "Isso estava no edital? Ninguém me falou de salto!"; empolgado —
  "UHUUU! De novo! Isso é melhor que a posse!"
- **Nunca:** os dois humores no mesmo vídeo; piada sobre a pessoa ser "nova" fora do pastelão.

### Ministra Dulce Liminar, a Presidente — `dulce` (Amarelos)

- **Personalidade:** preside o Tribunal fictício e o relógio. Menos tempo, gorjeta em dobro,
  atraso caro; reclama abaixo de 40 km/h (`ARCHETYPE_RULES.presidente`).
- **Bordões:** "Eu presido o Tribunal, não um passeio no parque." · "Cada minuto parado é uma
  sessão adiada. Acelera!"
- **Nunca:** ser tratada como autoridade real ou porta-voz de instituição real; é cargo fictício.

### Ministro Euclides Embargo, o Discreto — `euclides` (Vermelhos)

- **Personalidade:** paga para não ser visto; em área movimentada (Esplanada, Praça, feira —
  `BUSY_AREAS`) abaixa-se no banco e pede rota vazia. Fotógrafo é o antagonista dele.
- **Bordões:** "Finge que o carro está vazio." · "Se perguntarem, o carro é de mudança." ·
  "Rua vazia, consciência tranquila."
- **Regra de cena:** a graça é física (abaixar, sumir do enquadramento) — funciona sem som.

### Papéis de atendimento — `atendimento.*`

Protocolista, Secretaria, Assessor e Segurança (`NpcRole` em `src/data/bureaucracy.ts`) são
**funções de guichê**, não personagens fixos: sem nome próprio, sem arco, sem bordão pessoal. A
fala deles é a regra burocrática do dia (senha, carimbo, formulário-padrinho) e o papel aparece
na legenda ("Protocolista: …"). Quem carimba obedece `STAMP_ROLES` (assessor, secretaria,
segurança). Figurantes de espera não falam; se precisarem de reação, é som de multidão (§7.4),
nunca fala inventada em close.

### Facções, imprensa e a maleta

- **Vermelhos/Amarelos** não têm porta-voz: existem como cor (carro, bandeira, território),
  perseguição pastelão e tomate. Nenhum dos lados "tem razão" no roteiro.
- **Imprensa/Gazeta** não tem repórter em cena: é o carro branco com faixa azul, o flash e a
  manchete de papel (§7.3). Repórter falante é personagem novo — fora desta versão.
- **A maleta do Caixeta** é prop com falas por SMS na tela do celular fictício; nunca abre em
  cena "de verdade" além do pastelão do dinheiro voando já previsto no jogo.

## 4. Vozes fictícias

A voz oficial dos personagens continua em desenho: dublagem/TTS definitivo é escopo da S17 (#138)
e lip sync da S18 (#141). O teste `teste-juros-caixeta` já usa síntese local temporária,
declarada no CREDITS, só para ensaiar o corte. Esta seção fixa o **desenho de voz** que qualquer
gravação ou síntese futura deve seguir, para os pilotos já nascerem consistentes com voz
temporária (ator da equipe ou síntese declarada conforme o [manual editorial §9.4](EDITORIAL.md)).

Regras gerais, sem exceção:

1. **Voz própria, de ninguém.** Nenhuma voz imita, evoca ou é treinada/clonada a partir de pessoa
   real, dublador conhecido ou personagem de terceiro. Vale o teste do manual editorial: se o
   espectador aponta "é a voz de fulano", reprova.
2. **Português brasileiro coloquial neutro**, sem sotaque-caricatura de região como piada.
3. **Uma voz por personagem, estável entre formatos.** Troca de intérprete/síntese é mudança de
   bíblia (nova versão + nota de continuidade), nunca troca silenciosa entre episódios.
4. **Registro por episódio:** a ficha (§10) guarda intérprete ou ferramenta de síntese, data e
   licença/termo de uso da voz. Voz sem origem registrada não entra em vídeo (ver auditoria §11).
5. Sem lip sync nesta fase: fala em plano aberto, de costas, pelo retrovisor, por SMS/rádio ou
   com a cabeça fora de close — as soluções de câmera do §8.3 escondem a boca parada.

| Voz | Timbre e registro fictícios | Ritmo e energia | Assinatura sonora |
|---|---|---|---|
| Josué | masculino adulto, médio-grave, caloroso | frase curta, pausa antes da punchline | o "tradutor": repete o termo solene e devolve em linguagem de rua |
| Caixeta | masculino adulto, médio, aveludado e seguro | calmo, nunca grita; acelera só ao negar | vocabulário de mercado ("ativo", "liquidez", "consultoria") dito como carinho |
| Tibúrcio (Orador) | masculino maduro, projetado, de tribuna | períodos longos, enumerações ("em vigésimo sétimo lugar…") | começa baixo e discursa para o fundo do carro |
| Clotilde (Palestrante) | feminino adulto, claro e didático | ritmo de palestra: anuncia, pausa, conclui | trata qualquer fala como "só cinco minutos" |
| Anselmo (Novato) | adulto jovem, mais agudo que Josué | medroso: frases picadas e grito contido; empolgado: grito aberto | o mesmo intérprete nos dois humores; o roteiro fixa um por episódio |
| Dulce (Presidente) | feminino adulto, firme, registro de comando | seco, sem rodeio; cada frase é uma ordem de pauta | conta o tempo em voz alta quando o carro para |
| Euclides (Discreto) | masculino adulto, baixo, quase sussurro | fala pouco e abaixa a voz quando há gente | o volume cai junto com o corpo no banco |
| Atendimento | vozes adultas variadas, registro de balcão | monótono de regra lida; sem caricatura de funcionário | lê o formulário como quem lê o tempo |
| **Narrador** (longos) | adulto, médio, próximo — "a voz que senta no banco do carona" | segunda pessoa contínua ("Você acorda… você decide…"), sem pressa; segura o silêncio antes da virada | nunca vira personagem em cena, nunca dá opinião partidária; fato com fonte muda de registro ("segundo o IBGE…") e volta à ficção sinalizando |
| Rádio do Tribunal | voz de despacho filtrada (banda estreita, leve estática) | chamadas curtas de corrida/carimbo | é interface sonora, não personagem; nunca dá notícia real |

O narrador **não é o Josué**: Josué fala dentro da cena; o narrador conduz o espectador em
segunda pessoa por cima dela ([manual editorial §6](EDITORIAL.md)). Usar a mesma voz nos dois
papéis está proibido, para o espectador nunca confundir quem está falando.

## 5. Cenários: mapa, interiores e cabine

A cidade é procedural (`src/world/city/`, limites X −2300…2300, Z −2600…2500 em
`layout.ts: BOUNDS`; −X norte, +X sul, −Z leste, +Z oeste). Para o canal ela se divide em três
classes, e a classe manda no que pode acontecer em cena:

### 5.1 Só cenário (reais) — fundo, nome geográfico, nada mais

Marcos em `MARCOS` (`layout.ts`) e construídos em `marcos.ts`/`esplanada.ts`/`praca.ts`: Esplanada
e gramado central, Praça dos Três Poderes, Congresso e palácios de colunas, Catedral
(`cathedralGlass`), Torre de TV, Estádio, QG em arco, TST, PGR, INSS, PF, Teatro, Museu,
Biblioteca, Alvorada à beira do lago, ponte e Lago Paranoá, Eixão e tesourinhas, aeroporto e
pista. Podem ser **vistos, atravessados e nomeados como lugar** ("na Esplanada", "pela
tesourinha"). Nunca são origem/destino de corrida ou cena, empregador, alvo de piada ou dono de
fala — a mesma fronteira que `POOLS` impõe no código. Placa ou letreiro real legível em close:
troque o enquadramento; não borre nem invente logotipo por cima.

### 5.2 Cenários de cena (fictícios) — onde a história acontece

São os pools de endereços fictícios de `src/data/rides.ts` e os setores que eles nomeiam:

| Cenário de cena | Pool / construção | Uso típico por quadro |
|---|---|---|
| Tribunal e garagem oficial | `tribunal`, `GARAGES`, anexo na Praça | partida/chegada, Burocracia do Dia |
| Banco Confiança S.A. (torre da Via Sul) | `banco`, `MARCOS.banco`, interior `banco` | Economia com Caixeta, favores |
| Redação da Gazeta da Tesourinha | `MARCOS.jornal`, interior `jornal` | quadro Gazeta, escândalo |
| Repartição Geral de Ofícios (fictícia) | `MARCOS.reparticao`, interior `reparticao` (2 andares de bolso) | guichê, fila, carimbo |
| Hotel Ipê Azul (fictício) | `hoteis`, interior `hotel` | comitiva, espera elegante |
| Anexo de Protocolo do Tribunal | interior `anexo` (andar 2) | despacho, papel sigiloso |
| Orla, restaurantes e Pontão | `orla`, `pontao`, `ORLA` | almoço, happy hour, pôr do sol |
| Mansões e Lago Sul fictícios de endereço | `mansoes` | jantar, entrega da maleta |
| Superquadras, casas 700, comércio local | `quadras`, `casas`, `comercio` | cotidiano, fila, compras |
| Feira e Rodoviária (como lugar de cena genérico) | `feira` | multidão, Discreto em pânico |
| Setores bancário/hoteleiro/autarquias/embaixadas/clubes/TV fictícios de endereço | `bancario`, `autarquias`, `embaixadas`, `clubes`, `tv` | reunião, entrevista, carimbo |
| Territórios Vermelhos/Amarelos | `TERRITORIES` (asas, feira, Sudoeste, Lago Sul) | bandeiras, perseguição pastelão |
| Arena de testes do Studio | cena da S03/S05 (`src/studio/scene.ts`) | teste de câmera e demonstração (§8) — nunca como "lugar" em episódio |

Endereço de cena é sempre genérico-fictício ("a repartição", "o banco", "a mansão da orla").
Se um roteiro precisa nomear um lugar real para a piada funcionar, o roteiro está errado
(manual editorial §2).

### 5.3 Interiores e cabine

- **Prédios com interior jogável** (`MISSION_BUILDINGS`): `anexo` (gabinete), `reparticao`,
  `banco`, `jornal`, `hotel` — saguão contínuo + 1–2 andares de bolso por elevador, planta por
  seed fixa (igual para todo mundo: anote prédio + andar na ficha de continuidade). Kit visual em
  `src/world/interiors/kit.ts`: guichês, cadeiras de espera, totem e painel de senhas, placas,
  elevador com ding. Câmera de interior do jogo: distância 3,6 m, FOV 66° (`config.camera.indoor`)
  — no Studio, replique a sensação com os presets de close do §8.
- **Cabine do carro** (`src/vehicle/carInterior.ts`, âncora `eyes` de `CarVisual`): painel,
  volante com IK das mãos do Josué, bancos e retrovisor. É o cenário-assinatura do canal:
  conversa no banco de trás se filma do cockpit olhando para trás/retrovisor, ou em close lateral
  com o passageiro no banco traseiro. FOV de cockpit do jogo: 72°; presets do Studio: 83°
  (vertical) e 61° (horizontal) — ver §8.
- **Elevador, porta e fundos:** a saída pelos fundos que despista o plantão (I5) é gag visual
  pronta: porta da frente vigiada × porta dos fundos vazia. Sem arma, sem fuga realista.

## 6. Veículos

Toda a frota é fictícia e gerada em código (`src/data/vehicles.ts` + `carDesign.ts`): nenhum
modelo de terceiros, nenhum emblema real em cena (a [licença de conteúdo §4](../LICENSE-CONTEUDO.md)
trata de marcas no jogo; no canal, só entram os carros fictícios abaixo).

| Id | Nome em cena | Pintura fixa | Quem usa / leitura |
|---|---|---|---|
| `fusao` | Candanga Vereda | preto `0x0e1013`, detalhes cromados | **carro-assinatura do Josué** e da cena do Studio; sedã executivo "fora de linha" |
| `lexo` | Aurora Solene H | grafite `0x2b2f36`, lanterna em barra | luxo da licitação fictícia; Presidente e Caixeta aprovam |
| `equinocio` | Seriema Buriti | branco `0xe6e6e1` com teto preto | SUV média "neutra"; também perseguidor |
| `corolinha` | Candanga Pequi | prata `0xaeb3b9` | discreto/invisível — o carro do Discreto e do favor sem foto |
| `sw4` | Seriema Jatobá 4x4 | preto `0x0d0f12`, barras de teto | gramado e meio-fio; gag física |
| `imprensa` | carro da Gazeta | branco `0xeef1f4`, destaque azul `0x1b5fa8` | segue a 18 m, fotografa a 38 m (`PRESS`) — nunca bate |
| `perseguidor.*` | carros das facções | vermelho `0xb3141b` / amarelo `0xe8b400` sobre `fusao`/`equinocio`/`corolinha`/`sw4` (`PURSUER_MODELS`) | tomate a 26 m; pastelão, sem contato "sério" |
| `trafego` | tráfego ambiente | versões leves da frota | fundo vivo; nunca em close com placa inventada legível como marca real |

Continuidade de veículo: um episódio declara **um** carro do Josué e não troca no meio; troca
entre episódios é permitida e vira fala de embarque quando o passageiro reage (as falas
`line.board.<carro>.*` já existem). Amassado/sujeira (`CarVisual`) contam história: se o carro
bateu no ato 1, o amassado continua no ato 3 — ou a ficha registra "oficina fora de cena".

## 7. Gazeta, rádio, som e música

### 7.1 Gazeta da Tesourinha (gráfica)

O jornal fictício aparece como **papel na tela**, com a gráfica já usada no escândalo do jogo
(`src/style.css`, cartão do jornal): fundo papel `#f4efe1`, tinta `#1c1c1c`, moldura dupla,
serifa Georgia, cabeçalho "GAZETA DA TESOURINHA · Edição extra". Manchete é sempre fictícia e
nunca cita pessoa, órgão ou empresa real. No vertical, o papel ocupa a largura segura (§8); no
horizontal, entra como inserto sobre a cena ou em tela cheia por no máximo a leitura da manchete.

### 7.2 Rádio

Duas coisas diferentes, nunca confundidas:

- **Rádio do Tribunal** (despacho): chama corridas e carimbos; voz filtrada da tabela do §4.
- **Rádio do carro** (música CC0, §7.4): toca baixo na cabine. Em cena de diálogo, abaixa ou sai;
  nunca compete com a fala nem vira "trilha de videoclipe" com letra de terceiro — as faixas do
  acervo são instrumentais.

### 7.3 Celular e SMS do Caixeta

As mensagens da maleta aparecem como texto de celular fictício ("Caixeta (SMS): …"), na fonte de
UI (tipografia no §8.4), sem marca de aparelho ou aplicativo real.

### 7.4 Sons e músicas liberados para vídeo

Inventário completo e licenças no [CREDITS.md](../CREDITS.md) e no catálogo JSON. Resumo de uso:

| Família | Exemplos | Licença | Uso no canal |
|---|---|---|---|
| Carro | motor, porta, buzina, impactos, turbo | CC0 | livre, inclusive monetizado |
| Ambiente | vento, pássaros, grilos, multidão, água | CC0 | idem; `crowd_loop` é a "plateia" da Palestrante e da fila |
| Interior (síntese própria) | porta, ding do elevador, passos granilite/carpete, ar-condicionado | projeto | livre; crédito do projeto na descrição (§11) |
| UI | clique, confirmação, erro | CC0 (Kenney) | carimbo sonoro e painel de senhas |
| Música | `bossa_town` (menu/cartões), `drive`, `chill_jazz`, `mad_bossa` (rádio) | CC0 | livre; `bossa_town` é o tema de abertura/fecho dos dois formatos |
| Sintetizados em tempo real | cantada de pneu, chuva | código do projeto | só existem dentro do jogo/Studio: capturar junto com a cena, sem prometer arquivo separado |

Nenhuma música fora desta lista entra em episódio sem linha nova no CREDITS e no catálogo.
Volume de referência para pilotos (a S09/S10 detalha o pipeline): fala sempre inteligível sem
legenda; música é cama, efeito é pontuação da gag.

## 8. Paleta, luz, tipografia, enquadramento e miniaturas

### 8.1 Paleta (valores do código, não aproximação)

| Papel | Valor | Onde vive |
|---|---|---|
| Céu de dia (topo/horizonte) | `#3d7fd6` / `#cfe3f2` | `config.world`, parada de dia da `Atmosphere` |
| Sol de dia | `#fff3e0`, intensidade 2,6 | `src/env/Atmosphere.ts` |
| Asfalto / concreto / praça | `#3f4043` / `#eeece6` / `#dedad0` | `src/world/city/materials.ts` |
| Água do lago / piscina dos palácios | `#2a6383` / `#4fc3e8` | idem |
| Papel e tinta da Gazeta | `#f4efe1` / `#1c1c1c` | `src/style.css` (cartão do jornal) |
| Destaque de UI/legenda enfática | `#ffd34d` sobre fundo escuro translúcido | `--accent`, `--hud-bg` |
| Vermelhos (pintura / UI) | `#b3141b` / `#e0353c`, destaque branco | `FACTIONS.vermelhos` |
| Amarelos (pintura / UI) | `#e8b400` / `#f2c200`, destaque `#1c1c1c` | `FACTIONS.amarelos` |
| Terno do Caixeta / imprensa | `#e8dcc0` / branco `#eef1f4` + azul `#1b5fa8` | `CAIXETA.look`, `PRESS` |
| Fundo do Studio (fora de cena) | `#111418` (painel), `#080a0c` (prévia) | `src/studio/studio.css` — nunca aparece no quadro exportado |

Cor de facção é código de leitura, não torcida: nunca pinte o carro do Josué de vermelho/amarelo
de facção, e nunca use as duas cores juntas como "decoração" fora de território/bandeira.

### 8.2 Luz e horário

A luz do jogo é a curva solar de `Atmosphere` (paradas por elevação do sol: noite `#050a18`,
amanhecer com horizonte `#d98a62`, manhã `#ffc387`, dia pleno acima). Para vídeo, trabalhe com
três "horários de cena" nomeados, sempre anotados na ficha de continuidade:

- **Dia de expediente** (padrão dos pilotos): sol alto, céu da paleta, neblina 250–2600 m — o
  fundo monumental continua legível a ~1,9 km. É a luz dos quadros de burocracia e economia.
- **Entardecer da orla:** horizonte quente e sombras longas; reservado a fecho de episódio,
  almoço que virou jantar e ao desfecho dos longos.
- **Noite/chuva:** janelas e postes acesos (`nightGlow`), asfalto molhado brilhando; só quando a
  história pede (plantão, fuga pastelão), porque esconde o terno/cor que identifica o personagem.

O Studio renderiza com ACES Filmic, luz hemisférica `0xe0efff/0x928471` e sol `0xffe2bd`
(`src/studio/scene.ts`). Não "corrija" a cor na edição para outra identidade: ajuste de exposição
leve é aceitável; filtro que muda a paleta acima reprova na conferência final.

### 8.3 Enquadramentos 9:16 e 16:9 — a mesma cena nos dois formatos

Formatos e zonas seguras são os de `src/studio/composition.ts` (`formats`), já editáveis por
keyframe no Studio (S05). Margens em % na ordem topo/direita/base/esquerda:

| | Vertical (Shorts) | Horizontal (longos) |
|---|---|---|
| Resolução de saída | 1080 × 1920 (9:16) | 1920 × 1080 (16:9) |
| Zona segura | 12 / 16 / 20 / 8 | 8 / 8 / 12 / 8 |
| Leitura | perto e alto: carro e passageiro grandes, céu como respiro | largo: cidade e trajeto contam a história junto |
| Legenda | bloco inferior dentro da margem de base (20%) | bloco inferior dentro dos 12% |
| Manchete/SMS | papel ocupa a largura segura | inserto ou tela cheia breve |

A composição de referência do Studio (cena de 9 s com o Candanga Vereda na arena) demonstra a
regra "mesma cena, câmeras próprias": no mesmo instante, cada formato tem posição, alvo e FOV
seus — o vertical aproxima e abre o FOV; o horizontal afasta e fecha. Posições/alvos em metros do
mundo, FOV vertical em graus:

| Plano (instante) | Vertical: posição → alvo, FOV | Horizontal: posição → alvo, FOV |
|---|---|---|
| Plano geral (0 s, corte) | [6, 4, 11] → [0, 0.9, 0], 62° | [8, 4, 7] → [0, 0.9, 0], 42° |
| Travelling (2–5 s, corte→suave) | [5.4, 2.7, 7.5] → [0, 0.9, 0], 66°; chega a [−4.7, 2.5, 8] | [6, 2.2, 5.5] → [0, 0.55, 0.25], 46°; chega a [−5.7, 2, 5.6] |
| Close (6 s, corte) | [3, 1.8, 5.8] → [0, 1, 0.9], 67° | [3.7, 1.55, 3.6] → [0, 0.92, 0.85], 36° |
| Cockpit (8 s, corte) | âncora dos olhos do carro, 83° | mesma âncora, 61° |

Para ver (e guardar) os dois quadros dessa cena no mesmo instante: `npm run studio`, deixe o
tempo em 0 s, exporte com **Salvar quadro PNG** no formato 9:16 (`studio-vertical-0.000s.png`,
1080 × 1920), troque **Formato** para 16:9 sem mexer no tempo e exporte de novo
(`studio-horizontal-0.000s.png`, 1920 × 1080) — ver [STUDIO.md](STUDIO.md). Os PNGs de referência
dos pilotos entram na pasta de produção de cada episódio (§10) a partir da S12, com o instante e o
formato no nome do arquivo, e não em `docs/img/`.

Regras de câmera para derivados (reforça o [manual editorial §8](EDITORIAL.md)): derivado vertical
**reenquadra a cena** com a trilha vertical, nunca corta o miolo do 16:9 nem usa barras; quem
fala fica dentro da zona segura nos dois formatos; fala sem lip sync usa cockpit, retrovisor,
plano de costas/lateral ou o papel da Gazeta em tela. Entrada/saída de cockpit é sempre corte.

### 8.4 Tipografia, legenda e miniaturas

- **UI, legenda e SMS:** pilha de sistema do jogo (`system-ui, -apple-system, 'Segoe UI', Roboto,
  sans-serif`), branca sobre fundo escuro translúcido, palavra enfática em `#ffd34d`. Não há fonte
  de terceiros embutida no projeto: também não embuta nenhuma no vídeo sem licença registrada.
- **Gazeta e documentos fictícios:** Georgia/'Times New Roman' serifada sobre papel `#f4efe1`
  (a mesma do cartão do escândalo). Serifa fora de papel fictício está proibida — é o sinal
  visual de "isto é o jornal inventado".
- **Legenda:** integral e conferida contra o roteiro (manual editorial §5), dentro da zona segura,
  nome do falante quando a boca não está visível ("Caixeta (SMS):", "Protocolista:").
- **Miniatura vertical** (Short): quadro 1080 × 1920, no máximo 3 palavras grandes na fonte de UI,
  um sinal de reconhecimento por vez (terno creme, papel da Gazeta, cockpit), sem rosto real,
  marca real ou seta/círculo copiado de outro canal.
- **Miniatura horizontal** (longo): 1920 × 1080 de origem (entrega pode ser 1280 × 720 conforme a
  plataforma), o mesmo instante reenquadrado da versão vertical quando as duas existirem, título
  curto fora da zona do carimbo de duração (canto inferior direito livre), mesma paleta/tipografia.
  As duas miniaturas de um mesmo episódio dividem cena, roupa e carro — capa diferente para a
  mesma história só muda o enquadramento, nunca promete cena que não existe.

## 9. Rigs, animações e props reutilizáveis

### 9.1 Rigs disponíveis

Duas malhas com o **mesmo esqueleto-padrão Mixamo** (`mixamorig…`), montadas pelo conversor
([ASSETS.md](ASSETS.md)): `executivo.glb` e `passageiro-eric.glb`. Altura de trabalho ~1,8 m
(cápsula do jogador). Ossos nomeados usados pelo código: quadris, coluna/peito, cabeça, braços
para a IK de duas juntas no volante, pés e pontas dos dedos (`config.character`). A recoloração
de terno/pele é por material (`makeDresser`), sem recompilar shader ao trocar de personagem.

**Limitações que o roteiro precisa respeitar:**

- **Sem expressão facial animada e sem lip sync** (sem blendshapes no pipeline): nada de cena
  cuja graça dependa de sobrancelha, choro ou boca mexendo. Emoção = postura + cabeça + voz +
  legenda + câmera (§4, regra 5). Gestos/expressões/lip sync programados são a S18 — até lá, não
  prometa no storyboard.
- **Duas silhuetas só**, ambas de terno masculino (§2.1). Multidão em close vira "exército de
  executivos": figurante com fala não existe; fila e plateia usam os bonecos de instancing.
- **Mãos** servem ao volante (IK) e a poses congeladas; segurar prop pequeno com precisão
  (caneta carimbando em close) não é garantido — carimbo se filma em plano médio com o som de UI.
- **Sentado é pose congelada** fora do carro (mixer roda uma vez): personagem sentado em guichê
  não gesticula; quem precisa gesticular fica de pé em `Idle`/discurso.
- NPC de pé anima num raio de ~35 m da câmera/jogador e saguões montam a ~80 m
  (`src/world/interiors/npcs.ts`): plano geral de interior cheio "congelando" ao fundo é esperado
  — ponha a ação falada perto da câmera.

### 9.2 Animações (clips dos `.glb`)

| Clip | Origem | Uso em cena |
|---|---|---|
| `Idle` | Mixamo (via Xbot) retargetado | parado, guichê, discurso (base) |
| `Walking` / `Running` | Mixamo retargetado (naturais a ~2,0 e ~4,6 m/s) | chegada à calçada, pressa da Presidente |
| `Jump` | pose criada para o jogo (início cortado em 0,1 s) | susto/euforia do Novato, pastelão |
| `Sitting` | pose criada para o jogo | Josué ao volante, passageiro no banco, espera sentada |
| `Wave` | pose criada para o jogo | passageiro chamando o carro na calçada, despedida |
| queda (`fall`) | **não existe** (`''` no config) | tombo se resolve em corte/som, nunca em voo de boneco descontrolado |

Transições com fade de 0,2 s (`fadeTime`). Animação nova entra pelo conversor e ganha linha aqui
e no CREDITS (origem Mixamo ou pose própria) antes de qualquer episódio usá-la.

### 9.3 Props reutilizáveis

Props físicos já no mundo e nos kits (nada de prop solto sem lastro no código):

| Prop | Onde vive | Gag/uso pronto |
|---|---|---|
| Maleta do Caixeta | favor `favor-maleta` | abre na batida, "dinheiro voando pela janela" |
| Carimbo, formulário, papel sigiloso/despacho | cadeia de burocracia, interiores I4/I5 | formulário-padrinho, papel que aumenta a suspeição |
| Totem e painel de senhas | `kit.ts` dos saguões | fila que anda para trás; número na tela é canvas redesenhável |
| Tomate | perseguição de facção (alcance 26 m) | única "violência" permitida, sempre pastelão |
| Bandeiras e carros de facção | `buildFactionFlags`, territórios | cor de fundo e perseguição sem porta-voz |
| Flash da imprensa | `PRESS` (foto a 38 m) | Discreto e Caixeta se abaixam; corte para a manchete |
| Celular fictício (SMS), rádio do carro, painel/volante | HUD fictício e cabine | fala sem boca; música que abaixa no diálogo |
| Postes, árvores, placas, barracas de feira, outdoor | `props.ts` (centenas por instancing) | cidade viva ao fundo; derrubar prop em território esquenta a facção — gag com consequência |

Prop novo de episódio (ex.: o "robô que tira senhas" do exemplo 5 do manual) nasce como item de
produção: ou é montado com o kit/props acima e registrado na ficha, ou espera a issue de atores/
props do Studio (S06/S07). Não modelar asset externo avulso direto no vídeo.

## 10. Fichas de continuidade

Copie os blocos abaixo para a ficha de roteiro de cada episódio (a ficha editorial do manual §9
guarda os fatos/fontes; estes blocos guardam imagem, figurino e voz). Episódio sem ficha
preenchida não é considerado pronto para captura — é a versão visual do "sem registro, não é
revisado" do manual editorial.

**Personagem** (uma por personagem com fala):

| Campo | Valor |
|---|---|
| Id / nome / arquétipo | ex.: `euclides` — Euclides Embargo (Discreto) |
| Malha + terno (id do catálogo) | ex.: `passageiro-eric.glb`, cinza `[2.1, 2.1, 2.2]` |
| Humor fixo (só Novato) | medroso / empolgado |
| Voz: desenho desta bíblia + intérprete/síntese + licença | ex.: §4 Euclides; gravação própria, 2026-12-23 |
| Animações usadas | ex.: `Sitting`, `Wave` |
| Última aparição e o que mudou | ex.: piloto 2; nada (terno e voz iguais) |

**Ambiente** (uma por cenário): id/classe (§5: só-cenário ou de cena + pool/prédio/andar-seed),
horário de cena (§8.2), clima, o que pode ser nomeado em fala (nada, se for só-cenário), props
presentes.

**Figurino/veículo**: carro do Josué no episódio (id + pintura), estado (limpo/amassado após tal
cena), passageiro × carro esperado (ex.: Discreto pede o Pequi prata), exceções aprovadas com
linha nesta bíblia.

**Narrador** (só longos): voz §4 + intérprete/síntese + licença; lista dos trechos em que fato
real entra (com a fonte da ficha editorial) e onde a narração sinaliza a volta à ficção; capítulos
com tempos; pontos de corte dos derivados com o enquadramento vertical previsto.

Contradição entre fichas de episódios (terno que troca, prédio que muda de andar, carro sem o
amassado) é erro de ficção e segue a correção do manual editorial §9.3.

## 11. Auditoria de licenças para uso audiovisual

Auditoria desta versão sobre o [CREDITS.md](../CREDITS.md), pensando em **vídeo publicado e
eventualmente monetizado** pelo autor do projeto. O CREDITS continua sendo o registro-mestre:
qualquer divergência se corrige lá primeiro e esta tabela acompanha.

| Grupo | Licença/termo registrado | Vídeo pode? | Atribuição exigida (onde vai) |
|---|---|---|---|
| Malha `executivo.glb` — Jungle Jim (Sketchfab) | CC BY 4.0 | sim, inclusive comercial | crédito + link + alterações na **descrição de todo episódio** em que aparece (texto pronto abaixo) |
| Malha `passageiro-eric.glb` — Renderpeople (Sketchfab) | CC BY 4.0 | sim, inclusive comercial | idem |
| Animações Mixamo (via `Xbot.glb` do three.js) | Termos do Mixamo: uso livre em projetos/renderizações; **não redistribuir** o arquivo-fonte nem usar para treinar IA/extrair o asset cru | sim, renderizar e publicar o vídeo | sem crédito obrigatório; manter a menção no CREDITS (já existe). Nunca distribuir o `.glb` cru como "pacote do canal" |
| Sons e músicas CC0 (OpenGameArt, Kenney) | CC0 1.0 (`mad_bossa` registrada como CC0/OGA-BY, usada como CC0) | sim, livre | nenhuma obrigatória; a descrição pode linkar o CREDITS por cortesia |
| Sons sintetizados de interiores (projeto) | criação do projeto | sim | crédito do projeto (o bloco de transparência já cobre) |
| Carros, cidade, interiores, props procedurais | código MIT + conteúdo próprio | sim | — (são a identidade do canal) |
| Textos/falas/personagens próprios | textos CC BY-NC-SA 4.0 **para terceiros**; o autor pode uso comercial ([LICENSE-CONTEUDO §2](../LICENSE-CONTEUDO.md)); nomes/personagens reservados ao autor | **só o canal do autor** monetiza; terceiro que reutilizar fala/personagem em produto monetizado infringe | bloco de transparência do manual §9.4 |
| Relevo (Open-Meteo / Copernicus DEM) e clima/feriados (APIs) | CC BY 4.0 / dados públicos | relevo é fundo renderizado — sim; clima real ao vivo **não** é fonte de fato do roteiro | manter as atribuições do CREDITS; na descrição, só se um episódio afirmar dado real vindo delas (aí segue o §7 do manual) |
| Tipografia | pilha de sistema + Georgia (fonte do sistema do espectador/operador) | sim, como imagem renderizada/legenda queimada | não embutir arquivo de fonte em pacote distribuído sem licença própria |
| **Vozes** | **não existem ainda** | só com origem registrada (§4 regra 4) | intérprete/síntese declarado conforme manual §9.4 + regra da plataforma vigente |

**Lacunas e cuidados registrados:**

1. A CC BY 4.0 exige crédito razoável e indicação de alterações. Como os dois personagens de
   terno aparecem em praticamente toda cena, o crédito vai na **descrição de todo vídeo** (e, nos
   longos, também nos créditos finais), nunca só "no canal". Texto pronto, junto ao bloco de
   transparência:

   > Personagens 3D: "Businessman (Rigged)", de Jungle Jim (Sketchfab), e "Eric Rigged 001", de
   > Renderpeople (Sketchfab), ambos CC BY 4.0, com ossos renomeados, animações redirecionadas,
   > poses próprias e texturas reduzidas. Animações base do Mixamo (Adobe). Sons e músicas CC0.
   > Lista completa de créditos no repositório do jogo (CREDITS.md).

2. Os termos do Mixamo são termos de serviço, não uma licença CC: valem para o uso registrado.
   Se um dia o canal distribuir arquivo de cena/projeto editável, os `.glb` com animação Mixamo
   **não podem acompanhar** — só o vídeo renderizado e o manifesto de episódio (contrato da S04).
3. Nenhum asset do acervo atual tem cláusula "não comercial" de terceiro. O único limite
   comercial é o do **conteúdo próprio para terceiros** (CC BY-NC-SA): ele protege o canal do
   autor e precisa ser lembrado em qualquer cessão/parceria (S22–S24), não nos episódios.
4. Música/voz/fonte nova **não entra pela edição**: primeiro CREDITS + catálogo, depois episódio.
   Em especial, voz sintetizada comercial exige termo que permita uso audiovisual monetizado e
   vedação de clonagem de pessoa real — conferir na S17 antes de contratar qualquer serviço
   (esta bíblia não contrata nada).
5. Miniaturas e descrições repetem as mesmas obrigações: quadro com personagem CC BY na capa não
   dispensa o crédito da descrição daquele vídeo.

## 12. Cobertura: as fichas sustentam os 5 pilotos?

Teste de suficiência contra os 5 exemplos aprovados do [manual editorial §11](EDITORIAL.md). O
que já existe se produz com esta bíblia; o que falta está nomeado como dependência das issues do
MVP (atores/timeline/exportação S06–S11, vozes S17), não como invenção desta fase.

| Exemplo (manual §11) | Personagens/vozes | Cenário/veículo/props | Ler com esta bíblia |
|---|---|---|---|
| 1 · Banco de Trás — "a fila que anda para trás" | Josué + passageiro de guichê (papel de atendimento como passageiro falante via legenda de papel) | cabine/cockpit, saguão com totem de senhas, Vereda | coberto: §2–§4, §5.3, §9.3 |
| 2 · Gazeta — "pombos interditam a tesourinha" | Josué + papel da Gazeta (sem repórter) | tesourinha/Eixão só cenário, redação fictícia, manchete §8.4 | coberto; pombos são gag de manchete/som — **não há modelo de animal** no acervo (§13) |
| 3 · Economia com Caixeta — "juros em gorjeta" | Josué + Caixeta creme | banco de trás, Banco Confiança ao fundo, conta "escrita no vidro" = legenda/gráfico de UI | coberto: §3, §4, §8.4 |
| 4 · Burocracia — "o carimbo do carimbo" | Josué + 3 papéis de atendimento | Repartição fictícia (saguão + andares), carimbo/formulário, som de UI | coberto: §5.3, §9.1 (carimbo em plano médio) |
| 5 · E Se Fosse… — "robô que tira senhas" | Josué + atendimento | repartição + totem de senhas como corpo do "robô" | **parcial de propósito:** o robô é o totem do kit fantasiado de prop de produção (§9.3) ou espera a S06/S07; sem asset externo novo |

Em todos: vozes seguem o desenho do §4 com registro por episódio; enquadramento vertical e
miniatura seguem o §8; créditos seguem o §11. O piloto longo (S27) reutiliza as mesmas fichas,
acrescentando narrador, capítulos e os reenquadramentos horizontais do §8.3.

## 13. Decisões registradas e limitações

**Decisões desta versão:**

1. Elenco fechado = elenco do jogo (Josué, Caixeta, 5 ministros fictícios nomeados, 4 papéis de
   atendimento, facções, imprensa sem repórter, figurantes mudos, narrador só voz). Nada foi
   reinventado; os nomes completos vieram do i18n.
2. No jogo o passageiro sorteia malha e cor de terno; **no canal a aparência é fixa por
   personagem** (tabela §2.1) e o Caixeta mantém o creme já fixo no código. O gameplay não muda.
3. Voz oficial nesta fase é desenho + registro obrigatório. O teste do Caixeta usa síntese
   temporária Microsoft Daniel, declarada no CREDITS; nenhuma voz foi clonada ou contratada.
   TTS definitivo é a S17, lip sync/gestos são a S18. Narrador ≠ voz do Josué, sempre.
4. A mesma cena em 9:16 e 16:9 usa as trilhas e zonas seguras já implementadas no Studio (S05);
   a demonstração do §8.3 usa a composição de referência existente, sem crop.
5. Crédito CC BY vai na descrição de todo vídeo com personagem 3D (texto do §11); o CREDITS.md
   segue como registro-mestre e ganhou a seção de uso audiovisual nesta mesma entrega.
6. Inventário tem duas formas sincronizadas: esta bíblia (leitura humana) e
   [catalogo-studio.json](catalogo-studio.json) (máquina), com validador que confere existência
   dos arquivos citados e campos obrigatórios.

**Limitações conhecidas:**

- Sem malha feminina, sem animais (pombos do exemplo 2 são manchete/som), sem crianças, sem
  multidão em close: o acervo é "executivos de terno em Brasília procedural". Roteiro que precise
  de outro corpo espera asset licenciado novo pelo fluxo de ASSETS/CREDITS.
- Sem expressão facial, lip sync e clip de queda: vide §9.1. A S18 pode mudar isso; até lá o
  storyboard obedece às soluções de câmera do §8.3.
- O Studio atual tem cena estática de teste e exporta PNG por quadro; atores animados na
  timeline, áudio sincronizado e MP4 são das S06–S11. Esta bíblia especifica a identidade que
  essas etapas devem reproduzir — não afirma que já reproduzem.
- Território, perseguição e clima ao vivo são sistemas do jogo; no vídeo eles entram como
  direção de cena determinística (contrato da S04/S07), nunca como captura de gameplay com HUD.
- Regras de plataforma sobre crédito, IA e miniatura mudam: conferir na data de publicação,
  como o manual editorial já exige, sem alterar esta bíblia por isso.

Dúvidas de interpretação se resolvem na issue da S02 (#125) ou em issue nova, e a decisão entra
na próxima versão desta bíblia e do catálogo.

