// Reminders in the person's own Google Calendar, for an app whose google.json asks for them:
//   "reminders": { "entity": "Reminder" }
// The app keeps the reminders it wants as records of that entity on this device, each with When ("yyyy-MM-dd HH:mm",
// the phone's own time) and Title. A web page can't wake itself up, least of all on an iPhone, but the phone's
// calendar can: so the page writes them as events with an alert, in a calendar the app makes for itself, and keeps
// that calendar in step with what the app wants whenever it can reach Google.
import { CALENDAR_SCOPE } from './google.js';

const CALENDARS = 'https://www.googleapis.com/calendar/v3/calendars';
const LENGTH = 10 * 60_000, AFTER_A_CHANGE = 4_000;
const MARK = { eiaio: 'reminder' };

const pad = n => String(n).padStart(2, '0');
// "2026-12-28 08:00" on this phone's clock, as Google writes a time back: with its offset from UTC.
const localTime = text => {
  const [date, time = '00:00'] = String(text).trim().split(/[ T]/);
  const at = new Date(`${date}T${time.length === 5 ? `${time}:00` : time}`);
  if (Number.isNaN(at.getTime())) return null;
  const offset = -at.getTimezoneOffset(), sign = offset < 0 ? '-' : '+';
  return { at, text: `${date}T${pad(at.getHours())}:${pad(at.getMinutes())}:00${sign}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}` };
};
const sameMoment = (a, b) => new Date(a).getTime() === new Date(b).getTime();

export function reminders(bundle, google, settings) {
  const entity = settings?.reminders?.entity;
  if (!google || !entity) return null;
  const app = bundle.app, title = bundle.title;
  const key = `eiaio.reminders.${app}`;
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  let state = (() => { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } })() ?? {};
  let exports = null, soon = null, running = null, again = false, needChanged = () => {};
  const keep = () => localStorage.setItem(key, JSON.stringify(state));

  const wanted = () => JSON.parse(exports.PageRecords.Of(app, entity))
    .map(r => ({ ...localTime(r.When), title: String(r.Title ?? title) }))
    .filter(r => r.at && r.at.getTime() > Date.now());
  const fingerprint = list => list.map(r => `${r.text}|${r.title}`).sort().join('\n');

  const calendar = async () => {
    if (state.calendar) return state.calendar;
    const made = await google.call(CALENDARS, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ summary: `${title} reminders`, timeZone: zone }) });
    state.calendar = made.id;
    keep();
    return made.id;
  };

  const event = r => ({
    summary: r.title,
    description: `Open ${title}: ${location.origin}${location.pathname}`,
    start: { dateTime: r.text, timeZone: zone }, end: { dateTime: new Date(r.at.getTime() + LENGTH).toISOString(), timeZone: zone },
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 0 }] },
    extendedProperties: { private: MARK }
  });

  // What the calendar holds from now on is made the same as what the app wants: other events stay as they are.
  const write = async list => {
    const id = await calendar();
    const events = `${CALENDARS}/${encodeURIComponent(id)}/events`;
    const there = (await google.call(`${events}?timeMin=${encodeURIComponent(new Date().toISOString())}`
      + `&singleEvents=true&maxResults=250&privateExtendedProperty=eiaio%3Dreminder`)).items ?? [];
    const keeps = e => list.some(r => r.title === e.summary && sameMoment(r.text, e.start?.dateTime));
    for (const e of there.filter(e => !keeps(e)))
      await google.call(`${events}/${encodeURIComponent(e.id)}`, { method: 'DELETE' }, 'text');
    for (const r of list.filter(r => !there.some(e => r.title === e.summary && sameMoment(r.text, e.start?.dateTime))))
      await google.call(events, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(event(r)) });
  };

  const bringUpToDate = async () => {
    const list = wanted(), print = fingerprint(list);
    if (print === state.written) return;
    try { await write(list); }
    catch (e) {
      // The person deleted the calendar: make it again next time.
      if (e.status === 404) { delete state.calendar; keep(); }
      throw e;
    }
    state.written = print;
    keep();
  };

  const on = () => !!state.on;
  const self = {
    // Turned on from a tap (sign-in may open a Google window), and off again the same way.
    on,
    needsTap: () => on() && !google.allows(CALENDAR_SCOPE) && exports && fingerprint(wanted()) !== state.written,
    async tap() { await google.signIn(); await self.sync(); },
    async turnOn() {
      if (!google.allows(CALENDAR_SCOPE)) await google.signIn();
      if (!google.allows(CALENDAR_SCOPE)) throw new Error('Google Calendar was not allowed');
      state.on = true;
      keep();
      await self.sync();
    },
    async turnOff() {
      state.on = false;
      if (google.allows(CALENDAR_SCOPE) && state.calendar) {
        await google.call(`${CALENDARS}/${encodeURIComponent(state.calendar)}`, { method: 'DELETE' }, 'text').catch(() => {});
        delete state.calendar;
      }
      delete state.written;
      keep();
    },
    sync() {
      needChanged();
      if (!on() || !exports || !google.allows(CALENDAR_SCOPE)) return Promise.resolve();
      if (running) { again = true; return running; }
      running = bringUpToDate().catch(e => console.info('Reminders not written:', e.message))
        .finally(() => { running = null; needChanged(); if (again) { again = false; self.sync(); } });
      return running;
    },
    // Once the app runs; its records are read from then on.
    follow(engineExports) {
      exports = engineExports;
      self.sync();
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') self.sync(); });
    },
    // The Records menu turns them on and off.
    wire(status, whenNeedChanges) {
      needChanged = whenNeedChanges;
      const menu = document.getElementById('records');
      const item = (id, show, act) => {
        const button = document.getElementById(id);
        button.hidden = !show;
        button.onclick = async () => {
          menu.open = false;
          try { await act(); } catch (e) { status(`Reminders: ${e.message}`); }
          self.wire(status, whenNeedChanges);
        };
      };
      item('reminders-on', !on(), async () => {
        if (!confirm(`${title} will make a calendar called “${title} reminders” in your Google Calendar and keep it up to date `
          + 'with the reminder times you set in the app. Your phone\'s calendar then reminds you, even when the app is closed.')) return;
        google.prepare().catch(() => {});
        await self.turnOn();
        status(`${title} · reminders are in your Google Calendar`);
      });
      item('reminders-off', on(), async () => {
        await self.turnOff();
        status(`${title} · reminders stopped`);
      });
      needChanged();
    },
    changed() {
      clearTimeout(soon);
      soon = setTimeout(self.sync, AFTER_A_CHANGE);
    }
  };
  return self;
}
