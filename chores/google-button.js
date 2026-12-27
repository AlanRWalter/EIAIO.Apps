// One button in the status bar for everything on the page that uses Google. A page with no server of its own can only
// renew Google sign-in from a tap, so when sharing or reminders find it run out, the button asks for that tap; one
// sign-in covers them all.
export function googleButton(parts, status, title) {
  const button = document.getElementById('google-signin');
  const users = () => parts.filter(p => p);
  const refresh = () => { button.hidden = !users().some(p => p.needsTap()); };
  button.onclick = async () => {
    try {
      for (const part of users()) if (part.needsTap()) await part.tap();
      status(`${title} · signed in to Google`);
    }
    catch (e) { status(`Not signed in: ${e.message}`); }
    refresh();
  };
  return refresh;
}
