# Supremo Studio

Rode `npm run studio` para abrir a cena em `http://127.0.0.1:5174/studio.html`. O Studio requer
WebGL 2. Para abrir o jogo em paralelo, use `npm run dev` em outro terminal.

Os vídeos do canal **Brasil por Dentro** são gravados dentro do universo do Supremo Motorista. O Studio
monta diálogos a partir de JSON; a [oficina](OFICINA.md) monta cenas com boneco, peças e obra na mesma cidade.

## Episódio piloto

A sessão abre o episódio `piloto-arena`: Josué e o ministro Tibúrcio na arena de testes, com o sedã
da frota, 12 segundos, legendas e uma faixa de música. Os pilotos locais são `juros-gorjeta`,
`carimbo-do-carimbo`, `ministro-atrasado`, `sistema-caiu`, `caixeta-inflacao` e `gazeta-obra`.
O ensaio antigo `teste-juros-caixeta` continua na lista. Valide o JSON com:

```bash
npm run studio:validar
node scripts/validar-episodio.mjs public/studio/episodes/juros-gorjeta.json
```

O contrato é `supremo-studio/episode-v1`. O arquivo fica em `public/studio/episodes/`. Personagens,
ações, local e veículo precisam existir no catálogo do Studio; o JSON não aceita código livre.
Os locais carregados são a arena (`arena`) e a cidade em frente ao banco (`banco`), à repartição
(`reparticao`), à Gazeta (`jornal`) e à tesourinha (`tesourinha`). O episódio pode pedir `weather`: `dia`, `noite` ou `chuva`. Nesses locais da cidade, a posição dos atores e do carro usa
Y relativo ao chão; a câmera usa Y absoluto do mundo, então some a altura do relevo. Cada fala
pode apontar um arquivo em `audio/` pelo campo `voice`. Cartelas de `gazeta` e `nota` entram em
`cards`. Os efeitos e os ambientes entram em `audio.effects` e `audio.ambience`, com arquivos em
`audio/studio/biblioteca/`. Os pilotos usam síntese local temporária, registrada no CREDITS.

- Use **Episódio** para recarregar o piloto, ou **Abrir JSON** para ensaiar outro arquivo no mesmo
  contrato.
- **Reproduzir** percorre a timeline. Atores, veículo, câmera, legenda, música e falas com `voice`
  são avaliados pelo tempo absoluto. A música abaixa enquanto uma fala toca. Arrastar a barra pausa
  o áudio; a reprodução retoma do tempo escolhido.
- **Formato** alterna 9:16 (1080 × 1920) e 16:9 (1920 × 1080). Cada versão tem a própria faixa de
  câmera no episódio.
- **Exportar vídeo** grava o formato atual com legendas no quadro, cartelas, música e falas locais,
  baixa o `.srt` e o `.vtt` quando há falas, e converte o corte para MP4 quando o FFmpeg está no
  PATH ou na instalação do WinGet. Sem FFmpeg, o arquivo baixado continua em WebM.
- Para regenerar as vozes temporárias no Windows:
  `powershell -File scripts/gerar-vozes-ensaio.ps1` e depois `node scripts/montar-pilotos.mjs`.
  Josué e Caixeta usam Microsoft Daniel; Dulce e o atendimento usam Microsoft Maria. Isso não
  substitui a voz oficial dos personagens.
- **Salvar quadro PNG** continua disponível para revisão de um instante.

## Reproduzir e reenquadrar

- Use a barra de tempo ou a lista de keyframes para navegar. Ajuste posição e alvo em metros nos eixos
  do mundo e o FOV vertical em graus. Os quatro presets também entram como poses editáveis.
- **Gravar no tempo atual** cria ou substitui um keyframe na versão selecionada. A opção **Corte**
  mantém a pose anterior até o instante da chave. **Suave** interpola posição, alvo e FOV. A entrada
  ou saída do modo cabine sempre usa corte.
- **Zonas seguras** ativa as guias de composição. As margens editoriais iniciais, em ordem
  topo/direita/base/esquerda, são 12/16/20/8% no vertical e 8/8/12/8% no horizontal.
- **Prévia limpa** oculta o painel e as guias. Clique na prévia ou pressione Esc para restaurar os
  controles.

## Sessão e limites

- **Reiniciar** pausa e volta ao primeiro quadro, mantendo os keyframes editados. **Encerrar sessão**
  libera a prévia. **Abrir nova sessão** recarrega a composição original.
- O tempo absoluto determina a pose e a atuação. A câmera usa caixas conservadoras do cenário
  estático. A prévia indica correções e bloqueia o render de poses obstruídas.
- As edições de câmera ficam em memória até fechar ou recarregar a página. Trocar de episódio
  substitui as faixas pelas câmeras do JSON.
- A voz oficial dos personagens, a sincronização labial e a fila automática de produção
  ainda não entram nesta sessão. O clima (`dia`, `noite`, `chuva`) já entra pelo campo `weather`.
  O fluxo de roteiro, som e conferência está em [PRODUCAO-STUDIO.md](PRODUCAO-STUDIO.md).
  O teste do Caixeta usa só a síntese temporária declarada.

A [ADR da S03](adr/003-supremo-studio.md) registra a arquitetura, o isolamento do jogo e as pastas de produção local.

Identidade, quadros, formatos (9:16 e 16:9), regras de sátira, fontes e revisão dos vídeos do **Brasil por Dentro** estão no [manual editorial](EDITORIAL.md). Aparência fixa de personagens, vozes fictícias, cenários, paleta, miniaturas, a mesma cena nos dois enquadramentos e as fichas de continuidade estão na [bíblia visual](BIBLIA-VISUAL.md), com o inventário legível por máquina no [catálogo do Studio](catalogo-studio.json) (valide com `node scripts/validar-catalogo-studio.mjs`). O Studio produz o material; nenhum quadro é publicado sem a revisão prevista no manual.
