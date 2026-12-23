// A household's records kept in one file in Google Drive. The person who starts the household makes the file in their
// Drive and shares it with its link; everyone else opens it with the link, signed in to their own Google account or
// to the household's.
//
// Drive can't change part of a file, or refuse a write when someone else wrote first. So each phone reads the whole
// file, puts its own changes in (of two states of one record, the one changed later is kept, as everywhere), writes
// it back, and reads it again to see its changes are there. Two phones writing at the same moment can still overwrite
// one another: the one whose changes are missing tries again, and every phone puts back anything of its own the file
// has lost each time it finds the file changed, so a change overwritten after it was checked comes back too.
const TRIES = 4;

const isLater = (a, b) => a.modified !== b.modified ? a.modified > b.modified : a.version > b.version;

// The file's records with the given changes put in, and whether any was.
export function mergeInto(records, changes) {
  const byId = new Map(records.map(r => [r.id, r]));
  let changed = false;
  for (const change of changes) {
    const held = byId.get(change.id);
    if (held && !isLater(change, held)) continue;
    byId.set(change.id, change);
    changed = true;
  }
  return { records: [...byId.values()], changed };
}

const landed = (records, sent) => sent.every(s => records.some(r => r.id === s.id && !isLater(s, r)));

export function drivePlace(drive, app) {
  const readHousehold = async file => {
    const held = await drive.read(file);
    if (held.app !== app) throw new Error("that household keeps another app's records");
    return held;
  };

  return {
    kind: 'drive',

    // From this phone's first records: the household's file, made in the Drive of whoever is signed in.
    async start(title, everything) {
      const made = await drive.create(`${title} household.json`, { eiaio: 'household', app, records: JSON.parse(everything) });
      await drive.shareWithLink(made.id);
      return { via: 'drive', file: made.id, version: made.version };
    },

    // One exchange: what this phone changed goes into the file, with anything of this phone's the file has lost, and
    // the file's records come back. When the file has not changed since this phone last read it and there is nothing
    // to send, it is not read again.
    async exchange(joined, sentJson, everything) {
      const sent = JSON.parse(sentJson);
      for (let attempt = 0; attempt < TRIES; attempt++) {
        const version = await drive.version(joined.file);
        if (version === joined.version && sent.length === 0) return '[]';
        const held = await readHousehold(joined.file);
        const merged = mergeInto(held.records, [...JSON.parse(everything()), ...sent]);
        if (!merged.changed) { joined.version = version; return JSON.stringify(held.records); }
        if (await drive.version(joined.file) !== version) continue;
        await drive.write(joined.file, { ...held, records: merged.records });
        const now = await readHousehold(joined.file);
        // The version is taken before the read, so a change that lands in between is read again next time.
        if (landed(now.records, sent)) { joined.version = null; return JSON.stringify(now.records); }
      }
      throw new Error('the household file kept changing; your changes wait on this phone');
    },

    // A phone joining reads the file once; someone signed in to a different Google account from the one that made it
    // first opens it with Google's file picker, which lets this app use that one file.
    async open(joined, title) {
      try { await drive.version(joined.file); }
      catch (e) {
        if (e.status !== 404 && e.status !== 403) throw e;
        await drive.pick(joined.file, `Open your household's ${title}`);
      }
      await readHousehold(joined.file);
    },

    link: joined => `household-file=${encodeURIComponent(joined.file)}`,

    fromLink(params) {
      const file = params.get('household-file');
      params.delete('household-file');
      return file ? { via: 'drive', file, version: null } : null;
    },

    same: (a, b) => a?.via === 'drive' && a.file === b.file,
    needsTap: () => !drive.signedIn(),
    tap: () => drive.signIn()
  };
}
