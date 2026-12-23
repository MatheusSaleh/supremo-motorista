# Supremo Studio

Rode `npm run studio` para abrir a cena em `http://127.0.0.1:5174/studio.html`. O Studio requer
WebGL 2. Para abrir o jogo em paralelo, use `npm run dev` em outro terminal.

## Reproduzir e reenquadrar

A sessão abre uma cena de nove segundos com o sedã fictício da frota na arena de testes. Em ambos os formatos, o plano geral corta para o início do travelling aos 2 s. A câmera se desloca até 5 s, corta para o close aos 6 s e entra no cockpit aos 8 s.

- Use **Formato** para alternar entre 9:16 (1080 × 1920) e 16:9 (1920 × 1080) no mesmo instante. Cada versão tem posições, alvos, FOVs e margens próprias. O Three.js renderiza a projeção de cada formato diretamente na resolução de saída.
- Use a barra de tempo ou a lista de keyframes para navegar. Ajuste posição e alvo em metros nos eixos do mundo e o FOV vertical em graus. Os quatro presets também entram como poses editáveis.
- **Gravar no tempo atual** cria ou substitui um keyframe na versão selecionada. A opção **Corte** mantém a pose anterior até o instante da chave. **Suave** interpola posição, alvo e FOV. A entrada ou saída do modo cabine sempre usa corte.
- **Zonas seguras** ativa as guias de composição. As margens editoriais iniciais, em ordem topo/direita/base/esquerda, são 12/16/20/8% no vertical e 8/8/12/8% no horizontal. Elas servem de referência para a edição.
- **Prévia limpa** oculta o painel e as guias. Clique na prévia ou pressione Esc para restaurar os controles. **Salvar quadro PNG** renderiza o instante atual em resolução integral, com a cena 3D como único conteúdo.

## Sessão e limites

- **Reiniciar** pausa e volta ao primeiro quadro, mantendo os keyframes editados. **Encerrar sessão**
  libera a prévia. **Abrir nova sessão** recarrega a composição original.
- O tempo absoluto determina a pose, inclusive durante a navegação direta. A câmera usa caixas conservadoras do cenário estático com folga para o plano próximo. A prévia indica correções e bloqueia o render de poses obstruídas. O preset de cockpit usa a âncora dos olhos do carro e permite posicionar a câmera dentro da cabine.
- A cena é estática. As edições ficam em memória até fechar ou recarregar a página. A saída desta etapa é PNG por quadro. O contrato de episódios, animação de atores e exportação de vídeo pertencem às etapas seguintes.

A [ADR da S03](adr/003-supremo-studio.md) registra a arquitetura, o isolamento do jogo e as pastas de produção local.

Identidade, quadros, formatos (9:16 e 16:9), regras de sátira, fontes e revisão dos vídeos do **Brasil por Dentro** estão no [manual editorial](EDITORIAL.md). Aparência fixa de personagens, vozes fictícias, cenários, paleta, miniaturas, a mesma cena nos dois enquadramentos e as fichas de continuidade estão na [bíblia visual](BIBLIA-VISUAL.md), com o inventário legível por máquina no [catálogo do Studio](catalogo-studio.json) (valide com `node scripts/validar-catalogo-studio.mjs`). O Studio produz o material; nenhum quadro é publicado sem a revisão prevista no manual.
