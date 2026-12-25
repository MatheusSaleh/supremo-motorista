# Manual editorial — Brasil por Dentro

**Versão:** 1.1 · **Status:** aprovado para a fase de fundação · **Origem:** [S01 (#123)](https://github.com/MatheusSaleh/supremo-motorista/issues/123), épico [Supremo Studio / Brasil por Dentro (#121)](https://github.com/MatheusSaleh/supremo-motorista/issues/121)

Este manual é a fonte única de identidade, formatos e regras de sátira do canal **Brasil por Dentro**.
Ele vale para roteiros, storyboards, narração, legendas, títulos, miniaturas, descrições e comentários
fixados. Em caso de conflito, valem nesta ordem: este manual, as regras de conteúdo do
[README](../README.md) e do [CONTRIBUTING](../CONTRIBUTING.md), a [licença de conteúdo](../LICENSE-CONTEUDO.md)
e os [créditos](../CREDITS.md). A bíblia visual e de vozes é a S02 (#125); o contrato técnico de
episódios é a S04 (#124); a pauta longa detalhada é a S25 (#146). Este manual não autoriza publicar
conteúdo nem contratar serviços — publicação exige aprovação separada (ver §9 e §12).

Histórico de versões:

| Versão | Data | Mudança |
|---|---|---|
| 1.0 | 2026-12-23 | Versão inicial aprovada na S01: identidade, quadros, dois formatos, 5 exemplos completos, checklist de revisão, temas permitidos/restritos e política de correção. |
| 1.1 | 2026-12-25 | Exceção para a série de carreiras (§2, item 2): instituição pública real pode ser nomeada em título e narração quando o vídeo é informativo, com fonte e sem piada sobre ela. Pedido do Matheus para "Você virou policial federal". |

Toda mudança de regra neste manual sobe a versão, entra na tabela acima e é registrada no pull request
que a propõe. Roteiros citam a versão do manual usada na revisão (ex.: "revisado contra EDITORIAL 1.0").

## 1. Identidade

- **Nome do canal:** Brasil por Dentro — um canal só, com duas playlists (ver §4).
- **Slogan:** "O Brasil visto por quem está atrás do volante".
- **Promessa:** entretenimento educativo e sátira brasileira dentro do universo ficcional do Supremo
  Motorista. Quem nunca jogou entende e se diverte; quem joga reconhece o mundo, sem que o vídeo vire
  anúncio.
- **Ponto de vista:** o de quem trabalha dirigindo — Josué, motorista do fictício Tribunal, vê ministros,
  banqueiro, burocracia e cidade a partir do banco do motorista e do banco de trás.
- **Tom:** coloquial, irônico e caloroso. A ironia mira o poder, a burocracia e os costumes — nunca
  grupos de pessoas. Linguagem de conversa de carro: frase curta, exemplo concreto, sem jargão sem
  explicação.
- **Vínculo com o jogo:** transparente e declarado na bio do canal e na descrição dos vídeos (modelo
  no §9.4), sem chamada comercial repetitiva dentro dos episódios.

O que o canal **não é**: jornalismo (não noticia fato real como se fosse cobertura), canal de opinião
partidária, propaganda do jogo e palco para imitação de pessoas reais.

## 2. Regras de sátira e ficção (alinhamento com #82)

Estas regras herdam e estendem as regras de conteúdo do jogo. Nenhum roteiro passa na revisão se
quebrar qualquer item:

1. **Tudo é fictício.** Pessoas, partidos, bancos, processos, ministros e manchetes são inventados.
   Os grupos políticos são só **Vermelhos** e **Amarelos**; o banqueiro é o **Dr. Rubens Caixeta**, do
   **Banco Confiança S.A.**; o jornal é a **Gazeta da Tesourinha**; o empregador é "o Tribunal".
2. **Nomes reais só como cenário.** Marcos e instituições reais (Congresso, Torre de TV, Lago Paranoá)
   podem aparecer e ser nomeados como cenário visual ou geográfico. Nunca entram em falas, piadas,
   manchetes, títulos ou conflitos — nem como alvo, nem como personagem.
   **Exceção — série de carreiras ("Você virou…"):** a instituição pública real que emprega a profissão
   pode ser nomeada em título, miniatura e narração, desde que: (a) o vídeo seja informativo e a
   instituição nunca seja alvo de piada; (b) cada fato sobre ela tenha fonte oficial (§7); (c) pessoas,
   operações e casos sejam fictícios, com aviso na tela e na descrição; (d) não apareçam brasão,
   distintivo, uniforme ou viatura iguais aos oficiais; (e) nada sugira vínculo com o órgão ou apoio dele.
3. **Sem autoridades ou pessoas reais em falas e piadas.** Nenhuma pessoa real, viva ou morta, vira
   personagem, é citada como autora de fala, ou é alvo identificável de piada.
4. **Sem mimetizar vozes nem vincular personagens a pessoas reais.** Vozes são próprias dos
   personagens fictícios (bíblia da S02). Nenhum personagem é "versão" de alguém real: sem nome
   parecido, bordão alheio, trejeito identificável ou biografia espelhada. Na dúvida, o revisor aplica
   o teste: "um espectador consegue apontar quem é a pessoa real?" Se sim, reprova.
5. **Violência só no pastelão.** Tomate, empurrão, carro rodando, papel voando. Nada de armas, sangue,
   lesão realista ou ameaça crível.
6. **Sem preconceito.** A sátira sobe (poder, burocracia, privilégio fictício), nunca desce sobre
   grupo protegido, região, sotaque, profissão comum ou condição de ninguém.
7. **Distinção visível entre ficção e fato.** Toda afirmação verificável sobre o mundo real é
   identificada como fato e tem fonte (§7). Todo o resto é dramatização e é tratado como ficção na
   tela, na descrição e, quando houver risco de confusão, em aviso falado ou legendado.
8. **Licenças.** Assets, vozes, músicas e modelos seguem as licenças registradas em
   [CREDITS.md](../CREDITS.md); nada de trechos, roteiros, marcas ou identidade visual de terceiros —
   incluindo o canal de referência de formato citado no §6.
9. **Textos do jogo continuam no i18n.** Falas que entrarem no jogo seguem `src/data/i18n/`; roteiros
   do canal vivem nos arquivos de produção (convenção da ADR 003), não no código do jogo.

## 3. Quadros

Cinco quadros fixos organizam os Shorts e alimentam os longos. Todo episódio declara o quadro na
ficha de roteiro. Quadro novo ou extinção de quadro exige nova versão deste manual.

### 3.1 Conversas no Banco de Trás

Diálogo entre Josué e um passageiro fictício durante uma corrida. É o quadro de estreia: mostra o
universo, o humor de diálogo e o carro como confessionário.

- **Assunto:** temas cotidianos vistos por quem espera no banco de trás — fila, trânsito, pressa,
  etiqueta de carona, calor, reunião, troco.
- **Estrutura:** passageiro entra com um problema ou uma certeza errada; Josué responde com a lógica
  da rua; a conversa escala um absurdo burocrático e fecha na punchline.

### 3.2 Gazeta da Tesourinha

Manchete fictícia do jornal do universo, lida e comentada. Serve para sátira de burocracia e de
costumes, com fato real de pano de fundo quando houver fonte.

- **Assunto:** manchetes inventadas sobre o Tribunal, a cidade e os Vermelhos/Amarelos, sempre
  fictícias; o comentário separa o que é piada do dado real citado (§7).
- **Estrutura:** manchete absurda na tela; "o que aconteceu" em versão de rua; contraste com o fato
  verificável, quando existir; punchline da redação.

### 3.3 A Burocracia do Dia

Um procedimento fictício explicado até o absurdo: carimbo, formulário, protocolo, senha, guichê.

- **Assunto:** instituições fictícias e rituais administrativos inventados que espelham experiências
  universais (esperar, protocolar, recorrer), sem citar órgão real como personagem ou alvo.
- **Estrutura:** a regra do dia é anunciada como se fosse simples; cada tentativa de cumprir cria uma
  exigência nova; Josué resolve do jeito errado que funciona; punchline no carimbo final.

### 3.4 Economia com Caixeta

O Dr. Rubens Caixeta explica economia com exemplos de corrida. O humor nasce do contraste entre a
fala solene do banqueiro fictício e a conta miúda do dia a dia.

- **Assunto:** economia cotidiana — juros, inflação de boteco, orçamento, gorjeta, consórcio, preço
  do cafezinho — com números reais só quando houver fonte (§7) e números de piada sempre rotulados.
- **Estrutura:** Caixeta anuncia a "aula" com um termo solene; Josué traduz para a corrida; o exemplo
  numérico simples prova ou desmente a solenidade; punchline na conta final.

### 3.5 E Se Fosse no Brasil?

Hipótese especulativa declarada: uma invenção, costume ou notícia de outro lugar (ou do futuro) é
transportada para a Brasília ficcional do universo.

- **Assunto:** tecnologia, costumes e invenções — reais como ponto de partida citado, ou inventadas e
  rotuladas como hipótese. A graça é a adaptação burocrática pastelão, não o país ou povo de origem.
- **Estrutura:** a novidade é apresentada; a cidade fictícia "adota" a novidade com carimbo, fila e
  tesourinha; a adaptação degringola em pastelão; punchline na versão final "abrasileirada".

## 4. Os dois formatos no mesmo canal

Um canal, duas playlists ligadas, nenhuma conta separada:

| | Shorts | Uma Vida em Brasília |
|---|---|---|
| Duração | 40–90 s | 10–18 min |
| Quadro de tela | 9:16, 1080 × 1920 | 16:9, 1920 × 1080 |
| Função | Curiosidade e humor; porta de entrada | Narrativa completa; permanência |
| Voz | Personagens em cena (quadros do §3) | Narração em segunda pessoa ("Você é…") |
| Playlist | "Brasil por Dentro — Shorts" | "Uma Vida em Brasília" |
| Ligação | Cartão/fixado para o episódio relacionado, quando existir | Descrição lista os Shorts derivados; eles funcionam sozinhos |

- **Short solto vale por si só.** Short sem episódio longo correspondente é normal: os quadros do §3
  sustentam Shorts independentes.
- **Longo não é compilação.** O episódio longo tem arco próprio (§6); Shorts derivados dele seguem
  o §8, sem virar recorte de divulgação.
- **Ritmo de publicação** (após validação, não nesta fase): a meta do épico é de 4–7 Shorts por semana
  e 1 longo por semana, ajustada à capacidade real com revisão humana. Ritmo nunca atropela revisão.

## 5. Roteiro curto (40–90 s)

Todo Short, de qualquer quadro, segue a mesma espinha. Os tempos abaixo são para 60 s; em 40 s
comprima conflito e explicação, em 90 s dê um segundo exemplo — nunca estique a punchline.

| Trecho | Tempo (60 s) | Função |
|---|---|---|
| Abertura forte | 0–5 s | Gancho falado na primeira frase, com o conflito já na tela. Nada de "oi, pessoal", vinheta ou apresentação do canal. |
| Conflito | 5–20 s | O problema escala: a certeza errada, a regra absurda ou a conta que não fecha aparece inteira. |
| Explicação | 20–45 s | A lógica da rua explica o tema (fato com fonte ou regra fictícia assumida), com um exemplo concreto. |
| Virada e punchline | 45–60 s | A explicação cobra seu preço cômico; última frase é a punchline, dita pelo personagem que menos devia dizê-la. |

Regras de execução:

- Uma ideia por Short. Se couberem duas explicações, são dois Shorts.
- Gancho é uma frase declarável em voz alta, com verbo e conflito ("…"), nunca uma pergunta genérica
  ("você sabia?") sem a resposta insinuada.
- A punchline retoma uma palavra ou objeto da abertura (carimbo, gorjeta, tomate, tesourinha).
- Legenda integral queimada ou em arquivo, conferida contra o roteiro aprovado — nunca automática
  sem revisão.
- Título de até 60 caracteres com o tema legível sem clicar; miniatura vertical com no máximo três
  palavras, sem rosto de pessoa real e sem marca de terceiro.

## 6. Roteiro longo — Uma Vida em Brasília (10–18 min)

Série narrativa em POV de segunda pessoa no mesmo universo. O espectador "é" o protagonista do
episódio (um motorista, um concursado, um herdeiro fictício…) e a narração o conduz por um dia ou
uma semana com arco completo. A pauta de 15 episódios, os arcos e os storyboards são da S25 (#146);
este manual fixa a forma:

| Trecho (piloto de 15 min) | Tempo | Função |
|---|---|---|
| Gancho | 0:00–0:30 | A pior (ou melhor) decisão do episódio anunciada em segunda pessoa, sem entregar o desfecho. |
| Contexto | 0:30–2:00 | Quem você é, o que você quer, o que a cidade fictícia tem a ver com isso. |
| Primeiro dia | 2:00–4:00 | A rotina funciona uma vez; o universo se apresenta em ação, não em exposição. |
| Conflitos crescentes | 4:00–7:00 | Cada solução cria o próximo problema; entram Caixeta, Gazeta ou burocracia conforme o tema. |
| Dilema | 7:00–10:00 | Duas saídas ruins e uma tentadora (geralmente a do Caixeta); fatos reais entram aqui, com fonte. |
| Consequências | 10:00–13:00 | A escolha cobra: manchete da Gazeta, suspeição, tomate ou fila — sempre pastelão. |
| Desfecho | 13:00–15:00 | Arco fecha com punchline longa: a frase de abertura volta com sentido trocado. |

Em 10 min, funda contexto com primeiro dia e corte uma volta de conflito; em 18 min, adicione um
episódio lateral fechado (um quadro do §3 inteiro dentro do longo), nunca enchimento de trajeto.

Regras da série:

- Narração em segunda pessoa do início ao fim; diálogos dos personagens fictícios pontuam, não
  substituem o narrador.
- Capítulos marcados na descrição com os tempos da tabela, ajustados ao corte final.
- Referência de linguagem: o formato de POV imersivo de canais como o Zé Explica é referência de
  **formato**, não de conteúdo. É proibido copiar ou adaptar roteiros, personagens, bordões, arte,
  miniaturas ou identidade dele ou de qualquer terceiro. Semelhança de roteiro com obra existente é
  motivo de reprovação na revisão.
- Fato e ficção separados como no §7, com fontes na descrição e dramatização assumida.
- Cada longo nasce com pelo menos 4 pontos de corte pensados para Shorts autônomos (§8), marcados
  no storyboard — derivado não é caçada posterior em cima do vídeo pronto.

## 7. Fontes e afirmações verificáveis

Vídeo de humor continua responsável pelo que afirma. A ficha de roteiro tem uma seção "Fatos e
fontes" preenchida antes da revisão:

1. **Classifique cada afirmação** do roteiro em: (a) fato verificável sobre o mundo real, (b) regra
   ou fato do universo fictício, (c) opinião/piada sem valor factual. Só (a) precisa de fonte; (b) e
   (c) nunca são apresentados como fato.
2. **Fontes aceitas para (a):** órgãos e instituições de dados e estatística (ex.: IBGE, Banco
   Central, Ipea, universidades), legislação e documentos primários, e imprensa estabelecida para
   contexto datado. Fonte única frágil (post, vídeo, print sem origem) não sustenta afirmação.
3. **Registro:** cada fato (a) entra na ficha com fonte, data de acesso e o trecho exato que ele
   sustenta. Números são arredondados a favor da clareza sem mudar o sentido ("cerca de metade",
   nunca precisão falsa).
4. **Na tela e na descrição:** o fato é atribuído ("segundo o IBGE…") ou listado em "Fontes" na
   descrição. Dramatização sobre o fato é sinalizada ("a partir daqui é a nossa versão de pastelão")
   quando um espectador razoável puder confundir as duas coisas.
5. **Proibido:** inventar estatística, lei, data ou fala de pessoa real; usar instituição fictícia
   (Gazeta, Banco Confiança) como fonte de fato real; apresentar estimativa ou hipótese como dado.

Erros factuais descobertos depois da publicação seguem a política de correção do §9.

## 8. Derivados: do longo para o Short

Cada episódio longo pode originar 4–7 Shorts. Derivado bom é uma segunda obra, não um anúncio:

- **História autônoma:** começo, conflito e conclusão dentro do próprio Short, no formato do §5.
  Quem só vê o Short não fica devendo contexto.
- **Gancho e conclusão próprios:** o gancho do derivado não é a frase de abertura do longo, e a
  punchline fecha o derivado — o longo é citado como "a história completa", nunca como condição
  para entender a piada.
- **Material, não crop:** o derivado usa reenquadramento de câmera e, quando preciso, regravação de
  narração/diálogo para o vertical. Recorte mecânico do 16:9 com barras ou zoom perdido reprova.
- **Conexão transparente, sem anúncio repetitivo:** um cartão ou comentário fixado liga ao episódio;
  dentro do vídeo, no máximo uma menção curta. Nada de CTA comercial do jogo nos derivados.
- **Sem repetição em massa:** derivados do mesmo longo variam de quadro, tema e gancho; publicar o
  mesmo trecho com capas diferentes é proibido.

## 9. Revisão editorial, correção e transparência

### 9.1 Fluxo de revisão (obrigatório antes de qualquer publicação)

1. **Ficha de roteiro** completa: quadro/formato, gancho, roteiro, punchline, seção "Fatos e fontes",
   pontos de corte (longo) e versão deste manual.
2. **Revisão editorial** por pessoa diferente de quem escreveu, usando o checklist do §9.2. Reprovou,
   volta com o item do checklist citado — sem aprovação "no conjunto".
3. **Revisão de identificabilidade:** o teste do item 4 do §2 aplicado a cada personagem e piada.
4. **Conferência final** do corte: legenda contra roteiro, fontes contra descrição, avisos de ficção
   visíveis, créditos de assets conferidos em [CREDITS.md](../CREDITS.md).
5. **Registro:** ficha, checklist marcado e versão do manual ficam arquivados na pasta de produção do
   episódio (convenção de pastas da [ADR 003](adr/003-supremo-studio.md)). Sem registro, o vídeo não
   é considerado revisado.

Automatização futura (S15–S21) pode preparar pauta, roteiro e corte, mas **a aprovação final é
humana** enquanto este manual estiver em vigor.

### 9.2 Checklist de revisão

Copie para a ficha de cada episódio e marque item a item:

- [ ] Gancho falado entre 0–5 s (Short) ou 0–30 s (longo), sem apresentação do canal.
- [ ] Uma ideia central só; estrutura do §5 ou §6 reconhecível nos tempos do corte.
- [ ] Punchline fecha o vídeo e retoma elemento da abertura.
- [ ] Nenhum nome real em fala, piada, manchete, título ou miniatura; nomes reais, se houver, só como cenário (ou na exceção da série de carreiras, §2, item 2).
- [ ] Nenhuma pessoa real como personagem, alvo ou voz; teste de identificabilidade aplicado.
- [ ] Nenhuma voz, bordão, roteiro ou arte imitando terceiro (inclui a referência de formato do §6).
- [ ] Violência, se houver, é pastelão; nenhum grupo é alvo da piada.
- [ ] Cada fato real tem fonte registrada na ficha e citada na tela ou na descrição.
- [ ] Ficção e fato distinguíveis por um espectador que chegou agora; avisos presentes onde há risco de confusão.
- [ ] Números de piada rotulados como piada; nenhuma estatística, lei ou data inventada.
- [ ] Legenda conferida contra o roteiro aprovado; título e miniatura sem marca ou rosto real.
- [ ] Assets, músicas e vozes com licença em CREDITS.md; uso de IA declarado conforme §9.4 quando aplicável.
- [ ] Derivados: história autônoma, gancho e punchline próprios, no máximo uma menção ao longo/jogo.
- [ ] Descrição com o bloco de transparência do §9.4 e, no longo, capítulos e Shorts relacionados.

### 9.3 Política de correção

- **Erro factual menor** (número, data, atribuição): corrija a descrição e fixe comentário de errata
  com o dado certo e a fonte, em até 48 h após a confirmação do erro.
- **Erro factual central** (a afirmação sustenta o vídeo) ou **quebra de regra do §2**: retire o vídeo
  de circulação, corrija e só republice com nova revisão completa; registre o caso na ficha.
- **Erro de ficção** (continuidade, nome de personagem): corrija no próximo episódio ou na descrição;
  sem errata pública obrigatória.
- Nenhuma correção é silenciosa em fato: descrição mantém nota "Correção em AAAA-MM-DD: …".

### 9.4 Transparência: jogo e IA

Todo vídeo publica na descrição, sem variar o sentido:

> Brasil por Dentro é uma série de humor e educação no universo fictício do jogo Supremo Motorista,
> do mesmo autor. Personagens, instituições e manchetes são inventados; fatos reais citados têm
> fonte listada abaixo.

E, quando houver geração ou síntese por IA em roteiro, voz, imagem ou edição naquele episódio, uma
linha adicional nomeia o uso (ex.: "Vozes sintetizadas por IA a partir de interpretações próprias;
roteiro revisado por humanos."). Conteúdo de IA segue as regras de rotulagem da plataforma de
publicação vigente na data do envio. O vínculo com o jogo nunca é escondido e nunca vira chamada
comercial dentro do episódio.

## 10. Temas permitidos, restritos e proibidos

### Permitidos (núcleo do canal)

- Cotidiano de quem trabalha e se desloca: trânsito, fila, corrida, gorjeta, expediente, troco, calor,
  chuva, feriado e a cidade como cenário.
- Economia doméstica e de rua: orçamento, juros, preços, consórcio, salário fictício, conta do mês.
- Tecnologia e costumes: aplicativo, fila virtual, senha, biometria, novidade que chega com manual.
- Instituições e burocracia **fictícias**: o Tribunal, a Gazeta, o Banco Confiança, Vermelhos e
  Amarelos, formulários e carimbos inventados.
- História e dados do Brasil real **como fato citado com fonte** (§7), sem personagem real em cena.

### Restritos (só com justificativa na ficha e revisão reforçada)

- Tema sensível da vida real (saúde, dinheiro de verdade, direito): apenas como fato com fonte e
  serviço ao espectador; nunca como conselho individual ("faça este investimento", "tome isto").
- Instituição real nomeada além do cenário (ex.: citar um dado de um órgão): só como fonte de fato,
  na forma do item 4 do §7, nunca como personagem, alvo ou cenário de piada. A série de carreiras segue
  a exceção do §2, item 2.
- Personagem fictício novo com profissão real (juiz fictício, deputado fictício): permitido apenas
  como arquétipo genérico sem traço identificável de pessoa real; revisão de identificabilidade
  obrigatória e registrada.
- Humor com religião, luto ou tragédia real: em regra não entra; exceção exige decisão escrita do
  responsável editorial na ficha, com o porquê.

### Proibidos

- Pessoa real como personagem, voz imitada, alvo ou "inspiração" reconhecível; partido, banco,
  empresa ou processo real nomeado em piada, manchete ou fala.
- Afirmação factual sem fonte, estatística inventada, notícia real reencenada como se fosse do
  universo (ou o contrário).
- Violência fora do pastelão, preconceito, humor sobre grupo protegido, região ou sotaque.
- Cópia ou adaptação de roteiro, personagem, bordão, arte ou identidade de outro canal ou obra.
- Propaganda disfarçada: CTA comercial repetitivo do jogo, publieditorial sem rótulo, promessa de
  ganho financeiro.
- Conselho financeiro, jurídico ou de saúde individualizado apresentado como recomendação.

## 11. Cinco exemplos completos (Shorts)

Exemplos de referência aprovados com este manual. Servem de régua de tom e estrutura; não são
roteiros de produção obrigatórios. Todos os personagens e instituições citados são fictícios.

### Exemplo 1 — Conversas no Banco de Trás: "A fila que anda para trás"

- **Gancho (0–5 s):** "O senhor esperou duas horas pra descobrir que a sua fila era a fila de
  reclamação da fila."
- **Roteiro:** passageiro fictício, o Contador Apressado, conta que trocou de fila três vezes e cada
  troca o devolveu ao início (5–20 s). Josué explica a "lei da fila do lado": a outra fila só anda
  porque você saiu dela — com o exemplo do trânsito do Eixão, quando trocar de faixa chama a fila
  (20–45 s). O passageiro desce convicto e entra, ao fundo, na fila errada de novo (45–55 s).
- **Punchline (55–60 s):** Josué, para a câmera: "Fila é igual tesourinha: quem troca toda hora chega
  por último fazendo mais caminho."
- **Fato × ficção:** nenhum fato real afirmado; a "lei" é piada declarada. Sem fontes.

### Exemplo 2 — Gazeta da Tesourinha: "Pombos interditam a tesourinha"

- **Gancho (0–5 s):** "Manchete da Gazeta: pombos fecham a tesourinha e exigem milho por escrito."
- **Roteiro:** a manchete fictícia aparece; Josué "apurou" que os pombos só ocuparam a rampa porque
  o milho do vendedor foi protocolado como carga oficial (5–20 s). A explicação separa a piada do
  fato: tesourinhas são as alças de retorno do Eixão de verdade, cenário nomeado sem virar piada
  (20–45 s). A "negociação" termina com os pombos promovidos a fiscais de rampa (45–55 s).
- **Punchline (55–60 s):** Gazeta do dia seguinte, na tela: "Fiscais emplumados autuam o primeiro
  carro: o da própria Gazeta."
- **Fato × ficção:** manchete e negociação são ficção assumida; o único fato (o que é uma tesourinha)
  é geografia de cenário, sem estatística. Sem fontes externas.

### Exemplo 3 — Economia com Caixeta: "Juros explicados em gorjeta"

- **Gancho (0–5 s):** "Doutor Caixeta, o que são juros compostos?" — "É a gorjeta que o banco dá a
  ele mesmo, todo mês, com o seu dinheiro."
- **Roteiro:** Caixeta define o termo com solenidade no banco de trás (5–20 s). Josué traduz: quem
  deixa 100 no Banco Confiança fictício "ganha" 1 por mês, e o 1 do mês seguinte também rende — a
  conta miúda aparece escrita no vidro (20–45 s). Caixeta aprova a explicação e tenta cobrar pela
  aula (45–55 s).
- **Punchline (55–60 s):** Josué: "A aula foi de graça, doutor. Juros compostos: o senhor entendeu
  ganhando, agora entende perdendo."
- **Fato × ficção:** o mecanismo de juros compostos é fato e seria citado na descrição com fonte de
  educação financeira do Banco Central antes de produzir; os valores são exemplo didático rotulado,
  não dado de mercado. Banco e personagens são fictícios.

### Exemplo 4 — A Burocracia do Dia: "O carimbo do carimbo"

- **Gancho (0–5 s):** "Para carimbar o meu formulário, faltava um formulário autorizando o carimbo."
- **Roteiro:** Josué precisa liberar o carro fictício para a corrida do dia e o guichê exige o
  formulário B-7; o B-7 exige o selo do B-6; o B-6, a assinatura de quem está de férias desde 2019
  (5–20 s). A explicação é a regra do órgão fictício: "cada papel nasce com um papel padrinho"
  (20–45 s). Josué resolve carimbando o próprio carimbo como "padrinho de si mesmo" (45–55 s).
- **Punchline (55–60 s):** o guichê aceita e entrega o próximo formulário: "Agora só falta autorizar
  essa autorização."
- **Fato × ficção:** integralmente fictício; nenhum órgão real citado. Sem fontes.

### Exemplo 5 — E Se Fosse no Brasil?: "O robô que tirava senhas"

- **Gancho (0–5 s):** "Instalaram um robô pra acabar com a fila. Em três dias, ele aprendeu a tirar
  senha e ir tomar café."
- **Roteiro:** a novidade (robô atendente, hipótese declarada) chega à repartição fictícia; o robô é
  "treinado" pelos veteranos do guichê e aprende a ordem real do atendimento: senha, espera e o
  cafezinho das dez (5–20 s). A explicação contrasta a promessa (atender sem parar) com o costume
  que o robô absorveu (20–45 s). No fim, o robô pede um formulário de férias (45–55 s).
- **Punchline (55–60 s):** Josué: "A gente não abrasileirou o robô. O robô é que protocolou a gente."
- **Fato × ficção:** hipótese rotulada na fala e na descrição; nenhum produto ou empresa real citado.
  Sem fontes.

## 12. Continuidade entre formatos, decisões e limitações

**Continuidade.** Shorts e longos dividem universo, personagens e regras: um fato "aprendido" num
Short não contradiz o longo (e vice-versa); contradição descoberta é erro de ficção (§9.3). A
descoberta do jogo é orgânica — bio, descrição e no máximo uma menção por vídeo. Quem chega pelo
longo encontra nos Shorts derivados o mesmo mundo em pílulas; quem chega pelo Short encontra no
longo a história completa, ligada por cartão e comentário fixado.

**Decisões registradas nesta versão:**

1. Um canal só, dois formatos, duas playlists; nada de conta separada para a série longa.
2. Cinco quadros fixos (§3) como unidade de pauta dos Shorts; quadro novo exige nova versão do manual.
3. Revisão humana obrigatória com checklist (§9.2) antes de qualquer publicação, mesmo com automação
   futura preparando material.
4. Zé Explica e canais afins são referência apenas de formato POV; qualquer semelhança de conteúdo
   reprova o roteiro.
5. Relação com o jogo declarada por escrito (§9.4), sem CTA comercial repetitivo em episódio.
6. Nenhuma publicação, contratação ou gasto é autorizado por este manual ou pela S01.

**Limitações conhecidas:**

- Bíblia visual, aparência fixa de personagem, desenhos de voz e inventário de assets estão na
  [bíblia visual](BIBLIA-VISUAL.md) e no [catálogo do Studio](catalogo-studio.json) (S02, #125): roteiros
  seguem as fichas de lá e não fixam voz nem aparência fora delas. Voz gravada/sintetizada continua
  dependendo da S17 e lip sync da S18.
- Estrutura de capítulos do piloto longo, pauta de 15 episódios e storyboard dependem da S25 (#146),
  que deve seguir os §§5–8 deste manual.
- Contrato JSON de episódio, atores, timeline e exportação são das S04–S11; este manual é editorial e
  não promete capacidade técnica que o Studio ainda não tenha (ver [STUDIO.md](STUDIO.md)).
- Métricas de validação, calendário e decisão de escala são das S12–S14 (e S27–S28 para o piloto
  longo e derivados); metas de ritmo do §4 são referência do épico, não compromisso desta fase.
- Regras de plataforma (rotulagem de IA, monetização, direitos) mudam com o tempo: a revisão de cada
  episódio confere a regra vigente na data da publicação, sem alterar este manual por isso.

Dúvidas de interpretação deste manual se resolvem na issue da S01 (#123) ou em issue nova, e a
decisão entra na próxima versão.


