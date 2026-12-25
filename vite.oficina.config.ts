import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import { LUGARES } from './src/oficina/lugares';

// Empacota src/oficina (cidade, frota e elenco) para as cenas da oficina. Uso: npm run oficina:jogo.
const saida = resolve(import.meta.dirname, 'oficina/jogo');

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [{
    name: 'modelos-do-elenco',
    closeBundle() {
      mkdirSync(resolve(saida, 'modelos'), { recursive: true });
      // O gerador de cenas (oficina/ferramentas/novo_video.py) lê os nomes daqui.
      writeFileSync(resolve(saida, 'lugares.json'), JSON.stringify(LUGARES, null, 1));
      cpSync(resolve(import.meta.dirname, 'public/models/characters'), resolve(saida, 'modelos'), { recursive: true });
    },
  }],
  build: {
    target: 'es2022',
    outDir: saida,
    emptyOutDir: false,
    lib: { entry: resolve(import.meta.dirname, 'src/oficina/index.ts'), formats: ['es'], fileName: () => 'jogo.js' },
    // O three é o do kit (importmap do Estúdio): duas cópias quebrariam os materiais.
    rolldownOptions: { external: ['three'] },
  },
});
