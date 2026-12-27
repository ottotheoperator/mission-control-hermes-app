# Mission Control for the Hermes app

The page half of Mission Control, for people who use the Hermes app against a Hermes host.

- Adds pages for what is **Waiting for you** (with a page per ticket), **Home**, **Your squad** (with the agents overview: a pixel-art office with a room per project and a character per agent, drawn on your computer and refreshed every 30 seconds while the page is open; click one to open that agent, with a page per agent: its timeline, missions, open questions, skills and computer preview; under the office, a tree of who reports to whom, with who asked whom for work in the last 30 days when you switch it on) and **Projects** (a project's Overview with its notes and files, its Kanban board with Archived, Trash and Watching lists, an All projects view, and a page per card), a count in the status bar, and an optional **Mission Control paper** theme (Settings > Appearance; it is never switched on by itself).
- It needs the **Mission Control** plugin installed on the Hermes host. Without it the pages say so.

## What it can change

Most of what it shows is read only. It changes things in these ways, each only when you press a button:

- **Your answer to a question marked as a fact question**, in your own words or one of the options offered. You see the exact text first, then have 8 seconds to undo. These answers need **no passkey**. Be aware that the agent asking decides how its question is marked, so read it before you answer. The console limits how many can be sent this way, records each one, and tells you by message when a message channel is set up.
- **The Projects board**: move a card (from its menu, or by dragging), edit it, assign it, set priority and labels, comment (a comment that answers a card waiting on you stays in the console), archive or delete it (you confirm first and have 8 seconds to undo), and stage a new card, which you approve in Mission Control. The console decides each one with your normal sign-in and records it. Moving a card out of Blocked, Triage, Scheduled or Done, or handing over a blocked card, needs **no passkey**; these are limited to 10 per 10 minutes and 60 a day, recorded, and told to you by message when a message channel is set up. A card that was waiting for your approval can be moved on this way; that records no approval.
- **Waiting for you**: nudge, park or discard a stuck mission or a blocked question, mark a stuck mission as fine, and reject an approval request (you see the exact payload first, then have 8 seconds to undo). Approving, and anything else the console protects with your passkey, stays in the browser, with a key mark and a line saying why.
- **Later** on a waiting item (tomorrow, Monday or in a week): it leaves the list and the count and comes back by itself, with **Undo** and a Put off list. It answers nothing, and it is not offered for approvals or high-priority items.
- **Projects**: watch or stop watching a card, and add a new note to a project's Overview.
- **Restore and Delete forever** of a card in Archived or Trash, and **Edit About** on a project's Overview. These need **no passkey**. Restore never asks for the passkey, whatever the card was before it was archived; the message you get says when it was blocked or done. Delete forever works on an archived or trashed card and asks you to type the word delete. The console limits Restore and Delete forever to 10 per 10 minutes, records each one, and tells you by message when a message channel is set up.
- **An agent's settings** (its page): turn skills and connected tools on or off, change the description or the model, and propose a change to its SOUL file, which you then approve in Mission Control with your passkey.

Approvals, access requests, actions and proposals are not done here, and neither is any comment or action the console protects with your passkey. Each is a button that opens the console in your browser, where the usual passkey rules apply.

"Discuss with" puts a draft in a new chat in the app. It is not sent until you send it.

## In the background

With notifications on (the switch is at the foot of Home), the page reads the waiting list about every 90 seconds while the Hermes app is running, and shows a notification for a new item. It only reads. It cannot tell whether Hermes' own plugin notifications setting is off, so leave that on. The page also adds entries to the command palette and a **Team** panel that opens only when you ask for it.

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
