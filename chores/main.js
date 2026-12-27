// Starts the engine, writes the app's files into its sandbox, starts the app, and wires the page's controls back to
// it. app/bundle.json (written by publish) names the app and lists its files.
import { dotnet } from './_framework/dotnet.js';
import { recordKeeper } from './records.js';
import { files } from './files.js';
import { household } from './household.js';
import { google, googleSettings } from './google.js';
import { reminders } from './reminders.js';
import { googleButton } from './google-button.js';

// Avalonia.Browser 11.2 reads a screen's real pixel size from devicePixelContentBoxSize, which Chrome and Edge give
// (Safari doesn't), then sizes its drawing surface wrongly: on a screen with more than one pixel per point (most
// phones, a laptop at 150%) the whole screen comes out that many times too big and cut off. Without that size it
// works from the page size and the pixel ratio, which comes out right everywhere.
if (typeof ResizeObserverEntry !== 'undefined' && 'devicePixelContentBoxSize' in ResizeObserverEntry.prototype)
  Object.defineProperty(ResizeObserverEntry.prototype, 'devicePixelContentBoxSize', { get: () => undefined });

const status = text => { document.getElementById('status-text').textContent = text; };
const started = performance.now();

// A browser that keeps no offline copy (some built-in or private browsers refuse) still runs the app; it just needs
// the network each time.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js').catch(e => console.info('No offline copy:', e.message));
// The page opens from its offline copy, so a newer version published since is fetched in the background and used
// from the next open. Say so, or the person sees the old version and can't tell why.
if (navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => {
  status('A newer version has been downloaded. Close the app and open it again to use it.');
  document.getElementById('status-text').classList.remove('quiet');
  clearTimeout(window.quieten);
});
// Asks the browser not to clear this page's records when the device runs short of space or the page goes unused
// for a while (Safari otherwise may after seven days). A browser may say no; the records then stay as before.
navigator.storage?.persist?.().catch(() => {});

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
const settings = await googleSettings();
const signIn = settings ? google(settings) : null;
let googleNeedChanged = () => {};
const shared = await household(bundle, status, signIn, () => googleNeedChanged());
const reminding = reminders(bundle, signIn, settings);
googleNeedChanged = googleButton([shared, reminding], status, bundle.title);
// After each Save the records are kept, a household member's change is handed over shortly after, and reminders the
// app planned go to the person's calendar.
const saveRecords = (k, json) => { records.saveRecords(k, json); shared.changed(); reminding?.changed(); };

const runtime = await dotnet.create();
runtime.setModuleImports('main.js', { show, loadRecords: records.loadRecords, saveRecords });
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
window.lookedUp = el => {
    const words = el.value.trim();
    const known = words === '' || [...el.list.options].some(o => o.value.toLowerCase() === words.toLowerCase());
    if (known || el.dataset.new && confirm(`Add “${words}” as a new ${el.dataset.new}?`)) host.Typed(el.dataset.id, words);
    else el.value = el.defaultValue;
};
window.ticked = el => host.Ticked(el.dataset.id, el.checked);
window.numbered = el => host.Numbered(el.dataset.id, Number(el.value));
window.picked = (id, index) => host.Picked(id, index);

const missing = exports.BuiltInLibraries.Use(bundle.libraries ?? []);
if (missing) console.warn(missing);

await records.open();
records.wire();
await shared.open(exports);
shared.wire();
reminding?.wire(status, googleNeedChanged);
const where = () => shared.where() ?? records.where();

// The desktop look draws the same screen the desktop app shows; the light look is plain HTML, quicker on a phone.
// The app's publisher picks one; ?look=light or ?look=desktop in the address overrides it.
const look = new URLSearchParams(location.search).get('look') ?? bundle.look ?? 'desktop';
document.body.classList.add(`look-${look}`);
const problem = look === 'light' ? host.Start(bundle.app) : await host.StartWithDesktopLook(bundle.app, 'app');
if (problem) status(`${bundle.title} could not start: ${problem}`);
else {
  status(`${bundle.title} · ready in ${Math.round(performance.now() - started)} ms · records ${where()}`);
  shared.follow();
  reminding?.follow(exports);
  googleNeedChanged();
  window.quieten = setTimeout(() => document.getElementById('status-text').classList.add('quiet'), 3000);
}
