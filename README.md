# Mission Control for the Hermes app

The page half of Mission Control, for people who use the Hermes app against a Hermes host.

- Adds pages for what is **Waiting for you** (with a page per ticket), **Home** and **Your squad**, a count in the status bar, and an optional **Mission Control paper** theme (Settings > Appearance; it is never switched on by itself).
- It needs the **Mission Control** plugin installed on the Hermes host. Without it the pages say so.

## What it can change

Almost everything it shows is read only. **It can send one kind of thing: your answer to a question marked as a fact question**, either your own words or one of the options the question offers. You see the exact text first, then have 8 seconds to undo.

- These answers need **no passkey**. Be aware that the agent asking decides how its question is marked, so read it before you answer.
- The console limits how many can be sent this way, records each one, and tells you by message when a message channel is set up.
- Approvals, access requests, actions, proposals and moving cards are not done here. Each is a button that opens the console in your browser, where the usual passkey rules apply.

"Discuss with" puts a draft in a new chat in the app. It is not sent until you send it.

## Install

1. In the Hermes app open **Capabilities > Plugins**, choose **Install from Git** and enter `ottotheoperator/mission-control-hermes-app/mission-control`
   (the full address `https://github.com/ottotheoperator/mission-control-hermes-app/tree/main/mission-control` works too).
2. Tick **Desktop** only, and switch that half on. This repository holds only the page: do not install it as the agent half on your Hermes host.
3. Optional: pick the theme under Settings > Appearance.

## What it sends where

It talks only to your own Mission Control console on your Hermes host, through the app's connection: it reads (GET requests) and, for an answer as described above, sends one POST. It contacts no other server.

## Updates

There is no automatic update offer. Use Install from Git again with **Force reinstall**.
