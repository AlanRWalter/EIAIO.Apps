// Sharing a web app's records with a household. One person starts the household, usually by signing in with Google so
// the records are kept in a file in their Drive (household-drive.js); a household script in their Google account is
// the other way (household-apps-script.js). Everyone else joins with the link or QR code that then shows. Each phone
// keeps every record, so the app works offline; the page hands over what it changed and takes in what the others
// changed when the app opens, every minute while it is on screen, when it comes back to the screen, and shortly
// after each change.
import { google, googleSettings } from './google.js';
import { drivePlace } from './household-drive.js';
import { scriptPlace, isScriptAddress } from './household-apps-script.js';

const EVERY = 60_000, AFTER_A_CHANGE = 3_000, WAIT_AT_OPEN = 10_000;

const inTime = (promise, ms) => Promise.race([promise, new Promise((_, failed) =>
  setTimeout(() => failed(new Error('it took too long to answer')), ms))]);

const byId = id => document.getElementById(id);

// Resolves when the dialog's main button has done its work, or with null when the dialog is closed without it.
const ask = (dialogId, buttonId, act) => new Promise(done => {
  const dialog = byId(dialogId), problem = dialog.querySelector('.problem');
  problem.textContent = '';
  byId(buttonId).onclick = async event => {
    event.preventDefault();
    problem.textContent = 'Working…';
    try { const result = await act(); dialog.onclose = null; dialog.close(); done(result); }
    catch (e) { problem.textContent = `${e.message[0].toUpperCase()}${e.message.slice(1)}.`; }
  };
  dialog.onclose = () => done(null);
  dialog.showModal();
});

export async function household(bundle, status) {
  const app = bundle.app, title = bundle.title;
  const key = `eiaio.household.${app}`;
  const settings = await googleSettings();
  const signIn = settings ? google(settings) : null;
  const drive = signIn ? drivePlace(signIn, app) : null;
  const script = scriptPlace(app);
  const placeOf = j => j?.via === 'drive' ? drive : script;

  let joined = (() => { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } })();
  let records = null, syncing = null, again = false, soon = null, notReached = null;
  const keep = () => joined ? localStorage.setItem(key, JSON.stringify(joined)) : localStorage.removeItem(key);
  const place = () => placeOf(joined);

  const signInButton = () => { byId('household-signin').hidden = !(joined && place()?.needsTap()); };

  const talk = async () => {
    const sent = records.Outgoing(app);
    const changes = await place().exchange(joined, sent, () => records.Everything(app));
    records.TookIn(app, sent, changes);
    joined.reached = Date.now();
    keep();
    notReached = null;
  };

  const sync = () => {
    if (!joined || !records || !place()) return Promise.resolve();
    if (place().needsTap()) { notReached = null; signInButton(); return Promise.resolve(); }
    if (syncing) { again = true; return syncing; }
    syncing = inTime(talk(), 30_000)
      .catch(e => { notReached = e.message; console.info('Household not reached:', e.message); signInButton(); })
      .finally(() => { syncing = null; if (again) { again = false; sync(); } });
    return syncing;
  };

  const joinLink = () => `${location.origin}${location.pathname}?${place().link(joined)}`;

  const showShare = () => {
    const link = joinLink();
    const code = qrcode(0, 'M');
    code.addData(link);
    code.make();
    byId('household-qr').innerHTML = code.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
    byId('household-link').value = link;
    byId('household-share').showModal();
  };

  // A link from the household asks this phone to join; its own records are replaced by the household's.
  const linked = () => {
    const params = new URLSearchParams(location.search);
    const given = (drive && drive.fromLink(params)) ?? script.fromLink(params);
    if (!given) return null;
    history.replaceState(null, '', location.pathname + (params.size ? `?${params}` : ''));
    return placeOf(given).same(joined, given) ? null : given;
  };

  const forget = () => {
    localStorage.removeItem(`eiaio.records.${app}`);
    localStorage.removeItem(`eiaio.waiting.${app}`);
  };

  // Joining from a link: a household on Drive needs the person to sign in first, which only a tap can start.
  const join = async given => {
    const hasRecords = localStorage.getItem(`eiaio.records.${app}`) !== null;
    if (given.via !== 'drive') {
      if (hasRecords && !confirm(`Join your household's ${title}? The records in this browser will be replaced by the household's.`)) return;
      forget();
      joined = given;
      keep();
      return;
    }
    byId('household-join-replaces').hidden = !hasRecords;
    signIn.prepare().catch(() => {});
    const done = await ask('household-join-dialog', 'household-join-go', async () => {
      if (drive.needsTap()) await drive.tap();
      await drive.open(given, title);
      return true;
    });
    if (!done) return;
    forget();
    joined = given;
    keep();
  };

  const shared = {
    // While sign-in has run out the Sign in to share button says so, so the words don't repeat it.
    where: () => joined ? (notReached ? `shared with your household (${notReached})` : 'shared with your household') : null,

    // Before the app starts, so it opens on the household's latest records. A phone that has reached the household
    // before opens on what it has when the network is away or sign-in has run out; one joining for the first time
    // waits, or its app would start empty and add its own first records to the household's.
    async open(exports) {
      records = exports.Household;
      const given = linked();
      if (given) await join(given);
      if (!joined) return;
      if (!place()) { notReached = 'this site cannot sign in with Google'; return; }
      records.Use(app);
      if (joined.via === 'drive') signIn.prepare().catch(() => {});
      for (;;) {
        if (place().needsTap()) { notReached = null; signInButton(); return; }
        try { await inTime(talk(), WAIT_AT_OPEN); return; }
        catch (e) {
          if (joined.reached) { notReached = e.message; signInButton(); return; }
          if (confirm(`The household could not be reached (${e.message}). Try again?`)) continue;
          joined = null;
          keep();
          location.reload();
          await new Promise(() => {});
        }
      }
    },

    // Once the app runs: keep in step while it is on screen.
    follow() {
      if (!joined) return;
      setInterval(() => { if (document.visibilityState === 'visible') sync(); }, EVERY);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync(); });
    },

    // The app saved a change: hand it over shortly, so several quick changes go together.
    changed() {
      if (!joined || syncing) return;
      clearTimeout(soon);
      soon = setTimeout(sync, AFTER_A_CHANGE);
    },

    wire() {
      const menu = byId('records');
      const item = (id, show, act) => {
        const button = byId(id);
        button.hidden = !show;
        button.onclick = async () => { menu.open = false; try { await act(); } catch (e) { status(e.message); } };
      };
      const started = async made => {
        records.Use(app);
        const everything = records.Everything(app);
        joined = await made(everything);
        records.TookIn(app, everything, '[]');
        joined.reached = Date.now();
        keep();
        return true;
      };
      item('household-start', !joined, async () => {
        byId('household-google').hidden = !drive;
        byId('household-own-script').open = !drive;
        if (!drive) { byId('household-problem').textContent = ''; byId('household-start-dialog').showModal(); return; }
        signIn.prepare().catch(() => {});
        const done = await ask('household-start-dialog', 'household-google', () => started(async everything => {
          if (drive.needsTap()) await drive.tap();
          return drive.start(title, everything);
        }));
        if (done) { showShare(); byId('household-share').onclose = () => location.reload(); }
      });
      byId('household-go').onclick = async event => {
        event.preventDefault();
        const url = byId('household-url').value.trim(), problem = byId('household-problem');
        if (!isScriptAddress(url)) {
          problem.textContent = 'Paste the Web app URL that Deploy showed: it starts with https://script.google.com/ and ends with /exec.';
          return;
        }
        problem.textContent = 'Starting…';
        try { await inTime(started(everything => script.start(url, everything)), 30_000); }
        catch (e) { joined = null; keep(); problem.textContent = `The household could not be started: ${e.message}.`; return; }
        byId('household-start-dialog').onclose = null;
        byId('household-start-dialog').close();
        showShare();
        byId('household-share').onclose = () => location.reload();
      };
      byId('copy-script').onclick = async () => {
        await navigator.clipboard.writeText(await (await fetch('household-script.txt')).text());
        byId('copy-script').textContent = 'Copied';
      };
      item('household-invite', !!joined, showShare);
      item('household-leave', !!joined, () => {
        if (!confirm(`Stop sharing ${title} on this phone? Its records stay here, but are no longer shared.`)) return;
        localStorage.removeItem(`eiaio.waiting.${app}`);
        joined = null;
        keep();
        location.reload();
      });
      byId('household-signin').onclick = async () => {
        try { await place().tap(); signInButton(); await sync(); status(`${title} · records ${shared.where()}`); }
        catch (e) { status(`Not signed in: ${e.message}`); }
      };
      signInButton();
      byId('copy-link').onclick = () => navigator.clipboard.writeText(joinLink());
      const share = byId('share-link');
      share.hidden = !navigator.share;
      share.onclick = () => navigator.share({ title, text: `Join our household's ${title}`, url: joinLink() }).catch(() => {});
    }
  };
  return shared;
}
