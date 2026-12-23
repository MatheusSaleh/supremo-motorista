# Supremo Studio

Rode `npm run studio` e abra `/studio.html` no endereço local mostrado pelo Vite. O Studio requer WebGL 2.

## Reproduzir e reenquadrar

A sessão abre uma cena de nove segundos com o sedã fictício da frota na arena de testes. Em ambos os formatos, o plano geral corta para o início do travelling aos 2 s. A câmera se desloca até 5 s, corta para o close aos 6 s e entra no cockpit aos 8 s.

- Use **Formato** para alternar entre 9:16 (1080 × 1920) e 16:9 (1920 × 1080) no mesmo instante. Cada versão tem posições, alvos, FOVs e margens próprias. O Three.js renderiza a projeção de cada formato diretamente na resolução de saída.
- Use a barra de tempo ou a lista de keyframes para navegar. Ajuste posição e alvo em metros nos eixos do mundo e o FOV vertical em graus. Os quatro presets também entram como poses editáveis.
- **Gravar no tempo atual** cria ou substitui um keyframe na versão selecionada. A opção **Corte** mantém a pose anterior até o instante da chave. **Suave** interpola posição, alvo e FOV. A entrada ou saída do modo cabine sempre usa corte.
- **Zonas seguras** ativa as guias de composição. As margens editoriais iniciais, em ordem topo/direita/base/esquerda, são 12/16/20/8% no vertical e 8/8/12/8% no horizontal. Elas servem de referência para a edição.
- **Prévia limpa** oculta o painel e as guias. Clique na prévia ou pressione Esc para restaurar os controles. **Salvar quadro PNG** renderiza o instante atual em resolução integral, com a cena 3D como único conteúdo.

## Decisões e limites da S05

- A branch de origem ainda não continha a entrada da #122. A S05 incluiu uma entrada de desenvolvimento mínima, fora das páginas de produção do Vite. Ela instancia a arena e o visual do carro diretamente. O relógio, a câmera e os controles pertencem ao Studio. HUD, debug, minimapa, menus de jogo e controles de toque ficam fora desse ciclo. O Studio preserva os saves e a configuração de câmera do jogo. **Voltar ao jogo** abre a entrada normal.
- O tempo absoluto determina a pose, inclusive durante a navegação direta. A câmera usa caixas conservadoras do cenário estático com folga para o plano próximo. A prévia indica correções e bloqueia o render de poses obstruídas. O preset de cockpit usa a âncora dos olhos do carro e permite posicionar a câmera dentro da cabine.
- A cena é estática. As edições ficam em memória até fechar ou recarregar a página. A saída desta etapa é PNG por quadro. O contrato de episódios, animação de atores e exportação de vídeo pertencem às etapas seguintes.
