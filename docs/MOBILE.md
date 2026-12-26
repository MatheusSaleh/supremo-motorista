# Celular, tablet e lojas de apps

O jogo roda no navegador do celular (Safari no iOS, Chrome no Android) e está preparado para virar
app da App Store e da Play Store sem mudar o código do jogo.

## O que já existe

| Peça | Onde |
|---|---|
| Detecção de plataforma (iOS, Android, PWA instalado, app nativo Capacitor) | `src/core/platform.ts` |
| Bloqueio de zoom/pinça/rolagem elástica, aviso de girar o aparelho | `src/core/mobileShell.ts` |
| Joystick analógico flutuante, botões em arco, câmera por arraste, tela cheia | `src/hud/TouchControls.ts` |
| Layout de toque, áreas seguras (notch), menus compactos em telas baixas | `src/style.css` (bloco "Celular / toque") |
| Gráficos padrão no celular: Baixa com resolução 100% | `src/core/Settings.ts` |
| Áudio liberado no primeiro toque (regras do iOS) | `src/audio/AudioSystem.ts` |
| Progresso salvo ao ir para segundo plano; recarga se o sistema tirar o WebGL | `src/core/Game.ts` |
| Manifesto PWA e ícones | `public/manifest.webmanifest`, `public/icons/` |

## Testar no celular durante o desenvolvimento

```sh
npm run dev:lan     # abre na rede local; acesse http://IP-DO-PC:5173 no celular
```

No toque o painel de debug (lil-gui) fica desligado; use `?devtools` na URL para ligá-lo.
`?debug` expõe `window.game` no console (Safari: Ajustes → Safari → Avançado → Web Inspector, e
inspecione pelo Safari do Mac).

## Tela cheia

- **Android / iPad**: o primeiro botão tocado pede tela cheia e trava na horizontal; há também o botão ⛶.
- **iPhone**: o Safari não tem API de tela cheia. Pelo navegador há sempre a barra; instalando pela
  opção Compartilhar → "Adicionar à Tela de Início", o jogo abre sem barras (o manifesto pede `fullscreen`).
  No app nativo (abaixo) é tela cheia de verdade.

O `start_url` do manifesto é `./index.html`, não `./`: `/jogo/` (com barra) dava 404 em
`supremo-motorista.vercel.app` e, no domínio principal, redireciona para `/jogo`, que fica fora do
`scope` e abriria com a barra do Safari.

## Publicar nas lojas (Capacitor)

O `capacitor.config.json` já está na raiz e aponta para `dist/` (o build usa caminhos relativos, então
funciona dentro do app). Quando for publicar:

```sh
npm i @capacitor/core
npm i -D @capacitor/cli @capacitor/ios @capacitor/android
npm run build
npx cap add android        # cria android/ (abre no Android Studio)
npx cap add ios            # cria ios/ (precisa de Mac com Xcode)
npx cap sync               # copia o dist/ para os projetos nativos; rode após cada build
```

Ajustes nos projetos nativos:

- **Orientação**: só paisagem. iOS: em Xcode → General → Device Orientation, deixe Landscape Left/Right.
  Android: `android:screenOrientation="sensorLandscape"` na `<activity>` do `AndroidManifest.xml`.
- **Ícones e splash**: `npx @capacitor/assets generate` a partir de `build/icon.png`.
- **Barra de status** escondida: plugin `@capacitor/status-bar` (`StatusBar.hide()`), ou no iOS
  `UIStatusBarHidden = YES` no `Info.plist`.
- **Áudio com a chave do silencioso**: o WKWebView respeita a chave do iPhone (como a maioria dos jogos).

Alternativa só para a Play Store: Trusted Web Activity (Bubblewrap) apontando para a versão web; exige
o site em HTTPS com `/.well-known/assetlinks.json`.

## Limitações conhecidas

- **Memória no iOS**: o Safari fecha a aba quando a página passa do limite (a cidade é grande). Por isso
  o padrão no celular é Baixa (sem sombras, menos tráfego, carros leves). Se o jogo recarregar sozinho
  num aparelho antigo, reduza a distância de desenho no menu de pausa.
- **Sons .ogg no Safari**: 48 efeitos estão em Ogg Vorbis, que versões mais antigas do Safari não
  decodificam. Nesse caso o jogo roda sem esses sons (a falha é tratada). Se faltar som num iPhone,
  converter esses arquivos para `.m4a`/`.mp3` resolve em qualquer versão.
