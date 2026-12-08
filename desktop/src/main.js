const { app, BrowserWindow, Menu, ipcMain, dialog, protocol, net, session, shell, desktopCapturer } = require('electron');
const path = require('path');
const fs = require('fs/promises');
const os = require('os');
const fsSync = require('fs');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
function logErr(e) { try { fsSync.appendFileSync(path.join(app.getPath('userData'), 'error.log'), new Date().toISOString() + ' ' + (e && e.stack || e) + '\n'); } catch (x) {} }
process.on('uncaughtException', e => { logErr(e); if (!readyShown && splash && !splash.isDestroyed()) splashFail(String(e && e.message || e)); else if (win && !win.isDestroyed() && !win.webContents.isDestroyed()) win.webContents.send('app-error', String(e && e.message || e)); else try { dialog.showErrorBox('Thunder Dome hit a problem', String(e && e.stack || e)); } catch (x) {} });

const APP_DIR = path.join(__dirname, 'app');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

let win = null, splash = null, dirty = false, pendingOpen = [], forceClose = false, readyShown = false, failT = null;
const esc = v => JSON.stringify(String(v));
function splashStatus(t, p) { if (splash && !splash.isDestroyed()) splash.webContents.executeJavaScript('setStatus(' + esc(t) + ',' + (p == null ? 'null' : p) + ')').catch(() => {}); }
function splashFail(t) { logErr(t); if (splash && !splash.isDestroyed()) { splash.show(); splash.webContents.executeJavaScript('fail(' + esc(t) + ')').catch(() => {}); } else if (win && !win.isDestroyed()) win.show(); }
function finishSplash() { if (readyShown) return; readyShown = true; clearTimeout(failT); splashStatus('Ready', 100); setTimeout(() => { if (win && !win.isDestroyed()) { win.show(); win.focus(); } if (splash && !splash.isDestroyed()) splash.destroy(); splash = null; }, Math.max(260, 1600 - (Date.now() - splashT0))); }
let splashT0 = Date.now();
function createSplash() {
  splashT0 = Date.now();
  splash = new BrowserWindow({ width: 520, height: 320, frame: false, resizable: false, maximizable: false, fullscreenable: false, center: true, show: true, backgroundColor: '#12161d', title: 'Thunder Dome', icon: path.join(__dirname, 'icon.png'), webPreferences: { sandbox: true, contextIsolation: true } });
  splash.loadFile(path.join(__dirname, 'splash.html'), { query: { v: app.getVersion() } });
  splash.webContents.once('did-finish-load', () => splashStatus('Starting', 10));
  splash.webContents.on('will-navigate', (e, url) => { e.preventDefault();
    if (url === 'td://quit') { forceClose = true; app.quit(); }
    else if (url === 'td://log') { const f = path.join(app.getPath('userData'), 'error.log'); try { if (!fsSync.existsSync(f)) fsSync.writeFileSync(f, ''); } catch (x) {} shell.openPath(f); }
    else if (url === 'td://retry') { splash.loadFile(path.join(__dirname, 'splash.html'), { query: { v: app.getVersion() } }); readyShown = false; armFail(); if (win && !win.isDestroyed()) win.reload(); else createWindow(); } });
  splash.on('closed', () => { splash = null; if (!readyShown && (!win || !win.isVisible())) app.quit(); });
}
function armFail() { clearTimeout(failT); failT = setTimeout(() => { if (!readyShown) splashFail('The studio took too long to load. Check the error log, then try again.'); }, 30000); }
const expand = p => { p = String(p || ''); if (p === '~') return os.homedir(); if (p.startsWith('~/') || p.startsWith('~\\')) return path.join(os.homedir(), p.slice(2)); return path.isAbsolute(p) ? p : path.join(os.homedir(), p); };
const projectArg = argv => argv.slice(1).find(a => /\.(tdome|json)$/i.test(a) && !a.startsWith('-'));

if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', (e, argv) => { const f = projectArg(argv); if (splash && !splash.isDestroyed() && !readyShown) { splash.show(); splash.focus(); } else if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); if (f) win.webContents.send('open-path', path.resolve(f)); } });
app.on('open-file', (e, f) => { e.preventDefault(); if (win && win.webContents && !win.webContents.isLoading()) win.webContents.send('open-path', f); else pendingOpen.push(f); });

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1000, minHeight: 640, title: 'Thunder Dome', backgroundColor: '#12161d', show: false,
    icon: path.join(__dirname, 'icon.png'),
    ...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 14, y: 15 } } : { titleBarStyle: 'hidden', titleBarOverlay: { color: '#1a1f28', symbolColor: '#e6e9ef', height: 46 } }),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, spellcheck: true }
  });
  win.webContents.on('did-start-loading', () => splashStatus('Loading the studio', 30));
  win.webContents.on('dom-ready', () => splashStatus('Loading the 3D engine, fonts and models', 70));
  win.webContents.on('did-finish-load', () => { splashStatus('Almost ready', 92); setTimeout(finishSplash, 1500); });
  win.once('ready-to-show', finishSplash);
  win.webContents.on('did-fail-load', (e, code, desc, url) => { if (code === -3) return; splashFail('Could not load the studio (' + desc + ', code ' + code + ').'); });
  win.webContents.on('render-process-gone', (e, d) => { splashFail('The studio stopped unexpectedly (' + (d && d.reason) + ').'); });
  armFail();
  win.loadURL('app://td/index.html');
  win.webContents.on('did-finish-load', () => { const f = projectArg(process.argv); if (f) pendingOpen.push(path.resolve(f)); pendingOpen.splice(0).forEach(p => win.webContents.send('open-path', p)); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
  win.on('close', e => {
    if (!dirty || forceClose) return;
    e.preventDefault();
    const wc = win.webContents, stuck = askingClose && Date.now() - askingClose > 4000;
    if (!stuck && wc && !wc.isDestroyed() && !wc.isCrashed()) { askingClose = askingClose || Date.now(); wc.send('confirm-close'); return; }
    const r = dialog.showMessageBoxSync(win, { type: 'warning', buttons: ['Cancel', 'Quit without saving'], defaultId: 0, cancelId: 0, message: 'You have unsaved changes.', detail: 'Quit and lose the changes since your last save?' });
    askingClose = 0; if (r === 1) { forceClose = true; win.close(); }
  });
}

app.whenReady().then(() => {
  protocol.handle('app', req => {
    const u = new URL(req.url); let rel = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.normalize(path.join(APP_DIR, rel));
    if (!file.startsWith(APP_DIR)) return new Response('Not found', { status: 404 });
    return fs.readFile(file).then(buf => new Response(buf, { headers: { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' } })).catch(err => { logErr(err); return new Response('Not found', { status: 404 }); });
  });
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(['local-fonts', 'clipboard-sanitized-write', 'fullscreen', 'pointerLock'].includes(perm)));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => ['local-fonts', 'clipboard-sanitized-write', 'fullscreen', 'pointerLock'].includes(perm));
  session.defaultSession.setDisplayMediaRequestHandler((req, cb) => { desktopCapturer.getSources({ types: ['screen'] }).then(src => cb(src.length ? { video: src[0] } : {})).catch(() => cb({})); }, { useSystemPicker: true });
  Menu.setApplicationMenu(Menu.buildFromTemplate(baseMenu([])));
  createSplash();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

function baseMenu(pageMenus) {
  const mac = process.platform === 'darwin';
  return [
    ...(mac ? [{ role: 'appMenu' }] : []),
    ...pageMenus,
    { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { role: 'windowMenu' }
  ];
}

ipcMain.handle('set-menu', (e, tpl) => {
  const wire = items => (items || []).filter(i => !i.role || ['editMenu'].indexOf(i.role) < 0).map(i => {
    const o = { label: i.label, type: i.type, accelerator: i.accelerator, enabled: i.enabled, role: i.role };
    Object.keys(o).forEach(k => o[k] === undefined && delete o[k]);
    if (i.submenu) o.submenu = wire(i.submenu);
    if (i.cbid != null) o.click = () => win && win.webContents.send('menu-click', i.cbid);
    return o;
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate(baseMenu(wire(tpl))));
});
let askingClose = 0;
ipcMain.handle('close-ack', () => { askingClose = 0; });
ipcMain.handle('close-answer', (e, ok) => { askingClose = 0; if (ok && win && !win.isDestroyed()) { forceClose = true; win.close(); } });
ipcMain.handle('set-dirty', (e, d) => { dirty = !!d; if (win) win.setDocumentEdited && win.setDocumentEdited(dirty); });
ipcMain.handle('fs', async (e, op, a, b, c) => {
  try {
    switch (op) {
      case 'readFile': return { ok: await fs.readFile(expand(a), b || 'utf8') };
      case 'writeFile': { const p = expand(a); await fs.mkdir(path.dirname(p), { recursive: true }); await fs.writeFile(p, b, c || 'utf8'); return { ok: true }; }
      case 'readdir': return { ok: (await fs.readdir(expand(a), { withFileTypes: true })).map(d => ({ name: d.name, isFile: d.isFile(), isDirectory: d.isDirectory(), isSymbolicLink: d.isSymbolicLink() })) };
      case 'exists': try { await fs.access(expand(a)); return { ok: true }; } catch (x) { return { ok: false }; }
      case 'mkdir': await fs.mkdir(expand(a), b || {}); return { ok: true };
      case 'realpath': return { ok: await fs.realpath(expand(a)) };
      case 'stat': { const s = await fs.stat(expand(a)); return { ok: { size: s.size, mtimeMs: s.mtimeMs, isFile: s.isFile(), isDirectory: s.isDirectory() } }; }
    }
    return { err: 'EINVAL: unknown operation' };
  } catch (x) { return { err: (x.code || 'EIO') + ': ' + x.message }; }
});
ipcMain.handle('file-dialog', async (e, mode, suggest, current) => {
  const docs = path.join(app.getPath('documents'), 'Thunder Dome');
  try { await fs.mkdir(docs, { recursive: true }); } catch (x) {}
  const start = current ? path.dirname(current) : docs;
  const filters = [{ name: 'Thunder Dome project', extensions: ['tdome'] }, { name: 'All files', extensions: ['*'] }];
  if (mode === 'open') { const r = await dialog.showOpenDialog(win, { title: 'Open project', defaultPath: start, properties: ['openFile'], filters: [{ name: 'Thunder Dome project', extensions: ['tdome', 'json'] }] }); return r.canceled ? null : r.filePaths[0]; }
  let name = suggest || 'Untitled.tdome'; if (!/\.(tdome|json)$/i.test(name)) name += '.tdome';
  const r = await dialog.showSaveDialog(win, { title: 'Save project', defaultPath: path.join(start, name), filters });
  if (r.canceled || !r.filePath) return null; return /\.(tdome|json)$/i.test(r.filePath) ? r.filePath : r.filePath + '.tdome';
});
ipcMain.handle('save-export', async (e, filename, bytes) => {
  const r = await dialog.showSaveDialog(win, { title: 'Export', defaultPath: path.join(app.getPath('documents'), filename) });
  if (r.canceled || !r.filePath) return { declined: true };
  await fs.writeFile(r.filePath, Buffer.from(bytes)); shell.showItemInFolder(r.filePath); return { ok: r.filePath };
});
ipcMain.handle('platform', () => process.platform);
