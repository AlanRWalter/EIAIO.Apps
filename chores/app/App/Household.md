# Sharing Chores with your household

Chores keeps its records on each phone, so it works with no network. To let everyone in the household share one
queue, one person starts a household; everyone else joins it with a link or QR code.

The records are kept in one file in the Google Drive of the person who starts the household. Chores can see only the
files it makes itself, never the rest of anyone's Drive. Nothing runs anywhere else, and nobody but your household
holds your records.

## Start the household (once, about a minute)

1. Open Chores, tap **Records**, then **Start a household…**.
2. Tap **Sign in with Google and start**. Choose your Google account and allow Chores to use the files it makes.
   While Chores is still being tried out, Google first warns that the app is unverified: choose **Continue**.
3. Chores makes a file called "Chores household.json" in your Drive and shows a QR code. Everyone else scans it with
   their phone's camera, or you send them the link.

The whole household can also use one shared Google account (for example a household Gmail address): everyone signs
in with it, and nobody needs an account of their own.

## Everyone else joins

Scan the QR code, or open the link, then tap **Sign in with Google**. Someone signed in to a different Google account
from the one that started the household is then shown the household's file: tap it, then **Select**, so Chores may use
it. Chores opens with the household's records. On an iPhone, use Safari's Share button and **Add to Home Screen**.
Each person picks themselves under **I am**; that choice stays on their phone.

To show the code again later: **Records**, **Invite your household…**.

## Signing in again

Google lets a web app stay signed in for an hour. After that, Chores still opens and works, and a **Sign in to Google**
button appears at the top. Tap it when you want your changes to reach the others: a Google window flashes up and
closes, and Chores catches up. Until then your changes wait safely on your phone.

## How it keeps in step

While signed in, each phone hands over what it changed, and takes what the others changed, when Chores opens, every
minute while it is on screen, when you come back to it, and a few seconds after each change. If two people change the
same chore, the later change is kept.

## Good to know

- Anyone with the link can open the household's file, so share it only within the household.
- **Stop sharing on this device** (under Records) keeps the phone's records but stops sharing them.
- To end the household for everyone, the person who started it deletes "Chores household.json" from their Drive.

## Without Google sign-in: a household script

A household can instead keep its records with a small script in one person's Google account. Nobody then signs in
on their phone, but setting it up takes about five minutes. In **Start a household…**, open **Or use a household
script in your Google account**:

1. Tap **a new Apps Script project** and sign in to your Google account.
2. Tap **Copy the household script**. In the Apps Script project, select everything in Code.gs, paste over it, and
   save (the disk icon). This is easiest on a computer.
3. Choose **Deploy**, **New deployment**. Click the gear beside "Select type" and choose **Web app**. Set
   **Execute as: Me** and **Who has access: Anyone**, then **Deploy**.
4. Google asks you to allow access. Choose your account; if it says "Google hasn't verified this app", choose
   **Advanced**, then **Go to … (unsafe)**: it is your own script. Allow it.
5. Copy the **Web app URL** (it ends in /exec), paste it into Chores and tap **Start with the script**.

A spreadsheet called "EIAIO household - Chores" appears in your Google Drive. To end that household, delete the
Apps Script deployment (Deploy, Manage deployments, Archive).
