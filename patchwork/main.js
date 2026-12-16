// Starts the engine, writes the app's files into its sandbox, starts the app, and wires the page's controls back to
// it. app/bundle.json (written by publish) names the app and lists its files.
import { dotnet } from './_framework/dotnet.js';
import { recordKeeper } from './records.js';
import { files } from './files.js';

const status = text => { document.getElementById('status-text').textContent = text; };
const started = performance.now();

// A browser that keeps no offline copy (some built-in or private browsers refuse) still runs the app; it just needs
// the network each time.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js').catch(e => console.info('No offline copy:', e.message));

// Replacing the page takes focus from a field, whose change then draws the screen again while the first drawing
// is still under way; the later screen waits and is drawn straight after.
let drawing = false, waiting = null;
const show = html => {
  waiting = html;
  if (drawing) return;
  drawing = true;
  try {
    while (waiting !== null) { const next = waiting; waiting = null; document.getElementById('app').innerHTML = next; }
  } finally { drawing = false; }
};

const bundle = await (await fetch('app/bundle.json')).json();
const records = recordKeeper(bundle, status);

const runtime = await dotnet.create();
runtime.setModuleImports('main.js', { show, loadRecords: records.loadRecords, saveRecords: records.saveRecords });
runtime.setModuleImports('files.js', files);
const exports = (await runtime.getAssemblyExports(runtime.getConfig().mainAssemblyName)).EIAIO.WebHost;
const host = exports.WebHost;

document.title = bundle.title;
status(`Opening ${bundle.title}…`);
await Promise.all(bundle.files.map(async file => {
  const bytes = new Uint8Array(await (await fetch('app/' + file)).arrayBuffer());
  host.AddFile(file, bytes);
}));

window.press = el => host.Press(el.dataset.id);
window.typed = el => host.Typed(el.dataset.id, el.value);
window.ticked = el => host.Ticked(el.dataset.id, el.checked);
window.numbered = el => host.Numbered(el.dataset.id, Number(el.value));
window.picked = (id, index) => host.Picked(id, index);

const missing = exports.BuiltInLibraries.Use(bundle.libraries ?? []);
if (missing) console.warn(missing);

await records.open();
records.wire();

// The desktop look draws the same screen the desktop app shows; the light look is plain HTML, quicker on a phone.
// The app's publisher picks one; ?look=light or ?look=desktop in the address overrides it.
const look = new URLSearchParams(location.search).get('look') ?? bundle.look ?? 'desktop';
document.body.classList.add(`look-${look}`);
const problem = look === 'light' ? host.Start(bundle.app) : await host.StartWithDesktopLook(bundle.app, 'app');
if (problem) status(`${bundle.title} could not start: ${problem}`);
else {
  status(`${bundle.title} · ready in ${Math.round(performance.now() - started)} ms · records ${records.where()}`);
  setTimeout(() => document.getElementById('status-text').classList.add('quiet'), 3000);
}
