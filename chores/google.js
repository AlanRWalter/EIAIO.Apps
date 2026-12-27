// Signing in with Google and using Google Drive from the page, for any EIAIO app whose WebPage folder carries a
// google.json ({ clientId, apiKey, appId }) registered for the site the app is published on. The app asks only for
// the files it makes itself (or that the person opens with it), never the rest of their Drive; and, for an app whose
// google.json asks for reminders, only for the calendar it makes itself, never the rest of their Calendar.
//
// A page with no server of its own gets a Google sign-in that lasts an hour and can only be renewed from a tap,
// because renewing opens a Google window for a moment. So sign-in is asked for only from a tap, and anything that
// finds it run out says so and waits for one.
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.app.created';
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const TOKEN = 'eiaio.google.token', ASKED = 'eiaio.google.asked';
const SPARE = 60_000;

const loaded = {};
const load = src => loaded[src] ??= new Promise((done, failed) => {
  const script = Object.assign(document.createElement('script'), { src, async: true, onload: done });
  script.onerror = () => { delete loaded[src]; failed(new Error('Google could not be reached')); };
  document.head.append(script);
});

export class DriveProblem extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export async function googleSettings() {
  try {
    const response = await fetch('google.json');
    return response.ok ? await response.json() : null;
  } catch { return null; }
}

export function google(settings) {
  let token = (() => { try { return JSON.parse(localStorage.getItem(TOKEN) ?? 'null'); } catch { return null; } })();
  let client = null;

  // One sign-in covers everything the app does with Google, so one tap renews it all.
  const scope = [SCOPE, ...(settings.reminders ? [CALENDAR_SCOPE] : [])].join(' ');

  // Loaded ahead of the tap: a browser lets a page open a window only straight from the tap itself, so the sign-in
  // code must be there already when the person taps.
  const prepare = () => load('https://accounts.google.com/gsi/client').then(() => {
    client ??= window.google.accounts.oauth2.initTokenClient({ client_id: settings.clientId, scope, callback: () => {} });
  });

  const signedIn = () => !!token && token.until > Date.now() + SPARE;

  const signIn = async () => {
    await prepare();
    const answer = await new Promise((done, failed) => {
      client.callback = r => r.error ? failed(new Error(`Google said ${r.error}`)) : done(r);
      client.error_callback = e => failed(new Error(e.type === 'popup_closed' ? 'the Google window was closed' : `Google sign-in stopped (${e.type})`));
      client.requestAccessToken({ prompt: localStorage.getItem(ASKED) ? '' : 'consent' });
    });
    token = { value: answer.access_token, until: Date.now() + answer.expires_in * 1000, scope: answer.scope ?? '' };
    localStorage.setItem(TOKEN, JSON.stringify(token));
    localStorage.setItem(ASKED, '1');
  };

  const call = async (url, init = {}, as = 'json') => {
    if (!signedIn()) throw new DriveProblem(401, 'Google sign-in has run out');
    const response = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token.value}` } });
    if (response.status === 401) { token = null; localStorage.removeItem(TOKEN); }
    if (!response.ok) throw new DriveProblem(response.status, `Google answered ${response.status}`);
    if (response.status === 204) return null;
    return as === 'json' ? response.json() : response.text();
  };

  const json = () => ({ 'Content-Type': 'application/json' });

  // The person may untick a part of what the sign-in asked for; that part then stays out of reach.
  const allows = wanted => signedIn() && (token.scope ?? '').split(' ').includes(wanted);

  return {
    prepare, signedIn, signIn, allows, call,

    // A new file in the person's Drive holding value as JSON; its id and version come back.
    async create(name, value) {
      const boundary = `eiaio${Date.now()}`;
      const body = `--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify({ name, mimeType: 'application/json' })}\r\n`
        + `--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(value)}\r\n--${boundary}--`;
      return call(`${UPLOAD}?uploadType=multipart&fields=id,version`,
        { method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body });
    },

    // Anyone with the file's link may read and change it, as anyone holding a household's link may.
    shareWithLink: id => call(`${DRIVE}/${id}/permissions`,
      { method: 'POST', headers: json(), body: JSON.stringify({ role: 'writer', type: 'anyone' }) }),

    version: async id => (await call(`${DRIVE}/${id}?fields=version`)).version,
    read: async id => JSON.parse(await call(`${DRIVE}/${id}?alt=media`, {}, 'text')),
    write: (id, value) => call(`${UPLOAD}/${id}?uploadType=media&fields=version`,
      { method: 'PATCH', headers: json(), body: JSON.stringify(value) }),

    // Someone signed in to another Google account must open a file once with the app before the app may use it;
    // Google's own file picker, showing only that file, is how they do so.
    async pick(id, title) {
      await load('https://apis.google.com/js/api.js');
      await new Promise(done => window.gapi.load('picker', done));
      const picker = window.google.picker;
      return new Promise((done, failed) => {
        const view = new picker.DocsView(picker.ViewId.DOCS).setFileIds(id).setMode(picker.DocsViewMode.LIST);
        new picker.PickerBuilder().setAppId(settings.appId).setOAuthToken(token.value).setDeveloperKey(settings.apiKey)
          .setTitle(title).addView(view).setCallback(data => {
            if (data.action === picker.Action.PICKED) done(data.docs[0].id);
            else if (data.action === picker.Action.CANCEL) failed(new Error('the file was not opened'));
          }).build().setVisible(true);
      });
    }
  };
}
