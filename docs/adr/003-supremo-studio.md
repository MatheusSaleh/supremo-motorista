# ADR 003 — Entrada e ciclo de vida do Supremo Studio

**Status** — Aceita na [S03](https://github.com/MatheusSaleh/supremo-motorista/issues/122).

O épico [Supremo Studio / Brasil por Dentro](https://github.com/MatheusSaleh/supremo-motorista/issues/121)
prevê produção local com o acervo do jogo. A cena de teste usa Three.js e TypeScript strict no mesmo
repositório. O Vite serve `studio.html` em modo `studio`, com endereço padrão `127.0.0.1:5174`.
O build público continua com as entradas do jogo e da vitrine. O Vite rejeita módulos
de `src/studio/` fora do modo local, inclusive se uma entrada pública passar a importá-los.

## Fronteiras entre jogo e Studio

| Componente | Interface de reuso |
| --- | --- |
| `Level` | A cena recebe apenas `root`, com a geometria procedimental da arena. Cada sessão possui os recursos desse cenário. |
| `World` | Jogo e Studio compartilham a regra `isCameraObstacle`, definida em `Level`. O Studio usa caixas do cenário estático. O mundo físico, os quebráveis e o Rapier pertencem ao jogo. |
| `CarVisual` | O Studio monta o sedã da frota com `createCarModelFromAsset` e usa as âncoras do modelo visual. O carro da cena é estático. |
| `CameraRig` | A pose inicial do preset de cockpit vem de `updateCockpit` em uma câmera temporária, com entrada neutra. A reprodução usa `CinematicCamera` e avalia cada pose pelo tempo absoluto. |
| `CharacterAsset` | A entrada futura de atores pode consumir `template` e `clips`, com instâncias próprias e arquivos locais licenciados. A cena de teste contém cenário e veículo. |
| `Game` e `devTools` | O Studio reaproveita os módulos visuais que o jogo consome diretamente. Seus controles de enquadramento e tempo pertencem à sessão. O bootstrap do jogo e o painel de debug que opera sobre uma instância de `Game` ficam na entrada do jogo. |

O grafo do Studio começa em `src/studio/main.ts` e fica fora de carreira, configurações persistentes,
multiplayer, HUD e APIs de desktop. A cena é gerada localmente. A política de conteúdo limita
conexões à própria origem, incluindo o WebSocket de recarga do Vite. A sessão tem origem própria
e guarda os ajustes em memória. A única saída atual é o download de PNG acionado pelo operador.

## Ciclo da sessão

- **Init** cria renderer, arena, veículo, luzes, câmera e controles. O relógio começa pausado no instante zero.
- **Replay** cancela o frame agendado, retorna ao instante zero e preserva os keyframes da sessão. A
  reprodução usa o relógio monotônico do navegador, separado do passo de física do jogo. A posição na
  timeline determina o enquadramento, inclusive depois de avançar ou retroceder diretamente.
- **Dispose** cancela a reprodução, remove listeners e observador de tamanho, libera geometria, materiais,
  texturas, alvos de render e o contexto WebGL. Encerrar a sessão e sair da página acionam esse ciclo.
  Quando o navegador preserva a página no cache de navegação, a sessão é pausada para poder voltar
  no mesmo instante. Abrir uma nova sessão recria a composição original.

## Arquivos de produção local

Reserve um diretório fora do checkout, por exemplo `~/supremo-studio/`.

| Diretório | Conteúdo |
| --- | --- |
| `episodes/` | Roteiros, storyboards e os futuros manifestos de episódio. |
| `assets/` | Material de produção local, com origem e licença registradas. |
| `cache/` | Intermediários descartáveis e prévias regeneráveis. |
| `output/` | Quadros, cortes e futuras exportações para revisão. |
| `secrets/` | Credenciais de integrações futuras, com acesso restrito ao operador. |

O navegador usa a pasta de downloads configurada pelo operador. A convenção de pastas antecede
a leitura de manifestos e a exportação automatizada. A fase atual precisa apenas do servidor
local de desenvolvimento. O uso de personagens, instituições como cenário e assets segue
[README](../../README.md), [créditos](../../CREDITS.md) e
[licença de conteúdo](../../LICENSE-CONTEUDO.md).
