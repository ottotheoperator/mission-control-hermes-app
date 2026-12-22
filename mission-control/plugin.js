// page-version: 1.15.0 (raise with every change, or the app offers no update)
// desktop/plugin.js - the console's native pages in the Hermes app: "Waiting for you", "Home", "Your squad", "Projects" (each project's Kanban board) and a card.
//
// READ ONLY, with one narrow exception. "Waiting for you" draws the console's My Tickets (the tickets and stuck missions that wait on you) and Home
// the console's Home (greeting, what needs you, today's schedule, recent activity, the brief), from the console's own GET routes. Approvals, access,
// actions, proposals, Discard, Park, Nudge and every other write are never done here: each is one button that opens Mission Control, which holds the
// passkey rule. The exception (M578) is a FACT question, or one option of a lettered decision (its code, such as A1): the page shows the exact text
// or code, waits 8 seconds with an Undo, and sends it to the console's ordinary answer door with the owner's normal sign-in (the block marked
// "answer-from-app" below holds every write this file can make). The console decides; this file never retries a send.
// "Projects" (M594, M595) shows the projects, each project's board and one card (GET /projects, /kanban/boards, /kanban/board, /kanban/tasks/{id}) and works them
// like the console's board: move a card (a menu, or drag on a wide window), comment, assign, set the priority and labels, edit, archive, delete, stage a new card.
// Each of those is one ordinary console route with the owner's sign-in, sent once after one click (the block marked "board-actions" holds them, and the allowed
// list). What the console gates behind the passkey is never tried here: it is "Open in the console".
// Data: the console's own GET routes through ctx.rest. Server and agent text (a briefing too) is only ever a React child; no innerHTML, no eval, no
// fetch, no import beyond the two the loader allows. "Discuss with" starts a chat draft in the app and never sends it.

// A namespace import: an older app missing an export gives `undefined`, where a named import would fail the whole load.
import * as SDK from '@hermes/plugin-sdk'
import { createElement as h, useEffect, useState } from 'react'

// The installer renames this id in the copy.
const ID = 'mission-control'
const { ROUTES_AREA, SIDEBAR_NAV_AREA, SIDEBAR_NAV_PREFS_AREA, STATUSBAR_AREAS, THEMES_AREA, gatewayActivationEpoch, host, queryClient, useQuery, useValue } = SDK
const TAG = ID.split('-').slice(2).join('-') // the id is two words, then whatever the installer added
const PAGE_VERSION = '1.15.0' // the first line's number, shown at the foot of Home
const PATH = `/${ID}-waiting`
const SQUAD_PATH = `/${ID}-squad`
const HOME_PATH = `/${ID}-home`
const TICKET_PATH = `/${ID}-ticket`
const PROJECTS_PATH = `/${ID}-projects`
const PROJECT_PATH = `/${ID}-project`
const CARD_PATH = `/${ID}-card`
const SUFFIX = TAG ? ` (${TAG})` : ''
// GET /tickets reads every board, so it is asked less often than the chat part.
const TIX_EVERY = 120000
const MAX_TIX = 100
const SHOW = 25
const MAX_STUCK = 50
const MAX_PEOPLE = 40
const MAX_MSGS = 5
const MAX_TEXT = 240
const MAX_TITLE = 200
const MAX_LABEL = 100
const LIMIT = 15000

const plural = (one, other) => n => (n === 1 ? one : other.replace('{n}', n))

const STRINGS = {
  en: {
    title: 'Waiting for you',
    themeLabel: 'Mission Control paper',
    themeNote: 'The console\'s look: warm paper and ink, light and dark. Colours and fonts only.',
    asks: plural('1 question', '{n} questions'),
    view: 'Open',
    tixError: 'Tickets could not be read right now. They will be tried again.',
    tixPartial: 'Some tickets could not be read, so more may be waiting.',
    ownerTix: 'Tickets are only shown to the owner.',
    open: 'Open Mission Control',
    noAddress: 'Open Mission Control in your browser to answer.',
    active: t => `last active ${t}`,
    untitled: 'Conversation without a title',
    loading: 'Looking for what waits...',
    unknown: 'This Hermes does not say what waits.',
    stale: 'Not everything could be read just now, so this list may be out of date.',
    owner: 'What is waiting is only shown to the owner.',
    bar: n => `${n} waiting`,
    more: n => `+${n} more not shown`,
    moreT: n => `and ${n} more: open Mission Control`,
    u: { d: 'd', h: 'h', m: 'm' },
    high: 'HIGH',
    heads: {},
    ansCred: 'Never type passwords, keys or codes here. If it asks for one, open Mission Control.',
    ansWhole: 'Show the whole question',
    ansHideWhole: 'Hide the whole question',
    ansAgain: 'Write a new answer anyway',
    ansLastOk: t => `Your answer to “${t}” was sent.`,
    ansLastUnsure: t => `Your answer to “${t}” may not have been sent. Check it in Mission Control.`,
    ansLastNo: t => `Your answer to “${t}” was not sent.`,
    ansNeeds: 'This one needs you in Mission Control.',
    ansBack: 'Back to the options',
    ansLabel: 'Your answer',
    ansCount: (n, max) => `${n} / ${max}`,
    ansBad: list => `These characters cannot be sent: ${list}. Remove them to go on.`,
    ansReview: 'Review answer',
    ansTo: 'To',
    ansAbout: 'About',
    ansWritten: agent => `This goes to ${agent} as written.`,
    ansSend: 'Send',
    ansEdit: 'Edit',
    ansUndo: 'Undo',
    ansHold: n => `Sending in ${n} s. Press Undo to stop it.`,
    ansSending: 'Sending...',
    ansSent: agent => `Sent. ${agent} will continue.`,
    ansCancelled: 'Cancelled. Nothing was sent.',
    ansCtl: 'The answer contains characters that cannot be sent.',
    ansLimit: 'Limit reached. Answer in Mission Control with your passkey, or try again later.',
    ansRefused: 'Mission Control did not accept this answer. Answer in Mission Control instead.',
    ansFail: 'Could not send. Answer in Mission Control.',
    ansUnsure: 'No reply came back, so the answer may or may not have arrived. Check in Mission Control before sending it again.',
    kinds: { decision: 'Decision', approval: 'Approval', fact: 'Fact to fill in', access: 'Access to grant', action: 'Action for you', question: 'Question' },
    squadTitle: 'Your squad',
    squadIntro: 'Who is in the squad, what each one does, and the newest group chat messages.',
    squadLoading: 'Looking at the squad...',
    squadError: 'The squad could not be read right now. It will be tried again.',
    squadOwner: 'The squad is only shown to the owner.',
    squadEmpty: 'No agents are in the squad yet.',
    squadCount: (n, a) => (a === null ? `${n} in the squad` : `${n} in the squad, ${a} at work`),
    sWork: 'At work',
    sWait: 'Waiting on you',
    sNone: 'No run recorded',
    sUnknown: 'State not known',
    squadLatest: (room, when) => `Newest messages in ${[room, when].filter(Boolean).join(', ')}`,
    squadNoRooms: 'There is no group chat yet.',
    squadNoMsgs: 'No messages in that chat yet.',
    squadPartial: 'The group chat could not be fully read just now, so this may be out of date.',
    squadBoards: 'Not every board could be read, so what each agent is doing is not known.',
    squadYou: 'No agents or group chats are shown to you.',
    squadUnsure: 'Who is looking could not be read, so what is shown here may be incomplete.',
    squadYouChat: 'No group chats are shown to you.',
    squadNoAddr: 'Open Mission Control in your browser for more.',
    pageVersion: v => `Mission Control page ${v}`,
    homeTitle: 'Home',
    homeBriefErr: 'The brief could not be read right now.',
    details: 'Details',
    noCause: 'no cause was given',
    moreOne: 'More',
    lessOne: 'Less',
    showMore: n => `Show ${n} more`,
    since: d => `since ${d}`,
    dayError: 'Today\'s schedule could not be read right now.',
    feedError: 'The recent activity could not be read right now.',
    notToday: 'not today\'s',
    noTime: 'time not recorded',
    ticketGone: 'This ticket is no longer waiting on you.',
    ticketNone: 'Open a ticket from Waiting for you.',
    ticketTitle: 'Ticket',
    approveHere: 'Open in Mission Control to approve',
    srcCal: 'CALENDAR',
    srcTask: 'TASK',
    quotedFrom: 'Quoted from the ticket, not yet sent:',
    daySkipped: n => (n === 1 ? '1 entry could not be placed or read, so it is not shown.' : `${n} entries could not be placed or read, so they are not shown.`),
    feedNone: 'No recent cards on the boards.',
    feedPartial: 'Some boards could not be read, so this list may be incomplete. The audit trail is not read here.',
    askMore: n => `${n} more asks on this ticket: open Mission Control.`,
    tixMore: (n, all) => `Showing ${n} of ${all}: open Mission Control for the rest.`,
    discussBusy: 'Finish or cancel the answer you are writing first.',
    needsPartial: 'The needs-you count is not complete',
    stuckPill: 'STUCK',
    errCode: c => (c ? `error ${c}` : 'no reply'),
    barTitle: (n, s) => `${n} tickets and ${s} stuck missions are waiting on you`,
    homeUnknown: 'Whether dispatch is paused is not known.',
    homePaused: 'Dispatch is paused: no new work is handed out.',
    projectsTitle: 'Projects',
    projectsIntro: 'Your projects and the Kanban board of each. Move cards, comment and add cards here; whatever needs your passkey opens in Mission Control.',
    projectsLoading: 'Looking at the projects...',
    projectsError: 'The projects could not be read right now. They will be tried again.',
    projectsEmpty: 'There are no projects yet.',
    projectsNoCards: 'The cards on the boards could not be read, so the boards and counts are missing.',
    projectsPartial: 'Not every board could be read, so some cards may be missing.',
    projectNone: 'Open a project from Projects.',
    projectGone: 'This project could not be found.',
    projectBoard: n => `Board: ${n}`,
    projectNoBoard: 'This project has no board yet.',
    boardEmpty: 'There are no cards on this board yet.',
    colEmpty: 'Nothing here',
    filterNone: 'No card matches the filters.',
    filterAll: 'all',
    filterAgent: 'Agent',
    filterSearch: 'Search cards',
    otherStates: n => `${n} cards in other states are not shown.`,
    needsN: plural('1 needs you', '{n} need you'),
    stuckN: plural('1 stuck', '{n} stuck'),
    linksN: plural('1 link', '{n} links'),
    cardTitle: 'Card',
    cardUntitled: 'Card without a title',
    cardBack: 'Board',
    cardNone: 'Open a card from a board.',
    cardGone: 'This card could not be found. It may have been moved or removed.',
    cardError: 'The card could not be read right now.',
    cardLoading: 'Reading the card...',
    cardNoText: 'Nothing is written on this card.',
    cardWaits: 'Waits on',
    cardSubs: 'Sub-tasks',
    openTicket: 'Open the ticket',
    openConsole: 'Open in the console',
    updatedAt: t => `Updated ${t}`,
    laneSub: { backlog: 'Created; not started yet', needs: 'Paused; waiting on a call from you', flight: 'Missions your squad has picked up', done: 'Completed today' },
    laneAll: 'Everything finished, newest first',
    badgeQueued: 'Queued',
    queuedFor: n => `Queued for ${n}`,
    workingOn: 'Working on it',
    noneToday: 'None finished today',
    earlier: n => `Earlier: ${n} finished \u2192`,
    showAllN: n => `Show all ${n} \u2192`,
    onlyToday: 'Only today',
    doneTodayWord: 'done today',
    needYouWord: 'need you',
    flaggedTitle: 'Hermes flagged',
    projectAbout: 'About this project',
    projectOverview: 'Overview',
    projectKanban: 'Kanban',
    baActions: 'Actions',
    baActionsFor: n => `Actions for ${n}`,
    baClose: 'Close',
    baBack: 'Back',
    baCancel: 'Cancel',
    baDismiss: 'Dismiss',
    baMoveTo: 'Move to',
    baMv: { promote: 'Promote to Todo', ready: 'Mark ready', block: 'Block', review: 'Request review', complete: 'Complete', changes: 'Request changes', resume: 'Unblock', reopen: 'Reopen' },
    baInConsole: 'in the console',
    baGated: 'Moves that put a waiting or finished card back to work need your passkey, so they open in Mission Control.',
    baSubAssign: 'Assign...',
    baSubPrio: 'Priority',
    baSubLabels: 'Labels...',
    baSubEdit: 'Edit title and text...',
    baSubComment: 'Comment...',
    baSubArchive: 'Archive...',
    baSubTrash: 'Delete...',
    baAssignTo: 'Hand it to',
    baAssign: 'Assign',
    baRunningNo: 'A running card changes hands in Mission Control: its run has to be stopped first.',
    baBlockedNo: 'Handing over a blocked card puts it back to work, which needs your passkey: do it in Mission Control.',
    baPrio: { 0: 'Low', 1: 'Normal', 2: 'High', 3: 'Urgent' },
    baLabelNone: 'No labels yet.',
    baLabelAdd: 'Add labels',
    baLabelHint: 'letters, digits, - and _; up to 12',
    baLabelBad: x => `"${x}" is not a label: use letters, digits, dashes and underscores, starting with a letter or digit.`,
    baRemove: x => `Remove label ${x}`,
    baAdd: 'Add',
    baEditReading: 'Reading the card...',
    baEditFailed: 'The card could not be read, so nothing can be saved.',
    baTitleLabel: 'Title',
    baBodyLabel: 'Text',
    baRefresh: 'Read the board again',
    baBodyLong: n => `This text is longer than ${n} characters, so it is not edited here: use Mission Control. The title can still be changed.`,
    baSave: 'Save',
    baCommentLabel: 'Comment',
    baSend: 'Send comment',
    baUnblockWord: 'A comment that starts with UNBLOCK: puts a waiting card back to work. That is answered in Mission Control.',
    baConfirmBlock: n => `Block "${n}"?`,
    baBlockWarn: 'Getting it out of Blocked again takes your passkey, in Mission Control.',
    baArchive: 'Archive',
    baTrash: 'Delete',
    baConfirmArchive: n => `Archive "${n}"?`,
    baConfirmTrash: n => `Delete "${n}"? It goes to Trash in Mission Control.`,
    baPreviewReading: 'Reading what this would do...',
    baPreviewFailed: 'What this would do could not be read, so nothing is offered.',
    baAlready: 'This card is already archived.',
    baHold: n => `Sending in ${n} s...`,
    baSending: 'Sending...',
    baNewCard: 'New card',
    baNewWhat: 'What should be done',
    baNewFor: 'Agent',
    baNewKind: 'Kind',
    baKinds: { ops_analysis: 'Ops analysis', research: 'Research', content_draft: 'Content draft', code_change: 'Code change' },
    baNewNote: 'A new card is staged for your approval first: approve it in Mission Control and Hermes puts it on this board.',
    baNewGo: 'Stage card',
    baCancelled: n => `Cancelled: "${n}" was not changed.`,
    baOk: {
      move: (n, to, w) => `Moved "${n}" to ${statusWord(w, to)}.`,
      assign: n => `Handed over "${n}".`,
      prio: n => `Changed the priority of "${n}".`,
      labels: n => `Changed the labels of "${n}".`,
      comment: n => `Commented on "${n}".`,
      edit: n => `Saved "${n}".`,
      archive: n => `Archived "${n}". It can be restored in Mission Control.`,
      trash: n => `Deleted "${n}". It can be restored from Trash in Mission Control.`,
      create: n => `Staged "${n}". Approve it in Mission Control and Hermes puts it on this board.`
    },
    baNo: {
      fail: 'Mission Control did not take that. Nothing was changed.',
      unsure: 'No answer came, so it may or may not have been done. The board is read again: look before you try again.',
      needs: 'This needs your passkey, so it is done in Mission Control. Nothing was changed.',
      refused: 'Mission Control refused this. Nothing was changed.',
      limit: 'Too many changes in a short time. Wait a moment, then try again.',
      gated: 'Moving this card puts it back to work, which needs your passkey: open it in Mission Control.',
      children: 'It still has open sub-tasks, so Mission Control refuses. Finish or park them there.',
      nomove: 'No single move takes it there: use its Actions menu.',
      labels: 'Mission Control did not take that. Part of the label change may have been made: the board is read again, look before you try again.',
      stale: 'Saved, but the board could not be refreshed. What you see may be out of date.',
      changed: 'This card changed (or could not be read again) before it was saved, so nothing was saved. Open Edit again to see its text now.'
    },
    ago: { now: 'a moment ago', min: n => `${n} min ago`, hour: n => `${n} h ago`, day: n => `${n} d ago` }
  },
  nl: {
    title: 'Wacht op jou',
    themeLabel: 'Mission Control papier',
    themeNote: 'De look van de console: warm papier en inkt, licht en donker. Alleen kleuren en lettertypes.',
    asks: plural('1 vraag', '{n} vragen'),
    view: 'Openen',
    tixError: 'Tickets konden nu niet worden gelezen. Het wordt opnieuw geprobeerd.',
    tixPartial: 'Sommige tickets konden niet worden gelezen, dus er kan meer wachten.',
    ownerTix: 'Tickets worden alleen aan de eigenaar getoond.',
    open: 'Mission Control openen',
    noAddress: 'Open Mission Control in je browser om te antwoorden.',
    active: t => `laatst actief ${t}`,
    untitled: 'Gesprek zonder titel',
    loading: 'Aan het kijken wat er wacht...',
    unknown: 'Deze Hermes meldt niet wat er wacht.',
    stale: 'Niet alles kon nu worden gelezen, dus deze lijst kan verouderd zijn.',
    owner: 'Wat er wacht wordt alleen aan de eigenaar getoond.',
    bar: n => (n === 1 ? '1 wacht' : `${n} wachten`),
    more: n => `+${n} niet getoond`,
    moreT: n => `en nog ${n}: open Mission Control`,
    u: { d: 'd', h: 'u', m: 'm' },
    high: 'HOOG',
    heads: { 'Needs your input': 'Heeft jouw input nodig', 'Needs a capability it does not have': 'Heeft een mogelijkheid nodig die het niet heeft', 'Blocked by a transient failure': 'Geblokkeerd door een tijdelijke storing' },
    ansCred: 'Typ hier nooit wachtwoorden, sleutels of codes. Als er om een gevraagd wordt, open dan Mission Control.',
    ansWhole: 'Toon de hele vraag',
    ansHideWhole: 'Verberg de hele vraag',
    ansAgain: 'Toch een nieuw antwoord schrijven',
    ansLastOk: t => `Je antwoord op “${t}” is verstuurd.`,
    ansLastUnsure: t => `Je antwoord op “${t}” is misschien niet verstuurd. Kijk in Mission Control na.`,
    ansLastNo: t => `Je antwoord op “${t}” is niet verstuurd.`,
    ansNeeds: 'Hiervoor moet je in Mission Control zijn.',
    ansBack: 'Terug naar de opties',
    ansLabel: 'Jouw antwoord',
    ansCount: (n, max) => `${n} / ${max}`,
    ansBad: list => `Deze tekens kunnen niet verstuurd worden: ${list}. Haal ze weg om door te gaan.`,
    ansReview: 'Antwoord nakijken',
    ansTo: 'Aan',
    ansAbout: 'Over',
    ansWritten: agent => `Dit gaat precies zo naar ${agent}.`,
    ansSend: 'Versturen',
    ansEdit: 'Aanpassen',
    ansUndo: 'Ongedaan maken',
    ansHold: n => `Verstuurt over ${n} s. Druk op Ongedaan maken om te stoppen.`,
    ansSending: 'Versturen...',
    ansSent: agent => `Verstuurd. ${agent} gaat verder.`,
    ansCancelled: 'Geannuleerd. Er is niets verstuurd.',
    ansCtl: 'Het antwoord bevat tekens die niet verstuurd kunnen worden.',
    ansLimit: 'Limiet bereikt. Antwoord in Mission Control met je passkey, of probeer later.',
    ansRefused: 'Mission Control nam dit antwoord niet aan. Antwoord in plaats daarvan in Mission Control.',
    ansFail: 'Versturen is niet gelukt. Antwoord in Mission Control.',
    ansUnsure: 'Er kwam geen antwoord terug, dus het antwoord is misschien wel of niet aangekomen. Kijk in Mission Control na voordat je het opnieuw verstuurt.',
    kinds: { decision: 'Beslissing', approval: 'Goedkeuring', fact: 'Feit in te vullen', access: 'Toegang te geven', action: 'Actie voor jou', question: 'Vraag' },
    squadTitle: 'Team',
    squadIntro: 'Wie er in het team zit, wat ieder doet en de nieuwste groepschatberichten.',
    squadLoading: 'Aan het kijken naar het team...',
    squadError: 'Het team kon nu niet worden gelezen. Het wordt opnieuw geprobeerd.',
    squadOwner: 'Het team wordt alleen aan de eigenaar getoond.',
    squadEmpty: 'Er zitten nog geen agents in het team.',
    squadCount: (n, a) => (a === null ? `${n} in het team` : `${n} in het team, ${a} aan het werk`),
    sWork: 'Aan het werk',
    sWait: 'Wacht op jou',
    sNone: 'Geen run vastgelegd',
    sUnknown: 'Status onbekend',
    squadLatest: (room, when) => `Nieuwste berichten in ${[room, when].filter(Boolean).join(', ')}`,
    squadNoRooms: 'Er is nog geen groepschat.',
    squadNoMsgs: 'Nog geen berichten in die chat.',
    squadPartial: 'De groepschat kon nu niet helemaal worden gelezen; dit kan verouderd zijn.',
    squadBoards: 'Niet elk bord kon worden gelezen, dus wat elke agent doet is niet bekend.',
    squadYou: 'Er worden geen agents of groepschats aan jou getoond.',
    squadUnsure: 'Wie er kijkt kon niet worden gelezen, dus wat hier staat kan onvolledig zijn.',
    squadYouChat: 'Er worden geen groepschats aan jou getoond.',
    squadNoAddr: 'Open Mission Control in je browser voor meer.',
    pageVersion: v => `Mission Control-pagina ${v}`,
    homeTitle: 'Home',
    homeBriefErr: 'Het overzicht kon nu niet worden gelezen.',
    details: 'Details',
    noCause: 'geen oorzaak opgegeven',
    moreOne: 'Meer',
    lessOne: 'Minder',
    showMore: n => `Toon nog ${n}`,
    since: d => `sinds ${d}`,
    dayError: 'De planning van vandaag kon nu niet worden gelezen.',
    feedError: 'De recente activiteit kon nu niet worden gelezen.',
    notToday: 'niet van vandaag',
    noTime: 'tijd niet vastgelegd',
    ticketGone: 'Dit ticket wacht niet meer op jou.',
    ticketNone: 'Open een ticket vanuit Wacht op jou.',
    ticketTitle: 'Ticket',
    approveHere: 'Open in Mission Control om goed te keuren',
    srcCal: 'AGENDA',
    srcTask: 'TAAK',
    quotedFrom: 'Overgenomen uit het ticket, nog niet verstuurd:',
    daySkipped: n => (n === 1 ? '1 item kon niet worden geplaatst of gelezen en wordt dus niet getoond.' : `${n} items konden niet worden geplaatst of gelezen en worden dus niet getoond.`),
    feedNone: 'Geen recente kaarten op de borden.',
    feedPartial: 'Sommige borden konden niet worden gelezen, dus deze lijst kan onvolledig zijn. Het auditlogboek wordt hier niet gelezen.',
    askMore: n => `${n} meer vragen op dit ticket: open Mission Control.`,
    tixMore: (n, all) => `${n} van ${all} getoond: open Mission Control voor de rest.`,
    discussBusy: 'Rond eerst het antwoord af dat je aan het schrijven bent, of annuleer het.',
    needsPartial: 'Het aantal dat op jou wacht is niet volledig',
    stuckPill: 'VAST',
    errCode: c => (c ? `fout ${c}` : 'geen antwoord'),
    barTitle: (n, s) => `${n} tickets en ${s} vastzittende missies wachten op jou`,
    homeUnknown: 'Of het verzenden is gepauzeerd is niet bekend.',
    homePaused: 'Verzenden is gepauzeerd: er wordt geen nieuw werk uitgedeeld.',
    projectsTitle: 'Projecten',
    projectsIntro: 'Je projecten en het Kanban-bord van elk. Verplaats kaarten, reageer en voeg kaarten toe hier; wat je passkey vraagt opent in Mission Control.',
    projectsLoading: 'Aan het kijken naar de projecten...',
    projectsError: 'De projecten konden nu niet worden gelezen. Het wordt opnieuw geprobeerd.',
    projectsEmpty: 'Er zijn nog geen projecten.',
    projectsNoCards: 'De kaarten op de borden konden niet worden gelezen, dus de borden en aantallen ontbreken.',
    projectsPartial: 'Niet elk bord kon worden gelezen, dus er kunnen kaarten ontbreken.',
    projectNone: 'Open een project vanuit Projecten.',
    projectGone: 'Dit project kon niet worden gevonden.',
    projectBoard: n => `Bord: ${n}`,
    projectNoBoard: 'Dit project heeft nog geen bord.',
    boardEmpty: 'Er staan nog geen kaarten op dit bord.',
    colEmpty: 'Hier staat niets',
    filterNone: 'Geen enkele kaart past bij de filters.',
    filterAll: 'alle',
    filterAgent: 'Agent',
    filterSearch: 'Kaarten zoeken',
    otherStates: n => (n === 1 ? '1 kaart in een andere status wordt niet getoond.' : `${n} kaarten in een andere status worden niet getoond.`),
    needsN: plural('1 wacht op jou', '{n} wachten op jou'),
    stuckN: plural('1 vast', '{n} vast'),
    linksN: plural('1 koppeling', '{n} koppelingen'),
    cardTitle: 'Kaart',
    cardUntitled: 'Kaart zonder titel',
    cardBack: 'Bord',
    cardNone: 'Open een kaart vanuit een bord.',
    cardGone: 'Deze kaart kon niet worden gevonden. Ze is misschien verplaatst of verwijderd.',
    cardError: 'De kaart kon nu niet worden gelezen.',
    cardLoading: 'De kaart wordt gelezen...',
    cardNoText: 'Op deze kaart staat niets geschreven.',
    cardWaits: 'Wacht op',
    cardSubs: 'Subtaken',
    openTicket: 'Het ticket openen',
    openConsole: 'Openen in de console',
    updatedAt: t => `Bijgewerkt ${t}`,
    laneSub: { backlog: 'Aangemaakt; nog niet begonnen', needs: 'Gepauzeerd; wacht op een beslissing van jou', flight: 'Missies die je team heeft opgepakt', done: 'Vandaag afgerond' },
    laneAll: 'Alles wat klaar is, nieuwste eerst',
    badgeQueued: 'In de wacht',
    queuedFor: n => `In de wacht voor ${n}`,
    workingOn: 'Bezig',
    noneToday: 'Vandaag niets afgerond',
    earlier: n => `Eerder: ${n} afgerond \u2192`,
    showAllN: n => `Toon alle ${n} \u2192`,
    onlyToday: 'Alleen vandaag',
    doneTodayWord: 'vandaag klaar',
    needYouWord: 'wachten op jou',
    flaggedTitle: 'Door Hermes gemarkeerd',
    projectAbout: 'Over dit project',
    projectOverview: 'Overzicht',
    projectKanban: 'Kanban',
    baActions: 'Acties',
    baActionsFor: n => `Acties voor ${n}`,
    baClose: 'Sluiten',
    baBack: 'Terug',
    baCancel: 'Annuleren',
    baDismiss: 'Verbergen',
    baMoveTo: 'Verplaats naar',
    baMv: { promote: 'Naar Te doen', ready: 'Klaarzetten', block: 'Blokkeren', review: 'Review vragen', complete: 'Afronden', changes: 'Wijzigingen vragen', resume: 'Deblokkeren', reopen: 'Heropenen' },
    baInConsole: 'in de console',
    baGated: 'Een wachtende of afgeronde kaart weer aan het werk zetten vraagt je passkey, dus dat opent in Mission Control.',
    baSubAssign: 'Toewijzen...',
    baSubPrio: 'Prioriteit',
    baSubLabels: 'Labels...',
    baSubEdit: 'Titel en tekst bewerken...',
    baSubComment: 'Reageren...',
    baSubArchive: 'Archiveren...',
    baSubTrash: 'Verwijderen...',
    baAssignTo: 'Geef door aan',
    baAssign: 'Toewijzen',
    baRunningNo: 'Een lopende kaart wisselt van eigenaar in Mission Control: eerst moet de run gestopt worden.',
    baBlockedNo: 'Een geblokkeerde kaart doorgeven zet hem weer aan het werk, en dat vraagt je passkey: doe het in Mission Control.',
    baPrio: { 0: 'Laag', 1: 'Normaal', 2: 'Hoog', 3: 'Dringend' },
    baLabelNone: 'Nog geen labels.',
    baLabelAdd: 'Labels toevoegen',
    baLabelHint: 'letters, cijfers, - en _; maximaal 12',
    baLabelBad: x => `"${x}" is geen label: gebruik letters, cijfers, streepjes en underscores, beginnend met een letter of cijfer.`,
    baRemove: x => `Label ${x} verwijderen`,
    baAdd: 'Toevoegen',
    baEditReading: 'De kaart wordt gelezen...',
    baEditFailed: 'De kaart kon niet gelezen worden, dus er kan niets worden opgeslagen.',
    baTitleLabel: 'Titel',
    baBodyLabel: 'Tekst',
    baRefresh: 'Bord opnieuw lezen',
    baBodyLong: n => `Deze tekst is langer dan ${n} tekens, dus hij wordt hier niet bewerkt: gebruik Mission Control. De titel kan wel worden gewijzigd.`,
    baSave: 'Opslaan',
    baCommentLabel: 'Reactie',
    baSend: 'Reactie versturen',
    baUnblockWord: 'Een reactie die met UNBLOCK: begint zet een wachtende kaart weer aan het werk. Dat beantwoord je in Mission Control.',
    baConfirmBlock: n => `"${n}" blokkeren?`,
    baBlockWarn: 'Om hem weer te deblokkeren is je passkey nodig, in Mission Control.',
    baArchive: 'Archiveren',
    baTrash: 'Verwijderen',
    baConfirmArchive: n => `"${n}" archiveren?`,
    baConfirmTrash: n => `"${n}" verwijderen? Hij gaat naar de Prullenbak in Mission Control.`,
    baPreviewReading: 'Er wordt gelezen wat dit zou doen...',
    baPreviewFailed: 'Wat dit zou doen kon niet gelezen worden, dus er wordt niets aangeboden.',
    baAlready: 'Deze kaart is al gearchiveerd.',
    baHold: n => `Verzenden over ${n} s...`,
    baSending: 'Verzenden...',
    baNewCard: 'Nieuwe kaart',
    baNewWhat: 'Wat er moet gebeuren',
    baNewFor: 'Agent',
    baNewKind: 'Soort',
    baKinds: { ops_analysis: 'Ops-analyse', research: 'Onderzoek', content_draft: 'Contentconcept', code_change: 'Codewijziging' },
    baNewNote: 'Een nieuwe kaart wordt eerst klaargezet voor je goedkeuring: keur hem goed in Mission Control en Hermes zet hem op dit bord.',
    baNewGo: 'Kaart klaarzetten',
    baCancelled: n => `Geannuleerd: "${n}" is niet gewijzigd.`,
    baOk: {
      move: (n, to, w) => `"${n}" verplaatst naar ${statusWord(w, to)}.`,
      assign: n => `"${n}" doorgegeven.`,
      prio: n => `Prioriteit van "${n}" gewijzigd.`,
      labels: n => `Labels van "${n}" gewijzigd.`,
      comment: n => `Gereageerd op "${n}".`,
      edit: n => `"${n}" opgeslagen.`,
      archive: n => `"${n}" gearchiveerd. Terugzetten kan in Mission Control.`,
      trash: n => `"${n}" verwijderd. Terugzetten kan vanuit de Prullenbak in Mission Control.`,
      create: n => `"${n}" klaargezet. Keur hem goed in Mission Control en Hermes zet hem op dit bord.`
    },
    baNo: {
      fail: 'Mission Control nam dat niet aan. Er is niets gewijzigd.',
      unsure: 'Er kwam geen antwoord, dus het is misschien wel of niet gedaan. Het bord wordt opnieuw gelezen: kijk eerst voor je het opnieuw probeert.',
      needs: 'Hiervoor is je passkey nodig, dus dit doe je in Mission Control. Er is niets gewijzigd.',
      refused: 'Mission Control weigerde dit. Er is niets gewijzigd.',
      limit: 'Te veel wijzigingen in korte tijd. Wacht even en probeer het dan opnieuw.',
      gated: 'Deze kaart verplaatsen zet hem weer aan het werk, en dat vraagt je passkey: open hem in Mission Control.',
      children: 'Er zijn nog open subtaken, dus Mission Control weigert. Rond ze daar af of zet ze in de wacht.',
      nomove: 'Geen enkele verplaatsing brengt hem daar: gebruik het menu Acties.',
      labels: 'Mission Control nam dat niet aan. Een deel van de labelwijziging kan wel zijn doorgevoerd: het bord wordt opnieuw gelezen, kijk eerst voor je het opnieuw probeert.',
      stale: 'Opgeslagen, maar het bord kon niet worden ververst. Wat je ziet kan verouderd zijn.',
      changed: 'Deze kaart is gewijzigd (of kon niet opnieuw worden gelezen) voor hij werd opgeslagen, dus er is niets opgeslagen. Open Bewerken opnieuw om de tekst nu te zien.'
    },
    ago: { now: 'zojuist', min: n => `${n} min geleden`, hour: n => `${n} u geleden`, day: n => `${n} d geleden` }
  },
  fr: {
    title: 'Attend votre réponse',
    themeLabel: 'Mission Control papier',
    themeNote: "L’apparence de la console : papier chaud et encre, clair et sombre. Couleurs et polices seulement.",
    asks: plural('1 question', '{n} questions'),
    view: 'Ouvrir',
    tixError: 'Impossible de lire les tickets pour le moment. Une nouvelle tentative suivra.',
    tixPartial: "Certains tickets n’ont pas pu être lus ; d’autres attendent peut-être.",
    ownerTix: 'Les tickets sont réservés au propriétaire.',
    open: 'Ouvrir Mission Control',
    noAddress: 'Ouvrez Mission Control dans votre navigateur pour répondre.',
    active: t => `dernière activité ${t}`,
    untitled: 'Conversation sans titre',
    loading: 'Recherche de ce qui attend...',
    unknown: "Cet Hermes n’indique pas ce qui attend.",
    stale: "Tout n’a pas pu être lu à l’instant ; cette liste est peut-être périmée.",
    owner: 'Ce qui attend est réservé au propriétaire.',
    bar: n => `${n} en attente`,
    more: n => `+${n} de plus, non affichées`,
    moreT: n => `et ${n} de plus : ouvrez Mission Control`,
    u: { d: 'j', h: 'h', m: 'min' },
    high: 'ÉLEVÉE',
    heads: { 'Needs your input': 'Attend votre saisie', 'Needs a capability it does not have': 'Il lui faut une capacité qu’il n’a pas', 'Blocked by a transient failure': 'Bloqué par une panne passagère' },
    ansCred: 'N’écrivez jamais de mots de passe, de clés ou de codes ici. Si on vous en demande un, ouvrez Mission Control.',
    ansWhole: 'Afficher toute la question',
    ansHideWhole: 'Masquer toute la question',
    ansAgain: 'Écrire quand même une nouvelle réponse',
    ansLastOk: t => `Votre réponse à « ${t} » a été envoyée.`,
    ansLastUnsure: t => `Votre réponse à « ${t} » n’a peut-être pas été envoyée. Vérifiez dans Mission Control.`,
    ansLastNo: t => `Votre réponse à « ${t} » n’a pas été envoyée.`,
    ansNeeds: 'Celle-ci demande votre présence dans Mission Control.',
    ansBack: 'Retour aux options',
    ansLabel: 'Votre réponse',
    ansCount: (n, max) => `${n} / ${max}`,
    ansBad: list => `Ces caractères ne peuvent pas être envoyés : ${list}. Retirez-les pour continuer.`,
    ansReview: 'Relire la réponse',
    ansTo: 'À',
    ansAbout: 'Sujet',
    ansWritten: agent => `Ceci part chez ${agent} tel quel.`,
    ansSend: 'Envoyer',
    ansEdit: 'Modifier',
    ansUndo: 'Annuler',
    ansHold: n => `Envoi dans ${n} s. Appuyez sur Annuler pour l\'arrêter.`,
    ansSending: 'Envoi...',
    ansSent: agent => `Envoyé. ${agent} continue.`,
    ansCancelled: 'Annulé. Rien n\'a été envoyé.',
    ansCtl: 'La réponse contient des caractères qui ne peuvent pas être envoyés.',
    ansLimit: 'Limite atteinte. Répondez dans Mission Control avec votre passkey, ou réessayez.',
    ansRefused: 'Mission Control n\'a pas accepté cette réponse. Répondez plutôt dans Mission Control.',
    ansFail: 'Envoi impossible. Répondez dans Mission Control.',
    ansUnsure: 'Aucune réponse n\'est revenue, la réponse est peut-être arrivée ou non. Vérifiez dans Mission Control avant de la renvoyer.',
    kinds: { decision: 'Décision', approval: 'Approbation', fact: 'Fait à renseigner', access: 'Accès à accorder', action: 'Action pour vous', question: 'Question' },
    squadTitle: 'Équipe',
    squadIntro: "Qui est dans l’équipe, ce que fait chacun et les derniers messages de la discussion de groupe.",
    squadLoading: "Chargement de l’équipe...",
    squadError: "Impossible de lire l’équipe pour le moment. Une nouvelle tentative suivra.",
    squadOwner: "L’équipe est réservée au propriétaire.",
    squadEmpty: "Aucun agent dans l’équipe pour l’instant.",
    squadCount: (n, a) => (a === null ? `${n} dans l’équipe` : `${n} dans l’équipe, ${a} au travail`),
    sWork: 'Au travail',
    sWait: 'Attend votre réponse',
    sNone: 'Aucune exécution enregistrée',
    sUnknown: 'État inconnu',
    squadLatest: (room, when) => `Derniers messages dans ${[room, when].filter(Boolean).join(', ')}`,
    squadNoRooms: "Il n’y a pas encore de discussion de groupe.",
    squadNoMsgs: 'Pas encore de messages dans cette discussion.',
    squadPartial: "La discussion de groupe n’a pas pu être lue en entier à l’instant ; cela est peut-être périmé.",
    squadBoards: "Certains tableaux n’ont pas pu être lus ; ce que fait chaque agent est inconnu.",
    squadYou: "Aucun agent ni discussion de groupe ne vous est montré.",
    squadUnsure: "Impossible de lire qui consulte la page ; ce qui est affiché est peut-être incomplet.",
    squadYouChat: "Aucune discussion de groupe ne vous est montrée.",
    squadNoAddr: "Ouvrez Mission Control dans votre navigateur.",
    pageVersion: v => `Page Mission Control ${v}`,
    homeTitle: 'Accueil',
    homeBriefErr: 'Impossible de lire le point pour le moment.',
    details: 'Détails',
    noCause: 'aucune cause indiquée',
    moreOne: 'Plus',
    lessOne: 'Moins',
    showMore: n => `Afficher ${n} de plus`,
    since: d => `depuis ${d}`,
    dayError: "La planification d’aujourd’hui n’a pas pu être lue pour le moment.",
    feedError: "L’activité récente n’a pas pu être lue pour le moment.",
    notToday: "pas celui d’aujourd’hui",
    noTime: 'heure non enregistrée',
    ticketGone: 'Ce ticket n’attend plus votre réponse.',
    ticketNone: 'Ouvrez un ticket depuis Attend votre réponse.',
    ticketTitle: 'Ticket',
    approveHere: 'Ouvrir dans Mission Control pour approuver',
    srcCal: 'AGENDA',
    srcTask: 'TÂCHE',
    quotedFrom: 'Cité du ticket, pas encore envoyé :',
    daySkipped: n => (n === 1 ? "1 entrée n’a pas pu être placée ou lue, elle n’est donc pas affichée." : `${n} entrées n’ont pas pu être placées ou lues, elles ne sont donc pas affichées.`),
    feedNone: 'Aucune carte récente sur les tableaux.',
    feedPartial: "Un tableau au moins n’a pas pu être lu, cette liste est peut-être incomplète. Le journal d’audit n’est pas lu ici.",
    askMore: n => `${n} demandes de plus sur ce ticket : ouvrez Mission Control.`,
    tixMore: (n, all) => `${n} sur ${all} affichés : ouvrez Mission Control pour le reste.`,
    discussBusy: "Terminez d’abord la réponse en cours, ou annulez-la.",
    needsPartial: "Le nombre de demandes qui vous attendent n’est pas complet",
    stuckPill: 'BLOQUÉE',
    errCode: c => (c ? `erreur ${c}` : 'pas de réponse'),
    barTitle: (n, s) => `${n} tickets et ${s} missions bloquées attendent votre réponse`,
    homeUnknown: 'On ne sait pas si la distribution est en pause.',
    homePaused: "La distribution est en pause : aucun nouveau travail n’est confié.",
    projectsTitle: 'Projets',
    projectsIntro: "Vos projets et le tableau Kanban de chacun. Déplacez des cartes, commentez et ajoutez des cartes ici ; ce qui demande votre passkey s’ouvre dans Mission Control.",
    projectsLoading: 'Chargement des projets...',
    projectsError: "Impossible de lire les projets pour le moment. Une nouvelle tentative suivra.",
    projectsEmpty: "Il n’y a pas encore de projet.",
    projectsNoCards: "Les cartes des tableaux n’ont pas pu être lues ; les tableaux et les totaux manquent.",
    projectsPartial: "Un tableau au moins n’a pas pu être lu ; il manque peut-être des cartes.",
    projectNone: 'Ouvrez un projet depuis Projets.',
    projectGone: 'Ce projet est introuvable.',
    projectBoard: n => `Tableau : ${n}`,
    projectNoBoard: "Ce projet n’a pas encore de tableau.",
    boardEmpty: "Il n’y a pas encore de carte sur ce tableau.",
    colEmpty: 'Rien ici',
    filterNone: 'Aucune carte ne correspond aux filtres.',
    filterAll: 'tous',
    filterAgent: 'Agent',
    filterSearch: 'Rechercher des cartes',
    otherStates: n => (n === 1 ? "1 carte dans un autre état n’est pas affichée." : `${n} cartes dans un autre état ne sont pas affichées.`),
    needsN: plural('1 vous attend', '{n} vous attendent'),
    stuckN: plural('1 bloquée', '{n} bloquées'),
    linksN: plural('1 lien', '{n} liens'),
    cardTitle: 'Carte',
    cardUntitled: 'Carte sans titre',
    cardBack: 'Tableau',
    cardNone: 'Ouvrez une carte depuis un tableau.',
    cardGone: "Cette carte est introuvable. Elle a peut-être été déplacée ou supprimée.",
    cardError: "Impossible de lire la carte pour le moment.",
    cardLoading: 'Lecture de la carte...',
    cardNoText: "Rien n’est écrit sur cette carte.",
    cardWaits: 'Attend',
    cardSubs: 'Sous-tâches',
    openTicket: 'Ouvrir le ticket',
    openConsole: 'Ouvrir dans la console',
    updatedAt: t => `Mis à jour ${t}`,
    laneSub: { backlog: 'Créées ; pas encore commencées', needs: 'En pause ; attend une décision de votre part', flight: 'Missions prises en charge par votre équipe', done: 'Terminées aujourd’hui' },
    laneAll: 'Tout ce qui est terminé, le plus récent d’abord',
    badgeQueued: 'En file',
    queuedFor: n => `En file pour ${n}`,
    workingOn: 'En cours',
    noneToday: 'Rien de terminé aujourd’hui',
    earlier: n => `Avant : ${n} terminées \u2192`,
    showAllN: n => `Tout afficher (${n}) \u2192`,
    onlyToday: 'Aujourd’hui seulement',
    doneTodayWord: 'terminées aujourd’hui',
    needYouWord: 'vous attendent',
    flaggedTitle: 'Signalé par Hermes',
    projectAbout: 'À propos de ce projet',
    projectOverview: 'Aperçu',
    projectKanban: 'Kanban',
    baActions: 'Actions',
    baActionsFor: n => `Actions pour ${n}`,
    baClose: 'Fermer',
    baBack: 'Retour',
    baCancel: 'Annuler',
    baDismiss: 'Masquer',
    baMoveTo: 'Déplacer vers',
    baMv: { promote: 'Passer à faire', ready: 'Marquer prête', block: 'Bloquer', review: 'Demander une revue', complete: 'Terminer', changes: 'Demander des changements', resume: 'Débloquer', reopen: 'Rouvrir' },
    baInConsole: 'dans la console',
    baGated: "Remettre au travail une carte en attente ou terminée demande votre passkey : cela s’ouvre dans Mission Control.",
    baSubAssign: 'Assigner...',
    baSubPrio: 'Priorité',
    baSubLabels: 'Étiquettes...',
    baSubEdit: 'Modifier le titre et le texte...',
    baSubComment: 'Commenter...',
    baSubArchive: 'Archiver...',
    baSubTrash: 'Supprimer...',
    baAssignTo: 'Confier à',
    baAssign: 'Assigner',
    baRunningNo: "Une carte en cours change de mains dans Mission Control : son exécution doit d’abord être arrêtée.",
    baBlockedNo: "Confier une carte bloquée la remet au travail, ce qui demande votre passkey : faites-le dans Mission Control.",
    baPrio: { 0: 'Basse', 1: 'Normale', 2: 'Élevée', 3: 'Urgente' },
    baLabelNone: 'Pas encore d’étiquettes.',
    baLabelAdd: 'Ajouter des étiquettes',
    baLabelHint: 'lettres, chiffres, - et _ ; jusqu’à 12',
    baLabelBad: x => `« ${x} » n’est pas une étiquette : lettres, chiffres, tirets et tirets bas, en commençant par une lettre ou un chiffre.`,
    baRemove: x => `Retirer l’étiquette ${x}`,
    baAdd: 'Ajouter',
    baEditReading: 'Lecture de la carte...',
    baEditFailed: "Impossible de lire la carte : rien ne peut être enregistré.",
    baTitleLabel: 'Titre',
    baBodyLabel: 'Texte',
    baRefresh: 'Relire le tableau',
    baBodyLong: n => `Ce texte dépasse ${n} caractères : il ne se modifie pas ici, utilisez Mission Control. Le titre peut encore être changé.`,
    baSave: 'Enregistrer',
    baCommentLabel: 'Commentaire',
    baSend: 'Envoyer le commentaire',
    baUnblockWord: "Un commentaire qui commence par UNBLOCK: remet une carte en attente au travail. Cela se règle dans Mission Control.",
    baConfirmBlock: n => `Bloquer « ${n} » ?`,
    baBlockWarn: 'Pour la débloquer, il faudra votre passkey, dans Mission Control.',
    baArchive: 'Archiver',
    baTrash: 'Supprimer',
    baConfirmArchive: n => `Archiver « ${n} » ?`,
    baConfirmTrash: n => `Supprimer « ${n} » ? Elle va dans la Corbeille de Mission Control.`,
    baPreviewReading: 'Lecture de ce que cela ferait...',
    baPreviewFailed: "Impossible de lire ce que cela ferait : rien n’est proposé.",
    baAlready: 'Cette carte est déjà archivée.',
    baHold: n => `Envoi dans ${n} s...`,
    baSending: 'Envoi...',
    baNewCard: 'Nouvelle carte',
    baNewWhat: 'Ce qu’il faut faire',
    baNewFor: 'Agent',
    baNewKind: 'Type',
    baKinds: { ops_analysis: 'Analyse ops', research: 'Recherche', content_draft: 'Brouillon de contenu', code_change: 'Modification de code' },
    baNewNote: "Une nouvelle carte est d’abord soumise à votre approbation : approuvez-la dans Mission Control et Hermes la place sur ce tableau.",
    baNewGo: 'Soumettre la carte',
    baCancelled: n => `Annulé : « ${n} » n’a pas été modifiée.`,
    baOk: {
      move: (n, to, w) => `« ${n} » déplacée vers ${statusWord(w, to)}.`,
      assign: n => `« ${n} » confiée.`,
      prio: n => `Priorité de « ${n} » modifiée.`,
      labels: n => `Étiquettes de « ${n} » modifiées.`,
      comment: n => `Commentaire ajouté à « ${n} ».`,
      edit: n => `« ${n} » enregistrée.`,
      archive: n => `« ${n} » archivée. Elle peut être restaurée dans Mission Control.`,
      trash: n => `« ${n} » supprimée. Elle peut être restaurée depuis la Corbeille de Mission Control.`,
      create: n => `« ${n} » soumise. Approuvez-la dans Mission Control et Hermes la place sur ce tableau.`
    },
    baNo: {
      fail: "Mission Control n’a pas accepté. Rien n’a été modifié.",
      unsure: "Aucune réponse n’est venue : c’est peut-être fait, peut-être pas. Le tableau est relu : regardez avant de réessayer.",
      needs: "Cela demande votre passkey : cela se fait dans Mission Control. Rien n’a été modifié.",
      refused: 'Mission Control a refusé. Rien n’a été modifié.',
      limit: 'Trop de modifications en peu de temps. Attendez un instant, puis réessayez.',
      gated: "Déplacer cette carte la remet au travail, ce qui demande votre passkey : ouvrez-la dans Mission Control.",
      children: 'Elle a encore des sous-tâches ouvertes : Mission Control refuse. Terminez-les ou mettez-les en attente là-bas.',
      nomove: "Aucun déplacement ne l’amène là : utilisez son menu Actions.",
      labels: "Mission Control n’a pas accepté. Une partie du changement d’étiquettes a peut-être été faite : le tableau est relu, regardez avant de réessayer.",
      stale: "Enregistré, mais le tableau n’a pas pu être actualisé. Ce que vous voyez peut être périmé.",
      changed: "Cette carte a changé (ou n’a pas pu être relue) avant l’enregistrement : rien n’a été enregistré. Rouvrez Modifier pour voir son texte actuel."
    },
    ago: { now: "à l’instant", min: n => `il y a ${n} min`, hour: n => `il y a ${n} h`, day: n => `il y a ${n} j` }
  }
}

const langOf = code => {
  const two = String(code || '').slice(0, 2).toLowerCase()

  return STRINGS[two] ? two : null
}


// The console's own words: the English text is the key and the row is copied from i18n/nl.tsv and i18n/fr.tsv as it stands (a plural row is "one || other", its
// key the plural English; the one row the console has no text for is the last). tests/test_m579_app_design_parity.py checks every row against the catalogs.
const X = {
  nl: {
    'Aging': 'Lang wachtend',
    'And {n} missions are stuck: nothing has moved them for days.': 'En {n} missie zit vast: er is al dagen niets mee gebeurd. || En {n} missies zitten vast: er is al dagen niets mee gebeurd.',
    'Another mission\'s workspace': 'Werkruimte van een andere missie',
    'Asked by the console': 'Gevraagd door de console',
    'At risk': 'In gevaar',
    'Attached to another mission': 'Bij een andere missie gevoegd',
    'Attached to this mission': 'Bij deze missie gevoegd',
    'Blocked': 'Geblokkeerd',
    'Blockers / failures': 'Blokkades / fouten',
    'Blocks {n}': 'Blokkeert {n}',
    'Blocks {n} ({bases})': 'Blokkeert {n} ({bases})',
    'Chief-of-staff brief': 'Briefing van de stafchef',
    'Clear': 'Wissen',
    'Discuss with {name}': 'Bespreken met {name}',
    'Each ticket is one thing an agent created and needs from you. A ticket can hold several asks; clear them and the agent continues.': 'Elk ticket is één ding dat een agent aanmaakte en van jou nodig heeft. Een ticket kan meerdere vragen bevatten; ruim ze op en de agent gaat verder.',
    'Filed as a question': 'Als vraag ingediend',
    'Files it names': 'Bestanden die ze noemt',
    'Filter by label': 'Op label filteren',
    'Generated ': 'Gemaakt ',
    'Good afternoon': 'Goedemiddag',
    'Good evening': 'Goedenavond',
    'Good morning': 'Goedemorgen',
    'In your own words. It reaches the agent unedited.': 'In je eigen woorden. Het bereikt de agent onbewerkt.',
    'Labels': 'Labels',
    'Marked high with no reason given, shown as normal.': 'Als hoog gemarkeerd zonder reden, getoond als normaal.',
    'Needs attention': 'Aandacht nodig',
    'Needs your decision': 'Wacht op jouw beslissing',
    'Needs-you asks are unavailable': 'Vragen die op jou wachten zijn niet beschikbaar',
    'No approval, decision, or answer is waiting on you.': 'Er wacht geen goedkeuring, beslissing of antwoord op jou.',
    'No daily brief has been generated and ingested yet': 'Er is nog geen dagelijkse briefing gemaakt en ingelezen',
    'No label': 'Geen label',
    'No ticket carries the chosen labels.': 'Geen enkel ticket heeft de gekozen labels.',
    'None reported.': 'Niets gemeld.',
    'Not read by the brief: {names}': 'Niet gelezen door de briefing: {names}',
    'Not read: {reason}': 'Niet gelezen: {reason}',
    'Nothing has moved it for days. No agent is asking you for anything.': 'Er is al dagen niets mee gebeurd. Geen enkele agent vraagt je iets.',
    'Nothing has moved them for days. No agent is asking you for anything.': 'Er is al dagen niets mee gebeurd. Geen enkele agent vraagt je iets.',
    'Nothing has moved these cards for days, so the console is asking. No agent asked for anything.': 'Er is al dagen niets met deze kaarten gebeurd, dus de console vraagt het. Geen enkele agent vroeg iets.',
    'Nothing has moved this card for days, so the console is asking. No agent asked for anything.': 'Er is al dagen niets met deze kaart gebeurd, dus de console vraagt het. Geen enkele agent vroeg iets.',
    'Nothing here is aging.': 'Hier loopt niets op.',
    'Nothing is scheduled for today.': 'Voor vandaag staat niets gepland.',
    'Nothing is waiting on you.': 'Er wacht niets op jou.',
    'Nothing is written on this card beyond its title and the line above.': 'Op deze kaart staat niets behalve de titel en de regel hierboven.',
    'Nothing needs your input': 'Niets heeft je input nodig',
    'On track': 'Op koers',
    'Open the mission {thing}': 'Open de missie {thing}',
    'Open tickets →': 'Tickets openen →',
    'Or answer in your own words': 'Of antwoord in je eigen woorden',
    'Paused': 'Gepauzeerd',
    'Priorities': 'Prioriteiten',
    'Read all ({n} characters)': 'Lees alles ({n} tekens)',
    'Read the briefing': 'Lees de briefing',
    'Reading the activity record': 'Het activiteitenlogboek wordt gelezen',
    'Reading the briefing': 'De briefing wordt gelezen',
    'Reading the calendar and tasks': 'De agenda en taken worden gelezen',
    'Reading the decision queue': 'De wachtrij met beslissingen wordt gelezen',
    'Reading the latest brief': 'De laatste briefing wordt gelezen',
    'Recent activity': 'Recente activiteit',
    'Recommended': 'Aanbevolen',
    'Recommended next action': 'Aanbevolen volgende stap',
    'Sent to the agent\'s own thread, as written, before the task leaves blocked.': 'Wordt zoals geschreven naar de eigen thread van de agent gestuurd, voordat de taak uit geblokkeerd gaat.',
    'Show all {n}': 'Toon alle {n}',
    'Show less': 'Minder tonen',
    'The agent\'s last word': 'Het laatste woord van de agent',
    'The briefing': 'De briefing',
    'The briefing could not be read: {error}': 'De briefing kon niet worden gelezen: {error}',
    'The lane answered without a count, so no number is claimed for it.': 'De rij antwoordde zonder aantal, dus er wordt geen getal beweerd.',
    'The needs-you count was not reported': 'Het aantal vragen dat op jou wacht is niet gemeld',
    'This mission\'s workspace': 'Werkruimte van deze missie',
    'Tickets waiting on you': 'Tickets die op jou wachten',
    'Today': 'Vandaag',
    'Today\'s schedule': 'Planning van vandaag',
    'Top priorities': 'Belangrijkste prioriteiten',
    'Try again': 'Opnieuw proberen',
    'View full calendar →': 'Volledige agenda bekijken →',
    'View mission →': 'Missie bekijken →',
    'Waiting on you': 'Wacht op jou',
    'Waiting over {time}': 'Wacht al meer dan {time}',
    'Waiting {time}': '{time} aan het wachten',
    'Your agents opened these: an approval, a decision, or an answer only you can give.': 'Je agents hebben deze geopend: een goedkeuring, een beslissing of een antwoord dat alleen jij kunt geven.',
    'Your answer to the question, in your own words': 'Jouw antwoord op de vraag, in je eigen woorden',
    'Your decision': 'Jouw beslissing',
    'all day': 'de hele dag',
    'due today': 'vandaag aan de beurt',
    'nothing is waiting on you': 'er wacht niets op jou',
    'overdue': 'te laat',
    'waiting {time}': '{time} aan het wachten',
    '{asks} across it.': '{asks} verdeeld over dit ticket.',
    '{asks} across them.': '{asks} verdeeld over deze tickets.',
    '{name}\'s workspace': 'Werkruimte van {name}',
    '{n} HIGH': '{n} HOOG',
    '{n} answers to go': '{n} antwoord te gaan || {n} antwoorden te gaan',
    '{n} asks': '{n} vraag || {n} vragen',
    '{n} awaiting you': '{n} in afwachting op jou',
    '{n} days': '{n} dag || {n} dagen',
    '{n} marked high priority by their agents': '{n} door de agent met hoge prioriteit gemarkeerd || {n} door hun agents met hoge prioriteit gemarkeerd',
    '{n} stuck missions': '{n} vastzittende missie || {n} vastzittende missies',
    '{n} stuck missions to look at': '{n} vastzittende missie om naar te kijken || {n} vastzittende missies om naar te kijken',
    '{n} tickets need your input': '{n} ticket heeft je input nodig || {n} tickets hebben je input nodig',
    'under a minute': 'minder dan een minuut',
    '{who} has made no progress on this card since {since}.': '{who} heeft op deze kaart geen voortgang gemaakt sinds {since}.',
    '{who} has made no progress on this card.': '{who} heeft op deze kaart geen voortgang gemaakt.',
    'The card is {status}.': 'De kaart is {status}.',
    'View the mission': 'Missie bekijken',
    'Nobody': 'Niemand',
    'Open in Mission Control': 'Openen in Mission Control',
    'Backlog': 'Backlog',
    'Needs you': 'Wacht op jou',
    'In flight': 'Onderweg',
    'Done': 'Afgerond',
    'Unassigned': 'Niet toegewezen',
    'Triage': 'Triage',
    'Todo': 'Te doen',
    'Scheduled': 'Gepland',
    'Ready': 'Gereed',
    'Running': 'Uitvoeren',
    'Review': 'Review',
    'Refresh': 'Vernieuwen',
    'Comments': 'Opmerkingen',
    'Description': 'Beschrijving',
    'Runs': 'Uitvoeringen',
    'High': 'Hoog',
    'Urgent': 'Urgent',
    'Search': 'Zoeken',
    'Stuck · no progress': 'Vast · geen voortgang',
    'Stuck for {days}d · no progress': 'Al {days}d vast · geen voortgang',
    '{n} cards': '{n} kaart || {n} kaarten',
    'Held: {words}': 'Tegengehouden: {words}',
    '{n} comments': '{n} opmerking || {n} opmerkingen',
    'Discarded': 'Weggegooid'
  },
  fr: {
    'Aging': 'Anciens',
    'And {n} missions are stuck: nothing has moved them for days.': 'Et {n} mission est bloquée : rien n’a bougé depuis des jours. || Et {n} missions sont bloquées : rien n’a bougé depuis des jours.',
    'Another mission\'s workspace': 'Espace de travail d’une autre mission',
    'Asked by the console': 'Demandé par la console',
    'At risk': 'À risque',
    'Attached to another mission': 'Joint à une autre mission',
    'Attached to this mission': 'Joint à cette mission',
    'Blocked': 'Bloqué',
    'Blockers / failures': 'Blocages / échecs',
    'Blocks {n}': 'Bloque {n}',
    'Blocks {n} ({bases})': 'Bloque {n} ({bases})',
    'Chief-of-staff brief': 'Brief du chef de cabinet',
    'Clear': 'Effacer',
    'Discuss with {name}': 'En discuter avec {name}',
    'Each ticket is one thing an agent created and needs from you. A ticket can hold several asks; clear them and the agent continues.': 'Chaque ticket est une chose qu’un agent a créée et attend de vous. Un ticket peut contenir plusieurs demandes ; réglez-les et l’agent continue.',
    'Filed as a question': 'Déposée comme question',
    'Files it names': 'Fichiers qu’elle nomme',
    'Filter by label': 'Filtrer par étiquette',
    'Generated ': 'Généré ',
    'Good afternoon': 'Bon après-midi',
    'Good evening': 'Bonsoir',
    'Good morning': 'Bonjour',
    'In your own words. It reaches the agent unedited.': 'Avec vos propres mots. Cela parvient à l’agent tel quel.',
    'Labels': 'Étiquettes',
    'Marked high with no reason given, shown as normal.': 'Marquée haute sans raison indiquée, affichée comme normale.',
    'Needs attention': 'À surveiller',
    'Needs your decision': 'Attend votre décision',
    'Needs-you asks are unavailable': 'Les demandes qui vous attendent sont indisponibles',
    'No approval, decision, or answer is waiting on you.': 'Aucune approbation, décision ou réponse n’attend de vous.',
    'No daily brief has been generated and ingested yet': 'Aucun brief quotidien n’a encore été généré et intégré',
    'No label': 'Aucune étiquette',
    'No ticket carries the chosen labels.': 'Aucun ticket ne porte les étiquettes choisies.',
    'None reported.': 'Rien de signalé.',
    'Not read by the brief: {names}': 'Non lu par le brief : {names}',
    'Not read: {reason}': 'Non lu : {reason}',
    'Nothing has moved it for days. No agent is asking you for anything.': 'Rien n’a bougé depuis des jours. Aucun agent ne vous demande rien.',
    'Nothing has moved them for days. No agent is asking you for anything.': 'Rien n’a bougé depuis des jours. Aucun agent ne vous demande rien.',
    'Nothing has moved these cards for days, so the console is asking. No agent asked for anything.': 'Rien n’a fait avancer ces cartes depuis des jours, donc la console pose la question. Aucun agent n’a rien demandé.',
    'Nothing has moved this card for days, so the console is asking. No agent asked for anything.': 'Rien n’a fait avancer cette carte depuis des jours, donc la console pose la question. Aucun agent n’a rien demandé.',
    'Nothing here is aging.': 'Rien ici n’est ancien.',
    'Nothing is scheduled for today.': 'Rien n’est planifié pour aujourd’hui.',
    'Nothing is waiting on you.': 'Rien n’attend votre réponse.',
    'Nothing is written on this card beyond its title and the line above.': 'Rien n’est écrit sur cette carte en dehors de son titre et de la ligne ci-dessus.',
    'Nothing needs your input': 'Rien n’attend votre avis',
    'On track': 'En bonne voie',
    'Open the mission {thing}': 'Ouvrir la mission {thing}',
    'Open tickets →': 'Ouvrir les tickets →',
    'Or answer in your own words': 'Ou répondez avec vos propres mots',
    'Paused': 'En pause',
    'Priorities': 'Priorités',
    'Read all ({n} characters)': 'Tout lire ({n} caractères)',
    'Read the briefing': 'Lire le brief',
    'Reading the activity record': 'Lecture du journal d’activité',
    'Reading the briefing': 'Lecture du brief',
    'Reading the calendar and tasks': 'Lecture de l’agenda et des tâches',
    'Reading the decision queue': 'Lecture de la file des décisions',
    'Reading the latest brief': 'Lecture du dernier brief',
    'Recent activity': 'Activité récente',
    'Recommended': 'Recommandé',
    'Recommended next action': 'Prochaine action recommandée',
    'Sent to the agent\'s own thread, as written, before the task leaves blocked.': 'Envoyée telle quelle dans le fil propre de l’agent, avant que la tâche ne quitte l’état bloqué.',
    'Show all {n}': 'Tout afficher ({n})',
    'Show less': 'Voir moins',
    'The agent\'s last word': 'Le dernier mot de l’agent',
    'The briefing': 'Le brief',
    'The briefing could not be read: {error}': 'Le brief n’a pas pu être lu : {error}',
    'The lane answered without a count, so no number is claimed for it.': 'La file a répondu sans nombre, donc aucun chiffre n’est avancé.',
    'The needs-you count was not reported': 'Le nombre de demandes qui vous attendent n’a pas été signalé',
    'This mission\'s workspace': 'Espace de travail de cette mission',
    'Tickets waiting on you': 'Tickets en attente de votre réponse',
    'Today': 'Aujourd’hui',
    'Today\'s schedule': 'Planning d’aujourd’hui',
    'Top priorities': 'Priorités principales',
    'Try again': 'Réessayer',
    'View full calendar →': 'Voir l’agenda complet →',
    'View mission →': 'Voir la mission →',
    'Waiting on you': 'Vous attend',
    'Waiting over {time}': 'En attente depuis plus de {time}',
    'Waiting {time}': 'En attente depuis {time}',
    'Your agents opened these: an approval, a decision, or an answer only you can give.': 'Vos agents les ont ouverts : une approbation, une décision ou une réponse que vous seul pouvez donner.',
    'Your answer to the question, in your own words': 'Votre réponse à la question, avec vos propres mots',
    'Your decision': 'Votre décision',
    'all day': 'toute la journée',
    'due today': 'à faire aujourd’hui',
    'nothing is waiting on you': 'rien n’attend votre réponse',
    'overdue': 'en retard',
    'waiting {time}': 'en attente depuis {time}',
    '{asks} across it.': '{asks} réparties sur ce ticket.',
    '{asks} across them.': '{asks} réparties sur ces tickets.',
    '{name}\'s workspace': 'Espace de travail de {name}',
    '{n} HIGH': '{n} HAUTE',
    '{n} answers to go': '{n} réponse restante || {n} réponses restantes',
    '{n} asks': '{n} demande || {n} demandes',
    '{n} awaiting you': '{n} en attente de vous',
    '{n} days': '{n} jour || {n} jours',
    '{n} marked high priority by their agents': '{n} marqué en priorité haute par son agent || {n} marqués en priorité haute par leurs agents',
    '{n} stuck missions': '{n} mission bloquée || {n} missions bloquées',
    '{n} stuck missions to look at': '{n} mission bloquée à examiner || {n} missions bloquées à examiner',
    '{n} tickets need your input': '{n} ticket attend votre avis || {n} tickets attendent votre avis',
    'under a minute': 'moins d’une minute',
    '{who} has made no progress on this card since {since}.': '{who} n’a pas avancé sur cette carte depuis {since}.',
    '{who} has made no progress on this card.': '{who} n’a pas avancé sur cette carte.',
    'The card is {status}.': 'La carte est {status}.',
    'View the mission': 'Voir la mission',
    'Nobody': 'Personne',
    'Open in Mission Control': 'Ouvrir dans Mission Control',
    'Backlog': 'Backlog',
    'Needs you': 'Attend votre réponse',
    'In flight': 'En cours',
    'Done': 'Terminé',
    'Unassigned': 'Non assignée',
    'Triage': 'Tri',
    'Todo': 'À faire',
    'Scheduled': 'Planifié',
    'Ready': 'Prêt',
    'Running': 'Exécution',
    'Review': 'Revue',
    'Refresh': 'Actualiser',
    'Comments': 'Commentaires',
    'Description': 'Description',
    'Runs': 'Exécutions',
    'High': 'Élevé',
    'Urgent': 'Urgente',
    'Search': 'Rechercher',
    'Stuck · no progress': 'Bloquée · aucune progression',
    'Stuck for {days}d · no progress': 'Bloquée depuis {days} j · aucune progression',
    '{n} cards': '{n} carte || {n} cartes',
    'Held: {words}': 'Retenue : {words}',
    '{n} comments': '{n} commentaire || {n} commentaires',
    'Discarded': 'Écarté'
  }
}
// w('English', {slot: value}, 'singular English for a count of one'): the console's text in this page's language, English being the key.
const wordsOf = lang => (key, v, one) => {
  let s = lang !== 'en' && Object.hasOwn(X[lang], key) ? X[lang][key] : v && v.n === 1 && one ? one : key

  if (s.includes(' || ')) s = s.split(' || ')[v && v.n === 1 ? 0 : 1]

  return v ? s.replace(/\{(\w+)\}/g, (m, k) => (Object.hasOwn(v, k) ? String(v[k]) : m)) : s
}
for (const k of ['en', 'nl', 'fr']) STRINGS[k].w = wordsOf(k)

// The console's palette as the app's theme model wants it; listed, never chosen for anyone. `primary` is the console's brown, not the ink, so a
// chat link reads as a link. Colours and system fonts only.
const PAPER = {
  background: '#FAF8F3', foreground: '#1A1915', card: '#FFFFFF', cardForeground: '#1A1915', muted: '#F1EEE6', mutedForeground: '#6B6659',
  popover: '#FFFFFF', popoverForeground: '#1A1915', primary: '#8A5A0F', primaryForeground: '#FFFFFF', secondary: '#EEE9DC', secondaryForeground: '#3D392F',
  accent: '#EEE9DC', accentForeground: '#1A1915', border: '#E7E1D1', input: '#8A8374', ring: '#1A1915', midground: '#1A1915',
  destructive: '#A8402F', destructiveForeground: '#FFFFFF', sidebarBackground: '#FFFFFF', sidebarBorder: '#E7E1D1', userBubble: '#EEE9DC', userBubbleBorder: '#E7E1D1'
}

const INK = {
  background: '#141210', foreground: '#E8E6E0', card: '#1C1A17', cardForeground: '#E8E6E0', muted: '#26231F', mutedForeground: '#9A9585',
  popover: '#221F1B', popoverForeground: '#E8E6E0', primary: '#C08A40', primaryForeground: '#141210', secondary: '#2C2924', secondaryForeground: '#C0BBAF',
  accent: '#2C2924', accentForeground: '#E8E6E0', border: '#34302A', input: '#80786A', ring: '#E8E6E0', midground: '#E8E6E0',
  destructive: '#E07A64', destructiveForeground: '#141210', sidebarBackground: '#1C1A17', sidebarBorder: '#34302A', userBubble: '#2C2924', userBubbleBorder: '#34302A'
}

const FONTS = {
  fontSans: '"Instrument Sans", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  fontMono: 'ui-monospace, "SFMono-Regular", "Cascadia Mono", Menlo, Consolas, monospace'
}

const browserLang = () => langOf(typeof navigator === 'object' && navigator ? navigator.language : '') || 'en'

// Set by register(); the page reads the console through it.
let CTX = null

const enc = encodeURIComponent
// A hung request ends as a failed read, never as "Looking..." for ever.
const within = (promise, ms = LIMIT) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timed out')), ms)

    promise.then(
      v => (clearTimeout(timer), resolve(v)),
      e => (clearTimeout(timer), reject(e))
    )
  })
// ctx.rest takes no AbortSignal, only `timeoutMs`: that asks the app to give up; `within` is the backstop.
const get = path => within(CTX.rest(path, { method: 'GET', timeoutMs: LIMIT }))
const isObj = v => Boolean(v) && typeof v === 'object'
// Bidi overrides in server text (a channel name anyone can set) are dropped.
const text = v => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u202A-\u202E\u2066-\u2069]/g, '') : '')
// The REST door throws "<status>: <body>" with `statusCode`; Electron wraps it as "Error invoking remote method ...: Error: 403: ...".
const statusOf = err => {
  const n = Number(isObj(err) && (err.statusCode || err.status))

  return n > 0 ? n : Number((/(?:^|Error:\s*)(?:HTTP\s*)?(\d{3})\b/.exec(String((isObj(err) && err.message) || err || '')) || [])[1]) || 0
}

// Why a read failed, as one short plain line: the status (statusOf) and/or the error's own words, cut; anything token-like is blanked.
const causeOf = (t, err) => {
  const n = statusOf(err)
  const raw = text(isObj(err) && typeof err.message === 'string' ? err.message : typeof err === 'string' ? err : '').replace(/[\u0000-\u001f\u007f]+/g, ' ')
  const msg = cut(raw.replace(/(?:Bearer|Basic)\s+\S+|(?:token|key|secret|password|authorization)=\S+|[A-Za-z0-9_-]{32,}/gi, '…').replace(/\s+/g, ' ').trim(), 140)

  return [n ? t.errCode(n) : '', msg].filter(Boolean).join(' · ') || t.noCause
}
// A "could not be read" line with the real cause folded under a small "Details" (never open by itself).
const failed = (t, key, k, err, style) =>
  h('div', { key, style: flex('0.2rem') },
    h('p', { role: 'status', style: { ...(style || {}), margin: 0 } }, t[k]),
    h('details', { style: { fontSize: '0.75rem', color: 'var(--ui-text-tertiary)' } }, h('summary', { style: { cursor: 'pointer' } }, t.details), h('span', { dir: 'auto', style: { overflowWrap: 'anywhere', display: 'block' } }, causeOf(t, err))))

// The console's address, only if it is a plain http(s) address with no user name or password in it.
const safeUrl = found => {
  try {
    const u = new URL(found)

    return (u.protocol === 'http:' || u.protocol === 'https:') && !u.username && !u.password && u.hostname ? u.href : null
  } catch (err) {
    return null
  }
}

// Hermes' times are seconds; a value in milliseconds is read as such.
const secondsOf = n => (n > 1e11 ? n / 1000 : n)

const urlOf = a => safeUrl(isObj(a) && typeof a.console_url === 'string' ? a.console_url : '')
const addr = () => get('/ticket-notify/status').then(urlOf, () => null)

// What a ticket's card shows, from fields GET /tickets already has: its first open ask (the server's own `what`, `type`, `reason`).
const cut = (s, n) => {
  const a = Array.from(s)
  return a.length > n ? a.slice(0, n).join('').trimEnd() + '…' : s
}
// Plain text from a markdown reason: only list, heading and quote leaders, **bold** and `code` marks go; a real "-5%" or "2*3" stays.
const plain = s => s.replace(/^[ \t]*(?:[-*+]|#{1,6}|>)[ \t]+/gm, '').replace(/\*\*(.+?)\*\*/g, '$1')
// The console's own rule for lettered decisions in a one-line reason ("Which? A deck - A1 x (recommended), or A2 y. B timing - B1 ..., or B2 ..."),
// ported as it is (tickets.js reasonDecisions): at least two decisions, a head each, codes 1, 2, ... in order. Anything less is plain text.
const END = /([.!?])(["'”’)\]]*)\s+(?=["'“‘(\[]?[A-Z])/g
const NOT_END = /(?:^|[\s(])(?:e\.g|i\.e|cf|vs|approx|incl|Mr|Mrs|Ms|Dr|[A-Z])$/
const HEAD = /(^|[.:;!?)"'”’]\s+)([A-Z]) ([A-Za-z][^/\\:;.!?()[\]{}<>`|*#=\n]{0,78}?) [-–—] (?=\2[1-9][\s:,])/g
const sentenceEnds = s => {
  const ends = []
  let from = 0
  for (const m of s.matchAll(END)) {
    if (m[1] === '.' && NOT_END.test(s.slice(from, m.index))) continue
    const end = m.index + m[1].length + m[2].length
    if (s.slice(from, end).trim()) ends.push(end)
    from = m.index + m[0].length
  }
  if (s.slice(from).trim()) ends.push(s.length)
  return ends
}
const optionsOf = (L, body) => {
  const marks = [...body.matchAll(new RegExp('(^|,\\s+or\\s+|,\\s+|;\\s+|\\s+or\\s+|\\s+[·•|]\\s+)' + L + '([1-9])(?=[\\s:,])', 'g'))]
  if (marks.length < 2 || marks[0].index !== 0) return null
  const list = []
  for (let i = 0; i < marks.length; i++) {
    const m = marks[i]
    const w = body.slice(m.index + m[0].length, i + 1 < marks.length ? marks[i + 1].index : body.length).replace(/^[\s:,]+|[\s,;·•|]+$/g, '')
    if (Number(m[2]) !== i + 1 || w.length < 2) return null
    list.push({ code: L + m[2], w })
  }
  return list
}
// An option's words as the console draws them (choiceParts): no ** or ` marks and, on the one recommended option, the word cut out and its aside kept.
const words = (w, mark) => {
  w = w.replace(/\*\*|`/g, '')

  return (mark ? w.replace(/\s*\(recommended\)/gi, '').replace(/\(recommended\b[\s;,:–—-]*/gi, '(').replace(/\(\)/g, '').replace(/^recommended\b[\s,:;-]*/i, '') : w).replace(/\s+/g, ' ').trim()
}
const decideLine = said => {
  const heads = [...said.matchAll(HEAD)].map(m => ({ letter: m[2], label: m[3].trim(), before: m.index + m[1].replace(/\s+$/, '').length, from: m.index + m[0].length }))
  if (heads.length < 2 || heads.some((x, i) => x.letter !== String.fromCharCode(65 + i))) return null
  const groups = []
  let after = ''
  for (let i = 0; i < heads.length; i++) {
    const last = i === heads.length - 1
    let body = said.slice(heads[i].from, last ? said.length : heads[i + 1].before)
    const ends = sentenceEnds(body)
    if (!ends.length || (!last && ends.length !== 1)) return null
    if (last) {
      after = body.slice(ends[0]).trim()
      body = body.slice(0, ends[0])
    }
    const list = optionsOf(heads[i].letter, body.trim())
    if (!list) return null
    groups.push({ letter: heads[i].letter, label: heads[i].label, opts: list })
  }
  return { before: said.slice(0, heads[0].before).trim(), groups, after }
}
// What the console reads of a reason's lines (tickets.js letteredChoices, singleCodedChoice, reasonWithoutOptions), as it reads them: lettered lines
// A, B, ... in order, each with its own codes (`A Data: A1 x · A2 y`) or with its codes on the line below, one such line alone, or lettered options.
// The console also reads "1 = x" and numbered lines; those stay plain text here.
const LETTER = /^[\s>*+-]*(?:\*\*)?([A-H])(?:\*\*)?(?:\s*[.):\]]\s+|\s+[-–—]\s+|\s*:\s+|\s+(?=\S))(\S.*)$/
const NUMBER = /^\s*(?:\*\*)?([1-9])(?:\*\*)?(?:[.)]\s+|\s+[-–—:]\s+|\s+(?=[A-Z"“'(*]))(\S.*)$/
const LEAD = /^[\s>*+-]+/
const DECISIONS = /\b(two|three|four|five|six|several|\d+)\s+decisions\b/i
const ONE_OF = /\b(one letter|one number|pick one|choose one|reply\s+["“']?[A-H1-9]["”']?\s+or\s+["“']?[A-H1-9])/i
const below = (L, s) => new RegExp('^' + L + '1(?=[\\s:,]).*[\\s|·•,;]' + L + '2(?=[\\s:,])').test(s.replace(LEAD, ''))
const rec1 = w => /^\(?recommended\b|\(recommended\b/i.test(w)
const runOf = lines => {
  let run = []
  let filled = 0 // the next line that is not blank, found once for a whole run of blank lines
  for (let i = 0; i < lines.length; i++) {
    const m = LETTER.exec(lines[i])
    const last = run[run.length - 1]
    if (m && m[1] === String.fromCharCode(65 + run.length)) { run.push({ letter: m[1], text: m[2].trim(), at: i }); continue }
    if (last && !last.below && below(last.letter, lines[i])) { last.below = lines[i].replace(LEAD, '').trim(); continue }
    if (last && !lines[i].trim()) {
      if (last.below) continue
      if (i >= filled) for (filled = i + 1; filled < lines.length && !lines[filled].trim(); filled++);
      if (filled < lines.length && below(last.letter, lines[filled])) continue
    }
    if (run.length >= 2) break
    if (!lines[i].trim() && run.length) continue
    run = m && m[1] === 'A' ? [{ letter: 'A', text: m[2].trim(), at: i }] : []
  }
  return run.length >= 2 && run.length <= 8 ? run : null
}
const codedLine = it => {
  const f = new RegExp('(^|[\\s(:*])' + it.letter + '1(?=[\\s:,)])').exec(it.text)
  const from = f ? f.index + f[1].length : 0
  const opts = f && optionsOf(it.letter, it.text.slice(from))
  return opts ? { letter: it.letter, label: it.text.slice(0, from).replace(/[*_`]+/g, '').replace(/[\s:,;–—-]+$/, '').trim(), opts } : null
}
const lettered = said => {
  const lines = said.split('\n')
  const run = runOf(lines)
  if (!run) {
    const found = lines.map(l => LETTER.exec(l)).filter(m => m && m[1] === 'A')
    const d = found.length === 1 ? codedLine({ letter: 'A', text: found[0][2].trim() }) : null

    return d && d.label.length <= 40 && !/[.!?]/.test(d.label) && d.opts.filter(o => rec1(o.w)).length < 2 ? [d] : null
  }
  let unread = false
  const got = run.map(it => {
    const own = codedLine(it)
    if (!it.below) return own
    const under = optionsOf(it.letter, it.below)
    if (!under) { unread = true; return null }
    if (!own) return { letter: it.letter, label: it.text.replace(/\*\*|`/g, '').replace(/[\s:,;–—-]+$/, '').trim(), opts: under }
    if (own.opts.map(o => o.code).join(' ') !== under.map(o => o.code).join(' ')) unread = true
    return own
  })
  if (unread) return null
  if (got.every(Boolean)) return got
  if (got.some(Boolean)) return null
  if (DECISIONS.test(lines.slice(0, run[0].at).join('\n')) && !ONE_OF.test(said)) return null
  const opts = run.map(it => ({ code: it.letter, w: it.text }))

  return opts.some(o => /^[a-z]/.test(o.w)) || opts.filter(o => rec1(o.w)).length > 1 ? null : [{ letter: '', label: '', opts }]
}
// The reason without the lines that are the options (reasonWithoutOptions); a one-line reason is kept whole.
const without = (said, gs) => {
  if (!said.includes('\n')) return said
  const texts = new Set()
  const codes = new Set()
  gs.forEach(g => { g.letter && codes.add(g.letter); g.opts.forEach(o => texts.add(o.w.trim())) })
  const kept = []
  for (const l of said.split('\n')) {
    const under = [...codes].filter(c => below(c, l)).map(c => optionsOf(c, l.replace(LEAD, '').trim()))[0]
    if (under && under.every(o => texts.has(o.w.trim()))) continue
    if ([LETTER.exec(l), NUMBER.exec(l)].some(m => m && (texts.has(m[2].trim()) || codes.has(m[1])))) continue
    if (!l.trim() && kept.length && !kept[kept.length - 1].trim()) continue
    kept.push(l)
  }

  return kept.join('\n').trim()
}
// An option that keeps the card blocked is sent by the console as a Park, and one that asks for a value ("a time you name") takes it after its code: the console's own tests.
const KEEP = /\b(?:keep|leave)\s+(?:it|this(?:\s+card)?|the\s+card|the\s+task)\s+blocked\b|\b(?:stays?|remains?)\s+blocked\b/i
const ASKS = /\b(?:a|an|the|another)\s+(?:[a-z]+\s)?[a-z]+\s+(?:you|u)\s+(?:name|choose|pick|give|set|want|prefer|suggest|specify)\b|\byour own\s+[a-z]+\b|^other\b\s*(?:[:(–\u2014-]|$)|\bname it\b/i
const shape = gs => {
  return gs.map(g => {
    // The console's own test of "recommended"; with more than one marked in a decision, none is (the agent has not said which).
    const rec = g.opts.map(o => rec1(o.w))
    const one = rec.filter(Boolean).length === 1

    return { letter: g.letter, label: cut(g.label, MAX_LABEL), opts: g.opts.map((o, n) => ({ code: o.code, rec: one && rec[n], keep: KEEP.test(o.w), asks: ASKS.test(words(o.w, false)), text: cut(words(o.w, one && rec[n]), 120) })) }
  })
}
// A reason's decisions: the one-line rule first, then the lines' (the console's order); `text` is what is left to say beside them.
const decide = said => {
  // A block reason this long is an agent's report, not a question; it is not searched for options (the console's search is slow on long runs of blank lines).
  if (said.length > 8000 || (said.match(/\n/g) || []).length >= 400) return null

  const d = said.includes('\n') ? null : decideLine(said)
  const gs = d ? d.groups : lettered(said)
  const groups = gs && shape(gs)

  return groups && { groups, text: d ? [d.before, d.after].filter(Boolean).join('\n') : without(said, gs) }
}
// One open ask as its panel draws it (the console's ask: its own sentence on why, kind, heading, text, options, wait, the card it is about).
const askOf = (a, own) => {
  const q = Boolean(a.filed_as_question)
  const raw = text(a.reason).replace(/\r\n?/g, '\n').trim()
  // The console reads a staged proposal's and a question card's words as no list; so does this.
  const d = !q && a.source !== 'proposal' ? decide(raw) : null
  const high = a.priority === 'high'
  const wait = Number(a.waited_seconds)
  const board = isObj(a.board) && typeof a.board.slug === 'string' ? a.board.slug : own

  return {
    id: text(a.id).slice(0, 300),
    high,
    // The agent's own sentence on why it is high: the ask's bold first line in the console.
    why: high ? cut(text(a.priority_reason).trim(), MAX_TEXT) : '',
    kind: d ? 'decision' : q ? 'question' : text(a.type),
    q,
    // The question chip says it; the console's heading for one is only "filed this card as a question".
    what: d ? 'decision' : !q ? text(a.what).slice(0, MAX_LABEL) : '',
    triage: isObj(a.triage) ? cut(text(a.triage.line).trim(), MAX_TEXT) : '',
    said: cut(plain(d ? d.text : raw).split('\n').map(x => x.trim()).filter(Boolean).join('\n'), 8000),
    groups: d ? d.groups : [],
    // The ask this card could be answered on from the app without the passkey: the server's own test (type `fact`, not a proposal's, not a Triage card);
    // `fact` is a box for typing (no options), `pick` buttons for the option codes of a fact card whose options parse.
    fact: factId(a, d),
    pick: pickId(a, d),
    // Looks like a question the owner could answer here (a fact, or a card filed as a question), whether or not it is one that may be.
    like: a.type === 'fact' || q,
    // The whole question for the box's "show the whole question" (the card itself shows only its first lines).
    full: takes(a) ? cut(raw, 2000) : '',
    wait: wait > 0 && Number.isFinite(wait) ? wait : 0,
    task: text(a.task_id).slice(0, 200),
    board,
    files: raw,
    proposal: a.source === 'proposal',
    action: text(a.action_kind).slice(0, 60),
    payload: isObj(a.payload) ? Object.entries(a.payload).slice(0, 8).map(([k, v]) => [text(k).slice(0, 40), cut(text(typeof v === 'object' ? JSON.stringify(v) : v), 120)]) : []
  }
}
const cardOf = k => {
  const open = (Array.isArray(k.asks) ? k.asks : []).filter(x => isObj(x) && x.state === 'open')
  const n = isObj(k.counts) ? Number(k.counts.open || 0) + Number(k.counts.to_run || 0) : 0
  const blocks = Number(k.blocks)

  return {
    high: k.priority === 'high',
    board: isObj(k.board) && typeof k.board.slug === 'string' ? k.board.slug : '',
    // null = this Hermes offers no labels; a list (maybe empty) = it does.
    labels: Array.isArray(k.labels) ? k.labels.map(x => text(x).slice(0, MAX_LABEL)).filter(Boolean).slice(0, 12) : null,
    aging: k.aging === true,
    goes: Number.isInteger(n) && n > 0 ? n : 0,
    blocks: Number.isInteger(blocks) && blocks > 0 ? blocks : 0,
    basis: Array.isArray(k.blocks_basis) ? k.blocks_basis.map(x => text(x).slice(0, 120)).filter(Boolean).slice(0, 4).join('; ') : '',
    asks: open.slice(0, 25).map(a => askOf(a, isObj(k.board) && typeof k.board.slug === 'string' ? k.board.slug : '')),
    more: Math.max(0, open.length - 25)
  }
}
// A stuck mission (the console's own question, not an agent's ask).
const stuckOf = k => ({
  q: cut(text(k.question || k.what).trim(), MAX_TEXT),
  silent: Number(k.silent_seconds) > 0 ? Number(k.silent_seconds) : 0,
  task: text(k.task_id).slice(0, 200),
  board: isObj(k.board) && typeof k.board.slug === 'string' ? k.board.slug : '',
  aging: k.aging === true,
  status: text(k.task_status).slice(0, 30),
  // When it last moved: the console's own field, else counted back from how long it has been silent.
  since: Number(k.last_progress_at) > 0 ? secondsOf(Number(k.last_progress_at)) : Number(k.silent_seconds) > 0 ? Date.now() / 1000 - Number(k.silent_seconds) : 0
})

const listOf = (list, cap, mk) => {
  const seen = new Set()
  const all = list.filter(k => isObj(k) && typeof k.id === 'string' && k.id && k.complete !== true && !seen.has(k.id) && seen.add(k.id))
  const now = Date.now() / 1000
  const rows = all.slice(0, cap).map(k => ({
    key: k.id,
    who: text(k.profile).slice(0, MAX_LABEL),
    title: text(k.title).slice(0, MAX_TITLE),
    at: typeof k.waited_seconds === 'number' && k.waited_seconds >= 0 && Number.isFinite(k.waited_seconds) ? now - k.waited_seconds : 0,
    asks: isObj(k.counts) && Number.isInteger(k.counts.open) ? k.counts.open + (Number.isInteger(k.counts.to_run) && k.counts.to_run > 0 ? k.counts.to_run : 0) : 0,
    card: mk ? mk(k) : null
  }))

  return { total: all.length, rows, more: all.length - rows.length }
}

// The agents' pictures: GET /agent-avatars?inline=1 sends each one as a data URL inside the JSON, which the app's REST door can carry (an <img> at the
// console's address would not carry the sign-in). Only a small png, jpeg or webp data URL is kept; the rest is the letter badge. Asked again after 30 minutes.
const FACE = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/
const MAX_FACE = 40000
let FACES = new Map()
let FACES_AT = 0
async function faces() {
  if (Date.now() - FACES_AT < 1800000) return FACES

  FACES_AT = Date.now()

  const a = await get('/agent-avatars?inline=1').catch(() => null)
  const found = new Map()

  if (!isObj(a)) FACES_AT = Date.now() - 1500000 // a failed read is tried again in 5 minutes

  for (const [who, f] of isObj(a) && isObj(a.avatars) ? Object.entries(a.avatars) : []) {
    if (isObj(f) && typeof f.src === 'string' && f.src.length <= MAX_FACE && FACE.test(f.src)) found.set(who, f.src)
  }

  return found.size ? (FACES = found) : FACES
}

// GET /tickets (cut to what this person may see): the tickets and the stuck missions (`stalled`). A 403 is owner only; any other
// failure or a non-list throws, never "no tickets".
async function tix(key) {
  let a

  try {
    a = await get('/tickets')
  } catch (err) {
    if (statusOf(err) === 403) return { owner: false, total: 0, rows: [], more: 0, stuck: listOf([], 0), url: null, asks: null, partial: false }

    throw err
  }

  if (!isObj(a) || !Array.isArray(a.tickets) || (a.stalled !== undefined && !Array.isArray(a.stalled))) throw new Error('the tickets are not a list')

  const t = listOf(a.tickets, MAX_TIX, cardOf)
  const stuck = listOf(a.stalled || [], MAX_STUCK, stuckOf)

  const url = t.rows.length || stuck.rows.length ? await addr() : null
  const projects = new Map()
  const patch = more => key && USERS > 0 && queryClient && queryClient.setQueryData && queryClient.setQueryData(key, old => (isObj(old) && old.rows === t.rows ? { ...old, ...more } : old))
  const asks = isObj(a.counts) && Number.isInteger(a.counts.open_asks) && a.counts.open_asks >= 0 ? a.counts.open_asks : null

  // The project each board belongs to (its name and colour) and each agent's own name: one read each for every card, never one per ticket. The cards
  // are drawn at once; the names are added to this answer when they arrive (however late), only while a page is still mounted and only if this
  // answer is still the one shown.
  if (t.rows.length || stuck.rows.length) {
    get('/kanban/boards').catch(() => null).then(boards => {
      const found = new Map()
      const colors = new Map()

      for (const b of isObj(boards) && Array.isArray(boards.boards) ? boards.boards : []) {
        if (isObj(b) && typeof b.slug === 'string' && isObj(b.project) && text(b.project.name)) found.set(b.slug, text(b.project.name).slice(0, MAX_LABEL))
        if (isObj(b) && typeof b.slug === 'string' && /^#[0-9a-f]{3,8}$/i.test(b.color)) colors.set(b.slug, b.color)
      }

      if (found.size) patch({ projects: found, colors })
    })
    get('/profiles').catch(() => null).then(people => {
      const names = new Map()

      for (const p of isObj(people) && Array.isArray(people.profiles) ? people.profiles : []) {
        const label = isObj(p) && typeof p.name === 'string' ? text(isObj(p.look) && p.look.label) || text(p.display_name) : ''

        if (label) names.set(p.name, label.slice(0, MAX_LABEL))
      }

      if (names.size) patch({ names })
    })
    faces().then(f => f.size && patch({ faces: f }), () => null)
  }

  return { owner: true, ...t, stuck, projects, faces: FACES, url, asks, partial: a.complete === false }
}

// The squad: /roster (reads every board: slow poll), /threads, /me and the console address together, then the newest chat's messages. 403 = owner
// only, 401 drops what was shown, other failures throw; a bad roster is never "empty"; an unread chat sets `partial`, unread boards `boards`.
async function squad(key) {
  const settle = p => p.then(value => ({ status: 'fulfilled', value }), reason => ({ status: 'rejected', reason }))
  // /me and the address are not waited for: a slow one updates the page on arrival.
  const who = m => (m && m.status === 'fulfilled' && isObj(m.value) && typeof m.value.role === 'string' ? m.value.owner !== true && m.value.role !== 'admin' : null)
  const link = a => (a && a.status === 'fulfilled' ? urlOf(a.value) : null)
  let me = null
  let ad = null
  let done = false
  const later = () => {
    if (done && queryClient && queryClient.setQueryData) {
      queryClient.setQueryData(key, old => (isObj(old) && old.owner && !old.signedOut ? { ...old, colleague: who(me), url: link(ad) } : old))
    }
  }

  const [pr, pt, pm, pa] = [get('/roster'), get('/threads'), get('/me'), get('/ticket-notify/status')].map(settle)

  pm.then(r => ((me = r), later()))
  pa.then(r => ((ad = r), later()))

  const [rs, th] = await Promise.all([pr, pt])

  if (rs.status === 'rejected') {
    const code = statusOf(rs.reason)

    if (code === 403) return { owner: false }
    if (code === 401) return { owner: true, signedOut: true }

    throw rs.reason
  }

  const r = rs.value

  if (!isObj(r) || !Array.isArray(r.profiles)) throw new Error('the roster is not a list')

  const seen = new Set()
  const all = r.profiles.filter(p => isObj(p) && typeof p.name === 'string' && p.name && !seen.has(p.name) && seen.add(p.name))
  const live = p => (isObj(p.live) ? p.live : {})
  // "No run recorded" only when the console read the boards.
  const state = p => (/^(working|waiting)$/.test(live(p).status) ? live(p).status : live(p).available === true ? 'none' : 'unknown')
  const people = all.slice(0, MAX_PEOPLE).map(p => ({
    key: p.name,
    who: (text(p.display_name) || p.name).slice(0, MAX_LABEL),
    state: state(p),
    title: text(isObj(live(p).task) && live(p).task.title).slice(0, MAX_TITLE)
  }))
  const boards = r.complete === false || all.some(p => state(p) === 'unknown')
  let partial = false
  let found = false
  let room = null
  let msgs = []

  try {
    if (th.status === 'rejected') throw th.reason

    const v = th.value

    // No gateway ever ran = no channel directory = no group chat yet. Matched on the server's English text (a code is wanted: HANDOFF).
    if (!isObj(v) || !Array.isArray(v.groups) || (v.available === false && !/no channel directory/i.test(text(v.unavailable_reason)))) throw new Error('the group chats are not a list')

    found = true
    partial = [].concat(v.unreadable_directories || [], v.unreadable_session_stores || []).length > 0

    const best = v.groups.filter(g => isObj(g) && typeof g.id === 'string' && g.id).sort((a, b) => (Number(b.last_activity_at) || 0) - (Number(a.last_activity_at) || 0))[0]

    if (best) {
      room = { label: text(best.label || best.id).slice(0, MAX_LABEL), at: secondsOf(Number(best.last_activity_at) || 0) }

      const m = await get(`/rooms/messages?room=${enc(best.id)}`)

      if (!isObj(m) || !Array.isArray(m.messages) || m.available === false) throw new Error('the messages are not a list')

      // `m.partial` also means "capped" (80 turns, 12 sessions), no loss here: only an unreadable store is.
      partial = partial || (Array.isArray(m.unreadable_profiles) && m.unreadable_profiles.length > 0)
      // Every message carries the profile whose store held it: only an agent's own message is named after it.
      msgs = m.messages.filter(x => isObj(x) && text(x.text)).slice(0, MAX_MSGS).map((x, i) => ({
        key: `m${i}`,
        who: (text(x.author) || (x.role === 'assistant' ? text(x.profile) : '')).slice(0, MAX_LABEL),
        title: text(x.text).slice(0, MAX_TEXT),
        at: secondsOf(Number(x.at) || 0)
      }))
    }
  } catch (err) {
    partial = true
  }

  await new Promise(r => setTimeout(r, 0)) // counts answers already in
  done = true

  return {
    owner: true,
    // true = not owner or admin; null = not read (yet): neutral wording.
    colleague: who(me),
    people,
    more: Math.max(0, all.length - people.length),
    active: boards ? null : all.filter(p => state(p) === 'working').length,
    boards,
    found,
    room,
    msgs,
    partial,
    url: link(ad)
  }
}

// Home's reads, each alone (one that fails never takes another down): the newest brief and /brief (is dispatch paused), who is looking (/me), the day
// (calendar and open tasks, kept by the console for a few minutes) and the board's newest work. Both 403 = owner only.
// A brief line that names a card (its evidence says a kanban task and its board is known) can open that mission; any other line has no way in.
const lineGo = x => {
  const board = text(x.board).slice(0, 100) || (/^kanban:(.+)$/.exec(text(x.source)) || [])[1] || ''
  const ev = (Array.isArray(x.evidence) ? x.evidence : []).find(e => isObj(e) && e.kind === 'kanban_task' && text(e.id))

  return ev && board ? { board: text(board).slice(0, 100), task: text(ev.id).slice(0, 200) } : null
}
// A waiting entry carries its card's title, board, agent and the day it has waited since; any other line names its source ("kanban:<board>" is the board).
const metaOf = x => {
  const src = /^kanban:(.+)$/.exec(text(x.source))
  const day = /^\d{4}-\d{2}-\d{2}$/.test(text(x.open_since)) ? text(x.open_since) : ''

  return { title: cut(text(x.title).trim(), MAX_LABEL), board: text(x.board).trim().slice(0, 60) || (src ? src[1].slice(0, 60) : ''), agent: text(x.agent).trim().slice(0, 60), since: day }
}
const lines = v => (Array.isArray(v) ? v : []).slice(0, BRIEF_MAX).map(x => (isObj(x) ? { text: cut(text(x.text || x.summary).trim(), MAX_TEXT), why: cut(text(x.reason).trim(), MAX_TEXT), go: lineGo(x), ...metaOf(x) } : null)).filter(x => x && x.text)
async function homeRead() {
  const one = p => get(p).then(v => ({ v }), e => ({ e }))
  const [b, s] = await Promise.all([one('/brief/latest'), one('/brief')])
  const codes = [b, s].map(x => (x.e ? statusOf(x.e) : 0))

  if (codes.every(c => c === 403)) return { owner: false }
  if (codes.includes(401)) return { owner: true, signedOut: true }
  if (b.e && s.e) throw b.e

  const p = !b.e && isObj(b.v) && b.v.available === true && isObj(b.v.payload) ? b.v.payload : null
  const at = p ? Number(b.v.generated_at) : 0
  // A version 2 brief has its four parts; a version 1 one has its own (the console draws both).
  const two = Boolean(p && p.schema_version === 2)
  const parts = !p ? [] : two
    ? [['today', p.today], ['priorities', p.priorities], ['waiting', p.waiting_on_you], ['blocked', p.blocked]]
    : [['decide', p.needs_decision], ['top', p.top_priorities], ['blockers', p.blockers]]

  return {
    owner: true,
    got: b.e ? 'failed' : p ? 'ok' : 'none',
    cause: b.e || null,
    parts: parts.map(([k, v]) => ({ k, items: lines(v) })),
    next: p && !two ? cut(text(p.recommended_next_action).trim(), MAX_TEXT) : '',
    unread: p && two && Array.isArray(p.not_read_by_the_brief) ? p.not_read_by_the_brief.map(x => text(x).slice(0, 60)).filter(Boolean).slice(0, 8).join(', ') : '',
    status: p && /^(on_track|needs_attention|at_risk)$/.test(p.overall_status) ? p.overall_status : '',
    at: at > 0 && Number.isFinite(at) ? secondsOf(at) : 0,
    paused: !s.e && isObj(s.v) && typeof s.v.dispatch_paused === 'boolean' ? s.v.dispatch_paused : null
  }
}
// The name for the greeting: the console's own user (/me), never a name this page makes up.
const meRead = () => get('/me').then(m => ({ name: isObj(m) ? text(m.display_name).trim().slice(0, MAX_LABEL) : '' }), () => ({ name: '' }))
const today = () => {
  const d = new Date()

  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
// The day as the console draws it: the calendar's events (their own clock) and the CRM's open tasks (their own due date). A source that was not
// read says so beside the ones that were; the route itself failing is one line.
async function dayRead(date) {
  const a = await get(`/day?date=${enc(date)}`)

  if (!isObj(a)) throw new Error('the day is not an answer')

  const sources = Array.isArray(a.sources) ? a.sources.filter(isObj) : []
  const gaps = []
  const rows = []
  const num = v => (Number.isFinite(v) && v > 0 ? Math.round(v) : 0)
  // What the source returned and could not use (as the console counts it, home.js), and how many it holds in all.
  let skipped = 0
  let holds = 0

  for (const id of ['calendar', 'action_item']) {
    const e = sources.find(x => x.source === id)

    if (!e || e.status !== 'read' || a.available === false) {
      gaps.push(text(e && e.label) || id)
      continue
    }

    const list = Array.isArray(e.rows) ? e.rows : []
    const c = isObj(e.counts) ? e.counts : {}

    skipped += num(c.unreadable_events) + num(c.outside_day) + num(c.unreadable_items)
    holds += Math.max(num(e.total), list.length)

    for (const r of list.slice(0, 12)) {
      if (isObj(r) && text(r.title)) rows.push({ id, clock: id === 'calendar' ? text(r.time) : text(r.due_short), title: cut(text(r.title).trim(), MAX_TITLE), meta: cut(text(r.meta).trim(), 120), state: r.due_state === 'past' ? 'past' : r.due_state === 'today' ? 'today' : '' })
    }
  }

  // The calendar by its own clock, then the tasks in the read's own order (the console's, home.js).
  const at = rows.map((r, i) => [r, i])

  at.sort(([x, i], [y, j]) => (x.id === y.id ? (x.id === 'calendar' ? (x.clock < y.clock ? -1 : x.clock > y.clock ? 1 : 0) : 0) || i - j : x.id === 'calendar' ? -1 : 1))
  rows.splice(0, rows.length, ...at.map(([r]) => r))

  return { rows: rows.slice(0, 12), gaps, skipped, more: Math.max(0, holds - Math.min(rows.length, 12)), url: safeUrl(text(a.app_url)) }
}
// The board's newest work: only a card with a real time for what it says (finished, failed or started), newest first. The audit trail is not read here.
async function feedRead() {
  const a = await get('/kanban/board?board=all')

  if (!isObj(a) || !Array.isArray(a.columns)) throw new Error('the board is not a list')

  const rows = []
  const at = v => (typeof v === 'number' && v > 0 ? v : 0)

  for (const c of a.columns) {
    for (const k of isObj(c) && Array.isArray(c.tasks) ? c.tasks.slice(0, 500) : []) {
      if (!isObj(k) || !text(k.id)) continue

      const done = (k.status === 'done' || k.status === 'failed') && at(k.completed_at)
      const began = k.status === 'running' && at(k.started_at)

      if (!done && !began) continue

      rows.push({ key: text(k.id), who: text(k.assignee).slice(0, MAX_LABEL), verb: k.status === 'running' ? 'started' : k.status === 'failed' ? 'failed' : /^\s*discarded\b/i.test(text(k.latest_summary)) ? 'discarded' : 'completed', thing: cut(text(k.title).trim() || text(k.id), MAX_TITLE), at: done || began, task: text(k.id), board: text(k.board).slice(0, 100) })
    }
  }

  const whole = a.complete !== false

  return { rows: rows.sort((x, y) => y.at - x.at).slice(0, 6), partial: !whole }
}

// The agent and connection epoch are in the query key: a change of person never shows the last one's rows.
const useScope = () =>
  `${typeof useValue === 'function' && host.state && host.state.profile ? useValue(host.state.profile) : ''}/${typeof gatewayActivationEpoch === 'function' ? gatewayActivationEpoch() : 0}`

// One timer for the heavy reads (tickets, squad), while any is mounted and the window is visible.
let USERS = 0
let STOP = null
const every = (fn, ms) => {
  if (CTX && CTX.setInterval) return CTX.setInterval(fn, ms)

  const id = setInterval(fn, ms)

  return () => clearInterval(id)
}
const poll = () => {
  USERS += 1

  if (!STOP) {
    STOP = every(() => {
      if (queryClient && !(typeof document === 'object' && document.visibilityState === 'hidden')) {
        for (const k of ['tickets', 'squad', 'home']) queryClient.refetchQueries({ queryKey: [ID, k], type: 'active' }, { cancelRefetch: false })
      }
    }, TIX_EVERY)
  }

  return () => {
    USERS -= 1

    if (USERS < 1 && STOP) STOP = void STOP()
  }
}

// The heavy route: fresh for a minute, no refetch on focus, no retry (the next tick is the retry), polled only by `poll`.
const useTickets = (on = true) => {
  const scope = useScope()

  useEffect(on ? poll : () => {}, [on])

  return useQuery({ queryKey: [ID, 'tickets', scope], queryFn: () => tix([ID, 'tickets', scope]), enabled: on, staleTime: 60000, refetchOnWindowFocus: false, retry: 0 })
}

const useSquad = () => {
  const key = [ID, 'squad', useScope()]

  useEffect(poll, [])

  return useQuery({ queryKey: key, queryFn: () => squad(key), staleTime: 60000, refetchOnWindowFocus: false, retry: 0 })
}

const useHome = () => {
  const scope = useScope()

  useEffect(poll, [])

  return useQuery({ queryKey: [ID, 'home', scope], queryFn: homeRead, staleTime: 60000, refetchOnWindowFocus: false, retry: 0 })
}
// Home's other blocks: each its own read and key (the day and the board are not polled; the board's is heavy).
const useMe = () => useQuery({ queryKey: [ID, 'me', useScope()], queryFn: meRead, staleTime: 600000, refetchOnWindowFocus: false, retry: 0 })
const useDay = () => useQuery({ queryKey: [ID, 'day', useScope(), today()], queryFn: () => dayRead(today()), staleTime: 300000, refetchOnWindowFocus: false, retry: 0 })
const useFeed = () => useQuery({ queryKey: [ID, 'feed', useScope()], queryFn: feedRead, staleTime: 300000, refetchOnWindowFocus: false, retry: 0 })

const useLang = () => {
  const found = useQuery({
    queryKey: [ID, 'language'],
    queryFn: () => get('/settings/language').then(a => langOf(a && a.language), () => null),
    staleTime: 600000
  })

  return STRINGS[(found.data || browserLang())]
}

// Seconds as the words of the page's language; a time in the future or not a number says "a moment ago".
function ago(t, seconds) {
  const gone = Math.floor(Date.now() / 1000 - seconds)

  if (!(seconds > 0) || gone < 60) return t.ago.now
  if (gone < 3600) return t.ago.min(Math.floor(gone / 60))

  return gone < 86400 ? t.ago.hour(Math.floor(gone / 3600)) : t.ago.day(Math.floor(gone / 86400))
}

const muted = { color: 'var(--ui-text-tertiary)' }
const line = { border: '1px solid var(--ui-stroke-secondary)', borderRadius: '0.5rem' }
// Long words and right-to-left names must wrap inside the card, never push the page sideways.
const wrap = { overflowWrap: 'anywhere', minWidth: 0 }

function Row({ row, sub, go }) {
  return h(
    'li',
    { style: { ...line, padding: '0.75rem', listStyle: 'none', minWidth: 0 } },
    row.who ? h('div', { dir: 'auto', style: { ...wrap, fontWeight: 600 } }, row.who) : null,
    h('div', { dir: 'auto', style: wrap }, row.title || sub.untitled),
    sub.line ? h('div', { style: { ...muted, fontSize: '0.8125rem' } }, sub.line) : null,
    go ? h('button', { type: 'button', style: { ...line, padding: '0.125rem 0.5rem', marginTop: '0.375rem', cursor: 'pointer' }, onClick: go }, sub.view) : null
  )
}

// "11h 26m": days and hours, hours and minutes, or minutes; under a minute is "<1m".
const dur = (t, sec) => {
  const m = Math.floor(sec / 60)
  const u = t.u

  return m >= 1440 ? `${Math.floor(m / 1440)}${u.d} ${Math.floor((m % 1440) / 60)}${u.h}` : m >= 60 ? `${Math.floor(m / 60)}${u.h} ${m % 60}${u.m}` : m ? `${m}${u.m}` : t.w('under a minute')
}
const chip = { ...line, borderRadius: '999px', padding: '0 0.5rem', fontSize: '0.75rem', whiteSpace: 'nowrap' }

// A stable colour from a name, out of the app's own palette (never a guess at the server's), and the first letter to wear on it.
const TONES = ['accent', 'green', 'purple', 'orange', 'blue', 'cyan', 'red']
const toneOf = s => {
  let n = 0

  for (const c of s) n = (n * 31 + c.codePointAt(0)) >>> 0

  return `var(--ui-${TONES[n % TONES.length]}, var(--ui-text-secondary))`
}
// The agent's face: its own picture when the console sent one as a checked data URL (see `faces`), over a round letter badge that stays if it will not load.
function Face({ who, name, src, size = '2.4rem' }) {
  const tone = toneOf(who)

  return h('span', { 'aria-hidden': 'true', style: { position: 'relative', flex: 'none', width: size, height: size, borderRadius: '50%', overflow: 'hidden', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, color: PRIMARY, background: tint(tone, 22), fontSize: size === '2.4rem' ? undefined : '0.62rem' } },
    (Array.from(name.trim())[0] || '?').toUpperCase(),
    typeof src === 'string' && FACE.test(src) ? h('img', { src, alt: '', decoding: 'async', style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }, onError: e => { e.currentTarget.style.display = 'none' } }) : null)
}
const GREEN = 'var(--ui-green, var(--ui-text-secondary))'
const ORANGE = 'var(--ui-orange, var(--ui-text-secondary))'
// Small words are ink on a tint of the colour, never the colour itself on the page (orange or green on white is under 4.5:1).
const PRIMARY = 'var(--ui-text-primary)'
const tint = (c, n) => `color-mix(in srgb, ${c} ${n}%, transparent)`
const ring = { onFocus: e => { if (e.currentTarget.matches(':focus-visible')) e.currentTarget.style.outline = '2px solid var(--ui-accent, var(--ui-text-primary))' }, onBlur: e => { e.currentTarget.style.outline = '' } }

// >>> answer-from-app (M578): every write this file can make is in this block, and nowhere else.
// The console decides whether an answer is taken (a fact answer needs no passkey; 15 in 10 minutes); this page only asks,
// and shows what it knows. It never retries a send, and it never sends after the page is gone.
const MAX_ANS = 2000
const HOLD = 8
const SEND_LIMIT = 75000 // the console waits up to a minute for Hermes
// The console's own list of what cannot be sent (control characters but tab, line feed and carriage return; invisible and bidi marks and overrides, tag characters).
// A joiner (U+200D) and the variation selectors stay allowed: emoji need them. A lone surrogate half is refused too: it is no text.
const UNSAFE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff\ud800-\udfff\ufff9-\ufffb\u{e0000}-\u{e007f}\u{e0100}-\u{e01ef}]/u
const LONE = /[\ud800-\udfff]/u
// Drafts and the one answer being handled live here, in memory only: a refresh of the page's data cannot clear a draft, and nothing is stored.
const ANS = { gen: 0, drafts: new Map(), flow: null, timer: null, subs: new Set(), seq: 0, last: null, focus: '', whole: new Set(), scope: undefined }
const tell = () => ANS.subs.forEach(f => f())
const stopHold = () => {
  if (ANS.timer) clearTimeout(ANS.timer)

  ANS.timer = null
}
// The ask id when the page can be sure the console takes an answer to it without the passkey: type `fact`, not a
// proposal's, not a Triage card (`answer_path`); anything less sure is no box. `fact` is the text box (no options parsed), `pick` the option buttons.
const takes = a => Boolean(a && a.type === 'fact' && a.source !== 'proposal' && a.answer_path === 'unblock' && typeof a.id === 'string')
const factId = (a, options) => (takes(a) && !options ? a.id : '')
const pickId = (a, options) => (takes(a) && options ? a.id : '')
const CODE = /^[A-Z][0-9]{1,2}$/
const chars = s => Array.from(s)
const clip = s => (chars(s).length > MAX_ANS ? chars(s).slice(0, MAX_ANS).join('') : s)
// What cannot be sent, as U+XXXX, each once: the owner is told which invisible character it is.
const badIn = s => {
  const out = []

  for (const c of s) {
    if (UNSAFE.test(c) || LONE.test(c)) {
      const u = `U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`

      if (!out.includes(u)) out.push(u)
    }
  }

  return out
}
const draftOf = id => ANS.drafts.get(id) || ''
const busy = () => Boolean(ANS.flow && (ANS.flow.stage === 'hold' || ANS.flow.stage === 'sending'))
const mine = id => Boolean(ANS.flow && ANS.flow.askId === id)
const typed = (id, s) => {
  ANS.drafts.set(id, clip(String(s)))
  tell()
}
// A value that an option asked for is part of the answer: the bare seed ("B2:") is no answer.
const sendable = s => Boolean(s.trim()) && !badIn(s).length && !/^[A-Z][0-9]{1,2}:$/.test(s.trim())
// Stop whatever is held (never a send already on its way); `quiet` leaves no note behind.
const cancelHold = (quiet, kind = 'cancelled') => {
  stopHold()

  if (ANS.flow && ANS.flow.stage === 'hold') {
    ANS.flow = quiet ? null : { ...ANS.flow, stage: 'result', kind }
    ANS.focus = 'result'
  }

  tell()
}
const reviewing = (askId, ticketId, agent, title, code) => {
  const said = code || draftOf(askId)

  if (busy() || !sendable(said)) return

  // The text sent is the text shown: without the spaces and blank lines around it.
  ANS.flow = { id: (ANS.seq += 1), askId, ticketId, agent, title, text: said.trim(), pick: Boolean(code), gen: ANS.gen, stage: 'review', left: HOLD }
  ANS.last = null
  ANS.focus = 'review'
  tell()
}
const editing = () => {
  if (ANS.flow && (ANS.flow.stage === 'review' || ANS.flow.stage === 'result')) {
    ANS.flow = null
    ANS.focus = 'box'
  }

  tell()
}
// After an answer that may have gone: the draft is written again only on purpose.
const again = flow => {
  ANS.drafts.set(flow.askId, flow.text)
  ANS.flow = null
  ANS.focus = 'box'
  tell()
}
// The console's reply to a refused or failed send, in one of our own words (never its text).
const failOf = err => {
  const code = statusOf(err)
  const said = String((isObj(err) && err.message) || err || '')
  const named = (/passkey_required|answer_rate_limit|answer-control-characters/.exec(said) || [''])[0]

  if (named === 'answer-control-characters') return 'ctl'
  if (named === 'passkey_required') return 'needs'
  if (named === 'answer_rate_limit' || code === 429) return 'limit'
  if (code === 403) return 'refused'
  if (!code || code >= 500) return 'unsure'

  return 'fail'
}
const refresh = () => {
  if (queryClient && queryClient.refetchQueries) {
    for (const k of ['tickets']) queryClient.refetchQueries({ queryKey: [ID, k] }, { cancelRefetch: false })
  }
}
// The end of a send. `last` is what the page top tells when the card is no longer there to tell it.
const finish = (flow, kind) => {
  if (flow.gen !== ANS.gen) {
    refresh() // the person or connection changed while it was on its way: the list is read again, but nothing is written to the new one

    return
  }

  ANS.last = { askId: flow.askId, ticketId: flow.ticketId, title: flow.title, kind, seen: false }

  if (ANS.flow && ANS.flow.id === flow.id) {
    ANS.flow = { ...flow, stage: 'result', kind }
    ANS.focus = 'result'
  }

  if (kind === 'ok' || kind === 'unsure') ANS.drafts.delete(flow.askId)

  tell()
  refresh()
}
// The one send, after the hold: the console's ordinary answer door, one POST, never retried.
async function fire(flow) {
  ANS.flow = { ...flow, stage: 'sending' }
  tell()

  let kind

  try {
    const done = await within(CTX.rest(`/tickets/${enc(flow.ticketId)}/resolve`, { method: 'POST', body: { ask_id: flow.askId, answer: flow.text }, timeoutMs: SEND_LIMIT }), SEND_LIMIT)

    kind = isObj(done) && done.resolved === true ? 'ok' : 'unsure'
  } catch (err) {
    kind = failOf(err)
  }

  finish(flow, kind)
}
const tick = flow => {
  ANS.timer = setTimeout(() => {
    ANS.timer = null

    if (!ANS.flow || ANS.flow.id !== flow.id || ANS.flow.stage !== 'hold') return

    const left = flow.left - 1

    if (left > 0) {
      ANS.flow = { ...flow, left }
      tell()
      tick(ANS.flow)
    } else fire(flow)
  }, 1000)
}
const sending = () => {
  const flow = ANS.flow

  if (!flow || flow.stage !== 'review') return

  ANS.flow = { ...flow, stage: 'hold', left: HOLD }
  ANS.focus = 'hold'
  tell()
  tick(ANS.flow)
}
// Whatever is held when the page goes away, or the person or connection changes, is cancelled: nothing is sent after the page is gone.
const dropAll = () => {
  ANS.gen += 1
  stopHold()
  ANS.flow = null
  ANS.last = null
  ANS.drafts.clear()
  ANS.whole.clear()
}
const useAnswerFlow = () => {
  const [, set] = useState(0)

  useEffect(() => {
    const f = () => set(n => n + 1)

    ANS.subs.add(f)

    return () => void ANS.subs.delete(f)
  }, [])
}
// Leaving a page (Back, the sidebar, the other page of the two): a hold or a review is cancelled and nothing is sent; a send already on its way cannot be taken
// back, so it stays and ends on whichever page is open. Typed drafts, what is unfolded and the filters stay for the way back; a result already shown is cleared.
const leave = () => {
  stopHold()

  if (!ANS.flow || ANS.flow.stage !== 'sending') ANS.flow = null
  if (ANS.last && ANS.last.seen) ANS.last = null
}
// The page's own: it listens too (for the line at its top). A new `scope` (another person or connection) ends everything of the one before: answers, drafts,
// the page's memory. Merely leaving ends only the hold or review.
const usePageAnswers = scope => {
  const [, set] = useState(0)

  useEffect(() => {
    const f = () => set(n => n + 1)

    if (ANS.scope !== undefined && ANS.scope !== scope) {
      dropAll()
      resetUI()
    }

    ANS.scope = scope
    ANS.subs.add(f)

    return function leavePage() {
      ANS.subs.delete(f)
      leave()
    }
  }, [scope])
}
const small = { ...line, padding: '0.375rem 0.75rem', cursor: 'pointer' }
const quiet = { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }
const failText = { fail: 'ansFail', unsure: 'ansUnsure', ctl: 'ansCtl', limit: 'ansLimit', needs: 'ansNeeds', refused: 'ansRefused', cancelled: 'ansCancelled' }
// Focus follows the step, once: the element that was asked for (ANS.focus) takes it when it is drawn, and never again on a later redraw.
const grab = want => el => {
  if (el && ANS.focus === want) {
    ANS.focus = ''

    if (el.focus) el.focus()
  }
}
const toggleWhole = id => {
  if (!ANS.whole.delete(id)) ANS.whole.add(id)

  tell()
}
// The steps of one answer once it is under way (review, the 8 second hold, sending, the result), for a typed answer and for an option's code alike.
// Unmounting it (the card is gone, the page left) cancels a hold; a send already on its way is never touched.
function Stage({ askId, agent, title, go, t }) {
  useAnswerFlow()
  useEffect(() => () => {
    if (mine(askId) && ANS.flow.stage === 'hold') cancelHold(true)
    else if (mine(askId) && ANS.flow.stage !== 'sending') ANS.flow = null
  }, [])

  const flow = ANS.flow
  const stage = flow.stage
  const note = { ...muted, fontSize: '0.8125rem' }
  const back = flow.pick ? t.ansBack : t.ansEdit

  if (stage !== 'result') {
    return h('div', { style: flex('0.5rem') },
      h('h4', { tabIndex: -1, ref: grab('review'), style: { ...bold, fontSize: '0.9375rem' } }, t.ansReview),
      h('div', { style: note }, `${t.ansTo}: `, h('span', { dir: 'auto', style: wrap }, agent)),
      h('div', { style: note }, `${t.ansAbout}: `, h('span', { dir: 'auto', style: wrap }, title || t.untitled)),
      h('div', { style: { ...note, fontWeight: 600 } }, t.ansLabel),
      h('pre', { dir: 'auto', style: { ...line, ...wrap, margin: 0, padding: '0.5rem 0.75rem', whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '0.875rem' } }, flow.text),
      h('p', { style: { margin: 0, fontSize: '0.8125rem' } }, t.ansWritten(agent)),
      stage === 'review'
        ? h('div', { style: { display: 'flex', gap: '0.5rem' } },
            h('button', { type: 'button', style: small, ...ring, onClick: sending }, t.ansSend),
            h('button', { type: 'button', style: small, ...ring, onClick: editing }, back))
        : stage === 'hold'
          ? h('div', { style: { display: 'flex', alignItems: 'center', gap: '0.75rem' } },
              h('span', { 'aria-hidden': 'true', style: bold }, t.ansHold(flow.left)),
              h('button', { type: 'button', ref: grab('hold'), style: small, ...ring, onClick: () => cancelHold(false) }, t.ansUndo))
          : h('p', { role: 'status', style: { ...bold, fontSize: '0.875rem', margin: 0 } }, t.ansSending),
      // Read out at the start and at 3 s only; the number above changes every second without a word.
      h('span', { 'aria-live': 'polite', style: quiet }, stage === 'hold' && (flow.left === HOLD || flow.left === 3) ? t.ansHold(flow.left) : ''))
  }

  const sure = flow.kind === 'unsure'

  return h('div', { style: flex('0.375rem') },
    h('p', { role: 'status', tabIndex: -1, ref: grab('result'), style: { ...(flow.kind === 'ok' ? bold : warn), margin: 0, fontSize: '0.875rem' } }, flow.kind === 'ok' ? t.ansSent(agent) : t[failText[flow.kind] || 'ansFail']),
    flow.kind === 'ok' ? null
      : sure
        ? h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.5rem' } },
            go ? h('button', { type: 'button', style: small, ...ring, onClick: go }, t.open) : null,
            h('button', { type: 'button', style: { ...small, ...muted, fontSize: '0.75rem' }, ...ring, onClick: () => again(flow) }, t.ansAgain))
        : h('button', { type: 'button', style: { ...small, alignSelf: 'flex-start' }, ...ring, onClick: editing }, back))
}

// The answer box of one card whose ask is a fact. Everything typed is a React child or a value, never markup.
function AnswerBox({ askId, ticketId, agent, title, full, cutOff, lab, hint, ph, go, t }) {
  useAnswerFlow()

  const said = draftOf(askId)
  const bad = badIn(said)
  const open = ANS.whole.has(askId)
  const note = { ...muted, fontSize: '0.8125rem' }

  if (mine(askId)) return h(Stage, { askId, agent, title, go, t })

  return h('div', { style: flex('0.375rem') },
    cutOff ? h('button', { type: 'button', style: { ...small, alignSelf: 'flex-start', fontSize: '0.75rem' }, ...ring, onClick: () => toggleWhole(askId) }, open ? t.ansHideWhole : t.ansWhole) : null,
    open ? h('div', { dir: 'auto', style: { ...line, ...wrap, padding: '0.5rem 0.75rem', whiteSpace: 'pre-wrap', fontSize: '0.8125rem' } }, full) : null,
    h('p', { style: { ...note, margin: 0, fontSize: '0.72rem' } }, t.ansCred),
    h('label', { style: { ...microLabel, fontSize: '0.68rem', fontWeight: 700 } }, lab || t.ansLabel,
      h('textarea', { dir: 'auto', rows: 3, value: said, placeholder: ph, ref: grab('box'), disabled: busy(), onChange: e => typed(askId, e && e.target ? e.target.value : ''), style: { ...line, display: 'block', width: '100%', boxSizing: 'border-box', marginTop: '0.3rem', padding: '0.6rem 0.75rem', borderRadius: '0.625rem', borderColor: 'var(--ui-stroke-primary)', font: 'inherit', fontSize: '0.86rem', fontWeight: 400, letterSpacing: 'normal', textTransform: 'none', resize: 'vertical', background: 'var(--ui-bg-editor, transparent)', color: 'var(--ui-text-primary)' } })),
    h('div', { style: { ...muted, fontSize: '0.72rem' } }, hint ? `${hint} ` : '', chars(said).length > MAX_ANS * 0.8 ? t.ansCount(chars(said).length, MAX_ANS) : ''),
    bad.length ? h('p', { role: 'status', style: { ...warn, fontSize: '0.8125rem' } }, t.ansBad(bad.slice(0, 10).join(', ') + (bad.length > 10 ? ', ...' : ''))) : null,
    said.trim() ? h('button', { type: 'button', disabled: busy() || bad.length > 0 || !sendable(said), style: { ...small, alignSelf: 'flex-start' }, ...ring, onClick: () => reviewing(askId, ticketId, agent, title) }, t.ansReview) : null)
}
// <<< answer-from-app

// The console opens a ticket at `?ticket=<id>` and a mission at `?mission=<board>:<task>`; built on the checked address only.
const deep = (base, q) => {
  try {
    const u = new URL(base)

    for (const k of Object.keys(q)) u.searchParams.set(k, q[k])

    return safeUrl(u.href)
  } catch (err) {
    return null
  }
}
const ticketLink = (base, id) => deep(base, { ticket: id })
const missionLink = (base, board, task) => (task ? deep(base, { mission: board ? `${board}:${task}` : task }) : null)
const screenLink = (base, hash) => {
  try {
    const u = new URL(base)

    u.hash = hash

    return safeUrl(u.href)
  } catch (err) {
    return null
  }
}
const goTo = url => (url ? () => CTX && CTX.os.openExternal(url) : null)
// A name that is a way into the console: a real button (Enter and Space work, it takes the focus ring) that underlines on hover and focus, opening the checked
// address only through openExternal; with no address, no id or a failed address check it is the plain text it was.
const underline = on => e => { e.currentTarget.style.textDecoration = on ? 'underline' : '' }
const asLink = (kids, url, label, style) => (url
  ? h('button', { type: 'button', 'aria-label': label, style: { background: 'none', border: 0, padding: 0, margin: 0, font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'pointer', overflowWrap: 'anywhere', minWidth: 0, ...style }, onFocus: e => { ring.onFocus(e); e.currentTarget.style.textDecoration = 'underline' }, onBlur: e => { ring.onBlur(e); e.currentTarget.style.textDecoration = '' }, onMouseEnter: underline(true), onMouseLeave: underline(false), onClick: typeof url === 'function' ? url : goTo(url) }, kids)
  : kids)

const bold = { fontWeight: 600, margin: 0 }
// A warning is louder than a note, and sits above the lists it qualifies.
const warn = { margin: 0, padding: '0.25rem 0 0.25rem 0.75rem', borderLeft: '3px solid var(--ui-text-secondary)' }
const flex = (gap, extra) => ({ display: 'flex', flexDirection: 'column', gap, minWidth: 0, ...extra })
const ul = flex('0.5rem', { margin: 0, padding: 0 })
// The one filled pair: the ink as ground and the card colour as letter, which swap together in light and dark (the decision letter's disc).
const INVERSE = 'var(--ui-bg-editor, #fff)'
const T2 = 'var(--ui-text-secondary)'
const T3 = 'var(--ui-text-tertiary)'
const MONO = 'ui-monospace, "SFMono-Regular", Menlo, monospace'
// The console's "blocked" ochre is the theme's secondary accent; ink on a tint of it, never the colour as text on the page.
const ACC = 'var(--ui-accent-secondary, var(--ui-status-warning, #b45309))'
const RED = 'var(--ui-red, var(--ui-text-secondary))'
const BLUE = 'var(--ui-blue, var(--ui-text-secondary))'
const CARD = 'var(--ui-bg-editor, transparent)'
// The page's warm paper as a tint of the card colour and the ochre: the ask panels and tiles (light) and the needs-you card and last-word box (a little deeper), not the host's grey.
const PANEL = 'color-mix(in srgb, var(--ui-bg-editor, #fff) 97%, var(--ui-accent-secondary, #8a5a0f))'
const DEEP = 'color-mix(in srgb, var(--ui-bg-editor, #fff) 93%, var(--ui-accent-secondary, #8a5a0f))'
const GUTTER = 'clamp(0.75rem, 3.5vw, 1.25rem)'
const STROKE = '1px solid var(--ui-stroke-secondary)'
const sectionLabel = { margin: 0, fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: T2 }
const microLabel = { margin: 0, fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: T3 }
const wash = (c, n) => ({ background: tint(c, n), color: PRIMARY })
const pill = { display: 'inline-flex', alignItems: 'center', borderRadius: '5px', padding: '0 0.4rem', minHeight: '1.3rem', fontSize: '0.66rem', fontWeight: 700, letterSpacing: '0.06em', whiteSpace: 'nowrap' }
const high = { ...pill, ...wash(ACC, 14), border: `1px solid ${tint(ACC, 40)}` }
const button = { ...line, borderRadius: '0.5rem', minHeight: '2rem', padding: '0 0.8rem', fontSize: '0.8rem', fontWeight: 500, cursor: 'pointer', background: CARD, color: PRIMARY }
const linkBtn = { background: 'none', border: 0, minHeight: '2rem', padding: '0 0.25rem', fontSize: '0.78rem', fontWeight: 600, color: T3, cursor: 'pointer', whiteSpace: 'nowrap' }
const btn = (label, onClick, key, style = button) => (onClick ? h('button', { key, type: 'button', style, ...ring, onClick }, label) : null)

// ----------------------------------------------------------------------------------------------------------------------------------------------------------
// What the page remembers while it is open (in memory only, like the answer flow): what is unfolded, the briefings read, the filters. A redraw by data never
// drops it; leaving the page or switching the person or connection does.
const UI = { open: new Set(), shut: new Set(), brief: new Map(), labels: new Set(), aging: false, show: SHOW }
const flip = k => {
  if (!UI.open.delete(k)) UI.open.add(k)

  tell()
}
const resetUI = () => {
  UI.open.clear()
  SEEN.clear()
  UI.shut.clear()
  UI.brief.clear()
  UI.labels.clear()
  UI.aging = false
  UI.show = SHOW
  PB.ref = ''
  PB.who = PB.label = PB.q = ''
  PB.needs = false
  PB.more.clear()
}
const redo = f => () => {
  f()
  tell()
}

// The markdown of a briefing: a SAFE subset. Paragraphs, headings, lists, quotes, code, bold, italic and `code`; everything else is literal text. Never an anchor,
// never HTML, never an image: a link shows as "text (address)", an image as its words, a table as it is written. Only React children, so every character is
// escaped by React; a bidi override is dropped; every cut is at a whole character; the input and its lines and blocks are capped before any pattern runs.
const LONE_HALF = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g
const clean = (s, n) => Array.from(text(String(s).slice(0, n * 2)).replace(LONE_HALF, '')).slice(0, n).join('')
const FENCE = /^\s*(?:```|~~~)/
const LINK = /!?\[([^\]\n]{0,200})\]\(([^)\s]{0,500})(?:\s[^)\n]{0,200})?\)/g
const MARKS = /\*\*([^*\n]{1,300})\*\*|`([^`\n]{1,300})`|(?<![\w*])\*([^*\s][^*\n]{0,298})\*(?![\w*])/g
const BLOCK = { margin: 0, overflowWrap: 'anywhere', whiteSpace: 'pre-line' }
const inline = (line, k) => {
  const s = line.replace(LINK, (m, a, u) => (m[0] === '!' ? a : a ? `${a} (${u})` : u))
  const out = []
  let at = 0

  for (const m of s.matchAll(MARKS)) {
    if (m.index > at) out.push(s.slice(at, m.index))

    const key = `${k}.${out.length}`

    out.push(m[1] ? h('strong', { key }, m[1]) : m[2] ? h('code', { key, style: { fontFamily: MONO, fontSize: '0.78rem', background: DEEP, borderRadius: '0.25rem', padding: '0 0.25rem' } }, m[2]) : h('em', { key }, m[3]))
    at = m.index + m[0].length
  }

  if (at < s.length) out.push(s.slice(at))

  return out
}
const md = src => {
  const out = []
  let para = []
  let list = null
  let code = null
  const flush = () => {
    if (para.length) out.push(h('p', { key: out.length, dir: 'auto', style: BLOCK }, ...inline(para.join('\n'), out.length)))

    if (list) out.push(h(list.o ? 'ol' : 'ul', { key: out.length, dir: 'auto', style: { ...BLOCK, paddingInlineStart: '1.25rem' } }, list.items.map((x, i) => h('li', { key: i }, ...inline(x, `${out.length}.${i}`)))))

    para = []
    list = null
  }
  const pre = c => h('pre', { key: out.length, dir: 'auto', style: { margin: 0, padding: '0.5rem 0.75rem', borderRadius: '0.5rem', background: DEEP, fontFamily: MONO, fontSize: '0.75rem', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } }, c.join('\n'))

  for (const raw of src.split('\n').slice(0, 400)) {
    const l = raw.length > 2000 ? cut(raw, 2000) : raw
    const item = /^\s{0,6}(?:([-*+])|(\d{1,3})[.)])\s+(\S.*)$/.exec(l)

    if (code) {
      if (FENCE.test(l)) out.push(pre(code)) && (code = null)
      else code.push(l)
    } else if (FENCE.test(l)) {
      flush()
      code = []
    } else if (!l.trim()) flush()
    else if (item) {
      const o = Boolean(item[2])

      if (para.length || (list && list.o !== o)) flush()

      list = list || { o, items: [] }
      list.items.push(item[3])
    } else if (/^\s*#{1,6}\s+\S/.test(l)) {
      flush()
      out.push(h('div', { key: out.length, dir: 'auto', style: { ...BLOCK, fontWeight: 700 } }, ...inline(l.replace(/^\s*#{1,6}\s+/, ''), out.length)))
    } else if (/^\s*>/.test(l)) {
      flush()
      out.push(h('div', { key: out.length, dir: 'auto', style: { ...BLOCK, borderInlineStart: '3px solid var(--ui-stroke-primary)', paddingInlineStart: '0.6rem', color: T2 } }, ...inline(l.replace(/^\s*>\s?/, ''), out.length)))
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) {
      flush()
      out.push(h('hr', { key: out.length, style: { border: 0, borderTop: STROKE, width: '100%', margin: 0 } }))
    } else if (/^\s*\|/.test(l)) {
      flush()
      out.push(pre([l]))
    } else {
      list && flush()
      para.push(l)
    }
  }

  if (code) out.push(pre(code))

  flush()

  return out
}
// A line of the ask as text and `code` chips: the ticks are the only marks read, and everything stays a React child.
const CODE_CHIP = { fontFamily: MONO, fontSize: '0.78rem', background: DEEP, borderRadius: '0.25rem', padding: '0 0.25rem' }
const SPAN = /`([^`\n]{1,200})`|(\b[\w-]+(?:\/[\w-]+)*\.(?:md|txt|json|csv|py|js|ts|html|ya?ml|pdf)\b)/g
const spans = (line, k) => {
  const out = []
  let at = 0

  for (const m of line.matchAll(SPAN)) {
    if (m.index > at) out.push(line.slice(at, m.index))

    out.push(h('code', { key: `${k}.${out.length}`, style: CODE_CHIP }, m[1] || m[2]))
    at = m.index + m[0].length
  }

  if (at < line.length) out.push(line.slice(at))

  return out
}
const paras = (txt, k) => String(txt).split('\n').map((l, i) => h('p', { key: `${k}${i}`, style: { margin: 0, overflowWrap: 'anywhere' } }, ...spans(l, `${k}${i}`)))
// A folded text: the first FOLD characters, "Read all (N characters)" for the rest, "Show less" to fold it again.
const FOLD = 1800
// The ticket page of the app: a route takes no parameter, so the ticket id travels in the route's query (`?id=`, encoded) and, set just before the app
// navigates, in CUR (read first when the hash carries none). The id is only ever compared with the ids of the list, never used as a path.
const CUR = { id: '' }
const hashId = () => {
  try {
    const q = typeof window === 'object' && window && window.location ? String(window.location.hash).split('?')[1] : ''

    return q ? Object.fromEntries(new URLSearchParams(q)).id || '' : ''
  } catch (err) {
    return ''
  }
}
const openTicket = id => {
  if (answering() || typeof id !== 'string' || !id) return

  CUR.id = id
  host.navigate(`${TICKET_PATH}?id=${enc(id)}`)
}
// The way into the app's own page for a ticket: none while an answer is in Review, held or on its way (leaving the page would drop it).
// Focus goes to the page heading once, when the page opens on a ticket.
const SEEN = new Set()
const grabOnce = key => el => {
  if (el && !SEEN.has(key)) {
    SEEN.add(key)

    if (el.focus) el.focus()
  }
}
const ticketGo = id => (answering() || !id ? null : () => openTicket(id))
function Doc({ src, k, w, plainOnly, all: whole }) {
  const all = chars(src)
  const open = whole || UI.open.has(k)
  const shown = open || all.length <= FOLD ? src : all.slice(0, FOLD).join('').trimEnd() + '…'
  let body

  try {
    body = plainOnly ? null : md(shown)
  } catch (err) {
    body = null
  }

  return h('div', { style: flex('0.4rem', { fontSize: '0.84rem', lineHeight: 1.55 }) },
    body || h('div', { dir: 'auto', style: BLOCK }, shown),
    all.length > FOLD && !whole ? btn(open ? w('Show less') : w('Read all ({n} characters)', { n: all.length }), () => flip(k), 'fold', { ...button, alignSelf: 'flex-start', fontSize: '0.75rem' }) : null)
}

// The card's thread, read once when the briefing is opened (and again only after a failed read): the body, the agent's newest word, the files attached.
const BRIEF_CAP = 20000
const LAST_CAP = 8000
const OPERATOR = /^(dashboard|operator|user|mission-control)(\b|:|$)/i
const RECORDED = /^(UNBLOCK|SCHEDULED|PARKED|DISCARDED|DISCARD)\s*:/
const briefKey = (board, task) => `${board}:${task}`
// At most three briefings are being read at once; the others wait, and a page that is left forgets those still waiting.
const READ = { live: 0, wait: [] }
const READ_AT_ONCE = 3
const pump = () => {
  while (READ.live < READ_AT_ONCE && READ.wait.length) {
    const next = READ.wait.shift()

    READ.live += 1
    next[1]()
  }
}
const dropQueue = () => {
  for (const [key] of READ.wait) UI.brief.delete(key)

  READ.wait = []
}
function readBrief(board, task) {
  const key = briefKey(board, task)
  const had = UI.brief.get(key)

  if ((had && had.s !== 'err') || !task || !board) return

  UI.brief.set(key, { s: 'load' })
  tell()
  READ.wait.push([key, () => load(key, board, task)])
  pump()
}
const loaded = () => {
  READ.live = Math.max(0, READ.live - 1)
  pump()
}
function load(key, board, task) {
  const q = board ? `?board=${enc(board)}` : ''

  get(`/kanban/tasks/${enc(task)}${q}`).then(r => {
    const k = isObj(r) && isObj(r.task) ? r.task : {}
    const said = (Array.isArray(r && r.comments) ? r.comments.slice(-300) : []).filter(c => isObj(c) && typeof c.body === 'string' && c.body.trim() && !OPERATOR.test(text(c.author)) && !RECORDED.test(c.body.trim()))
      .sort((a, b) => (Number(a.created_at) || 0) - (Number(b.created_at) || 0))
    const own = said.filter(c => text(c.author) === text(k.assignee))
    const last = (own.length ? own : said).pop()

    UI.brief.set(key, {
      s: 'ok',
      doc: typeof k.body === 'string' ? clean(k.body, BRIEF_CAP).trim() : '',
      last: last ? { text: clean(last.body, LAST_CAP).trim(), by: text(last.author).slice(0, MAX_LABEL), at: secondsOf(Number(last.created_at) || 0) } : null,
      files: (Array.isArray(r.attachments) ? r.attachments.slice(0, 50) : []).map(x => (isObj(x) ? text(x.stored_path).slice(0, 400) : '')).filter(Boolean)
    })
    tell()
  }, err => {
    UI.brief.set(key, { s: 'err', e: statusOf(err) })
    tell()
  }).finally(loaded)
}

// The files a text names (the console's own paths: ~/output and the agents' workspaces), by name with the place under it; opening one is the console's.
const OUT = /(?:~|\/(?:Users|home)\/[A-Za-z0-9._-]+)\/(?:output|\.hermes\/(?:kanban\/(?:boards\/[A-Za-z0-9][A-Za-z0-9_-]*\/)?(?:workspaces|attachments\/t_[0-9a-f]{4,32})|profiles\/[A-Za-z0-9][A-Za-z0-9_-]*\/workspace))\/[^\s`'"<>()[\]{}|*]{1,300}/gi
const ROOT = /^.*?\/(output|\.hermes\/(?:kanban\/(?:boards\/[^/]+\/)?(workspaces|attachments)\/(t_[0-9a-f]{4,32})|profiles\/([^/]+)\/workspace))(?=\/|$)/
const KIND = /\.(?:md|txt|json|csv|diff|patch|log|jsonl|py|js|ts|sh|html|ya?ml|toml|sql|xml|pdf|png|jpe?g|webp|gif)$/i
const filesOf = (srcs, task, w) => {
  const found = new Map()

  for (const src of srcs) {
    for (const m of String(src).slice(0, 20000).matchAll(OUT)) {
      const p = m[0].replace(/[.,;:!?]+$/, '').replace(/\/+$/, '')
      const root = ROOT.exec(p)
      const rest = root ? p.slice(root[0].length).split('/').filter(Boolean) : []

      if (!root || !rest.length || rest.some(x => x.startsWith('.')) || !(KIND.test(p) || m[0].endsWith('/') || !rest[rest.length - 1].includes('.')) || found.size >= 8) continue

      const base = root[1] === 'output' ? '~/output' : root[4] ? w("{name}'s workspace", { name: cap1(root[4]) }) : root[2] === 'workspaces' ? w(root[3] === task ? "This mission's workspace" : "Another mission's workspace") : w(root[3] === task ? 'Attached to this mission' : 'Attached to another mission')

      found.set(p, { name: rest[rest.length - 1], place: [base, ...rest.slice(0, -1)].join(' › '), path: p })
    }
  }

  return [...found.values()]
}
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1)
function Files({ list, w }) {
  return list.length
    ? h('div', { style: flex('0.35rem') },
        h('p', { style: microLabel }, w('Files it names')),
        ...list.map(f => h('div', { key: f.path, title: f.path, style: { ...line, background: CARD, padding: '0.35rem 0.75rem', display: 'grid', gap: '0.1rem' } },
          h('span', { dir: 'auto', style: { ...wrap, fontFamily: MONO, fontSize: '0.78rem', fontWeight: 500 } }, f.name),
          h('span', { dir: 'auto', style: { ...wrap, fontSize: '0.72rem', color: T3 } }, f.place))))
    : null
}

// The briefing block of one ask: closed it is one button (nothing is read until it is pressed); open it holds the card's own words and the agent's last word.
function Briefing({ c, t, w, name, go, detail }) {
  const key = briefKey(c.board, c.task)
  const r = UI.brief.get(key)
  const body = r && r.s === 'ok' ? r : null
  let inner

  const shut = UI.shut.has(key) && r && r.s === 'ok'

  if (!c.board) inner = btn(w('Open in Mission Control'), go, 'open', { ...button, width: '100%' })
  else if (!r || shut) inner = btn(w('Read the briefing'), () => { UI.shut.delete(key); readBrief(c.board, c.task); tell() }, 'read', { ...button, width: '100%' })
  else if (r.s === 'load') inner = h('p', { role: 'status', style: { ...muted, margin: 0, fontSize: '0.84rem' } }, w('Reading the briefing'))
  else if (r.s === 'err') inner = h('p', { role: 'status', style: { ...warn, fontSize: '0.84rem' } }, w('The briefing could not be read: {error}', { error: t.errCode(r.e) }), ' ', btn(w('Try again'), () => readBrief(c.board, c.task), 'again', { ...linkBtn, fontSize: '0.75rem' }))
  else if (!r.doc) inner = h('p', { style: { ...muted, margin: 0, fontSize: '0.84rem' } }, w('Nothing is written on this card beyond its title and the line above.'))
  else inner = [h(Doc, { key: 'd', src: r.doc, k: `b:${key}`, w, all: detail }), btn(w('Show less'), () => { UI.shut.add(key); tell() }, 'shut', { ...linkBtn, alignSelf: 'flex-start' })]

  return h('div', { style: flex('0.5rem') },
    h('section', { 'aria-label': w('The briefing'), style: { ...line, borderRadius: '0.625rem', background: CARD, padding: '0.7rem 0.9rem', display: 'grid', gap: '0.4rem' } },
      h('p', { style: microLabel }, w('The briefing')), inner),
    body && !shut && body.last
      ? h('section', { 'aria-label': w("The agent's last word"), style: { ...line, borderRadius: '0.625rem', background: DEEP, padding: '0.7rem 0.9rem', display: 'grid', gap: '0.4rem' } },
          h('p', { dir: 'auto', style: microLabel }, [w("The agent's last word"), name, body.last.at > 0 ? ago(t, body.last.at) : ''].filter(Boolean).join(' · ')),
          h(Doc, { src: body.last.text, k: `l:${key}`, w, all: detail }))
      : null,
    h(Files, { list: filesOf([c.files, body && body.doc, body && body.last && body.last.text, ...(body ? body.files : [])], c.task, w), w }))
}

// "Discuss with <agent>": a chat draft in the app, pointed at that agent, with the question quoted and NOT sent. An app that cannot do it gets the console's link.
// An answer in Review, in its 8 second hold or on its way: nothing may take the page away meanwhile.
const answering = () => Boolean(ANS.flow && ANS.flow.stage !== 'result')
const canChat = () => typeof host.newChat === 'function' && isObj(host.composer) && typeof host.composer.setDraft === 'function' && typeof host.composer.getDraft === 'function'
// The ticket's words as plain, one-line text the composer cannot turn into a chip: an `@` reference or a bare path, and a link, are each broken with a space.
const quiet1 = (s, n) => cut(text(s).replace(/\s+/g, ' ').trim().replace(/@/g, '@ ').replace(/:\/\//g, ': //'), n)
async function discuss(profile, title, question, head, fallback) {
  if (answering()) return

  let done = false

  try {
    await host.newChat(profile)

    // Only an empty fresh draft is written: words the owner already typed there are never replaced.
    const had = await host.composer.getDraft('new')

    if (!had || !String(had).trim()) done = (await host.composer.setDraft('new', `${head}\n> ${quiet1(title, 200)}\n>\n> ${quiet1(question, 700)}\n\n`)) === true
  } catch (err) {
    done = false
  }

  if (!done && fallback) fallback()
}

// One ask of a ticket, drawn as the console's ask panel: the agent's own sentence on why, the kind, what it needs, its words, the briefing, the files it names,
// how long it waits and its options. A fact or an option can be answered here; everything else is one button that opens the console.
function Ask({ c, row, t, w, name, base, label, detail }) {
  const kind = Object.hasOwn(t.kinds, c.kind) && t.kinds[c.kind]
  const head = c.what === 'decision' ? w('Needs your decision') : Object.hasOwn(t.heads, c.what) ? t.heads[c.what] : c.what
  const opts = c.groups.length > 0
  const stripe = c.kind === 'approval' ? GREEN : c.kind === 'decision' ? ACC : c.kind === 'fact' ? BLUE : c.kind === 'access' ? RED : 'var(--ui-stroke-primary)'
  const open = detail || UI.open.has(`r:${c.id}`)
  const cap = 700
  const shown = open || chars(c.said).length <= cap ? c.said : chars(c.said).slice(0, cap).join('').trimEnd() + '…'
  const mission = missionLink(base, c.board, c.task)
  const here = goTo(ticketLink(base, row.key))
  const approval = c.proposal || c.kind === 'approval'
  const kept = c.groups.some(g => g.opts.some(o => o.keep))
  const wait = [name, c.wait > 0 ? w('Waiting {time}', { time: dur(t, c.wait) }) : ''].filter(Boolean)

  return h('section', { 'aria-label': row.title || t.untitled, style: { ...flex('0.55rem'), padding: '0.95rem 0.85rem 1rem 1rem', border: STROKE, borderInlineStart: `3px solid ${stripe}`, borderRadius: '0.75rem', background: PANEL } },
    c.why ? h('div', { dir: 'auto', style: { ...wrap, fontWeight: 600, borderInlineStart: `2px solid ${ACC}`, paddingInlineStart: '0.6rem' } }, c.why)
      : c.high ? h('div', { style: { ...muted, fontSize: '0.8rem' } }, w('Marked high with no reason given, shown as normal.')) : null,
    h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' } },
      kind ? h('span', { style: { ...pill, ...wash(stripe, 16), letterSpacing: 0, borderRadius: '6px', fontSize: '0.66rem' } }, kind) : null,
      c.q ? h('span', { style: { ...muted, fontSize: '0.72rem' } }, w('Filed as a question')) : null),
    head ? h('div', { dir: 'auto', style: { ...wrap, fontWeight: 600, fontSize: '0.9rem' } }, head) : null,
    c.triage ? h('p', { role: 'note', dir: 'auto', style: { ...muted, ...wrap, margin: 0, fontSize: '0.8rem' } }, c.triage) : null,
    shown ? h('div', { dir: 'auto', style: { ...flex('0.5rem'), ...wrap, fontSize: '0.84rem' } }, ...paras(shown, 'p')) : null,
    !detail && (shown !== c.said || open) ? btn(open ? w('Show less') : w('Read all ({n} characters)', { n: chars(c.said).length }), () => flip(`r:${c.id}`), 'more', { ...button, alignSelf: 'flex-start', fontSize: '0.75rem' }) : null,
    approval && c.payload.length ? h('section', { 'aria-label': c.action || w('The briefing'), style: { ...line, borderRadius: '0.625rem', background: CARD, padding: '0.7rem 0.9rem', display: 'grid', gap: '0.3rem' } },
      c.action ? h('p', { dir: 'auto', style: microLabel }, c.action) : null,
      c.payload.map(([k, v]) => h('div', { key: k, dir: 'auto', style: { ...wrap, display: 'flex', gap: '0.75rem', fontSize: '0.84rem' } }, h('span', { style: muted }, k), h('span', null, v)))) : null,
    c.task && !approval ? h(Briefing, { c, t, w, name, go: here, detail }) : null,
    c.task && !approval ? null : h(Files, { list: filesOf([c.files], '', w), w }),
    wait.length ? h('div', { dir: 'auto', style: { ...muted, ...wrap, fontSize: '0.74rem' } }, wait.join(' · ')) : null,
    opts ? h('p', { style: microLabel }, w('Your decision')) : null,
    c.groups.map((g, i) =>
      h('div', { key: i, style: flex('0.4rem') },
        g.letter || g.label
          ? h('div', { style: { display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 } },
              g.letter ? h('span', { style: { flex: 'none', width: '1.4rem', height: '1.4rem', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.72rem', fontWeight: 700, color: INVERSE, background: PRIMARY } }, g.letter) : null,
              g.label ? h('span', { dir: 'auto', style: { ...wrap, fontWeight: 600, fontSize: '0.8rem' } }, g.label) : null)
          : null,
        h('ul', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 14rem), 1fr))', gap: '0.4rem', margin: 0, padding: 0 } }, g.opts.map(o => {
          const inner = [
            h('span', { key: 'c', style: { flex: 'none', border: '1px solid var(--ui-stroke-primary)', borderRadius: '999px', padding: '0 0.4rem', fontFamily: MONO, fontSize: '0.72rem', fontWeight: 600 } }, o.code),
            h('span', { key: 'w', dir: 'auto', style: { minWidth: 0, overflowWrap: 'break-word', flex: '1 1 7rem', fontSize: '0.86rem', fontWeight: 500 } }, o.text),
            o.rec ? h('span', { key: 'r', style: { flex: 'none', color: PRIMARY, background: tint(GREEN, 22), borderRadius: '0.25rem', padding: '0 0.375rem', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.02em' } }, w('Recommended')) : null
          ]
          const box = { ...line, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.25rem 0.5rem', padding: '0.45rem 0.7rem', minHeight: '2.75rem', minWidth: 0, background: CARD, borderColor: 'var(--ui-stroke-primary)', ...(o.rec ? { borderColor: `color-mix(in srgb, ${GREEN} 60%, transparent)`, background: `color-mix(in srgb, ${GREEN} 10%, transparent)` } : null) }

          return h('li', { key: o.code, style: { listStyle: 'none', minWidth: 0, display: 'flex', flexDirection: 'column' } },
            c.pick && CODE.test(o.code) && !o.keep
              ? h('button', { type: 'button', disabled: busy() || mine(c.pick), style: { ...box, flex: 1, textAlign: 'start', font: 'inherit', color: 'inherit', cursor: 'pointer' }, ...ring, onClick: o.asks ? () => { typed(c.pick, `${o.code}: `); ANS.focus = 'box'; tell() } : () => reviewing(c.pick, row.key, name, row.title, o.code) }, inner)
              : h('div', { style: { ...box, flex: 1 } }, inner))
        })))),
    // M578: a fact question, or an option of one, can be answered here (the option that asks for a value starts the same box with its code); the rest needs the console.
    c.fact || c.pick ? h(AnswerBox, { key: c.fact || c.pick, askId: c.fact || c.pick, ticketId: row.key, agent: name, title: row.title, full: c.full, cutOff: chars(c.said).length > 700, lab: c.q ? w('Your answer to the question, in your own words') : w('Or answer in your own words'), hint: w("Sent to the agent's own thread, as written, before the task leaves blocked."), ph: w('In your own words. It reaches the agent unedited.'), go: here, t })
      : null,
    c.like && !c.fact && !c.pick ? h('p', { style: { ...muted, margin: 0, fontSize: '0.8125rem' } }, t.ansNeeds) : null,
    h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem 0.5rem' } },
      btn(approval ? t.approveHere : w('Open in Mission Control'), here, 'open'),
      canChat() && row.who ? h('button', { key: 'chat', type: 'button', disabled: answering(), title: answering() ? t.discussBusy : undefined, 'aria-label': answering() ? `${w('Discuss with {name}', { name })}: ${t.discussBusy}` : undefined, style: { ...linkBtn, ...(answering() ? { opacity: 0.5, cursor: 'not-allowed' } : null) }, ...ring, onClick: () => discuss(row.who, row.title, c.said || row.title, t.quotedFrom, here) }, w('Discuss with {name}', { name })) : null,
      mission ? btn(w('View mission →'), goTo(mission), 'view', linkBtn) : null,
      null))
}

// A ticket as the console's My Tickets draws it: a card with the agent's face, the title, HIGH, the project, who waits and how long, "n awaiting you", then one panel for each ask.
function Card({ row, t, w, project, color, face, label, base, detail }) {
  useAnswerFlow()

  const c = row.card
  const name = label || cap1(row.who)
  const wait = [name, row.at > 0 ? w('waiting {time}', { time: dur(t, Math.max(0, Date.now() / 1000 - row.at)) }) : ''].filter(Boolean).join(' · ')
  const open = detail || UI.open.has(`a:${row.key}`)
  const shown = open ? c.asks : c.asks.slice(0, 1)
  const n = c.goes || row.asks

  return h('li', { style: { ...flex('0.9rem'), listStyle: 'none', padding: `1.1rem ${GUTTER}`, border: STROKE, borderRadius: '1rem', background: CARD } },
    h('div', { style: { display: 'flex', alignItems: 'flex-start', gap: '0.8rem', flexWrap: 'wrap', minWidth: 0 } },
      asLink(h(Face, { who: row.who, name, src: face }), detail ? null : ticketGo(row.key), row.title || t.untitled, { flex: 'none', alignSelf: 'flex-start', borderRadius: '50%' }),
      h('div', { style: flex('0.2rem', { flex: '1 1 14rem' }) },
        h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem', minWidth: 0 } },
          h(detail ? 'h1' : 'h2', { dir: 'auto', tabIndex: detail ? -1 : undefined, ref: detail ? grabOnce(row.key) : undefined, style: { ...wrap, margin: 0, fontWeight: 700, fontSize: detail ? '1.5rem' : '1.05rem', letterSpacing: detail ? '-0.02em' : undefined, outline: detail ? 'none' : undefined } }, asLink(row.title || t.untitled, detail ? null : ticketGo(row.key), row.title || t.untitled, { fontWeight: 700 })),
          c.high ? h('span', { style: high }, t.high) : null,
          project ? h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '0.25rem', ...muted, fontSize: '0.72rem', fontWeight: 500, minWidth: 0 } },
            h('span', { 'aria-hidden': 'true', style: { flex: 'none', width: '0.5rem', height: '0.5rem', borderRadius: '50%', background: color || toneOf(project) } }),
            h('span', { dir: 'auto', style: wrap }, project)) : null),
        wait ? h('div', { dir: 'auto', style: { ...muted, ...wrap, fontSize: '0.78rem' } }, wait) : null,
        c.labels && c.labels.length ? h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.3rem' } }, c.labels.slice(0, 4).concat(c.labels.length > 4 ? [`+${c.labels.length - 4}`] : []).map(x => h('span', { key: x, dir: 'auto', style: { ...pill, ...wash('var(--ui-text-primary)', 8), fontWeight: 500, letterSpacing: 0 } }, x))) : null),
      row.asks ? h('span', { style: { flex: 'none', padding: '0.25rem 0.6rem', borderRadius: '0.5rem', ...wash(ACC, 12), fontSize: '0.75rem', fontWeight: 700 } }, w('{n} awaiting you', { n: row.asks })) : null),
    shown.map(a => h(Ask, { key: a.id, c: a, row, t, w, name, base, label, detail })),
    !open && !detail && c.asks.length > 1 ? btn(w('Show all {n}', { n: c.asks.length + c.more }), redo(() => UI.open.add(`a:${row.key}`)), 'asks', { ...button, alignSelf: 'flex-start' }) : null,
    open && c.more ? h('div', { style: { ...muted, fontSize: '0.8rem' } }, t.askMore(c.more)) : null,
    n ? h('div', { style: { ...muted, fontSize: '0.75rem', fontVariantNumeric: 'tabular-nums' } }, w('{n} answers to go', { n }, '{n} answer to go')) : null,
    c.blocks ? h('div', { dir: 'auto', style: { ...muted, ...wrap, fontSize: '0.72rem' } }, c.basis ? w('Blocks {n} ({bases})', { n: c.blocks, bases: c.basis }) : w('Blocks {n}', { n: c.blocks })) : null)
}

// A stuck mission: nothing has moved it for days, so the console asks. Nudge, Park and "It's fine" are the console's.
function Stuck({ row, t, w, base, label, face, project, color }) {
  const c = row.card
  const name = label || cap1(row.who)
  const here = goTo(ticketLink(base, row.key))
  const mission = missionLink(base, c.board, c.task)
  const when = c.since > 0 ? new Date(c.since * 1000).toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''
  const said = (when ? w('{who} has made no progress on this card since {since}.', { who: name || w('Nobody'), since: when }) : w('{who} has made no progress on this card.', { who: name || w('Nobody') })) + (c.status ? ` ${w('The card is {status}.', { status: c.status })}` : '')

  return h('li', { style: { ...flex('0.6rem'), listStyle: 'none', padding: `1.1rem ${GUTTER}`, border: STROKE, borderRadius: '1rem', background: CARD } },
    h('div', { style: { display: 'flex', alignItems: 'flex-start', gap: '0.8rem', minWidth: 0 } },
      h(Face, { who: row.who || 'mission', name: name || '?', src: face }),
      h('div', { style: flex('0.2rem', { flex: 1 }) },
        h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem', minWidth: 0 } },
          h('h3', { dir: 'auto', style: { ...wrap, margin: 0, fontWeight: 700, fontSize: '1.05rem' } }, asLink(row.title || t.untitled, mission, row.title || t.untitled, { fontWeight: 700 })),
          h('span', { style: { ...pill, ...wash(ACC, 14), border: `1px solid ${tint(ACC, 40)}` } }, t.stuckPill),
          project ? h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '0.25rem', ...muted, fontSize: '0.72rem', fontWeight: 500, minWidth: 0 } },
            h('span', { 'aria-hidden': 'true', style: { flex: 'none', width: '0.5rem', height: '0.5rem', borderRadius: '50%', background: color || toneOf(project) } }),
            h('span', { dir: 'auto', style: wrap }, project)) : null),
        h('div', { style: { ...muted, fontSize: '0.78rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' } }, w('Asked by the console'), mission ? btn(w('View the mission'), goTo(mission), 'view', { ...linkBtn, minHeight: 0, padding: 0, fontSize: '0.75rem', color: PRIMARY }) : null))),
    c.q ? h('div', { dir: 'auto', style: { ...wrap, fontWeight: 600, fontSize: '0.95rem' } }, c.q) : null,
    h('div', { dir: 'auto', style: { ...muted, ...wrap, fontSize: '0.8rem' } }, said),
    h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem 0.5rem' } }, btn(w('Open in Mission Control'), here, 'open')))
}

// Only a page's first state (loading, failed, refused) is a `status` that is announced; later notes are not read out on every refresh.
const noteIn = (body, t, role) => (k, style = muted) => body.push(h('p', { key: k, role, style }, t[k]))
const openBtn = (url, t, none) =>
  url
    ? h('button', { key: 'open', type: 'button', style: { ...line, padding: '0.375rem 0.75rem', alignSelf: 'flex-start', cursor: 'pointer' }, ...ring, onClick: () => CTX && CTX.os.openExternal(url) }, t.open)
    : none ? h('p', { key: 'addr', style: { ...muted, margin: 0 } }, t[none]) : null
// `wide`: the console centres its screens in a wide column (Home and My Tickets); the squad page stays full width.
const shell = (title, intro, body, wide, extra) => {
  const inner = [
    h('header', { key: 'h', style: { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem' } },
      h('div', { style: flex('0.2rem', { flex: '1 1 20rem' }) },
        h('h1', { style: { fontSize: '1.5rem', fontWeight: 700, letterSpacing: '-0.02em', margin: 0 } }, title),
        intro ? h('p', { style: { ...muted, margin: 0, fontSize: '0.875rem', maxWidth: '42rem' } }, intro) : null),
      extra || null),
    h('div', { key: 'b', style: flex(wide ? '1rem' : '0.75rem') }, body)
  ]

  return h('div', { style: flex('0.75rem', { height: '100%', overflow: 'auto', padding: wide ? '2rem clamp(0.5rem, 3vw, 1.5rem)' : '1.25rem' }) }, wide ? h('div', { style: flex('1rem', { width: '100%', maxWidth: '84rem', marginInline: 'auto' }) }, ...inner) : inner)
}

const ok = x => Boolean(x && x.owner)
// What the filters leave of the list: by label (a ticket with any chosen label, or none when "No label" is chosen), and only the aging ones when the chip is on.
const narrow = (rows, labelled) => rows.filter(r => (!labelled || !UI.labels.size || (r.card.labels && r.card.labels.length ? r.card.labels.some(x => UI.labels.has(x)) : UI.labels.has(''))) && (!UI.aging || r.card.aging))
const toggle = (set, k) => redo(() => (set.delete(k) || set.add(k)))
// The labels row (only where this Hermes offers labels) and the Aging chip; both filter this page's list and read nothing.
function Filters({ rows, stuck, w }) {
  useAnswerFlow()

  const offered = rows.some(r => r.card.labels)
  const count = new Map()

  for (const r of rows) for (const x of r.card.labels && r.card.labels.length ? r.card.labels : ['']) count.set(x, (count.get(x) || 0) + 1)

  const names = [...count.keys()].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : count.get(b) - count.get(a) || (a < b ? -1 : 1)))
  const aging = narrow(rows, true).filter(r => r.card.aging).length + stuck.filter(r => r.card.aging).length
  const chipOf = on => ({ ...button, minHeight: '2.1rem', borderRadius: '10px', fontWeight: 600, ...(on ? { background: 'var(--ui-bg-secondary)', borderColor: 'var(--ui-stroke-primary)' } : null) })

  return offered || aging || UI.aging
    ? h('div', { role: 'group', 'aria-label': w('Filter by label'), style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' } },
        offered ? h('span', { style: microLabel }, w('Labels')) : null,
        offered ? (UI.open.has('labels') ? names : names.filter((x, i) => i < LABELS_SHOW || UI.labels.has(x))).map(x => h('button', { key: x, type: 'button', 'aria-pressed': UI.labels.has(x) ? 'true' : 'false', style: chipOf(UI.labels.has(x)), ...ring, onClick: toggle(UI.labels, x) }, x === '' ? w('No label') : x, h('span', { style: { ...muted, fontSize: '0.72rem', marginInlineStart: '0.35rem' } }, count.get(x)))) : null,
        offered && names.length > LABELS_SHOW ? btn(UI.open.has('labels') ? w('Show less') : w('Show all {n}', { n: names.length }), () => flip('labels'), 'allLabels', linkBtn) : null,
        offered && UI.labels.size ? btn(w('Clear'), redo(() => UI.labels.clear()), 'clear', linkBtn) : null,
        aging || UI.aging ? h('button', { type: 'button', 'aria-pressed': UI.aging ? 'true' : 'false', title: w('Waiting over {time}', { time: w('{n} days', { n: 1 }, '{n} day') }), style: chipOf(UI.aging), ...ring, onClick: redo(() => { UI.aging = !UI.aging }) }, w('Aging'), h('span', { style: { ...muted, fontSize: '0.72rem', marginInlineStart: '0.35rem' } }, aging)) : null)
    : null
}

function Page() {
  const t = useLang()
  const w = t.w
  const tickets = useTickets()
  const scope = useScope()

  usePageAnswers(scope)

  const tk = tickets.data
  const tr = ok(tk) ? tk.rows : []
  const sr = ok(tk) ? tk.stuck.rows : []
  const nT = ok(tk) ? tk.total : 0
  const nS = ok(tk) ? tk.stuck.total : 0
  const body = []
  const tStale = Boolean(tickets.isError || (tk && tk.partial))
  const url = tk && tk.url
  const note = noteIn(body, t, 'status')

  // Every state says at least one sentence: loading, failed, refused, partial or all clear.
  if (tickets.isError && !tk) note('tixError')
  else if (!tk) body.push(h('p', { key: 'loading', role: 'status', style: muted }, w('Reading the decision queue')))
  else if (!tk.owner) note('ownerTix')
  else if (!nT && !nS && tStale) note(tickets.isError ? 'tixError' : 'tixPartial')

  // A send that ended after its card was gone (answered elsewhere, or the list moved on) still says how it ended, once.
  const lost = ANS.last && !tr.some(r => r.card && r.card.asks.some(a => (a.fact || a.pick) === ANS.last.askId)) ? ANS.last : null

  if (lost) lost.seen = true
  if (lost) body.push(h('p', { key: 'last', role: 'status', style: bold }, (lost.kind === 'ok' ? t.ansLastOk : lost.kind === 'unsure' ? t.ansLastUnsure : t.ansLastNo)(lost.title || t.untitled)))

  if (tStale && (nT || nS)) body.push(h('p', { key: 'stale', role: 'status', style: warn }, t.stale))
  if (ok(tk) && (nT || nS) && !url) note('noAddress')

  const rows = narrow(tr, true)
  const stuck = UI.aging ? sr.filter(r => r.card.aging) : sr
  const shown = rows.slice(0, UI.show)
  const face = r => tk.faces && tk.faces.get(r.who)
  const name = r => (tk.names && tk.names.get(r.who)) || ''
  const base = url || ''

  if (ok(tk) && tk.more) body.push(h('p', { key: 'cap', role: 'status', style: warn }, t.tixMore(tk.rows.length, nT)))
  if (ok(tk) && (nT || nS)) body.push(h(Filters, { key: 'f', rows: tr, stuck: sr, w }))

  if (shown.length) {
    body.push(h('ul', { key: 'tl', style: flex('0.75rem', { margin: 0, padding: 0 }) }, shown.map(r => h(Card, { key: r.key, row: r, t, w, project: tk.projects && tk.projects.get(r.card.board), color: tk.colors && tk.colors.get(r.card.board), face: face(r), label: name(r), base }))))
    rows.length > shown.length && body.push(btn(w('Show all {n}', { n: rows.length }), redo(() => { UI.show = Infinity }), 'show', { ...button, alignSelf: 'flex-start' }))
  }

  if (ok(tk) && !tStale && !shown.length && !stuck.length) {
    body.push(h('p', { key: 'none', role: 'status', style: muted }, w(UI.labels.size && nT ? 'No ticket carries the chosen labels.' : UI.aging && (nT || nS) ? 'Nothing here is aging.' : 'Nothing is waiting on you.')))
  }

  if (stuck.length) {
    body.push(h('section', { key: 'st', 'aria-labelledby': 'mc-stuck', style: flex('0.6rem') },
      h('h2', { id: 'mc-stuck', style: { margin: 0, fontSize: '1rem', fontWeight: 700 } }, w('{n} stuck missions', { n: nS }, '{n} stuck mission')),
      h('p', { style: { ...muted, margin: 0, fontSize: '0.875rem' } }, w(nS === 1 ? 'Nothing has moved this card for days, so the console is asking. No agent asked for anything.' : 'Nothing has moved these cards for days, so the console is asking. No agent asked for anything.')),
      h('ul', { style: flex('0.75rem', { margin: 0, padding: 0 }) }, stuck.map(r => h(Stuck, { key: r.key, row: r, t, w, base, label: name(r), face: face(r), project: tk.projects && tk.projects.get(r.card.board), color: tk.colors && tk.colors.get(r.card.board) }))),
      tk.stuck.more ? h('p', { style: muted }, t.moreT(tk.stuck.more)) : null))
  }

  return shell(w('Tickets waiting on you'), w('Each ticket is one thing an agent created and needs from you. A ticket can hold several asks; clear them and the agent continues.'), body, true, url ? btn(t.open, goTo(url), 'open') : null)
}

// One ticket on a page of its own: the same card as the Waiting page, every ask open and whole, the briefing read on open. The ticket comes from the same
// tickets query as the list (a cold open reads it); the answer flow is the one block above, so one answer is in flight at most, whichever page it started on.
function TicketPage() {
  const t = useLang()
  const w = t.w
  const tickets = useTickets()
  const scope = useScope()

  usePageAnswers(scope)
  useAnswerFlow()

  const id = hashId() || CUR.id
  const tk = tickets.data
  const row = ok(tk) && id ? tk.rows.find(r => r.key === id) : null
  // The send that just ended on this ticket, when its card is gone because the ticket left the list: the line says how it ended, once.
  const lost = id && ANS.last && ANS.last.ticketId === id && !(row && row.card.asks.some(a => (a.fact || a.pick) === ANS.last.askId)) ? ANS.last : null
  const body = []
  const back = answering() ? null : () => host.navigate(PATH)
  const backBtn = btn(`← ${t.title}`, back, 'back')

  // The id was handed over once, by the click; after that the address is the only place it is read from.
  useEffect(() => {
    CUR.id = ''

    return () => void dropQueue()
  }, [])

  // The briefing of every open ask is read once, when the page opens on the ticket (three at a time, the rest wait their turn).
  useEffect(() => {
    if (row) for (const a of row.card.asks) if (a.task && a.board) readBrief(a.board, a.task)
  }, [row ? row.key : ''])

  if (lost) lost.seen = true

  if (tickets.isError && !tk) body.push(failed(t, 'e', 'tixError', tickets.error, muted))
  else if (!tk) body.push(h('p', { key: 'l', role: 'status', style: muted }, w('Reading the decision queue')))
  else if (!tk.owner) body.push(h('p', { key: 'o', role: 'status', style: muted }, t.ownerTix))
  else if (lost && !row) body.push(h('p', { key: 'last', role: 'status', style: bold }, (lost.kind === 'ok' ? t.ansLastOk : lost.kind === 'unsure' ? t.ansLastUnsure : t.ansLastNo)(lost.title || t.untitled)))
  else if (!row) body.push(h('p', { key: 'g', role: 'status', style: bold }, id ? t.ticketGone : t.ticketNone))
  else {
    if (lost) body.push(h('p', { key: 'last', role: 'status', style: bold }, (lost.kind === 'ok' ? t.ansLastOk : lost.kind === 'unsure' ? t.ansLastUnsure : t.ansLastNo)(lost.title || t.untitled)))

    if (tickets.isError || tk.partial) body.push(h('p', { key: 's', role: 'status', style: warn }, t.stale))

    if (!tk.url) body.push(h('p', { key: 'a', role: 'status', style: muted }, t.noAddress))

    body.push(h('ul', { key: 'c', style: flex('0.75rem', { margin: 0, padding: 0 }) }, h(Card, { row, t, w, project: tk.projects && tk.projects.get(row.card.board), color: tk.colors && tk.colors.get(row.card.board), face: tk.faces && tk.faces.get(row.who), label: (tk.names && tk.names.get(row.who)) || '', base: tk.url || '', detail: true })))
  }

  return h('div', { style: flex('0.75rem', { height: '100%', overflow: 'auto', padding: '1.5rem clamp(0.5rem, 3vw, 1.5rem)' }) },
    h('div', { style: flex('1rem', { width: '100%', maxWidth: '84rem', marginInline: 'auto' }) }, h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' } }, backBtn), ...body))
}

function SquadPage() {
  const t = useLang()
  const q = useSquad()
  const d = q.data
  const body = []
  const note = noteIn(body, t, 'status')
  const calm = noteIn(body, t)
  const list = (k, rows) => body.push(h('ul', { key: k, style: ul }, rows.map(row => h(Row, { key: row.key, row, sub: { untitled: '', line: row.sub } }))))

  if ((q.isError && !d) || (d && d.signedOut)) note('squadError')
  else if (!d) note('squadLoading')
  else if (!d.owner) note('squadOwner')
  else {
    const word = { working: t.sWork, waiting: t.sWait, none: t.sNone, unknown: t.sUnknown }
    const ago_ = at => (at > 0 ? ago(t, at) : '')
    // Neither agents nor chats shown to them: said once.
    const unsure = d.colleague === null
    const hidden = d.colleague !== false && !d.people.length && !d.room && d.found

    if (d.people.length) body.push(h('p', { key: 'n', style: bold }, t.squadCount(d.people.length + d.more, d.active)))
    if (d.boards) calm('squadBoards', warn)
    if (d.partial) calm('squadPartial', warn)
    else if (q.isError) calm('stale', warn)

    if (d.people.length) {
      list('p', d.people.map(p => ({ ...p, title: p.title || word[p.state], sub: p.title ? word[p.state] : '' })))
      if (d.more) body.push(h('p', { key: 'm', style: muted }, t.more(d.more)))
    } else calm(unsure ? 'squadUnsure' : hidden ? 'squadYou' : 'squadEmpty')

    if (d.room) {
      body.push(h('p', { key: 'r', dir: 'auto', style: { ...bold, ...wrap } }, t.squadLatest(d.room.label, ago_(d.room.at))))
      if (d.msgs.length) list('g', d.msgs.map(m => ({ ...m, sub: ago_(m.at) })))
      else if (!d.partial) calm('squadNoMsgs')
    } else if (d.found && !hidden) calm(unsure ? 'squadUnsure' : d.colleague ? 'squadYouChat' : 'squadNoRooms')

    body.push(openBtn(d.url, t, d.colleague === false ? 'squadNoAddr' : ''))
  }

  return shell(t.squadTitle, t.squadIntro, body)
}

// >>> projects-board (M594): the console's Projects and each project's Kanban board, and one card, READ ONLY. Every call is a GET through `get`.
// The writes (M595) are not here: the menu, the drag and the new card are in the `board-actions` block below, and `act` (from `boardActs`) is all a card and a column
// are handed of it. This block only draws and reads.
const PB_EVERY = 60000 // GET /kanban/board?board=all reads every board: once a minute while a page is open and the window is visible, slower after a failure
const COL_SHOW = 20
const MAX_PROJECTS = 200
const MAX_BOARD_CARDS = 4000
const MAX_COMMENTS = 30
const MAX_RUNS = 8
// The console's four lanes and the statuses each holds (board.js BOARD_LANES). "Needs you" is the blocked cards of the board read; the console also feeds it
// from /needs-you, which this page does not read.
const LANES = [
  { key: 'backlog', name: 'Backlog', statuses: ['triage', 'todo', 'scheduled', 'ready'] },
  { key: 'needs', name: 'Needs you', statuses: ['blocked'] },
  { key: 'flight', name: 'In flight', statuses: ['running', 'review'] },
  { key: 'done', name: 'Done', statuses: ['done'] }
]
const LANE_OF = Object.fromEntries(LANES.flatMap(l => l.statuses.map(s => [s, l.key])))
const STATUS_NAME = { triage: 'Triage', todo: 'Todo', scheduled: 'Scheduled', ready: 'Ready', running: 'Running', blocked: 'Blocked', review: 'Review', done: 'Done' }
// What this page remembers while it is open (memory only): the filters of the one project shown, which columns are unfolded, and the read's failures.
const PB = { ref: '', who: '', label: '', needs: false, q: '', more: new Set(), fails: 0, skip: 0 }
const NONE = '*none'
const pbReset = ref => {
  if (PB.ref !== ref) {
    PB.ref = ref
    PB.who = PB.label = PB.q = ''
    PB.needs = false
    PB.more.clear()
  }
}
const hashQ = () => {
  try {
    const q = typeof window === 'object' && window && window.location ? String(window.location.hash).split('?')[1] : ''

    return q ? Object.fromEntries(new URLSearchParams(q)) : {}
  } catch (err) {
    return {}
  }
}
const num = v => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0)
const stamp = v => (num(v) ? secondsOf(num(v)) : 0)
const hex = c => (typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c) ? c : '')
const strs = (v, n, k = MAX_LABEL) => (Array.isArray(v) ? v.map(x => text(x).slice(0, k)).filter(Boolean).slice(0, n) : [])
// One card of the board read, as the board draws it: its lane from its status, the stuck mark and the held words from the server's own fields.
const cardOfBoard = (k, col) => {
  const status = text(k.status || col).slice(0, 30)
  const lc = isObj(k.link_counts) ? k.link_counts : {}
  const said = text(k.latest_summary)

  return {
    id: text(k.id).slice(0, 200),
    board: text(k.board).slice(0, 100),
    title: cut(text(k.title).trim(), MAX_TITLE),
    status,
    lane: LANE_OF[status] || '',
    who: text(k.assignee).slice(0, MAX_LABEL),
    prio: k.priority === 'urgent' ? 3 : k.priority === 'high' ? 2 : Math.floor(num(k.priority)),
    labels: strs(k.labels, 12),
    lall: strs(k.labels, 200),
    comments: Math.floor(num(k.comment_count)),
    parents: Math.floor(num(lc.parents)),
    children: Math.floor(num(lc.children)),
    at: stamp(k.completed_at) || stamp(k.started_at) || stamp(k.created_at),
    cat: stamp(k.completed_at),
    line: cut(plain(said).replace(/\s+/g, ' ').trim(), 160),
    stuck: k.stuck === true,
    silent: k.stuck === true && Number(k.stuck_seconds) >= 0 ? Number(k.stuck_seconds) : -1,
    held: isObj(k.held) ? cut(text(k.held.words).trim(), 120) : '',
    off: status === 'done' && /^\s*(?:discarded|closed as a duplicate)\b/i.test(said)
  }
}
// The agents' own names and pictures (one read of /profiles; the pictures are `faces`, kept 30 minutes).
const PROFILES = '/profiles'
async function crew() {
  const [ids, fc] = await Promise.all([get(PROFILES).catch(() => null), faces()])
  const names = new Map()

  for (const p of isObj(ids) && Array.isArray(ids.profiles) ? ids.profiles : []) {
    if (!isObj(p) || typeof p.name !== 'string') continue

    const label = text(isObj(p.look) && p.look.label) || text(p.display_name)

    if (label) names.set(p.name, label.slice(0, MAX_LABEL))
  }

  return { names, faces: fc }
}
// The projects, their boards' names and every card of every board, in one answer: GET /projects, /kanban/boards and /kanban/board?board=all (the heavy one).
// The projects are what the page is about, so a failure of that one throws; the board read failing leaves the projects with their counts unknown.
async function pboardRead() {
  const t0 = Date.now()
  const one = p => get(p).then(v => ({ v }), e => ({ e }))
  const [pr, br, bd, who, ad] = await Promise.all([one('/projects'), one('/kanban/boards'), one('/kanban/board?board=all'), crew(), addr()])

  if (pr.e || !isObj(pr.v) || !Array.isArray(pr.v.projects)) {
    PB.fails += 1

    throw pr.e || new Error('the projects are not a list')
  }

  const boards = new Map()
  const seen = new Set()

  for (const b of !br.e && isObj(br.v) && Array.isArray(br.v.boards) ? br.v.boards : []) {
    if (isObj(b) && typeof b.slug === 'string') boards.set(b.slug, { name: text(b.name).trim().slice(0, MAX_LABEL), color: hex(b.color) })
  }

  const projects = pr.v.projects.filter(p => isObj(p) && typeof p.slug === 'string' && p.slug && !seen.has(p.slug) && seen.add(p.slug)).slice(0, MAX_PROJECTS).map(p => {
    const folders = Array.isArray(p.folders) ? p.folders.length : 0

    return {
      ref: p.slug,
      name: text(p.name).trim().slice(0, MAX_LABEL) || p.slug,
      color: hex(p.color),
      path: text(p.primary_path).slice(0, 300),
      more: Math.max(0, folders - 1),
      desc: cut(text(p.description).trim(), 400),
      board: text(p.board_slug).slice(0, 100),
      live: p.board_live === true
    }
  })
  const cards = new Map(projects.map(p => [p.ref, []]))
  let total = 0
  let cutOff = false
  let whole = true

  if (!bd.e && isObj(bd.v) && Array.isArray(bd.v.columns)) {
    whole = bd.v.complete !== false

    for (const col of bd.v.columns) {
      for (const k of isObj(col) && Array.isArray(col.tasks) ? col.tasks : []) {
        const list = isObj(k) && isObj(k.project) && text(k.id) ? cards.get(text(k.project.slug)) : null

        if (!list) continue
        if (total >= MAX_BOARD_CARDS) cutOff = true
        else if (text(k.status || col.name) !== 'archived') {
          list.push(cardOfBoard(k, text(col.name)))
          total += 1
        }
      }
    }
  }

  PB.fails = 0

  if (!bd.e && isObj(bd.v) && Array.isArray(bd.v.columns)) baSeen(t0)

  return { projects, cards, boards, okCards: !bd.e && isObj(bd.v) && Array.isArray(bd.v.columns), cardsErr: bd.e || null, partial: !whole || cutOff, ...who, url: ad, at: Date.now() / 1000 }
}
// One card whole, from GET /kanban/tasks/{id}: its text, comments, links and runs. A 404 is "gone"; other failures throw.
async function cardRead(board, task) {
  const t0 = Date.now()
  let a

  try {
    a = await get(`/kanban/tasks/${enc(task)}?board=${enc(board || '')}`)
  } catch (err) {
    if (statusOf(err) === 404) return { gone: true }

    PB.fails += 1

    throw err
  }

  const k = isObj(a) && isObj(a.task) ? a.task : null

  if (!k) throw new Error('the card is not an answer')

  baSeen(t0)

  const info = new Map()

  for (const x of [].concat(Array.isArray(a.link_tasks) ? a.link_tasks : [], Array.isArray(a.child_results) ? a.child_results : [])) {
    if (isObj(x) && text(x.id)) info.set(text(x.id), { title: cut(text(x.title).trim(), MAX_TITLE), status: text(x.status).slice(0, 30) })
  }

  const links = isObj(a.links) ? a.links : {}
  const ref = l => strs(l, 30, 200).map(i => ({ id: i, title: '', status: '', ...(info.get(i) || {}) }))
  const who = await crew()
  const ad = await addr()

  PB.fails = 0

  return {
    ...cardOfBoard({ ...k, board }, ''),
    ...who,
    url: ad,
    desc: typeof k.body === 'string' ? clean(k.body, BRIEF_CAP).trim() : '',
    block: cut(text(k.block_reason).trim(), 600),
    waits: ref(links.parents),
    subs: ref(links.children),
    comments: (Array.isArray(a.comments) ? a.comments : []).filter(c => isObj(c) && typeof c.body === 'string' && c.body.trim()).slice(-MAX_COMMENTS).reverse()
      .map(c => ({ by: text(c.author).slice(0, MAX_LABEL), at: stamp(c.created_at), text: clean(c.body, 3000).trim() })),
    runs: (Array.isArray(a.runs) ? a.runs : []).filter(isObj).slice(-MAX_RUNS).reverse().map(r => ({
      who: text(r.profile).slice(0, MAX_LABEL),
      state: text(r.outcome || r.status).replace(/_+/g, ' ').slice(0, 40),
      at: stamp(r.ended_at) || stamp(r.started_at),
      said: cut(clean([r.summary, r.error].filter(x => typeof x === 'string' && x.trim()).join('\n'), 1200).trim(), 400)
    }))
  }
}
let PB_USERS = 0
let PB_STOP = null
// One timer while any of these pages is open: every minute when the window is visible, and after a failed read every 2nd, 4th, then 8th minute.
const usePBTimer = () => useEffect(() => {
  PB_USERS += 1

  if (!PB_STOP) {
    PB_STOP = every(() => {
      if (!queryClient || (typeof document === 'object' && document.visibilityState === 'hidden')) return
      if (PB.fails > 0 && (PB.skip += 1) < 2 ** Math.min(PB.fails, 3)) return

      PB.skip = 0

      for (const k of ['pboard', 'card']) queryClient.refetchQueries({ queryKey: [ID, k], type: 'active' }, { cancelRefetch: false })
    }, PB_EVERY)
  }

  return () => {
    PB_USERS -= 1

    if (PB_USERS < 1 && PB_STOP) PB_STOP = void PB_STOP()
  }
}, [])
const usePBoard = () => {
  const scope = useScope()

  usePBTimer()

  return useQuery({ queryKey: [ID, 'pboard', scope], queryFn: pboardRead, staleTime: 50000, refetchOnWindowFocus: false, retry: 0 })
}
const useCard = (board, id) => {
  const scope = useScope()

  usePBTimer()

  return useQuery({ queryKey: [ID, 'card', scope, board, id], queryFn: () => cardRead(board, id), enabled: Boolean(id), staleTime: 30000, refetchOnWindowFocus: false, retry: 0 })
}
const pbRefresh = () => {
  PB.fails = 0
  PB.skip = 0

  if (queryClient && queryClient.refetchQueries) for (const k of ['pboard', 'card']) queryClient.refetchQueries({ queryKey: [ID, k], type: 'active' })
}
const useWidth = () => {
  const [wide, set] = useState(typeof window === 'object' && window && window.innerWidth ? window.innerWidth : 1200)

  useEffect(() => {
    const f = () => set(window.innerWidth)

    if (typeof window !== 'object' || !window || !window.addEventListener) return void 0

    window.addEventListener('resize', f)

    return () => window.removeEventListener('resize', f)
  }, [])

  return wide
}
// The address is the only place a page reads its project or card from; `NAV` carries it for the one click that opens the page, for an app whose hash is late.
const NAV = { ref: '', id: '', board: '' }
const openProject = ref => (typeof ref === 'string' && ref ? () => { NAV.ref = ref; host.navigate(`${PROJECT_PATH}?ref=${enc(ref)}`) } : null)
const openCard = (board, id) => (typeof id === 'string' && id ? () => { NAV.id = id; NAV.board = board || ''; host.navigate(`${CARD_PATH}?id=${enc(id)}&board=${enc(board || '')}`) } : null)
const statusWord = (w, s) => (STATUS_NAME[s] ? w(STATUS_NAME[s]) : s)
const countsOf = list => {
  const by = Object.fromEntries(LANES.map(l => [l.key, 0]))

  for (const c of list) if (c.lane) by[c.lane] += 1

  return { by, stuck: list.filter(c => c.stuck).length, other: list.filter(c => !c.lane).length }
}
const keepCard = c => (!PB.who || (PB.who === NONE ? !c.who : c.who === PB.who)) && (!PB.label || c.labels.includes(PB.label)) && (!PB.needs || c.lane === 'needs') &&
  (!PB.q.trim() || [c.title, c.id, c.who, c.line].join(' ').toLowerCase().includes(PB.q.trim().toLowerCase()))
const mark = (style, label) => h('span', { style: { ...pill, ...style } }, label)
// One card of a board, drawn like the console's: priority chip, status badge and the menu on top, the title, one muted line, then comments and labels on the left and the agent and
// the age on the right. The title opens the card's own page; so does a click anywhere else on the card. `act` is what the writes hand it (the menu and the drag).
const BACKLOG_PREVIEW = 4
const BADGE = { blocked: () => ({ ...wash(ACC, 14), border: `1px solid ${tint(ACC, 40)}` }), running: () => wash(GREEN, 14), done: () => wash(GREEN, 14), review: () => wash(BLUE, 14) }
const NEUTRAL = { background: 'var(--ui-bg-secondary)', color: T2 }
const badgeOf = (c, t, w) => (c.off ? [w('Discarded'), NEUTRAL] : c.lane === 'backlog' && c.status !== 'scheduled' && c.status !== 'triage' ? [t.badgeQueued, NEUTRAL] : [statusWord(w, c.status), (BADGE[c.status] || (() => NEUTRAL))()])
const clamp2 = { ...wrap, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }
function PCard({ c, t, w, d, act }) {
  const go = openCard(c.board, c.id)
  const name = (d.names && d.names.get(c.who)) || cap1(c.who)
  const when = c.at > 0 ? ago(t, c.at) : ''
  const stuck = c.stuck ? (c.silent >= 0 ? w('Stuck for {days}d · no progress', { days: Math.floor(c.silent / 86400) }) : w('Stuck · no progress')) : ''
  const sum = c.lane === 'done' && !c.off ? '' : c.line
  const queued = c.lane === 'backlog'
  const [badge, badgeStyle] = badgeOf(c, t, w)
  const prio = Math.min(3, Math.max(0, c.prio))
  const hot = c.prio >= 2

  return h('li', {
    style: { ...flex('0.45rem'), listStyle: 'none', padding: '0.6rem 0.75rem 0.7rem', border: queued ? `1px dashed ${tint(ACC, 30)}` : STROKE, borderRadius: '0.75rem', background: queued ? PANEL : CARD, boxShadow: queued ? 'none' : '0 1px 2px color-mix(in srgb, var(--ui-text-primary) 6%, transparent)', cursor: go ? 'pointer' : undefined },
    onClick: e => { if (go && !(e && e.target && e.target.closest && e.target.closest('button, select, input, textarea, label, [data-tools]'))) go() },
    ...(act ? act.drag(c) : null)
  },
  h('div', { style: { display: 'flex', alignItems: 'center', gap: '0.35rem', minHeight: '1.6rem' } },
    h('span', { style: { ...pill, ...(hot ? { ...wash(ACC, 14), border: `1px solid ${tint(ACC, 40)}`, textTransform: 'uppercase' } : NEUTRAL), fontWeight: 600 } }, t.baPrio[prio]),
    h('span', { style: { flex: '1 1 auto' } }),
    h('span', { style: { ...pill, ...badgeStyle, textTransform: 'uppercase' } }, badge),
    act ? act.toggle(c, t, w, d) : null),
  asLink(c.title || t.cardUntitled, go, c.title || t.cardUntitled, { fontWeight: 600, fontSize: '0.95rem', lineHeight: 1.3, ...clamp2 }),
  sum ? h('div', { dir: 'auto', style: { ...muted, ...clamp2, fontSize: '0.78rem', lineHeight: 1.4 } }, sum) : null,
  queued && c.who ? h('div', { dir: 'auto', style: { ...muted, ...wrap, fontSize: '0.75rem' } }, t.queuedFor(name)) : null,
  c.lane === 'flight' && c.status === 'running' ? h('div', { style: { display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', fontWeight: 600 } }, h('span', { 'aria-hidden': 'true', style: { width: '0.45rem', height: '0.45rem', borderRadius: '50%', background: GREEN } }), t.workingOn) : null,
  c.held ? h('div', { dir: 'auto', style: { ...muted, ...wrap, fontSize: '0.75rem' } }, w('Held: {words}', { words: c.held })) : null,
  stuck ? h('div', { style: { ...warn, fontSize: '0.75rem', fontWeight: 600 } }, stuck) : null,
  h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.3rem 0.5rem', ...muted, fontSize: '0.72rem' } },
    h('span', { style: { display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem', minWidth: 0 } },
      c.comments ? h('span', { 'aria-label': w('{n} comments', { n: c.comments }, '{n} comment') }, `\u{1F4AC} ${c.comments}`) : null,
      [...c.labels.slice(0, 3), c.labels.length > 3 ? `+${c.labels.length - 3}` : ''].filter(Boolean).map(x => h('span', { key: x, dir: 'auto', style: { ...pill, background: 'color-mix(in srgb, var(--ui-accent-secondary, #8a5a0f) 12%, transparent)', color: T2, fontWeight: 600, letterSpacing: 0, maxWidth: '8rem', overflow: 'hidden', textOverflow: 'ellipsis' } }, x))),
    h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '0.3rem', minWidth: 0 } },
      c.who ? h(Face, { who: c.who, name, src: d.faces && d.faces.get(c.who), size: '1.2rem' }) : null,
      h('span', { dir: 'auto', style: { ...wrap, fontWeight: c.who ? 700 : 400, color: c.who ? PRIMARY : T3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '7rem' } }, c.who ? name : w('Unassigned')),
      when ? h('span', { style: { whiteSpace: 'nowrap' } }, `· ${when}`) : null)),
  act ? act.tools(c, t, w, d) : null)
}
const LANE_DOT = { backlog: T3, needs: PRIMARY, flight: BLUE, done: GREEN }
const dayStart = () => { const x = new Date(); x.setHours(0, 0, 0, 0); return x.getTime() / 1000 }
// One lane: no box, a dot, the name, a count chip and one line; Backlog and Done show four cards, and Done only what finished today (the console's own rule: `completed_at`, here in the local day;
// the header count leaves out discarded and duplicate cards, as the console's does).
function PColumn({ lane, cards, all, t, w, d, act }) {
  const open = PB.more.has(lane.key)
  const today = lane.key === 'done' ? cards.filter(c => c.cat >= dayStart()) : null
  const items = today && !open ? today : cards
  const capLane = lane.key === 'backlog' || lane.key === 'done'
  const capped = capLane && !open && (items.length > BACKLOG_PREVIEW || (today !== null && cards.length > items.length))
  const shown = capped ? items.slice(0, BACKLOG_PREVIEW) : capLane || open ? items : items.slice(0, COL_SHOW)
  const rest = items.length - shown.length

  return h('section', { 'aria-label': w(lane.name), style: { ...flex('0.6rem'), alignContent: 'start', borderRadius: '0.9rem', border: '1px solid transparent', ...(act ? act.hot(lane) : null) }, ...(act ? act.drop(lane) : null) },
    h('div', { style: flex('0.15rem', { padding: '0 0.25rem 0.2rem' }) },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '0.5rem' } },
        h('span', { 'aria-hidden': 'true', style: { width: '0.55rem', height: '0.55rem', borderRadius: '50%', background: LANE_DOT[lane.key], flex: 'none' } }),
        h('h2', { style: { margin: 0, fontSize: '0.9rem', fontWeight: 700, letterSpacing: '0.02em', textTransform: 'uppercase', color: PRIMARY } }, w(lane.name)),
        h('span', { style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minWidth: '1.3rem', height: '1.3rem', padding: '0 0.35rem', borderRadius: '6px', background: 'var(--ui-bg-secondary)', color: T3, fontSize: '0.7rem', fontWeight: 600, fontVariantNumeric: 'tabular-nums' } }, cards.length === all ? String(items.length) : `${cards.length} / ${all}`)),
      h('p', { style: { ...muted, margin: 0, fontSize: '0.75rem' } }, open && lane.key === 'done' && today && cards.length > today.length ? t.laneAll : t.laneSub[lane.key])),
    shown.length
      ? h('ul', { style: flex('0.6rem', { margin: 0, padding: 0 }) }, shown.map(c => h(PCard, { key: `${c.board}:${c.id}`, c, t, w, d, act })))
      : h('p', { style: { ...muted, fontSize: '0.8rem', margin: '0.5rem 0', textAlign: 'center' } }, all && !cards.length ? t.filterNone : lane.key === 'done' && today !== null ? t.noneToday : t.colEmpty),
    capped && lane.key === 'done' && today !== null && cards.length > items.length ? btn(t.earlier(cards.length - items.length), redo(() => PB.more.add(lane.key)), 'more', laneMore)
      : capped ? btn(t.showAllN(cards.length), redo(() => PB.more.add(lane.key)), 'more', laneMore)
        : !capLane && rest > 0 ? btn(t.showMore(rest), redo(() => PB.more.add(lane.key)), 'more', laneMore) : null,
    open && lane.key === 'done' && today !== null && cards.length > today.length ? btn(t.onlyToday, redo(() => PB.more.delete(lane.key)), 'less', laneMore) : null)
}
const laneMore = { ...button, width: '100%', fontWeight: 600, fontSize: '0.78rem', background: CARD }
// The filters the console's board has: the agent, a label, the needs-you lane, and a search over title, id, agent and summary. They only narrow what was read.
function PFilters({ list, w, t, d }) {
  const who = [...new Set(list.map(c => c.who).filter(Boolean))].sort()
  const labels = new Map()

  for (const c of list) for (const x of c.labels) labels.set(x, (labels.get(x) || 0) + 1)

  const on = PB.who || PB.label || PB.needs || PB.q
  const pick = (k, label, opts) => h('select', { 'aria-label': label, value: PB[k], style: { ...button, maxWidth: '12rem' }, ...ring, onChange: e => redo(() => { PB[k] = e && e.target ? e.target.value : '' })() },
    h('option', { value: '' }, `${label}: ${t.filterAll}`), ...opts)

  return h('div', { role: 'group', 'aria-label': w('Search'), style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' } },
    h('input', { type: 'search', dir: 'auto', value: PB.q, placeholder: t.filterSearch, 'aria-label': w('Search'), style: { ...button, minWidth: '11rem', flex: '1 1 11rem', maxWidth: '20rem', fontWeight: 400 }, ...ring, onChange: e => redo(() => { PB.q = e && e.target ? String(e.target.value).slice(0, 100) : '' })() }),
    who.length ? pick('who', t.filterAgent, [...who.map(x => h('option', { key: x, value: x }, (d.names && d.names.get(x)) || cap1(x))), list.some(c => !c.who) ? h('option', { key: NONE, value: NONE }, w('Unassigned')) : null]) : null,
    labels.size ? pick('label', w('Labels'), [...labels.keys()].sort((a, b) => labels.get(b) - labels.get(a) || (a < b ? -1 : 1)).map(x => h('option', { key: x, value: x }, `${x} (${labels.get(x)})`))) : null,
    h('button', { type: 'button', 'aria-pressed': PB.needs ? 'true' : 'false', style: { ...button, ...(PB.needs ? { background: 'var(--ui-bg-secondary)', borderColor: 'var(--ui-stroke-primary)', fontWeight: 700 } : null) }, ...ring, onClick: redo(() => { PB.needs = !PB.needs }) }, w('Needs you')),
    on ? btn(w('Clear'), redo(() => { PB.who = PB.label = PB.q = ''; PB.needs = false }), 'clr', linkBtn) : null)
}
// The board of one project: four lanes; side by side with a sideways scroll when the window is narrow, one under the other on a phone.
function PBoard({ cards: read, t, w, d, wide }) {
  const cards = read.map(c => ovl(c)).filter(c => !c.gone)
  const lists = LANES.map(l => cards.filter(c => c.lane === l.key))
  const kept = lists.map(l => l.filter(keepCard))
  const phone = wide < 700
  const other = countsOf(cards).other
  const act = boardActs(phone)
  const doneToday = lists[3].filter(c => c.cat >= dayStart() && !c.off).length
  const flagged = cards.filter(c => c.stuck)

  return h('div', { style: flex('0.75rem') },
    h(PFilters, { list: cards, w, t, d }),
    kept.every(l => !l.length) && cards.length && (PB.who || PB.label || PB.needs || PB.q) ? h('p', { role: 'status', style: muted }, t.filterNone) : null,
    h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.25rem 1rem', fontSize: '0.8rem', fontVariantNumeric: 'tabular-nums', ...muted } },
      h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '0.35rem' } }, h('span', { 'aria-hidden': 'true', style: { width: '0.45rem', height: '0.45rem', borderRadius: '50%', background: GREEN } }), h('b', { style: { color: PRIMARY } }, String(doneToday)), ` ${t.doneTodayWord}`),
      h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '0.35rem' } }, h('span', { 'aria-hidden': 'true', style: { width: '0.45rem', height: '0.45rem', borderRadius: '50%', background: PRIMARY } }), h('b', { style: { color: PRIMARY } }, String(lists[1].length)), ` ${t.needYouWord}`)),
    h('div', { style: { overflowX: phone ? 'visible' : 'auto', paddingBottom: '0.5rem' } },
      h('div', { style: { display: 'grid', gridTemplateColumns: phone ? 'minmax(0, 1fr)' : 'repeat(4, minmax(15.5rem, 1fr))', gap: phone ? '1.5rem' : '1rem', alignItems: 'start' } },
        LANES.map((l, i) => h(PColumn, { key: l.key, lane: l, cards: kept[i], all: lists[i].length, t, w, d, act })))),
    flagged.length ? h('section', { 'aria-label': t.flaggedTitle, style: { ...flex('0.5rem'), padding: '0.9rem 1rem', border: STROKE, borderRadius: '0.9rem', background: CARD } },
      h('h2', { style: { margin: 0, fontSize: '0.95rem', fontWeight: 700 } }, t.flaggedTitle),
      ...flagged.slice(0, 5).map(c => h('div', { key: `${c.board}:${c.id}`, style: { ...flex('0.15rem'), borderInlineStart: '2px solid var(--ui-stroke-secondary)', paddingInlineStart: '0.6rem' } },
        asLink(c.title || t.cardUntitled, openCard(c.board, c.id), c.title || t.cardUntitled, { fontWeight: 600, fontSize: '0.9rem' }),
        h('span', { style: { ...muted, fontSize: '0.8rem' } }, c.silent >= 0 ? w('Stuck for {days}d · no progress', { days: Math.floor(c.silent / 86400) }) : w('Stuck · no progress'))))) : null,
    other ? h('p', { style: { ...muted, fontSize: '0.8rem', margin: 0 } }, t.otherStates(other)) : null)
}
const pbHead = (t, d, q, url, extra) => [
  d ? h('span', { key: 'up', style: { ...muted, fontSize: '0.75rem' } }, t.updatedAt(ago(t, d.at))) : null,
  btn(t.w('Refresh'), pbRefresh, 'rf', button),
  extra || null,
  url ? btn(t.openConsole, goTo(url), 'oc', button) : null
]
const pbBar = (...kids) => h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' } }, ...kids.flat())
// Why the board has no cards to show, in one quiet line with the cause behind "Details".
const pbNotes = (t, q, d) => [
  q.isError && d ? h('p', { key: 'st', role: 'status', style: warn }, t.stale) : null,
  d && d.okCards && d.partial ? h('p', { key: 'pa', role: 'status', style: warn }, t.projectsPartial) : null,
  d && !d.okCards ? failed(t, 'nc', 'projectsNoCards', d.cardsErr, warn) : null
]

function ProjectsPage() {
  const t = useLang()
  const w = t.w
  const q = usePBoard()
  const scope = useScope()

  usePageAnswers(scope)

  const d = q.data
  const body = []

  if (q.isError && !d) body.push(failed(t, 'e', 'projectsError', q.error, muted))
  else if (!d) body.push(h('p', { key: 'l', role: 'status', style: muted }, t.projectsLoading))
  else {
    body.push(...pbNotes(t, q, d))

    if (!d.projects.length) body.push(h('p', { key: 'n', role: 'status', style: muted }, t.projectsEmpty))
    else {
      body.push(h('ul', { key: 'ul', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 21rem), 1fr))', gap: '0.75rem', margin: 0, padding: 0 } }, d.projects.map(p => {
        const list = d.cards.get(p.ref) || []
        const n = countsOf(list)
        const board = (d.boards.get(p.board) || {}).name
        const go = openProject(p.ref)

        return h('li', { key: p.ref, style: { ...flex('0.5rem'), listStyle: 'none', padding: '0.9rem 1rem', border: STROKE, borderRadius: '1rem', background: CARD, cursor: 'pointer' }, onClick: e => { if (!(e && e.target && e.target.closest && e.target.closest('button'))) go() } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 } },
            h('span', { 'aria-hidden': 'true', style: { flex: 'none', width: '0.6rem', height: '0.6rem', borderRadius: '50%', background: p.color || toneOf(p.ref) } }),
            h('h2', { dir: 'auto', style: { ...wrap, margin: 0, fontSize: '1.05rem', fontWeight: 700 } }, asLink(p.name, go, p.name, { fontWeight: 700 })),
            d.okCards && n.by.needs ? mark({ ...wash(ACC, 14), border: `1px solid ${tint(ACC, 40)}`, marginInlineStart: 'auto' }, t.needsN(n.by.needs)) : null),
          p.path ? h('div', { dir: 'auto', title: p.path, style: { ...muted, ...wrap, fontSize: '0.78rem', fontFamily: MONO } }, p.path + (p.more ? ` +${p.more}` : '')) : null,
          h('div', { dir: 'auto', style: { ...muted, ...wrap, fontSize: '0.8rem' } }, board ? t.projectBoard(board) : t.projectNoBoard),
          d.okCards
            ? h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.25rem 0.75rem', fontSize: '0.78rem', fontVariantNumeric: 'tabular-nums' } },
                LANES.map(l => h('span', { key: l.key, style: l.key === 'needs' && n.by.needs ? { fontWeight: 700 } : muted }, `${w(l.name)} ${n.by[l.key]}`)),
                n.stuck ? h('span', { key: 's', style: { fontWeight: 600 } }, t.stuckN(n.stuck)) : null)
            : h('div', { style: { ...muted, fontSize: '0.78rem' } }, '—'))
      })))
    }
  }

  return shell(t.projectsTitle, t.projectsIntro, body, true, pbBar(pbHead(t, d, q, d && d.url)))
}

// The console's compact project bar: the way back, the folder dot, the name, an Overview | Kanban switch (Overview is the console's), then one actions row.
function ProjectPage() {
  const t = useLang()
  const w = t.w
  const q = usePBoard()
  const scope = useScope()
  const wide = useWidth()
  const ref = hashQ().ref || NAV.ref

  useEffect(() => void (NAV.ref = ''), [])
  usePageAnswers(scope)
  useBA(scope, ref)
  pbReset(ref)

  const d = q.data
  const body = []
  const p = d && ref ? d.projects.find(x => x.ref === ref) : null
  const url = d && d.url && p ? screenLink(d.url, `#/projects/${enc(p.ref)}`) : null

  if (q.isError && !d) body.push(failed(t, 'e', 'projectsError', q.error, muted))
  else if (!d) body.push(h('p', { key: 'l', role: 'status', style: muted }, t.projectsLoading))
  else if (!p) body.push(h('p', { key: 'g', role: 'status', style: bold }, ref ? t.projectGone : t.projectNone))
  else {
    const list = d.cards.get(p.ref) || []
    const board = (d.boards.get(p.board) || {}).name

    body.push(...pbNotes(t, q, d))
    body.push(h(BaNote, { key: 'bn', t, w, url: d.url }))
    body.push(h(NewCard, { key: 'nc', p, t, w, d }))

    if (d.okCards && !list.length) body.push(h('p', { key: 'e', role: 'status', style: muted }, board || p.live ? t.boardEmpty : t.projectNoBoard))
    else if (d.okCards) body.push(h(PBoard, { key: 'bd', cards: list, t, w, d, wide }))

    const sub = [p.path ? p.path + (p.more ? ` +${p.more}` : '') : '', board ? t.projectBoard(board) : ''].filter(Boolean).join(' · ')

    if (p.desc || sub) body.push(h('details', { key: 'ab', style: { ...muted, fontSize: '0.8rem' } }, h('summary', { style: { cursor: 'pointer', fontWeight: 600 } }, t.projectAbout),
      sub ? h('p', { dir: 'auto', style: { ...wrap, margin: '0.4rem 0 0', fontFamily: MONO, fontSize: '0.75rem' } }, sub) : null,
      p.desc ? h('p', { dir: 'auto', style: { ...wrap, margin: '0.4rem 0 0', maxWidth: '48rem', whiteSpace: 'pre-line' } }, p.desc) : null))
  }

  const seg = (on, label, go) => h('button', { type: 'button', 'aria-pressed': on ? 'true' : 'false', style: { border: 0, borderRadius: '0.45rem', minHeight: '1.9rem', padding: '0 0.8rem', fontSize: '0.85rem', fontWeight: on ? 700 : 500, cursor: go || on ? 'pointer' : 'default', background: on ? CARD : 'transparent', color: PRIMARY, boxShadow: on ? '0 1px 2px color-mix(in srgb, var(--ui-text-primary) 10%, transparent)' : 'none' }, ...ring, onClick: go || undefined }, label)
  const bar = h('div', { key: 'pb', style: { display: 'flex', alignItems: 'center', gap: '0.6rem', paddingBottom: '0.7rem', borderBottom: STROKE, flexWrap: 'wrap' } },
    h('button', { type: 'button', 'aria-label': t.projectsTitle, title: t.projectsTitle, style: { background: 'none', border: 0, fontSize: '1.1rem', cursor: 'pointer', color: PRIMARY, padding: '0 0.25rem' }, ...ring, onClick: () => host.navigate(PROJECTS_PATH) }, '\u2190'),
    p ? h('span', { 'aria-hidden': 'true', style: { width: '0.6rem', height: '0.6rem', borderRadius: '50%', background: p.color || toneOf(p.ref), flex: 'none' } }) : null,
    h('h1', { dir: 'auto', style: { ...wrap, margin: 0, fontSize: '1.15rem', fontWeight: 700, letterSpacing: '-0.01em' } }, p ? p.name : t.projectsTitle),
    h('span', { style: { flex: '1 1 auto' } }),
    p ? h('div', { role: 'group', style: { display: 'inline-flex', padding: '0.15rem', borderRadius: '0.6rem', background: 'var(--ui-bg-secondary)', gap: '0.1rem' } }, seg(false, t.projectOverview, goTo(url)), seg(true, t.projectKanban))
      : null)
  const acts = p && d ? pbBar(
    d ? h('span', { key: 'up', style: { ...muted, fontSize: '0.75rem' } }, t.updatedAt(ago(t, d.at))) : null,
    h('span', { style: { flex: '1 1 auto' } }),
    btn(t.w('Refresh'), pbRefresh, 'rf', linkBtn),
    d.okCards ? btn(t.baNewCard, openCreate(p, d), 'nw', { ...button, background: PRIMARY, color: INVERSE, borderColor: PRIMARY, fontWeight: 700 }) : null,
    url ? btn(t.openConsole, goTo(url), 'oc', button) : null) : null

  return h('div', { style: flex('0.75rem', { height: '100%', overflow: 'auto', padding: 'clamp(0.75rem, 2vw, 1.25rem) clamp(0.5rem, 3vw, 1.5rem)' }) },
    h('div', { style: flex('0.9rem', { width: '100%', maxWidth: '96rem', marginInline: 'auto' }) }, bar, acts, ...body))
}

function CardPage() {
  const t = useLang()
  const w = t.w
  const scope = useScope()
  const id = hashQ().id || NAV.id
  const board = hashQ().board || NAV.board
  const q = useCard(board, id)

  useEffect(() => void (NAV.id = NAV.board = ''), [])
  usePageAnswers(scope)
  useBA(scope, `${board}:${id}`)

  const c = q.data && !q.data.gone ? ovl(q.data, true) : null
  const tickets = useTickets(Boolean(c && c.lane === 'needs'))
  const tk = tickets.data
  const key = c && ok(tk) ? waitingKey(tk.rows, { board: c.board, task: c.id }) : ''
  const body = [btn(`← ${PB.ref ? t.cardBack : t.projectsTitle}`, () => host.navigate(PB.ref ? `${PROJECT_PATH}?ref=${enc(PB.ref)}` : PROJECTS_PATH), 'back', { ...button, alignSelf: 'flex-start' })]

  if (!id) body.push(h('p', { key: 'n', role: 'status', style: bold }, t.cardNone))
  else if (q.isError && !q.data) body.push(failed(t, 'e', 'cardError', q.error, muted))
  else if (!q.data) body.push(h('p', { key: 'l', role: 'status', style: muted }, t.cardLoading))
  else if (!c) body.push(h('p', { key: 'g', role: 'status', style: bold }, t.cardGone))
  else {
    const name = x => (c.names && c.names.get(x)) || cap1(x)
    const linkList = (k, label, list) => (list.length
      ? h('section', { key: k, 'aria-label': label, style: flex('0.35rem') }, h('h2', { style: microLabel }, label),
          h('ul', { style: flex('0.3rem', { margin: 0, padding: 0 }) }, list.map(x => h('li', { key: x.id, style: { listStyle: 'none', display: 'flex', gap: '0.5rem', alignItems: 'baseline', minWidth: 0 } },
            asLink(x.title || x.id, openCard(c.board, x.id), x.title || x.id, { fontSize: '0.85rem' }),
            x.status ? h('span', { style: { ...muted, fontSize: '0.72rem' } }, statusWord(w, x.status)) : null))))
      : null)
    const section = (k, label, ...kids) => h('section', { key: k, 'aria-label': label, style: flex('0.4rem') }, h('h2', { style: microLabel }, label), ...kids)

    if (q.isError) body.push(h('p', { key: 'st', role: 'status', style: warn }, t.stale))

    body.push(h(BaNote, { key: 'bn', t, w, url: c.url ? missionLink(c.url, c.board, c.id) : null }))

    body.push(
      h('div', { key: 'm', style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' } },
        mark(wash(PRIMARY, 8), c.off ? w('Discarded') : statusWord(w, c.status)),
        c.prio >= 2 ? mark({ ...wash(ACC, 14), border: `1px solid ${tint(ACC, 40)}` }, c.prio >= 3 ? w('Urgent') : w('High')) : null,
        c.lane === 'needs' ? mark({ ...wash(ACC, 14), border: `1px solid ${tint(ACC, 40)}`, textTransform: 'uppercase' }, w('Needs you')) : null,
        c.stuck ? mark({ ...wash(ACC, 14), border: `1px solid ${tint(ACC, 40)}` }, c.silent >= 0 ? w('Stuck for {days}d · no progress', { days: Math.floor(c.silent / 86400) }) : w('Stuck · no progress')) : null,
        c.who ? h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' } }, h(Face, { who: c.who, name: name(c.who), src: c.faces && c.faces.get(c.who), size: '1.5rem' }), h('span', { dir: 'auto', style: wrap }, name(c.who))) : h('span', { style: { ...muted, fontSize: '0.85rem' } }, w('Unassigned')),
        c.at > 0 ? h('span', { style: { ...muted, fontSize: '0.8rem' } }, ago(t, c.at)) : null),
      c.labels.length ? h('div', { key: 'lb', style: { display: 'flex', flexWrap: 'wrap', gap: '0.3rem' } }, c.labels.map(x => h('span', { key: x, dir: 'auto', style: { ...pill, ...wash(PRIMARY, 8), fontWeight: 600, letterSpacing: 0 } }, x))) : null,
      c.held ? h('p', { key: 'hd', dir: 'auto', style: { ...warn, ...wrap } }, w('Held: {words}', { words: c.held })) : null,
      c.block ? h('p', { key: 'bl', dir: 'auto', style: { ...warn, ...wrap, whiteSpace: 'pre-line' } }, c.block) : null,
      h('div', { key: 'ac', style: { display: 'flex', flexWrap: 'wrap', gap: '0.5rem' } },
        key ? btn(t.openTicket, ticketGo(key), 'tk', button) : null,
        c.url ? btn(t.openConsole, goTo(missionLink(c.url, c.board, c.id)), 'oc', button) : null),
      h(CardTools, { key: 'tl', c, t, w, d: c, fixed: true }),
      section('ds', w('Description'), c.desc ? h(Doc, { src: c.desc, k: `d:${c.id}`, w, plainOnly: true }) : h('p', { style: { ...muted, margin: 0, fontSize: '0.85rem' } }, t.cardNoText)),
      linkList('wt', t.cardWaits, c.waits),
      linkList('sb', t.cardSubs, c.subs),
      c.comments.length ? section('cm', w('Comments'), ...c.comments.map((x, i) => h('div', { key: i, style: { ...line, padding: '0.5rem 0.75rem', background: CARD, display: 'grid', gap: '0.2rem' } },
        h('div', { style: { ...muted, fontSize: '0.75rem' } }, [x.by ? name(x.by) : '', x.at > 0 ? ago(t, x.at) : ''].filter(Boolean).join(' · ')),
        h('div', { dir: 'auto', style: { ...BLOCK, fontSize: '0.84rem' } }, x.text)))) : null,
      c.runs.length ? section('rn', w('Runs'), ...c.runs.map((r, i) => h('div', { key: i, style: { ...line, padding: '0.5rem 0.75rem', background: CARD, display: 'grid', gap: '0.2rem' } },
        h('div', { style: { ...muted, fontSize: '0.75rem' } }, [r.who ? name(r.who) : '', r.state, r.at > 0 ? ago(t, r.at) : ''].filter(Boolean).join(' · ')),
        r.said ? h('div', { dir: 'auto', style: { ...BLOCK, fontSize: '0.8rem' } }, r.said) : null))) : null)
  }

  return shell(c ? c.title || t.cardUntitled : t.cardTitle, null, body, true, pbBar(pbHead(t, null, q, null)))
}
// <<< projects-board

// >>> board-actions (M595): every write of the Projects board is in this block (the answer block above holds the only other).
// Each write is the console's own route with the owner's normal sign-in, sent once, after one deliberate click: never from page load, never from a timer, never again
// by itself. The console decides; its refusal is shown as it is. What the console gates behind the passkey (a card out of Triage, Scheduled, Blocked or Done, handing over
// a blocked card, a comment that starts with UNBLOCK:) is never tried here: that control is "Open in the console".
const BA_LIMIT = 30000
const MAX_COMMENT = 5000
const MAX_CARD_TEXT = 20000
const MAX_ASK = 5000
const ASK_KINDS = ['ops_analysis', 'research', 'content_draft', 'code_change']
const PRIOS = [0, 1, 2, 3]
// Stored on the card as the reason, so it stays English in a Dutch or French console (the console's own block reason is free text too).
const BLOCK_WHY = 'Blocked from the Hermes app'
const LABEL_OK = /^[a-z0-9][a-z0-9_-]{0,63}$/
const MAX_LABELS_AT_ONCE = 12
// Every write this file may make, by verb and route shape. `door` refuses anything not listed.
const ALLOWED_WRITES = new Set([
  'PATCH /kanban/tasks/{id}',
  'POST /kanban/tasks/{id}/reassign',
  'POST /kanban/tasks/{id}/comments',
  'POST /kanban/tasks/{id}/labels',
  'POST /kanban/tasks/{id}/archive',
  'POST /kanban/tasks/{id}/trash',
  'POST /native-dispatches'
])
// The console's own card moves (board.js CARD_CONTROLS) and the ones it gates: a card that waits on you (Triage, Scheduled, Blocked) or is Done is resumed with the passkey.
const BLOCKING = { id: 'block', to: 'blocked', sure: true }
const MOVES = {
  triage: [{ id: 'promote', to: 'todo', gated: true }],
  todo: [{ id: 'ready', to: 'ready' }],
  scheduled: [{ id: 'resume', to: 'ready', gated: true }],
  ready: [BLOCKING, { id: 'review', to: 'review' }],
  running: [BLOCKING, { id: 'review', to: 'review' }],
  review: [{ id: 'complete', to: 'done' }, { id: 'changes', to: 'ready' }],
  blocked: [{ id: 'resume', to: 'ready', gated: true }],
  done: [{ id: 'reopen', to: 'ready', gated: true }]
}
// What the board page keeps for the writes (memory only): the open menu and its step, the one hold, the one write in flight, the optimistic changes, the last result.
const ba = { gen: 0, scope: undefined, menu: '', sub: null, flow: null, timer: null, busy: false, opt: new Map(), note: null, drafts: new Map(), reads: new Map(), prev: null, create: null, drag: null, over: '', seq: 0, wid: 0, ref: undefined, tog: new Map() }
const ckey = c => `${c.board}:${c.id}`
const capTo = (s, n) => (chars(s).length > n ? chars(s).slice(0, n).join('') : s)
const draft = (k, f, dflt = '') => (ba.drafts.has(`${k}|${f}`) ? ba.drafts.get(`${k}|${f}`) : dflt)
const setDraft = (k, f, v, n) => {
  ba.drafts.set(`${k}|${f}`, capTo(String(v), n))
  tell()
}
const dropDrafts = (k, ...fs) => fs.forEach(f => ba.drafts.delete(`${k}|${f}`))
const bq = board => (board ? `?board=${enc(board)}` : '')
const taskPath = c => `/kanban/tasks/${enc(c.id)}`
const routeOf = (verb, path) => `${verb} ${path.split('?')[0].replace(/^\/kanban\/tasks\/[^/]+/, '/kanban/tasks/{id}')}`
// The one place a write leaves this file: one request, no retry.
async function door(verb, path, body) {
  if (!ALLOWED_WRITES.has(routeOf(verb, path))) throw new Error('this page does not write there')

  const o = { method: verb, timeoutMs: BA_LIMIT }

  if (body !== undefined) o.body = body

  return within(CTX.rest(path, o), BA_LIMIT)
}
// The console's refusal in one of our own words: the passkey's, any other 403, the rate limit, a reply that never came (it may have been done), or a plain no.
const baKind = err => {
  const code = statusOf(err)
  const said = String((isObj(err) && err.message) || err || '')

  if (/passkey_required|unblock_comment_refused/.test(said)) return 'needs'
  if (code === 429) return 'limit'
  if (code === 403) return 'refused'
  if (!code || code > 499) return 'unsure'

  return 'fail'
}
const OPEN_KINDS = ['needs', 'refused', 'gated', 'children']
// The board is read again after a write. True when every board and card read on screen really advanced (a failed read leaves the old data and the old stamp: refetch never rejects).
const reread = async () => {
  PB.fails = 0
  PB.skip = 0

  if (!queryClient || !queryClient.refetchQueries) return true

  const cache = typeof queryClient.getQueryCache === 'function' ? queryClient.getQueryCache() : null
  const live = () => (cache && cache.findAll ? ['pboard', 'card'].flatMap(k => cache.findAll({ queryKey: [ID, k], type: 'active' })).filter(q => !(q.isDisabled && q.isDisabled())) : null)
  const before = live()
  const was = before ? before.map(q => q.state.dataUpdateCount) : []

  await Promise.all(['pboard', 'card'].map(k => Promise.resolve(queryClient.refetchQueries({ queryKey: [ID, k], type: 'active' })).catch(() => null)))

  return !before || before.every((q, i) => q.state.dataUpdateCount > was[i])
}
// The optimistic changes of a card are drawn over what was read, one entry for each write, until the board is read again; a refusal takes only its own back.
const ovl = (c, keep) => {
  const l = ba.opt.get(ckey(c))

  if (!l || !l.length) return c

  const o = Object.assign({}, ...l.map(x => x.o))

  return { ...c, ...o, gone: keep ? false : o.gone === true }
}
const optDel = (k, keep) => {
  const l = (ba.opt.get(k) || []).filter(keep)

  if (l.length) ba.opt.set(k, l)
  else ba.opt.delete(k)
}
// A write: the change shows at once, the console is asked once, and the answer is the note at the top of the page; the board is read again after every write.
// The change stays drawn until a read that really came back; if that read fails the note says the board is out of date, with a way to read it again.
async function perform(spec) {
  if (ba.busy || ba.flow) return

  const gen = ba.gen
  const k = spec.c.id ? ckey(spec.c) : 'new'
  const wid = (ba.wid += 1)
  let wrote = 0
  let kind = 'ok'
  let err = null

  ba.busy = true
  ba.note = null

  if (spec.opt) ba.opt.set(k, [...(ba.opt.get(k) || []), { wid, o: spec.opt }])

  tell()

  try {
    await door(...spec.w)
  } catch (e) {
    kind = baKind(e)
    err = e
  }

  wrote = Date.now()
  ba.busy = false

  if (kind !== 'ok') optDel(k, x => x.wid !== wid)

  if (gen === ba.gen) {
    ba.note = { kind, err, what: spec.what, title: spec.c.title, where: spec.where || '', ts: Date.now() }

    if (kind === 'ok' && spec.after) spec.after()
    if (kind !== 'ok' && spec.fail) spec.fail()
  }

  tell()

  const fresh = await reread()

  if (kind !== 'ok') return

  if (fresh) optDel(k, x => x.wid !== wid)
  else {
    ba.opt.set(k, (ba.opt.get(k) || []).map(x => (x.wid === wid ? { ...x, sent: wrote } : x)))

    if (gen === ba.gen) ba.note = { kind: 'stale', err: null, what: spec.what, title: spec.c.title, where: '', ts: Date.now() }
  }

  tell()
}
// Any read of the board or card that started after a write was sent has seen it: the changes kept for those writes are let go, whoever asked for the read (timer, Refresh, a page opening).
function baSeen(t0) {
  let left = false

  ba.opt.forEach((l, k) => {
    optDel(k, x => !(x.sent && x.sent <= t0))
    ;(ba.opt.get(k) || []).forEach(x => { if (x.sent) left = true })
  })

  if (!left && ba.note && ba.note.kind === 'stale') ba.note = null
}
// The "Refresh" of that note: read again, and only a read that came back lets go of the changes that were sent.
async function refreshBoard() {
  const gen = ba.gen
  const sent = new Set()

  ba.opt.forEach(l => l.forEach(x => x.sent && sent.add(x.wid)))

  if (await reread()) {
    if (gen !== ba.gen) return

    ba.opt.forEach((l, k) => optDel(k, x => !sent.has(x.wid)))

    if (ba.note && ba.note.kind === 'stale') ba.note = null
  }

  tell()
}
const stopBA = () => {
  if (ba.timer) clearTimeout(ba.timer)

  ba.timer = null
}
// Leaving the page, or another person or connection: a hold or a step is cancelled and nothing is sent; a send already on its way cannot be taken back.
const baLeave = () => {
  stopBA()
  ba.flow = null
  ba.menu = ''
  ba.sub = null
  ba.prev = null
  ba.drag = null
  ba.over = ''
}
const baDrop = () => {
  ba.gen += 1
  baLeave()
  ba.opt.clear()
  ba.note = null
  ba.drafts.clear()
  ba.reads.clear()
  ba.create = null
}
// A drag the browser never ended (the card was drawn away mid-drag, or the window lost focus) must not turn a later drop of something else into a move.
const baClearDrag = () => {
  if (!ba.drag && !ba.over) return

  ba.drag = null
  ba.over = ''
  tell()
}
const DRAG_ENDS = ['dragend', 'drop', 'blur']
// `ref` is what the page is about (the project, or the card): another one does not inherit the last note.
const useBA = (scope, ref) => {
  if (ba.ref !== undefined && ba.ref !== ref && !ba.busy) ba.note = null

  ba.ref = ref

  useEffect(() => {
    if (ba.scope !== undefined && ba.scope !== scope) baDrop()

    ba.scope = scope

    const win = typeof window === 'object' && window && window.addEventListener ? window : null

    if (win) DRAG_ENDS.forEach(n => win.addEventListener(n, baClearDrag))

    return () => {
      if (win) DRAG_ENDS.forEach(n => win.removeEventListener(n, baClearDrag))

      baLeave()
    }
  }, [scope])
}
const say = (c, kind, what) => {
  ba.note = { kind, err: null, what, title: c.title, where: '', ts: Date.now() }
  tell()
}
// ---- moves
const patchOf = (c, fields) => ['PATCH', `${taskPath(c)}${bq(c.board)}`, fields]
const doMove = (c, m) => perform({ what: 'move', c, where: m.to, w: patchOf(c, m.to === 'blocked' ? { status: 'blocked', block_reason: BLOCK_WHY } : { status: m.to }), opt: { status: m.to, lane: LANE_OF[m.to] || '', ...(m.to === 'done' ? { at: Date.now() / 1000, cat: Date.now() / 1000 } : null) } })
const startMove = (c, m) => {
  if (ba.busy || ba.flow) return

  if (m.gated) return say(c, 'gated', 'move')

  if (m.sure) {
    ba.menu = ckey(c)
    ba.sub = { key: ckey(c), kind: 'block', m }
    ba.note = null

    return tell()
  }

  doMove(c, m)
}
// A card dropped on a lane: the one move that takes it there, else the menu does it.
const dropTo = (c, lane) => {
  if (LANE_OF[c.status] === lane || ba.busy || ba.flow) return

  const found = (MOVES[c.status] || []).filter(m => LANE_OF[m.to] === lane)

  if (found.length === 1) startMove(c, found[0])
  else say(c, 'nomove', 'move')
}
// ---- the other single writes
const assign = (c, who) => perform({ what: 'assign', c, where: who, w: ['POST', `${taskPath(c)}/reassign${bq(c.board)}`, { profile: who, reclaim_first: false }], opt: { who }, after: () => dropDrafts(ckey(c), 'who') })
const setPrio = (c, n) => perform({ what: 'prio', c, where: String(n), w: patchOf(c, { priority: n }), opt: { prio: n } })
const labelsOf = (c, add, remove) => {
  const all = [...c.lall.filter(x => !remove.includes(x)), ...add.filter(x => !c.lall.includes(x))]

  perform({ what: 'labels', c, w: ['POST', `${taskPath(c)}/labels`, { board: c.board, add, remove }], opt: { labels: all.slice(0, 12), lall: all }, after: () => dropDrafts(ckey(c), 'label') })
}
const comment = (c, said) => perform({ what: 'comment', c, w: ['POST', `${taskPath(c)}/comments${bq(c.board)}`, { body: said }], opt: { comments: c.comments + 1 }, after: () => dropDrafts(ckey(c), 'comment') })
// Saved over what was read when Edit opened only if the card still says that: read it once more first, and a changed or unreadable card saves nothing.
async function saveEdit(c, fields) {
  const k = ckey(c)
  const r = ba.reads.get(k)
  const gen = ba.gen

  if (ba.busy || ba.flow || !r || r.state !== 'read') return
  if (fields.body !== undefined && chars(fields.body).length > MAX_CARD_TEXT) return

  ba.busy = true
  ba.note = null
  tell()

  let now = null

  try {
    const a = await get(`${taskPath(c)}${bq(c.board)}`)

    now = isObj(a) && isObj(a.task) ? { title: typeof a.task.title === 'string' ? a.task.title : '', body: typeof a.task.body === 'string' ? a.task.body : '' } : null
  } catch (e) {
    now = null
  }

  ba.busy = false

  if (gen !== ba.gen) return

  if (!now || (fields.title !== undefined && now.title !== r.title) || (fields.body !== undefined && now.body !== r.body)) {
    // what was typed stays until the read that follows shows the text really changed (readCard decides); a failed read must not cost the text
    ba.note = { kind: 'changed', err: null, what: 'edit', title: c.title, where: '', ts: Date.now() }
    readCard(c)

    return tell()
  }

  perform({ what: 'edit', c, w: patchOf(c, fields), opt: fields.title === undefined ? null : { title: fields.title }, after: () => { dropDrafts(k, 'title', 'body'); ba.reads.delete(k); ba.sub = null; tell() } })
}
const parseLabels = s => [...new Set(s.split(/[\s,]+/).map(x => x.trim().toLowerCase()).filter(Boolean))]
const UNBLOCK = /^\s*unblock\s*:/i
// The console's own rule: format characters dropped and the text folded (a full-width colon reads as ":"), then any line.
const unblocks = s => s.normalize('NFKC').replace(/\p{Cf}/gu, '').split(/\r?\n/).some(l => UNBLOCK.test(l))
// What the card says whole, read when Edit is opened (the board read cuts it), so nothing is saved over a text this page has not read.
function readCard(c) {
  const k = ckey(c)
  const gen = ba.gen
  const was = ba.reads.get(k)
  const old = was && (was.state === 'read' ? was : was.prior)

  ba.reads.set(k, { state: 'reading', prior: old })
  tell()
  get(`${taskPath(c)}${bq(c.board)}`).then(a => {
    const x = isObj(a) && isObj(a.task) ? a.task : null

    if (gen !== ba.gen) return
    if (!x) throw new Error('the card is not an answer')

    const next = { state: 'read', title: typeof x.title === 'string' ? x.title : '', body: typeof x.body === 'string' ? x.body : '' }

    // what was typed was typed over the older text: it is not carried over a text that has changed since
    if (old && (old.title !== next.title || old.body !== next.body)) dropDrafts(k, 'title', 'body')

    ba.reads.set(k, next)
    tell()
  }).catch(err => {
    if (gen !== ba.gen) return

    ba.reads.set(k, { state: 'failed', err, prior: old && (old.state === 'read' ? old : old.prior) })
    tell()
  })
}
// ---- archive and delete: what it would do is read first (the console's own preview), then a confirm that shows the title, then eight seconds with an Undo.
function readRemove(c, kind) {
  const k = ckey(c)
  const gen = ba.gen
  const board = c.board ? `board=${enc(c.board)}` : ''
  const q = [kind === 'trash' ? 'trash=true' : '', board].filter(Boolean).join('&')

  ba.prev = { key: k, kind, state: 'reading' }
  tell()
  get(`${taskPath(c)}/archive-preview${q ? `?${q}` : ''}`).then(a => {
    if (gen !== ba.gen || !ba.prev || ba.prev.key !== k || ba.prev.kind !== kind) return
    if (!isObj(a)) throw new Error('the preview is not an answer')

    ba.prev = { key: k, kind, state: 'ok', data: a }
    tell()
  }).catch(err => {
    if (gen !== ba.gen || !ba.prev || ba.prev.key !== k || ba.prev.kind !== kind) return

    ba.prev = { key: k, kind, state: 'failed', err }
    tell()
  })
}
const goSub = (c, sub) => redo(() => {
  if (ba.flow) return

  ba.sub = sub ? { key: ckey(c), kind: sub } : null
  ba.note = null
  ba.prev = null

  if (sub === 'edit' && (ba.reads.get(ckey(c)) || {}).state !== 'reading') readCard(c)
  if (sub === 'archive' || sub === 'trash') readRemove(c, sub)
})
const fireRemove = f => {
  ba.sub = null
  ba.menu = ''
  ba.prev = null
  perform({ what: f.kind, c: f.c, w: ['POST', `${taskPath(f.c)}/${f.kind}${bq(f.c.board)}`], opt: { gone: true } })
}
const holdTick = f => {
  ba.timer = setTimeout(() => {
    ba.timer = null

    if (!ba.flow || ba.flow.id !== f.id) return

    const left = f.left - 1

    if (left > 0) {
      ba.flow = { ...f, left }
      tell()
      holdTick(ba.flow)
    } else {
      ba.flow = null
      fireRemove(f)
    }
  }, 1000)
}
const startHold = (c, kind) => {
  if (ba.busy || ba.flow) return

  ba.flow = { id: (ba.seq += 1), kind, c, left: HOLD }
  tell()
  holdTick(ba.flow)
}
const undoHold = () => {
  const f = ba.flow

  stopBA()
  ba.flow = null

  if (f) ba.note = { kind: 'cancelled', err: null, what: f.kind, title: f.c.title, where: '', ts: Date.now() }

  tell()
}
// ---- a new card: the console stages a mission for your approval (nothing reaches an agent before it), so there is no lane to choose and nothing to show before then.
const idem = () => `app-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
const openCreate = (p, d) => redo(() => {
  const names = d && d.names ? [...d.names.keys()] : []

  ba.note = null
  ba.create = ba.create && ba.create.ref === p.ref ? ba.create : { ref: p.ref, board: p.board, title: '', body: '', who: names.includes('default') ? 'default' : names[0] || 'default', prio: 1, kind: ASK_KINDS[0], key: idem(), failed: false }
})
const closeCreate = redo(() => { ba.create = null })
const editCreate = (f, v, n) => {
  const x = ba.create

  if (!x) return

  x[f] = n ? capTo(String(v), n) : v

  if (x.failed) {
    x.failed = false
    x.key = idem()
  }

  tell()
}
const sendCreate = () => {
  const x = ba.create
  const title = x ? x.title.trim() : ''

  if (!x || !title || ba.busy || badIn(x.title + x.body).length) return

  const payload = { idempotency_key: x.key, task_kind: x.kind, title, instruction: x.body.trim() || title, profile: x.who, priority: x.prio, project_id: x.ref }

  if (x.board) payload.board = x.board

  perform({ what: 'create', c: { id: '', board: '', title }, w: ['POST', '/native-dispatches', payload], after: () => { ba.create = null }, fail: () => { if (ba.create) ba.create.failed = true } })
}
// ---- drawing
const field = { ...line, display: 'block', width: '100%', boxSizing: 'border-box', padding: '0.45rem 0.6rem', font: 'inherit', fontSize: '0.82rem', fontWeight: 400, background: 'var(--ui-bg-editor, transparent)', color: 'var(--ui-text-primary)' }
const tiny = { ...button, minHeight: '1.9rem', padding: '0 0.65rem', fontSize: '0.78rem' }
const kicker = { ...muted, fontSize: '0.72rem', fontWeight: 600 }
const idle = () => !ba.busy && !ba.flow
// The page-level line for the last write: sending, done, or what the console said; with the cause behind Details and, where the answer is the passkey's, the way to the console.
function BaNote({ t, w, url }) {
  const n = ba.note

  if (ba.busy) return h('p', { role: 'status', style: { ...muted, margin: 0, fontSize: '0.85rem' } }, t.baSending)
  if (!n) return null

  const out = [
    n.kind === 'ok' || n.kind === 'cancelled'
      ? h('p', { key: 'm', role: 'status', style: { ...bold, fontSize: '0.85rem' } }, n.kind === 'ok' ? t.baOk[n.what](n.title, n.where, w) : t.baCancelled(n.title))
      : h('p', { key: 'm', role: 'status', dir: 'auto', style: { ...warn, ...wrap, fontSize: '0.85rem' } }, `${n.title ? `${n.title}: ` : ''}${(n.what === 'labels' && (n.kind === 'fail' || n.kind === 'refused') ? t.baNo.labels : t.baNo[n.kind]) || t.baNo.fail}`),
    n.err ? h('details', { key: 'd', style: { fontSize: '0.75rem', color: 'var(--ui-text-tertiary)' } }, h('summary', { style: { cursor: 'pointer' } }, t.details), h('span', { dir: 'auto', style: { overflowWrap: 'anywhere', display: 'block' } }, causeOf(t, n.err))) : null,
    url && (OPEN_KINDS.includes(n.kind) || (n.kind === 'ok' && (n.what === 'create' || n.what === 'archive' || n.what === 'trash')))
      ? btn(t.openConsole, goTo(url), 'oc', { ...tiny, alignSelf: 'flex-start' }) : null,
    n.kind === 'stale' ? btn(t.baRefresh, redo(refreshBoard), 'rb', { ...tiny, alignSelf: 'flex-start' }) : null,
    btn(t.baDismiss, redo(() => { ba.note = null }), 'x', { ...linkBtn, alignSelf: 'flex-start' })
  ]

  return h('div', { style: flex('0.25rem') }, ...out)
}
const labelBox = (label, ...kids) => h('label', { style: flex('0.25rem', { ...kicker }) }, label, ...kids)
function Guard({ id }) {
  useEffect(() => () => { if (ba.flow && ba.flow.id === id) undoHold() }, [])

  return null
}
function SubTitle({ c, t, text: say2 }) {
  return h('div', { style: { display: 'flex', alignItems: 'center', gap: '0.4rem' } },
    btn(`← ${t.baBack}`, goSub(c, ''), 'back', { ...linkBtn, padding: 0 }),
    h('span', { style: { ...kicker, textTransform: 'uppercase', letterSpacing: '0.06em' } }, say2))
}
// The steps of one card's menu. `c` is the card as drawn (with any optimistic change); every button is a deliberate click.
function CardTools({ c, t, w, d, fixed, part }) {
  if (!c.board || !c.id) return null

  const k = ckey(c)
  const open = fixed || ba.menu === k
  const holding = ba.flow && ba.flow.c && ckey(ba.flow.c) === k
  const url = d && d.url ? missionLink(d.url, c.board, c.id) : null
  const sub = ba.sub && ba.sub.key === k ? ba.sub : null
  const title = c.title || t.cardUntitled
  const toggle = fixed ? null : h('button', { type: 'button', 'aria-expanded': open ? 'true' : 'false', 'aria-label': t.baActionsFor(title), disabled: Boolean(holding) || (!open && !idle()), title: t.baActions, style: { background: 'none', border: 0, borderRadius: '0.4rem', minWidth: '1.6rem', minHeight: '1.6rem', padding: 0, fontSize: '1.1rem', lineHeight: 1, fontWeight: 700, color: open ? PRIMARY : T3, cursor: 'pointer' }, ...ring, ref: el => { if (el) ba.tog.set(k, el); else ba.tog.delete(k) }, onClick: redo(() => { ba.menu = open ? '' : k; ba.sub = null; ba.prev = null }) }, '\u22EF')

  if (part === 'toggle') return toggle
  if (!open) return null

  const consoleBtn = label => (url ? btn(label || t.openConsole, goTo(url), 'oc', { ...tiny, alignSelf: 'flex-start' }) : null)
  const names = d && d.names ? d.names : new Map()
  const who = draft(k, 'who', c.who)
  const off = !idle()
  let body

  if (!sub) {
    const moves = MOVES[c.status] || []
    const rows = [['assign', t.baSubAssign], ['prio', t.baSubPrio], ['labels', t.baSubLabels], ['edit', t.baSubEdit], ['comment', t.baSubComment], ['archive', t.baSubArchive], ['trash', t.baSubTrash]]

    body = [
      moves.length ? h('div', { key: 'mv', style: flex('0.3rem') }, h('span', { style: kicker }, t.baMoveTo),
        h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.3rem' } }, moves.map(m => (m.gated
          ? (url ? h('button', { key: m.id, type: 'button', style: tiny, ...ring, onClick: goTo(url) }, `${t.baMv[m.id]} · ${t.baInConsole}`) : h('span', { key: m.id, style: { ...muted, fontSize: '0.78rem' } }, t.baMv[m.id]))
          : h('button', { key: m.id, type: 'button', disabled: off, style: tiny, ...ring, onClick: () => startMove(c, m) }, `${t.baMv[m.id]} → ${statusWord(w, m.to)}`)))),
        moves.some(m => m.gated) ? h('span', { style: { ...muted, fontSize: '0.72rem' } }, t.baGated) : null) : null,
      h('div', { key: 'rw', style: { display: 'flex', flexWrap: 'wrap', gap: '0.3rem' } }, rows.map(([id, label]) => h('button', { key: id, type: 'button', disabled: off, style: { ...tiny, ...(id === 'archive' || id === 'trash' ? { color: 'var(--ui-red, var(--ui-text-secondary))' } : null) }, ...ring, onClick: goSub(c, id) }, label))),
      consoleBtn()
    ]
  } else if (sub.kind === 'assign') {
    const list = [...new Set([...names.keys(), ...(c.who ? [c.who] : [])])]
    const stop = c.status === 'running' ? t.baRunningNo : c.status === 'blocked' ? t.baBlockedNo : ''

    const canGo = !stop && !off && who !== c.who

    body = [h(SubTitle, { key: 'st', c, t, text: t.baSubAssign }),
      stop ? h('p', { key: 'no', style: { ...muted, margin: 0, fontSize: '0.78rem' } }, stop) : labelBox(t.baAssignTo, h('select', { 'aria-label': t.baAssignTo, value: who, style: { ...button, width: '100%' }, ...ring, onChange: e => setDraft(k, 'who', e && e.target ? e.target.value : '', 64) },
        h('option', { value: '' }, w('Unassigned')), ...list.map(x => h('option', { key: x, value: x }, names.get(x) || cap1(x))))),
      stop ? consoleBtn() : h('button', { key: 'go', type: 'button', disabled: !canGo, style: { ...tiny, alignSelf: 'flex-start', ...(canGo ? null : { opacity: 0.5 }) }, ...ring, onClick: () => assign(c, who) }, t.baAssign)]
  } else if (sub.kind === 'prio') {
    body = [h(SubTitle, { key: 'st', c, t, text: t.baSubPrio }),
      h('div', { key: 'pr', style: { display: 'flex', flexWrap: 'wrap', gap: '0.3rem' } }, PRIOS.map(n => h('button', { key: n, type: 'button', disabled: off, 'aria-pressed': c.prio === n ? 'true' : 'false', style: { ...tiny, ...(c.prio === n ? { background: 'var(--ui-bg-secondary)', borderColor: 'var(--ui-stroke-primary)', fontWeight: 700 } : null) }, ...ring, onClick: () => { if (c.prio !== n) setPrio(c, n) } }, t.baPrio[n])))]
  } else if (sub.kind === 'labels') {
    const typedL = draft(k, 'label')
    const words = parseLabels(typedL)
    const bad = words.find(x => !LABEL_OK.test(x))
    const hidden = badIn(typedL)
    const fresh = words.filter(x => !c.lall.includes(x))
    const ok = fresh.length > 0 && fresh.length <= MAX_LABELS_AT_ONCE && !bad && !hidden.length

    body = [h(SubTitle, { key: 'st', c, t, text: t.baSubLabels }),
      c.lall.length ? h('div', { key: 'ls', style: { display: 'flex', flexWrap: 'wrap', gap: '0.3rem' } }, c.lall.map(x => h('span', { key: x, style: { ...pill, ...wash(PRIMARY, 8), fontWeight: 600, letterSpacing: 0, gap: '0.3rem', maxWidth: '100%' } },
        h('span', { dir: 'auto', style: { ...wrap, overflow: 'hidden', textOverflow: 'ellipsis' } }, x),
        h('button', { type: 'button', disabled: off, 'aria-label': t.baRemove(x), style: { background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'inherit', font: 'inherit' }, ...ring, onClick: () => labelsOf(c, [], [x]) }, '×')))) : h('span', { key: 'ln', style: { ...muted, fontSize: '0.78rem' } }, t.baLabelNone),
      labelBox(t.baLabelAdd, h('input', { type: 'text', dir: 'auto', value: typedL, 'aria-label': t.baLabelAdd, placeholder: t.baLabelHint, style: field, ...ring, onChange: e => setDraft(k, 'label', e && e.target ? e.target.value : '', 400) })),
      bad ? h('p', { key: 'bd', role: 'status', style: { ...warn, margin: 0, fontSize: '0.78rem' } }, t.baLabelBad(bad)) : null,
      hidden.length ? h('p', { key: 'hd', role: 'status', style: { ...warn, margin: 0, fontSize: '0.78rem' } }, t.ansBad(hidden.slice(0, 10).join(', '))) : null,
      h('button', { key: 'go', type: 'button', disabled: off || !ok, style: { ...tiny, alignSelf: 'flex-start', ...(off || !ok ? { opacity: 0.5 } : null) }, ...ring, onClick: () => labelsOf(c, fresh, []) }, t.baAdd)]
  } else if (sub.kind === 'edit') {
    const r = ba.reads.get(k) || { state: 'reading' }

    if (r.state === 'failed') body = [h(SubTitle, { key: 'st', c, t, text: t.baSubEdit }), failed(t, 'ef', 'baEditFailed', r.err, warn)]
    else if (r.state !== 'read') body = [h(SubTitle, { key: 'st', c, t, text: t.baSubEdit }), h('p', { key: 'rd', role: 'status', style: { ...muted, margin: 0, fontSize: '0.8rem' } }, t.baEditReading)]
    else {
      const ti = draft(k, 'title', r.title)
      const bo = draft(k, 'body', r.body)
      const fields = {}

      if (ti !== r.title) fields.title = ti.trim()
      const long = chars(r.body).length > MAX_CARD_TEXT

      if (!long && bo !== r.body) fields.body = bo

      const hidden = badIn((fields.title || '') + (fields.body || ''))
      const valid = Object.keys(fields).length > 0 && (fields.title === undefined || fields.title.length > 0) && !hidden.length

      body = [h(SubTitle, { key: 'st', c, t, text: t.baSubEdit }),
        labelBox(t.baTitleLabel, h('input', { type: 'text', dir: 'auto', value: ti, style: field, ...ring, onChange: e => setDraft(k, 'title', e && e.target ? e.target.value : '', MAX_TITLE) })),
        long ? h('p', { key: 'lg', role: 'status', style: { ...warn, margin: 0, fontSize: '0.78rem' } }, t.baBodyLong(MAX_CARD_TEXT)) : null,
        labelBox(t.baBodyLabel, h('textarea', { rows: 6, dir: 'auto', value: long ? r.body : bo, readOnly: long, style: { ...field, resize: 'vertical' }, ...ring, onChange: e => setDraft(k, 'body', e && e.target ? e.target.value : '', MAX_CARD_TEXT) })),
        hidden.length ? h('p', { key: 'hd', role: 'status', style: { ...warn, margin: 0, fontSize: '0.78rem' } }, t.ansBad(hidden.slice(0, 10).join(', '))) : null,
        h('button', { key: 'go', type: 'button', disabled: off || !valid, style: { ...tiny, alignSelf: 'flex-start', ...(off || !valid ? { opacity: 0.5 } : null) }, ...ring, onClick: () => saveEdit(c, fields) }, t.baSave)]
    }
  } else if (sub.kind === 'comment') {
    const said = draft(k, 'comment')
    const hidden = badIn(said)
    const gate = unblocks(said)
    const ok = Boolean(said.trim()) && !hidden.length && !gate

    body = [h(SubTitle, { key: 'st', c, t, text: t.baSubComment }),
      labelBox(t.baCommentLabel, h('textarea', { rows: 4, dir: 'auto', value: said, style: { ...field, resize: 'vertical' }, ...ring, onChange: e => setDraft(k, 'comment', e && e.target ? e.target.value : '', MAX_COMMENT) })),
      chars(said).length > MAX_COMMENT * 0.8 ? h('span', { key: 'cn', style: { ...muted, fontSize: '0.72rem' } }, t.ansCount(chars(said).length, MAX_COMMENT)) : null,
      hidden.length ? h('p', { key: 'hd', role: 'status', style: { ...warn, margin: 0, fontSize: '0.78rem' } }, t.ansBad(hidden.slice(0, 10).join(', '))) : null,
      gate ? h('p', { key: 'gt', role: 'status', style: { ...warn, margin: 0, fontSize: '0.78rem' } }, t.baUnblockWord) : null,
      gate ? consoleBtn() : null,
      h('button', { key: 'go', type: 'button', disabled: off || !ok, style: { ...tiny, alignSelf: 'flex-start', ...(off || !ok ? { opacity: 0.5 } : null) }, ...ring, onClick: () => comment(c, said.trim()) }, t.baSend)]
  } else if (sub.kind === 'block') {
    body = [h(SubTitle, { key: 'st', c, t, text: t.baMv.block }),
      h('p', { key: 'q', dir: 'auto', style: { ...bold, ...wrap, fontSize: '0.85rem' } }, t.baConfirmBlock(title)),
      h('p', { key: 'w', style: { ...muted, margin: 0, fontSize: '0.78rem' } }, t.baBlockWarn),
      h('div', { key: 'bt', style: { display: 'flex', gap: '0.4rem' } },
        h('button', { type: 'button', disabled: off, style: tiny, ...ring, onClick: () => { ba.sub = null; doMove(c, sub.m) } }, t.baMv.block),
        h('button', { type: 'button', style: tiny, ...ring, onClick: goSub(c, '') }, t.baCancel))]
  } else {
    // archive or delete
    const kind = sub.kind
    const p = ba.prev && ba.prev.key === k && ba.prev.kind === kind ? ba.prev : { state: 'reading' }
    const word = kind === 'trash' ? t.baTrash : t.baArchive
    const head = [h(SubTitle, { key: 'st', c, t, text: word }), h('p', { key: 'q', dir: 'auto', style: { ...bold, ...wrap, fontSize: '0.85rem' } }, (kind === 'trash' ? t.baConfirmTrash : t.baConfirmArchive)(title))]

    if (holding) {
      const f = ba.flow

      body = [...head, h(Guard, { key: 'g', id: f.id }),
        h('div', { key: 'hold', style: { display: 'flex', alignItems: 'center', gap: '0.6rem' } },
          h('span', { 'aria-hidden': 'true', style: bold }, t.baHold(f.left)),
          h('button', { type: 'button', ref: el => { if (el && ba.seq === f.id && f.left === HOLD && el.focus) el.focus() }, style: tiny, ...ring, onClick: undoHold }, t.ansUndo)),
        h('span', { key: 'lv', 'aria-live': 'polite', style: quiet }, f.left === HOLD || f.left === 3 ? t.baHold(f.left) : '')]
    } else if (p.state === 'reading') body = [...head, h('p', { key: 'rd', role: 'status', style: { ...muted, margin: 0, fontSize: '0.8rem' } }, t.baPreviewReading)]
    else if (p.state === 'failed') body = [...head, failed(t, 'pf', 'baPreviewFailed', p.err, warn)]
    else if (p.data.refusal) body = [...head, h('p', { key: 'rf', role: 'status', style: { ...warn, ...wrap, fontSize: '0.8rem' } }, t.baNo.children), consoleBtn()]
    else if (p.data.already_archived || p.data.archivable === false) body = [...head, h('p', { key: 'ar', role: 'status', style: { ...muted, margin: 0, fontSize: '0.8rem' } }, t.baAlready)]
    else {
      const said2 = (Array.isArray(p.data.consequences) ? p.data.consequences : []).filter(x => isObj(x) && typeof x.text === 'string').slice(0, 6)

      body = [...head,
        said2.length ? h('ul', { key: 'cs', style: flex('0.2rem', { margin: 0, paddingInlineStart: '1.1rem', ...muted, fontSize: '0.78rem' }) }, said2.map((x, i) => h('li', { key: i, dir: 'auto', style: wrap }, cut(text(x.text), 300)))) : null,
        h('div', { key: 'bt', style: { display: 'flex', gap: '0.4rem' } },
          h('button', { type: 'button', disabled: off, style: { ...tiny, borderColor: 'var(--ui-red, var(--ui-stroke-primary))' }, ...ring, onClick: () => startHold(c, kind) }, word),
          h('button', { type: 'button', style: tiny, ...ring, onClick: goSub(c, '') }, t.baCancel))]
    }
  }

  return h('div', { style: flex('0.4rem') },
    h('div', { 'data-tools': '1', role: 'group', 'aria-label': t.baActionsFor(title), onKeyDown: fixed || holding ? undefined : e => { if (e && e.key === 'Escape' && !e.isComposing) { ba.menu = ''; ba.sub = null; ba.prev = null; tell(); const el = ba.tog.get(k); if (el && el.focus) el.focus() } }, style: { ...flex('0.55rem'), padding: '0.6rem 0.65rem', border: STROKE, borderRadius: '0.6rem', background: PANEL } }, ...body.filter(Boolean)))
}
// The card of a new mission: it is staged for your approval, so it names what should be done and who should do it, and says where it will wait.
function NewCard({ p, t, w, d }) {
  const x = ba.create

  if (!x || x.ref !== p.ref) return null

  const names = d && d.names ? [...d.names.keys()] : []
  const list = names.length ? names : [x.who]
  const hidden = badIn(x.title + x.body)
  const ok = Boolean(x.title.trim()) && !hidden.length && !ba.busy

  return h('section', { 'aria-label': t.baNewCard, 'data-tools': '1', style: { ...flex('0.55rem'), padding: '0.85rem 1rem', border: STROKE, borderRadius: '0.9rem', background: PANEL, maxWidth: '40rem' } },
    h('h2', { style: sectionLabel }, t.baNewCard),
    labelBox(t.baTitleLabel, h('input', { type: 'text', dir: 'auto', value: x.title, style: field, ...ring, onChange: e => editCreate('title', e && e.target ? e.target.value : '', MAX_TITLE) })),
    labelBox(t.baNewWhat, h('textarea', { rows: 5, dir: 'auto', value: x.body, style: { ...field, resize: 'vertical' }, ...ring, onChange: e => editCreate('body', e && e.target ? e.target.value : '', MAX_ASK) })),
    h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.6rem' } },
      labelBox(t.baNewFor, h('select', { value: x.who, style: button, ...ring, onChange: e => editCreate('who', e && e.target ? e.target.value : '') }, ...list.map(n => h('option', { key: n, value: n }, (names.length && d.names.get(n)) || cap1(n))))),
      labelBox(t.baNewKind, h('select', { value: x.kind, style: button, ...ring, onChange: e => editCreate('kind', e && e.target ? e.target.value : '') }, ...ASK_KINDS.map(n => h('option', { key: n, value: n }, t.baKinds[n])))),
      labelBox(t.baSubPrio, h('select', { value: String(x.prio), style: button, ...ring, onChange: e => editCreate('prio', Number(e && e.target ? e.target.value : 1)) }, ...[3, 2, 1, 0].map(n => h('option', { key: n, value: String(n) }, t.baPrio[n]))))),
    hidden.length ? h('p', { role: 'status', style: { ...warn, margin: 0, fontSize: '0.78rem' } }, t.ansBad(hidden.slice(0, 10).join(', '))) : null,
    chars(x.body).length > MAX_ASK * 0.8 ? h('span', { style: { ...muted, fontSize: '0.72rem' } }, t.ansCount(chars(x.body).length, MAX_ASK)) : null,
    h('p', { style: { ...muted, margin: 0, fontSize: '0.78rem' } }, t.baNewNote),
    h('div', { style: { display: 'flex', gap: '0.4rem' } },
      h('button', { type: 'button', disabled: !ok, style: { ...tiny, ...(ok ? { background: tint(PRIMARY, 10), borderColor: PRIMARY, fontWeight: 700 } : { opacity: 0.5 }) }, ...ring, onClick: sendCreate }, t.baNewGo),
      btn(t.baCancel, closeCreate, 'x', tiny)))
}
// What a card and a column are handed: the menu, the drag of a card (not on a phone, and not while its menu is open: a dragged box takes the mouse from its inputs), the drop on a lane.
const boardActs = phone => ({
  toggle: (c, t, w, d) => h(CardTools, { c, t, w, d, part: 'toggle' }),
  tools: (c, t, w, d) => h(CardTools, { c, t, w, d, part: 'panel' }),
  drag: c => (phone || ba.busy || ba.flow || ba.menu === ckey(c) || !c.board
    ? {}
    : {
        draggable: true,
        onDragStart: e => {
          ba.drag = c

          try {
            e.dataTransfer.effectAllowed = 'move'
            e.dataTransfer.setData('text/plain', c.id)
          } catch (err) {
            // without the data the drop finds nothing to match and moves nothing
          }
        },
        onDragEnd: () => {
          ba.drag = null
          ba.over = ''
          tell()
        }
      }),
  drop: lane => (phone
    ? {}
    : {
        onDragOver: e => {
          if (!ba.drag) return

          e.preventDefault()

          if (ba.over !== lane.key) {
            ba.over = lane.key
            tell()
          }
        },
        onDrop: e => {
          if (!ba.drag) return

          const c = ba.drag
          let said = ''

          try {
            said = e.dataTransfer.getData('text/plain')
          } catch (err) {
            said = ''
          }

          e.preventDefault()
          ba.drag = null
          ba.over = ''
          tell()

          // only the drag this page started: a file or a text dropped later is not that card
          if (said === c.id) dropTo(c, lane.key)
        }
      }),
  hot: lane => (ba.drag && ba.over === lane.key ? { borderColor: PRIMARY, borderStyle: 'dashed' } : null)
})
// <<< board-actions

// Home: the console's Home without its composer, a block each; a block that fails says one quiet line and the others still show.
// The brief shows three entries a section and cuts each at 160 characters until the section is opened.
const LABELS_SHOW = 6
const SCHED_SHOW = 8
const BRIEF_SHOW = 3
const BRIEF_TITLE = 90
const BRIEF_MAX = 8
const BRIEF_PARTS = { today: 'Today', priorities: 'Priorities', waiting: 'Waiting on you', blocked: 'Blocked', decide: 'Needs your decision', top: 'Top priorities', blockers: 'Blockers / failures' }
const STATUS_WORD = { on_track: 'On track', needs_attention: 'Needs attention', at_risk: 'At risk' }
const STATUS_WASH = { on_track: GREEN, needs_attention: ACC, at_risk: RED }
const block = (id, label, children, extra) =>
  h('section', { key: id, 'aria-labelledby': `mc-${id}`, style: flex('0.6rem') },
    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.75rem', flexWrap: 'wrap' } }, h('h2', { id: `mc-${id}`, style: sectionLabel }, label), extra || null),
    ...children)
const listBox = { border: STROKE, borderRadius: '14px', background: CARD, overflow: 'hidden', margin: 0, padding: 0 }
const quiet2 = { ...muted, margin: 0, fontSize: '0.875rem' }

// What needs you, in the console's own six states (the lane unread, no count, tickets, only stuck missions, nothing). `go` opens the app's own Waiting page.
function NeedsYou({ tk, err, cause, w, t, go, sure, partial }) {
  const T = tk ? tk.total : 0
  const S = tk ? tk.stuck.total : 0
  const A = tk ? tk.asks : null
  const H = tk ? tk.rows.filter(r => r.card.high).length : 0
  let tile
  let head
  let line
  let act = null
  let clear = false

  if (err) {
    return h('section', { 'aria-labelledby': 'mc-needs', style: { ...flex('0.3rem'), padding: '1.1rem 1.25rem', border: STROKE, borderRadius: '14px', background: DEEP } },
      h('h2', { id: 'mc-needs', style: { margin: 0, fontSize: '1rem', fontWeight: 700 } }, w('Needs-you asks are unavailable')),
      failed(t, 'e', 'tixError', cause, { ...warn, ...wrap }))
  }

  const open = primary => h('button', { type: 'button', style: { ...button, flex: 'none', ...(primary ? { background: tint(PRIMARY, 10), borderColor: PRIMARY, fontWeight: 700 } : null) }, ...ring, onClick: go }, w('Open tickets →'))
  const many = (n, key, one) => w(key, { n }, one)

  if (!sure && !T && !S) {
    tile = '?'
    head = partial ? t.needsPartial : w('The needs-you count was not reported')
    line = partial ? t.tixPartial : w('The lane answered without a count, so no number is claimed for it.')
    act = open(false)
  } else if (T > 0) {
    tile = String(T)
    head = many(T, '{n} tickets need your input', '{n} ticket needs your input')
    line = (A !== null && A !== T ? `${w(T === 1 ? '{asks} across it.' : '{asks} across them.', { asks: many(A, '{n} asks', '{n} ask') })} ` : '') + w('Your agents opened these: an approval, a decision, or an answer only you can give.') +
      (S ? ` ${w(S === 1 ? 'And {n} mission is stuck: nothing has moved it for days.' : 'And {n} missions are stuck: nothing has moved them for days.', { n: S })}` : '')
    act = open(true)
  } else if (S > 0) {
    tile = String(S)
    head = many(S, '{n} stuck missions to look at', '{n} stuck mission to look at')
    line = w(S === 1 ? 'Nothing has moved it for days. No agent is asking you for anything.' : 'Nothing has moved them for days. No agent is asking you for anything.')
    act = open(false)
  } else {
    tile = '0'
    clear = true
    head = w('Nothing needs your input')
    line = w('No approval, decision, or answer is waiting on you.')
  }

  return h('section', { 'aria-labelledby': 'mc-needs', style: { display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', padding: '1.1rem 1.25rem', border: STROKE, borderRadius: '14px', background: DEEP } },
    h('span', { 'aria-hidden': 'true', style: { flex: 'none', width: '3.4rem', height: '3.4rem', borderRadius: '12px', background: CARD, boxShadow: `0 1px 3px ${tint(PRIMARY, 10)}`, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem', fontWeight: 600, color: clear ? T3 : PRIMARY } }, tile),
    h('div', { style: flex('0.3rem', { flex: '1 1 16rem' }) },
      h('h2', { id: 'mc-needs', style: { margin: 0, fontSize: '1rem', fontWeight: 700 } }, head),
      H > 0 && tile !== '?' ? asLink(h('span', { title: w(H === 1 ? '{n} marked high priority by its agent' : '{n} marked high priority by their agents', { n: H }), style: { ...high, alignSelf: 'flex-start' } }, w('{n} HIGH', { n: H })), go, w('{n} HIGH', { n: H }), { alignSelf: 'flex-start', borderRadius: '5px' }) : null,
      h('p', { dir: 'auto', style: { ...muted, ...wrap, margin: 0, fontSize: '0.83rem' } }, line)),
    act)
}

// Today's schedule: the calendar's events and the open tasks, each in its own clock; a source that was not read is named beside the ones that were.
function Schedule({ q, w, t, base }) {
  const d = q.data
  const rows = d ? d.rows.slice(0, SCHED_SHOW) : []
  const beyond = d ? d.more + d.rows.length - rows.length : 0
  let inner

  if (q.isError && !d) inner = [failed(t, 'e', 'dayError', q.error, quiet2)]
  else if (!d) inner = [h('p', { key: 'l', role: 'status', style: quiet2 }, w('Reading the calendar and tasks'))]
  else {
    inner = []
    rows.length
      ? inner.push(h('ul', { key: 'r', style: listBox }, rows.map((r, i) =>
          h('li', { key: i, style: { listStyle: 'none', display: 'grid', gridTemplateColumns: '4.75rem 1fr auto', gap: '1rem', padding: '0.85rem 1rem', borderBottom: i < rows.length - 1 ? STROKE : 0, alignItems: 'baseline' } },
            h('span', { style: { fontFamily: MONO, fontVariantNumeric: 'tabular-nums', fontWeight: 600, fontSize: '0.8rem' } }, r.clock || (r.id === 'calendar' ? w('all day') : '')),
            h('span', { style: flex('0.1rem') }, h('span', { dir: 'auto', title: r.title, style: { ...wrap, fontSize: '0.9rem', fontWeight: 600 } }, cut(r.title, 110)), [r.state ? w(r.state === 'past' ? 'overdue' : 'due today') : '', r.meta].filter(Boolean).length ? h('span', { dir: 'auto', style: { ...muted, ...wrap, fontSize: '0.75rem' } }, [r.state ? w(r.state === 'past' ? 'overdue' : 'due today') : '', r.meta].filter(Boolean).join(' · ')) : null),
            h('span', { style: { ...pill, ...wash(r.id === 'calendar' ? GREEN : ACC, 16), letterSpacing: '0.04em', fontSize: '0.62rem' } }, r.id === 'calendar' ? t.srcCal : t.srcTask)))))
      : !d.gaps.length && !d.skipped && inner.push(h('p', { key: 'n', style: quiet2 }, w('Nothing is scheduled for today.')))

    if (beyond) inner.push(h('p', { key: 'm', style: quiet2 }, t.moreT(beyond)))
    if (d.skipped) inner.push(h('p', { key: 'k', role: 'status', style: warn }, t.daySkipped(d.skipped)))
    if (d.gaps.length) inner.push(h('p', { key: 'g', role: 'status', style: warn }, w('Not read: {reason}', { reason: d.gaps.join(', ') })))
    if (q.isError) inner.push(h('p', { key: 's', role: 'status', style: warn }, t.stale))
  }

  const cal = base && screenLink(base, '#/jobs')

  return block('day', w("Today's schedule"), inner, cal ? btn(w('View full calendar →'), goTo(cal), 'cal', { ...linkBtn, color: PRIMARY, fontWeight: 700 }) : null)
}

// Recent activity: the board's newest work, newest first, each a sentence (who, what they did, the thing) with its age; a row opens its mission in the console.
function Activity({ q, w, t, base }) {
  const d = q.data
  let inner

  if (q.isError && !d) inner = [failed(t, 'e', 'feedError', q.error, quiet2)]
  else if (!d) inner = [h('p', { key: 'l', role: 'status', style: quiet2 }, w('Reading the activity record'))]
  else if (!d.rows.length) inner = [h('p', { key: 'n', style: quiet2 }, d.partial ? t.feedPartial : t.feedNone)]
  else {
    inner = [h('ol', { key: 'r', style: listBox }, d.rows.map((r, i) => {
      const go = goTo(base && missionLink(base, r.board, r.task))

      return h('li', { key: r.key, style: { listStyle: 'none', display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.15rem 1rem', padding: '0.85rem 1rem', borderBottom: i < d.rows.length - 1 ? STROKE : 0 } },
        h('p', { dir: 'auto', style: { ...wrap, margin: 0, fontSize: '0.9rem', flex: '1 1 16rem' } },
          r.who ? h('strong', null, cap1(r.who), ' ') : null, `${r.verb} `,
          go ? h('button', { type: 'button', 'aria-label': w('Open the mission {thing}', { thing: r.thing }), style: { ...linkBtn, minHeight: 0, padding: 0, fontSize: '0.9rem', fontWeight: 400, color: PRIMARY, textAlign: 'start', whiteSpace: 'normal' }, ...ring, onClick: go }, cut(r.thing, 90)) : cut(r.thing, 90)),
        h('p', { style: { ...muted, margin: 0, fontSize: '0.75rem', whiteSpace: 'nowrap' } }, r.at > 0 ? ago(t, r.at) : ''))
    }))]
    if (d.partial) inner.push(h('p', { key: 'pp', role: 'status', style: warn }, t.feedPartial))
    if (q.isError) inner.push(h('p', { key: 's', role: 'status', style: warn }, t.stale))
  }

  return block('activity', w('Recent activity'), inner)
}

// The brief of the chief of staff: its status and age, and its parts as the console lists them (what the brief says, never what this page makes of it).
// A waiting entry of the brief names a board and a task; it opens the ticket of the list that carries that task (the id the Waiting page uses, as the console made it),
// and is plain text when no ticket of the list does: a guessed id is never opened.
const waitingKey = (rows, go) => {
  const hit = rows.find(r => r.key === `ticket:kanban:${go.board}:${go.task}` || (r.card && r.card.board === go.board && r.card.asks.some(a => a.task === go.task)))

  return hit ? hit.key : ''
}
function Brief({ q, w, t, base, rows }) {
  const d = q.data
  let inner

  if (q.isError && !d) inner = [failed(t, 'e', 'homeBriefErr', q.error, quiet2)]
  else if (!d) inner = [h('p', { key: 'l', role: 'status', style: quiet2 }, w('Reading the latest brief'))]
  else if (!d.owner) inner = [h('p', { key: 'o', role: 'status', style: quiet2 }, t.ownerTix)]
  else if (d.got === 'failed') inner = [failed(t, 'f', 'homeBriefErr', d.cause, quiet2)]
  else if (d.got === 'none') inner = [h('p', { key: 'n', style: quiet2 }, w('No daily brief has been generated and ingested yet'))]
  else {
    // Older than a day and a bit: said so, and drawn quiet; the agent's words are quoted, never the page's own sentence.
    const old = d.at > 0 && Date.now() / 1000 - d.at > 93600
    // A section shows its first BRIEF_SHOW entries, one line each (the title, cut at BRIEF_TITLE); "Show n more" opens the section in place, "More" opens one entry
    // (memory only) with its whole text and the agent's reason. Board, agent and day are small muted chips on a second line.
    const chipLine = { ...muted, fontSize: '0.72rem', lineHeight: 1.3, display: 'flex', flexWrap: 'wrap', gap: '0.1rem 0.35rem' }
    const wholeSays = i => {
      const p = d.parts[i]
      const k = `br:${p.k}`
      const open = UI.open.has(k)
      const list = open ? p.items : p.items.slice(0, BRIEF_SHOW)

      return h('div', { style: flex('0.5rem') },
        h('ul', { style: { margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: '0.65rem' } }, list.map((x, n) => {
          const ek = `bre:${p.k}:${n}`
          const wide = UI.open.has(ek)
          const head = wide && !x.title ? x.text : cut(x.title || x.text, BRIEF_TITLE)
          const folds = Boolean(x.why) || chars(x.title || x.text).length > BRIEF_TITLE || Boolean(x.title && x.text !== x.title)
          // A waiting entry names a ticket (opened in the app); a blocked or other entry names a mission (opened in the console).
          const into = !x.go ? null : p.k === 'waiting' ? ticketGo(waitingKey(rows, x.go)) : base ? missionLink(base, x.go.board, x.go.task) : null
          const chips = [x.board, x.agent, x.since ? t.since(x.since) : ''].filter(Boolean)

          return h('li', { key: n, dir: 'auto', style: { ...wrap, fontSize: '0.88rem', lineHeight: 1.4, display: 'grid', gap: '0.15rem' } },
            h('span', { style: { fontWeight: 600 } }, asLink(head, into, x.text, {})),
            chips.length ? h('span', { style: chipLine }, chips.map((c, j) => h('span', { key: j, style: { ...line, borderRadius: '999px', padding: '0 0.45rem', whiteSpace: 'nowrap' } }, c))) : null,
            wide && x.title ? h('span', { style: { ...muted, fontSize: '0.82rem', display: 'block' } }, x.text) : null,
            wide && x.why ? h('span', { style: { ...muted, fontSize: '0.76rem', display: 'block' } }, x.why) : null,
            folds ? btn(wide ? t.lessOne : t.moreOne, () => flip(ek), `e${i}-${n}`, { ...linkBtn, alignSelf: 'flex-start', minHeight: '1.4rem', fontSize: '0.75rem' }) : null)
        })),
        p.items.length > BRIEF_SHOW ? btn(open ? w('Show less') : t.showMore(p.items.length - BRIEF_SHOW), () => flip(k), `m${i}`, { ...linkBtn, alignSelf: 'flex-start', minHeight: '1.6rem' }) : null)
    }
    // Empty sections are left out; when nothing is reported at all, one quiet line says so.
    const shown = d.parts.map((p, i) => [p, i]).filter(([p]) => p.items.length)

    inner = [h('div', { key: 'c', style: { ...flex('0.75rem'), padding: '1rem 1.1rem', border: STROKE, borderRadius: '14px', background: CARD, opacity: old ? 0.85 : 1 } },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' } },
        d.status ? h('span', { style: { ...pill, ...wash(STATUS_WASH[d.status], 16), border: `1px solid ${tint(STATUS_WASH[d.status], 50)}`, letterSpacing: 0, fontWeight: 600, padding: '0.12rem 0.45rem' } }, w(STATUS_WORD[d.status])) : null,
        h('span', { style: { ...muted, fontSize: '0.78rem' } }, d.at > 0 ? w('Generated\u0020') + ago(t, d.at) + (old ? ` · ${t.notToday}` : '') : t.noTime)),
      shown.length
        ? h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 28rem), 1fr))', gap: '0.75rem', alignItems: 'start' } }, shown.map(([p, i]) =>
          h('section', { key: p.k, 'aria-label': w(BRIEF_PARTS[p.k]), style: { ...flex('0.55rem'), padding: '0.8rem 0.9rem', border: STROKE, borderRadius: '0.375rem', background: PANEL } },
            h('h3', { style: { margin: 0, fontSize: '0.85rem', fontWeight: 700 } }, w(BRIEF_PARTS[p.k])), wholeSays(i))))
        : h('p', { style: { ...muted, margin: 0, fontSize: '0.84rem' } }, w('None reported.')),
      d.next ? h('p', { dir: 'auto', style: { ...wrap, margin: 0, fontSize: '0.84rem' } }, h('strong', null, w('Recommended next action'), ': '), d.next) : null,
      d.unread ? h('p', { style: { ...muted, margin: 0, fontSize: '0.78rem' } }, w('Not read by the brief: {names}', { names: d.unread })) : null)]
  }

  return block('brief', w('Chief-of-staff brief'), inner)
}

function HomePage() {
  const t = useLang()
  const scope = useScope()

  useAnswerFlow()
  useEffect(() => resetUI, [scope])

  const w = t.w
  const tickets = useTickets()
  const home = useHome()
  const me = useMe()
  const day = useDay()
  const feed = useFeed()
  const tk = tickets.data
  const hm = home.data
  const okT = ok(tk)
  const okH = Boolean(hm && hm.owner && !hm.signedOut)
  const base = (okT && tk.url) || ''
  const hour = new Date().getHours()
  const name = me.data && me.data.name
  const body = []
  // A failed refresh keeps the old answer: it is shown with the same warning the other pages give.
  const stale = (tickets.isError && tk) || (okT && tk.partial) || (home.isError && hm)
  // "Nothing needs you" only when the tickets were read whole.
  const sure = okT && !tickets.isError && !tk.partial && typeof tk.asks === 'number'
  const err = Boolean(tickets.isError && !tk)
  const calm = noteIn(body, t, 'status')

  if (okH && hm.paused) body.push(h('div', { key: 'hp', role: 'status', style: { ...warn, display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' } }, h('span', null, t.homePaused), h('span', { style: { ...pill, ...wash(ACC, 14), letterSpacing: 0 } }, w('Paused'))))
  else if ((okH && hm.paused === null) || (home.isError && !hm)) body.push(h('p', { key: 'hu', style: muted }, t.homeUnknown))

  if (stale) body.push(h('p', { key: 'hx', role: 'status', style: warn }, t.stale))

  if (tk && !tk.owner) calm('ownerTix')
  else if (!tk && !err) body.push(h('p', { key: 'hl', role: 'status', style: quiet2 }, w('Reading the decision queue')))
  else body.push(h(NeedsYou, { key: 'ny', tk: okT ? tk : null, err, cause: tickets.error, w, t, go: () => host.navigate(PATH), sure, partial: Boolean(tickets.isError || (tk && tk.partial)) }))

  body.push(h(Schedule, { key: 'sc', q: day, w, t, base }), h(Activity, { key: 'ac', q: feed, w, t, base }), h(Brief, { key: 'br', q: home, w, t, base, rows: okT ? tk.rows : [] }))
  body.push(openBtn(base || null, t), h('p', { key: 'pv', style: { ...muted, fontSize: '0.75rem', margin: 0 } }, t.pageVersion(PAGE_VERSION)))

  return h('div', { style: flex('0.75rem', { height: '100%', overflow: 'auto', padding: '2.25rem 1.5rem' }) },
    h('div', { style: flex('1.25rem', { width: '100%', maxWidth: '84rem', marginInline: 'auto' }) },
      h('h1', { style: { fontSize: '1.75rem', fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.025em', margin: '0 0 0.25rem' } }, w(hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening') + (name ? ', ' : ''), name ? h('span', { dir: 'auto', style: { textTransform: 'capitalize' } }, name) : null, '.'),
      ...body))
}


function Bar() {
  const t = useLang()
  const tickets = useTickets()
  const tk = tickets.data
  const shown = ok(tk) ? tk.total + tk.stuck.total : 0
  // The same lists the page shows (stale or not); a capped or unread part says "200+", never a count that is too low.
  const n = tickets.isError || (tk && (tk.partial || tk.more || tk.stuck.more)) ? `${shown}+` : shown

  return shown
    ? h('button', {
        type: 'button',
        style: { padding: '0 0.375rem', fontSize: '0.6875rem', color: 'var(--ui-text-tertiary)', cursor: 'pointer', whiteSpace: 'nowrap' },
        title: t.barTitle(tk.total, tk.stuck.total),
        'aria-label': `${t.bar(n)}: ${t.barTitle(tk.total, tk.stuck.total)}`,
        onClick: () => host.navigate(PATH)
      }, t.bar(n))
    : null
}


// Home goes first among our rows (the portal menu still pins Chats and Agents above everything).
const HOME_FIRST = [`${ID}:home-nav`]
// Our own hand drawn line icons (24 grid): our three rows and the menu's fold button.
const GLYPHS = {
  home: 'M4 11l8-7 8 7M6 10v9h12v-9M10 19v-5h4v5',
  waiting: 'M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 19.5a2 2 0 0 0 4 0',
  squad: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 19c0-3 2.7-5 6-5s6 2 6 5M16 11a2.5 2.5 0 1 0 0-5M17 14c2.5.3 4 2 4 5',
  projects: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  fold: 'M4 5h16v14H4zM9 5v14'
}
const glyph = d =>
  `url("data:image/svg+xml,${enc(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#000' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'><path d='${d}'/></svg>`)}")`

const cssText = v => v.replace(/["\\]|[\0-\x1f]/g, c => (c < ' ' ? `\\${c.charCodeAt(0).toString(16)} ` : `\\${c}`))

// Our look as one <style> text, only while our theme is chosen (every selector starts with `T`); rows are matched by label, nothing watches the
// page. The wordmark keeps its place (it pushes Search right); the fold wing is swapped in its own box (the app masks by luminance and rotates it).
const paperCss = rows => {
  // Our theme exactly or its accent retints, not a sibling install's.
  const id = cssText(ID)
  const T = `:root[data-shell='portal']:is([data-hermes-theme="${id}"],[data-hermes-theme^="${id}-accent-"])`
  const keys = Object.keys(rows)
  const icon = keys.map(k => `${T} button.portal-nav-row[aria-label="${cssText(rows[k])}"] .portal-nav-row-icon`)
  const fold = glyph(GLYPHS.fold)
  const rules = [
    `${T} .portal-nav-brand{visibility:hidden}`,
    `${T} .portal-nav-wing-badge{background-color:transparent;color:var(--portal-nav-ink)}`,
    `${T} button.portal-nav-wing-badge:hover{background-color:var(--portal-nav-fill-hover);color:var(--portal-nav-ink-active)}`,
    `${T} .portal-nav-wing-glyph{-webkit-mask-image:${fold}!important;mask-image:${fold}!important;mask-mode:alpha;mask-size:contain;mask-position:center;width:1rem;height:1rem;transform:translate(-50%,-50%)}`,
    `${icon.join(',')}{position:relative}`,
    `${icon.map(s => s + ">:not([data-slot='rail-alert'])").join(',')}{visibility:hidden}`,
    `${icon.map(s => s + '::before').join(',')}{content:'';position:absolute;inset:0;background:currentColor;mask:center/contain no-repeat;-webkit-mask:center/contain no-repeat}`,
    // Home is drawn first in its group, above the rows the app anchors before ours (Chats, Agents); visual order only, the tab order is the DOM's.
    `${T} button.portal-nav-row[aria-label="${cssText(rows.home)}"]{order:-1}`
  ]

  keys.forEach((k, i) => rules.push(`${icon[i]}::before{-webkit-mask-image:${glyph(GLYPHS[k])};mask-image:${glyph(GLYPHS[k])}}`))

  return rules.join('\n')
}

export default {
  id: ID,
  name: `Mission Control${SUFFIX}`,
  register(ctx) {
    CTX = ctx
    ctx.onDispose(() => {
      if (CTX === ctx) CTX = null

      // The cached rows go with the plugin.
      if (queryClient) queryClient.removeQueries({ queryKey: [ID] })
      STOP = null
      USERS = 0
      PB_STOP = null
      PB_USERS = 0
    })

    // Each registration on its own: an app lacking one door still gets the others.
    const attempt = fn => {
      try {
        return fn() || null
      } catch (err) {
        return null
      }
    }

    if (typeof useQuery === 'function' && ROUTES_AREA) {
      attempt(() => ctx.register({ id: 'page', area: ROUTES_AREA, title: STRINGS[browserLang()].title + SUFFIX, data: { path: PATH }, render: () => h(Page, null) }))

      attempt(() => ctx.register({ id: 'ticket-page', area: ROUTES_AREA, title: STRINGS[browserLang()].ticketTitle + SUFFIX, data: { path: TICKET_PATH }, render: () => h(TicketPage, null) }))

      attempt(() => ctx.register({ id: 'home-page', area: ROUTES_AREA, title: STRINGS[browserLang()].homeTitle + SUFFIX, data: { path: HOME_PATH }, render: () => h(HomePage, null) }))

      attempt(() => ctx.register({ id: 'projects-page', area: ROUTES_AREA, title: STRINGS[browserLang()].projectsTitle + SUFFIX, data: { path: PROJECTS_PATH }, render: () => h(ProjectsPage, null) }))

      attempt(() => ctx.register({ id: 'project-page', area: ROUTES_AREA, title: STRINGS[browserLang()].projectsTitle + SUFFIX, data: { path: PROJECT_PATH }, render: () => h(ProjectPage, null) }))

      attempt(() => ctx.register({ id: 'card-page', area: ROUTES_AREA, title: STRINGS[browserLang()].cardTitle + SUFFIX, data: { path: CARD_PATH }, render: () => h(CardPage, null) }))

      attempt(() => ctx.register({ id: 'squad-page', area: ROUTES_AREA, title: STRINGS[browserLang()].squadTitle + SUFFIX, data: { path: SQUAD_PATH }, render: () => h(SquadPage, null) }))

      if (STATUSBAR_AREAS && STATUSBAR_AREAS.right) {
        attempt(() => ctx.register({ id: 'waiting', area: STATUSBAR_AREAS.right, order: 120, render: () => h(Bar, null) }))
      }
    }

    // Label and theme name are plain data: written at load, again once the console's language is read.
    let drop = null
    let dropSquad = null
    let dropProjects = null
    let dropHome = null
    let dropTheme = null
    let style = null

    try {
      if (typeof document === 'object' && document && document.head && typeof document.createElement === 'function') {
        style = document.createElement('style')
        style.id = `${ID}-paper`
        document.head.appendChild(style)
      }
    } catch (err) {
      style = null
    }

    ctx.onDispose(() => {
      try {
        if (style && style.parentNode) style.parentNode.removeChild(style)
      } catch (err) {
        // already gone
      }

      style = null
    })

    // Our rows first, never hiding one; the high `order` lets a later sidebar manager's order win.
    // Portal menu only (classic would put our rows above "New session"); the shell can change at run time, so that one attribute is watched.
    let dropOrder = null
    let watch = null
    const root = typeof document === 'object' && document ? document.documentElement : null
    const place = () => {
      if (SIDEBAR_NAV_PREFS_AREA && root && root.dataset && root.dataset.shell === 'portal') {
        if (!dropOrder) dropOrder = attempt(() => ctx.register({ id: 'order', area: SIDEBAR_NAV_PREFS_AREA, order: 1000, data: { order: [...HOME_FIRST, `${ID}:nav`, `${ID}:projects-nav`, `${ID}:squad-nav`] } }))
      } else if (dropOrder) {
        dropOrder()
        dropOrder = null
      }
    }

    place()

    try {
      if (root && typeof MutationObserver === 'function') {
        watch = new MutationObserver(place)
        watch.observe(root, { attributes: true, attributeFilter: ['data-shell'] })
      }
    } catch (err) {
      watch = null
    }

    ctx.onDispose(() => {
      if (watch) watch.disconnect()
      if (dropOrder) dropOrder()

      watch = dropOrder = null
    })

    const row = lang => {
      if (drop) drop()
      if (dropSquad) dropSquad()
      if (dropProjects) dropProjects()
      if (dropHome) dropHome()
      if (dropTheme) dropTheme()
      drop = dropSquad = dropProjects = dropHome = dropTheme = null

      try {
        if (style) style.textContent = paperCss({ home: STRINGS[lang].homeTitle + SUFFIX, waiting: STRINGS[lang].title + SUFFIX, squad: STRINGS[lang].squadTitle + SUFFIX, projects: STRINGS[lang].projectsTitle + SUFFIX })
      } catch (err) {
        // the look is optional
      }

      if (THEMES_AREA) {
        dropTheme = attempt(() => ctx.register({
          id: 'theme',
          area: THEMES_AREA,
          data: { name: ID, label: STRINGS[lang].themeLabel + SUFFIX, description: STRINGS[lang].themeNote, colors: PAPER, darkColors: INK, typography: FONTS }
        }))
      }

      if (SIDEBAR_NAV_AREA && typeof useQuery === 'function') {
        drop = attempt(() => ctx.register({ id: 'nav', area: SIDEBAR_NAV_AREA, data: { path: PATH, label: STRINGS[lang].title + SUFFIX, codicon: 'bell' } }))
        dropHome = attempt(() => ctx.register({ id: 'home-nav', area: SIDEBAR_NAV_AREA, data: { path: HOME_PATH, label: STRINGS[lang].homeTitle + SUFFIX, codicon: 'home' } }))
        dropProjects = attempt(() => ctx.register({ id: 'projects-nav', area: SIDEBAR_NAV_AREA, data: { path: PROJECTS_PATH, label: STRINGS[lang].projectsTitle + SUFFIX, codicon: 'folder' } }))
        dropSquad = attempt(() => ctx.register({ id: 'squad-nav', area: SIDEBAR_NAV_AREA, data: { path: SQUAD_PATH, label: STRINGS[lang].squadTitle + SUFFIX, codicon: 'organization' } }))
      }
    }
    const first = browserLang()

    row(first)
    attempt(() => get('/settings/language').then(
      a => {
        const lang = langOf(a && a.language)

        if (lang && lang !== first && CTX === ctx) row(lang)
      },
      () => {}
    ))
  }
}
