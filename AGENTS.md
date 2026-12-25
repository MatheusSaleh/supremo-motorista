# Supremo Motorista — produção do Brasil por Dentro

Este repositório é o jogo **Supremo Motorista** e o estúdio dos vídeos do canal **Brasil por Dentro**.

Quando o pedido for animação, vídeo, Short, episódio longo, roteiro ou machinima do canal:

1. Leia `docs/EDITORIAL.md`, `docs/STUDIO.md`, `docs/BIBLIA-VISUAL.md` e `docs/PRODUCAO-STUDIO.md`.
2. Produza a cena no Supremo Studio (`npm run studio`, `http://127.0.0.1:5174/studio.html`).
3. Episódios novos entram em `public/studio/episodes/` no contrato `supremo-studio/episode-v1`. Valide com `node scripts/validar-episodio.mjs <arquivo>` e confira a retenção com `node scripts/conferir-episodio.mjs <arquivo>`. Sons da biblioteca: `node scripts/buscar-sfx.mjs "ação"`.
4. Use só o elenco, os veículos e os cenários do catálogo. Pessoas e instituições reais ficam de fora das falas.
5. A oficina de vídeos inteira está em `oficina/`, com a cidade, os interiores, a frota e o elenco do jogo como palco. Para vídeo com boneco, peças, ferramentas, bichos ou obra dentro do jogo, use a oficina: leia `docs/OFICINA.md` e siga `oficina/AGENTS.md`. Para diálogo entre personagens em JSON, use o Studio. Não use a cópia antiga `../oficina-3d`.
6. Não publique e não feche issues sem pedido explícito. Revisão humana vem antes de qualquer postagem.

O Studio é local e isolado do modo jogável. Saves, multiplayer e o build público do jogo não entram na produção dos vídeos.
