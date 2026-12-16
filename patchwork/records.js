// Where a web app's records are kept. Always in this site's own storage; and, when the person links one, also in a
// file they chose. A file inside a OneDrive, Google Drive, Dropbox or iCloud folder is then carried to their other
// computers by that drive's own program, so the page needs no drive sign-in of its own.
const canLinkFiles = 'showSaveFilePicker' in window;

// A linked file is remembered by its handle, which only IndexedDB can hold.
const links = (mode, act) => new Promise((done, failed) => {
  const opening = indexedDB.open('eiaio', 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore('links');
  opening.onerror = () => failed(opening.error);
  opening.onsuccess = () => {
    const request = act(opening.result.transaction('links', mode).objectStore('links'));
    request.onsuccess = () => done(request.result);
    request.onerror = () => failed(request.error);
  };
});

export function recordKeeper(bundle, status) {
  const key = `eiaio.records.${bundle.app}`;
  const fileName = `${bundle.title} records.json`;
  let linked = null, needsReconnecting = null, writing = Promise.resolve();

  const writeLinked = json => {
    if (!linked) return;
    const file = linked;
    writing = writing.then(async () => {
      const writer = await file.createWritable();
      await writer.write(json);
      await writer.close();
    }).catch(e => status(`Your records could not be written to ${file.name} (${e.name}); they are still kept in this browser.`));
  };

  const link = async file => {
    await links('readwrite', store => store.put(file, key));
    linked = file;
  };

  const useFile = async file => {
    const text = await (await file.getFile()).text();
    if (text) localStorage.setItem(key, text);
  };

  return {
    // For the engine: read when the app opens, written after each Save.
    loadRecords: k => localStorage.getItem(k),
    saveRecords: (k, json) => {
      try { localStorage.setItem(k, json); }
      catch (e) { status(`Your last change could not be kept in this browser (${e.name}). Export a copy to keep it.`); }
      writeLinked(json);
    },

    // Before the app starts: a linked file the browser still lets the page use is read first, as it may have
    // changed on another computer. One it no longer may waits for the person to reconnect it.
    async open() {
      navigator.storage?.persist?.();
      const file = canLinkFiles ? await links('readonly', store => store.get(key)).catch(() => null) : null;
      if (!file) return;
      if (await file.queryPermission({ mode: 'readwrite' }) === 'granted') { linked = file; await useFile(file); }
      else needsReconnecting = file;
    },

    where: () => linked ? `kept in ${linked.name}` : needsReconnecting ? `${needsReconnecting.name} needs reconnecting` : 'kept in this browser',

    wire() {
      const menu = document.getElementById('records');
      const item = (id, show, act) => {
        const button = document.getElementById(id);
        button.hidden = !show;
        button.onclick = async () => { menu.open = false; try { await act(); } catch (e) { if (e.name !== 'AbortError') status(e.message); } };
      };
      item('export', true, () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([localStorage.getItem(key) ?? ''], { type: 'application/json' }));
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(a.href);
      });
      const picker = document.getElementById('import-file');
      item('import', true, () => picker.click());
      picker.onchange = async () => {
        const file = picker.files[0];
        if (!file || !confirm(`Replace the records of ${bundle.title} with ${file.name}?`)) return;
        localStorage.setItem(key, await file.text());
        writeLinked(localStorage.getItem(key));
        await writing;
        location.reload();
      };
      item('keep-in-file', canLinkFiles, async () => {
        const file = await showSaveFilePicker({ suggestedName: fileName, types: [{ description: 'Records', accept: { 'application/json': ['.json'] } }] });
        await link(file);
        writeLinked(localStorage.getItem(key) ?? '');
        await writing;
        status(`${bundle.title} · records ${this.where()}`);
        this.wire();
      });
      item('use-file', canLinkFiles, async () => {
        const [file] = await showOpenFilePicker({ types: [{ description: 'Records', accept: { 'application/json': ['.json'] } }] });
        if (!confirm(`Use the records in ${file.name} from now on? The records in this browser will be replaced.`)) return;
        await file.requestPermission({ mode: 'readwrite' });
        await link(file);
        await useFile(file);
        location.reload();
      });
      item('reconnect', needsReconnecting !== null, async () => {
        if (await needsReconnecting.requestPermission({ mode: 'readwrite' }) !== 'granted') return;
        await useFile(needsReconnecting);
        location.reload();
      });
      item('unlink', linked !== null || needsReconnecting !== null, async () => {
        await links('readwrite', store => store.delete(key));
        linked = needsReconnecting = null;
        status(`${bundle.title} · records ${this.where()}`);
        this.wire();
      });
    }
  };
}
