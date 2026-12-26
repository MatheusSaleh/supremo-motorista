import { spawn } from 'node:child_process';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { defineConfig, normalizePath, type Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';

async function convertStudioMp4(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > 250 * 1024 * 1024) {
      response.writeHead(413).end();
      return;
    }
    chunks.push(buffer);
  }
  const folder = await mkdtemp(join(tmpdir(), 'supremo-studio-'));
  const input = join(folder, 'corte.webm');
  const output = join(folder, 'corte.mp4');
  try {
    await writeFile(input, Buffer.concat(chunks));
    await runFfmpeg(input, output);
    const mp4 = await readFile(output);
    response.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': mp4.length }).end(mp4);
  } catch (error) {
    response.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' }).end(error instanceof Error ? error.message : 'FFmpeg indisponível.');
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

function ffmpegCommand(): string {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  const local = process.env.LOCALAPPDATA ?? '';
  const linked = join(local, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe');
  if (existsSync(linked)) return linked;
  const packages = join(local, 'Microsoft', 'WinGet', 'Packages');
  if (existsSync(packages)) {
    for (const name of readdirSync(packages)) {
      if (!name.startsWith('Gyan.FFmpeg')) continue;
      const root = join(packages, name);
      for (const build of readdirSync(root)) {
        const candidate = join(root, build, 'bin', 'ffmpeg.exe');
        if (existsSync(candidate)) return candidate;
      }
    }
  }
  return 'ffmpeg';
}

function runFfmpeg(input: string, output: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const command = ffmpegCommand();
    const child = spawn(command, ['-y', '-i', input, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart', output], {
      windowsHide: true,
      env: {
        ...process.env,
        PATH: `${process.env.PATH ?? ''};${join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'WinGet', 'Links')}`,
      },
    });
    let stderr = '';
    child.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString(); });
    child.on('error', () => reject(new Error('FFmpeg não está instalado neste computador.')));
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr.trim().split('\n').at(-1) || 'A conversão para MP4 falhou.'));
    });
  });
}

/**
 * O jogo é sempre online: `npm run dev` sobe também o servidor do multiplayer (server/), se a porta 8787
 * estiver livre. Com VITE_MP_URL (outro servidor), não faz nada.
 */
function localOnlineServer(): Plugin {
  return {
    name: 'supremo-servidor-online',
    apply: 'serve',
    configureServer(server) {
      if (process.env.VITE_MP_URL) return;
      const log = server.config.logger;
      const folder = resolve(import.meta.dirname, 'server');
      const probe = connect({ port: 8787, host: '127.0.0.1' });
      probe.once('connect', () => probe.destroy()); // já há um servidor rodando
      probe.once('error', () => {
        if (!existsSync(join(folder, 'node_modules', 'ws'))) {
          log.warn('Servidor online não instalado; sem ele o jogo não passa da tela de conexão. Rode: npm --prefix server install');
          return;
        }
        const child = spawn(process.execPath, [join(folder, 'index.ts')], { stdio: 'inherit', windowsHide: true, env: { ...process.env, PORT: '8787' } });
        const stop = () => child.kill();
        server.httpServer?.once('close', stop);
        process.once('exit', stop);
      });
    },
  };
}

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
    plugins: [!studio && !isPreview && localOnlineServer(), {
      name: 'supremo-studio-entry',
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          const path = new URL(request.url ?? '/', 'http://localhost').pathname;
          if (studio && path === '/') {
            response.writeHead(302, { Location: '/studio.html' }).end();
          } else if (studio && path === '/__studio/export-mp4' && request.method === 'POST') {
            void convertStudioMp4(request, response);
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
      closeBundle() {
        if (command !== 'build' || studio) return;
        const out = resolve(import.meta.dirname, 'dist');
        rmSync(join(out, 'studio'), { recursive: true, force: true });
        rmSync(join(out, 'audio', 'studio'), { recursive: true, force: true });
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
