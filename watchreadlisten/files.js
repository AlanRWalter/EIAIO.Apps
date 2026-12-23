// The browser's ways of handing files to the app and back. A page can't open a path on the person's disk, so a
// picked file's bytes are read here and copied into the app's sandbox; a saved file is handed back out, to a file
// the person names where the browser can (Chrome, Edge) or as a download where it can't (Firefox, Safari).

// One file, or a whole folder, chosen with the browser's own picker. Resolves with { count, path0, bytes0, ... },
// or null when the person closed the picker without choosing.
const pick = (accept, folder) => new Promise(resolve => {
  const input = document.createElement('input');
  input.type = 'file';
  if (folder) input.webkitdirectory = true;
  else if (accept) input.accept = accept;
  input.addEventListener('cancel', () => resolve(null));
  input.addEventListener('change', async () => {
    const files = [...input.files];
    if (files.length === 0) { resolve(null); return; }
    const handed = { count: files.length };
    await Promise.all(files.map(async (file, i) => {
      handed['path' + i] = file.webkitRelativePath || file.name;
      handed['bytes' + i] = new Uint8Array(await file.arrayBuffer());
    }));
    resolve(handed);
  });
  input.click();
});

// Places the person named, kept until the app's file is written into them.
const targets = new Map();
let nextTarget = 0;

const typesFor = accept => {
  const extensions = accept.split(',').filter(e => e.startsWith('.'));
  return extensions.length ? [{ description: extensions.join(', '), accept: { 'application/octet-stream': extensions } }] : [];
};

// Resolves with { token, name }, or null when the person cancelled. Where the browser can't ask, the file will be a
// download with the suggested name, so there is nothing to ask yet.
const askWhereToSave = async (name, accept) => {
  if (!window.showSaveFilePicker) return { token: 'download', name };
  try {
    let handle;
    try { handle = await window.showSaveFilePicker({ suggestedName: name, types: typesFor(accept) }); }
    catch (e) { if (e.name === 'AbortError') throw e; handle = await window.showSaveFilePicker({ suggestedName: name }); }
    const token = 'file' + (++nextTarget);
    targets.set(token, handle);
    return { token, name: handle.name };
  } catch (e) {
    if (e.name !== 'AbortError') console.warn('Save picker unavailable', e);
    return e.name === 'AbortError' ? null : { token: 'download', name };
  }
};

const deliver = async (token, name, bytes) => {
  const handle = targets.get(token);
  targets.delete(token);
  const blob = new Blob([new Uint8Array(bytes)]);
  if (handle) {
    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
    return;
  }
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
};

export const files = { pick, askWhereToSave, deliver };
