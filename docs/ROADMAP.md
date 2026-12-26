# Roteiro do desenvolvimento

Todas as fases planejadas estão concluídas. O que vem agora são ajustes de equilíbrio, polimento e as
pendências da lista no fim deste documento.

O projeto começou como um passeio 3D pela Esplanada dos Ministérios (fases 1–4). Depois da Fase 4 virou o
**Supremo Motorista**, uma sátira arcade no estilo Crazy Taxi, com as fases 5–12. O multiplayer previsto no
plano original foi adiado por tempo indeterminado.

Cada fase termina com uma pausa para teste antes da próxima, e `npm run build` (com checagem de tipos)
precisa passar.

| Fase | Tema | Situação |
|---|---|---|
| 1 | Personagem jogável | ✅ concluída |
| 2 | Personagem animado | ✅ concluída |
| 3 | Esplanada procedural | ✅ concluída |
| 4 | HUD e polimento | ✅ concluída |
| 5 | Veículo | ✅ concluída |
| 6 | Mapa expandido | ✅ concluída |
| 7 | Corridas | ✅ concluída |
| 8 | Perseguidores e polarização | ✅ concluída |
| 9 | O banqueiro e o Medidor de Suspeição | ✅ concluída |
| 10 | Arquétipos de passageiros | ✅ concluída |
| 11 | Expediente, sessão, melhorias e salvamento | ✅ concluída |
| 12 | Campanha, finais, menus e áudio | ✅ concluída |

---

## O que já foi feito

### Fase 1 — Personagem jogável
- Josué é uma cápsula com o `KinematicCharacterController` do Rapier: andar, correr, pular (com coyote time e
  buffer de pulo), subir degraus e rampas e grudar no chão nas descidas.
- Física em passo fixo (60 Hz) com interpolação visual.
- Câmera em terceira pessoa com colisão (raycast com BVH), zoom no scroll e pointer lock.

### Fase 2 — Personagem animado
- Modelo com animações (parado, andar, correr, pular, cair) e transições suaves. A velocidade da animação
  acompanha a velocidade real.
- O personagem atual é o Josué do elenco cabeçudo (ver "Extras").

### Fase 3 — Esplanada procedural
- Esplanada, Congresso, Catedral, Rodoviária, ministérios e palácios gerados por código: sem dependência de
  arquivos de cenário.
- O World cria os colisores automaticamente a partir das malhas, guiado por convenções em `userData`.

### Fase 4 — HUD e polimento
- **Menu de pausa:** qualidade gráfica (Baixa/Média/Alta/Ultra), resolução, distância de desenho, sombras,
  volumes de áudio e lista de controles.
- **Interface:** minimapa capturado do próprio cenário, tela de carregamento com progresso real e controles
  de toque.

### Virada para o Supremo Motorista
Foram definidas as regras de conteúdo (ver README):
- tudo fictício;
- Vermelhos × Amarelos (antes Azuis × Vermelhos);
- Dr. Rubens Caixeta, do Banco Confiança S.A.;
- violência só no pastelão;
- textos no i18n.

### Fase 5 — Veículo
- **Física:** `DynamicRayCastVehicleController` do Rapier com ajudas de arcade:
  - drift controlado pelo freio de mão;
  - downforce e turbo;
  - controle no ar;
  - desvirar automático;
  - menos aderência e mais arrasto na grama;
  - perda de velocidade nas curvas.
- **Na cidade:** entrar e sair do carro e câmera de perseguição que abre com a velocidade.
- **Danos e sujeira:** postes, árvores e placas quebráveis viram destroços. O carro amassa e suja; a garagem
  do Tribunal lava e desamassa.

### Fase 6 — Mapa expandido ("Brasília condensada", cerca de 4,6 × 5,1 km)
- **Regiões:**
  - Praça dos Três Poderes e Esplanada;
  - Lago Paranoá com orla de restaurantes e o Lago Sul com mansões;
  - Eixão com as tesourinhas (rampas para saltos) e superquadras;
  - Rodoviária e feira;
  - aeroporto.
- **Endereços** no estilo de Brasília, com siglas fictícias (ex.: "SHIP QL 07 Conjunto 1 Casa 15").
- **Lago:** cair na água devolve carro e Josué ao último ponto seguro.

### Fase 7 — Corridas
- O "Rádio do Tribunal" oferece corridas com origem, destino e tempo previsto. O jogador atende, busca o
  passageiro (que acena na calçada) e o leva até o destino. Um farol mostra o ponto e uma seta 3D indica a
  direção.
- **Pagamento:**
  - entram a diária, a gorjeta pelo tempo que sobrou e bônus por saltos e derrapagens;
  - descontam batidas, "danos ao patrimônio" e mergulhos no lago.
- O passageiro tem falas próprias para cada situação (salto, batida, pressa, lentidão, chegada…).

### Fase 8 — Perseguidores e polarização
- **Facções fictícias Vermelhos e Amarelos**, cada uma com **territórios** no mapa (quadras ao norte e a
  feira para os Vermelhos; quadras ao sul e o Lago Sul para os Amarelos). Bandeiras ao longo das ruas e
  áreas coloridas no minimapa mostram onde cada um manda.
- **Polarização:** um "calor" de 0 a 100 por facção, visível no HUD.
  - **Sobe:** dentro do território, com passageiro rival, em alta velocidade, buzinando, derrubando postes
    e partindo para cima dos carros da facção.
  - **Esfria:** com o tempo, com passageiro da própria facção e ao despistar perseguidores. Parar na
    garagem do Tribunal ("imunidade") zera tudo.
  - Cada passageiro tem uma simpatia (ou nenhuma), mostrada no rádio. Entregá-lo esfria a facção dele e
    esquenta a rival.
- **Perseguidores:** carros da frota pintados de vermelho ou amarelo, com bandeira no teto. De 2 a 4 ao
  mesmo tempo, conforme a qualidade gráfica.
  - Surgem fora da vista quando o calor passa de 30, 60 e 85.
  - **IA:** segue as ruas da cidade com um grafo de navegação (A*), reduzindo nas curvas. Perto do
    carro oficial, vai direto, com drift e turbo, buzinando, fechando, empurrando e jogando tomates (que
    sujam o carro).
  - Presos, dão ré. Desistem quando despistados (4 s a mais de 420 m), quando caem no lago ou quando a
    facção esfria.
- **Nas corridas:** o passageiro reage (perseguição, tomate, território amigo ou hostil) e cada
  perseguidor despistado com ele a bordo rende bônus.
- **Debug:** a pasta "Facções" do painel ajusta o calor de cada lado.

### Fase 9 — O banqueiro e o Medidor de Suspeição
- **Ligações do Dr. Rubens Caixeta** (Banco Confiança S.A., fictício) no "celular particular", com um painel
  verde diferente do rádio. Em cerca de 30% das ofertas, ele pede um favor:
  - **Carona:** ele mesmo, de terno creme, com falas próprias de banqueiro. Paga 3 diárias.
  - **Maleta:** ela espera na calçada e vai sozinha no banco de trás, enquanto ele manda SMS ("é só
    papelada"). Paga 5 diárias. Batida forte com a maleta faz dinheiro voar pela janela.
  - Ignorar a ligação recusa o favor.
- **Medidor de Suspeição** no HUD:
  - **Sobe:** ao aceitar e ao entregar favores, durante o favor, quando a maleta sacode, nas fotos da
    imprensa e nos "cafezinhos" no banco.
  - **Desce:** com o tempo, com corridas limpas e recusando favores.
  - Com a suspeição alta, o Dr. Caixeta para de ligar.
- **Imprensa** (Gazeta da Tesourinha, fictícia): carros brancos com a bandeira "IMPRENSA" aparecem a partir
  de 35 e 70 de suspeição. Eles reaproveitam o pool dos perseguidores, mas seguem a uns 18 m sem bater e
  fotografam, com flash. Foto com favor a bordo é flagrante e pesa muito no medidor.
- **Escândalo (100):** a Corregedoria do Tribunal (fictícia) multa em 40% do dinheiro (mínimo de R$ 400),
  apreende a maleta, o Dr. Caixeta "não conhece esse rapaz", a imprensa vai embora e uma manchete ocupa a
  tela. O medidor volta para 30.
- O histórico de favores aceitos e recusados e de escândalos fica guardado para a campanha e os finais.
- **Debug:** a pasta "Banqueiro" do painel traz a ligação na hora, a suspeição e um escândalo forçado.

### Fase 10 — Arquétipos de passageiros
Cada ministro fictício tem um jeito, que o rádio anuncia no chamado e que muda as regras da corrida, as
falas e a conta:

| Tipo | Ministro | Comportamento |
|---|---|---|
| Orador | Tibúrcio Pompeu | faz discursos de tempos em tempos; cada um ouvido inteiro rende gorjeta, e interromper (batida, salto, buzina) custa |
| Palestrante | Clotilde Vistas | exige uma parada no caminho para uma "palestra rápida" (farol roxo, 2,5 s parado lá); mais tempo de corrida e bônus |
| Novato | Anselmo Recurso | sorteado a cada corrida: medroso (saltos, derrapagens e mais de 100 km/h tiram gorjeta) ou empolgado (bônus de salto e drift em dobro) |
| Presidente | Dulce Liminar | 20% menos tempo, gorjeta em dobro e multa se atrasar; reclama se o carro anda devagar |
| Discreto | Euclides Embargo | bônus de discrição que cai com o tempo em áreas movimentadas (Esplanada, Praça, Rodoviária) e com fotos da imprensa |

- O painel da corrida mostra a situação: discurso em andamento, parada exigida, exposição…
- **Debug:** a pasta "Passageiros" do painel força o próximo passageiro e chama o rádio na hora.

### Fase 11 — Expediente, sessão, melhorias e salvamento
- **Expediente:** cada dia de trabalho dura 8 minutos de jogo e começa quando Josué pega um carro.
  - **Meta:** R$ 900 no dia 1, mais R$ 300 por dia, até R$ 3.000.
  - **No fim:** sem corrida em andamento, o dia fecha. Com corrida, vira "hora extra" até ela terminar.
  - **Rádio:** só chama durante o expediente.
  - **Selo:** no canto da tela, com o dia, o tempo e a meta.
- **Contracheque:** mostra o faturamento do dia, a diária fixa (R$ 200), o auxílio-paletó (R$ 150, se bateu a
  meta) e o bônus de produtividade (R$ 250, com 50% acima da meta).
  - Abaixo da meta, o dia registra uma advertência. Com 3, a demissão fica "iminente" (a consequência
    vem com a campanha, na Fase 12).
  - O dia seguinte começa na garagem, com a frota lavada e sem perseguições.
- **Oficina do Tribunal** (tecla **O** na garagem): as melhorias valem para toda a frota.

  | Melhoria | Efeito por nível |
  |---|---|
  | Motor recalibrado (3 níveis) | +10% força, +4% velocidade |
  | Pneus de comitiva (3) | +8% aderência |
  | Turbo de urgência (3) | +25% recarga, +8% força |
  | Suspensão reforçada (2) | +12% rigidez |
  | Seguro "patrimônio público" (3) | −25% nas multas |
  | Película escura (2) | −30% de suspeição nas fotos |

  Os carros também têm preço: Vereda e Pequi vêm liberados; Buriti custa R$ 1.500, Jatobá R$ 2.500 e
  Solene R$ 6.000 ("licitação emergencial"). Compras não contam contra a meta do dia.
- **Salvamento automático no navegador:** guarda dia, dinheiro, advertências, melhorias, carros, suspeição, o
  histórico de favores e escândalos e o expediente em andamento. Salva a cada 30 s, a cada corrida, nas
  compras, no fim do dia e ao fechar a página.
- **Menu de pausa:** a aba **Carreira** mostra as estatísticas e permite começar um jogo novo.
- **Debug:** a pasta "Carreira" do painel encerra o expediente, dá dinheiro, libera os carros e salva na hora.

### Fase 12 — Campanha, finais, menus e áudio
- **Menu principal** sobre o jogo, com a câmera passeando pela Esplanada: Continuar (dia salvo), Novo jogo,
  Créditos e Sair (desktop). Pelo menu de pausa dá para salvar e voltar a ele.
- **Campanha de 10 dias:** cada dia começa com um capítulo contado por Dona Neide, chefe da frota fictícia,
  em sequência — a chegada, a cidade dividida, o Dr. Caixeta se apresentando, a imprensa, a eleição da nova
  presidência do Tribunal, a verba extra, a proposta irrecusável, a Corregedoria e o dia da posse.
- **Manchetes da Gazeta da Tesourinha** no contracheque de cada dia, escolhidas pelo que aconteceu:
  escândalo, favores, perseguições, atrasos, muitas corridas, nenhuma corrida ou dia tranquilo.
- **Três finais:**

  | Final | Quando |
  |---|---|
  | **Demitido** | a qualquer momento, com 3 advertências ou 3 escândalos |
  | **Sócio do Caixeta** | no fim do dia 10, com 5 ou mais favores aceitos (e mais aceitos que recusados) |
  | **Motorista Exemplar** | no fim do dia 10, nos outros casos |

  Depois do final dá para seguir em **modo livre** ou começar um jogo novo.
- **Trilha (CC0):** bossa nova no menu e nos cartões; o rádio do carro toca uma lista de três músicas
  enquanto Josué dirige. As músicas tocam em streaming e têm volume próprio ("Música") no menu de pausa.

### Extras feitos entre as fases
- **Sons (todos CC0):**
  - motor que varia com a rotação e cantada de pneu sintetizada;
  - impactos, buzina e portas;
  - passos que mudam com o piso;
  - ambiente: pássaros de dia, grilos à noite, água, feira e chuva sintetizada;
  - interface;
  - tudo abafado quando se está dentro do carro.
- **Marcos reais como cenário:** TST, PGR, Superintendência da PF, QG do Exército, INSS, Torre de TV, Ponte
  JK, Estádio, Teatro Nacional, Planalto, Alvorada, Museu e Biblioteca Nacional. O Banco do Brasil foi
  trocado pelo fictício Banco Confiança S.A.
- **Frota oficial fictícia:** cinco carros de montadoras inventadas, gerados em código (sem modelos de
  terceiros nem desenho de carros reais), cada um com física, som e efeito na gorjeta. Ficam na garagem do
  Tribunal e se troca de carro entrando em outro.

  | No jogo | Categoria | Destaque |
  |---|---|---|
  | Seriema Jatobá 4x4 | SUV grande, três janelas, barras no teto | 4x4 diesel, não liga para o gramado |
  | Candanga Pequi | sedã compacto | leve, turbo recarrega rápido |
  | Candanga Vereda | sedã executivo | referência da frota |
  | Seriema Buriti | SUV média, teto preto | meio-termo |
  | Aurora Solene H | sedã de luxo híbrido, grade cromada | macio, "turbo elétrico", passageiros pagam mais (sátira da licitação) |

  Até a Fase 12 a frota usava modelos realistas (CC BY) de carros reais com nomes paródia; eles foram
  substituídos para o jogo não depender do desenho de nenhuma montadora.
- **Interior e cockpit:** painel, volante que gira, velocímetro e conta-giros funcionando. As mãos do
  motorista seguem o volante por cinemática inversa (IK). A câmera interna fica na tecla C.
- **Elenco cabeçudo:** o jogo usa os mesmos personagens dos vídeos do canal, desenhados em código. Cada passageiro
  tem cara e roupa fixas; pedestres e figurantes seguem o mesmo desenho.
- **Garagem à noite:** a luminária central do teto acende ao anoitecer (e com chuva forte ou neblina).
- **Desktop (Electron):** AppImage para Linux e zip para Windows. Pede a GPU dedicada e tem opção de FPS sem
  limite.
- **Otimizações:**
  - agrupamento de malhas estáticas;
  - distância de desenho por qualidade;
  - instâncias em blocos;
  - sombra que acompanha o jogador;
  - modelos leves nas qualidades Baixa e Média.
- **Mundo real:**
  - **Clima de Brasília** (Open-Meteo): chuva com pista molhada, menos aderência, spray e som; tempestade;
    neblina; seca com névoa de poeira.
  - **Hora real:** posição do sol calculada para Brasília, entardecer e noite com postes, janelas e faróis
    acesos, e adicional noturno nas corridas.
  - **Feriados nacionais** (BrasilAPI): gorjeta em dobro e todo mundo querendo "emendar" no aeroporto.
  - **Relevo real:** elevação do modelo Copernicus, com áreas planas sob a garagem e os palácios.
  - Tudo isso pode ser desligado no menu. Sem internet, o jogo usa um padrão.

---

## O que falta

### Pendências resolvidas depois da Fase 12
- **Instalador do Windows:** o workflow `.github/workflows/release.yml` ("Gerar versões") gera o instalador
  `.exe`, a versão portátil e o zip numa máquina Windows do GitHub Actions, sem precisar de Wine. Roda pela aba
  Actions ou ao criar uma tag `v*`; os arquivos ficam em Artifacts por 14 dias.
- **Pacote `.deb`:** e-mail do mantenedor e site do projeto entraram no `package.json`; o pacote sai como
  `supremo-motorista_<versão>_amd64.deb`.
- **Carros fictícios:** a frota trocou os modelos de carros reais por carros gerados em código, o que também
  encerra a pendência do Equinox 2025.
- **Rostos dos passageiros:** um segundo modelo (Renderpeople, CC BY) entrou na variedade; o conversor agora
  aceita esqueletos no padrão Renderpeople/Unreal.
- **Garagem à noite:** a luminária central acende.

### Segunda campanha: Operação Confiança Ilimitada (#47)
- **Roteiro e regras prontos (#83):** dias 11 a 20, nove missões, sete provas e quatro finais, em
  [CAMPANHA-CONFIANCA.md](CAMPANHA-CONFIANCA.md). Já dá para jogar do começo ao fim em cartões: abertura de
  manhã, expediente normal e a escolha no fim do dia.
- **Falta:** as missões dirigidas (#84 a #92), a decisão final ao volante (#93) e o balanceamento (#94).

### Pendências e ideias
- **Mais rostos:** gente nova entra com uma ficha em `src/data/elenco.ts`.
- **Carros:** o gerador aceita novos desenhos (ver ASSETS.md); dá para ampliar a frota ou dar mais detalhes
  (para-choques, faróis com lentes, frisos laterais).
- **Balanceamento:** metas do expediente, gorjetas e suspeição, com base em partidas de teste.
