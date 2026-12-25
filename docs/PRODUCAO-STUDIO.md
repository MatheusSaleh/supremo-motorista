# Produção no Supremo Studio

Este é o fluxo de vídeo do canal, agora dentro do jogo. A oficina-3d também está dentro do jogo, em `oficina/`, para vídeos com boneco, peças e obra: veja [OFICINA.md](OFICINA.md). Aqui o palco é o Supremo Motorista: Josué, o elenco, a frota e a cidade.

Leia também o [manual editorial](EDITORIAL.md), a [bíblia visual](BIBLIA-VISUAL.md) e o [Studio](STUDIO.md).

## O que prende

O vídeo se ganha nos primeiros segundos. No quadro 0 o problema já está acontecendo. A fala entra até 1 segundo. No segundo 4 ainda precisa sobrar coisa em aberto. No segundo 10 a pessoa já viu o jogo do episódio: um problema visível, e a causa aparecendo na tela.

Cada fala tem uma ação própria. Conversa parada dentro do carro não segura. A câmera corta pelo menos a cada 4 segundos e mostra quem fala ou o que a fala está explicando. O fim é curto: a última frase fecha a piada e o vídeo acaba.

No Studio, não use o molde da oficina: sem boneco próprio, sem obra peça por peça e sem "Parabéns". A sátira continua sendo a do Brasil por Dentro.

## Ordem de um episódio

1. Escrever o roteiro com o problema já na primeira imagem.
2. Conferir o roteiro contra este arquivo e o manual editorial.
3. Gerar a voz de ensaio com `powershell -File scripts/gerar-vozes-ensaio.ps1`. A voz oficial dos personagens ainda não está nesta sessão.
4. Montar o JSON em `public/studio/episodes/`.
5. Escolher sons com `node scripts/buscar-sfx.mjs "fila"`. Cada ação visível entra em `audio.effects` no instante em que acontece. O ambiente contínuo entra em `audio.ambience`, só no trecho em que a cena pede: chuva enquanto chove, noite só na cena de noite. De dia, o padrão é sem som de fundo. O ambiente fica baixo e abaixa ainda mais enquanto alguém fala.
6. Validar com `node scripts/validar-episodio.mjs` e conferir a retenção com `node scripts/conferir-episodio.mjs`.
7. Ensaiar em `npm run studio`, revisar o corte e só então exportar o MP4.
8. Nada vai ao ar sem revisão humana.

## Clima e som

O episódio aceita `weather`: `dia`, `noite` ou `chuva`. A biblioteca em `public/audio/studio/biblioteca/` traz os efeitos e ambientes CC0 da oficina. As cinco trilhas próprias daquele kit não entram neste repositório: a licença delas impede repassar os arquivos soltos. A música do episódio continua saindo de `audio/music/`.

## Limite atual dos personagens

Os modelos do jogo têm seis animações: parado, andar, correr, sentar, acenar e pular. Enquanto alguém fala, a cabeça acompanha o ritmo. Expressões, reações de corpo inteiro e sincronia labial ainda dependem de clips novos no elenco do jogo.
