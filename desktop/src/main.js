const { app, BrowserWindow, Menu, dialog, net, protocol, screen, session, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const { pathToFileURL } = require('url');
const { audioHeaders, cacheFile, isRecitationUrl, parseByteRange } = require('./audio-cache');
const { menuTemplate } = require('./menu');
const {
  APP_SCHEME,
  DESKTOP_PARTITION,
  START_URL,
  classifyShellPath,
  isAppNavigation,
} = require('./shell-path');
const { parseWindowState, sanitizeWindowState } = require('./window-state');

/**
 * Accélération matérielle laissée active (le défaut Electron). Ces interrupteurs
 * gardent le défilement du Coran et les transitions sur le GPU, y compris sur
 * les Mac Intel où Chromium peut sinon retomber sur le rendu logiciel.
 * L'accélération matérielle reste allumée.
 */
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-accelerated-2d-canvas');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('enable-features', 'CanvasOopRasterization');

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
      codeCache: true,
    },
  },
]);

let mainWindow = null;

function distDir() {
  if (app.isPackaged) return path.join(process.resourcesPath, 'dist');
  return path.resolve(__dirname, '..', '..', 'dist');
}

function stateFile() {
  return path.join(app.getPath('userData'), 'window-state.json');
}

function loadState() {
  try {
    return parseWindowState(fs.readFileSync(stateFile(), 'utf8'));
  } catch {
    return null;
  }
}

function saveState(win) {
  if (!win || win.isDestroyed()) return;
  const bounds = win.getNormalBounds();
  const payload = {
    ...bounds,
    isMaximized: win.isMaximized(),
    isFullScreen: win.isFullScreen(),
  };
  try {
    fs.mkdirSync(path.dirname(stateFile()), { recursive: true });
    fs.writeFileSync(stateFile(), JSON.stringify(payload));
  } catch (error) {
    console.warn('Fenêtre non mémorisée', error);
  }
}

function serveFile(file) {
  return net.fetch(pathToFileURL(file).href, { bypassCustomProtocolHandlers: true });
}

/** Récitations déjà lues ou téléchargées. À part de window-state.json et des clés @zikru/. */
function audioCacheDir() {
  return path.join(app.getPath('userData'), 'quran-audio');
}

const audioWrites = new Map();

function writeRecitation(body, file) {
  const job = (async () => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.part`;
    const out = fs.createWriteStream(tmp);
    const reader = body.getReader();
    let bytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (!out.write(Buffer.from(value))) await new Promise((resolve) => out.once('drain', resolve));
      }
      await new Promise((resolve, reject) => out.end((error) => (error ? reject(error) : resolve())));
      if (bytes < 512) {
        fs.rmSync(tmp, { force: true });
        return;
      }
      fs.renameSync(tmp, file);
    } catch (error) {
      out.destroy();
      fs.rmSync(tmp, { force: true });
      console.warn('Cache audio non écrit', error);
    }
  })();
  return job;
}

/** Un seul téléchargement : le lecteur reçoit le flux, le disque garde la même copie. */
function streamAndCache(url, file) {
  if (audioWrites.has(url)) return null;
  const job = (async () => {
    const upstream = await net.fetch(url, { bypassCustomProtocolHandlers: true });
    if (!upstream.ok || !upstream.body) return upstream;
    const [forClient, forDisk] = upstream.body.tee();
    void writeRecitation(forDisk, file).finally(() => audioWrites.delete(url));
    const headers = new Headers(upstream.headers);
    if (!headers.get('access-control-allow-origin')) headers.set('Access-Control-Allow-Origin', '*');
    headers.set('Accept-Ranges', 'bytes');
    return new Response(forClient, { status: upstream.status, headers });
  })();
  audioWrites.set(url, job);
  return job;
}

function ensureRecitationCached(url, file) {
  if (fs.existsSync(file) || audioWrites.has(url)) return audioWrites.get(url);
  const job = net.fetch(url, { bypassCustomProtocolHandlers: true }).then((upstream) => {
    if (!upstream.ok || !upstream.body) return;
    return writeRecitation(upstream.body, file);
  }).catch((error) => {
    console.warn('Cache audio ignoré', error);
  }).finally(() => audioWrites.delete(url));
  audioWrites.set(url, job);
  return job;
}

/** Fichier local, avec plage : le lecteur démarre sans attendre le fichier entier. */
function serveCachedRecitation(file, request) {
  const size = fs.statSync(file).size;
  if (size < 512) return null;
  const range = parseByteRange(request.headers.get('range'), size);
  const described = audioHeaders(size, range);
  if (request.method === 'HEAD' || described.status === 416) {
    return new Response(null, { status: described.status, headers: described.headers });
  }
  const stream = fs.createReadStream(file, { start: described.start, end: described.end });
  return new Response(Readable.toWeb(stream), { status: described.status, headers: described.headers });
}

/**
 * https de la partition du bureau. Seules les récitations EveryAyah / Islamic Network
 * sont servies depuis le disque. Tout le reste (Supabase, API) part tel quel.
 * La lecture en cours n'attend pas l'écriture du cache : le réseau est renvoyé tout de suite.
 */
function handleHttps(request) {
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return net.fetch(request, { bypassCustomProtocolHandlers: true });
  }
  if ((request.method !== 'GET' && request.method !== 'HEAD') || !isRecitationUrl(url)) {
    return net.fetch(request, { bypassCustomProtocolHandlers: true });
  }
  try {
    const file = cacheFile(audioCacheDir(), url.href);
    if (fs.existsSync(file)) {
      const cached = serveCachedRecitation(file, request);
      if (cached) return cached;
      fs.rmSync(file, { force: true });
    }
    const range = request.headers.get('range');
    const whole = request.method === 'GET' && (!range || /^bytes=0-$/i.test(range.trim()));
    if (whole) {
      const streamed = streamAndCache(url.href, file);
      if (streamed) return streamed;
    } else if (request.method === 'GET') {
      ensureRecitationCached(url.href, file);
    }
  } catch (error) {
    console.warn('Cache audio ignoré', error);
  }
  return net.fetch(request, { bypassCustomProtocolHandlers: true });
}

function handleRequest(request) {
  try {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Méthode refusée', { status: 405 });
    }
    let url;
    try {
      url = new URL(request.url);
    } catch {
      return new Response('Requête invalide', { status: 400 });
    }
    const dist = distDir();
    const classified = classifyShellPath(dist, url.pathname);
    if (classified.status !== 200) {
      return new Response('Introuvable', { status: classified.status });
    }
    let file = classified.file;
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      if (!classified.spa) return new Response('Introuvable', { status: 404 });
      file = path.join(dist, 'index.html');
    }
    const root = path.resolve(dist);
    const resolved = path.resolve(file);
    const relativePath = path.relative(root, resolved);
    if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
      return new Response('Interdit', { status: 403 });
    }
    if (!fs.existsSync(resolved)) return new Response('Export web absent', { status: 404 });
    return serveFile(resolved).catch((error) => {
      console.error('Lecture impossible', error);
      return new Response('Lecture impossible', { status: 500 });
    });
  } catch (error) {
    console.warn(error);
    return new Response('Lecture impossible', { status: 500 });
  }
}

function handoffExternal(url) {
  if (/^(https?:|mailto:|file:)/i.test(url)) {
    shell.openExternal(url).catch(() => {});
    return true;
  }
  return false;
}

const RENDERER = {
  contextIsolation: true,
  nodeIntegration: false,
  nodeIntegrationInWorker: false,
  nodeIntegrationInSubFrames: false,
  // Contexte isolé, pas de Node dans la page, bac à sable du renderer.
  // Le schéma zikru est privilégié (standard et secure) : localStorage reste disponible.
  sandbox: true,
  webSecurity: true,
  allowRunningInsecureContent: false,
  // La récitation et le défilement ne doivent pas être ralentis quand la
  // fenêtre passe un instant derrière une autre.
  backgroundThrottling: false,
  webviewTag: false,
};

function createWindow() {
  const dist = distDir();
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    dialog.showErrorBox(
      'Export web absent',
      'dist/index.html est introuvable. Depuis la racine du dépôt : npm run build:web',
    );
    app.quit();
    return;
  }
  const area = screen.getPrimaryDisplay().workArea;
  const state = sanitizeWindowState(loadState(), area);
  const win = new BrowserWindow({
    width: state.width,
    height: state.height,
    minWidth: state.minWidth,
    minHeight: state.minHeight,
    x: state.x,
    y: state.y,
    show: false,
    title: 'Zikru',
    backgroundColor: '#0E1A17',
    autoHideMenuBar: false,
    webPreferences: {
      ...RENDERER,
      partition: DESKTOP_PARTITION,
    },
  });
  mainWindow = win;
  const persist = () => saveState(win);
  win.on('resize', persist);
  win.on('move', persist);
  win.on('close', persist);
  win.once('ready-to-show', () => {
    if (state.isFullScreen) win.setFullScreen(true);
    else if (state.isMaximized) win.maximize();
    win.show();
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url === 'about:blank' || url === '') {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 900,
          height: 1100,
          title: 'Zikru',
          autoHideMenuBar: false,
          webPreferences: { ...RENDERER },
        },
      };
    }
    handoffExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (isAppNavigation(url)) return;
    event.preventDefault();
    handoffExternal(url);
  });
  win.webContents.on('did-fail-load', (_event, code, description, url) => {
    console.error('Chargement impossible', code, description, url);
  });
  if (process.env.ZIKRU_DESKTOP_SMOKE === '1') attachSmoke(win);
  win.loadURL(START_URL).catch((error) => {
    console.error('Ouverture impossible', error);
  });
}

/** Vérification locale : persistance, texte arabe, worker. Inactif sans la variable. */
function attachSmoke(win) {
  const out = process.env.ZIKRU_DESKTOP_SMOKE_OUT;
  const logs = [];
  win.webContents.on('console-message', (_event, level, message) => {
    if (logs.length < 40) logs.push({ level, message: String(message).slice(0, 300) });
  });
  let phase = 0;
  win.webContents.on('did-finish-load', () => {
    phase += 1;
    const run = async () => {
      if (phase === 1) {
        await win.webContents.executeJavaScript(
          "localStorage.setItem('@zikru/smoke-keep', JSON.stringify({n:99,ar:'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ'}));",
        );
        win.webContents.reload();
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 4000));
      const report = await win.webContents.executeJavaScript(`(async () => {
        let sw = null;
        try {
          const reg = await Promise.race([
            navigator.serviceWorker.ready,
            new Promise((_, reject) => setTimeout(() => reject(new Error('sw-timeout')), 1500)),
          ]);
          sw = {
            scope: reg.scope,
            script: reg.active && reg.active.scriptURL,
            state: reg.active && reg.active.state,
            controller: !!(navigator.serviceWorker.controller),
          };
        } catch (error) {
          sw = { error: String(error && error.message || error), controller: !!(navigator.serviceWorker && navigator.serviceWorker.controller) };
        }
        const raw = localStorage.getItem('@zikru/smoke-keep');
        const names = ['Amiri', 'Amiri Quran'];
        const fonts = names.map((name) => {
          try { return { name, ready: document.fonts.check('20px "' + name + '"') }; }
          catch (error) { return { name, error: String(error) }; }
        });
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
        const text = (document.body && document.body.innerText || '').replace(/\\s+/g, ' ').slice(0, 500);
        return {
          href: location.href,
          protocol: location.protocol,
          secure: window.isSecureContext,
          raw,
          dir: document.documentElement.dir,
          lang: document.documentElement.lang,
          sw,
          fonts,
          gpu: gl ? String(gl.getParameter(gl.RENDERER)) : null,
          hasArabic: /[\\u0600-\\u06FF]/.test(text),
          text,
          rtl: getComputedStyle(document.documentElement).direction,
          audio: await (async () => {
            const src = 'https://everyayah.com/data/Alafasy_128kbps/001001.mp3';
            try {
              const res = await fetch(src);
              const buf = await res.arrayBuffer();
              const again = await fetch(src, { headers: { Range: 'bytes=0-99' } });
              const slice = await again.arrayBuffer();
              return {
                status: res.status,
                type: res.headers.get('content-type'),
                bytes: buf.byteLength,
                cors: res.headers.get('access-control-allow-origin'),
                range: again.status,
                rangeLen: slice.byteLength,
              };
            } catch (error) {
              return { error: String(error && error.message || error) };
            }
          })(),
        };
      })()`);
      report.logs = logs;
      if (out) fs.writeFileSync(out, JSON.stringify(report, null, 2));
      console.log('SMOKE', JSON.stringify(report));
      const kept = report && typeof report.raw === 'string' && report.raw.includes('"n":99');
      const home = report && typeof report.href === 'string' && report.href.startsWith('zikru://app/zikru/');
      const audio = report && report.audio;
      const audioOk = audio && audio.bytes > 512 && (audio.range === 206 || audio.range === 200) && audio.rangeLen > 0;
      if (!audioOk) console.error('AUDIO', audio);
      app.exit(kept && home && audioOk ? 0 : 2);
    };
    run().catch((error) => {
      console.error(error);
      app.exit(1);
    });
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });
  app.whenReady().then(() => {
    app.setAboutPanelOptions({
      applicationName: 'Zikru',
      applicationVersion: app.getVersion(),
      copyright: 'Zikru',
      website: 'https://mohamadalhabib92.github.io/zikru/',
    });
    // La fenêtre utilise une partition dédiée : les handlers doivent y être enregistrés,
    // pas seulement sur la session par défaut.
    const desktopSession = session.fromPartition(DESKTOP_PARTITION);
    desktopSession.protocol.handle('https', handleHttps);
    desktopSession.protocol.handle(APP_SCHEME, handleRequest);
    Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate()));
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
