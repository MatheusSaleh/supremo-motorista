import { resolve } from 'node:path';
import { defineConfig, normalizePath } from 'vite';

export default defineConfig(({ command, mode, isPreview }) => {
  const studio = command === 'serve' && mode === 'studio' && !isPreview;
  const studioDirectory = normalizePath(resolve(import.meta.dirname, 'src/studio'));
  const studioPage = normalizePath(resolve(import.meta.dirname, 'studio.html'));

  return {
    // Caminhos relativos: o mesmo build roda na raiz (desktop, app://game/) e em subpastas (itch.io).
    base: './',
    appType: studio ? 'mpa' : 'spa',
    cacheDir: studio ? 'node_modules/.vite-studio' : undefined,
    optimizeDeps: { entries: studio ? ['studio.html'] : ['index.html', 'vitrine.html'] },
    server: {
      open: studio ? '/studio.html' : false,
      ...(studio && {
        host: '127.0.0.1',
        port: 5174,
        strictPort: true,
        cors: false,
        headers: {
          'Content-Security-Policy': [
            "default-src 'self'",
            "script-src 'self' 'wasm-unsafe-eval'",
            "connect-src 'self' blob:",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob:",
            "media-src 'self' blob:",
            "worker-src 'self' blob:",
            "object-src 'none'",
            "base-uri 'none'",
            "frame-ancestors 'none'",
          ].join('; '),
        },
      }),
    },
    plugins: [{
      name: 'supremo-studio-entry',
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          const path = new URL(request.url ?? '/', 'http://localhost').pathname;
          if (studio && path === '/') {
            response.writeHead(302, { Location: '/studio.html' }).end();
          } else if ((!studio && path === '/studio.html')
            || (studio && path.endsWith('.html') && path !== '/studio.html')) {
            response.writeHead(404).end();
          } else {
            next();
          }
        });
      },
      transform(_code, id) {
        const path = id.split('?')[0];
        if (!studio && (path === studioPage || path.startsWith(studioDirectory + '/'))) {
          this.error('Supremo Studio está disponível via npm run studio.');
        }
      },
    }],
    build: {
      target: 'es2022',
      // O Rapier embute o wasm em base64 num único módulo (~4,3 MB, 1,7 MB gzip); não há como dividi-lo.
      chunkSizeWarningLimit: 4500,
      rolldownOptions: {
        // Duas páginas: o jogo e a vitrine (cena ao vivo do topo do portfólio, src/vitrine).
        input: { main: resolve(import.meta.dirname, 'index.html'), vitrine: resolve(import.meta.dirname, 'vitrine.html') },
        output: {
          // Separa bibliotecas grandes em arquivos próprios: download paralelo e cache entre versões do jogo.
          codeSplitting: {
            groups: [
              { name: (id: string) => (id.includes('@dimforge/rapier3d') ? 'rapier' : null) },
              { name: (id: string) => (/node_modules[\\/]three[\\/]/.test(id) ? 'three' : null) },
            ],
          },
        },
      },
    },
  };
});
