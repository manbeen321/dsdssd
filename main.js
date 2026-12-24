const { app, BrowserWindow, BrowserView, ipcMain, globalShortcut, Tray, Menu, screen, session, nativeImage } = require('electron');
const path = require('path');
const { loadModels } = require('./engine/modelCatalog');
const { VisionBrain } = require('./engine/geminiBrain');
const { WinBridge } = require('./engine/winBridge');
const { AutoScroll } = require('./engine/autoScroll');
const { GoogleApi } = require('./engine/googleApi');

let capsule, overlay, tray, brain, bridge, autoScroll, google;
const state = { config: {}, elements: [], lastObservation: null, taskRunning: false };
const configPath = () => path.join(app.getPath('userData'), 'config.json');
function readConfig() { try { return JSON.parse(require('fs').readFileSync(configPath(), 'utf8')); } catch { return { provider: 'gemini', apiKey: '', baseUrl: 'https://api.openai.com/v1', visionModel: '', liveModel: '', fallback: true, approvals: true, showMarks: true, cursor: true }; } }
function writeConfig(c) { require('fs').mkdirSync(path.dirname(configPath()), { recursive: true }); require('fs').writeFileSync(configPath(), JSON.stringify(c, null, 2)); state.config = c; }
function send(channel, payload) { if (capsule && !capsule.isDestroyed()) capsule.webContents.send(channel, payload); }
function createCapsule() {
  capsule = new BrowserWindow({ width: 560, height: 150, x: Math.max(0, Math.round((screen.getPrimaryDisplay().workAreaSize.width - 560) / 2)), y: screen.getPrimaryDisplay().workAreaSize.height - 210, frame: false, transparent: true, alwaysOnTop: true, resizable: false, skipTaskbar: true, webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: false } });
  capsule.setContentProtection(true); capsule.loadFile(path.join(__dirname, 'ui/capsule.html'));
  capsule.on('closed', () => { capsule = null; });
}
function createOverlay() {
  const d = screen.getPrimaryDisplay();
  overlay = new BrowserWindow({ x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height, frame: false, transparent: true, alwaysOnTop: true, focusable: false, skipTaskbar: true, hasShadow: false, webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: false } });
  overlay.setIgnoreMouseEvents(true, { forward: true }); overlay.setContentProtection(true); overlay.setAlwaysOnTop(true, 'floating'); overlay.loadFile(path.join(__dirname, 'ui/overlay.html'));
}
function createTray() { tray = new Tray(nativeImage.createEmpty()); tray.setToolTip('AuraGem OS'); tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Show Capsule', click: () => capsule && capsule.show() }, { label: 'Stop Task', click: () => brain.stop() }, { type: 'separator' }, { label: 'Quit AuraGem OS', click: () => app.quit() }])); }
function emitOverlay(event, data) { if (overlay && !overlay.isDestroyed()) overlay.webContents.send(event, data); }
function setupIPC() {
  ipcMain.handle('config:get', () => state.config);
  ipcMain.handle('config:save', (_, c) => { writeConfig(c); return true; });
  ipcMain.handle('models:load', async (_, args) => { const result = await loadModels(args); send('models:loaded', result); return result; });
  ipcMain.handle('live:start', () => { google.startLive(); return true; });
  ipcMain.handle('live:stop', () => { google.stopLive(); return true; });
  ipcMain.handle('live:text', (_, text) => { google.sendText(text); return true; });
  ipcMain.handle('live:audio', (_, data) => { google.sendAudio(data); return true; });
  ipcMain.handle('task:start', async (_, goal) => { if (!state.config.apiKey) throw new Error('Load and validate an API key first.'); brain.start(goal); return true; });
  ipcMain.handle('task:stop', () => { brain.stop(); return true; });
  ipcMain.handle('task:status', () => brain.status());
  ipcMain.handle('shell:observe', async () => { const o = await bridge.observe(); state.lastObservation = o; send('observation', o); return o; });
  ipcMain.handle('scroll:control', (_, a) => autoScroll.control(a));
  ipcMain.handle('window:toggle', () => capsule && (capsule.isVisible() ? capsule.hide() : capsule.show()));
}
app.whenReady().then(() => {
  state.config = readConfig(); bridge = new WinBridge({ onOverlay: emitOverlay, onStatus: x => send('status', x) }); autoScroll = new AutoScroll(bridge); brain = new VisionBrain({ getConfig: () => state.config, bridge, autoScroll, onStatus: x => send('status', x), onTranscript: x => send('transcript', x), onOverlay: emitOverlay, onObservation: x => { state.lastObservation = x; send('observation', x); } }); google = new GoogleApi({ getConfig: () => state.config, onStatus: x => send('status', x), onTranscript: x => send('transcript', x), onAudio: (data, mime) => send('live:audio', { data, mime }), onTool: async (name, args) => { if (name === 'run_autonomous_task') { brain.start(args.goal || ''); return 'Background task started.'; } if (name === 'stop_autonomous_task') { brain.stop(); return 'Task stopped.'; } return JSON.stringify(brain.status()); } });
  createCapsule(); createOverlay(); createTray(); setupIPC();
  globalShortcut.register('CommandOrControl+Space', () => capsule && (capsule.isVisible() ? capsule.hide() : capsule.show()));
  globalShortcut.register('Escape', () => brain.stop());
});
app.on('will-quit', () => { globalShortcut.unregisterAll(); if (brain) brain.stop(); if (google) google.stopLive(); });
