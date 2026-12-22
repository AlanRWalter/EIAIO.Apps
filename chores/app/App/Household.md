# Sharing Chores with your household

Chores keeps its records on each phone, so it works with no network. To let everyone in the household share one
queue, one person (the owner) starts a household; everyone else joins it with a link or QR code.

The records are kept in a spreadsheet in the owner's Google Drive, by a small script that runs in the owner's
Google account. Nothing else is needed: no server, no account for anyone else.

## The owner starts the household (once, about 5 minutes)

1. Open Chores, tap **Records**, then **Start a household…**.
2. Tap **a new Apps Script project** and sign in to your Google account.
3. Back in Chores, tap **Copy the household script**. In the Apps Script project, select everything in Code.gs,
   paste over it, and save (the disk icon). You may rename the project, for example "Chores household".
4. Choose **Deploy**, **New deployment**. Click the gear beside "Select type" and choose **Web app**. Set
   **Execute as: Me** and **Who has access: Anyone**, then **Deploy**.
5. Google asks you to allow access. Choose your account; if it says "Google hasn't verified this app", choose
   **Advanced**, then **Go to … (unsafe)**: it is your own script. Allow it.
6. Copy the **Web app URL** (it ends in /exec), paste it into Chores and tap **Start**.
7. Chores shows a QR code. Everyone else scans it with their phone's camera (or you send them the link).

Your records go to the household when you start it. A spreadsheet called "EIAIO household - Chores" appears in your
Google Drive.

## Everyone else joins

Scan the QR code, or open the link. Chores opens with the household's records. On an iPhone, then use Safari's
Share button and **Add to Home Screen**. Each person picks themselves under **I am**; that choice stays on their
phone.

To show the code again later: **Records**, **Invite your household…**.

## How it keeps in step

Each phone hands over what it changed, and takes what the others changed, when Chores opens, every minute while
it is on screen, when you come back to it, and a few seconds after each change. With no network, changes wait on
the phone until it has one. If two people change the same chore, the later change is kept.

## Good to know

- Anyone with the link or QR code can see and change the records, so share it only within the household.
- **Stop sharing on this device** (under Records) keeps the phone's records but stops sharing them.
- To end the household for everyone, the owner deletes the Apps Script deployment (Deploy, Manage deployments,
  Archive).
