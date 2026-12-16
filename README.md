# Mission Control for the Hermes app

The page half of Mission Control, for people who use the Hermes app against a remote Hermes host.

- Adds a read-only **Waiting for you** page (what needs an answer, across your agents), a count in the status bar
  and an optional **Mission Control paper** theme (Settings > Appearance; it is never switched on by itself).
- It never answers an approval. It only shows what is waiting and opens the console.
- It needs the **Mission Control** plugin installed on the Hermes host. Without it the page says so.

## Install

1. In the Hermes app open **Capabilities > Plugins**, choose **Install from Git**, enter
   `https://github.com/ottotheoperator/mission-control-hermes-app/tree/main/mission-control` and tick **Desktop**.
2. Switch the **Desktop** half on. Leave the agent half on.
3. Optional: pick the theme under Settings > Appearance.

What it sends: it only reads from your own Mission Control console on your Hermes host (GET requests, plus the
app's own `session.active_list`). It contacts no other server and writes nothing.

Updates: this repo is copied from the Mission Control release; use Install from Git again (force) to update.
