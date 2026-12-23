// A household's records kept by a household script (household-script.txt) that the person who starts the household
// deploys in their own Google account. For those who would rather nothing signs in with Google on each phone; it
// needs more setting up than a Drive file.
const problems = {
  'wrong key': "this link's key is not the household's",
  'not started': 'that household has not been started',
  'started': 'that household was already started from another phone',
  'other app': "that household keeps another app's records"
};

const newKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');

export const isScriptAddress = url => /^https:\/\/script\.google\.com\/.+\/exec$/.test(url);

export function scriptPlace(app) {
  // One exchange with the household: what this phone changed goes, what the others changed since comes back.
  const talk = async (joined, op, sentJson) => {
    const response = await fetch(joined.url, {
      method: 'POST',
      // Plain text keeps the browser from asking the script's permission first, which Apps Script can't answer.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ op, app, key: joined.key, since: joined.since ?? 0, changes: JSON.parse(sentJson) })
    });
    if (!response.ok) throw new Error(`the household answered ${response.status}`);
    const answer = await response.json();
    if (!answer.ok) throw new Error(problems[answer.problem] ?? answer.problem);
    joined.since = answer.upTo;
    return JSON.stringify(answer.changes);
  };

  return {
    kind: 'script',

    async start(url, everything) {
      const joined = { via: 'script', url, key: newKey(), since: 0 };
      await talk(joined, 'start', everything);
      return joined;
    },

    // The script keeps every change it is given, so only what this phone changed is sent.
    exchange: (joined, sentJson) => talk(joined, 'sync', sentJson),
    open: async () => {},

    link: joined => `household=${encodeURIComponent(joined.url)}&key=${joined.key}`,

    fromLink(params) {
      const url = params.get('household'), key = params.get('key');
      params.delete('household');
      params.delete('key');
      return url && key ? { via: 'script', url, key, since: 0 } : null;
    },

    same: (a, b) => (a?.via ?? 'script') === 'script' && a.url === b.url && a.key === b.key,
    needsTap: () => false,
    tap: async () => {}
  };
}
