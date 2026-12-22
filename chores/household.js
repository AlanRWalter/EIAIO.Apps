// Sharing a web app's records with a household. One person starts the household: they deploy the household script
// (household-script.txt) in their own Google account and paste its address here. Everyone else joins with the link
// or QR code that then shows. Each phone keeps every record, so the app works offline; the page hands over what it
// changed and takes in what the others changed when the app opens, every minute while it is on screen, when it comes
// back to the screen, and shortly after each change.
const EVERY = 60_000, AFTER_A_CHANGE = 3_000, WAIT_AT_OPEN = 10_000;

const problems = {
  'wrong key': "this link's key is not the household's",
  'not started': 'that household has not been started',
  'started': 'that household was already started from another phone',
  'other app': "that household keeps another app's records"
};

const newKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');

const inTime = (promise, ms) => Promise.race([promise, new Promise((_, failed) =>
  setTimeout(() => failed(new Error('it took too long to answer')), ms))]);

export function household(bundle, status) {
  const app = bundle.app;
  const key = `eiaio.household.${app}`;
  let joined = (() => { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } })();
  let records = null, syncing = null, again = false, soon = null, notReached = null;
  const keep = () => joined ? localStorage.setItem(key, JSON.stringify(joined)) : localStorage.removeItem(key);

  // One exchange with the household: what this phone changed goes, what the others changed comes back.
  const talk = async op => {
    const sent = op === 'start' ? records.Everything(app) : records.Outgoing(app);
    const response = await fetch(joined.url, {
      method: 'POST',
      // Plain text keeps the browser from asking the script's permission first, which Apps Script can't answer.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ op, app, key: joined.key, since: joined.since ?? 0, changes: JSON.parse(sent) })
    });
    if (!response.ok) throw new Error(`the household answered ${response.status}`);
    const answer = await response.json();
    if (!answer.ok) throw new Error(problems[answer.problem] ?? answer.problem);
    records.TookIn(app, sent, JSON.stringify(answer.changes));
    joined.since = answer.upTo;
    joined.reached = Date.now();
    keep();
    notReached = null;
  };

  const sync = () => {
    if (!joined || !records) return Promise.resolve();
    if (syncing) { again = true; return syncing; }
    syncing = inTime(talk('sync'), 30_000)
      .catch(e => { notReached = e.message; console.info('Household not reached:', e.message); })
      .finally(() => { syncing = null; if (again) { again = false; sync(); } });
    return syncing;
  };

  const joinLink = () => `${location.origin}${location.pathname}?household=${encodeURIComponent(joined.url)}&key=${joined.key}`;

  const showShare = () => {
    const link = joinLink();
    const code = qrcode(0, 'M');
    code.addData(link);
    code.make();
    document.getElementById('household-qr').innerHTML = code.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
    document.getElementById('household-link').value = link;
    document.getElementById('household-share').showModal();
  };

  // A link from the household asks this phone to join; its own records are replaced by the household's.
  const joinFromLink = () => {
    const params = new URLSearchParams(location.search);
    const url = params.get('household'), given = params.get('key');
    if (!url || !given) return;
    params.delete('household');
    params.delete('key');
    history.replaceState(null, '', location.pathname + (params.size ? `?${params}` : ''));
    if (joined?.url === url && joined?.key === given) return;
    const hasRecords = localStorage.getItem(`eiaio.records.${app}`) !== null;
    if (hasRecords && !confirm(`Join your household's ${bundle.title}? The records in this browser will be replaced by the household's.`)) return;
    localStorage.removeItem(`eiaio.records.${app}`);
    localStorage.removeItem(`eiaio.waiting.${app}`);
    joined = { url, key: given, since: 0 };
    keep();
  };

  return {
    where: () => joined ? (notReached ? 'shared with your household (not reached just now)' : 'shared with your household') : null,

    // Before the app starts, so it opens on the household's latest records. A phone that has reached the household
    // before opens on what it has when the network is away; one joining for the first time waits, or its app would
    // start empty and add its own first records to the household's.
    async open(exports) {
      records = exports.Household;
      joinFromLink();
      if (!joined) return;
      records.Use(app);
      for (;;) {
        try { await inTime(talk('sync'), WAIT_AT_OPEN); return; }
        catch (e) {
          if (joined.reached) { notReached = e.message; return; }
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
      const menu = document.getElementById('records');
      const item = (id, show, act) => {
        const button = document.getElementById(id);
        button.hidden = !show;
        button.onclick = async () => { menu.open = false; try { await act(); } catch (e) { status(e.message); } };
      };
      let script = null;
      item('household-start', !joined, async () => {
        document.getElementById('household-problem').textContent = '';
        document.getElementById('household-start-dialog').showModal();
        script = await (await fetch('household-script.txt')).text();
      });
      document.getElementById('copy-script').onclick = async () => {
        await navigator.clipboard.writeText(script ?? await (await fetch('household-script.txt')).text());
        document.getElementById('copy-script').textContent = 'Copied';
      };
      document.getElementById('household-go').onclick = async event => {
        event.preventDefault();
        const url = document.getElementById('household-url').value.trim();
        const problem = document.getElementById('household-problem');
        if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) {
          problem.textContent = 'Paste the Web app URL that Deploy showed: it starts with https://script.google.com/ and ends with /exec.';
          return;
        }
        problem.textContent = 'Starting…';
        joined = { url, key: newKey(), since: 0 };
        try { await inTime(talk('start'), 30_000); }
        catch (e) { joined = null; keep(); problem.textContent = `The household could not be started: ${e.message}.`; return; }
        document.getElementById('household-start-dialog').close();
        showShare();
        document.getElementById('household-share').onclose = () => location.reload();
      };
      item('household-invite', !!joined, showShare);
      item('household-leave', !!joined, () => {
        if (!confirm(`Stop sharing ${bundle.title} on this phone? Its records stay here, but are no longer shared.`)) return;
        localStorage.removeItem(`eiaio.waiting.${app}`);
        joined = null;
        keep();
        location.reload();
      });
      document.getElementById('copy-link').onclick = () => navigator.clipboard.writeText(joinLink());
      const share = document.getElementById('share-link');
      share.hidden = !navigator.share;
      share.onclick = () => navigator.share({ title: bundle.title, text: `Join our household's ${bundle.title}`, url: joinLink() }).catch(() => {});
    }
  };
}
