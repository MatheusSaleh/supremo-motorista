# Oficina de Vídeos 3D dentro do jogo

A pasta `oficina/` tem o kit inteiro da Oficina de Vídeos 3D: motor, boneco, objetos, bichos, sons, vozes, legendas, conferência e exportação. As cenas usam o Supremo Motorista como palco.

## Produzir um vídeo

Abra a pasta `supremo-motorista/oficina` no agente e escreva `oi`. Ele segue o `oficina/AGENTS.md`. Pelo terminal, dentro de `oficina/`:

```bash
python ferramentas/novo_video.py --lugares                      # os 20 lugares da cidade
python ferramentas/novo_video.py meu-video --lugar tribunal     # precisa de videos/meu-video/roteiro.txt
python ferramentas/montar_estudio.py meu-video --sem-abrir      # voz, legenda e sons
python ferramentas/conferir_video.py meu-video --nova-etapa
python ferramentas/montar_estudio.py meu-video                  # abre o Estúdio no Chrome; --final exporta em 1080 × 1920
```

Para uma sala de prédio: `--cenario interior --andar reparticao-2 --sala protocolo`. As fotos de todos os lugares estão em `oficina/jogo/lugares.jpg`.

## Como as peças se ligam

| Arquivo | Papel |
|---|---|
| `src/oficina/index.ts` | Expõe a cidade, os interiores, a frota e o elenco para as cenas |
| `src/oficina/lugares.ts` | Lugares da cidade. Para criar um, acrescente `x`, `z` e `rumo` e rode `npm run oficina:jogo` |
| `vite.oficina.config.ts` | Gera `oficina/jogo/jogo.js`, os modelos do elenco e `lugares.json` |
| `oficina/biblioteca-objetos/jogo-brasilia.js` | Liga o jogo ao motor da oficina: sólidos, chão, luz, câmera, ternos |
| `oficina/config/elenco/` | O elenco no boneco da oficina |

Rode `npm run oficina:jogo` sempre que mudar a cidade, um carro ou um personagem no jogo. O pacote usa o Three.js do kit; a cena e o jogo precisam da mesma cópia.

## O que não vai para o Git

O `.gitignore` deixa de fora o kit, os vídeos e as chaves. O kit é um produto comprado e a licença das cinco trilhas proíbe repassar os arquivos. Só a ponte e o elenco são versionados, então faça backup de `oficina/videos/` por fora. O build público do jogo não usa nada de `oficina/`.
