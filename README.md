# Mission Control for the Hermes app

The page half of Mission Control, for people who use the Hermes app against a Hermes host.

- Adds pages for what is **Waiting for you** (with a page per ticket), **Home**, **Your squad** (with the agents overview: a pixel-art office with a room per project and a character per agent, drawn on your computer and refreshed every 30 seconds while the page is open; click one to open that agent, with a page per agent: its timeline, missions, open questions, skills and computer preview; under the office, a tree of who reports to whom, with who asked whom for work in the last 30 days when you switch it on) and **Projects** (a project's Overview with its notes and files, its Kanban board with Archived, Trash and Watching lists, an All projects view, and a page per card), a count in the status bar, and an optional **Mission Control paper** theme (Settings > Appearance; it is never switched on by itself).
- It needs the **Mission Control** plugin installed on the Hermes host. Without it the pages say so.

## What it can change

Most of what it shows is read only. It changes things in these ways, each only when you press a button:

- **Your answer to a question marked as a fact question**, in your own words or one of the options offered. You see the exact text first, then have 8 seconds to undo. These answers need **no passkey**. Be aware that the agent asking decides how its question is marked, so read it before you answer. The console limits how many can be sent this way, records each one, and tells you by message when a message channel is set up.
- **The same answer, where you already are.** The three items at the top of **Home**, and a card an agent creates in a chat, show the question and its options in full and take your answer on the spot, with the same review and 8-second undo. It is offered only where Waiting for you takes it without a passkey; everything else keeps its link. A long question unfolds first, and a very long one is answered on its ticket. If the question changed, or the held answer is no longer on screen, nothing is sent and it says so. Only the owner sees these buttons.
- **The Projects board**: move a card (from its menu, or by dragging), edit it, assign it, set priority and labels, comment (a comment that answers a card waiting on you stays in the console), archive or delete it (you confirm first and have 8 seconds to undo), and stage a new card, which you approve in Mission Control. The console decides each one with your normal sign-in and records it. Moving a card out of Blocked, Triage, Scheduled or Done, or handing over a blocked card, needs **no passkey**; these are limited to 10 per 10 minutes and 60 a day, recorded, and told to you by message when a message channel is set up. A card that was waiting for your approval can be moved on this way; that records no approval.
- **Waiting for you**: nudge, park or discard a stuck mission or a blocked question, mark a stuck mission as fine, and reject an approval request (you see the exact payload first, then have 8 seconds to undo). Approving, and anything else the console protects with your passkey, stays in the browser, with a key mark and a line saying why.
- **Hide** or put away a **Needs follow-up** entry, and **Show again**.
- **Later** on a waiting item (tomorrow, Monday or in a week): it leaves the list and the count and comes back by itself, with **Undo** and a Put off list. It answers nothing, and it is not offered for approvals or high-priority items.
- **Projects**: watch or stop watching a card, and add a new note to a project's Overview.
- **Restore and Delete forever** of a card in Archived or Trash, and **Edit About** on a project's Overview. These need **no passkey**. Restore never asks for the passkey, whatever the card was before it was archived; the message you get says when it was blocked or done. Delete forever works on an archived or trashed card and asks you to type the word delete. The console limits Restore and Delete forever to 10 per 10 minutes, records each one, and tells you by message when a message channel is set up.
- **An agent's settings** (its page): turn skills and connected tools on or off, change the description or the model, and propose a change to its SOUL file, which you then approve in Mission Control with your passkey.

Approvals, access requests, actions and proposals are not done here, and neither is any comment or action the console protects with your passkey. Each is a button that opens the console in your browser, where the usual passkey rules apply.

"Discuss with" puts a draft in a new chat in the app. It is not sent until you send it.

## What Home tells you about trouble

Home names the routines that are failing (an error, a result that was not delivered, or blocked on their settings) and the agent runs that failed, were cut short or stopped on a usage limit today. Stuck missions are with what needs you, at the top. When something could not be read it says so instead of saying all is well. The squad page has a short **Team health check**: routines that never ran or run very often, and agents not used for a long time.

When an agent is stopped inside a chat on your permission, a question or a password, Home says so and offers **Open chat**. It never answers or approves. This needs the `chat-waits` hooks on the host: the console plugin carries them for the agent it is installed in; every other agent needs the small `chat-waits` plugin from the console's `hermes_plugins` folder enabled, followed by a gateway restart. No words of a question or command are stored. A question asked in a terminal or a messaging app is listed with where to answer it, without an Open chat button. Hermes itself also notifies for chats the app is connected to, so one wait can be announced twice; the page cannot tell.

## What got done without you

Beside what needs you, Home counts what was **handled for you today** (since local midnight): cards an agent finished itself, with nothing that day you had to answer or approve, and routines whose run succeeded and was delivered today, one per routine however often it ran. Script-only routines are not counted, not even when the script delivers something useful: most are watchdogs that speak only on a problem, and the page cannot tell them apart. Press the count for the list with who, when and a link. What you did yourself is not counted: a card you closed, a routine you started with Run now. A card that was blocked or that a person commented on that day is left out, so the count is on the low side. If something could not be read the page says so and shows "at least" or no number, never a zero. Only the owner sees it.

## What is still open

**Needs follow-up** on Home and Waiting for you names a scheduled job that failed or did not run at its time and a ready card that nobody will pick up, each with the reason and what to do; on Home one line also counts the questions that have waited more than a week. A failed job stays until it succeeds. You can put an entry away for a day or a week, or hide it (for a job: until it has succeeded), and bring it back; that changes the console's own note only. A console without this list shows nothing here.

## The web console without the classic dashboard

From 1.29.0 the console plugin can show the whole web console on Hermes' Webapp address (`/dashboard-plugins/<plugin name>/webapp/open.html` there), behind the Webapp's sign-in. The classic dashboard keeps working. Links in Discord messages move only when you change the console address under **Ticket notifications**, push messages open the console where push was switched on, and approvals with a passkey are still given on the old address. Restart the Hermes gateway after installing it. Anyone who can sign in to the Webapp can use all of Hermes, so give that sign-in only to people you would give that.

## Watching the agents at work

- A card an agent creates appears in that desktop chat, drawn only as far as the console confirms it. You can switch this off at the foot of Home. The app page switches this on the first time it can draw cards; until then nothing is added. In a phone app (and one that does not say what it is) a plain link to the card is added instead, to the console address configured on your host; with no address configured nothing is added. Telegram, e-mail and other channels get no extra text, and another plugin that rewrites the same reply wins over the card.
- The chat header and the **Team** panel show the step a working agent is on ("2 of 4"), from the agent's own to-do list.
- When a model fails and a backup answers, Home, the agent page and the Team panel say so. A backup chosen because no login existed at all cannot be detected.
- The agent page shows the newest result of its routines with **Discuss**, and warns when its memory is nearly full (a percentage, never the text).
- Home shows your Claude and Codex plan limits, read without renewing or changing a login (an expired login reads as "not read"), and for administrators who is asking for bot access (never a code; you approve in Hermes).
- **Stop** in the Team panel ends a running card after asking and parks it, so it does not start again by itself; if it cannot be parked, the page says so. It does not stop a chat.
- **Fix it** on a failure opens a draft chat with that agent. Nothing is sent until you send it.
- **Hide names for demos** masks the names and titles the console knows on these screens. Card text, documents, files, chat messages, drafts and Hermes' own screens stay visible, as does a name written another way (a nickname, an initial), and past 4000 names the switch says not all are hidden.

The first three need the `chat-waits` plugin enabled for an agent, like the waiting questions above.

## On the phone

These run on the Hermes host and need the console plugin there (and, for other agents, the `chat-waits` plugin), then a gateway restart.

- **`/mc`** in your own chat lists what needs you and what was handled for you today. It reads only, answers nothing and approves nothing, and gives nothing to a messaging channel or a group.
- **Status card**: ask the agent for your status card and it draws a read-only one under its reply. It is a file in the chat's working folder (`mc-status-cards`) holding card titles. Old ones are removed when a next card is made (the newest 20 of a folder are kept, none older than a week); if no card is asked again, the files stay.
- **Push "N things need you"**: off until you switch it on, on the host: `python scripts/setup_phone.py --apply` (needs the Hermes mobile connector plugin; `--quiet 22-8` sets the quiet hours, `--remove --apply` switches it off). It sends a count and nothing else, at most every 15 minutes when something new waits, and once a day while something still does.

/mc, the push and the card show the console's last reading, at most a few minutes old, and say so when it is older.

## In the background

With notifications on (the switch is at the foot of Home), the page reads the waiting list about every 90 seconds while the Hermes app is running, and shows a notification for a new item (an agent waiting inside a chat is checked every 15 seconds and said once after 15 seconds). It only reads. It cannot tell whether Hermes' own plugin notifications setting is off, so leave that on. The page also adds entries to the command palette and a **Team** panel that opens only when you ask for it.

## Install

1. In the Hermes app open **Capabilities > Plugins**, choose **Install from Git** and enter `ottotheoperator/mission-control-hermes-app/mission-control`
   (the full address `https://github.com/ottotheoperator/mission-control-hermes-app/tree/main/mission-control` works too).
2. Tick **Desktop** only, and switch that half on. This repository holds only the page: do not install it as the agent half on your Hermes host.
3. Optional: pick the theme under Settings > Appearance.

## What it sends where

It talks only to your own Mission Control console on your Hermes host, through the app's connection: it reads (GET requests) and, for the changes described above, sends the console's ordinary write requests, one per button press and never on a timer. It contacts no other server. The console takes those writes from the desktop app since console version 1.21.0, over an https connection or to a console on the same computer; over plain http to another computer, or with an older console, the app can read but not save.

## Updates

There is no automatic update offer. Use Install from Git again with **Force reinstall**.

## Third-party

`plugin.js` contains the office drawing of [Habblaud](https://github.com/marmottajr/habblaud) (MIT licence, Copyright (c) 2026 Márcio Junior) with its wall art, as one generated block. The licence text is the first thing in that block. It reads nothing but the console's GET routes: the office makes no request of its own and stores nothing.
