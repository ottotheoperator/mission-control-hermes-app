// page-version: 1.19.0 (raise with every change, or the app offers no update)
// desktop/plugin.js - the console's native pages in the Hermes app: "Waiting for you", "Home", "Your squad", "Projects" (each project's Kanban board) and a card.
//
// READ ONLY, with narrow exceptions. "Waiting for you" draws the console's My Tickets (the tickets and stuck missions that wait on you) and Home
// the console's Home (greeting, what needs you, today's schedule, recent activity, the brief), from the console's own GET routes. Approve, access
// and every answer that resumes work are never done here: each is one button that opens Mission Control, which holds the passkey rule. Exceptions: Discard, Park,
// Nudge, It's fine and Reject of a staged proposal (M602, the block marked "parity-tickets-write": five routes, none behind the passkey) and, M578, a FACT question, or one option of a lettered decision (its code, such as A1): the page shows the exact text
// or code, waits 8 seconds with an Undo, and sends it to the console's ordinary answer door with the owner's normal sign-in (the block marked
// "answer-from-app" below holds every write this file can make). The console decides; this file never retries a send.
// "Projects" (M594, M595) shows the projects, each project's board and one card (GET /projects, /kanban/boards, /kanban/board, /kanban/tasks/{id}) and works them
// like the console's board: move a card (a menu, or drag on a wide window), comment, assign, set the priority and labels, edit, archive, delete, stage a new card.
// Each of those is one ordinary console route with the owner's sign-in, sent once after one click (the block marked "board-actions" holds them, and the allowed
// list). What the console gates behind the passkey is never tried here: it is "Open in the console".
// "Your squad" (M599) opens with an agents overview: it draws the console's pixel office (a room per project, a character per agent) on a canvas with Habblaud's engine, embedded in the generated
// "habblaud-engine" block at the end of this file (scripts/build_app_office.py), and one card per agent under it (GET /roster, /kanban/boards); GET only.
// Data: the console's own GET routes through ctx.rest. Server and agent text (a briefing too) is only ever a React child; no innerHTML, no eval, no
// fetch, no import beyond the two the loader allows. "Discuss with" starts a chat draft in the app and never sends it.

// A namespace import: an older app missing an export gives `undefined`, where a named import would fail the whole load.
import * as SDK from '@hermes/plugin-sdk'
import { createElement as h, useEffect, useState } from 'react'

// The installer renames this id in the copy.
const ID = 'mission-control'
const { ROUTES_AREA, SIDEBAR_NAV_AREA, SIDEBAR_NAV_PREFS_AREA, STATUSBAR_AREAS, THEMES_AREA, gatewayActivationEpoch, host, queryClient, useQuery, useValue } = SDK
const TAG = ID.split('-').slice(2).join('-') // the id is two words, then whatever the installer added
const PAGE_VERSION = '1.19.0' // the first line's number, shown at the foot of Home
const PATH = `/${ID}-waiting`
const SQUAD_PATH = `/${ID}-squad`
const HOME_PATH = `/${ID}-home`
const TICKET_PATH = `/${ID}-ticket`
const PROJECTS_PATH = `/${ID}-projects`
const PROJECT_PATH = `/${ID}-project`
const OVERVIEW_PATH = `/${ID}-project-overview`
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
    kinds: { decision: 'Decision to make', approval: 'Approval to give', fact: 'Fact to fill in', access: 'Access to grant', action: 'Action only you can take', question: 'Question' },
    squadTitle: 'Your squad',
    squadIntro: 'Who is in the squad, what each one does, and the newest group chat messages.',
    squadLoading: 'Looking at the squad...',
    squadError: 'The squad could not be read right now. It will be tried again.',
    squadOwner: 'The squad is only shown to the owner.',
    squadEmpty: 'No agents are in the squad yet.',
    squadCount: (n, a) => (a === null ? `${n} in the squad` : `${n} in the squad, ${a} working`),
    sWork: 'Working',
    sWait: 'Waiting on you',
    sNone: 'No run open',
    sUnknown: 'Status unknown',
    sStopped: 'Gateway stopped',
    sLead: 'Lead',
    sNotConfirmed: w => `${w} (not confirmed)`,
    squadLatest: (room, when) => `Newest messages in ${[room, when].filter(Boolean).join(', ')}`,
    squadNoRooms: 'There is no group chat yet.',
    squadNoMsgs: 'No messages in that chat yet.',
    squadPartial: 'The group chat could not be fully read just now, so this may be out of date.',
    squadBoards: 'Not every board could be read, so what each agent is doing is not known.',
    squadYou: 'No agents or group chats are shown to you.',
    squadUnsure: 'Who is looking could not be read, so what is shown here may be incomplete.',
    squadYouChat: 'No group chats are shown to you.',
    squadNoAddr: 'Open Mission Control in your browser for more.',
    officeTitle: 'The office',
    officeIntro: 'Each project is a room. Your agents type at a desk while they work, raise a hand when they wait on you, and take a break when the boards hold nothing for them. Press one to open it.',
    officeRooms: 'The projects could not be read, so every agent is drawn in the team room.',
    officeCanvasLabel: 'The office: your agents in a room per project. The cards below say the same in words.',
    officeNoPicture: 'The picture could not be drawn here. The agents are listed below.',
    officeOpening: 'Opening the office...',
    officeZoomIn: 'Zoom in',
    officeZoomOut: 'Zoom out',
    officeFit: 'Fit',
    officeHome: 'Team',
    officeRole: 'Agent',
    officeWaiting: n => (n === 1 ? '1 agent is waiting on you' : `${n} agents are waiting on you`),
    officeOpen: n => (n === 1 ? '1 open card' : `${n} open cards`),
    leadsN: n => (n === 1 ? 'Leads 1 agent' : `Leads ${n} agents`),
    officeLast: (what, when) => (when ? `Last: ${what} · ${when}` : `Last: ${what}`),
    officeNoAddr: 'Open Mission Control in your browser to open an agent.',
    officeOpenAgent: who => `Open ${who} in Mission Control`,
    officeCredit: 'Drawn with ',
    officeCredit2: ' by marmottajr, MIT licence.',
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
    ovNoNotes: 'No other notes yet.',
    ovCut: 'Only the start of this file is shown.',
    ovCutText: 'Only the start of this text is shown.',
    ovOlder: plural('And 1 older conversation is not listed here.', 'And {n} older conversations are not listed here.'),
    ovPartial: "Some agents' conversations could not be read.",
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
    pvChatHead: 'Quoted from the card, not yet sent:',
    pvListFailed: 'This list could not be read right now.',
    pvNoteSure: n => `Save "${n}" as a note file in this project's folder?`,
    pvNoteGo: 'Save note',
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
      create: n => `Staged "${n}". Approve it in Mission Control and Hermes puts it on this board.`,
      watch: n => `Now watching "${n}".`,
      unwatch: n => `Stopped watching "${n}".`,
      note: n => `Saved the note "${n}" in the project's folder.`,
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
    kinds: { decision: 'Beslissing om te nemen', approval: 'Goedkeuring om te geven', fact: 'Gegeven om in te vullen', access: 'Toegang om te verlenen', action: 'Actie die alleen jij kunt doen', question: 'Vraag' },
    squadTitle: 'Team',
    squadIntro: 'Wie er in het team zit, wat ieder doet en de nieuwste groepschatberichten.',
    squadLoading: 'Aan het kijken naar het team...',
    squadError: 'Het team kon nu niet worden gelezen. Het wordt opnieuw geprobeerd.',
    squadOwner: 'Het team wordt alleen aan de eigenaar getoond.',
    squadEmpty: 'Er zitten nog geen agents in het team.',
    squadCount: (n, a) => (a === null ? `${n} in het team` : `${n} in het team, ${a} aan het werk`),
    sWork: 'Aan het werk',
    sWait: 'Wacht op jou',
    sNone: 'Geen uitvoering open',
    sUnknown: 'Status onbekend',
    sStopped: 'Gateway gestopt',
    sLead: 'Leider',
    sNotConfirmed: w => `${w} (niet bevestigd)`,
    squadLatest: (room, when) => `Nieuwste berichten in ${[room, when].filter(Boolean).join(', ')}`,
    squadNoRooms: 'Er is nog geen groepschat.',
    squadNoMsgs: 'Nog geen berichten in die chat.',
    squadPartial: 'De groepschat kon nu niet helemaal worden gelezen; dit kan verouderd zijn.',
    squadBoards: 'Niet elk bord kon worden gelezen, dus wat elke agent doet is niet bekend.',
    squadYou: 'Er worden geen agents of groepschats aan jou getoond.',
    squadUnsure: 'Wie er kijkt kon niet worden gelezen, dus wat hier staat kan onvolledig zijn.',
    squadYouChat: 'Er worden geen groepschats aan jou getoond.',
    squadNoAddr: 'Open Mission Control in je browser voor meer.',
    officeTitle: 'Het kantoor',
    officeIntro: 'Elk project is een kamer. Je agents typen aan een bureau terwijl ze werken, steken een hand op als ze op jou wachten en nemen pauze als de borden niets voor ze hebben. Druk op een kamer om hem te openen.',
    officeRooms: 'De projecten konden niet worden gelezen, dus elke agent staat in de teamkamer.',
    officeCanvasLabel: 'Het kantoor: je agents in een kamer per project. De kaarten hieronder zeggen hetzelfde in woorden.',
    officeNoPicture: 'De tekening kon hier niet worden gemaakt. De agents staan hieronder.',
    officeOpening: 'Het kantoor wordt geopend...',
    officeZoomIn: 'Inzoomen',
    officeZoomOut: 'Uitzoomen',
    officeFit: 'Passend',
    officeHome: 'Team',
    officeRole: 'Agent',
    officeWaiting: n => (n === 1 ? '1 agent wacht op jou' : `${n} agents wachten op jou`),
    officeOpen: n => (n === 1 ? '1 open kaart' : `${n} open kaarten`),
    leadsN: n => (n === 1 ? 'Leidt 1 agent' : `Leidt ${n} agenten`),
    officeLast: (what, when) => (when ? `Laatst: ${what} · ${when}` : `Laatst: ${what}`),
    officeNoAddr: 'Open Mission Control in je browser om een agent te openen.',
    officeOpenAgent: who => `${who} openen in Mission Control`,
    officeCredit: 'Getekend met ',
    officeCredit2: ' van marmottajr, MIT-licentie.',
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
    ovNoNotes: 'Nog geen andere notities.',
    ovCut: 'Alleen het begin van dit bestand wordt getoond.',
    ovCutText: 'Alleen het begin van deze tekst wordt getoond.',
    ovOlder: plural('En 1 ouder gesprek staat hier niet.', 'En {n} oudere gesprekken staan hier niet.'),
    ovPartial: 'Sommige gesprekken van agents konden niet worden gelezen.',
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
    pvChatHead: 'Overgenomen uit de kaart, nog niet verstuurd:',
    pvListFailed: 'Deze lijst kon nu niet worden gelezen.',
    pvNoteSure: n => `"${n}" als notitiebestand in de map van dit project opslaan?`,
    pvNoteGo: 'Notitie opslaan',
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
      create: n => `"${n}" klaargezet. Keur hem goed in Mission Control en Hermes zet hem op dit bord.`,
      watch: n => `"${n}" wordt nu gevolgd.`,
      unwatch: n => `"${n}" wordt niet meer gevolgd.`,
      note: n => `Notitie "${n}" opgeslagen in de map van het project.`,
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
    kinds: { decision: 'Décision à prendre', approval: 'Approbation à donner', fact: 'Information à renseigner', access: 'Accès à accorder', action: 'Action que vous seul pouvez accomplir', question: 'Question' },
    squadTitle: 'Équipe',
    squadIntro: "Qui est dans l’équipe, ce que fait chacun et les derniers messages de la discussion de groupe.",
    squadLoading: "Chargement de l’équipe...",
    squadError: "Impossible de lire l’équipe pour le moment. Une nouvelle tentative suivra.",
    squadOwner: "L’équipe est réservée au propriétaire.",
    squadEmpty: "Aucun agent dans l’équipe pour l’instant.",
    squadCount: (n, a) => (a === null ? `${n} dans l’équipe` : `${n} dans l’équipe, ${a} au travail`),
    sWork: 'Au travail',
    sWait: 'En attente de votre réponse',
    sNone: 'Aucune exécution ouverte',
    sUnknown: 'État inconnu',
    sStopped: 'Passerelle arrêtée',
    sLead: 'Responsable',
    sNotConfirmed: w => `${w} (non confirmé)`,
    squadLatest: (room, when) => `Derniers messages dans ${[room, when].filter(Boolean).join(', ')}`,
    squadNoRooms: "Il n’y a pas encore de discussion de groupe.",
    squadNoMsgs: 'Pas encore de messages dans cette discussion.',
    squadPartial: "La discussion de groupe n’a pas pu être lue en entier à l’instant ; cela est peut-être périmé.",
    squadBoards: "Certains tableaux n’ont pas pu être lus ; ce que fait chaque agent est inconnu.",
    squadYou: "Aucun agent ni discussion de groupe ne vous est montré.",
    squadUnsure: "Impossible de lire qui consulte la page ; ce qui est affiché est peut-être incomplet.",
    squadYouChat: "Aucune discussion de groupe ne vous est montrée.",
    squadNoAddr: "Ouvrez Mission Control dans votre navigateur.",
    officeTitle: 'Le bureau',
    officeIntro: 'Chaque projet est une pièce. Vos agents tapent à un bureau quand ils travaillent, lèvent la main quand ils vous attendent et font une pause quand les tableaux n’ont rien pour eux. Appuyez sur une pièce pour l’ouvrir.',
    officeRooms: "Impossible de lire les projets ; chaque agent est donc dessiné dans la pièce de l’équipe.",
    officeCanvasLabel: 'Le bureau : vos agents dans une pièce par projet. Les cartes ci-dessous disent la même chose en mots.',
    officeNoPicture: "Le dessin n’a pas pu être fait ici. Les agents sont listés ci-dessous.",
    officeOpening: 'Ouverture du bureau...',
    officeZoomIn: 'Zoom avant',
    officeZoomOut: 'Zoom arrière',
    officeFit: 'Ajuster',
    officeHome: 'Équipe',
    officeRole: 'Agent',
    officeWaiting: n => (n === 1 ? '1 agent attend votre réponse' : `${n} agents attendent votre réponse`),
    officeOpen: n => (n === 1 ? '1 carte ouverte' : `${n} cartes ouvertes`),
    leadsN: n => (n === 1 ? 'Dirige 1 agent' : `Dirige ${n} agents`),
    officeLast: (what, when) => (when ? `Dernier : ${what} · ${when}` : `Dernier : ${what}`),
    officeNoAddr: 'Ouvrez Mission Control dans votre navigateur pour ouvrir un agent.',
    officeOpenAgent: who => `Ouvrir ${who} dans Mission Control`,
    officeCredit: 'Dessiné avec ',
    officeCredit2: ' de marmottajr, licence MIT.',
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
    ovNoNotes: 'Pas encore d’autres notes.',
    ovCut: 'Seul le début de ce fichier est affiché.',
    ovCutText: 'Seul le début de ce texte est affiché.',
    ovOlder: plural('Et 1 conversation plus ancienne n’est pas listée ici.', 'Et {n} conversations plus anciennes ne sont pas listées ici.'),
    ovPartial: 'Certaines conversations des agents n’ont pas pu être lues.',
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
    pvChatHead: 'Cité de la carte, pas encore envoyé :',
    pvListFailed: 'Cette liste n’a pas pu être lue pour le moment.',
    pvNoteSure: n => `Enregistrer « ${n} » comme fichier de note dans le dossier de ce projet ?`,
    pvNoteGo: 'Enregistrer la note',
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
      create: n => `« ${n} » soumise. Approuvez-la dans Mission Control et Hermes la place sur ce tableau.`,
      watch: n => `« ${n} » est maintenant suivie.`,
      unwatch: n => `« ${n} » n’est plus suivie.`,
      note: n => `Note « ${n} » enregistrée dans le dossier du projet.`,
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
    'Discarded': 'Weggegooid',
    'Notes': 'Notities',
    'Files': 'Bestanden',
    'Conversations': 'Gesprekken',
    'Open board': 'Bord openen',
    'primary': 'hoofdmap',
    'No folder yet.': 'Nog geen map.',
    'Show more': 'Meer tonen',
    'Untitled conversation': 'Gesprek zonder titel',
    'The board': 'Het bord',
    'No board is linked to this project.': 'Er is geen bord aan dit project gekoppeld.',
    'Added by hand': 'Met de hand toegevoegd',
    'No conversation in this project yet.': 'Nog geen gesprek in dit project.',
    'Reading the folder…': 'De map wordt gelezen…',
    'Reading the note…': 'De notitie wordt gelezen…',
    'Reading the file…': 'Het bestand wordt gelezen…',
    'No notes are read for this project.': 'Voor dit project worden geen notities gelezen.',
    'This folder is empty.': 'Deze map is leeg.',
    'This folder holds {total} entries; the first {limit} are listed.': 'Deze map bevat {total} items; de eerste {limit} staan in de lijst.',
    'The folder could not be read: {why}': 'De map kon niet worden gelezen: {why}',
    'The note could not be read: {why}': 'De notitie kon niet worden gelezen: {why}',
    'The notes could not be read: {why}': 'De notities konden niet worden gelezen: {why}',
    'Open the folder {name}': 'De map {name} openen',
    'Open the file {name}': 'Het bestand {name} openen',
    'Open the note {title}': 'De notitie {title} openen',
    'This project is archived: its notes and folders are kept, and no work starts in it.': 'Dit project is gearchiveerd: de notities en mappen blijven bewaard, en er start geen werk in.',
    'is not opened here: {reason}.': 'wordt hier niet geopend: {reason}.',
    'is not opened: the project is archived.': 'wordt niet geopend: het project is gearchiveerd.',
    'Nothing written about this project yet. The squad reads it first in a conversation about this project.': 'Er is nog niets over dit project geschreven. Het team leest dit eerst in een gesprek over dit project.',
    'Showing the newest {limit} of {total} notes.': 'De nieuwste {limit} van {total} notities worden getoond.',
    'Reading the project…': 'Het project wordt gelezen…',
    'the file could not be read': 'het bestand kon niet worden gelezen',
    'Nudge': 'Aansporen',
    'Park it': 'Parkeren',
    'It’s fine': 'Het is goed',
    'Reject': 'Weigeren',
    'Request changes': 'Wijzigingen vragen',
    'Discard': 'Weggooien',
    'Park': 'Parkeren',
    'Undo': 'Ongedaan maken',
    'Exact payload and hash': 'Exacte inhoud en hash',
    'Payload hash {hash}': 'Hash van de inhoud {hash}',
    'Discard: {agent} won\'t act on it. Anything typed above goes with it as the reason.': 'Weggooien: {agent} gaat er niets mee doen. Wat je hierboven typt gaat mee als reden.',
    'Can\'t discard: {n} missions are waiting on this answer. Close it as done, or park it.': 'Weggooien kan niet: {n} missie wacht op dit antwoord. Sluit het als klaar, of parkeer het. || Weggooien kan niet: {n} missies wachten op dit antwoord. Sluit het als klaar, of parkeer het.',
    'Parking': 'Parkeren',
    'Discarding': 'Wordt weggegooid',
    'Rejecting': 'Weigeren',
    'Sending': 'Versturen',
    '{verb} in {seconds} s': '{verb} over {seconds} s',
    'Board': 'Bord',
    'Group by label': 'Groeperen op label',
    '{n} tickets hidden by the label filter.': '{n} ticket verborgen door het labelfilter. || {n} tickets verborgen door het labelfilter.',
    'Stuck missions are not filtered.': 'Vastzittende missies worden niet gefilterd.',
    'The decision queue could not be read: {error}': 'De wachtrij met beslissingen kon niet worden gelezen: {error}',
    'The needs-you lane could not be read: {error}': 'De rij met vragen die op jou wachten kon niet worden gelezen: {error}',
    'Reading the file': 'Het bestand wordt gelezen',
    'The file could not be read: {error}': 'Het bestand kon niet worden gelezen: {error}',
    'The value it is waiting for': 'De waarde waarop het wacht',
    'Console status': 'Status van de console',
    'Pending approvals': 'Openstaande goedkeuringen',
    'Approved, blocked': 'Goedgekeurd, geblokkeerd',
    'Waiting for your yes or no': 'Wacht op jouw ja of nee',
    'Approved, but nothing here can carry them out yet': 'Goedgekeurd, maar hier kan nog niets ze uitvoeren',
    'Cron': 'Cron',
    '{n} active': '{n} actief',
    'No jobs': 'Geen taken',
    'Hermes reported no cron jobs for any profile.': 'Hermes meldde geen cron-taken voor enig profiel.',
    'Unavailable': 'Niet beschikbaar',
    'Hermes did not return cron data.': 'Hermes gaf geen cron-gegevens terug.',
    '{n} of {total} failing': '{n} van {total} mislukt',
    'None failing. {paused} paused.': 'Niets mislukt. {paused} gepauzeerd.',
    'Calendar': 'Agenda',
    'Open tasks': 'Open taken',
    '{who} could not be read for: {labels} ({reason})': '{who} kon niet worden gelezen voor: {labels} ({reason})',
    'the read did not report this source': 'de uitlezing meldde deze bron niet',
    'the read reported no reason': 'de uitlezing meldde geen reden',
    'the provider': 'de aanbieder',
    '{n} open tasks from {who}, in the order the provider returns them.': '{n} open taak van {who}, in de volgorde waarin de aanbieder ze teruggeeft. || {n} open taken van {who}, in de volgorde waarin de aanbieder ze teruggeeft.',
    'Native Cron': 'Native Cron',
    'Unavailable: {detail}': 'Niet beschikbaar: {detail}',
    'All projects': 'Alle projecten',
    'Archived': 'Gearchiveerd',
    'Archived missions': 'Gearchiveerde missies',
    'Chat about it': 'Erover chatten',
    'Delete forever': 'Voorgoed verwijderen',
    'Details': 'Details',
    'Missions taken off the board. They keep their history; restore one to put it back on the board.': 'Missies die van het bord zijn gehaald. Ze houden hun geschiedenis; herstel er een om ze terug op het bord te zetten.',
    'Missions you deleted. Restore one to put it back on the board, or delete it forever.': 'Missies die je hebt verwijderd. Herstel er een om ze terug op het bord te zetten, of verwijder ze voorgoed.',
    'Missions you watch. A change on one is a row in the bell.': 'Missies die je volgt. Een wijziging is een regel in de bel.',
    'New note': 'Nieuwe notitie',
    'No archived missions.': 'Geen gearchiveerde missies.',
    'No other notes yet. Press New note to write one; it is saved as a file in the project\'s folder.': 'Nog geen andere notities. Druk op Nieuwe notitie om er een te schrijven; ze wordt als bestand in de projectmap bewaard.',
    'No project': 'Geen project',
    'Project': 'Project',
    'Reading Trash': 'De prullenbak wordt gelezen',
    'Reading the watched missions': 'De gevolgde missies worden gelezen',
    'Restore': 'Herstellen',
    'Stop watching': 'Niet meer volgen',
    'The description already has the five parts.': 'De beschrijving heeft de vijf onderdelen al.',
    'The description has no room left for the template.': 'In de beschrijving is geen ruimte meer voor het sjabloon.',
    'Title': 'Titel',
    'Trash': 'Prullenbak',
    'Trash is empty.': 'De prullenbak is leeg.',
    'Use the brief template': 'Briefingsjabloon gebruiken',
    'Watch': 'In de gaten houden',
    'Watching': 'Gevolgd',
    'You are not watching a mission.': 'Je volgt geen missie.',
    'deleted {when}': 'verwijderd {when}',
    'not read': 'niet gelezen',
    'Chat': 'Chat',
    'Gateway running': 'Gateway draait',
    'Gateway stopped': 'Gateway gestopt',
    'Model': 'Model',
    'New mission for {name}': 'Nieuwe missie voor {name}',
    'Not reported by Hermes': 'Niet gemeld door Hermes',
    'Open agent view': 'Agentweergave openen',
    'Open recent session': 'Recente sessie openen',
    'Reports to': 'Rapporteert aan',
    '{model} via {provider}': '{model} via {provider}'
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
    'Discarded': 'Écarté',
    'Notes': 'Notes',
    'Files': 'Fichiers',
    'Conversations': 'Conversations',
    'Open board': 'Ouvrir le tableau',
    'primary': 'principal',
    'No folder yet.': 'Pas encore de dossier.',
    'Show more': 'Voir plus',
    'Untitled conversation': 'Conversation sans titre',
    'The board': 'Le tableau',
    'No board is linked to this project.': 'Aucun tableau n’est lié à ce projet.',
    'Added by hand': 'Ajoutée à la main',
    'No conversation in this project yet.': 'Pas encore de conversation dans ce projet.',
    'Reading the folder…': 'Lecture du dossier…',
    'Reading the note…': 'Lecture de la note…',
    'Reading the file…': 'Lecture du fichier…',
    'No notes are read for this project.': 'Aucune note n’est lue pour ce projet.',
    'This folder is empty.': 'Ce dossier est vide.',
    'This folder holds {total} entries; the first {limit} are listed.': 'Ce dossier contient {total} éléments ; les {limit} premiers sont listés.',
    'The folder could not be read: {why}': 'Le dossier n’a pas pu être lu : {why}',
    'The note could not be read: {why}': 'La note n’a pas pu être lue : {why}',
    'The notes could not be read: {why}': 'Les notes n’ont pas pu être lues : {why}',
    'Open the folder {name}': 'Ouvrir le dossier {name}',
    'Open the file {name}': 'Ouvrir le fichier {name}',
    'Open the note {title}': 'Ouvrir la note {title}',
    'This project is archived: its notes and folders are kept, and no work starts in it.': 'Ce projet est archivé : ses notes et ses dossiers sont conservés, et aucun travail n’y démarre.',
    'is not opened here: {reason}.': 'n’est pas ouvert ici : {reason}.',
    'is not opened: the project is archived.': 'n’est pas ouvert : le projet est archivé.',
    'Nothing written about this project yet. The squad reads it first in a conversation about this project.': 'Rien n’est encore écrit sur ce projet. L’équipe le lit en premier dans une conversation à son sujet.',
    'Showing the newest {limit} of {total} notes.': 'Affichage des {limit} notes les plus récentes sur {total}.',
    'Reading the project…': 'Lecture du projet…',
    'the file could not be read': 'le fichier n’a pas pu être lu',
    'Nudge': 'Relancer',
    'Park it': 'La mettre en attente',
    'It’s fine': 'Tout va bien',
    'Reject': 'Refuser',
    'Request changes': 'Demander des modifications',
    'Discard': 'Écarter',
    'Park': 'Mettre en attente',
    'Undo': 'Annuler',
    'Exact payload and hash': 'Contenu exact et hash',
    'Payload hash {hash}': 'Hash du contenu {hash}',
    'Discard: {agent} won\'t act on it. Anything typed above goes with it as the reason.': 'Écarter : {agent} n’y donnera pas suite. Ce que vous avez saisi ci-dessus l’accompagne comme motif.',
    'Can\'t discard: {n} missions are waiting on this answer. Close it as done, or park it.': 'Impossible d’écarter : {n} mission attend cette réponse. Clôturez comme terminé, ou mettez en attente. || Impossible d’écarter : {n} missions attendent cette réponse. Clôturez comme terminé, ou mettez en attente.',
    'Parking': 'Mise en attente',
    'Discarding': 'Mise à l’écart',
    'Rejecting': 'Refus',
    'Sending': 'Envoi',
    '{verb} in {seconds} s': '{verb} dans {seconds} s',
    'Board': 'Tableau',
    'Group by label': 'Grouper par étiquette',
    '{n} tickets hidden by the label filter.': '{n} ticket masqué par le filtre d’étiquette. || {n} tickets masqués par le filtre d’étiquette.',
    'Stuck missions are not filtered.': 'Les missions bloquées ne sont pas filtrées.',
    'The decision queue could not be read: {error}': 'La file des décisions n’a pas pu être lue : {error}',
    'The needs-you lane could not be read: {error}': 'La file des demandes qui vous attendent n’a pas pu être lue : {error}',
    'Reading the file': 'Lecture du fichier',
    'The file could not be read: {error}': 'Le fichier n’a pas pu être lu : {error}',
    'The value it is waiting for': 'La valeur qu’elle attend',
    'Console status': 'État de la console',
    'Pending approvals': 'Approbations en attente',
    'Approved, blocked': 'Approuvé, bloqué',
    'Waiting for your yes or no': 'En attente de votre oui ou non',
    'Approved, but nothing here can carry them out yet': 'Approuvé, mais rien ici ne peut encore les exécuter',
    'Cron': 'Cron',
    '{n} active': '{n} actives',
    'No jobs': 'Aucune tâche',
    'Hermes reported no cron jobs for any profile.': 'Hermes n’a signalé aucune tâche cron pour aucun profil.',
    'Unavailable': 'Indisponible',
    'Hermes did not return cron data.': 'Hermes n’a renvoyé aucune donnée cron.',
    '{n} of {total} failing': '{n} sur {total} en échec',
    'None failing. {paused} paused.': 'Aucun échec. {paused} en pause.',
    'Calendar': 'Agenda',
    'Open tasks': 'Tâches ouvertes',
    '{who} could not be read for: {labels} ({reason})': '{who} n’a pas pu être lu pour : {labels} ({reason})',
    'the read did not report this source': 'la lecture n’a pas signalé cette source',
    'the read reported no reason': 'la lecture n’a signalé aucun motif',
    'the provider': 'le fournisseur',
    '{n} open tasks from {who}, in the order the provider returns them.': '{n} tâche ouverte de {who}, dans l’ordre où le fournisseur les renvoie. || {n} tâches ouvertes de {who}, dans l’ordre où le fournisseur les renvoie.',
    'Native Cron': 'Cron natif',
    'Unavailable: {detail}': 'Indisponible : {detail}',
    'All projects': 'Tous les projets',
    'Archived': 'Archivée',
    'Archived missions': 'Missions archivées',
    'Chat about it': 'En discuter',
    'Delete forever': 'Supprimer définitivement',
    'Details': 'Détails',
    'Missions taken off the board. They keep their history; restore one to put it back on the board.': 'Missions retirées du tableau. Elles gardent leur historique ; restaurez-en une pour la remettre sur le tableau.',
    'Missions you deleted. Restore one to put it back on the board, or delete it forever.': 'Missions que vous avez supprimées. Restaurez-en une pour la remettre sur le tableau, ou supprimez-la définitivement.',
    'Missions you watch. A change on one is a row in the bell.': 'Missions que vous suivez. Un changement apparaît dans la cloche.',
    'New note': 'Nouvelle note',
    'No archived missions.': 'Aucune mission archivée.',
    'No other notes yet. Press New note to write one; it is saved as a file in the project\'s folder.': 'Pas encore d’autres notes. Appuyez sur Nouvelle note pour en écrire une ; elle est enregistrée comme fichier dans le dossier du projet.',
    'No project': 'Aucun projet',
    'Project': 'Projet',
    'Reading Trash': 'Lecture de la corbeille',
    'Reading the watched missions': 'Lecture des missions suivies',
    'Restore': 'Restaurer',
    'Stop watching': 'Ne plus suivre',
    'The description already has the five parts.': 'La description contient déjà les cinq parties.',
    'The description has no room left for the template.': 'Il n’y a plus de place dans la description pour le modèle.',
    'Title': 'Titre',
    'Trash': 'Corbeille',
    'Trash is empty.': 'La corbeille est vide.',
    'Use the brief template': 'Utiliser le modèle de brief',
    'Watch': 'À surveiller',
    'Watching': 'Suivie',
    'You are not watching a mission.': 'Vous ne suivez aucune mission.',
    'deleted {when}': 'supprimée {when}',
    'not read': 'non lu',
    'Chat': 'Discuter',
    'Gateway running': 'Passerelle en marche',
    'Gateway stopped': 'Passerelle arrêtée',
    'Model': 'Modèle',
    'New mission for {name}': 'Nouvelle mission pour {name}',
    'Not reported by Hermes': 'Non signalé par Hermes',
    'Open agent view': 'Ouvrir la vue de l’agent',
    'Open recent session': 'Ouvrir la session récente',
    'Reports to': 'Rattaché à',
    '{model} via {provider}': '{model} via {provider}'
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
    // parity-tickets: what the native Reject, Discard, Park and the payload disclosure need (the server's own fields, never made up here).
    blocked: a.source === 'blocked_task',
    pid: text(a.proposal_id).slice(0, 200),
    hash: /^[0-9a-f]{64}$/.test(text(a.payload_hash)) ? text(a.payload_hash) : '',
    canon: cut(text(a.canonical_payload), 20000),
    kids: Number.isInteger(a.open_children_count) && a.open_children_count > 0 ? a.open_children_count : 0,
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
  // parity-tickets: the ask id and which of the three answers the server offers, each with its own reason when it does not.
  ask: text(k.ask_id).slice(0, 400),
  acts: actsOf(k.actions),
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

  const [pr, pt, pm, pa] = [rosterOnce(key[2], 'squad'), get('/threads'), get('/me'), get('/ticket-notify/status')].map(settle)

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
  // One rule for the state words (squadStateOf, parity-squad block): a stopped gateway is said so, never "Working".
  const state = p => squadStateOf(live(p), p.gateway)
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
    paused: !s.e && isObj(s.v) && typeof s.v.dispatch_paused === 'boolean' ? s.v.dispatch_paused : null,
    // parity-tickets: the two counts of Console status, as the console counted them.
    pending: !s.e && isObj(s.v) && Number.isInteger(s.v.pending_approvals) ? s.v.pending_approvals : null,
    approved: !s.e && isObj(s.v) && Number.isInteger(s.v.approved_awaiting_executor) ? s.v.approved_awaiting_executor : null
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
  let tasks = null
  const whoOf = e => text(isObj(e) && isObj(e.provider) ? e.provider.name : '').slice(0, 60)

  for (const id of ['calendar', 'action_item']) {
    const e = sources.find(x => x.source === id)

    if (!e || e.status !== 'read' || a.available === false) {
      gaps.push({ label: text(e && e.label) || (id === 'calendar' ? 'Calendar' : 'Open tasks'), reason: text(a.available === false ? a.reason : '') || text(e && e.reason) || (e ? 'the read reported no reason' : 'the read did not report this source'), who: whoOf(e) })
      continue
    }

    const list = Array.isArray(e.rows) ? e.rows : []
    const c = isObj(e.counts) ? e.counts : {}

    skipped += num(c.unreadable_events) + num(c.outside_day) + num(c.unreadable_items)
    holds += Math.max(num(e.total), list.length)

    if (id === 'action_item') tasks = { who: whoOf(e), total: Math.max(num(e.total), list.length) }

    for (const r of list.slice(0, 12)) {
      if (isObj(r) && text(r.title)) rows.push({ id, clock: id === 'calendar' ? text(r.time) : text(r.due_short), title: cut(text(r.title).trim(), MAX_TITLE), meta: cut(text(r.meta).trim(), 120), state: r.due_state === 'past' ? 'past' : r.due_state === 'today' ? 'today' : '' })
    }
  }

  // The calendar by its own clock, then the tasks in the order the provider returns them (the console's, home.js).
  const at = rows.map((r, i) => [r, i])

  at.sort(([x, i], [y, j]) => (x.id === y.id ? (x.id === 'calendar' ? (x.clock < y.clock ? -1 : x.clock > y.clock ? 1 : 0) : 0) || i - j : x.id === 'calendar' ? -1 : 1))
  rows.splice(0, rows.length, ...at.map(([r]) => r))

  return { rows: rows.slice(0, 12), gaps, tasks, skipped, more: Math.max(0, holds - Math.min(rows.length, 12)), url: safeUrl(text(a.app_url)) }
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
// On a touch screen (a coarse pointer) every button is at least 2.75rem tall, as the console's own are: the smaller sizes below are for a mouse. Read once, when the page loads.
const TOUCH = typeof window === 'object' && window !== null && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches === true
const tapMin = rem => (TOUCH ? '2.75rem' : rem)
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
const busy = () => Boolean(ANS.flow && (ANS.flow.stage === 'hold' || ANS.flow.stage === 'sending')) || ptActive()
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
  ptDrop()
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
  ptLeave()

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
const small = { ...line, padding: '0.375rem 0.75rem', minHeight: tapMin('0'), cursor: 'pointer' }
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
const button = { ...line, borderRadius: '0.5rem', minHeight: tapMin('2rem'), padding: '0 0.8rem', fontSize: '0.8rem', fontWeight: 500, cursor: 'pointer', background: CARD, color: PRIMARY }
const linkBtn = { background: 'none', border: 0, minHeight: tapMin('2rem'), padding: '0 0.25rem', fontSize: '0.78rem', fontWeight: 600, color: T3, cursor: 'pointer', whiteSpace: 'nowrap' }
const btn = (label, onClick, key, style = button) => (onClick ? h('button', { key, type: 'button', style, ...ring, onClick }, label) : null)

// ----------------------------------------------------------------------------------------------------------------------------------------------------------
// What the page remembers while it is open (in memory only, like the answer flow): what is unfolded, the briefings read, the filters. A redraw by data never
// drops it; leaving the page or switching the person or connection does.
const UI = { open: new Set(), shut: new Set(), brief: new Map(), labels: new Set(), aging: false, group: false, show: SHOW }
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
  UI.group = false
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
  let from = 0

  // parity-tickets: a path the text names is one piece (shortened to ~, a text file opens here), never cut at its file name.
  for (const m of line.matchAll(OUT)) {
    const p = m[0].replace(/[.,;:!?]+$/, '')

    out.push(...spans1(line.slice(from, m.index), `${k}a${out.length}`), h(PathLink, { key: `${k}p${out.length}`, p }))
    from = m.index + p.length
  }

  return from ? [...out, ...spans1(line.slice(from), `${k}z`)] : spans1(line, k)
}
const spans1 = (line, k) => {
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
const OUT_HEAD = String.raw`(?:~|\/(?:Users|home)\/[A-Za-z0-9._-]+)\/(?:output|\.hermes\/(?:kanban\/(?:boards\/[A-Za-z0-9][A-Za-z0-9_-]*\/)?(?:workspaces|attachments\/t_[0-9a-f]{4,32})|profiles\/[A-Za-z0-9][A-Za-z0-9_-]*\/workspace))\/`
const OUT_EXT = 'md|txt|json|csv|diff|patch|log|jsonl|py|js|ts|sh|html|ya?ml|toml|sql|xml|pdf|png|jpe?g|webp|gif'
const OUT_WORD = String.raw`[^\s`+"`'\"<>()[\\]{}|*]+"
// A word that ends in , ; : or holds the start of another path is where this path ends (never joined across).
const OUT_NEXT = String.raw`(?:~\/|\/Users\/|\/home\/)`
const OUT_STOP = String.raw`(?![^\s]*(?:[,;:](?:\s|$)|${OUT_NEXT}))`
const OUT_STOP_LAST = String.raw`(?![^\s]*${OUT_NEXT})`
// A path is one word, except where its spaces are plain to see: between quotes, or up to a known file ending (at most three extra words, none of them a file name of its own
// or a small joining word), so "~/output/final report.md" is one file and "~/output/a.md and b.md" is the first one only.
const OUT = new RegExp(
  String.raw`(?<=["'`+"`"+String.raw`])${OUT_HEAD}[^"'`+"`"+String.raw`<>|*\n]{1,300}(?=["'`+"`"+String.raw`])` +
  `|${OUT_HEAD}(?:(?!(?:and|then|or|to|in|at|the|a|is|for|with|but|on|it|from|into|open|see|now|next)\\b)(?![^\\s]*\\.(?:${OUT_EXT})\\b)${OUT_STOP}${OUT_WORD} ){1,3}?${OUT_STOP_LAST}${OUT_WORD}\\.(?:${OUT_EXT})(?![\\w-])` +
  `|${OUT_HEAD}${OUT_WORD.replace('+', '{1,300}')}`,
  'gi'
)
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

      const base = root[1] === 'output' ? root[0] : root[4] ? w("{name}'s workspace", { name: cap1(root[4]) }) : root[2] === 'workspaces' ? w(root[3] === task ? "This mission's workspace" : "Another mission's workspace") : w(root[3] === task ? 'Attached to this mission' : 'Attached to another mission')

      found.set(p, { name: rest[rest.length - 1], head: base, tail: rest.slice(0, -1), out: root[1] === 'output', path: p })
    }
  }

  return [...found.values()]
}
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1)
function Files({ list, w }) {
  useHomeDir()

  return list.length
    ? h('div', { style: flex('0.35rem') },
        h('p', { style: microLabel }, w('Files it names')),
        ...list.map(f => h('div', { key: f.path, title: shortHome(f.path), style: { ...line, background: CARD, padding: '0.35rem 0.75rem', display: 'grid', gap: '0.1rem' } },
          readable(shortHome(f.path)) ? h(PathLink, { p: f.path, label: f.name }) : h('span', { dir: 'auto', style: { ...wrap, fontFamily: MONO, fontSize: '0.78rem', fontWeight: 500 } }, f.name),
          h('span', { dir: 'auto', style: { ...wrap, fontSize: '0.72rem', color: T3 } }, [f.out ? shortHome(f.head) : f.head, ...f.tail].join(' › ')))))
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
const answering = () => Boolean(ANS.flow && ANS.flow.stage !== 'result') || ptActive()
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
  const pk = useGate()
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
    c.fact || c.pick ? h(AnswerBox, { key: c.fact || c.pick, askId: c.fact || c.pick, ticketId: row.key, agent: name, title: row.title, full: c.full, cutOff: chars(c.said).length > 700, lab: c.q ? w('Your answer to the question, in your own words') : /^[A-Z][0-9]{1,2}:/.test(draftOf(c.fact || c.pick)) ? w('The value it is waiting for') : w('Or answer in your own words'), hint: w("Sent to the agent's own thread, as written, before the task leaves blocked."), ph: w('In your own words. It reaches the agent unedited.'), go: here, t })
      : null,
    c.like && !c.fact && !c.pick ? h('p', { style: { ...muted, margin: 0, fontSize: '0.8125rem' } }, t.ansNeeds) : null,
    c.proposal ? h(ApprovalActions, { c, row, t, w, here, pk: pk.data }) : c.blocked && !c.triage ? h(AskActions, { c, row, t, w, name }) : null,
    h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem 0.5rem' } },
      c.proposal ? null : btn(approval ? t.approveHere : w('Open in Mission Control'), here, 'open'),
      canChat() && row.who ? h('button', { key: 'chat', type: 'button', disabled: answering(), title: answering() ? t.discussBusy : undefined, 'aria-label': answering() ? `${w('Discuss with {name}', { name })}: ${t.discussBusy}` : undefined, style: { ...linkBtn, ...(answering() ? { opacity: 0.5, cursor: 'not-allowed' } : null) }, ...ring, onClick: () => discuss(row.who, row.title, c.said || row.title, t.quotedFrom, here) }, w('Discuss with {name}', { name })) : null,
      mission ? btn(w('View mission →'), goTo(mission), 'view', linkBtn) : null,
      null),
    c.proposal ? null : handoff(approval ? (asks(pk.data, c.action) ? t.ptKeyApprove : t.ptBrowser) : c.fact || c.pick ? t.ptBrowser : asks(pk.data, 'resume') ? t.ptKeyAnswer : t.ptBrowser, !c.proposal && (approval ? asks(pk.data, c.action) : !(c.fact || c.pick) && asks(pk.data, 'resume')), 'h'))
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
  useAnswerFlow()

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
        h('div', { style: { ...muted, fontSize: '0.78rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' } }, w('Asked by the console'), mission ? btn(w('View the mission'), goTo(mission), 'view', { ...linkBtn, minHeight: tapMin('0'), padding: 0, fontSize: '0.75rem', color: PRIMARY, textDecoration: 'underline' }) : null))),
    c.q ? h('div', { dir: 'auto', style: { ...wrap, fontWeight: 600, fontSize: '0.95rem' } }, c.q) : null,
    h('div', { dir: 'auto', style: { ...muted, ...wrap, fontSize: '0.8rem' } }, said),
    h(StuckActions, { row, c, t, w }),
    h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem 0.5rem' } }, btn(w('Open in Mission Control'), here, 'open')),
    handoff(t.ptBrowser, false, 'h'))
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
const keeps = r => !UI.labels.size || (r.card.labels && r.card.labels.length ? r.card.labels.some(x => UI.labels.has(x)) : UI.labels.has(''))
const narrow = (rows, labelled) => rows.filter(r => (!labelled || keeps(r)) && (!UI.aging || r.card.aging))
const toggle = (set, k) => redo(() => (set.delete(k) || set.add(k)))
// The labels row (only where this Hermes offers labels) and the Aging chip; both filter this page's list and read nothing.
function Filters({ rows, stuck, w }) {
  useAnswerFlow()

  const offered = rows.some(r => r.card.labels)
  const count = new Map()

  for (const r of rows) for (const x of r.card.labels && r.card.labels.length ? r.card.labels : ['']) count.set(x, (count.get(x) || 0) + 1)

  const names = [...count.keys()].sort((a, b) => (a === '' ? 1 : b === '' ? -1 : count.get(b) - count.get(a) || (a < b ? -1 : 1)))
  const aging = narrow(rows, true).filter(r => r.card.aging).length + stuck.filter(r => r.card.aging).length
  const chipOf = on => ({ ...button, minHeight: tapMin('2.1rem'), borderRadius: '10px', fontWeight: 600, ...(on ? { background: 'var(--ui-bg-secondary)', borderColor: 'var(--ui-stroke-primary)' } : null) })

  return offered || aging || UI.aging
    ? h('div', { role: 'group', 'aria-label': w('Filter by label'), style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' } },
        offered ? h('span', { style: microLabel }, w('Labels')) : null,
        offered ? (UI.open.has('labels') ? names : names.filter((x, i) => i < LABELS_SHOW || UI.labels.has(x))).map(x => h('button', { key: x, type: 'button', 'aria-pressed': UI.labels.has(x) ? 'true' : 'false', style: chipOf(UI.labels.has(x)), ...ring, onClick: toggle(UI.labels, x) }, x === '' ? w('No label') : x, h('span', { style: { ...muted, fontSize: '0.72rem', marginInlineStart: '0.35rem' } }, count.get(x)))) : null,
        offered && names.length > LABELS_SHOW ? btn(UI.open.has('labels') ? w('Show less') : w('Show all {n}', { n: names.length }), () => flip('labels'), 'allLabels', linkBtn) : null,
        offered && UI.labels.size ? btn(w('Clear'), redo(() => UI.labels.clear()), 'clear', linkBtn) : null,
        offered ? h('button', { key: 'group', type: 'button', 'aria-pressed': UI.group ? 'true' : 'false', style: chipOf(UI.group), ...ring, onClick: redo(() => { UI.group = !UI.group }) }, w('Group by label')) : null,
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

  // A held Park, Discard or Reject is cancelled when its ask is no longer in the list; the hold is also drawn here, at the top, with its Undo.
  useEffect(() => {
    if (ptWhole(tk)) ptWatch(key => tr.some(r => r.card.asks.some(a => a.id === key)) || sr.some(r => r.key === key))
  })
  body.push(h(HoldLine, { key: 'hold', t, w }))

  // Every state says at least one sentence: loading, failed, refused, partial or all clear.
  if (tickets.isError && !tk) body.push(banner('tixError', w('The decision queue could not be read: {error}', { error: causeOf(t, tickets.error) })))
  else if (!tk) body.push(h('p', { key: 'loading', role: 'status', style: muted }, w('Reading the decision queue')))
  else if (!tk.owner) note('ownerTix')
  else if (!nT && !nS && tStale) tickets.isError ? body.push(banner('tixError', w('The decision queue could not be read: {error}', { error: causeOf(t, tickets.error) }))) : note('tixPartial')

  // A send that ended after its card was gone (answered elsewhere, or the list moved on) still says how it ended, once.
  const lost = ANS.last && !tr.some(r => r.card && r.card.asks.some(a => (a.fact || a.pick) === ANS.last.askId)) ? ANS.last : null

  if (lost) lost.seen = true
  if (lost) body.push(h('p', { key: 'last', role: 'status', style: bold }, (lost.kind === 'ok' ? t.ansLastOk : lost.kind === 'unsure' ? t.ansLastUnsure : t.ansLastNo)(lost.title || t.untitled)))

  // parity-tickets: a press (Park, Discard, Reject, Nudge, It's fine) that ended after its card was gone still says how it ended.
  const gone = PT.flow && PT.flow.stage === 'result' && !tr.some(r => r.card.asks.some(a => a.id === PT.flow.key)) && !sr.some(r => r.key === PT.flow.key) ? PT.flow : null

  if (gone) body.push(h('div', { key: 'ptlast', role: 'status', style: flex('0.2rem') }, h('p', { style: gone.kind === 'ok' ? bold : warn }, gone.kind === 'ok' ? (gone.verb === 'nudge' && gone.said ? gone.said : t.ptDone[gone.verb]) : t[{ fail: 'ptFail', unsure: 'ptUnsure', limit: 'ptLimit', refused: 'ptRefused' }[gone.kind]]), gone.kind === 'ok' || gone.kind === 'unsure' || gone.kind === 'limit' ? null : h('p', { dir: 'auto', style: { ...muted, ...wrap, margin: 0, fontSize: '0.78rem' } }, causeOf(t, gone.cause))))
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

  // parity-tickets: how many the label filter hides (and that it never touches the stuck missions), and the list under one heading per label.
  const hidden = UI.labels.size ? tr.filter(r => !keeps(r)).length : 0
  const card = r => h(Card, { key: r.key, row: r, t, w, project: tk.projects && tk.projects.get(r.card.board), color: tk.colors && tk.colors.get(r.card.board), face: face(r), label: name(r), base })

  if (ok(tk) && UI.labels.size) body.push(h('p', { key: 'hid', role: 'status', style: { ...muted, margin: 0, fontSize: '0.84rem' } }, [hidden ? w('{n} tickets hidden by the label filter.', { n: hidden }, '{n} ticket hidden by the label filter.') : '', w('Stuck missions are not filtered.')].filter(Boolean).join(' ')))

  if (shown.length && UI.group && tr.some(r => r.card.labels)) {
    groupsOfRows(shown, tr).forEach((g, i) => body.push(h('section', { key: `g${i}`, 'aria-label': g.name || w('No label'), style: flex('0.6rem') },
      h('h2', { style: { margin: 0, fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'baseline', gap: '0.5rem' } }, g.name || w('No label'), h('span', { style: { ...muted, fontSize: '0.8rem', fontWeight: 500 } }, g.rows.length)),
      h('ul', { style: flex('0.75rem', { margin: 0, padding: 0 }) }, g.rows.map(card)))))
    rows.length > shown.length && body.push(btn(w('Show all {n}', { n: rows.length }), redo(() => { UI.show = Infinity }), 'show', { ...button, alignSelf: 'flex-start' }))
  } else if (shown.length) {
    body.push(h('ul', { key: 'tl', style: flex('0.75rem', { margin: 0, padding: 0 }) }, shown.map(card)))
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

  // The same guard as the list's: a held press whose ask left this ticket is cancelled, and a live hold is drawn at the top.
  useEffect(() => {
    if (ptWhole(tk)) ptWatch(key => Boolean(row) && (row.key === key || row.card.asks.some(a => a.id === key)))
  })
  body.push(h(HoldLine, { key: 'hold', t, w }))

  if (tickets.isError && !tk) body.push(banner('e', w('The decision queue could not be read: {error}', { error: causeOf(t, tickets.error) })))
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

// >>> pixel-office (M599): the Agents overview, the console's pixel office in the app, READ ONLY. Every call is a GET through `get`.
// A room per project, a character per agent (at a desk while working, a hand up while waiting on you), day and night from this computer's clock, drawn by
// Habblaud's engine (the generated `habblaud-engine` block at the end of this file) on a canvas. Under it one card per agent says the same in words, so the page
// is complete when the canvas cannot be drawn. A character or a card opens the agent in Mission Control; nothing here writes.
const OFFICE_EVERY = 30000 // the roster reads every board: every 30 seconds while the page is open and the window is visible
const OFFICE_HOME = 'home:team'
const MAX_ROOMS = 60

const officeHash = s => {
  let v = 0x811c9dc5

  for (let i = 0; i < s.length; i++) {
    v ^= s.charCodeAt(i)
    v = Math.imul(v, 0x01000193)
  }

  return v >>> 0
}

// GET /roster (who is on what), /kanban/boards (a room per project), the pictures and the console address. A 403 is owner only, a 401 drops what was shown,
// a roster that is not a list throws: it is never "no agents".
async function officeRead(scope) {
  const ask = p => (typeof p === 'string' ? get(p) : p).then(v => ({ v }), e => ({ e }))
  const [rs, bs, cr, ad, md] = await Promise.all([ask(rosterOnce(scope, 'office')), ask('/kanban/boards'), crew().catch(() => ({ looks: new Map(), faces: FACES })), addr(), modelsRead()])
  const fc = cr.faces

  if (rs.e) {
    const code = statusOf(rs.e)

    if (code === 403 || code === 401) return code === 403 ? { owner: false } : { owner: true, signedOut: true }

    throw rs.e
  }

  if (!isObj(rs.v) || !Array.isArray(rs.v.profiles)) throw new Error('the office roster is not a list')

  const names = new Set()
  const all = []

  for (const p of rs.v.profiles) {
    if (isObj(p) && typeof p.name === 'string' && p.name && !names.has(p.name)) {
      names.add(p.name)
      all.push(p)
    }
  }

  const live = p => (isObj(p.live) ? p.live : {})
  const people = all.slice(0, MAX_PEOPLE).map(p => {
    const l = live(p)
    const task = isObj(l.task) ? l.task : null
    const work = isObj(p.open_work) && p.open_work.available !== false && typeof p.open_work.count === 'number' ? p.open_work.count : null
    const state = squadStateOf(l, p.gateway)
    const look = cr.looks.get(p.name) || {}

    return {
      key: p.name,
      who: officeLabel(look.label, p.display_name, p.name),
      full: text(p.display_name).slice(0, MAX_LABEL),
      role: look.role || '',
      lead: p.is_default === true,
      gw: gatewayWord(p.gateway), // agent-cards (M607)
      model: md ? md.get(p.name) || {} : null, // null: the host's list was not read, so no Model line
      sess: sessionOf(p.last_activity),
      last: state === 'none' ? lastOf(p.last_activity) : null,
      state,
      title: (state === 'none' || state === 'unknown' ? '' : text(task && task.title) || text(l.line)).slice(0, MAX_TITLE),
      board: text(isObj(task && task.board) ? task.board.slug : '').slice(0, 100),
      taskId: text(task && task.id).slice(0, 100),
      open: work
    }
  })
  const rooms = []
  const slugs = new Set()
  const byBoard = Object.create(null) // a board slug like `constructor` or `__proto__` is a name, never a property of Object

  for (const b of !bs.e && isObj(bs.v) && Array.isArray(bs.v.boards) ? bs.v.boards : []) {
    const pr = isObj(b) && isObj(b.project) ? b.project : null

    if (!pr || typeof pr.slug !== 'string' || !pr.slug || pr.archived === true) continue
    if (!slugs.has(pr.slug) && rooms.length < MAX_ROOMS) {
      slugs.add(pr.slug)
      rooms.push({ slug: pr.slug, name: (text(pr.name) || pr.slug).slice(0, MAX_LABEL) })
    }
    if (typeof b.slug === 'string' && slugs.has(pr.slug)) byBoard[b.slug] = pr.slug
  }

  const boards = rs.v.complete === false || people.some(p => p.state === 'unknown')
  // M610: the lead is read from the whole roster, not the shown 40: exactly one is_default agent is the lead; two or none and no lead is claimed.
  const defaults = all.filter(p => isObj(p) && p.is_default === true)
  const lead = defaults.length === 1 ? { key: defaults[0].name, who: officeLabel((cr.looks.get(defaults[0].name) || {}).label, defaults[0].display_name, defaults[0].name) } : null

  for (const q of people) q.lead = Boolean(lead) && q.key === lead.key // the badge follows the same rule

  return { owner: true, people, lead, more: all.length - people.length, rooms, byBoard, boards, roomsRead: !bs.e, faces: fc, url: ad, at: Date.now() / 1000 }
}

// The snapshot Habblaud's office draws, as the console builds it: a room for the team and one per project, a character per agent in the room of the project its
// card's board belongs to. `since` keeps when each agent entered the state it is in, so a redraw does not restart it. Server text is only ever a string here.
function officeSnapshot(d, since, now, words) {
  const rooms = [{ id: OFFICE_HOME, name: words.home, path: '', slot: 0, seed: officeHash('team'), createdAt: 0 }]

  d.rooms.forEach((r, i) => rooms.push({ id: `project:${r.slug}`, name: r.name, path: '', slot: i + 1, seed: officeHash(r.slug), createdAt: 0 }))

  const agents = d.people.map(p => {
    const status = p.state === 'working' ? 'working' : p.state === 'waiting' ? 'waiting' : 'idle'
    const kept = since[p.key]

    if (!kept || kept.status !== status) since[p.key] = { status, at: now }

    const began = since[p.key].at
    const seed = officeHash(p.key)
    const room = d.byBoard[p.board] ? `project:${d.byBoard[p.board]}` : OFFICE_HOME

    return {
      id: p.key, kind: 'main', roomId: room, name: p.who, look: seed % 2 ? 'f' : 'm', role: p.role || words.role, sessionId: '', account: '', status,
      waitingFor: status === 'waiting' ? p.title || words.waiting : undefined,
      activity: status === 'working' && p.title ? { id: `act:${p.key}:${p.taskId || p.title}`, kind: 'other', icon: '⌨️', text: p.title, at: began } : undefined,
      recent: [], tasks: [], startedAt: began, lastEventAt: now, statusSince: began, stats: { toolCalls: 0, tokensIn: 0, tokensOut: 0, subagents: 0 }, seed
    }
  })

  return { rev: now, serverTime: now, rooms, agents, accounts: [], meta: { demo: false, sources: [], startedAt: 0, version: 'app' } }
}

const useOffice = () => {
  const scope = useScope()

  return useQuery({
    queryKey: [ID, 'office', scope],
    queryFn: () => officeRead(scope),
    staleTime: 20000,
    refetchOnWindowFocus: false,
    retry: 0,
    // Every 30 seconds while the page is open (an unmounted page has no active query) and the window is shown; never in the background.
    // (react-query hands the query, or its data and then the query, depending on its version; a refused or signed-out read is not asked again.)
    refetchInterval: a => {
      const data = a && a.state ? a.state.data : a

      return (typeof document === 'object' && document && document.visibilityState === 'hidden') || (isObj(data) && (data.owner === false || data.signedOut)) ? false : OFFICE_EVERY
    },
    refetchIntervalInBackground: false
  })
}

const agentUrl = (base, name) => (base ? screenLink(base, `#/agents/${enc(name)}`) : null)
const officeTools = { position: 'absolute', insetBlockEnd: '0.5rem', insetInlineEnd: '0.5rem', display: 'flex', gap: '0.25rem' }

// The canvas. The engine is built and mounted in an effect; any throw (no canvas, an engine fault) ends as `failed`, and the page says so and keeps the cards.
// The engine stops itself while the window is hidden and follows the system's reduced-motion setting; here it also stops while scrolled out of sight.
function OfficeCanvas({ d, t, onOpen }) {
  const [box] = useState({ canvas: null, inst: null, seen: null, since: Object.create(null), latest: null })
  const [phase, setPhase] = useState('loading')
  const words = { home: t.officeHome, role: t.officeRole, waiting: t.sWait }

  box.latest = { d, onOpen, words }

  // The engine and its observer end here, on a failure as on unmount: a frame loop and listeners must not outlive the picture.
  const drop = () => {
    const inst = box.inst
    const seen = box.seen

    box.inst = null
    box.seen = null

    try {
      if (seen) seen.disconnect()
      if (inst) inst.destroy()
    } catch (err) {
      // gone with the page
    }
  }

  useEffect(() => {
    try {
      if (!box.canvas) throw new Error('no canvas')

      box.inst = habblaudEngine().mount(box.canvas, { onAgent: id => box.latest.onOpen(id) })
      box.inst.push(officeSnapshot(box.latest.d, box.since, Date.now(), box.latest.words))

      const Seen = typeof IntersectionObserver === 'function' ? IntersectionObserver : null

      if (Seen && box.inst.suspend) {
        box.seen = new Seen(entries => {
          const last = entries[entries.length - 1]

          if (box.inst && last) box.inst.suspend(!last.isIntersecting)
        })
        box.seen.observe(box.canvas)
      }

      setPhase('ready')
    } catch (err) {
      drop()
      setPhase('failed')
    }

    return drop
  }, [])

  useEffect(() => {
    try {
      if (box.inst) box.inst.push(officeSnapshot(d, box.since, Date.now(), words))
    } catch (err) {
      drop()
      setPhase('failed')
    }
  }, [d])

  const zoom = f => () => box.inst && box.inst.zoomBy(f)
  // 44 px tall on a touch screen, the small size with a mouse
  const media = q => typeof window === 'object' && window && typeof window.matchMedia === 'function' && window.matchMedia(q).matches
  const coarse = media('(pointer: coarse)')
  const phone = media('(max-width: 640px)')
  const tool = (label, f, key) => h('button', { key, type: 'button', 'aria-label': label, title: label, style: { ...button, minHeight: coarse ? '2.75rem' : '2.25rem', minWidth: coarse ? '2.75rem' : '2.25rem', padding: '0 0.6rem', fontWeight: 600 }, ...ring, onClick: f }, key === 'fit' ? label : key === 'in' ? '+' : '−')

  if (phase === 'failed') return h('p', { role: 'status', style: warn }, t.officeNoPicture)

  // The console's own stage: 18rem tall on a phone, 20rem to 34rem otherwise. The engine frames the camera itself from the canvas size and the rooms (a few rooms on a
  // phone open zoomed in, legible; many rooms or a wide screen fit the whole building), exactly as in the console, and `Fit` shows the whole building. The engine
  // sets `touch-action: none` on the canvas when it mounts (as in the console), so a drag over the picture pans it; the page's margins around the card still scroll.
  return h('div', { style: { position: 'relative', borderRadius: 'var(--ui-radius, 8px)', overflow: 'hidden', background: '#3d6b3a' } },
    h('canvas', { ref: el => { box.canvas = el }, tabIndex: 0, role: 'img', 'aria-label': t.officeCanvasLabel, style: { display: 'block', width: '100%', height: phone ? '18rem' : 'clamp(20rem, 56vh, 34rem)', imageRendering: 'pixelated', touchAction: 'pan-y' } }),
    phase === 'loading' ? h('p', { role: 'status', style: { ...muted, position: 'absolute', inset: 0, margin: 0, display: 'grid', placeItems: 'center' } }, t.officeOpening) : null,
    h('div', { style: officeTools }, tool(t.officeZoomOut, zoom(1 / 1.25), 'out'), tool(t.officeZoomIn, zoom(1.25), 'in'), tool(t.officeFit, () => box.inst && box.inst.overview(), 'fit')))
}

// One card per agent: picture, short name (the lead marked, its open cards counted by the name), role, what it is on, its state, and for a resting agent its last
// recorded activity. It opens the agent in Mission Control when the console's address is known, and says to open the browser when it is not.
function OfficeCard({ p, t, url, face, boards, say, boss, leads, act = {} }) {
  const word = stateWord(t, p.state, boards)
  const count = p.open ? t.officeOpen(p.open) : ''
  const last = p.last ? t.officeLast(p.last.what, p.last.at > 0 ? ago(t, p.last.at).replace(/ /g, '\u00a0') : '') : ''
  const w = t.w
  const inner = h('span', { style: { display: 'flex', gap: '0.65rem', alignItems: 'flex-start', minWidth: 0, width: '100%' } },
    h(Face, { who: p.key, name: p.who, src: face }),
    h('span', { style: flex('0.15rem', { flex: 1 }) },
      h('span', { style: { display: 'flex', gap: '0.4rem', alignItems: 'center', minWidth: 0 } },
        h('span', { dir: 'auto', title: p.full && p.full !== p.who ? p.full : undefined, style: { ...wrap, fontWeight: 600 } }, p.who),
        p.open ? h('span', { 'aria-label': count, title: count, style: { ...chip, ...muted, padding: '0 0.4rem', fontSize: '0.7rem' } }, String(p.open)) : null),
      p.role ? h('span', { dir: 'auto', style: { ...wrap, ...muted, fontSize: '0.75rem' } }, p.role) : null,
      leads ? h('span', { style: { ...muted, fontSize: '0.75rem' } }, t.leadsN(leads)) : null,
      boss ? h('span', { dir: 'auto', style: { ...wrap, ...muted, fontSize: '0.75rem' } }, `${w('Reports to')} ${boss}`) : null,
      p.title ? h('span', { dir: 'auto', style: { ...wrap, fontSize: '0.875rem' } }, p.title) : null,
      last ? h('span', { dir: 'auto', style: { ...wrap, ...muted, fontSize: '0.8125rem' } }, last) : null,
      h('span', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.2rem' } },
        h('span', { style: { ...chip, color: PRIMARY, background: tint(stateTone(p.state, boards), 18) } }, word),
        p.gw && p.state !== 'stopped' ? h('span', { style: { ...chip, color: PRIMARY, background: tint(p.gw === 'running' ? GREEN : RED, 14) } }, w(p.gw === 'running' ? 'Gateway running' : 'Gateway stopped')) : null,
        p.lead ? h('span', { style: { ...chip, ...muted } }, t.sLead) : null)))
  const press = url ? null : h('button', { type: 'button', 'aria-label': t.officeOpenAgent(p.who), style: { background: 'none', border: 0, padding: 0, margin: 0, font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'pointer', minWidth: 0, width: '100%' }, ...ring, onClick: say }, inner)

  return h('li', { style: { ...line, padding: '0.75rem', listStyle: 'none', minWidth: 0, background: CARD, ...flex('0.6rem') } },
    press || asLink(inner, url, t.officeOpenAgent(p.who), { display: 'flex', width: '100%' }),
    p.model ? h('p', { dir: 'auto', style: { ...wrap, ...muted, margin: 0, fontSize: '0.78rem' } }, `${w('Model')}: `, h('span', { style: { color: PRIMARY } }, p.model.model ? (p.model.provider ? w('{model} via {provider}', p.model) : p.model.model) : w('Not reported by Hermes'))) : null,
    cardButtons(p, t, act))
}

// The squad page's office part (the page calls it when the office read answered): the count, the canvas, one card per agent and the credit.
function OfficeSection({ d, t, stale }) {
  const [said, setSaid] = useState({ say: false })
  const waiting = d.people.filter(p => p.state === 'waiting').length
  const say = () => setSaid({ say: true })
  const open = id => {
    const go = goTo(agentUrl(d.url, id))

    if (go) go()
    else say() // no console address: say what to do, never nothing
  }

  return h('section', { 'aria-label': t.officeTitle, style: { ...line, background: CARD, padding: typeof window === 'object' && window && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 640px)').matches ? '0.75rem' : '1rem', ...flex('0.75rem') } },
    h('h2', { style: { fontSize: '1.15rem', fontWeight: 600, margin: 0 } }, t.officeTitle),
    h('p', { style: { ...muted, margin: 0, fontSize: '0.875rem', maxWidth: '42rem' } }, t.officeIntro),
    waiting ? h('p', { role: 'status', style: { ...bold, color: PRIMARY } }, t.officeWaiting(waiting)) : null,
    !d.roomsRead ? h('p', { style: warn }, t.officeRooms) : null,
    stale ? h('p', { role: 'status', style: warn }, t.stale) : null,
    h(OfficeCanvas, { d, t, onOpen: open }),
    said.say && !d.url ? h('p', { role: 'status', style: warn }, t.officeNoAddr) : null,
    h('ul', { style: { ...ul, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 16rem), 1fr))', gap: '0.5rem' } },
      d.people.map(p => h(OfficeCard, { key: p.key, p, t, url: agentUrl(d.url, p.key), face: d.faces && d.faces.get ? d.faces.get(p.key) : undefined, boards: d.boards, say, ...orgOf(d, p), act: cardActs(p, () => open(p.key)) }))),
    d.more ? h('p', { style: muted }, t.more(d.more)) : null,
    h('p', { style: { ...muted, fontSize: '0.75rem', margin: 0 } }, t.officeCredit, asLink('Habblaud', 'https://github.com/marmottajr/habblaud', 'Habblaud', { textDecoration: 'underline' }), t.officeCredit2))
}
// <<< pixel-office

// >>> parity-squad (M603): the squad page's parity fixes with the console. Reads only; the one new route is /profiles (the short names and roles).
// THE ONE RULE for what an agent is said to be (the web console mirrors this table, so the app and the web never differ). Read in this order:
//   1. live.available === false                                   -> 'unknown'  "Status unknown"   (the boards could not be read)
//   2. live.status === 'waiting'                                  -> 'waiting'  "Waiting on you"   (a wait on the owner is said first: he can act on it)
//   3. gateway is an object, available !== false, running === false -> 'stopped'  "Gateway stopped" (nothing moves while it is down; a missing or unreadable
//                                                                     gateway record is never called stopped)
//   4. live.status === 'working'                                  -> 'working'  "Working"
//   5. live.status === 'none' (and the boards were read)          -> 'none'     "No run open" (boards read, no run named: the same, on the web too)
//   (3 reads running as a real boolean only: a record that does not say true or false is never "stopped", on the web chip too)
//   6. anything else                                              -> 'unknown'
// A stopped agent is drawn resting in the office and is not counted as working. With `boards` true (not every board read) the chip is greyed and says "not confirmed".
function squadStateOf(live, gateway) {
  const l = isObj(live) ? live : {}

  if (l.available === false) return 'unknown'
  if (l.status === 'waiting') return 'waiting'
  if (isObj(gateway) && gateway.available !== false && gateway.running === false) return 'stopped'
  if (l.status === 'working') return 'working'

  // 'none' is the word none, or boards read (available) with no word; any other word is not one this page knows
  return l.status === 'none' || (l.available === true && !l.status) ? 'none' : 'unknown'
}

// The short name the console's roster draws: the look's label, else the first word of the display name, else the id with a capital.
const officeLabel = (label, display, id) => {
  const first = text(display).trim().split(/\s+/)[0]
  const words = id.replace(/[-_]+/g, ' ').trim()

  return (text(label).trim() || first || words.charAt(0).toUpperCase() + words.slice(1)).slice(0, MAX_LABEL)
}
// What /profiles says of one agent: its label and its role (the look's, else a description short enough to be a role).
function profileLook(p) {
  const look = isObj(p.look) ? p.look : {}
  const about = text(p.description).trim()

  return { label: text(look.label).trim(), role: (text(look.role).trim() || (about.length <= 60 ? about : '')).slice(0, 60) }
}
// The newest session's words and age, only from a row that has both an id and a sentence (the console's rule: a line the store never wrote is not printed).
const lastOf = a => (isObj(a) && a.available === true && text(a.description).trim() && text(a.session_id) ? { what: cut(text(a.description).trim(), 120), at: stamp(a.at) } : null)

// ONE /roster read for the squad's count and the office (it reads every board): each asks for it as `who`, reuses a read the OTHER one made less than 20 seconds
// ago (never its own earlier one: its own refresh always reads anew), and a failed read is dropped. `force` (Refresh) reads anew.
const ROSTER_FRESH = 20000
let ROSTER = { at: 0, scope: null, by: '', p: null }
function rosterOnce(scope, who, force) {
  if (!force && ROSTER.p && ROSTER.scope === scope && ROSTER.by !== who && Date.now() - ROSTER.at < ROSTER_FRESH) return ROSTER.p

  const p = get('/roster')

  ROSTER = { at: Date.now(), scope, by: who, p }
  p.catch(() => {
    if (ROSTER.p === p) ROSTER = { at: 0, scope: null, by: '', p: null }
  })

  return p
}
// The squad page's own Refresh: both readings again, from one new /roster read.
const squadRefresh = () => {
  ROSTER = { at: 0, scope: null, by: '', p: null }

  if (queryClient && queryClient.refetchQueries) for (const k of ['squad', 'office']) queryClient.refetchQueries({ queryKey: [ID, k], type: 'active' })
}
// The chip's word and colour: a stopped gateway is red, and unread boards grey every state that came from them (the gateway's word is its own reading).
const stateTone = (state, boards) => (boards && state !== 'stopped' && state !== 'unknown' ? 'var(--ui-text-tertiary)' : { working: GREEN, waiting: ORANGE, stopped: RED }[state] || 'var(--ui-text-tertiary)')
const stateWord = (t, state, boards) => {
  const w = { working: t.sWork, waiting: t.sWait, none: t.sNone, unknown: t.sUnknown, stopped: t.sStopped }[state]

  return boards && state !== 'stopped' && state !== 'unknown' ? t.sNotConfirmed(w) : w
}
// <<< parity-squad

// >>> agent-cards (M607): the console's org chart and "Each agent" card, folded into the squad page's own cards. The one new read is the app's own door,
// `host.request('profiles.list')`, for each agent's model (neither /roster nor /profiles has it); missing or failed means no Model line. No console route is added.
// The lead is the roster row with is_default and everyone else works under it (the console's rule); with no lead known there is no "Reports to" line.
const modelsRead = () => {
  if (typeof host.request !== 'function') return Promise.resolve(null)

  return within(Promise.resolve().then(() => host.request('profiles.list', { include_sessions: false })), LIMIT).then(
    r => {
      const m = new Map()

      for (const x of isObj(r) && Array.isArray(r.profiles) ? r.profiles : []) {
        if (isObj(x) && typeof x.name === 'string') m.set(x.name, { model: text(x.model).trim().slice(0, MAX_LABEL), provider: text(x.provider).trim().slice(0, MAX_LABEL) })
      }

      return m
    },
    () => null
  )
}
// The gateway's own word, from the record squadStateOf reads: 'running' only when it says true, never from a missing record.
const gatewayWord = g => (isObj(g) && g.available !== false ? (g.running === false ? 'stopped' : g.running === true ? 'running' : '') : '')
// The newest session's id, for "Open recent session" (no id, no button).
const sessionOf = a => (isObj(a) && a.available === true ? text(a.session_id).slice(0, 200) : '')
const orgOf = (d, p) => {
  if (!d.lead) return {}

  return p.key === d.lead.key ? { leads: d.people.length - 1 + d.more } : { boss: d.lead.who }
}
// Each button exists only if the app has its door; none types or sends anything.
const cardActs = (p, view) => {
  const chat = typeof host.newChat === 'function'
  const session = typeof host.openSession === 'function' && p.sess

  return {
    chat: chat ? () => (answering() ? undefined : Promise.resolve().then(() => host.newChat(p.key)).catch(() => undefined)) : null,
    session: session ? () => (answering() ? undefined : Promise.resolve().then(() => host.openSession(p.sess, { profile: p.key })).catch(() => undefined)) : null,
    mission: typeof host.navigate === 'function' ? () => { NAV.newFor = p.key; host.navigate(PROJECTS_PATH) } : null,
    view
  }
}
function cardButtons(p, t, act) {
  const w = t.w
  const tap = { ...button, minHeight: tapMin('2.1rem'), padding: '0 0.7rem', fontSize: '0.8rem' }
  const kids = [
    btn(w('Chat'), act.chat, 'chat', { ...tap, fontWeight: 600 }),
    btn(w('Open recent session'), act.session, 'sess', tap),
    btn(w('New mission for {name}', { name: p.who }), act.mission, 'mission', { ...tap, flex: '1 1 100%' }),
    btn(w('Open agent view'), act.view, 'view', { ...tap, flex: '1 1 100%', border: 0, background: 'none', color: 'var(--ui-text-secondary)' })
  ].filter(Boolean)

  return kids.length ? h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: 'auto' } }, ...kids) : null
}
// <<< agent-cards

function SquadPage() {
  const t = useLang()
  const q = useSquad()
  const o = useOffice()
  const od = o.data && o.data.owner && !o.data.signedOut && o.data.people.length ? o.data : null
  const d = q.data
  const body = []
  const note = noteIn(body, t, 'status')
  const calm = noteIn(body, t)
  const list = (k, rows) => body.push(h('ul', { key: k, style: ul }, rows.map(row => h(Row, { key: row.key, row, sub: { untitled: '', line: row.sub } }))))

  if ((q.isError && !d) || (d && d.signedOut)) note('squadError')
  else if (!d) note('squadLoading')
  else if (!d.owner) note('squadOwner')
  else {
    const word = Object.fromEntries(['working', 'waiting', 'none', 'unknown', 'stopped'].map(k => [k, stateWord(t, k, d.boards)]))
    const ago_ = at => (at > 0 ? ago(t, at) : '')
    // Neither agents nor chats shown to them: said once.
    const unsure = d.colleague === null
    const hidden = d.colleague !== false && !d.people.length && !d.room && d.found

    if (d.people.length) body.push(h('p', { key: 'n', style: bold }, t.squadCount(d.people.length + d.more, d.active)))
    if (d.boards) calm('squadBoards', warn)
    if (d.partial) calm('squadPartial', warn)
    else if (q.isError) calm('stale', warn)

    if (od) body.push(h(OfficeSection, { key: 'o', d: od, t, stale: !!o.isError && !q.isError })) // a failed refresh keeps the last answer drawn, and says so

    if (d.people.length) {
      if (!od) list('p', d.people.map(p => ({ ...p, title: p.title || word[p.state], sub: p.title ? word[p.state] : '' })))
      if (d.more && !od) body.push(h('p', { key: 'm', style: muted }, t.more(d.more)))
    } else calm(unsure ? 'squadUnsure' : hidden ? 'squadYou' : 'squadEmpty')

    if (d.room) {
      body.push(h('p', { key: 'r', dir: 'auto', style: { ...bold, ...wrap } }, t.squadLatest(d.room.label, ago_(d.room.at))))
      if (d.msgs.length) list('g', d.msgs.map(m => ({ ...m, sub: ago_(m.at) })))
      else if (!d.partial) calm('squadNoMsgs')
    } else if (d.found && !hidden) calm(unsure ? 'squadUnsure' : d.colleague ? 'squadYouChat' : 'squadNoRooms')

    body.push(openBtn(d.url, t, d.colleague === false ? 'squadNoAddr' : ''))
  }

  return shell(t.squadTitle, t.squadIntro, body, false, d && d.owner && !d.signedOut ? btn(t.w('Refresh'), squadRefresh, 'rf') : null) // parity-squad: a manual Refresh, once there is a page to refresh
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
  const looks = new Map()

  for (const p of isObj(ids) && Array.isArray(ids.profiles) ? ids.profiles : []) {
    if (!isObj(p) || typeof p.name !== 'string') continue

    const label = text(isObj(p.look) && p.look.label) || text(p.display_name)

    if (label) names.set(p.name, label.slice(0, MAX_LABEL))

    looks.set(p.name, profileLook(p)) // parity-squad: the short label and the role, as the console's roster draws them
  }

  return { names, faces: fc, looks }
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
  const loose = [] // parity-projects: cards no listed project owns, for the All projects board
  let total = 0
  let cutOff = false
  let whole = true

  if (!bd.e && isObj(bd.v) && Array.isArray(bd.v.columns)) {
    whole = bd.v.complete !== false

    for (const col of bd.v.columns) {
      for (const k of isObj(col) && Array.isArray(col.tasks) ? col.tasks : []) {
        const list = isObj(k) && isObj(k.project) && text(k.id) ? cards.get(text(k.project.slug)) : null

        if (!list && !(isObj(k) && text(k.id))) continue
        if (total >= MAX_BOARD_CARDS) cutOff = true
        else if (text(k.status || col.name) !== 'archived') {
          ;(list || loose).push(cardOfBoard(k, text(col.name)))
          total += 1
        }
      }
    }
  }

  PB.fails = 0

  if (!bd.e && isObj(bd.v) && Array.isArray(bd.v.columns)) baSeen(t0)

  return { projects, cards, loose, boards, okCards: !bd.e && isObj(bd.v) && Array.isArray(bd.v.columns), cardsErr: bd.e || null, partial: !whole || cutOff, ...who, url: ad, at: Date.now() / 1000 }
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

  if (queryClient && queryClient.refetchQueries) for (const k of ['pboard', 'card', 'pwatch', 'plists']) queryClient.refetchQueries({ queryKey: [ID, k], type: 'active' })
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
const NAV = { ref: '', id: '', board: '', newFor: '' } // newFor (M607): the agent a squad card's "New mission for" chose, taken once by the Projects page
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
  c.pname ? h('div', { dir: 'auto', style: { ...muted, ...wrap, fontSize: '0.72rem', fontWeight: 600 } }, c.pname) : null,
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
      ...flagged.slice(0, 5).map(c => h('div', { key: `${c.board}:${c.id}`, style: { ...flex('0.15rem'), borderInlineStart: '2px solid var(--ui-stroke-secondary)', paddingInlineStart: '0.6rem', cursor: 'pointer' }, onClick: e => { const go = openCard(c.board, c.id); if (go && !(e && e.target && e.target.closest && e.target.closest('button'))) go() } },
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
  const wide = useWidth()

  usePageAnswers(scope)
  useBA(scope, '*all')
  useEffect(() => () => { NAV.newFor = ''; NEWFOR.note = null }, []) // a request that was never taken, and its note, do not outlive the page

  const d = q.data
  const body = []

  if (q.isError && !d) body.push(failed(t, 'e', 'projectsError', q.error, muted))
  else if (!d) body.push(h('p', { key: 'l', role: 'status', style: muted }, t.projectsLoading))
  else {
    body.push(...pbNotes(t, q, d))

    const staging = takeNewFor(d)

    body.push(h(BaNote, { key: 'bn', t, w, url: d.url }))

    if (NEWFOR.note) body.push(h('p', { key: 'nfn', role: 'status', dir: 'auto', style: { ...warn, ...wrap, fontSize: '0.85rem' } }, NEWFOR.note.kind === 'missing' ? t.newForMissing(NEWFOR.note.who) : t.newForKept(NEWFOR.note.who)))

    if (staging) body.push(h(NewCard, { key: 'nc', p: { ref: NEW_REF, board: '' }, t, w, d }))

    if (PV.all && d.projects.length && d.okCards) {
      pbReset('*all')
      body.push(allBoards(d, t, w, wide))
    } else if (!d.projects.length) body.push(h('p', { key: 'n', role: 'status', style: muted }, t.projectsEmpty))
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

  return shell(t.projectsTitle, t.projectsIntro, body, true, pbBar(pbHead(t, d, q, d && d.url, d && d.okCards && d.projects.length ? allSwitch(t, w) : null)))
}

// The console's compact project bar (rooms.js ProjectBar), the same over the Overview and the board: the way back, the folder dot, the name and an Overview | Kanban switch that changes
// the page here, never the browser.
function projectBar(t, p, view) {
  const seg = (on, label, go) => h('button', { type: 'button', 'aria-pressed': on ? 'true' : 'false', style: { border: 0, borderRadius: '0.45rem', minHeight: tapMin('1.9rem'), padding: '0 0.8rem', fontSize: '0.85rem', fontWeight: on ? 700 : 500, cursor: go || on ? 'pointer' : 'default', background: on ? CARD : 'transparent', color: PRIMARY, boxShadow: on ? '0 1px 2px color-mix(in srgb, var(--ui-text-primary) 10%, transparent)' : 'none' }, ...ring, onClick: go || undefined }, label)

  return h('div', { key: 'pb', style: { display: 'flex', alignItems: 'center', gap: '0.6rem', paddingBottom: '0.7rem', borderBottom: STROKE, flexWrap: 'wrap' } },
    h('button', { type: 'button', 'aria-label': t.projectsTitle, title: t.projectsTitle, style: { background: 'none', border: 0, fontSize: '1.1rem', cursor: 'pointer', color: PRIMARY, padding: '0 0.25rem' }, ...ring, onClick: () => { const b = view === 'kanban' && hashQ().from === 'overview' && p ? `${OVERVIEW_PATH}?ref=${enc(p.ref)}` : PROJECTS_PATH; if (b !== PROJECTS_PATH) NAV.ref = p.ref; host.navigate(b) } }, '\u2190'),
    p ? h('span', { 'aria-hidden': 'true', style: { width: '0.6rem', height: '0.6rem', borderRadius: '50%', background: p.color || toneOf(p.ref), flex: 'none' } }) : null,
    h('h1', { dir: 'auto', style: { ...wrap, margin: 0, fontSize: '1.15rem', fontWeight: 700, letterSpacing: '-0.01em' } }, p ? p.name : t.projectsTitle),
    h('span', { style: { flex: '1 1 auto' } }),
    p ? h('div', { role: 'group', style: { display: 'inline-flex', padding: '0.15rem', borderRadius: '0.6rem', background: 'var(--ui-bg-secondary)', gap: '0.1rem' } },
      seg(view === 'overview', t.projectOverview, view === 'overview' ? null : openOverview(p.ref)),
      seg(view === 'kanban', t.projectKanban, view === 'kanban' ? null : view === 'overview' ? () => { NAV.ref = p.ref; host.navigate(`${PROJECT_PATH}?ref=${enc(p.ref)}&from=overview`) } : openProject(p.ref)))
      : null)
}

// The console's compact project bar: the way back, the folder dot, the name, an Overview | Kanban switch (both native, see projectBar), then one actions row.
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
  pvReset(ref)

  const wq = useWatches(Boolean(ba.menu) || PV.view === 'watching')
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
    body.push(pvTabs(t, w))

    if (PV.view !== 'board') body.push(h(PvList, { key: 'pv', view: PV.view, p, d, t, w, wq }))
    else {
      body.push(h(NewCard, { key: 'nc', p, t, w, d }))

      if (d.okCards && !list.length) body.push(h('p', { key: 'e', role: 'status', style: muted }, board || p.live ? t.boardEmpty : t.projectNoBoard))
      else if (d.okCards) body.push(h(PBoard, { key: 'bd', cards: list, t, w, d, wide }))
    }

    const sub = [p.path ? p.path + (p.more ? ` +${p.more}` : '') : '', board ? t.projectBoard(board) : ''].filter(Boolean).join(' · ')

    if (p.desc || sub) body.push(h('details', { key: 'ab', style: { ...muted, fontSize: '0.8rem' } }, h('summary', { style: { cursor: 'pointer', fontWeight: 600 } }, t.projectAbout),
      sub ? h('p', { dir: 'auto', style: { ...wrap, margin: '0.4rem 0 0', fontFamily: MONO, fontSize: '0.75rem' } }, sub) : null,
      p.desc ? h('p', { dir: 'auto', style: { ...wrap, margin: '0.4rem 0 0', maxWidth: '48rem', whiteSpace: 'pre-line' } }, p.desc) : null))
  }

  const bar = projectBar(t, p, 'kanban')
  const acts = p && d ? pbBar(
    d ? h('span', { key: 'up', style: { ...muted, fontSize: '0.75rem' } }, t.updatedAt(ago(t, d.at))) : null,
    h('span', { style: { flex: '1 1 auto' } }),
    btn(t.w('Refresh'), pbRefresh, 'rf', linkBtn),
    d.okCards ? btn(t.baNewCard, () => { PV.view = 'board'; openCreate(p, d)() }, 'nw', { ...button, background: PRIMARY, color: INVERSE, borderColor: PRIMARY, fontWeight: 700 }) : null,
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
  useWatches(Boolean(id))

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

// >>> project-overview (M598): the console's project Overview, drawn in the app. GET only: /projects/{ref}, /projects/{ref}/notes (+/notes/read), /projects/{ref}/files, /output-files (a small text file's text).
// Every name, path and text from the server is a React child; a path goes into an address only through enc(), on one of those routes. Nothing here writes.
const OV_STEP = 50
const OV_PREVIEW_MAX = 100000
// The suffixes the console's /output-files route serves as text (md txt json csv + the code kinds) and the secret-looking words it refuses in a code-kind name (.log .yaml .yml .toml here): mirrored, so no row offers a preview the server will refuse.
const OV_PREVIEW = /\.(?:md|txt|json|csv|log|ya?ml|toml)$/i
const OV_CODE = /\.(?:log|ya?ml|toml)$/i
const OV_SECRET = new Set(['env', 'dotenv', 'envrc', 'config', 'configs', 'configuration', 'settings', 'auth', 'oauth', 'oauth2', 'authorization', 'credential', 'credentials', 'creds', 'secret', 'secrets', 'token', 'tokens', 'password', 'passwords', 'passwd', 'passphrase', 'apikey', 'apikeys', 'key', 'keys', 'privkey', 'keychain', 'keyring', 'cookie', 'cookies', 'pem', 'rsa', 'ed25519', 'ssh', 'gnupg', 'gpg', 'wallet', 'vault', 'bearer', 'jwt', 'netrc', 'htpasswd', 'pgpass', 'kubeconfig'])
const ovSecret = name => name.startsWith('.') || name.toLowerCase().replace(/\.log$/, '').split(/[^a-z0-9]+/).some(x => OV_SECRET.has(x))
const ovPeekable = name => OV_PREVIEW.test(name) && !(OV_CODE.test(name) && ovSecret(name))
// A bumped number per Refresh: every open folder, note and file is read again under the new number.
const OV = { n: 0 }
const OV_MD = /\.md$/i
const OV_DEPTH = 8
const OV_CONV = 30
const OV_NOTES = 200
const fmtSize = n => (!(n >= 0) ? '' : n < 1024 ? `${Math.floor(n)} B` : n < 1048576 ? `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB` : `${(n / 1048576).toFixed(1)} MB`)
const isoSecs = v => {
  const m = typeof v === 'string' ? Date.parse(v) : NaN

  return m > 0 ? m / 1000 : 0
}
// The project and its notes list in one answer: GET /projects/{ref}, /projects/{ref}/notes (a failed notes read is said under Notes, not as a failed page), the agents' names and the console's address.
async function overviewRead(ref) {
  const base = `/projects/${enc(ref)}`
  let a

  try {
    a = await get(base)
  } catch (err) {
    if (statusOf(err) === 404) return { gone: true }

    throw err
  }

  const p = isObj(a) && isObj(a.project) ? a.project : null

  if (!p) throw new Error('the project is not an answer')

  const [nr, who, ad] = await Promise.all([get(`${base}/notes`).then(v => ({ v }), e => ({ e })), crew(), addr()])
  const talks = isObj(a.conversations) ? a.conversations : {}
  const conv = (Array.isArray(talks.conversations) ? talks.conversations : []).filter(c => isObj(c) && text(c.id)).slice(0, OV_CONV).map(c => ({
    id: text(c.id).slice(0, 200), who: text(c.profile).slice(0, MAX_LABEL), title: cut(text(c.title).trim(), MAX_TITLE), at: stamp(c.last_activity_at), linked: c.linked === true
  }))
  const nv = !nr.e && isObj(nr.v) ? nr.v : null
  const notes = nv && nv.state === 'read' && Array.isArray(nv.notes)
    ? nv.notes.filter(n => isObj(n) && text(n.name)).slice(0, OV_NOTES).map(n => ({
      name: text(n.name).slice(0, 300), title: cut(text(n.title).trim() || text(n.name), MAX_TITLE), at: isoSecs(n.modified_at), line: cut(text(n.excerpt).replace(/\s+/g, ' ').trim(), 160), bad: n.state === 'unreadable' ? cut(text(n.reason), 160) : ''
    }))
    : null

  return {
    ref,
    name: text(p.name).trim().slice(0, MAX_LABEL) || ref,
    color: hex(p.color),
    desc: typeof p.description === 'string' ? clean(p.description, BRIEF_CAP).trim() : '',
    descCut: typeof p.description === 'string' && p.description.length > BRIEF_CAP,
    raw: typeof p.description === 'string' && p.description.length <= BRIEF_CAP ? p.description : p.description === null || p.description === undefined ? '' : null, pid: text(p.id).slice(0, 200), // the whole About, for its editor (block parity-free)
    slug: text(p.slug).slice(0, 100) || ref,
    archived: p.archived === true,
    board: text(p.board_slug).slice(0, 100),
    folders: (Array.isArray(p.folders) ? p.folders : []).filter(f => isObj(f) && text(f.path)).slice(0, 20).map(f => ({
      path: text(f.path).slice(0, 500), label: text(f.label).slice(0, MAX_LABEL), primary: f.primary === true || text(f.path) === text(p.primary_path), refused: f.refused ? cut(text(f.refused), 200) : ''
    })),
    conv,
    convTotal: Math.max(conv.length, Math.floor(num(talks.total))),
    convPartial: Array.isArray(talks.unreadable_stores) && talks.unreadable_stores.length > 0,
    notes,
    notesTotal: nv ? Math.max(notes ? notes.length : 0, Math.floor(num(nv.total))) : 0,
    notesWhy: nv && nv.state !== 'read' ? cut(text(nv.reason), 200) || 'x' : nv && !Array.isArray(nv.notes) ? 'x' : '',
    notesErr: nv ? null : nr.e,
    canNote: Boolean(nv && nv.state === 'read' && nv.writable !== false), // parity-projects: the console says whether the notes folder may be written
    ...who,
    url: ad,
    at: Date.now() / 1000
  }
}
const useOverview = ref => {
  const scope = useScope()

  return useQuery({ queryKey: [ID, 'overview', scope, ref], queryFn: () => overviewRead(ref), enabled: Boolean(ref), staleTime: 50000, refetchOnWindowFocus: false, retry: 0 })
}
// One small read for a section that opens on a click (a folder's level, a note, a file): runs once per `key`, and says "failed" with the error.
const useGet = (k0, path) => {
  const key = `${k0}#${OV.n}`
  const [s, set] = useState({ key: '', v: null, e: null })

  useEffect(() => {
    let live = true

    if (path) get(path).then(v => live && set({ key, v, e: null }), e => live && set({ key, v: null, e }))

    return () => { live = false }
  }, [key, path])

  return s.key === key ? s : { key, v: null, e: null, wait: true }
}
const openOverview = ref => (typeof ref === 'string' && ref ? () => { NAV.ref = ref; host.navigate(`${OVERVIEW_PATH}?ref=${enc(ref)}`) } : null)
const hairline = { borderTop: STROKE }
// A file's text, from GET /output-files?path=<folder>/<names>: a small text file only; the server may refuse it, which is said, with the way into the console.
function Peek({ path, md, t, w, url, k }) {
  const s = useGet(`f:${path}`, `/output-files?path=${enc(path)}`)
  const body = isObj(s.v) && typeof s.v.text === 'string' ? { text: clean(s.v.text, BRIEF_CAP), truncated: s.v.truncated === true || s.v.text.length > BRIEF_CAP } : null

  return h('div', { style: flex('0.4rem', { padding: '0.4rem 0 0.6rem 1.5rem' }) },
    s.wait || (!body && !s.e) ? h('p', { role: 'status', style: { ...muted, margin: 0, fontSize: '0.8rem' } }, w('Reading the file…'))
      : s.e ? h('p', { role: 'status', style: { ...muted, margin: 0, fontSize: '0.8rem' } }, w('the file could not be read'))
        : h('div', { style: { ...line, padding: '0.5rem 0.75rem', background: CARD } }, md ? h(Doc, { src: body.text, k: `pk:${path}`, w }) : h('div', { dir: 'auto', style: { ...BLOCK, fontFamily: MONO, fontSize: '0.78rem', whiteSpace: 'pre-wrap' } }, body.text)),
    body && body.truncated ? h('p', { style: { ...muted, margin: 0, fontSize: '0.75rem' } }, t.ovCut) : null,
    url ? btn(t.openConsole, goTo(url), 'oc', { ...button, alignSelf: 'flex-start', minHeight: tapMin('1.75rem'), fontSize: '0.75rem' }) : null)
}
// One level of a folder: GET /projects/{ref}/files?root=&path=. Folders open in place, a file with a small text opens its text; the rest opens in the console.
function Level({ ref, root, parts, depth, t, w, url }) {
  const here = parts.join('/')
  const s = useGet(`d:${root}\u0000${here}`, `/projects/${enc(ref)}/files?root=${enc(root)}&path=${enc(here)}`)
  const [open, setOpen] = useState(() => new Set())
  const [shown, setShown] = useState(OV_STEP)
  const toggle = n => setOpen(o => { const x = new Set(o); if (x.has(n)) x.delete(n); else x.add(n); return x })
  const d = isObj(s.v) && Array.isArray(s.v.entries) ? s.v : null
  const rows = d ? d.entries.filter(e => isObj(e) && text(e.name)) : []
  const said = (k, style) => h('p', { key: k, role: 'status', style: { ...muted, margin: 0, fontSize: '0.8rem', padding: '0.3rem 0', paddingInlineStart: `${depth * 1.1 + 0.2}rem`, ...style } }, k === 'l' ? w('Reading the folder…') : k === 'e' ? w('The folder could not be read: {why}', { why: causeOf(t, s.e) }) : k === 'z' ? w('This folder is empty.') : k)

  if (s.wait || (!d && !s.e)) return said('l')
  if (s.e) return said('e')

  return h('div', { style: flex('0') },
    !rows.length ? said('z') : null,
    rows.slice(0, shown).map(e => {
      const name = text(e.name)
      const folder = e.kind === 'folder'
      const on = open.has(name)
      const size = num(e.size)
      const full = `${root.replace(/\/+$/, '')}/${parts.concat(name).join('/')}`
      const peek = !folder && size <= OV_PREVIEW_MAX && ovPeekable(name)
      const act = folder ? (depth < OV_DEPTH ? () => toggle(name) : goTo(url)) : peek ? () => toggle(name) : goTo(url)

      return h('div', { key: name, style: flex('0') },
        h('button', { type: 'button', disabled: !act, 'aria-expanded': folder || peek ? (on ? 'true' : 'false') : undefined, 'aria-label': folder ? w('Open the folder {name}', { name }) : w('Open the file {name}', { name }), title: name,
          style: { display: 'flex', alignItems: 'center', gap: '0.5rem', width: '100%', minHeight: '2rem', padding: `0.25rem 0.3rem 0.25rem ${depth * 1.1 + 0.2}rem`, background: 'none', border: 0, ...hairline, color: PRIMARY, font: 'inherit', fontSize: '0.84rem', textAlign: 'start', cursor: act ? 'pointer' : 'default', minWidth: 0 }, ...ring, onClick: act || undefined },
          h('span', { 'aria-hidden': 'true', style: { flex: 'none', width: '0.9rem', ...muted, fontSize: '0.75rem' } }, folder ? (on ? '\u25BE' : '\u25B8') : ''),
          h('span', { dir: 'auto', style: { ...wrap, flex: '1 1 auto', fontWeight: folder ? 600 : 400 } }, name),
          h('span', { style: { ...muted, fontSize: '0.75rem', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } }, [folder ? '' : fmtSize(size), isoSecs(e.modified_at) ? ago(t, isoSecs(e.modified_at)) : ''].filter(Boolean).join(' · '))),
        folder && on ? h(Level, { ref, root, parts: parts.concat(name), depth: depth + 1, t, w, url }) : null,
        peek && on ? h(Peek, { path: full, md: OV_MD.test(name), t, w, url, k: full }) : null)
    }),
    rows.length > shown ? btn(w('Show more'), () => setShown(n => n + OV_STEP), 'more', { ...linkBtn, alignSelf: 'flex-start', marginInlineStart: `${depth * 1.1 + 0.2}rem` }) : null,
    d.truncated ? h('p', { style: { ...muted, margin: 0, fontSize: '0.75rem', paddingInlineStart: `${depth * 1.1 + 0.2}rem` } }, w('This folder holds {total} entries; the first {limit} are listed.', { total: Math.floor(num(d.total)), limit: Math.floor(num(d.limit)) || rows.length })) : null)
}
// One note: GET /projects/{ref}/notes/read?name=, drawn as the console draws it. Reading only.
function NoteBody({ ref, n, t, w, url }) {
  const s = useGet(`n:${n.name}`, `/projects/${enc(ref)}/notes/read?name=${enc(n.name)}`)
  const body = isObj(s.v) && typeof s.v.text === 'string' ? clean(s.v.text, BRIEF_CAP).trim() : null
  const clipped = isObj(s.v) && typeof s.v.text === 'string' && s.v.text.length > BRIEF_CAP

  return h('div', { style: flex('0.4rem', { padding: '0.4rem 0 0.7rem 1.5rem' }) },
    s.wait || (body === null && !s.e) ? h('p', { role: 'status', style: { ...muted, margin: 0, fontSize: '0.8rem' } }, w('Reading the note…'))
      : s.e ? h('p', { role: 'status', style: { ...muted, margin: 0, fontSize: '0.8rem' } }, w('The note could not be read: {why}', { why: causeOf(t, s.e) }))
        : h('div', { style: { ...line, padding: '0.5rem 0.75rem', background: CARD } }, h(Doc, { src: body, k: `nt:${n.name}`, w })),
    clipped ? h('p', { style: { ...muted, margin: 0, fontSize: '0.75rem' } }, t.ovCutText) : null,
    url ? btn(t.openConsole, goTo(url), 'oc', { ...button, alignSelf: 'flex-start', minHeight: tapMin('1.75rem'), fontSize: '0.75rem' }) : null)
}
function OverviewPage() {
  const t = useLang()
  const w = t.w
  const scope = useScope()
  const ref = hashQ().ref || NAV.ref
  const q = useOverview(ref)
  const pb = usePBoard()
  const [noteOpen, setNoteOpen] = useState(() => new Set())
  const [fo, setFo] = useState({})

  useEffect(() => void (NAV.ref = ''), [])
  usePageAnswers(scope)
  pbReset(ref)
  ntReset(ref)

  const d = q.data && !q.data.gone ? q.data : null
  const url = d && d.url ? screenLink(d.url, `#/projects/${enc(d.ref)}`) : null
  const body = []
  const section = (k, label, ...kids) => h('section', { key: k, 'aria-label': label, style: flex('0.4rem') }, h('h2', { style: microLabel }, label), ...kids)
  const quiet = { ...muted, margin: 0, fontSize: '0.84rem' }

  if (!ref) body.push(h('p', { key: 'n', role: 'status', style: bold }, t.projectNone))
  else if (q.isError && !q.data) body.push(failed(t, 'e', 'projectsError', q.error, muted))
  else if (!q.data) body.push(h('p', { key: 'l', role: 'status', style: muted }, w('Reading the project…')))
  else if (!d) body.push(h('p', { key: 'g', role: 'status', style: bold }, t.projectGone))
  else {
    const bd = pb.data
    const list = bd && bd.okCards ? bd.cards.get(d.slug) || [] : null
    const n = list ? countsOf(list) : null
    const live = list ? list.filter(c => c.lane === 'needs' || c.lane === 'flight') : []
    const rank = c => (c.lane === 'needs' ? 0 : 1)
    const first = (d.folders.find(f => !f.refused) || {}).path

    if (q.isError) body.push(h('p', { key: 'st', role: 'status', style: warn }, t.stale))
    if (d.archived) body.push(h('p', { key: 'ar', role: 'status', style: warn }, w('This project is archived: its notes and folders are kept, and no work starts in it.')))

    body.push(
      section('ab', t.projectAbout, d.desc ? h(Doc, { src: d.desc, k: `ov:${d.ref}`, w }) : h('p', { style: quiet }, w('Nothing written about this project yet. The squad reads it first in a conversation about this project.')), d.descCut ? h('p', { style: { ...quiet, fontSize: '0.75rem' } }, t.ovCutText) : null, h(AboutEdit, { d, t })),
      section('nt', w('Notes'),
        d.notes && d.canNote && !d.archived ? h(NewNote, { d, t, w }) : null,
        !d.notes ? h('p', { role: d.archived || !d.folders.length ? undefined : 'status', style: quiet }, d.archived || !d.folders.length ? w('No notes are read for this project.') : d.notesErr ? w('The notes could not be read: {why}', { why: causeOf(t, d.notesErr) }) : w('The notes could not be read: {why}', { why: d.notesWhy === 'x' ? t.noCause : d.notesWhy }))
          : !d.notes.length ? h('p', { style: quiet }, d.canNote ? w("No other notes yet. Press New note to write one; it is saved as a file in the project's folder.") : t.ovNoNotes)
            : h('div', { style: flex('0') },
              d.notes.map(x => {
                const on = noteOpen.has(x.name)

                return h('div', { key: x.name, style: flex('0') },
                  h('button', { type: 'button', 'aria-expanded': on ? 'true' : 'false', 'aria-label': w('Open the note {title}', { title: x.title }), style: { display: 'grid', gap: '0.1rem', width: '100%', padding: '0.45rem 0.3rem', background: 'none', border: 0, ...hairline, color: PRIMARY, font: 'inherit', textAlign: 'start', cursor: 'pointer', minWidth: 0 }, ...ring, onClick: () => setNoteOpen(o => { const z = new Set(o); if (z.has(x.name)) z.delete(x.name); else z.add(x.name); return z }) },
                    h('span', { style: { display: 'flex', gap: '0.5rem', alignItems: 'baseline', minWidth: 0 } },
                      h('span', { dir: 'auto', style: { ...wrap, flex: '1 1 auto', fontWeight: 600, fontSize: '0.88rem' } }, x.title),
                      x.at > 0 ? h('span', { style: { ...muted, fontSize: '0.75rem', whiteSpace: 'nowrap' } }, ago(t, x.at)) : null),
                    x.bad ? h('span', { dir: 'auto', style: { ...muted, ...wrap, fontSize: '0.78rem' } }, x.bad) : x.line ? h('span', { dir: 'auto', style: { ...muted, ...wrap, fontSize: '0.78rem' } }, x.line) : null),
                  on ? h(NoteBody, { ref: d.ref, n: x, t, w, url }) : null)
              }),
              d.notesTotal > d.notes.length ? h('p', { style: { ...quiet, fontSize: '0.75rem' } }, w('Showing the newest {limit} of {total} notes.', { limit: d.notes.length, total: d.notesTotal })) : null)),
      section('bd', w('The board'),
        d.board && list
          ? h('div', { style: flex('0.5rem') },
            h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.25rem 0.75rem', fontSize: '0.84rem', fontVariantNumeric: 'tabular-nums' } },
              LANES.map(l => h('span', { key: l.key, style: l.key === 'needs' && n.by.needs ? { fontWeight: 700 } : muted }, `${w(l.name)} ${n.by[l.key]}`)),
              n.stuck ? h('span', { key: 's', style: { fontWeight: 600 } }, t.stuckN(n.stuck)) : null),
            live.length ? h('div', { style: flex('0') }, live.sort((a, b) => rank(a) - rank(b)).slice(0, 5).map(c => h('div', { key: `${c.board}:${c.id}`, style: { display: 'flex', gap: '0.5rem', alignItems: 'baseline', minWidth: 0, padding: '0.35rem 0.3rem', ...hairline } },
              asLink(c.title || t.cardUntitled, openCard(c.board, c.id), c.title || t.cardUntitled, { fontSize: '0.86rem', fontWeight: 600 }),
              h('span', { style: { ...muted, fontSize: '0.72rem', whiteSpace: 'nowrap' } }, statusWord(w, c.status))))) : null,
            btn(w('Open board'), () => { NAV.ref = d.ref; host.navigate(`${PROJECT_PATH}?ref=${enc(d.ref)}&from=overview`) }, 'ob', { ...button, alignSelf: 'flex-start' }))
          : h('p', { style: quiet }, d.board ? (pb.isError || (bd && !bd.okCards) ? t.projectsNoCards : w('Reading the project…')) : w('No board is linked to this project.'))),
      section('fl', w('Files'),
        d.folders.length
          ? h('div', { style: flex('0.6rem') }, d.folders.map(f => {
            const shown = f.path.replace(/\/+$/, '')
            const dead = d.archived || f.refused
            const on = !dead && (Object.hasOwn(fo, f.path) ? fo[f.path] : f.path === first)
            const tag = f.primary ? ` ${w('primary')}` : f.label ? ` ${f.label}` : ''

            return h('div', { key: f.path, style: flex('0') },
              h(dead ? 'p' : 'button', dead ? { dir: 'auto', style: { ...wrap, margin: '0 0 0.25rem', fontFamily: MONO, fontSize: '0.8rem', fontWeight: 600 } } : { type: 'button', 'aria-expanded': on ? 'true' : 'false', title: shown, style: { display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'none', border: 0, padding: '0.2rem 0.1rem', margin: '0 0 0.25rem', color: PRIMARY, fontFamily: MONO, fontSize: '0.8rem', fontWeight: 600, textAlign: 'start', cursor: 'pointer', minWidth: 0 }, ...ring, onClick: () => setFo(x => ({ ...x, [f.path]: !on })) },
                dead ? null : h('span', { 'aria-hidden': 'true', style: { flex: 'none', width: '0.9rem', ...muted, fontSize: '0.75rem' } }, on ? '\u25BE' : '\u25B8'),
                h('span', { dir: 'auto', style: wrap }, shown, tag ? h('span', { style: { ...muted, fontFamily: 'inherit', fontWeight: 400 } }, tag) : null)),
              d.archived ? h('p', { style: quiet }, w('is not opened: the project is archived.'))
                : f.refused ? h('p', { style: quiet }, w('is not opened here: {reason}.', { reason: f.refused }))
                  : on ? h(Level, { ref: d.ref, root: f.path, parts: [], depth: 0, t, w, url }) : null)
          }))
          : h('p', { style: quiet }, w('No folder yet.'))),
      section('cv', w('Conversations'),
        d.conv.length
          ? h('div', { style: flex('0') }, d.conv.map(c => {
            const nm = (d.names && d.names.get(c.who)) || cap1(c.who)
            const go = goTo(url)

            return h('button', { key: `${c.who}:${c.id}`, type: 'button', disabled: !go, title: c.title, style: { display: 'flex', alignItems: 'center', gap: '0.6rem', width: '100%', minHeight: '2.6rem', padding: '0.35rem 0.3rem', background: 'none', border: 0, ...hairline, color: PRIMARY, font: 'inherit', textAlign: 'start', cursor: go ? 'pointer' : 'default', minWidth: 0 }, ...ring, onClick: go || undefined },
              h(Face, { who: c.who, name: nm, src: d.faces && d.faces.get(c.who), size: '1.5rem' }),
              h('span', { style: { display: 'grid', minWidth: 0 } },
                h('strong', { dir: 'auto', style: { ...wrap, fontSize: '0.88rem' } }, c.title || w('Untitled conversation')),
                h('span', { dir: 'auto', style: { ...muted, ...wrap, fontSize: '0.78rem' } }, [nm, c.at > 0 ? ago(t, c.at) : '', c.linked ? w('Added by hand') : ''].filter(Boolean).join(' · '))))
          }))
          : h('p', { style: quiet }, w('No conversation in this project yet.')),
        d.convTotal > d.conv.length ? h('p', { style: { ...quiet, fontSize: '0.75rem' } }, t.ovOlder(d.convTotal - d.conv.length)) : null,
        d.convPartial ? h('p', { role: 'status', style: { ...quiet, fontSize: '0.75rem' } }, t.ovPartial) : null))
  }

  const p = d ? { ref: d.ref, name: d.name, color: d.color } : null
  const acts = d ? pbBar(
    h('span', { key: 'up', style: { ...muted, fontSize: '0.75rem' } }, t.updatedAt(ago(t, d.at))),
    h('span', { style: { flex: '1 1 auto' } }),
    btn(w('Refresh'), () => { OV.n += 1; pbRefresh(); if (queryClient && queryClient.refetchQueries) queryClient.refetchQueries({ queryKey: [ID, 'overview'], type: 'active' }) }, 'rf', linkBtn),
    url ? btn(t.openConsole, goTo(url), 'oc', button) : null) : null

  return h('div', { style: flex('0.75rem', { height: '100%', overflow: 'auto', padding: 'clamp(0.75rem, 2vw, 1.25rem) clamp(0.5rem, 3vw, 1.5rem)' }) },
    h('div', { style: flex('1.1rem', { width: '100%', maxWidth: '96rem', marginInline: 'auto' }) }, projectBar(t, p, 'overview'), acts, ...body))
}
// <<< project-overview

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
  'POST /native-dispatches',
  // parity-projects (M604): Watch and Stop watching (the console's own two routes, no passkey) and a new project note (POST only: no edit, rename or delete)
  'POST /kanban/tasks/{id}/watch',
  'DELETE /kanban/tasks/{id}/watch',
  'POST /projects/{ref}/notes',
  // parity-passkey-free (M608): Restore and Delete forever of a card in Archived or Trash (the console asks no passkey for these two), and the record of an About edit
  'POST /kanban/tasks/{id}/restore',
  'DELETE /kanban/tasks/{id}',
  'POST /projects/{ref}/edits'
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
const routeOf = (verb, path) => (dotted(path) ? `${verb} /refused` : `${verb} ${path.split('?')[0].replace(/^\/kanban\/tasks\/[^/]+(?=$|\/(?:reassign|comments|labels|archive|trash|watch|restore)$)/, '/kanban/tasks/{id}').replace(/^\/projects\/[^/]+\/(notes|edits)$/, '/projects/{ref}/$1')}`)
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
  const live = () => (cache && cache.findAll ? ['pboard', 'card', 'pwatch'].flatMap(k => cache.findAll({ queryKey: [ID, k], type: 'active' })).filter(q => !(q.isDisabled && q.isDisabled())) : null)
  const before = live()
  const was = before ? before.map(q => q.state.dataUpdateCount) : []

  await Promise.all(['pboard', 'card', 'pwatch'].map(k => Promise.resolve(queryClient.refetchQueries({ queryKey: [ID, k], type: 'active' })).catch(() => null)))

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
  ba.create = ba.create && ba.create.ref === p.ref ? ba.create : { ref: p.ref, board: p.board, proj: p.ref, boards: Object.fromEntries(((d && d.projects) || []).map(q => [q.ref, q.board])), tmpl: '', title: '', body: '', who: names.includes('default') ? 'default' : names[0] || 'default', prio: 1, kind: ASK_KINDS[0], key: idem(), failed: false }
})
const closeCreate = redo(() => { ba.create = null })
// "New mission for <agent>" from a squad card: the Projects page opens the ordinary New card form once, that agent chosen, no project. It only stages (POST /native-dispatches).
const NEW_REF = '*new'
const NEWFOR = { note: null }
const takeNewFor = d => {
  const who = NAV.newFor
  const names = d && d.names ? [...d.names.keys()] : []

  NAV.newFor = ''

  // M610: an agent the app's list does not hold is never swapped for another one, and a draft in progress is never replaced: the smaller, safer choice is to keep the draft and say so.
  if (who && names.length && !names.includes(who)) NEWFOR.note = { kind: 'missing', who }
  else if (who && ba.create && (ba.create.title || ba.create.body)) NEWFOR.note = { kind: 'kept', who }
  else if (who) { NEWFOR.note = null; ba.create = { ref: NEW_REF, board: '', proj: '', boards: Object.fromEntries(((d && d.projects) || []).map(q => [q.ref, q.board])), tmpl: '', title: '', body: '', who, prio: 1, kind: ASK_KINDS[0], key: idem(), failed: false } }

  return Boolean(ba.create && ba.create.ref === NEW_REF)
}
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

  const payload = { idempotency_key: x.key, task_kind: x.kind, title, instruction: x.body.trim() || title, profile: x.who, priority: x.prio }

  // parity-projects: the Project field (the board's own project to start with); "No project" names none, and the console's current board takes it
  if (x.proj) {
    payload.project_id = x.proj

    if (x.boards[x.proj]) payload.board = x.boards[x.proj]
  }

  perform({ what: 'create', c: { id: '', board: '', title }, w: ['POST', '/native-dispatches', payload], after: () => { ba.create = null }, fail: () => { if (ba.create) ba.create.failed = true } })
}
// ---- drawing
const field = { ...line, display: 'block', width: '100%', boxSizing: 'border-box', padding: '0.45rem 0.6rem', font: 'inherit', fontSize: '0.82rem', fontWeight: 400, background: 'var(--ui-bg-editor, transparent)', color: 'var(--ui-text-primary)' }
const tiny = { ...button, minHeight: tapMin('1.9rem'), padding: '0 0.65rem', fontSize: '0.78rem' }
const kicker = { ...muted, fontSize: '0.72rem', fontWeight: 600 }
const idle = () => !ba.busy && !ba.flow
// A new line for a write (above all a refusal) is brought into view once, where the press was, not left above the fold of a long column: every redraw after that leaves the scroll alone.
let NOTE_SEEN = 0
const seeNote = el => {
  const n = ba.note

  if (!el || !n || n.ts === NOTE_SEEN) return

  NOTE_SEEN = n.ts

  if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest' })
}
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

  return h('div', { ref: seeNote, style: flex('0.25rem') }, ...out)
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
  const toggle = fixed ? null : h('button', { type: 'button', 'aria-expanded': open ? 'true' : 'false', 'aria-label': t.baActionsFor(title), disabled: Boolean(holding) || (!open && !idle()), title: t.baActions, style: { background: 'none', border: 0, borderRadius: '0.4rem', minWidth: tapMin('1.6rem'), minHeight: tapMin('1.6rem'), padding: 0, fontSize: '1.1rem', lineHeight: 1, fontWeight: 700, color: open ? PRIMARY : T3, cursor: 'pointer' }, ...ring, ref: el => { if (el) ba.tog.set(k, el); else ba.tog.delete(k) }, onClick: redo(() => { ba.menu = open ? '' : k; ba.sub = null; ba.prev = null }) }, '\u22EF')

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
      h(CardExtras, { key: 'ex', c, t, w, url, fixed, off }),
      fixed ? null : consoleBtn() // parity-projects: the card page already has its own "Open in the console" above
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
    briefButton(x, w),
    h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.6rem' } },
      labelBox(t.baNewFor, h('select', { value: x.who, style: button, ...ring, onChange: e => editCreate('who', e && e.target ? e.target.value : '') }, ...list.map(n => h('option', { key: n, value: n }, (names.length && d.names.get(n)) || cap1(n))))),
      labelBox(t.baNewKind, h('select', { value: x.kind, style: button, ...ring, onChange: e => editCreate('kind', e && e.target ? e.target.value : '') }, ...ASK_KINDS.map(n => h('option', { key: n, value: n }, t.baKinds[n])))),
      labelBox(t.baSubPrio, h('select', { value: String(x.prio), style: button, ...ring, onChange: e => editCreate('prio', Number(e && e.target ? e.target.value : 1)) }, ...[3, 2, 1, 0].map(n => h('option', { key: n, value: String(n) }, t.baPrio[n])))),
      projectSelect(x, d, w)),
    hidden.length ? h('p', { role: 'status', style: { ...warn, margin: 0, fontSize: '0.78rem' } }, t.ansBad(hidden.slice(0, 10).join(', '))) : null,
    chars(x.body).length > MAX_ASK * 0.8 ? h('span', { style: { ...muted, fontSize: '0.72rem' } }, t.ansCount(chars(x.body).length, MAX_ASK)) : null,
    h('p', { style: { ...muted, margin: 0, fontSize: '0.78rem' } }, t.baNewNote),
    h('div', { style: { display: 'flex', gap: '0.4rem' } },
      h('button', { type: 'button', disabled: !ok, style: { ...tiny, ...(ok ? { background: tint(PRIMARY, 10), borderColor: PRIMARY, fontWeight: 700 } : { opacity: 0.5 }) }, ...ring, onClick: sendCreate }, t.baNewGo),
      btn(t.baCancel, closeCreate, 'x', tiny)),
    String(x.title).trim() ? null : h('p', { key: 'need', style: { ...muted, margin: 0, fontSize: '0.78rem' } }, t.ptNeedTitle))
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
// ---- parity-projects (M604): Watch and Stop watching of a card, and one new project note. Both are written here, through `door`, like every other write of the page.
const watchCard = (c, on) => perform({ what: on ? 'watch' : 'unwatch', c, w: [on ? 'POST' : 'DELETE', `${taskPath(c)}/watch${bq(c.board)}`, on ? {} : undefined], opt: { watch: on }, after: () => { ba.menu = '' } })
// ---- a new project note on the Overview: POST /projects/{ref}/notes {title, text}, the text starting with "# title" as the console's own editor does. One press to ask, one to save; no edit, rename or delete here.
const NT = { ref: '', open: false, step: 'edit', title: '', text: '', busy: false, said: null }
const ntReset = ref => {
  if (NT.ref !== ref && !NT.busy) Object.assign(NT, { ref, open: false, step: 'edit', title: '', text: '', said: null })
}
// The first line is the title as a heading; a title that already starts with a heading mark ("## Plan") is that heading as typed, not "# ## Plan".
const ntBody = () => {
  const title = NT.title.trim().replace(/\s+/g, ' ')

  return { title, text: `${/^#{1,6}\s/.test(title) ? '' : '# '}${title}\n\n${NT.text}` }
}
async function saveNote(d) {
  const b = ntBody()

  if (NT.busy || !b.title || chars(b.text).length > MAX_NOTE_TEXT || chars(b.title).length > MAX_NOTE_TITLE || badIn(b.title + b.text).length) return

  NT.busy = true
  NT.said = null
  tell()

  let ok = false

  try {
    await door('POST', `/projects/${enc(d.ref)}/notes`, b)
    ok = true
    NT.said = { kind: 'ok', title: b.title }
    NT.open = false
    NT.title = NT.text = ''
  } catch (err) {
    NT.said = { kind: baKind(err), err, title: b.title }
  }

  NT.step = 'edit'
  NT.busy = false
  tell()

  if (ok && queryClient && queryClient.refetchQueries) queryClient.refetchQueries({ queryKey: [ID, 'overview'], type: 'active' })
}
// <<< board-actions
// >>> parity-projects (M604): the Projects screens brought level with the console: the card menu's Watch / Details / Chat about it, Archived, Trash, Watching, the All projects board, the New card's Project and brief template,
// the New note form. This block only reads (GET through `get`) and draws; its three writes (Watch, Stop watching, a new note) are at the foot of the board-actions block and go through `door` like the rest.
const MAX_NOTE_TITLE = 200
const MAX_NOTE_TEXT = 100000
const WT = { keys: new Set(), known: false } // the watched cards (GET /watches), rebuilt on every draw of a page that asked for them
const PV = { ref: '', view: 'board', hint: '', all: false, chip: '' } // memory only: the list shown over a project, the hint open on a row, All projects and its chip
const pvReset = ref => {
  if (PV.ref !== ref) {
    PV.ref = ref
    PV.view = 'board'
    PV.hint = ''
  }
}
async function watchRead() {
  const a = await get('/watches')

  if (!isObj(a) || !Array.isArray(a.watches)) throw new Error('the watched missions are not a list')

  return {
    rows: a.watches.filter(r => isObj(r) && text(r.task_id)).slice(0, 500).map(r => ({
      board: text(r.board).slice(0, 100), id: text(r.task_id).slice(0, 200), title: cut(text(r.title).trim(), MAX_TITLE), status: text(r.status).slice(0, 30), readable: r.readable !== false, at: stamp(r.created_at)
    }))
  }
}
// Asked only while something on the page needs to know (an open menu, the Watching list, a card page): one more read, no timer.
const useWatches = on => {
  const scope = useScope()
  const q = useQuery({ queryKey: [ID, 'pwatch', scope], queryFn: watchRead, enabled: Boolean(on), staleTime: 50000, refetchOnWindowFocus: false, retry: 0 })

  WT.known = Boolean(q.data)
  WT.keys = new Set(q.data ? q.data.rows.map(r => `${r.board}:${r.id}`) : [])

  return q
}
const isW = c => {
  const x = ovl(c)

  return x.watch !== undefined ? x.watch === true : WT.keys.has(ckey(c))
}
// "Chat about it": a draft in the app's chat with the card's agent, never sent; only where the app can do it.
const chatAbout = (c, t, url) => discuss(c.who || 'default', c.title || t.cardUntitled, c.line || c.title || t.cardUntitled, t.pvChatHead, url ? goTo(url) : null)
// Watch, Details and Chat about it in the card's menu (Details only on a board: the card page is the details).
function CardExtras({ c, t, w, url, fixed, off }) {
  const on = isW(c)
  const go = fixed ? null : openCard(c.board, c.id)
  const kids = [
    WT.known ? h('button', { key: 'wa', type: 'button', disabled: off, 'aria-pressed': on ? 'true' : 'false', style: tiny, ...ring, onClick: () => watchCard(c, !on) }, on ? w('Stop watching') : w('Watch')) : null,
    go ? btn(w('Details'), go, 'dt', tiny) : null,
    canChat() ? h('button', { key: 'ch', type: 'button', disabled: off || answering(), style: tiny, ...ring, onClick: () => chatAbout(c, t, url) }, w('Chat about it')) : null
  ].filter(Boolean)

  return kids.length ? h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.3rem' } }, ...kids) : null
}
// ---- the brief template and the Project field of a new card (the console's New mission dialog)
const BRIEF_FIVE = [['Goal', 'one sentence: the result you want'], ['Context', 'who it is for, which docs to read, what I already know'], ['Constraints', 'length, voice, budget, what not to do'], ['Decisions that come back to me', 'money, customers, direction'], ['Done looks like', 'the output, where it lives, its state']]
const BRIEF_FIVE_TEXT = BRIEF_FIVE.map(([a, b]) => `${a}: [${b}]`).join('\n')
// An empty description becomes the template; words typed are kept and the template goes under them; nothing is done when the five parts are there or there is no room.
const briefFor = (body, w) => {
  const typed = String(body || '')

  if (!typed.trim()) return { put: BRIEF_FIVE_TEXT, reason: '' }

  const lines = typed.split('\n').map(l => l.trim())

  if (BRIEF_FIVE.every(([a]) => lines.some(l => l.startsWith(`${a}:`)))) return { put: typed, reason: w('The description already has the five parts.') }

  const next = `${typed.replace(/\s+$/, '')}\n\n${BRIEF_FIVE_TEXT}`

  return chars(next).length > MAX_ASK ? { put: typed, reason: w('The description has no room left for the template.') } : { put: next, reason: '' }
}
const briefButton = (x, w) => h('div', { key: 'br', style: flex('0.2rem') },
  btn(w('Use the brief template'), () => { const r = briefFor(x.body, w); x.tmpl = r.reason; editCreate('body', r.put, MAX_ASK) }, 'bt', { ...tiny, alignSelf: 'flex-start' }),
  x.tmpl ? h('span', { role: 'status', style: { ...muted, fontSize: '0.72rem' } }, x.tmpl) : null)
const projectSelect = (x, d, w) => labelBox(w('Project'), h('select', { value: x.proj, style: button, ...ring, onChange: e => editCreate('proj', e && e.target ? e.target.value : '') },
  h('option', { key: '', value: '' }, w('No project')), ...((d && d.projects) || []).map(q => h('option', { key: q.ref, value: q.ref }, q.name))))
// ---- the switch of the board page, the lists, the All projects board
const segBtn = (on, label, go, key) => h('button', { key, type: 'button', 'aria-pressed': on ? 'true' : 'false', style: { border: 0, borderRadius: '0.45rem', minHeight: tapMin('1.9rem'), padding: '0 0.8rem', fontSize: '0.85rem', fontWeight: on ? 700 : 500, cursor: 'pointer', background: on ? CARD : 'transparent', color: PRIMARY, boxShadow: on ? '0 1px 2px color-mix(in srgb, var(--ui-text-primary) 10%, transparent)' : 'none' }, ...ring, onClick: go }, label)
const segGroup = (key, ...kids) => h('div', { key, role: 'group', style: { display: 'inline-flex', flexWrap: 'wrap', padding: '0.15rem', borderRadius: '0.6rem', background: 'var(--ui-bg-secondary)', gap: '0.1rem' } }, ...kids)
const pvTabs = (t, w) => segGroup('pt', ...[['board', w('Board')], ['archived', w('Archived')], ['trash', w('Trash')], ['watching', w('Watching')]].map(([v, label]) => segBtn(PV.view === v, label, redo(() => { PV.view = v; PV.hint = '' }), v)))
const allSwitch = (t, w) => segGroup('al', segBtn(!PV.all, t.projectsTitle, redo(() => { PV.all = false }), 'p'), segBtn(PV.all, w('All projects'), redo(() => { PV.all = true }), 'a'))
// Every project's cards on one board with the project chips, as the console's All projects: a chip is a project and the number of its open cards.
function allBoards(d, t, w, wide) {
  const all = [...d.projects.flatMap(p => (d.cards.get(p.ref) || []).map(c => ({ ...c, proj: p.ref, pname: p.name }))), ...d.loose.map(c => ({ ...c, proj: '', pname: '' }))]
  const open = list => list.filter(c => c.lane && c.lane !== 'done').length
  const chosen = PV.chip === NONE ? NONE : d.projects.some(p => p.ref === PV.chip) ? PV.chip : ''
  const chips = [{ key: '', label: w('All projects'), n: open(all), dot: '' }, ...d.projects.map(p => ({ key: p.ref, label: p.name, n: open(all.filter(c => c.proj === p.ref)), dot: p.color || toneOf(p.ref) })), d.loose.length ? { key: NONE, label: w('No project'), n: open(d.loose), dot: '' } : null]
    .filter(x => x && (x.key === '' || x.key === chosen || x.n > 0))
  const cards = all.filter(c => !chosen || (chosen === NONE ? !c.proj : c.proj === chosen))

  return h('div', { key: 'ab', style: flex('0.75rem') },
    h('div', { role: 'group', 'aria-label': w('All projects'), style: { display: 'flex', flexWrap: 'wrap', gap: '0.4rem' } }, chips.map(x => h('button', { key: x.key || '*', type: 'button', 'aria-pressed': x.key === chosen ? 'true' : 'false', style: { ...button, minHeight: tapMin('1.9rem'), fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', ...(x.key === chosen ? { background: 'var(--ui-bg-secondary)', borderColor: 'var(--ui-stroke-primary)', fontWeight: 700 } : null) }, ...ring, onClick: redo(() => { PV.chip = x.key }) },
      x.dot ? h('span', { 'aria-hidden': 'true', style: { width: '0.5rem', height: '0.5rem', borderRadius: '50%', background: x.dot } }) : null,
      h('span', { dir: 'auto', style: wrap }, x.label), h('span', { style: { ...muted, fontVariantNumeric: 'tabular-nums' } }, String(x.n))))),
    cards.length ? h(PBoard, { cards, t, w, d, wide }) : h('p', { role: 'status', style: muted }, t.boardEmpty))
}
// Archived and Trash of one project: GET /kanban/board?board=<its board>&include_archived=true and GET /kanban/trash, each read on its own so one failing leaves the other.
async function listsRead(p) {
  const one = path => get(path).then(v => ({ v }), e => ({ e }))
  const [a, tr] = await Promise.all([p.board ? one(`/kanban/board?board=${enc(p.board)}&include_archived=true`) : Promise.resolve({ v: null }), one('/kanban/trash')])
  const arch = []
  const cols = !a.e && isObj(a.v) && Array.isArray(a.v.columns) ? a.v.columns : null

  for (const col of cols || []) {
    for (const k of isObj(col) && Array.isArray(col.tasks) ? col.tasks : []) {
      if (isObj(k) && text(k.id) && text(k.status || col.name) === 'archived' && arch.length < MAX_BOARD_CARDS) arch.push(cardOfBoard({ ...k, board: text(k.board) || p.board }, 'archived'))
    }
  }

  const tv = !tr.e && isObj(tr.v) ? tr.v : null
  const mine = list => (Array.isArray(list) ? list : []).filter(r => isObj(r) && text(r.task_id) && text(r.board) === p.board).slice(0, 500)
  const row = r => ({ board: text(r.board).slice(0, 100), id: text(r.task_id).slice(0, 200), title: cut(text(r.title).trim(), MAX_TITLE), at: stamp(r.trashed_at), who: text(r.assignee).slice(0, MAX_LABEL), why: cut(text(r.reason), 200) })
  const trash = mine(tv && tv.trash).map(row)
  const unver = mine(tv && tv.unverified).map(row)
  const inTrash = new Set([...trash, ...unver].map(r => r.id))

  return { archived: arch.filter(c => !inTrash.has(c.id)), trash, unver, left: mine(tv && tv.reconciled).length, errA: p.board ? a.e || (cols ? null : new Error('the board is not an answer')) : null, errT: tr.e || (tv ? null : new Error('the trash is not an answer')) }
}
function PvList({ view, p, d, t, w, wq }) {
  const scope = useScope()

  pfScope(scope, p.ref)
  useEffect(() => pfLeave, [])
  const lq = useQuery({ queryKey: [ID, 'plists', scope, p.ref], queryFn: () => listsRead(p), enabled: view !== 'watching', staleTime: 30000, refetchOnWindowFocus: false, retry: 0 })
  const L = lq.data
  const name = x => (d.names && d.names.get(x)) || cap1(x)
  const item = (c, sub, actions) => h('li', { key: ckey(c), style: { ...flex('0.4rem'), listStyle: 'none', padding: '0.6rem 0.75rem', border: STROKE, borderRadius: '0.75rem', background: CARD } },
    h('div', { style: { display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' } },
      h('span', { style: flex('0.1rem', { flex: '1 1 12rem' }) },
        asLink(c.title || t.cardUntitled, openCard(c.board, c.id), c.title || t.cardUntitled, { fontWeight: 600, fontSize: '0.92rem' }),
        sub ? h('span', { dir: 'auto', style: { ...muted, ...wrap, fontSize: '0.75rem' } }, sub) : null),
      ...actions),
    actions.length ? pfPanel(c, t) : null)
  const list = (rows, empty) => (rows.length ? h('ul', { key: 'ul', style: flex('0.5rem', { margin: 0, padding: 0 }) }, rows) : h('p', { key: 'em', role: 'status', style: muted }, empty))
  const subOf = (who, at) => [who ? name(who) : '', at > 0 ? ago(t, at) : ''].filter(Boolean).join(' · ')
  let head
  let body

  if (view === 'watching') {
    const rows = wq && wq.data ? wq.data.rows.filter(r => r.board === p.board && isW({ board: r.board, id: r.id })) : []

    head = w('Missions you watch. A change on one is a row in the bell.')
    body = wq && wq.isError && !wq.data ? failed(t, 'e', 'pvListFailed', wq.error, warn)
      : !wq || !wq.data ? h('p', { key: 'l', role: 'status', style: muted }, w('Reading the watched missions'))
        : list(rows.map(r => item({ board: r.board, id: r.id, title: r.title }, [r.readable ? statusWord(w, r.status) : w('not read'), r.at > 0 ? ago(t, r.at) : ''].filter(Boolean).join(' · '),
          [h('button', { key: 'sw', type: 'button', disabled: !idle(), style: tiny, ...ring, onClick: () => watchCard({ board: r.board, id: r.id, title: r.title }, false) }, w('Stop watching'))])), w('You are not watching a mission.'))
  } else {
    const loading = lq.isError && !L ? failed(t, 'e', 'pvListFailed', lq.error, warn) : !L ? h('p', { key: 'l', role: 'status', style: muted }, view === 'trash' ? w('Reading Trash') : t.projectsLoading) : null

    if (view === 'archived') {
      head = w('Missions taken off the board. They keep their history; restore one to put it back on the board.')
      body = loading || (L.errA ? failed(t, 'e', 'pvListFailed', L.errA, warn)
        : list(L.archived.map(c => item(c, subOf(c.who, c.at), [pfRestoreBtn(c, t), pfForeverBtn(c, t)])), w('No archived missions.')))
    } else {
      head = w('Missions you deleted. Restore one to put it back on the board, or delete it forever.')
      body = loading || (L.errT ? failed(t, 'e', 'pvListFailed', L.errT, warn)
        : [list(L.trash.map(r => item(r, [subOf(r.who, 0), r.at > 0 ? w('deleted {when}', { when: ago(t, r.at) }) : ''].filter(Boolean).join(' · '), [pfRestoreBtn(r, t), pfForeverBtn(r, t)])), w('Trash is empty.')),
          ...L.unver.map(r => h('p', { key: `u:${r.id}`, dir: 'auto', style: { ...muted, ...wrap, fontSize: '0.8rem', margin: 0 } }, `${r.title || r.id}: ${r.why || w('not read')}`))])
    }
  }

  return h('section', { key: 'pv', 'aria-label': view === 'watching' ? w('Watching') : view === 'archived' ? w('Archived missions') : w('Trash'), style: flex('0.6rem') },
    h('p', { style: { ...muted, margin: 0, fontSize: '0.8rem' } }, head), pfNote(t), body)
}
function NewNote({ d, t, w }) {
  const n = NT
  const b = ntBody()
  const bad = badIn(n.title + n.text)
  const ok = Boolean(b.title) && !bad.length && chars(b.text).length <= MAX_NOTE_TEXT && chars(b.title).length <= MAX_NOTE_TITLE && !n.busy
  const said = n.said
    ? (said2 => (said2.kind === 'ok'
      ? h('p', { key: 'sd', role: 'status', dir: 'auto', style: { ...bold, ...wrap, fontSize: '0.85rem' } }, t.baOk.note(said2.title))
      : h('div', { key: 'sd', style: flex('0.2rem') },
        h('p', { role: 'status', dir: 'auto', style: { ...warn, ...wrap, fontSize: '0.85rem' } }, `${said2.title}: ${t.baNo[said2.kind] || t.baNo.fail}`),
        h('details', { style: { fontSize: '0.75rem', color: 'var(--ui-text-tertiary)' } }, h('summary', { style: { cursor: 'pointer' } }, t.details), h('span', { dir: 'auto', style: { overflowWrap: 'anywhere', display: 'block' } }, causeOf(t, said2.err))))))(n.said)
    : null
  let form = null

  if (!n.open) form = btn(w('New note'), redo(() => { n.open = true; n.said = null }), 'nn', { ...button, alignSelf: 'flex-start' })
  else if (n.step === 'sure') {
    form = h('div', { key: 'sure', style: { ...flex('0.5rem'), padding: '0.7rem 0.8rem', border: STROKE, borderRadius: '0.7rem', background: PANEL } },
      h('p', { dir: 'auto', style: { ...bold, ...wrap, fontSize: '0.85rem' } }, t.pvNoteSure(b.title)),
      h('div', { style: { display: 'flex', gap: '0.4rem' } },
        h('button', { type: 'button', disabled: !ok, style: { ...tiny, ...(ok ? { background: tint(PRIMARY, 10), borderColor: PRIMARY, fontWeight: 700 } : { opacity: 0.5 }) }, ...ring, onClick: () => saveNote(d) }, t.pvNoteGo),
        btn(t.baBack, redo(() => { n.step = 'edit' }), 'bk', tiny)))
  } else {
    form = h('div', { key: 'form', 'data-tools': '1', style: { ...flex('0.5rem'), padding: '0.7rem 0.8rem', border: STROKE, borderRadius: '0.7rem', background: PANEL } },
      labelBox(w('Title'), h('input', { type: 'text', dir: 'auto', value: n.title, style: field, ...ring, onChange: e => { n.title = capTo(e && e.target ? String(e.target.value).replace(/[\r\n]+/g, ' ') : '', MAX_NOTE_TITLE); tell() } })),
      labelBox(t.baBodyLabel, h('textarea', { rows: 6, dir: 'auto', value: n.text, style: { ...field, resize: 'vertical' }, ...ring, onChange: e => { n.text = capTo(e && e.target ? String(e.target.value) : '', MAX_NOTE_TEXT - 300); tell() } })),
      bad.length ? h('p', { role: 'status', style: { ...warn, margin: 0, fontSize: '0.78rem' } }, t.ansBad(bad.slice(0, 10).join(', '))) : null,
      h('div', { style: { display: 'flex', gap: '0.4rem' } },
        h('button', { type: 'button', disabled: !ok, style: { ...tiny, ...(ok ? null : { opacity: 0.5 }) }, ...ring, onClick: redo(() => { n.step = 'sure' }) }, t.baSave),
        btn(t.baCancel, redo(() => { n.open = false; n.step = 'edit' }), 'cx', tiny)),
      String(n.title).trim() ? null : h('p', { key: 'need', style: { ...muted, margin: 0, fontSize: '0.78rem' } }, t.ptNeedTitle))
  }

  return h('div', { key: 'nn', style: flex('0.5rem') }, said, form)
}
// <<< parity-projects

// >>> parity-passkey-free (M608): Restore and Delete forever of a card in Archived or Trash, and Edit About on the Overview. The owner decided that the console asks no passkey for
// these three (from the browser or this app: the console cannot tell them apart). Each is one press, one confirm line, one request, never retried, never from a timer or a page load.
// The two card writes go through `door` (the allow-list above: POST .../restore and DELETE .../{id}); the console decides and its own words are shown as they come (a limit, a card not in Trash).
// About is written by Hermes itself (`projects.update`, the way the console's own editor does it, through the app's gateway door) and then recorded in the console's log (POST /projects/{ref}/edits).
const PF_ABOUT_MAX = 20000
// M610: the state belongs to one project in one scope (profile and gateway): `scope` is checked on every render, and a banner, a confirm line or a draft never moves to another.
const PF = { scope: '', key: '', kind: '', typed: '', busy: false, said: null, done: new Set(), about: { scope: '', ref: '', open: false, step: 'edit', draft: '', busy: false, said: null } }
const pfScope = (scope, ref) => {
  if (PF.scope !== `${scope}|${ref}` && !PF.busy) Object.assign(PF, { scope: `${scope}|${ref}`, key: '', typed: '', said: null, done: new Set() })
}
const pfLeave = () => { PF.said = null; PF.key = ''; PF.typed = ''; PF.done = new Set(); PF.scope = '' }
const pfClean = err => {
  const raw = String((isObj(err) && err.message) || err || '')
  let msg = raw
  const j = /\{[\s\S]*\}/.exec(raw)

  if (j) {
    try {
      const d = JSON.parse(j[0])
      const x = isObj(d) ? (isObj(d.detail) ? d.detail.message : d.detail) : null

      if (typeof x === 'string' && x) msg = x
    } catch (e) {
      msg = raw
    }
  }

  return cut(msg.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim(), 300)
}
const pfOpen = (kind, c) => {
  if (PF.busy) return

  Object.assign(PF, { key: ckey(c), kind, typed: '', said: null })
  tell()
}
const pfShut = () => {
  if (PF.busy) return

  PF.key = ''
  tell()
}
async function pfGo(c) {
  if (PF.busy || PF.key !== ckey(c) || (PF.kind === 'forever' && PF.typed.trim().toLowerCase() !== 'delete')) return

  const kind = PF.kind
  const at = PF.scope
  let result = 'ok'
  let err = null

  PF.busy = true
  PF.said = null
  tell()

  try {
    await (kind === 'restore' ? door('POST', `${taskPath(c)}/restore${bq(c.board)}`) : door('DELETE', `${taskPath(c)}${bq(c.board)}`))
  } catch (e) {
    result = baKind(e)
    err = e
  }

  if (PF.scope === at) { // the list was left or the scope changed meanwhile: nothing is shown on another project's list
    PF.said = { kind: result, what: kind, title: c.title, err }
    if (result === 'ok') PF.done.add(ckey(c)) // the row reads Done, and cannot be pressed again, until the lists are read again
  }

  PF.key = ''
  PF.busy = false
  tell()

  if (queryClient && queryClient.refetchQueries) for (const k of ['pboard', 'card', 'pwatch', 'plists']) queryClient.refetchQueries({ queryKey: [ID, k], type: 'active' })
}
const pfDoneBtn = (c, t) => (PF.done.has(ckey(c)) ? h('button', { key: 'done', type: 'button', disabled: true, style: { ...tiny, opacity: 0.6 } }, t.pfDone) : null)
const pfRestoreBtn = (c, t) => pfDoneBtn(c, t) || h('button', { key: 'restore', type: 'button', disabled: PF.busy, 'aria-label': `${t.pfRestore}: ${c.title || t.cardUntitled}`, style: tiny, ...ring, onClick: () => pfOpen('restore', c) }, t.pfRestore)
const pfForeverBtn = (c, t) => (PF.done.has(ckey(c)) ? null : h('button', { key: 'forever', type: 'button', disabled: PF.busy, 'aria-label': `${t.pfForever}: ${c.title || t.cardUntitled}`, style: { ...tiny, color: 'var(--ui-red, var(--ui-text-secondary))' }, ...ring, onClick: () => pfOpen('forever', c) }, t.pfForever))
// The confirm line under the row it is about. Delete forever asks for the word "delete" typed, as it cannot be undone.
const pfPanel = (c, t) => {
  if (PF.key !== ckey(c)) return null

  const forever = PF.kind === 'forever'
  const ok = !PF.busy && (!forever || PF.typed.trim().toLowerCase() === 'delete')
  const title = c.title || t.cardUntitled

  return h('div', { key: 'pf', 'data-tools': '1', style: { ...flex('0.45rem'), padding: '0.6rem 0.75rem', border: STROKE, borderRadius: '0.6rem', background: PANEL } },
    h('p', { dir: 'auto', style: { ...bold, ...wrap, fontSize: '0.85rem' } }, forever ? t.pfSureForever(title) : t.pfSureRestore(title)),
    forever ? labelBox(t.pfType, h('input', { type: 'text', dir: 'auto', autoComplete: 'off', value: PF.typed, autoFocus: true, style: { ...field, maxWidth: '14rem' }, ...ring, onChange: e => { PF.typed = capTo(e && e.target ? String(e.target.value) : '', 20); tell() } })) : null,
    h('div', { style: { display: 'flex', gap: '0.4rem' } },
      h('button', { type: 'button', disabled: !ok, autoFocus: !forever, 'aria-label': `${forever ? t.pfForever : t.pfRestore}: ${title}`, style: { ...tiny, ...(ok ? { background: tint(PRIMARY, 10), borderColor: PRIMARY, fontWeight: 700 } : { opacity: 0.5 }) }, ...ring, onClick: () => pfGo(c) }, forever ? t.pfForever : t.pfRestore),
      h('button', { type: 'button', disabled: PF.busy, style: tiny, ...ring, onClick: pfShut }, t.baCancel)))
}
// The last result, above the list: done, or the console's own words (a limit, "move it to Trash first"), or that it may or may not have gone.
const pfNote = t => {
  const s = PF.said

  if (!s) return null
  if (s.kind === 'ok') return h('p', { key: 'pfn', role: 'status', dir: 'auto', style: { ...bold, ...wrap, fontSize: '0.85rem' } }, s.what === 'restore' ? t.pfOkRestore(s.title) : t.pfOkForever(s.title))

  const why = s.kind === 'unsure' ? t.pfUnsure : pfClean(s.err) || t.noCause

  return h('p', { key: 'pfn', role: 'status', dir: 'auto', style: { ...warn, ...wrap, fontSize: '0.85rem' } }, `${s.title || ''}: ${t.pfNot} ${why}`)
}
async function pfSaveAbout(d) {
  const a = PF.about
  const after = a.draft.trim()

  if (a.busy || !d.pid || typeof d.raw !== 'string' || !host || typeof host.request !== 'function' || badIn(a.draft).length || chars(a.draft).length > PF_ABOUT_MAX || after === d.raw.trim()) return

  let result = 'ok'
  let err = null

  a.busy = true
  a.said = null
  tell()

  try {
    await within(host.request('projects.update', { id: d.pid, description: after }), BA_LIMIT)
  } catch (e) {
    result = isObj(e) && Number.isFinite(e.code) ? 'fail' : baKind(e) // a gateway error with its own code is a plain no; no reply at all may have been done
    err = e
  }

  if (result === 'ok') {
    try {
      await door('POST', `/projects/${enc(d.ref)}/edits`, { action: 'notes', before: d.raw, after })
    } catch (e) {
      result = 'log'
    }

    a.open = false
  }

  a.said = { kind: result, err }
  a.step = 'edit'
  a.busy = false
  tell()

  if (result === 'ok' || result === 'log') {
    if (queryClient && queryClient.refetchQueries) queryClient.refetchQueries({ queryKey: [ID, 'overview'], type: 'active' })
  }
}
function AboutEdit({ d, t }) {
  const a = PF.about
  const scope = useScope()

  useEffect(() => () => { if (!PF.about.busy) Object.assign(PF.about, { scope: '', ref: '', open: false, step: 'edit', draft: '', said: null }) }, [])

  if ((a.ref !== d.ref || a.scope !== scope) && !a.busy) Object.assign(a, { ref: d.ref, scope, open: false, step: 'edit', draft: '', said: null })

  const can = typeof d.raw === 'string' && Boolean(d.pid) && !d.archived && Boolean(host) && typeof host.request === 'function'
  const bad = badIn(a.draft)
  const ok = can && !a.busy && !bad.length && chars(a.draft).length <= PF_ABOUT_MAX && a.draft.trim() !== (d.raw || '').trim()
  const s = a.said
  const said = s
    ? h('p', { key: 'sd', role: 'status', dir: 'auto', style: { ...(s.kind === 'ok' || s.kind === 'log' ? bold : warn), ...wrap, fontSize: '0.85rem' } },
      s.kind === 'ok' ? t.pfAboutOk : s.kind === 'log' ? t.pfAboutLog : `${t.pfAboutNot} ${s.kind === 'unsure' ? t.pfUnsure : pfClean(s.err) || t.noCause}`)
    : null
  let form = null

  if (!can) form = d.archived ? null : d.descCut ? h('p', { key: 'cut', style: { ...muted, margin: 0, fontSize: '0.78rem' } }, t.pfAboutLong) : null
  else if (!a.open) form = btn(t.pfAboutEdit, redo(() => { Object.assign(a, { open: true, step: 'edit', draft: d.raw, said: null }) }), 'ae', { ...button, alignSelf: 'flex-start' })
  else if (a.step === 'sure') {
    form = h('div', { key: 'sure', style: { ...flex('0.5rem'), padding: '0.7rem 0.8rem', border: STROKE, borderRadius: '0.7rem', background: PANEL } },
      h('p', { dir: 'auto', style: { ...bold, ...wrap, fontSize: '0.85rem' } }, t.pfAboutSure),
      h('div', { style: { display: 'flex', gap: '0.4rem' } },
        h('button', { type: 'button', disabled: !ok, style: { ...tiny, ...(ok ? { background: tint(PRIMARY, 10), borderColor: PRIMARY, fontWeight: 700 } : { opacity: 0.5 }) }, ...ring, onClick: () => pfSaveAbout(d) }, t.pfAboutGo),
        h('button', { type: 'button', disabled: a.busy, style: tiny, ...ring, onClick: redo(() => { a.step = 'edit' }) }, t.baBack)))
  } else {
    form = h('div', { key: 'form', 'data-tools': '1', style: { ...flex('0.5rem'), padding: '0.7rem 0.8rem', border: STROKE, borderRadius: '0.7rem', background: PANEL } },
      labelBox(t.projectAbout, h('textarea', { rows: 8, dir: 'auto', value: a.draft, style: { ...field, resize: 'vertical' }, ...ring, onChange: e => { a.draft = capTo(e && e.target ? String(e.target.value) : '', PF_ABOUT_MAX * 5); tell() } })), // the draft may pass the limit: the message says so and Save stays off, nothing is cut quietly
      chars(a.draft).length > PF_ABOUT_MAX ? h('p', { key: 'tl', role: 'status', style: { ...warn, margin: 0, fontSize: '0.78rem' } }, t.pfAboutTooLong(chars(a.draft).length, PF_ABOUT_MAX)) : null,
      bad.length ? h('p', { role: 'status', style: { ...warn, margin: 0, fontSize: '0.78rem' } }, t.ansBad(bad.slice(0, 10).join(', '))) : null,
      chars(a.draft).length > PF_ABOUT_MAX * 0.8 ? h('span', { style: { ...muted, fontSize: '0.72rem' } }, t.ansCount(chars(a.draft).length, PF_ABOUT_MAX)) : null,
      h('div', { style: { display: 'flex', gap: '0.4rem' } },
        h('button', { type: 'button', disabled: !ok, style: { ...tiny, ...(ok ? null : { opacity: 0.5 }) }, ...ring, onClick: redo(() => { a.step = 'sure' }) }, t.baSave),
        h('button', { type: 'button', disabled: a.busy, style: tiny, ...ring, onClick: redo(() => { a.open = false }) }, t.baCancel)))
  }

  return said || form ? h('div', { key: 'ae', style: flex('0.5rem') }, said, form) : null
}
const PFW = {
  en: {
    pfRestore: 'Restore',
    pfForever: 'Delete forever',
    pfSureRestore: n => `Restore "${n}"? It goes back on the board as To do.`,
    pfSureForever: n => `Delete "${n}" forever? Its comments, events and runs go with it. This cannot be undone.`,
    pfType: 'Type delete to confirm',
    pfOkRestore: n => `Restored "${n}" to To do.`,
    pfOkForever: n => `Deleted "${n}" forever.`,
    pfNot: 'Not done.',
    pfUnsure: 'No reply came back, so it may have been done. Read the list again before trying once more.',
    pfAboutEdit: 'Edit',
    pfAboutSure: 'Save this as the project’s About? Hermes and the squad read it first in a conversation about this project.',
    pfAboutGo: 'Save About',
    pfAboutOk: 'Saved in Hermes.',
    pfAboutLog: 'Saved in the Hermes this app is connected to; the console could not record it (is the app connected to the same host?).',
    pfAboutNot: 'Not saved.',
    pfAboutLong: 'This About is too long to edit here: edit it in Mission Control.',
    pfAboutTooLong: (n, max) => `This text is too long (${n} of ${max} characters). Shorten it to save; nothing was cut.`,
    pfDone: 'Done',
    newForMissing: n => `${n} is not in this app's list of agents, so no new mission was started for them.`,
    newForKept: n => `Your new mission draft was kept. To start one for ${n}, finish or cancel it first.`
  },
  nl: {
    pfRestore: 'Herstellen',
    pfForever: 'Voorgoed verwijderen',
    pfSureRestore: n => `"${n}" herstellen? Hij komt terug op het bord als To do.`,
    pfSureForever: n => `"${n}" voorgoed verwijderen? De opmerkingen, gebeurtenissen en runs gaan mee. Dit kan niet ongedaan worden gemaakt.`,
    pfType: 'Typ delete om te bevestigen',
    pfOkRestore: n => `"${n}" hersteld naar To do.`,
    pfOkForever: n => `"${n}" voorgoed verwijderd.`,
    pfNot: 'Niet gedaan.',
    pfUnsure: 'Er kwam geen antwoord, dus het kan gelukt zijn. Lees de lijst opnieuw voor je het nog eens probeert.',
    pfAboutEdit: 'Bewerken',
    pfAboutSure: 'Dit opslaan als de Over-tekst van het project? Hermes en het team lezen het eerst in een gesprek over dit project.',
    pfAboutGo: 'Over opslaan',
    pfAboutOk: 'Opgeslagen in Hermes.',
    pfAboutLog: 'Opgeslagen in de Hermes waarmee deze app verbonden is; de console kon het niet noteren (is de app met dezelfde host verbonden?).',
    pfAboutNot: 'Niet opgeslagen.',
    pfAboutLong: 'Deze Over-tekst is te lang om hier te bewerken: doe het in Mission Control.',
    pfAboutTooLong: (n, max) => `Deze tekst is te lang (${n} van ${max} tekens). Kort hem in om op te slaan; er is niets afgeknipt.`,
    pfDone: 'Klaar',
    newForMissing: n => `${n} staat niet in de lijst met agenten van deze app, dus er is geen nieuwe missie voor die agent gestart.`,
    newForKept: n => `Je concept voor een nieuwe missie is bewaard. Rond het af of annuleer het om er een voor ${n} te starten.`
  },
  fr: {
    pfRestore: 'Restaurer',
    pfForever: 'Supprimer définitivement',
    pfSureRestore: n => `Restaurer « ${n} » ? Elle revient sur le tableau en To do.`,
    pfSureForever: n => `Supprimer « ${n} » définitivement ? Ses commentaires, événements et exécutions partent avec. Cette action est irréversible.`,
    pfType: 'Tapez delete pour confirmer',
    pfOkRestore: n => `« ${n} » restaurée en To do.`,
    pfOkForever: n => `« ${n} » supprimée définitivement.`,
    pfNot: 'Non effectué.',
    pfUnsure: 'Aucune réponse n’est revenue : cela a peut-être été fait. Relisez la liste avant de réessayer.',
    pfAboutEdit: 'Modifier',
    pfAboutSure: 'Enregistrer ceci comme « À propos » du projet ? Hermes et l’équipe le lisent en premier dans une conversation sur ce projet.',
    pfAboutGo: 'Enregistrer',
    pfAboutOk: 'Enregistré dans Hermes.',
    pfAboutLog: 'Enregistré dans le Hermes auquel cette app est connectée ; la console n’a pas pu le noter (l’app est-elle connectée au même hôte ?).',
    pfAboutNot: 'Non enregistré.',
    pfAboutLong: 'Ce texte est trop long pour être modifié ici : faites-le dans Mission Control.',
    pfAboutTooLong: (n, max) => `Ce texte est trop long (${n} sur ${max} caractères). Raccourcissez-le pour enregistrer ; rien n’a été coupé.`,
    pfDone: 'Terminé',
    newForMissing: n => `${n} ne figure pas dans la liste d’agents de cette app : aucune nouvelle mission n’a été lancée pour cet agent.`,
    newForKept: n => `Votre brouillon de nouvelle mission a été conservé. Terminez-le ou annulez-le pour en lancer une pour ${n}.`
  }
}

for (const k of ['en', 'nl', 'fr']) Object.assign(STRINGS[k], PFW[k])
// <<< parity-passkey-free

// >>> parity-tickets-write (M602): the five writes of My Tickets, and nothing else in this block. Each is one ordinary console route with the owner's sign-in, sent once after
// one press (Park, Discard and Reject after 8 seconds with an Undo, as the console holds them; Nudge and It's fine at once, as the console sends them), never from a timer
// of its own, never from a page load, never again by itself. What the console gates behind the passkey (an answer that resumes work, Approve) is never tried here.
const PT_HOLD = 8
const PT_LIMIT = 30000
const PT_ALLOWED = new Set([
  'POST /tickets/{id}/park',
  'POST /tickets/{id}/discard',
  'POST /tickets/{id}/acknowledge',
  'POST /kanban/tasks/{id}/nudge',
  'POST /proposals/{id}/reject'
])
const PT = { gen: 0, flow: null, timer: null, seq: 0, notes: new Map(), cancelled: null }
// An id that is only dots would walk up a level in the address ('..'), so no write route is made of one; the pattern is anchored at both ends.
const dotted = path => path.split('?')[0].split('/').some(x => /^\.+$/.test(x))
// A read that was cut (partial, more rows than were sent, or at the cap) cannot say that an ask left the list.
const ptWhole = tk => ok(tk) && !tk.partial && !(tk.more > 0) && !(isObj(tk.stuck) && (tk.stuck.more > 0 || tk.stuck.partial)) && !(Array.isArray(tk.rows) && tk.rows.length >= MAX_TIX)
const ptRoute = (verb, path) => (dotted(path) ? `${verb} /refused` : `${verb} ${path.split('?')[0].replace(/^\/tickets\/[^/]+(?=\/(?:park|discard|acknowledge)$)/, '/tickets/{id}').replace(/^\/kanban\/tasks\/[^/]+(?=\/nudge$)/, '/kanban/tasks/{id}').replace(/^\/proposals\/[^/]+(?=\/reject$)/, '/proposals/{id}')}`)
// The one place these writes leave this file: one request, no retry.
async function ptDoor(verb, path, body) {
  if (!PT_ALLOWED.has(ptRoute(verb, path))) throw new Error('this page does not write there')

  const o = { method: verb, timeoutMs: PT_LIMIT }

  if (body !== undefined) o.body = body

  return within(CTX.rest(path, o), PT_LIMIT)
}
// What each press sends: the route and the body, exactly.
const ptSpec = f => {
  if (f.verb === 'park') return ['POST', `/tickets/${enc(f.ticketId)}/park`, { ask_id: f.askId, note: String(f.note || '') }]
  if (f.verb === 'discard') return ['POST', `/tickets/${enc(f.ticketId)}/discard`, { ask_id: f.askId, note: String(f.note || '') }]
  if (f.verb === 'reject') return ['POST', `/proposals/${enc(f.pid)}/reject`, { payload_hash: f.hash }]
  if (f.verb === 'nudge') return ['POST', `/kanban/tasks/${enc(f.task)}/nudge${f.board ? `?board=${enc(f.board)}` : ''}`, { action: 'nudge' }]

  return ['POST', `/tickets/${enc(f.ticketId)}/acknowledge`, undefined]
}
function ptActive() {
  return Boolean(PT.flow && PT.flow.stage !== 'result')
}
const ptStop = () => {
  if (PT.timer) clearTimeout(PT.timer)

  PT.timer = null
}
const ptMine = key => Boolean(PT.flow && PT.flow.key === key)
// The console's reply to a refused or failed press, in one kind: a plain 403 or a passkey demand is a refusal, a 429 the limit, a reply that never came (it may have been done) unsure.
const ptKind = err => {
  const code = statusOf(err)

  if (code === 429) return 'limit'
  if (code === 403) return 'refused'
  if (!code || code > 499) return 'unsure'

  return 'fail'
}
async function ptFire(flow) {
  PT.flow = { ...flow, stage: 'sending' }
  tell()

  let kind = 'ok'
  let done = null
  let cause = null

  try {
    const [verb, path, body] = ptSpec(flow)

    done = await ptDoor(verb, path, body)
  } catch (err) {
    kind = ptKind(err)
    cause = err
  }

  if (flow.gen === PT.gen) {
    PT.flow = { ...flow, stage: 'result', kind, cause, said: isObj(done) && typeof done.detail === 'string' ? cut(text(done.detail), 300) : '' }
    tell()
  }

  refresh()
}
const ptTick = flow => {
  PT.timer = setTimeout(() => {
    PT.timer = null

    if (!PT.flow || PT.flow.id !== flow.id || PT.flow.stage !== 'hold') return

    const left = flow.left - 1

    if (left > 0) {
      PT.flow = { ...flow, left }
      tell()
      ptTick(PT.flow)
    } else ptFire(flow)
  }, 1000)
}
// One press. The held verbs (park, discard, reject) wait PT_HOLD seconds with an Undo; nudge and It's fine go at once. Refused while another answer or press is under way.
function ptPress(spec) {
  if (busy()) return

  const flow = { ...spec, id: (PT.seq += 1), gen: PT.gen, left: PT_HOLD, stage: 'hold' }

  PT.cancelled = null
  PT.flow = flow
  tell()

  if (flow.verb === 'nudge' || flow.verb === 'acknowledge') ptFire(flow)
  else ptTick(flow)
}
function ptUndo() {
  ptStop()

  if (PT.flow && PT.flow.stage === 'hold') PT.flow = null

  tell()
}
// Leaving the page or changing the person cancels a hold: nothing is sent after the page is gone; a press already on its way cannot be taken back.
function ptLeave() {
  ptStop()
  PT.cancelled = null

  if (PT.flow && PT.flow.stage !== 'sending') PT.flow = null
}
function ptDrop() {
  PT.gen += 1
  ptStop()
  PT.flow = null
  PT.cancelled = null
  PT.notes.clear()
}
// A hold never fires unseen: when the ask or card it is about leaves the list during the wait (answered elsewhere, closed, moved on), the hold is cancelled, nothing is sent,
// and the page says so. `present` is true while the thing the press was made on is still in the list the page just read.
function ptWatch(present) {
  if (!PT.flow || PT.flow.stage !== 'hold' || present(PT.flow.key)) return

  PT.cancelled = { verb: PT.flow.verb, label: PT.flow.label }
  ptUndo()
}
// <<< parity-tickets-write

// >>> parity-tickets (M602): My Tickets and Home as the console draws them, where the app was only a subset (the audit of 23 December). The writes are in the block above.
const PTS = {
  en: {
    ptKeyAnswer: 'Sending this answer needs your passkey. Mission Control opens in your browser on this ticket and asks for it there.',
    ptKeyApprove: 'Approving needs your passkey. Mission Control opens in your browser on this ticket and asks for it there.',
    ptBrowser: 'Opens this ticket in Mission Control, in your browser.',
    ptBrowserEdit: 'Changing the payload is done in Mission Control, in your browser.',
    ptNote: 'Reason (optional)',
    ptDone: { park: 'Parked. It has left your queue, and nothing picks it up until it is unblocked.', discard: 'Discarded. The agent will not act on it.', reject: 'Rejected. Nothing will be carried out for this payload.', acknowledge: 'Noted: it is fine. Nothing was written to the board.', nudge: 'Nudged.' },
    ptFail: 'It did not go through.',
    ptUnsure: 'No reply came back, so it may have been done. Read the list again before trying once more.',
    ptLimit: 'Too many tries just now. Try again in a little while.',
    ptRefused: 'Mission Control did not accept this.',
    ptCancelled: verb => `${verb} was cancelled: the ticket changed while you waited. Nothing was sent.`,
    ptNeedTitle: 'Add a title first.',
    ptWhyHere: 'The two buttons that open Mission Control are off: its address is not known yet.',
    ptWhyReject: 'Reject needs this payload’s id and hash, and the console did not send them.',
    ptOpenFile: name => `Read ${name} here`,
  },
  nl: {
    ptKeyAnswer: 'Dit antwoord versturen vraagt om je passkey. Mission Control opent in je browser bij dit ticket en vraagt er daar om.',
    ptKeyApprove: 'Goedkeuren vraagt om je passkey. Mission Control opent in je browser bij dit ticket en vraagt er daar om.',
    ptBrowser: 'Opent dit ticket in Mission Control, in je browser.',
    ptBrowserEdit: 'De inhoud wijzigen doe je in Mission Control, in je browser.',
    ptNote: 'Reden (optioneel)',
    ptDone: { park: 'Geparkeerd. Het staat niet meer in je wachtrij en niets pakt het op tot het weer wordt gedeblokkeerd.', discard: 'Weggegooid. De agent gaat er niets mee doen.', reject: 'Geweigerd. Voor deze inhoud wordt niets uitgevoerd.', acknowledge: 'Genoteerd: het is in orde. Er is niets op het bord geschreven.', nudge: 'Aangestuurd.' },
    ptFail: 'Het is niet gelukt.',
    ptUnsure: 'Er kwam geen antwoord terug, dus het kan gedaan zijn. Lees de lijst opnieuw voordat je het nog eens probeert.',
    ptLimit: 'Even te veel pogingen. Probeer het zo nog eens.',
    ptRefused: 'Mission Control nam dit niet aan.',
    ptCancelled: verb => `${verb} is geannuleerd: het ticket veranderde terwijl je wachtte. Er is niets verstuurd.`,
    ptNeedTitle: 'Voeg eerst een titel toe.',
    ptWhyHere: 'De twee knoppen die Mission Control openen staan uit: het adres is nog niet bekend.',
    ptWhyReject: 'Weigeren heeft de id en de hash van deze inhoud nodig, en de console stuurde ze niet mee.',
    ptOpenFile: name => `${name} hier lezen`,
  },
  fr: {
    ptKeyAnswer: 'Envoyer cette réponse demande votre passkey. Mission Control s’ouvre dans votre navigateur sur ce ticket et la demande là-bas.',
    ptKeyApprove: 'Approuver demande votre passkey. Mission Control s’ouvre dans votre navigateur sur ce ticket et la demande là-bas.',
    ptBrowser: 'Ouvre ce ticket dans Mission Control, dans votre navigateur.',
    ptBrowserEdit: 'Modifier le contenu se fait dans Mission Control, dans votre navigateur.',
    ptNote: 'Motif (facultatif)',
    ptDone: { park: 'Mis en attente. Il a quitté votre file et rien ne le reprend tant qu’il n’est pas débloqué.', discard: 'Mis à l’écart. L’agent n’y donnera pas suite.', reject: 'Refusé. Rien ne sera exécuté pour ce contenu.', acknowledge: 'Noté : tout va bien. Rien n’a été écrit sur le tableau.', nudge: 'Relancé.' },
    ptFail: 'Cela n’a pas abouti.',
    ptUnsure: 'Aucune réponse n’est revenue, donc c’est peut-être fait. Relisez la liste avant de réessayer.',
    ptLimit: 'Trop d’essais à l’instant. Réessayez dans un moment.',
    ptRefused: 'Mission Control n’a pas accepté cela.',
    ptCancelled: verb => `${verb} : annulé. Le ticket a changé pendant l’attente, rien n’a été envoyé.`,
    ptNeedTitle: 'Ajoutez d’abord un titre.',
    ptWhyHere: 'Les deux boutons qui ouvrent Mission Control sont inactifs : son adresse n’est pas encore connue.',
    ptWhyReject: 'Refuser demande l’identifiant et le hash de ce contenu, et la console ne les a pas envoyés.',
    ptOpenFile: name => `Lire ${name} ici`,
  }
}
for (const k of ['en', 'nl', 'fr']) Object.assign(STRINGS[k], PTS[k])

const actsOf = a => {
  const o = {}

  for (const n of ['nudge', 'park', 'acknowledge']) {
    const x = isObj(a) && isObj(a[n]) ? a[n] : null

    o[n] = { on: Boolean(x && x.offered === true), why: x && x.offered !== true ? cut(text(x.reason).trim(), MAX_TEXT) : '' }
  }

  return o
}
// Whether the console asks for the passkey (GET /passkey/status): `required`, or the kinds it always asks for. A read that failed counts as "asks": the hint then says what is most likely true.
const useGate = () => useQuery({ queryKey: [ID, 'passkey', useScope()], queryFn: () => get('/passkey/status').then(a => ({ ok: isObj(a), required: isObj(a) && a.required === true, always: isObj(a) && Array.isArray(a.always_kinds) ? a.always_kinds.map(x => text(x)) : [] }), () => ({ ok: false, required: true, always: [] })), staleTime: 300000, refetchOnWindowFocus: false, retry: 0 })
const asks = (pk, kind) => !pk || !pk.ok || pk.required || pk.always.includes(kind)
const keyMark = () => h('svg', { key: 'key', width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', focusable: 'false', style: { flex: 'none', marginTop: '0.1rem' } }, h('circle', { cx: 8, cy: 15, r: 4 }), h('path', { d: 'M11 12l9-9M16 7l3 3' }))
// The one line under a button that hands the work to the browser: why (the key mark when it is the passkey) and what the browser will do.
const handoff = (words, passkey, k) => h('p', { key: k, 'data-handoff': passkey ? 'passkey' : 'plain', style: { ...muted, ...wrap, margin: 0, display: 'flex', alignItems: 'flex-start', gap: '0.4rem', fontSize: '0.78rem' } }, passkey ? keyMark() : null, h('span', { dir: 'auto' }, words))
const redBox = { ...wrap, margin: 0, padding: '0.6rem 0.85rem', border: `1px solid ${tint(RED, 60)}`, borderRadius: '0.5rem', background: tint(RED, 8), fontSize: '0.84rem' }
const banner = (k, words) => h('p', { key: k, role: 'status', dir: 'auto', style: redBox }, words)

// What a press shows on its card: the count of its hold with Undo, the send, then how it ended (the server's own refusal, as the console says it).
function PtState({ id, t, w }) {
  const f = ptMine(id) ? PT.flow : null

  if (!f) return null
  if (f.stage === 'hold') {
    return h('div', { style: { display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' } },
      h('span', { 'aria-hidden': 'true', style: bold }, w('{verb} in {seconds} s', { verb: w(PT_VERBS[f.verb]), seconds: f.left })),
      h('button', { type: 'button', style: small, ...ring, onClick: ptUndo }, w('Undo')),
      h('span', { 'aria-live': 'polite', style: quiet }, f.left === PT_HOLD || f.left === 3 ? w('{verb} in {seconds} s', { verb: w(PT_VERBS[f.verb]), seconds: f.left }) : ''))
  }
  if (f.stage === 'sending') return h('p', { role: 'status', style: { ...bold, fontSize: '0.875rem' } }, w('Sending'))

  return h('div', { role: 'status', style: flex('0.25rem') },
    h('p', { style: { ...(f.kind === 'ok' ? bold : warn), fontSize: '0.875rem' } }, f.kind === 'ok' ? (f.verb === 'nudge' && f.said ? f.said : t.ptDone[f.verb]) : t[{ fail: 'ptFail', unsure: 'ptUnsure', limit: 'ptLimit', refused: 'ptRefused' }[f.kind]]),
    f.kind === 'ok' || f.kind === 'unsure' || f.kind === 'limit' ? null : h('p', { dir: 'auto', style: { ...muted, ...wrap, margin: 0, fontSize: '0.78rem' } }, causeOf(t, f.cause)))
}
const PT_VERBS = { park: 'Parking', discard: 'Discarding', reject: 'Rejecting' }
// The same hold at the top of the page (wherever the row is, scrolled away or gone): what is about to be sent, with its Undo; or that it was cancelled because its ticket changed.
function HoldLine({ t, w }) {
  const f = PT.flow && PT.flow.stage === 'hold' ? PT.flow : null

  if (f) {
    return h('div', { key: 'ptheld', role: 'group', 'data-hold': 'page', style: { ...redBox, display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' } },
      h('span', { dir: 'auto', style: bold }, w('{verb} in {seconds} s', { verb: w(PT_VERBS[f.verb]), seconds: f.left }), f.label ? ` · ${cut(text(f.label), 80)}` : ''),
      h('button', { type: 'button', style: small, ...ring, onClick: ptUndo }, w('Undo')))
  }

  return PT.cancelled ? h('div', { key: 'ptcancel', role: 'status', style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' } },
    h('p', { dir: 'auto', style: { ...warn, margin: 0 } }, t.ptCancelled(w(PT_VERBS[PT.cancelled.verb]))),
    h('button', { type: 'button', style: small, ...ring, onClick: () => { PT.cancelled = null; tell() } }, t.baDismiss)) : null
}
const ptOff = () => busy()
const act = (label, onClick, key, style = button) => h('button', { key, type: 'button', disabled: !onClick, style: { ...style, ...(onClick ? null : { opacity: 0.5, cursor: 'not-allowed' }) }, ...ring, onClick: onClick || undefined }, label)

// Discard and Park of one ask of a blocked card (the console's own two, no passkey): what is typed in the answer box, or a one-line reason, goes with them.
function AskActions({ c, row, t, w, name }) {
  const box = c.fact || c.pick

  // While that answer is in Review, held or on its way, the box is the stage of it and these two wait.
  if (box && mine(box)) return null

  const said = box ? draftOf(box) : PT.notes.get(c.id) || ''
  const note = said.trim()
  const off = ptOff()
  const go = verb => () => ptPress({ verb, key: c.id, ticketId: row.key, askId: c.id, note, label: row.title })

  return h('div', { style: flex('0.4rem') },
    box ? null : h('label', { style: { ...microLabel, fontSize: '0.68rem', fontWeight: 700 } }, t.ptNote,
      h('input', { type: 'text', dir: 'auto', value: said, disabled: off, onChange: e => { PT.notes.set(c.id, capTo(String(e && e.target ? e.target.value : ''), 2000)); tell() }, style: { ...line, display: 'block', width: '100%', boxSizing: 'border-box', marginTop: '0.3rem', padding: '0.5rem 0.75rem', borderColor: 'var(--ui-stroke-primary)', font: 'inherit', fontSize: '0.86rem', fontWeight: 400, letterSpacing: 'normal', textTransform: 'none', background: 'var(--ui-bg-editor, transparent)', color: 'var(--ui-text-primary)' } })),
    h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.5rem' } },
      c.kids ? act(w('Discard'), null, 'discard') : act(w('Discard'), off ? null : go('discard'), 'discard'),
      act(w('Park'), off ? null : go('park'), 'park')),
    c.kids ? h('p', { style: { ...muted, margin: 0, fontSize: '0.78rem' } }, w("Can't discard: {n} missions are waiting on this answer. Close it as done, or park it.", { n: c.kids }, "Can't discard: {n} mission is waiting on this answer. Close it as done, or park it.")) : null,
    box ? h('p', { style: { ...muted, margin: 0, fontSize: '0.72rem' } }, w("Discard: {agent} won't act on it. Anything typed above goes with it as the reason.", { agent: name || t.untitled })) : null,
    h(PtState, { id: c.id, t, w }))
}

// An approval's own buttons: Reject is the console's (no passkey), Request changes and Approve are the browser's, and the exact payload can be read here.
function ApprovalActions({ c, row, t, w, here, pk }) {
  const off = ptOff()
  const gated = asks(pk, c.action)
  const open = UI.open.has(`x:${c.id}`)
  const canReject = Boolean(c.pid && c.hash)

  return h('div', { style: flex('0.45rem') },
    h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem 0.5rem' } },
      act(gated ? [keyMark(), ` ${t.approveHere}`] : t.approveHere, here, 'approve', { ...button, background: 'var(--ui-bg-secondary)', borderColor: 'var(--ui-stroke-primary)', fontWeight: 600 }),
      act(w('Request changes'), here, 'revise'),
      act(w('Reject'), canReject && !off ? () => ptPress({ verb: 'reject', key: c.id, pid: c.pid, hash: c.hash, label: row.title }) : null, 'reject')),
    // A button that cannot be pressed says why, in one line.
    here ? null : h('p', { key: 'why-here', dir: 'auto', style: { ...muted, ...wrap, margin: 0, fontSize: '0.78rem' } }, t.ptWhyHere),
    canReject ? null : h('p', { key: 'why-reject', dir: 'auto', style: { ...muted, ...wrap, margin: 0, fontSize: '0.78rem' } }, t.ptWhyReject),
    c.canon ? h('button', { key: 'payload', type: 'button', 'aria-expanded': open ? 'true' : 'false', style: { ...linkBtn, alignSelf: 'flex-start', color: PRIMARY, textDecoration: 'underline', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }, ...ring, onClick: () => flip(`x:${c.id}`) },
      h('svg', { width: 10, height: 10, viewBox: '0 0 10 10', 'aria-hidden': 'true', focusable: 'false', style: { transform: open ? 'rotate(90deg)' : 'none', flex: 'none' } }, h('path', { d: 'M3 1l4 4-4 4', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' })),
      w('Exact payload and hash')) : null,
    open && c.canon ? h('div', { style: { ...line, background: CARD, padding: '0.6rem 0.8rem', display: 'grid', gap: '0.4rem' } },
      h('pre', { dir: 'auto', tabIndex: 0, style: { ...wrap, margin: 0, fontFamily: MONO, fontSize: '0.75rem', whiteSpace: 'pre-wrap' } }, c.canon),
      c.hash ? h('p', { style: { ...muted, ...wrap, margin: 0, fontSize: '0.72rem', fontFamily: MONO } }, w('Payload hash {hash}', { hash: c.hash })) : null) : null,
    handoff(gated ? t.ptKeyApprove : t.ptBrowser, gated, 'a'),
    handoff(t.ptBrowserEdit, false, 'b'),
    h(PtState, { id: c.id, t, w }))
}

// A stuck mission's three answers, each the console's own and offered by it (and with its reason when it is not): Nudge and It's fine go at once, Park it after 8 seconds with an Undo.
function StuckActions({ row, c, t, w }) {
  const off = ptOff()
  const acts = c.acts || actsOf(null)
  const base = { key: row.key, ticketId: row.key, askId: c.ask, task: c.task, board: c.board, label: row.title }
  const one = (name, verb, label, style) => (acts[name].on ? act(label, off ? null : () => ptPress({ ...base, verb }), verb, style) : null)

  return h('div', { style: flex('0.4rem') },
    h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.5rem' } },
      one('nudge', 'nudge', w('Nudge'), { ...button, background: 'var(--ui-bg-secondary)', borderColor: 'var(--ui-stroke-primary)', fontWeight: 600 }),
      one('park', 'park', w('Park it'), button),
      one('acknowledge', 'acknowledge', w('It’s fine'), button)),
    ['nudge', 'park'].filter(n => !acts[n].on && acts[n].why).map(n => h('p', { key: n, dir: 'auto', style: { ...muted, ...wrap, margin: 0, fontSize: '0.78rem' } }, acts[n].why)),
    h(PtState, { id: row.key, t, w }))
}

// A path the text names, as the console draws it: shortened to ~, and a text file under ~/output opens here (read when it is pressed, never before).
// Only the home the console itself names (GET /brief answers `home`) is shortened to ~: a path under another person's home is left whole and is never offered to open
// (a `~/output/...` read would be the owner's file of that name). Until the console has said its home, nothing absolute is shortened.
let HOME_DIR = ''
const useHomeDir = () => {
  const q = useQuery({ queryKey: [ID, 'homedir', useScope()], queryFn: () => get('/brief').then(b => (isObj(b) && typeof b.home === 'string' && /^\/[^\0\n]{1,200}$/.test(b.home) ? b.home.replace(/\/+$/, '') : ''), err => {
      // GET /brief is admin-only and no route a colleague may read names the home, so a 403 is an answer (nothing is shortened for them), kept for the hour;
      // any other failure is an error, never remembered as an empty home: it is tried once more and again on the next mount.
      if (statusOf(err) === 403) return ''
      throw err
    }), staleTime: 3600000, refetchOnWindowFocus: false, retry: 1, retryDelay: 2000 })

  HOME_DIR = q && typeof q.data === 'string' ? q.data : ''

  return HOME_DIR
}
const shortHome = p => (HOME_DIR && p.startsWith(`${HOME_DIR}/`) ? `~${p.slice(HOME_DIR.length)}` : p)
const FILES = new Map()
const readable = p => /^~\/output\/./.test(p) && KIND.test(p) && !/\.(?:png|jpe?g|webp|gif|pdf)$/i.test(p)
async function openFile(p) {
  if (FILES.has(p) && FILES.get(p).s !== 'err') return

  FILES.set(p, { s: 'load' })
  tell()

  try {
    const r = await get(`/output-files?path=${enc(p)}`)

    FILES.set(p, isObj(r) && typeof r.text === 'string' ? { s: 'ok', text: cut(text(r.text), 20000), cut: r.truncated === true || r.text.length > 20000 } : { s: 'err', e: new Error('the file is not text') })
  } catch (err) {
    FILES.set(p, { s: 'err', e: err })
  }

  tell()
}
function FileBody({ p, t, w }) {
  const r = FILES.get(p)

  if (!r || r.s === 'load') return h('p', { role: 'status', style: { ...muted, margin: 0, fontSize: '0.8rem' } }, w('Reading the file'))
  if (r.s === 'err') return h('p', { role: 'status', style: { ...warn, ...wrap, fontSize: '0.8rem' } }, w('The file could not be read: {error}', { error: causeOf(t, r.e) }))

  return h('pre', { dir: 'auto', tabIndex: 0, style: { ...line, ...wrap, background: DEEP, margin: 0, padding: '0.6rem 0.8rem', maxHeight: '22rem', overflow: 'auto', fontFamily: MONO, fontSize: '0.75rem', whiteSpace: 'pre-wrap' } }, r.text + (r.cut ? ' …' : ''))
}
function PathLink({ p, label }) {
  const t = useLang()
  const w = t.w

  useHomeDir()

  const short = shortHome(p)
  const shown = UI.open.has(`f:${p}`)

  useAnswerFlow()

  if (!readable(short)) return h('code', { title: short, style: CODE_CHIP }, short)

  return h('span', { style: { display: 'inline' } },
    h('button', { type: 'button', 'aria-expanded': shown ? 'true' : 'false', 'aria-label': t.ptOpenFile(short.split('/').pop()), title: short, style: { background: 'none', border: 0, padding: 0, margin: 0, font: 'inherit', ...CODE_CHIP, color: PRIMARY, textDecoration: 'underline', cursor: 'pointer', overflowWrap: 'anywhere', textAlign: 'start' }, ...ring, onClick: () => { flip(`f:${p}`); openFile(short) } }, label || short),
    shown ? h('span', { style: { display: 'block', margin: '0.35rem 0' } }, h(FileBody, { p: short, t, w })) : null)
}
// The groups of the list "by label" (labels.js groupsOf): each ticket once, under the first of the labels picked it carries, else its most common; No label last.
const groupsOfRows = (rows, all) => {
  const count = new Map()

  for (const r of all) for (const x of r.card.labels || []) count.set(x, (count.get(x) || 0) + 1)

  const rank = [...count.keys()].sort((a, b) => count.get(b) - count.get(a) || (a < b ? -1 : 1))
  const at = x => rank.indexOf(x)
  const under = new Map()
  const none = []

  for (const r of rows) {
    const own = r.card.labels || []

    if (!own.length) { none.push(r); continue }

    const chosen = own.filter(x => UI.labels.has(x))
    const first = (chosen.length ? chosen : own).reduce((best, x) => (at(x) < at(best) ? x : best))

    under.set(first, [...(under.get(first) || []), r])
  }

  const groups = [...under.keys()].sort((a, b) => at(a) - at(b)).map(x => ({ key: x, name: x, rows: under.get(x) }))

  return none.length ? [...groups, { key: '', name: '', rows: none }] : groups
}
// Console status on Home: the two counts of /brief and native Cron's jobs (GET /cron/jobs), each as the console says it. The gateway is the host's own and has no console route.
const useCron = () => useQuery({ queryKey: [ID, 'cron', useScope()], queryFn: () => get('/cron/jobs?agent=all'), staleTime: 300000, refetchOnWindowFocus: false, retry: 0 })
const cronWords = (q, w) => {
  const d = q.data
  const jobs = isObj(d) && Array.isArray(d.jobs) ? d.jobs.filter(isObj) : null

  if (!jobs || (isObj(d) && isObj(d.errors) && Object.keys(d.errors).length)) return { v: '–', note: w('Hermes did not return cron data.'), tone: T3 }
  if (!jobs.length) return { v: w('No jobs'), note: w('Hermes reported no cron jobs for any profile.'), tone: T3 }

  const done = j => (j.state || j.status) === 'completed'
  const paused = jobs.filter(j => !done(j) && (j.paused === true || j.enabled === false || j.state === 'paused')).length
  const failing = jobs.filter(j => String(j.last_status || j.status || j.last_run_status || '').toLowerCase() === 'failed' || j.last_error || j.state === 'error').length

  return failing
    ? { v: w('{n} of {total} failing', { n: failing, total: jobs.length }), note: '', tone: RED }
    : { v: w('{n} active', { n: jobs.length - paused - jobs.filter(done).length }), note: w('None failing. {paused} paused.', { paused }), tone: GREEN }
}
function ConsoleStatus({ q, w }) {
  const cron = useCron()
  const hm = q.data
  const c = cronWords(cron, w)
  const num = n => (Number.isInteger(n) ? String(n) : '–')
  const tile = (label, value, note, tone) => h('li', { key: label, style: { listStyle: 'none', ...flex('0.15rem'), padding: '0.8rem 1rem', border: STROKE, borderRadius: '14px', background: CARD } },
    h('span', { style: { ...microLabel } }, label),
    h('span', { style: { fontSize: '1.3rem', fontWeight: 600, color: tone || PRIMARY } }, value),
    note ? h('span', { dir: 'auto', style: { ...muted, ...wrap, fontSize: '0.75rem' } }, note) : null)

  return block('status', w('Console status'), [h('ul', { key: 'm', style: { margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 13rem), 1fr))', gap: '0.75rem' } },
    tile(w('Pending approvals'), num(hm && hm.pending), w('Waiting for your yes or no'), hm && hm.pending ? ACC : null),
    tile(w('Approved, blocked'), num(hm && hm.approved), w('Approved, but nothing here can carry them out yet')),
    tile(w('Cron'), c.v, c.note, c.tone))])
}
// <<< parity-tickets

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
      banner('e', w('The needs-you lane could not be read: {error}', { error: causeOf(t, cause) })))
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

const gapGroups = gaps => {
  const out = []

  for (const g of gaps) {
    const hit = out.find(x => x.reason === g.reason && x.who === g.who)

    if (hit) hit.labels.push(g.label)
    else out.push({ reason: g.reason, who: g.who, labels: [g.label] })
  }

  return out
}
// Today's schedule: the calendar's events and the open tasks, each in its own clock; a source that was not read is named beside the ones that were.
function Schedule({ q, w, t, base }) {
  const d = q.data
  const rows = d ? d.rows.slice(0, SCHED_SHOW) : []
  const beyond = d ? d.more + d.rows.length - rows.length : 0
  let inner

  if (q.isError && !d) inner = [failed(t, 'e', 'dayError', q.error, redBox)]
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
    // parity-tickets: one sentence per reason, naming the sources it cost (the console's own): never the raw source ids.
    for (const [i, g] of gapGroups(d.gaps).entries()) inner.push(h('p', { key: `g${i}`, role: 'status', dir: 'auto', style: warn }, w('{who} could not be read for: {labels} ({reason})', { who: g.who || w('the provider'), labels: g.labels.map(x => w(x)).join(', '), reason: g.reason.startsWith('the read ') ? w(g.reason) : g.reason })))
    if (d.tasks && d.tasks.total && rows.some(r => r.id === 'action_item')) inner.push(h('p', { key: 'tk', style: quiet2 }, w("{n} open tasks from {who}, in the order the provider returns them.", { n: d.tasks.total, who: d.tasks.who || w('the provider') }, "{n} open task from {who}, in the order the provider returns them.")))
    if (q.isError) inner.push(h('p', { key: 's', role: 'status', style: warn }, t.stale))
  }

  const cal = base && screenLink(base, '#/jobs')

  return block('day', w("Today's schedule"), inner, cal ? btn(w('View full calendar →'), goTo(cal), 'cal', { ...linkBtn, color: PRIMARY, fontWeight: 700 }) : null)
}

// Recent activity: the board's newest work, newest first, each a sentence (who, what they did, the thing) with its age; a row opens its mission in the console.
function Activity({ q, w, t, base }) {
  const d = q.data
  let inner

  if (q.isError && !d) inner = [failed(t, 'e', 'feedError', q.error, redBox)]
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

  if (q.isError && !d) inner = [failed(t, 'e', 'homeBriefErr', q.error, redBox)]
  else if (!d) inner = [h('p', { key: 'l', role: 'status', style: quiet2 }, w('Reading the latest brief'))]
  else if (!d.owner) inner = [h('p', { key: 'o', role: 'status', style: quiet2 }, t.ownerTix)]
  else if (d.got === 'failed') inner = [failed(t, 'f', 'homeBriefErr', d.cause, redBox)]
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
            folds ? btn(wide ? t.lessOne : t.moreOne, () => flip(ek), `e${i}-${n}`, { ...linkBtn, alignSelf: 'flex-start', minHeight: tapMin('1.4rem'), fontSize: '0.75rem' }) : null)
        })),
        p.items.length > BRIEF_SHOW ? btn(open ? w('Show less') : t.showMore(p.items.length - BRIEF_SHOW), () => flip(k), `m${i}`, { ...linkBtn, alignSelf: 'flex-start', minHeight: tapMin('1.6rem') }) : null)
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


  if (stale) body.push(h('p', { key: 'hx', role: 'status', style: warn }, t.stale))

  if (tk && !tk.owner) calm('ownerTix')
  else if (!tk && !err) body.push(h('p', { key: 'hl', role: 'status', style: quiet2 }, w('Reading the decision queue')))
  else body.push(h(NeedsYou, { key: 'ny', tk: okT ? tk : null, err, cause: tickets.error, w, t, go: () => host.navigate(PATH), sure, partial: Boolean(tickets.isError || (tk && tk.partial)) }))

  body.push(h(Schedule, { key: 'sc', q: day, w, t, base }), h(ConsoleStatus, { key: 'cs', q: home, w }), h(Activity, { key: 'ac', q: feed, w, t, base }), h(Brief, { key: 'br', q: home, w, t, base, rows: okT ? tk.rows : [] }))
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

      attempt(() => ctx.register({ id: 'overview-page', area: ROUTES_AREA, title: STRINGS[browserLang()].projectsTitle + SUFFIX, data: { path: OVERVIEW_PATH }, render: () => h(OverviewPage, null) }))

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

// >>> habblaud-engine (GENERATED by scripts/build_app_office.py from dashboard/dist/vendor/habblaud-office.mjs and habblaud/; edit those, never this block)
/*
Habblaud's pixel-art office (https://github.com/marmottajr/habblaud, 1.0.3), with its wall art and signage, is embedded below under its licence:

MIT License

Copyright (c) 2026 Márcio Junior

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
const HABBLAUD_ART = {"art/framed/painting-abstract.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAWCAYAAAChWZ5EAAABGklEQVR42mOUUXX8zzCAgIWBgYHBztZ0QCw/dPg0xAEMDAwMD+7fGbgQgIGda5oxFaTrEGXQn1lXIAyUCGViYGD4h6HW2C6ZQURMCtMBFAGsKekfQW1MDAMMyA4BvoNBqAIaNQzvbrTQ3gH8h4IZ/v//jzWohTRqGLhrbBkYGBgYHse4E2UeyVGAaTmyMQjjZJfspL4D+A8Fk2QUMY4Y/Inwz8wrDIzQXPZfow5D/lLXehS+5Sdr6idCWKwzMjJiTQOMjOSHAMlRwIhmGz7LT/CXUNcBb683Eq2WGMvJKgfeXm9kENash2fJ//9RQ4FYiykqCZFD4unm9RTlggHPhoOrHDC2SybDCDP80t3JxDsA1kigJ2Ac6EYpAC/zR5bP3HyVAAAAAElFTkSuQmCC","art/framed/painting-beach.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAWCAYAAAChWZ5EAAABmElEQVR42sWWv07DMBDGv3MrQaEzQqJFAgkmVImdBQZG3oUBVqSOlIqXYENdQEKCgYGVN2CASh0KmSnQoTmG1I7t2E5bKnLTnRPl+/n+OKba1j6jQCsDQO/lsRDx+vZBAgAAUb9bXAakrV3V5vhp8qwz7hu32GnsAgDEXySY49BTAAzmEUCs4mAGXLbxtQIAeK28J/uilFn3XfZztKD8xZthfgl84gCw+b1qPHtbiiYWl7ELQkwibpstHi7FFE1oi5w+1FV8vTc04HSIvFLMBCDFzw97GeFQduya+1IfLIEuTuPGJa2Bu5Vo4h2GxJ0A9s55PM5MSVmI07XM5LMJOnUJpHir3QHh2Zrp9ICh4OzbR5Dj7X4gA+1WByIGRJyKJrH02SsuYl2UAqehJwPNs3U0P49VvFy9NOvlgIgFKdFYzHEKGCUMAjB60mkMlcJk46kBbPPBlIxSscpKLMiA8AGV/f+ykcqE9PNgXCC6n5sBRslbDh+cDiPXqtWLTK/4mtcAeBqczOUmcDf4mK0J5SXhP42KvpT+Ar83pTF9t9b4AAAAAElFTkSuQmCC","art/framed/painting-cat.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAWCAYAAAChWZ5EAAAB+klEQVR42sWWMW/TQBSAP5+DkCt1yZAJUCJUOiCY2VLYMqBS/wFYXFiQLDp2AaFILCDGth6apSORypKtgj/QgYoBFkdh6x+IRHp3DM4diZ24DhbNkyzf3Xt377v3fM/n3Fh7qFmiVAB+Hj9aivM7mycJAMCv05PlRcDIp9uvEDi2r9AIUUG4gpGUCy9+zXW5GP0GwMFBoxE4VI9Cmg9uZgGM00kRrkjeIgFTShdynBY9Xje9fgZA4GSMAFwnAQm/7wHw4W7wd45wCM8OAPh4b5tZaxZKQZ5hWvy3PlHsARA0huC3pkD/6RsoAtLv9vLH779AamVBLttULu6sVADU/RZR7BE0hgSNIVHsUR9HYFER+cosfRR7c6MQxd7U7ksDpOXltz3bDhpDap0Btc6A3a8/LFR4doDU6v8A9Ls92jsbmfHzZ7cAaO9sWBCpVSGQSwFMAXr8epO636Lf7VH3W9Q6A2tT6wymdE/ebKGUTh50+QiMpLS5z/vYDIQ5nqVToNBIJZFKJmc95xganXFu5pVOgZQSOY7A5HFb+fzc2ph2OjpSlgBI5251/xCA3fdf7Fi7uU67uW77Rre6f1jI+dxKOCkXUlIZ/1wMxDsL9XRmf3LudddN/qpzKmJlkSKUBpqlW7S0TwFUj8KMQfUqLyTmknCV4iz7UvoHL0LNZpXwwE4AAAAASUVORK5CYII=","art/framed/painting-city-night.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAWCAYAAAChWZ5EAAACOklEQVR42sWWz2sTQRTHP5mNAQkRFFOMeDFg+oMFT21RsCVSxT9BPfTgRauCgmAp1Nqql3oO1V568FDwT7CUgo1obUQQYhpBWk8pkoOH0EvsTj1sNtndzGwSCubB8mZ25r3vd9737bChM+fSB3TRwgAjlwa7Ar6ezdkEAH7t/OxeBRz7WDwevNuywDDq4+qPywBEBt571y0J1JR17XfGqRPfOdlzGgDRkqJlNR6XOeAA1cKoL+jABnODu72uAkozDFdgSAOo2Ot4NxEFCdGWUE4SQ4BlEelda9pSLYwqTyjSU4j0FJhpryRBFRDR6xw1R9j7fBfmXjYWnj7Wcoz0rjHwcL4+L+YryNUX7N+6agMtrSBN4NtqAAFLgiHYf32bWGaL6PAClWQ/YjuHTA4i5nIuwEdaMsV8BQC5vN6yuB4JxLGbRIcX2vt+rt3QLrlPHV5a8S6eH2vdA+E7i9rkMtm4tMTYdH3slD8/dAGAPjOmjp+caa8JK/f7A0nI8Ykm8ENfRO2a2M7Bhy8IXxW0IH4Z2iEQy2w1wBReZ+bmp2Dy889IkVETkH8W2cva+juerD6ZrPnCuw5LeEpTAfn2a1MDyovS+6VOL2vzHpl90ogrb0AijhyfQLx5Zb/cLSMnZ+h70NPhTdiB/Z19Dps79W6vgzuAvnnYr08go90yxr0ren3jtSoM2blIqHMENqE8+9sXACTiTYHKnihvNIMl4kpgJYFUKaPOXDqEJqUO7gHnJ+F/WqjbP6X/APlFv3E4s4tAAAAAAElFTkSuQmCC","art/framed/painting-mountains.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAWCAYAAAChWZ5EAAACB0lEQVR42sWWP0gbURzHP4lFMjmoFQJHxYJERePDYkFKhyKOuhoiuLjY7okEYqGt0EYpdNPFVTJJaWfnDsX0OKKSwYgSEEq7OGXKdYjv5f68M9c2mO9093u/+30/v9+7O17EGH1h00U9APj2LtEV87nNShMA4PzkvHsTkHq+/Exd/7JOO242mJwA4OObzzwde+gH0CV7FRZsMDmhcoNq+QD+t2uv0V3GWoCR4yUunnwBYL6UV/Gjma1QAEENhJ4AwECqiMiWXbG/hRlIFfldTIWarA+gL3MAwONI0hU3tycR2TLzpTxV21Lr5vakK09ky1AqA3nt8wCrrAYDBMk7lapt3cY7+Bk6u5YGzrjs4mYnraYl87wTC2rg9McK9PfoAY5mttR+y4JV26JqW8rUOfKbnTR9mQO15tVUZsoXSwjgqid4C+RLJkGGeX+7ktYWH/as9S5MkxANV27FjJIQDSpmtBnop/07IEFGjnNq3C0YuCSnAHsXpn2GXuliPoD4/hkxsUHdLBATGyo+tBhn3TCAQ02JQ97ufld3dbPgGHcj0LjtBOpmgUebn9T9Xq3GumGwV6v5cocW4wD8/HrtAr8EYqIFdb02Tnz/LByATjpzp16/nNXmXJmtPy24AaK6zv9V7QB1te/coOa+3+N54IPjBwFAbplXnXDx1g0CkIeE+1Sk24fSP/mFsiTzAFGBAAAAAElFTkSuQmCC","art/framed/painting-rio.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAWCAYAAAChWZ5EAAAB0UlEQVR42sVWS0sCURT+dATbRYySgaCLUqPAlVm0iKCNUTsl/A+tgpYV1MJF28h9yyxoEUIQtQjMcC3js7QHWlZDC0EXoy3m0bx0BgnnwDDnnnvP/b7zmDvX5Jxa7sJAsQDA/YHXEPCFnTxLAADK2bJxGeBlifkYCuhh0YQ5nx0AYIbB0pMA8+mSjG3F+sAg8r16lkC+kB+P0w8AgFDXissvxz+QeNbOANEhQHQI+BMNwZYpVbFG1oU5okMofMS+WnZFBuSTAFBfeewbWS8SYp0xM6p7azbh7Ll63UP2NwBAM0qiGSWlvfKdgu0nJazpFZhqBpq0Xx4/V0ClY5P2A8ecDidc3ThAgH1kRM8Kq7Kwn9QJiCV4c6UAb9XauKsV2MYE+x6ZsHJhijsOyOSrCHjZxgt7kkoSekogBm7V2hKbOzf9B84TZdSzpfsccJnjgl7xUaj4KAUwD65HMqWqoIc9Se0eeB8LorXxiq0T92Cgsl4LTErPlVFyEQAQoy/UCVgam8ARN3CcSpyzKufPzO1eXz4v1zJDRCMDhN2kK7Xz81w21hOCLZ2m4EvsKtbmIvv6/4Z6JZ2mVO1aYAN/BUO7D8TobWMJ8JeEYYrJ6EvpL+tmlNfBpugcAAAAAElFTkSuQmCC","art/framed/painting-sunflowers.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAWCAYAAAChWZ5EAAACCElEQVR42sWWv0tbURTHP/fFoU6KVqUmGkRaiDpLFyuW7F0q5B8IT1ri5CKhFEmLSwdRkITQPRCX7sXBsUPHCgUpSbWikqJQiIPJ6/B6X+7LzUtuqpgznXvfOef7PT/uu1dEHi859FD6AL5/et4T8Ccv9l0CAD+/7veuAlIWPq6YeTmAcNVf2wkAxlcLxqDvZtMsPp0AwFI/iKBpEA11ZmGDmWcbPnCpq+tA4u0q4IgA/Dqc7LjB48WYRwRg3R4BYDN3oSXhWE2gogMB6SyJyLUEB/i8fKgFOb6qsm6PsJm74EHUbWO1nEXU/UmJThVoZygzVbOVEhno962P1i6BBOFUQUvKiIAqavbHV1UNrJmMC97wDacKXv/rjoMl/Eys2xyh6Q+Dni5nQ1ZLrZgHJoRZBZRTRjhV4GQnoWT6xwOcikK8+EhrVatKCbpoQbNxvBjzDZ+a7da3G80/MtCvtQb+cwZi/858vBjjR+kUgKlo4/uXmwrzfcMtZ8Lr/20IHB689XR5xHxZK+AmgNpcdGN8XcpyXcre6V1g3WWwutP9zR7Ygszgq0CnvbMaL8dGm/bOeT/8OtDnzeWuOYFkzaZcac987+xc2ytXaoH2SWzyoZwZgXwoR7Jmc/TbDTg9FAoMLG3a/rCGQi3BNQKZubSyesikQQ8nDXudId2ZgHwk3KeIXj9K/wITb6ZKMZrSlgAAAABJRU5ErkJggg==","art/framed/painting-wave.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAWCAYAAAChWZ5EAAACzUlEQVR42sWW30tTYRjHP+/OMFrgcInhtJtisYtg4hBzoUOhrgozdlNSf4CI0EAkOIPBBiaCURdddhPpzaw7QYWBBYqIoBERZSiVXUi/ZjRQPDtdHM/ZOWeb+QPcAy/nfd/nPe/zfb/Pj/cV9b52lTKKE6Cttaksxl+9XtAAAKytrpSPAV2mnt41+iqKZaFAKpgz6w4ijdceUF3jBcBRapFAsjTJ48Pp8eP0+Hmc3rLo7KKqKqqqFozt8wUM2DcBkKrOG3MjqWWj/yidJRoJsPPjgwZYiILN7eP/usD8g25YOCTDsDyYAmWbpHy7JOAjxYDdOICrYaBAP5xep7+jjpHUMtFIADWnoPz6dCgAjmLGhUMyWnZpiOzSEEgVlnXRSMDoP3zxFiEEiNzRADhPXzAo12k3/K5sA+AOhfmSOMfOz/f0dZzAFYxx7+bFfIaIXHEg+rxNZwEwklqmtmeC4fS6MY5GArgaBvJMaCkCuy7fnO5G+f1xb4Nmo+oeDMiDKfo76sjMzxVEvqthAFcwRmZ2RttEHK7wSFW+0kGYvB9BTo7iDoUNFjKzM5r/lW2yiwkNTDDG5nT3/q2qDhA5nB4/ak4pzUA0EgCpgsz8nNHcoTDZxUSefiC7mKDyynNtY5shceZy8XTz+KntmeBUU7w0A0bK7Ua8fmKzO/Tozy4mGEkt09d+ksqrzwD48+YJgAYO2Jy6w9mYfsesWIK5KADzKe2Vzzyn1wF5MMVwugV3c4tG59YG3t5J/i6YT2m95NyhMCyNFwdQzKB+Yl0XjQSQB1PI8+BubtHctPv19mr/eHsn9x0eot7Xrra1NrG2usI7b4uh6O+oK1kBAeTkaN5dNlrzIa+5UmdIl5qlcaprvHz++svKgPk08nw+4G7FXzIW7zJStfN6I503LjEW78IVjFmrpKlgHZiB7xvfju0hUpQB/ZFwnCLK/Sj9ByLSKzI3chuBAAAAAElFTkSuQmCC","art/framed/painting-wide-aurora.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAAAeCAYAAACc7RhZAAAEwUlEQVR42uVZXWhcRRT+5mabutnuQ2nd6GZTtNAEmmwlarJWaKEGEp9afCxYKKVQKQlJHy2CPgR9DJISIkgIKO1TLelTG1wEC4ZNltb8LIIUEvOzmo2Sh2Q3gtk7PqTnZmbuzL13U0VhDwzMnTnnzPm+OWfu3F2WOHGOo4olBABnz7RXJfjvH03vEgAAiwtPqzcDSLI/Ljh9xiwAAOf2nvLPHZ7OejuvAwAGly+bF1R8kI0q5EPVLzdnwbkNxiwnNuozZqE/MeoL+l75Go7G4gAAS5wg0OoYtXJzFjtNU0bHQ+lhAMCNxjHJF9kDcNkPpYedpltXJzQu6gQFr4plAmwSxqxAJPQnRo1E7DRNOQ0AbNiSLdnrCDPJfsC7CNA54dxG/yd9FTkVd9QvsJ2mKdhNWReBXlkpxsa57buGmGWqfysIoMGPB11BlZuzgYjwIkFMX3Gn1SDVTBHtbzSO+YJGy73gJSAGG6qNSyURqo3Lc8k8WDK/bxI4t3HgYMLxa/JF69ckf5Pi1PnU7TIAIwmWqZ4oqFBt3GnisxSggQi1tsn2wMGE00ioT2+FofSwtDb5MgHXZY4XcO1rUJSe2ID0fKvwkW/KEwk9sQFXMEHs1TWdTJmLoyaZN87TWkSSZahsZ5OOBCBAF1wQEOL7XbsjAQATmBoA5bmXXOBNO23l3nNIILA252CM7RJpZ8CslExK4sQ5fvZMOxYXnmLmp7/wQrgeAHA12qsNTEcC2ejsPk/fAgBEOuRPDpN/VV/VM5HKT34DxhjCkfP4c3tNiqu0NQ7GGDjnsGreQsORdRyNxbG0siFngAjky80h1yJXo73oiQ1o54KC1wFST3cTePVsEf2WDDgIvDy3ri+B6fkRtLd+UPFl4nDkCSYyGZxuPYXL0TsO+L7Onl2FqHmnLViBs4PIUvVLW+MAgHDkvMum7tAFbBfvP3ubMP9DcHp+BF2pFDaKbYHAT8+PSM9jmxcBAH2dd3DXvoKJTAZfnM55ZEXZCJp0ddmhk9LWOOoOXXA2ZaPY5oAn2S7eB+qO68+AwvovAICJTAYAjNlwOPLEGMRmcRsAMDk/CwDoSqWcMQDYwdvG0rlrX0H+uzddJeEHnjIAAHKLvzr91lfjWv3Ei8f1ZwBJVyr1DOje2EaxzUl1mtdJNBKWdKg09lLuB4cIIvLaZMsuASkg2vHISJRYbmKcpS137AAQjzVidW1Jm/qeGRBE/IhQdQFIRHiRJ+pFI2FPvy2vvCzVN+ccDfXHHB0dAWIGSDeG1bUlqXlJUPCibjQS9gREuqQn6uYLy1pdAsu5uzz8dt91CNK7kvrkQByLxxr39dkpEuZHgknyhWXX+mKM6u431B/TEud7FSbWRPaony8sS2zT+IPZlX/1p6vuZAMYYxj9dlIaf/dUwhUfxUJz+/oW0BGipplIEC2mEvF4Jlcx2Ndfa9H64Jy7/HHhqivGcjudxe10FhffecOzDEImsA9mV9CdbMDDudXAgT+eye0LsM7P88inXz3EYv4P3LzUXdkZoO6eCP6fAPY8YgKiG//w/S589vVE5b8K/9cgTXLzUrcWnDiukmKaC/SDyP9Z/FK6Yn/iRej3Qh7VItqrMP1ZUE3Cqv3P0b8BQLQ6oqDLgQAAAAAASUVORK5CYII=","art/framed/painting-wide-color-fields.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAAAeCAYAAACc7RhZAAADQ0lEQVR42uVZvU8UQRT/vd3lqrORIIZoQ6LhjCEQoSOiBkNjcv8BIfEPwMbY2nsF9NKgvdFYcIEYMHRgcpUQTIiJhR8hFmYrZOdZ7O7tzNzs98Fh7iWXnb2dmZ3fb96b97F07cZ9Rh+LAwDfDj/0JfjrNx/4BADAr+9f+1cDQrny+rnfsAgQrF51ERz1le8DqVam/QYzQHShQL8bG8Ht8Ul/+coTGUMIXgcnWCUlvNfEPdmFe7Ibvwpm/3dWEs4tXw3vUzQAJIEMAeo7bKXspvbc9T4Zx1ftO+oCz4MEADYnEaCreJLqp4kMWNcgAK7YSxxeHZg6F3OwMoHIPBt1moQotsPu3z24J3s9JsBk80lqr4O1Sh5+BYbbOQc5qbuZR91ZWnQAvjXcVLpO/JxPsVtg9NVABOgxwQO3gXngVMDyf/LYfATo4LOQoYMfWu/o0hpuYuLHvHF3R9cGOv4bXG0BAPZ3nviv8Mofmju7X8wEXDqc645dMbB992ns89bVJmr1TZU7j4G1ldgxtZllHGwv9eAMKCBJ4EPZfzungB+bXelJUGShh0Ie5wJ/FiQ5WVUaAASp92Vl8Jlv30MXJRewWAUpSAVrdTlok9+XVSqrjRwei83+dLyebAImoILMixUlXL3oVo4U66EoNZhwTAuSF6ZrhOhiYnfcmAzc2kQm+z5aPAVEWvyfjFmUOQQtjn7yvS6zH1+kznXr0Ybi03O7uLgok0qcAceNydKneiQb+Pz+YSz4vHK0eJqu9hmiV0sjzskCim3KAVwFyja1fX6tvpkYyR1sL4FtQm1mWVN7zra1adGqRRBaH8cEhG1SFlom/CSPox1PmKfystHGeLQgHeCiQFYZ8qVfBXfYvELA5bWtDIgoKjAE7d8L9woT1HZrch4REkXxniw1J4kjoUggZKyySO1MxMWQ6ZrUmMqlxMo4Sp4nlxewUdwHGscy+5UfTqkAnWHVzNEXacq35Zxazsvl/nH5ug7e9I5qZSq4TqsaJlWTEwusJg8Qo/IizQRsEDxCVM5mrcBAfmFRByK3ZdI8cLudqEFEZoKCdbTL7IH8CQix4jwAZXORCgFvaiP4X2QL9e6bQPixoJ+E+v3j6D9mVl+mG7A0NAAAAABJRU5ErkJggg==","art/framed/painting-wide-forest-lake.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAAAeCAYAAACc7RhZAAAEf0lEQVR42uWZX2gcVRTGfzMuG6cbQcFGsyYGtprW3UQWWgIKPghCGxSUqmV9qO2D+FCIqYixFOqDSsEGlVDwofRJHwxFi5XWNOBLERSiwmI2G1vIhpA1TWwLC026dmtmfJid/3f+mVIse2DZmXvv3Hu+73zn3jO7Utfjz2q0sCUAfv5wa0uCf+rIRZ0AgLmZudZVgGGZzIp5LUmSY6CmabHa/cZommaOjfJsnHGi54w17euPfy8zsG2zlwD7IJGjIjBux+xj/ciyzx2FDL953H6I2tx9gQrwAxsUlaBxUZ53jwlzOMoacfxxENDZtdgimd9jXsliqiT9E9Ymeu4uMw8ByvBjYkCSpn+CgEv/k5JCEAgHLr8UkB9NgyQj93Sabe8v/uB44IPu5+5O1UsyysFebp5e9SegbXe7ELTd7H0bIUMt/umUYv6RO8KDcqSXj5j3PwUAPh5+iffGvgVg9MQB3n3z81hkDF+cBGBs685I4I22uCTY159dqHn6z04eBuCFnUeB/RGOQU0FSfaQAHDq9Cvs2f21ZwJj4VcX9L705vs8RASREQbQTqxbmSLQlXKBTHbcBA/w3af7I9YBkgyaSt9gw4y+YSlllXMTu3h+8DyzCzXOTh5uMuu0pSvXPUS4yfiMvtCIBrUZwO0+VMoFBwmQsdIrl0adWYpWCAGUJpImCQDnJnaZ16MnDpDtrgAZx6KZ7HgkIgDeVkqo6t/m/QPtKaFzogjbpQ0w/dsbpJRVj/+yjWO1VDWVrc4sQTYoBQSTlBczTdDWvffaImOtrm+m/dtPmkQY5iZk+dotlq/VAlPBDlKfu8PsW7jaAXQ4/As893Np0EI2QYC+wQZlV2FYOn8vci58EcPZSrnAWr2d/u0nPcqIapVygZSCC7DYrGBUBbWBtb+FpoAIbGkiCaiBi4uikFJWqZQLPP3MN2bb8SdeFM4xNHvGvP7px5djb5rZ7opOgg2oWqo6SFBLVciFbILudAhnXDc7yCAbmj3D2M0dvsdeEPhIUtdU1Jkl5Fwaua/LIiFUAUGgbZuInEtvvAZvgjdqguG2Xz1EFi+Jd+4bK0P+BZYBtomlLVGlHud12FEZJiz51JtlvpL3yTGfyPmpwpD7GDsc4O2W77WItpOx6aHjkQjpefAv5i/IIDUJEQQ4kIB60QBsKaBeVK02l81dTnrbTr3Gls4Gc5eT7N3zlaffD7yIDD9FmISo6yAdMoHOX/jHq2xXGiSiv2GJd1HD+vOfCPS4rju/rZtNPs7fTrtx5SBoSYfPSl4PZLQ9wP3ikLeUYGey/8ljIN8TGrGg+yhW/GPRd53p4jsAPHx/0lUjNDwq5r/uAfUiDLx+jKniiKN96stDDOwbjQbCFXk/IoTyFoFX15n+fUQIfrnWcJ5kEVQcmgJTX4yIJ1LXA1Xgl6/FDaSCsdltMX+usKK9XGs0o63GmjMR2wuD4ZAUuK25vTLEWr3dURGKNtyg49tPFQ4CjuZuRffql7fu5M85wFrz2zCBr7n4MzsIMP4saCWTWv3P0X8B35oa7jFIUToAAAAASUVORK5CYII=","art/painting-abstract.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABoAAAAQCAYAAAAI0W+oAAAA20lEQVR42mP8/PbqfwY0wJKuw0AM+DPrCoSBYgITAwPDPwy1LAyUgP/YBP9hVcrEQCdAko/4DgahCmjUMLy70UI9i/gPBTP8//8faxAJadQwcNfYMjAwMDA8jnHHaQZRQYdpCbJWhBGyS3aSbxH/oWA8spjacVk2sInhz8wrDIzQ1Ptfow5D/lLXehS+5Sdr8hMDLFYYGRmxxhEjI2k+IiroGNFMxWfJCf4S8ix6e72RaFfjsoTofPT2eiODsGY9PKn//4/qK3wWkFwyIPvs6eb1JKc6uiVvulkEAJ8OPVztcmbHAAAAAElFTkSuQmCC","art/painting-beach.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABoAAAAQCAYAAAAI0W+oAAABNElEQVR42q2Vv07DQAzGP18jlZbMiIWBl0BCYqwY+zgd+ggtFQ+CujB27XsAEgvqA6BWJWeG5C6+S+5PEJ7s5M4/+7OcULE6M/7NKPCcoYamYtaxtwAYzBVAbGMAKPqO335fAQDeJl91ndTWI/0+O87H1r94PbX3fOkMpM/ep4dsiA9Tf4XEJexa4Sdb7G5s/PJwcoqQsJSEUZCBrB4/O4BYt75Mx/nYmY8jnYRQMzUS0/uYHLKr9yEW5HfCzTow1XISt886m8NuQcENW86uGQDWm623cJyxiP658HkFAJv1FkoDSreX6tj4HN54LZNTsCj62d85WS7L56QMWtHwj5MEMUYgVElopQjUdCqhfpwNGtKpAUiY9DvSpYApqFZkZyq7o/P+Pus3YcB9RTBGKMun6P1flvGJxa/84ZQAAAAASUVORK5CYII=","art/painting-cat.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABoAAAAQCAYAAAAI0W+oAAABtElEQVR42qWUv24TQRCHv907Ih0orUtkVylQeIWkdYGAewKaAxokSynTEEWOaECUSa6In8AFILmFKj0RBdVZLumRJduzm+K8G/v+5RA/6XR7s7vzzczunDq7/mo1CieDResQHWiWIvyrHgQBq+UCAIXCYtEoQud8UzrQ+VvnARhjWwGKsmu/BpuDNKoEAwhUDhz8Ogfg05PkLhitGNxcAvB5/3Vp72aVAMKioUnxaUyaRQAkvTnE/a2AmhTWRbCp6XjSbH/6FrHGA6t8lUKpKiFAN+6TZhFJb07Sm5NmEd11Rm2k76stQJpFtVmlWbSVTWtQUe9+nvtx0pvTGc3ojGYc//jt4YObS8Sa/wNNxxOGR4cl+59XjwEYHh16oFhTC6wEuUZ99v453bjPdDyhG/fpjGZ+TWc025p7cfISY2z+VJxzbUZLEX82TYfuYO7aty6dwSJGECN5rzRcbzfnIG5f69KJCLLOaPMaP/zyxq9x42K2Ii1AxdruXlwBcPzxu7cND/YYHuz5bze3e3FVCwFQH66/2SLo72JBWPGTbKOVCI92dko9Gd7XrG5zHXhVW6ptX7dRdcGyLkumdgAAAABJRU5ErkJggg==","art/painting-city-night.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABoAAAAQCAYAAAAI0W+oAAABuklEQVR42r2Tu0vDUBjFf7mJBSl1kSJdu/ig4ORzUBAV/wAHdXDQwQcOgqCLb110Fh+Lg4h/hBRFEXzURSg+Fh0dOhYXtTcOadqbJrcWBw+Em9zvfufknHwxiI3blEMuB6ZZuP986QEg1HThreckkKdSzrv3QkvuXgpcEYDPx+6SJtshVUWU1QoUMk1FxNAQB5x1V1Uwv2/8Gp1CoDpyEao/8+2J3kUAZOYG0udeRyI8RHWii4/baVjbLnatzGv1Q/VnNM1uFZ6f01lkcpPvsX6H/PAUmQAekljkJJiC7/0JIjtPhNt2ycYbEa8pZLwFsZZSiOe0os/prOPi5DKwLkTNCOG2XSrCwLC2pLqwDk+9xebe4tRZkwdaEhlv8eUPFGJLt3YA0JCIBPcvLHvHOzvTWFZMjk75RCqFVelB8ZqCq3tEiSstcUl8HqHIzlORNGDVIXF3Xf4lt9YxqB20+QcYMhm3SwdBdkrv/7p4oiWoWl0q9mVuIBZFjk4hjvaczfeMfxj+iq/VDbh7Qy4sO1G5Im50R3sY9B3b4q1O7+g9Uz7/aLvPkQf5foO+4+BvFIv+KqKFK6b0/wD3Iqhmbt1lmAAAAABJRU5ErkJggg==","art/painting-mountains.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABoAAAAQCAYAAAAI0W+oAAABdUlEQVR42mP8e6XhPwMUvLl0jYHaQERPi4GBgYGBBZsgOiDWASJ6WnC16GYxvlwW9p8aLiYEGLmKl/y/b7yJgYGBgcH5XA1cYq9RCwM1HcDIVbzk/6fuKAaDsis4NRFjqXDECoa3KyLw+wjGUWLUQ5G80KUDd8C9/5fg8he6dFDU4XIksn4WfK5EN+De/0tQcdKDklGn5NJ/dIOQfQdzFcwXfKXLGHCFAC5w7Xw0JNUhJwJkCz91R2HVyFe6DKecbqkuVnEW5MiGWSjP0A6VjsJqiDyaHJurPoO6wT8UtTcvMDGoG/xjuHmBCXc+UjzrB2cjLGVgeMhQCReDGUB0HDE56/7nMChn+HGhk4HDoBwuIeYryZAhI4NTY9P003D2jwudcDayL3BaxMDAwCBXOwFFQYaMDMOMJ09wWvhq83Os4jDznidrMkjOvY4/eTMwMOC1hIGBgaEu0xSrmkcXkKPhOgMTutdJBYQcAjMbIzDxxQslAABO+JIuWMskDwAAAABJRU5ErkJggg==","art/painting-rio.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABoAAAAQCAYAAAAI0W+oAAABYklEQVR42mP8X6X/n4EOgImBTgDFor9v5FEkRW6/INtgdLNY0AVgfPH3JxkYGBgYPP+zM2x5K0GxZSg+Yv7HzMD8j5lBf/VruNjpOw8ZfIRfwOWY/zEzoOtB1otLnAVdIwMDA8MLl3t4XYrLMmT2X6a/KOIYiUFnLfZ48RR9ysDAwMDwNVKY4WukMGpcvjvGIPLxGFwNNsewfH2vj+4faABjWvb1vT4DwzQom0GGQf7/dAYGZgYIRnPQmlteKHoZvwQ3wPOR+b6dEKscEUH34/lPDAs5JNmhzkaOeQhlqo5IAMiW4cxHP57/xLBE4YYmwhKY4X+x+x4jH8kzTYdzHmhcZ3igcR2rLxRuaBKVpE/feQhnh6htQ8TRS0Fzhh/hTxiKFimQZzhaojVVQc2X/MLWkDhiCNxFUlmnfaCepEx7I7QJYhFz2m6iLLKwwPTdiRPXGTRW1+E0HCXVEWvRkCm9ARLufnJwiUBJAAAAAElFTkSuQmCC","art/painting-sunflowers.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABoAAAAQCAYAAAAI0W+oAAABp0lEQVR42rWUzUoCURzFf3ecRa2SxKSURFrVA7QrCoReoMAXkInAVm1cRESLNi2iIJReQLFN+3bteoBaRRha9IlCYQv1thjveMcZzYjO6n7855zz/7gjJpaLkmEgAWEvH45SAExtFhgWIrJUlFL43XTIgbmFXQCuL3ccER0DBTsGTV8RQLShemyTJkuzLsGsFQZgP/9ix2o1kUbXoGMYMFWQElR7JQJwsXbjMVKpN8haYfbzL4zE1wFo3OcQ7S6Xzmf2HuhQznX3CrGxUdf+dqsGpIhmCvSadwnp0LOp1Bse0l5RW6T7bTRTcPrTlhJDCAx+iZmDoLNWvVPZ6xVQMIRwZ6RNL9FMgepxSnP+4RAn4pAsTXpK7Je5Pmem36Ei1YdAd3943fQ4j42NekoKP/RodnHXIb8rPwKQiHfvr5pvzJsh3545/fF7sIN6okb3/DPse7/yujdUb38chq9yjq9yjr/C+CtBW8rh/3Vqsxfc6Bt4/9ZiNTLhOjt7emY6FOj7zXbtxCuUbln8B04DeW9G6ZbF7XvLfpjj/Z2qmIEPezzgiAB8A3wEl2LlCHiMAAAAAElFTkSuQmCC","art/painting-wave.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABoAAAAQCAYAAAAI0W+oAAACTUlEQVR42p2Uz0sUYRjHP+/OYjRRm+sllQ5piodIcQ+yXqQ9JEQRipcS/wERIUGEmIWFXVlkYYMQb56C9TJkJ0EDYQ+5eBDcKIjox0E0OlSMxkbi7Nthdl53drZw+8LLMM/zvM93vs+PET8/v5BUILGphkDz2ap9jSBQe7n6aOEuguEeguEenm7+9vhqIaVESul7d4/wKKoEas2dDnFAI2sWPQlnxno5+fbe8QvhSf4vBKsD6xEYaRPsY1LGw7oqzgpx9GlVVpMAXOh/7AsMDQ4xG2tXqmTZxv7xsbEeac2diICmTml3gdLuAmhNvrK5ePL8DUIIEOWzEQVbulWp3HKpvtjHSs1esoOT7++Yjp1Dj8R5NHrjdCJFuT6haxdlxPxyTmY29wE8pdH75hxVQOvkGnupDpCAoHFICBhpk9lYO9Z2QdldRXrfHHokjrWV/38SQGvuchQZqRyhwSHlsLbyTn/sY6VKj8Q5fDnegIoAiDLBcA+ybCN+WW+lHol7J2wgypelO767eiTO4caEtx8ygLgSRX595SMKtnTTOrmGtV1AiGt3K1vqTFhpJ+mJz5pFz7RlzSLTt85z6fYzAI5eLwFw8eYkAIcbE1yNf/DksLbyjqLaxPWQ2dxnNtaOkTYJDUSV/WBxmLapdQ4Wh5WtbWrdP4DzyznfersKXNKZsV7c8oYGoljbBc/zTH+Gy+MZReSOdz0lAEYqhypzZcf8I9akPshDJK6PSvfrXJR2kjxIrLKSGCFrFjHSJvfv9QOwkhihdniqF/tv+AN77vZyVhhklAAAAABJRU5ErkJggg==","art/painting-wide-aurora.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADoAAAAYCAYAAACr3+4VAAAEHUlEQVR42tWWQUhcRxjHf/N2a7pu9mAhm3Q1pYXSQnW32KTZJscKmksTcgw0ECSHEpTEU2gotAVpjxoMwUIpgZbklBZzqsLSY9kqEaN7aE8h6jYKxYOu9qBvcjDzOm/ezPNtbKD9QNw3833f/H/f983bFS1t3ZJnJoQHgJS+WiL9xwnibLDnMgAjixedPmYOFWOaymH677w9g5Q+QniBNvVZCI+rHd+xl4kDrxyTerDNpPRjgZXw0aV+zFzq2RWvQ48u9QOQ+v14BNRlSSAD0CSOSWF1wWa83mEfHw/PGmue5QJNCgkgrpXmpClMSp+hL4cY/eJGYlBbd12gtpE24/Su6qAqz9DR27E6xiq3Qs+ey3Hk85FwRYQXO0LmAa5qq5EWwmP7rd+cwtSejx+Jd0GOVW4Ff3T+FAXVRaVbCgjhBYLSLYXwXrGOKNafG1ZKn5cOdAR5XbnU+anik9Co2nIGcKZpsOJaaS64ozdXP6NZk/OF0LN595LkHMgPB0J18J35I6SKTxjIDyceUROQ2rndJpkH6pZEpBKmi20m3gUh5wukinXnvjpLjbbnuIVKX3ovEc10ebDnsr3CCcCU6FTQyTCkq3Ne7VwAq6B8KRFC7BbMryK8MiJ75CP5cuYwAJdyg1YBNlgVY4u7UbkJQPZE+JvLld/0N/1cxZPv/IgQgkz2DH9vrYR0bW5MIIRASomX+oC0Lvjb9bFIsku5QQbyw9a9pJA24ebb1AWpd9vMu+kovILU99LTC+O83/VJ0y+htuwsU9UqJ7tKXMzdDSCv9AzsOuTcnfPwEndbFcX039yYACCTPROJaT14lq3G/Wdvb/HPHZ1eGKe3XGat0Z0IcnphPPR8e/08AFd67nLP72eqWuWbk7WYLu844ZSvrds229yYoPXg2aD4a43uAFLZVuM+4s2u3Z+AU9UqgLO7bdlZ52HrjS0Afl14CEBvuRysAWxzyjny9/x+6r8cj4zyXpCqowC1R38Gn7veKNjfvgrUZmuN7mBEe8vl2C7rPmqkTdvmVFAwVVi9KLaC6NdE+QMsrzwO9tsPvxbyX155HLqje4LGwSTxBazAuuWymUhhctlMbN7O118N3T8pZQjWCpo5dCgEalZnP6YXRh9lE9Rl9dVFCvmj1j3VUfUVonTbIAFEaz4vpZShIPVfrbkOe9FWX10EiJyvYJRGszkqzgpqVsFcU0n1kfn54dILBe0rtiOEiJxzutQR8VU+tr3Yn4D6/NvW9aSmkAdztaah3nu305pDShnJZ2vM6VIHdyoz3KnMcP7DY5H9tNmhvmI7k/PLiQU+mKs9F5gtz37sq+8neVT/i+sX+qx3NG12Q4f8NwD2YzbBrvVPP+7l6x+m3LlGJ2cl/0G7fqEvNKoKQl9vxjz+B+bqbDP2FKyaGXVHch3hAAAAAElFTkSuQmCC","art/painting-wide-color-fields.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADoAAAAYCAYAAACr3+4VAAACyElEQVR42sVYO28UMRD+xrt31VWgiD4VR3URSYcIBSgNUv4BRIIeGsR/gCughyb5BUgUoKQgiC6HFImIUKUGKSCEtoAj66HYx9mOH/u6Y6TT2ree9Xzjz54ZEz+5ywAAQYBk/WmKzIaW74p+LoP+WtZgBsii/x9FQLW1AGmCkKyDL/qGJNMDJNMD92zM2W9eUnxbfebtGKSAKYCYKyYCq2O8T9KPVv1BdFU3ZBFgAUQMxOeo6aNsSFRgJiMAJHLiVR/0VudI3aagTLpbgNWV5O8EyXSyIKC2PemjqwlKtDyEGqhHFZRi6+rUoSkrxuUgDy+91YaOvm0E9hWwvNObGX6PkIJLACk4CEz9T9Ut/VeGl9bcyEEuvbG+Hn3dsK7W8nbP+cnjDw8zI9P2JtLg/k4nQAUD+9cfeccMN/f0yVPG5fXnXp0v+w/muEcbSAgkABy/ulkL5PwPozkKpVwLZFfOiH1UBABJer+tXHx8CABYWrCDY8E6GEk6KNFxEqPOV1X6L8fu+G07wi1xSvgASbIbJVuEStlVru8Mg2QNxnExsWqAucKyw0LkdLySh4tRpf13snUGyFB+6080ZJXDSPDsp/ZNWX//NGj0ldu7WkysHTpcWVeFhYhPxyutT9GZ7OLz61tOkHXlZOssTNcK2ZwQBPr984htxnNENQAaTIqojJnDzb1gZsMRYXjtmUFXdufTNVkgJYP+fP/ExWRdpFq1TtMXY5123DyxL/ep+Syoe2H7XQV+0qyQzds/7txoDrAIF2oxUDiZGgImP9i4VtWutCs5yOG0xBYqqF2ppunR+e8ET90IzWOLVZc5u0ngwI1Cx7sojkDWek+t6dS6UB3vqhdNkLY5Bv3V/LmmM0a5PfRetNlOXEc8lQV1IxBSwuyako1ClrILJtNgta06JwWXbS8jiOyOyO0or09z+ZUDF65wQ25H/AOpn0BSpu0kIQAAAABJRU5ErkJggg==","art/painting-wide-forest-lake.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADoAAAAYCAYAAACr3+4VAAAD5klEQVR42uWXTWgTQRTH/7suqbEVFLXY2FqsUjVJJdBaQRA8CLUoKH6Ri9WD9CCUCGIVDyIeCioqRfAgBUEPFlFRqdSCFxE8iEK0MVGhkdrYD2uhYNvYanc8bHZ2Z3d2dmNVLD4I2cy8mfd+7715O5E+XltHkBNJkmAWQkhe4046hBCq62VtPnq8dbpNs33F/IPnEM9pqwNmXaegmPf2Au20j9UP3ph1DoAGyoMSRVmk52W9VUe0xqsNN3+UktI+/A8iG+iS9mHCwRmzhUyaPaD+2Cq+4xLRPiJAifwbJJyAm7kUeXkAkGTI5SV08FTfY2bBmbIts7NeJRn+I5WYvDsGSQltIABwvPWep7UzgVbjn9hyiiz7o5wFu4o0O6GAAWqGPX/1MI41XskLOvauCwDQurrOE+SvwpqrLdU7apvv6DoJANhe14IHFw9SUAVEBSStJ52N7WQye+vuHuzbddu2mW5gb682F1gy3wYsgnYDMQfQeox4cOlkFBXBdgoJgELSKlZCGwiIinD9FAAg2VcBADjWeAUPO7cCALbVP0KqdxQdXSexva7F0UkzsFUuZcPc8dOLUp4CoAOafUgno4yO7jutojf9ltIlKgAgXD9FlYNlaWaDYFmafutSEWzPC1hVv9HnhUWFQiCnkgSA8sWfUegfY+YTnT7I4VLDViJDK1W7GeUgDWUWjhct49mI6HhWO/hV1W3oH/4qBB8c+Y7BkVFhBrtfHqIw2t7FdK73SzGAYsY/4Ts0FNCugLpoGWWVEo/mQg65b6Y7lU5GMZ4tQlV1G52zgrtJOhlFoR8WML4YQc9w3q1G/1FEUIlOHwBVaIQX1UL/GNLJKDZuukPHLq/dwd2jKXWfPj97ujvv5qUfKXOZqokMA6smMlAgyaDlS1TXja0H3gwjkqbUfbRO1ji+TkSQnkqUqFDf9EMOBSCHSw1YmlERXE5J32DG980cpP5OjRW8sAUs/r6fu3ZiqMn5IqJD5VgKlAyyVhQluJ65rPojxnM2bh+zysqSKduYW5ZbJ2sYSCdxgraCa0dMkxWbffjw5IetQm2gZrDsK5kuEME6BaBnwIf9+27OqApEsFo6p/H8xgkDSpLtx1CS2WYk6lo8qYpc4BoGgMiaMsxzc/I3yMTwEYD4GJ/9EaMauV2XyWYcTGSq1p0D5DlCo5HKgPC3pwy+7XO00x0/CgBYusBneceyx4f6LjqjAFDbcA7PrzfbGlPtgfOeQK3l5gQc95pxdRrdr5u5kIOjU9oRc2mqXFAnqW1wz+pvL01Bt+0Z8HGzxwNVvP6BBVH/KuTEUBPGs0XMDalnwOf5D7e1If0Ekfnj1gHO7r8AAAAASUVORK5CYII=","art/poster-bug.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAQCAYAAAAiYZ4HAAABE0lEQVR42pWSu0rEQBSGv1kCO2yRvSCkEdMIW6QQk0LExiatxfa2PoJPYOVr+CI2Ir6DzUKaYWHZJGxI5bEwmUyIKfZ0Z/7vXOeoKE6FE8wD+Hx/sw9KqR4g0uW7vX9k4ootXPsBtR/8m8Bz4Raa5QaAqvF1YWwlz4VnueFHweoiBGCfG6r5XzVdmC7AhQHCpysAVmFI1nRQ+wFcp90MLZy8PNh+s0PN+ULb7EB/6LOmFYCP1y+SzXqw1skYfPd8g75cDDQbsN9ue7BrrdZbazUPyIBks0a3g34frGYtilMpSyM7hewUciyMTJdapkstx6J7L0sjUZyKraALQ+0HtpKbefBxreOub+yevDFhzNSp5/0L/Vp2aRpVRfsAAAAASUVORK5CYII=","art/poster-cat.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAQCAYAAAAiYZ4HAAAAsklEQVR42pWSOQ7CMBBFny039EgUESegsEKZFuUicC5Ogmhpkc8QpUCiT4OSFGEsx3YK/8rzlxlv6nRuJwpgANz9CWrDMeE1e70sAS+ggTEf+kPLomqrvNlrUQDA1GlAOAmZUDzsj5i6I+ZCrCZ8vl0yQbj+0a8DOXNO0+E+B9cwuMaLYS0eTSEMwO+tMfXIzr58Z8DX4rG36JYEoTE7QTrk3kL4JLBliFFw6OVDqdLvPQMz9jqxhaKuWAAAAABJRU5ErkJggg==","art/poster-code.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAQCAYAAAAiYZ4HAAAA50lEQVR42pWSvw7BQBzHP20abWJQnfsGTQxWhhpYhJk+hgfxAiZLmQkSUwesEp5AIjEhBoOlZ/AnbdGcu+Hufvf7/vn97hSnWBX8MTSAwrkklbzJL1GjAYGI7V/zQ0Eg6Iy8VPZu0wdAcYpVcTzsYpej+Th2btYauLrH1lo+FABylsl+UQegwjAGsC0TrhFLru6xZopdnsh1Kbj55LImwFvlzZ4gUZMMdnnCpRdy6YVfFbVvsk5/9tOSKvvCwc3/D+Aa7UiXjDbBaZCOMBI1uJnW06QCoZCoQVUe66/kZ1wD2OZX0t/7Dh6FP1kjAHY7AAAAAElFTkSuQmCC","art/poster-coffee.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAQCAYAAAAiYZ4HAAAAsElEQVR42mPUNnL9z0ACYGFgYGDYF3MPuyzjPwaG/0xwrtMSJQYmFEl0gKQYxQa4JOM/BrEChG2v+lUwbGLBZvqrCUpQFhOGHIoNYoV3GBgYGLDbgq5BrPAOQ6CWEIrk+mvvGMQK70BsRHESkgJsQKzgHtyZTITCHeEfBuI0oAOCGuABgM0PeJ3EiGYDultxibEgxzKKgv9McFORncSELZGhxP5/JriBDAwMDIykJm8A2jI8vjzvvr8AAAAASUVORK5CYII=","art/poster-rocket.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAQCAYAAAAiYZ4HAAAA10lEQVR42mPUNnL9z0ACYGFgYGB48uIrUYplJLgZmGAcRkZGuMTLu3sZXt7diyIGA3AN////hyuGgRd39mB3EjJ4pa2HJiKK3QYGBgaGyxyvGRgYGBhMzbsYTM27sPqDiZBHYYbA/apt5PofOZTQFej+EEUJJRQ/dL98yiD25QaKhm4eDYZScWncToJ5+pW2Hpzd/fIppgaY4I6HvxgW8Wgw7Hj4C8U5OP3wdsNzFAXCAZLYY5pYgKEB2UQUp0CTCQt6Ovr//z+DSKAUkkIsSUNanItoJwEAso9Bdemnc80AAAAASUVORK5CYII=","art/poster-ship-it.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAQCAYAAAAiYZ4HAAAA/0lEQVR42pWSsU4CQRCGvxlIDDGxJRor2zOBXEdhpWfiC1jyAtaEUFBZ8QDa2VhCbTSRjsJKQ+EjaLQkVlY7FOvuwXERmGQz8+/O7uw//0iSZsYWVgU4HNxvlPzRbfsLwZyBSu7NKSaOx2YfgEaoEBLAJ6k6H4tDBS6m13/nbRRATHELTMzluOir4aVgr6NZjNPLvRUeugjehj+lZAOHWEEFHhp9aPrN1vsEgBnwcnxCyIkVxucH7NTv/m1p5JikmVVE7FdZu5I0MwU4ffpeK9quSc7h+eqL2tF0A607y10q2tltvXyWspv9qIX4X0YczsSUzx7Ls1QUsQzLtuM9B3snYrknGMGDAAAAAElFTkSuQmCC","brand/logo-mark.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAACFUlEQVR4nGNgoDJgtpP/n37U9j+znfx/bHyaAphlkh0mcEvR+eh6WKjtiE2HvzMELHrCUMRrzlASLsTAcIGBgWnRSYYNDDJY1cMdwOeQQJUg+rqDgYGB4Qmcf/XYK6i4DgM3EwMDgwPDfwYGBoZPBxYwMjAwMDDCLD+yvochZ94WariBgYGBgUF7bgXCEckdKHJTknwYbAJLGD4dWMDICLN8IIBNYAkkCvpP32S4e/k2XS1X1lVlYGBgYGCkVtyTCxhhDEFJw/91SX50sbRp3iaG98/PMzIwoGXD6HgfhvsPnjOUztiLVWN3hjMDAwMDRfKKCpIMTfM2wcVwlgMH+lhR+A5Fv6kqDwNMuBxAL4AzBP5cO40mYkBVeYIOcJmDXQO15PE6IFBTAK8mSuWRASMDAwNDjaPY/4Iyb6I1UQNM6NrK0LL/FSMLssBAgNGCCGcueJTSh8KXm1NEkvzQL4heb/2MwpcjUZ7igsj4eT0uKaLkh2dBpNRJXNvlXjkjQTVkFkReDMFVqXhVrG2bTVKhhlIQ3Tw4C285cOHdR6IMNRDixyoOKwfU7dOwF0TIAFs+3l0VxPB8YTvD58o1DPrS7AwXn/5kYGBggLN520MYJOMrGUpn7CW6HCCrZwSzcHZdFwMDAwNDalMZg740O8M9Mswiq0EC8zkyuPj0JwMvkfqJcgCx+ZhS/SiJkCIbSQSwRAgAoBP6AS4UPEkAAAAASUVORK5CYII=","brand/signage.png":"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAAAQCAYAAACm53kpAAABW0lEQVR4nGNkYGBgkFF1/M8wAsGT2/sZWWRUHf/LqeoPtFsGCvxnYWBgYPjw5tlAO2TAANNAO2CgAVEBcGr3FLx8Quph4MIEfpziuOTIAaSYNShSgHTYuQGzm4VSA5Bj28w1h6A4cuwYFHxkYGBgYBCVUsYwF5u6CxP44Wx0PrkpCCUA5s/tZUhMLsaqEFeyVtT2hLPvX90O9ywuceTYfrrKCMVDyIBYdQwMEM+jq8cF0P2IEgBbth/AqRHdQ9jYyABbrOITRwf4PEGJueh+RAmAtWs2k2TBqd1TcAYMJYCUGCUVoPuRojJAUdsTp6eRs4yitic8AJHzqnTYOQZRKWW4GCxPS4edw+ppUsWJAYwyqo7/+QRF8Sp6/ewuSgpA5r9+dhdFraiUMlYxXGrRxUlRS4w4PvDp/WviAmC4gk/vXw+OdsBAAhYGBgaGH19xVzHDHTAyMIzs7jAAo/CkGWDgGHgAAAAASUVORK5CYII="}
const HABBLAUD_MANIFEST = {"wallArt":[{"id":"painting-mountains","kind":"painting","file":"art/painting-mountains.png","w":26,"h":16,"tiles":2,"title":"Montanhas ao amanhecer","framed":{"file":"art/framed/painting-mountains.png","w":32,"h":22}},{"id":"painting-beach","kind":"painting","file":"art/painting-beach.png","w":26,"h":16,"tiles":2,"title":"Praia tropical","framed":{"file":"art/framed/painting-beach.png","w":32,"h":22}},{"id":"painting-city-night","kind":"painting","file":"art/painting-city-night.png","w":26,"h":16,"tiles":2,"title":"Cidade \u00e0 noite","framed":{"file":"art/framed/painting-city-night.png","w":32,"h":22}},{"id":"painting-abstract","kind":"painting","file":"art/painting-abstract.png","w":26,"h":16,"tiles":2,"title":"Formas e cores","framed":{"file":"art/framed/painting-abstract.png","w":32,"h":22}},{"id":"painting-cat","kind":"painting","file":"art/painting-cat.png","w":26,"h":16,"tiles":2,"title":"Retrato de gato","framed":{"file":"art/framed/painting-cat.png","w":32,"h":22}},{"id":"painting-wave","kind":"painting","file":"art/painting-wave.png","w":26,"h":16,"tiles":2,"title":"A grande onda","framed":{"file":"art/framed/painting-wave.png","w":32,"h":22}},{"id":"painting-sunflowers","kind":"painting","file":"art/painting-sunflowers.png","w":26,"h":16,"tiles":2,"title":"Girass\u00f3is","framed":{"file":"art/framed/painting-sunflowers.png","w":32,"h":22}},{"id":"painting-rio","kind":"painting","file":"art/painting-rio.png","w":26,"h":16,"tiles":2,"title":"P\u00e3o de A\u00e7\u00facar","framed":{"file":"art/framed/painting-rio.png","w":32,"h":22}},{"id":"painting-wide-forest-lake","kind":"painting","file":"art/painting-wide-forest-lake.png","w":58,"h":24,"tiles":4,"title":"Lago na floresta","framed":{"file":"art/framed/painting-wide-forest-lake.png","w":64,"h":30}},{"id":"painting-wide-color-fields","kind":"painting","file":"art/painting-wide-color-fields.png","w":58,"h":24,"tiles":4,"title":"Campos de cor","framed":{"file":"art/framed/painting-wide-color-fields.png","w":64,"h":30}},{"id":"painting-wide-aurora","kind":"painting","file":"art/painting-wide-aurora.png","w":58,"h":24,"tiles":4,"title":"Aurora boreal","framed":{"file":"art/framed/painting-wide-aurora.png","w":64,"h":30}},{"id":"poster-coffee","kind":"poster","file":"art/poster-coffee.png","w":12,"h":16,"tiles":1,"title":"Caf\u00e9","variant":"coffee"},{"id":"poster-rocket","kind":"poster","file":"art/poster-rocket.png","w":12,"h":16,"tiles":1,"title":"Foguete","variant":"rocket"},{"id":"poster-code","kind":"poster","file":"art/poster-code.png","w":12,"h":16,"tiles":1,"title":"C\u00f3digo","variant":"code"},{"id":"poster-cat","kind":"poster","file":"art/poster-cat.png","w":12,"h":16,"tiles":1,"title":"Gato","variant":"cat"},{"id":"poster-bug","kind":"poster","file":"art/poster-bug.png","w":12,"h":16,"tiles":1,"title":"Sem bugs","variant":"bug"},{"id":"poster-ship-it","kind":"poster","file":"art/poster-ship-it.png","w":12,"h":16,"tiles":1,"title":"Ship it!","variant":"ship_it"}],"brand":{"signage":{"file":"brand/signage.png","w":64,"h":16},"mark":{"file":"brand/logo-mark.png","w":32,"h":32}}}
let HABBLAUD = null
// The engine is evaluated on first use, so a page that never draws the office pays no start-up for it.
const habblaudEngine = () => HABBLAUD || (HABBLAUD = habblaudBuild())
function habblaudBuild() {
var Vc=Object.defineProperty;var $c=(r,e)=>{for(var t in e)Vc(r,t,{get:e[t],enumerable:!0})};var Ds={};var Fs={...Ds};function Hs(r,e){Fs[r]=e}var Kc="en";function g(r,e){let t=Fs[Kc],o=t&&t[r]||r;return!e||e.length===0?o:o.replace(/\{(\d+)\}/g,(n,s)=>Number(s)<e.length?String(e[Number(s)]):n)}Hs("en",{" (a caminho)":" (on the way)"," ({0} a {1})":" ({0}-{1})"," \xB7 valendo \u{1FA99}{0}":" \xB7 betting \u{1FA99}{0}","# Novidades da vers\xE3o 1.5":"# What's new in version 1.5","(demonstra\xE7\xE3o)":"(demo)","(sem texto)":"(no text)","1 agente":"1 agent","1 andar":"1 floor","1 curtida":"1 like","1 pr\xE9dio aceso agora":"1 building lit now","1 tarefa j\xE1 conclu\xEDda":"1 task already done","1 visita":"1 visit","1 visitante agora":"1 visitor now","A cidade bateu a meta da semana!":"The city hit this week's goal!","A cidade bateu a meta da semana: {0}!":"The city hit this week's goal: {0}!","A cidade consumiu \u2248 {0} esta semana":"The city used \u2248 {0} this week","A meta aparece com 10 pr\xE9dios acesos.":"The goal shows up with 10 lit buildings.","A navega\xE7\xE3o trava ao voltar da tela de detalhes":"Navigation freezes when going back from the details screen","A p\xE1gina explica a API com exemplos; o trecho relevante confirma o formato esperado.":"The page explains the API with examples; the relevant part confirms the expected format.","A soma aparece com 10 pr\xE9dios ou mais.":"The total shows up with 10 buildings or more.","A \xE1rea est\xE1 cheia: s\xF3 os jogadores mais perto aparecem.":"The area is full: only the closest players show up.","Abrindo no computador":"Opening on the computer","Abrindo no editor":"Opening in the editor","Abrindo {0}":"Opening {0}",Abrir:"Open","Abriu {0}":"Opened {0}","Aceito!":"Deal!","Acesso \xE0 rede: {0}":"Network access: {0}",Acess\u00F3rio:"Accessory","Acho que o problema est\xE1 no c\xE1lculo; vou conferir quem chama essa fun\xE7\xE3o.":"I think the problem is in the calculation; I'll check who calls this function.","Acompanhando os subagentes":"Keeping an eye on subagents","Acompanhando um log":"Following a log","Acompanhando {0}":"Following {0}","Acorda, zaga!":"Wake up, defense!","Acordei! Bora.":"I'm up! Let's go.","Acordo cedo para codar":"I get up early to code","Adiciona cupom de desconto no checkout":"Add discount coupons to checkout","Adiciona deduplica\xE7\xE3o na ingest\xE3o":"Add deduplication to ingestion","Adiciona formul\xE1rio de contato":"Add a contact form","Adiciona integra\xE7\xE3o com o Zendesk":"Add Zendesk integration","Adiciona modo escuro no app":"Add dark mode to the app","Adiciona rate limit nas rotas p\xFAblicas":"Add rate limiting to public routes","Adora competir: desafia os colegas no ping-pong, no videogame e no jokenp\xF4.":"Loves to compete: challenges coworkers at ping-pong, video games and rock-paper-scissors.","Agendando uma tarefa":"Scheduling a task",Agente:"Agent","Agente principal":"Main agent",Agentes:"Agents","Agentes esperando o dono":"Agents waiting for the owner","Agentes trabalhando":"Agents working","Agentes \xE0 toa":"Idle agents",Agora:"Now","Agora o site carrega mais r\xE1pido.":"The site now loads faster.","Agora sim \u{1F48B}":"Now we're talking \u{1F48B}","Aguardando um pouco":"Waiting a bit","Aguardando voc\xEA: {0}":"Waiting on you: {0}","Ah n\xE3o! Gol deles \u{1F629}":"Oh no! Their goal \u{1F629}","Ainda aqui a essa hora? \u{1F319}":"Still here at this hour? \u{1F319}","Ainda sem pr\xE9dio":"No building yet","Ajustar layout mobile":"Adjust mobile layout","Ajustar prompt":"Tweak prompt",Aleat\u00F3rio:"Random","Algo deu errado":"Something went wrong",Algu\u00E9m:"Someone","Amanh\xE3 tem mais \u{1F4FA}":"More tomorrow \u{1F4FA}","Amanh\xE3 \xE9 o \xFAltimo cap\xEDtulo!":"The finale is tomorrow!","Analisar logs de erro":"Analyze error logs","Antes de mexer, vale entender como esse fluxo est\xE1 montado hoje.":"Before touching anything, it's worth understanding how this flow is built today.","Ao vivo":"Live",Apagado:"Deleted",Apar\u00EAncia:"Appearance","Aperta o bot\xE3o!":"Press the button!","Aposta? S\xF3 um pouquinho \u{1F4B0}":"A bet? Just a little one \u{1F4B0}",Apostas:"Betting","Aposto que bato teu recorde \u{1F47E}":"Bet I'll beat your high score \u{1F47E}","Aposto \u{1FA99}{v} no jokenp\xF4!":"I bet \u{1FA99}{v} on rock-paper-scissors!","Apresentando o plano":"Presenting the plan",Aprovado:"Approved","Aprovado no Habblaud":"Approved in Habblaud","Aprovado no Habblaud (sempre permitir)":"Approved in Habblaud (always allow)","Arquivo atualizado: {0}":"File updated: {0}","Arquivo criado: {0} ({1} linhas)":"File created: {0} ({1} lines)",Atividade:"Activity","Atualizando a lista de tarefas":"Updating the task list","Atualizando a tarefa #{0}":"Updating task #{0}","Atualizando do remoto (git pull)":"Pulling from remote (git pull)","Atualizando uma p\xE1gina publicada":"Updating a published page","At\xE9 3 tentativas, com espera crescente":"Up to 3 attempts, with increasing delays","At\xE9 mais!":"See you!","Auditoria de desempenho":"Performance audit",Autom\u00E1tico:"Automatic","Avisar o cliente":"Notify the customer","Aviso do Habblaud World.":"Notice from Habblaud World.",Avisos:"Alerts","A\xE7\xF5es perto de voc\xEA":"Actions near you",Baixar:"Download","Baixar a imagem do banco":"Pull the database image","Baixar meus dados":"Download my data","Bal\xF5es de atividade":"Activity bubbles","Banco ({0}): {1}":"Database ({0}): {1}",Banheiros:"Restrooms",Barba:"Beard",Bater:"Knock","Bater na porta de {0}":"Knock on {0}'s door","Batom perfeito \u{1F484}":"Perfect lipstick \u{1F484}",Bloqueados:"Blocked",Bloquear:"Block","Bloqueio feito: voc\xEAs deixam de se ver.":"Blocked: you no longer see each other.","Boa sorte!":"Good luck!","Boa!":"Nice!","Bom demais!":"Too good!","Bom dia! \u2600\uFE0F":"Good morning! \u2600\uFE0F",Bon\u00E9:"Cap","Bora codar!":"Let's code!","Bora correr no fim de semana?":"Wanna go running this weekend?","Bora dar um tapa no visual? \u{1F484}":"Time for a touch-up? \u{1F484}","Bora dar uma pausa na copa?":"Break in the kitchen?","Bora jogar online hoje?":"Wanna play online tonight?","Bora no fliperama?":"Hit the arcade?","Bora tomar um caf\xE9? \u2615":"Grab a coffee? \u2615","Bora trocar uma ideia?":"Wanna chat?","Bora um caf\xE9?":"Coffee?","Bora uma partida no videogame? \u{1F3AE}":"Up for a video game match? \u{1F3AE}","Bora uma partidinha? \u{1F3D3}":"Quick game? \u{1F3D3}","Bora ver TV? \u{1F4FA}":"Wanna watch TV? \u{1F4FA}","Bora ver desenho?":"Wanna watch cartoons?","Bora ver o cap\xEDtulo de hoje?":"Wanna watch today's episode?","Bora ver o futebol?":"Wanna watch the soccer game?","Bora ver um pouco de TV?":"Wanna watch some TV?","Bora!":"Let's go!","Bora, time!":"Come on, team!","Build de produ\xE7\xE3o":"Production build","Buscando do remoto (git fetch)":"Fetching from remote (git fetch)","Buscando no c\xF3digo":"Searching the code","Buscando \u201C{0}\u201D":"Searching for \u201C{0}\u201D","CI falhou":"CI failed","CI falhou ({0})":"CI failed ({0})","CI falhou: {0}":"CI failed: {0}","CI passou":"CI passed","CI passou: {0}":"CI passed: {0}","CI verde de novo!":"CI green again!",Cabelo:"Hair","Cabelo no lugar \u2705":"Hair on point \u2705",Cafe\u00EDna:"Caffeine","Caf\xE9 de gra\xE7a \xE9 o melhor caf\xE9":"Free coffee is the best coffee",Calma:"Calm",Cal\u00E7a:"Pants","Carimbo de hoje: {0}":"Today's stamp: {0}","Carimbo deixado na portaria.":"Stamp left at the front desk.","Carimbo deixado na portaria: {0}":"Stamp left at the front desk: {0}","Carimbos da portaria":"Stamps at the front desk","Carimbos da portaria: nenhum ainda":"Stamps at the front desk: none yet",Carrinho:"Cart",Cart\u00E3o:"Card","Chamando um subagente":"Calling a subagent","Chamando {0}":"Calling {0}","Chegou ao escrit\xF3rio":"Arrived at the office","Chegue a 2 passos da porta de um pr\xE9dio e aperte K para bater.":"Get within 2 steps of a building's door and press K to knock.","Chegue mais perto da porta para bater (at\xE9 2 passos).":"Get closer to the door to knock (up to 2 steps).","Chegue mais perto da porta para carimbar.":"Get closer to the door to stamp.","Chegue mais perto da porta para curtir (at\xE9 4 passos).":"Get closer to the door to like (up to 4 steps).","Chegue mais perto da porta para entrar.":"Get closer to the door to go in.","Chegue perto da porta de um pr\xE9dio (at\xE9 4 passos) e aperte L para curtir.":"Get close to a building's door (up to 4 steps) and press L to like.","Chegue perto da porta de um pr\xE9dio e aperte E.":"Get close to a building's door and press E.","Chegue perto da porta para curtir (L).":"Get close to the door to like (L).","Chora n\xE3o\u2026 \u{1F62D}":"Don't cry\u2026 \u{1F62D}","Ciclo dia/noite":"Day/night cycle","Cinco minutinhos\u2026 t\xE1, bora.":"Five more minutes\u2026 fine, let's go.","Clicando na p\xE1gina":"Clicking on the page","Cliente Zendesk":"Zendesk client","Clonando reposit\xF3rio":"Cloning a repository","Cl\xE1ssico!":"A classic!","Cobrir com testes":"Cover with tests","Codo de madrugada":"I code late at night","Codo em sil\xEAncio":"I code in silence","Codo ouvindo m\xFAsica":"I code with music on","Com carinho":"With love",Comando:"Command","Comando em segundo plano":"Background command","Comando no terminal":"Terminal command","Comando rodando em segundo plano (id b{0}). Voc\xEA recebe um aviso quando ele terminar.":"Command running in the background (id b{0}). You'll be notified when it finishes.","Comando rodando em segundo plano (sess\xE3o {0}).":"Command running in the background (session {0}).","Come\xE7ou a tarefa #{0}":"Started task #{0}","Come\xE7ou uma conversa nova (/clear)":"Started a new conversation (/clear)",'Commit: "ajustes finais (agora vai)"':'Commit: "final tweaks (for real this time)"',"Como trato a falha de rede no checkout?":"How should I handle network failures at checkout?","Comparando arquivos":"Comparing files",Competi\u00E7\u00E3o:"Competition","Compilando o projeto":"Building the project","Compilar o projeto":"Compile the project",Concluiu:"Done","Concluiu a tarefa":"Finished the task","Concluiu a tarefa #{0}":"Completed task #{0}","Concluiu em {0}":"Done in {0}","Conclu\xED a tarefa; deixei tudo verde no build e nos testes.":"Task complete; the build and the tests are all green.",Conclu\u00EDdo:"Done","Conferindo a data e a hora":"Checking the date and time","Conferindo a equipe":"Checking on the team","Conferindo as branches":"Checking branches","Conferindo as mudan\xE7as (diff)":"Reviewing changes (diff)","Conferindo o git status":"Checking git status","Conferindo os tipos (TypeScript)":"Checking types (TypeScript)","Conferindo processos":"Checking processes","Conferindo processos e portas":"Checking processes and ports","Conferindo quem usa a porta {0}":"Checking who's using port {0}","Conferindo sa\xEDda do terminal":"Checking terminal output","Conferindo um arquivo":"Checking a file","Conferindo vari\xE1veis de ambiente":"Checking environment variables",Configura\u00E7\u00F5es:"Settings",Confirmar:"Confirm","Confirmar: bloquear":"Confirm: block","Confirma\xE7\xE3o do pedido":"Order confirmation","Consultando o banco de dados":"Querying the database","Conta piada em toda conversa e faz a roda rir.":"Cracks a joke in every chat and gets the group laughing.","Contando linhas":"Counting lines","Contando linhas de {0}":"Counting lines in {0}","Contando linhas de {0} arquivos":"Counting lines in {0} files","Continue assim":"Keep it up","Conversa compactada":"Conversation compacted","Conversa compactada automaticamente":"Conversation compacted automatically",Conversando:"Chatting",Copa:"Kitchen","Copa. Agora. Tenho novidade \u{1F440}":"Kitchen. Now. I've got news \u{1F440}",Cor:"Color","Corrigir navega\xE7\xE3o":"Fix navigation","Corrigir parse de datas":"Fix date parsing","Corta!":"Smash!","Cria a p\xE1gina de checkout com resumo do pedido":"Build the checkout page with an order summary","Cria a se\xE7\xE3o de depoimentos na home":"Build the testimonials section on the home page","Cria a tela de perfil com foto e edi\xE7\xE3o":"Build the profile screen with photo and editing","Criar migration de refunds":"Create refunds migration","Criar p\xE1gina de checkout":"Create checkout page","Criar tela de perfil":"Create profile screen",Cumprimentar:"Greet","Cumprimentar quem est\xE1 perto":"Greet someone nearby",Cumprimentos:"Greetings",Curtir:"Like","Curtir o pr\xE9dio de {0}":"Like {0}'s building",Custo:"Cost",C\u00E2mera:"Camera","C\xF3digo do pr\xE9dio":"Building code",'C\xF3digo do pr\xE9dio: "Ir para", no minimapa, leva at\xE9 a porta':'Building code: "Go to", on the minimap, takes you to the door',Dados:"Data","De novo!":"Again!","De novo, valendo!":"Again, for real this time!","Decolando!":"Taking off!","Deduplicar eventos":"Deduplicate events","Defende essa!":"Return this one!","Deixa quieto \u{1F605}":"Forget it \u{1F605}","Deixar um carimbo":"Leave a stamp","Deixei rodando em segundo plano: {0}. Volto assim que terminar.":"Left it running in the background: {0}. I'll be back as soon as it finishes.","Delegando: {0}":"Delegating: {0}",Demonstra\u00E7\u00E3o:"Demo","Demorou!":"Sure thing!",Denunciado:"Reported",Denunciar:"Report","Den\xFAncia enviada.":"Report sent.","Den\xFAncia enviada. Obrigado: a modera\xE7\xE3o vai olhar.":"Report sent. Thanks: the moderators will take a look.","Deploy na sexta? \u{1F608}":"Deploy on a Friday? \u{1F608}",Depois:"Later",Descurtir:"Unlike","Desfazendo mudan\xE7as (git reset)":"Undoing changes (git reset)","Desfazer o like no pr\xE9dio de {0}":"Undo the like on {0}'s building",Detalhe:"Detail","Deu bom!":"It worked!","Devagar com os likes: espere um pouquinho.":"Easy on the likes: wait a moment.","Devagar: espere um pouco antes de ir para outro pr\xE9dio.":"Slow down: wait a bit before going to another building.","Devagar: o mundo pediu um tempo entre as a\xE7\xF5es.":"Slow down: the world asked for a pause between actions.","Devagar: um cumprimento a cada 3 segundos.":"Slow down: one greeting every 3 seconds.",Dia:"Day","Discuss\xE3o no f\xF3rum: {0}":"Forum discussion: {0}","Dizem que {sala} vai pro ar hoje\u2026":"Word is {sala} goes live today\u2026","Docker: {0}":"Docker: {0}","Documenta\xE7\xE3o oficial: {0}":"Official documentation: {0}","Duelo no fliperama":"Arcade showdown",Dura\u00E7\u00E3o:"Duration","Duvido voc\xEA me ganhar \u{1F3AE}":"Bet you can't beat me \u{1F3AE}","D\xE1 para resolver com uma mudan\xE7a pequena, sem quebrar a API existente.":"This can be fixed with a small change, without breaking the existing API.","E a\xED, tudo certo?":"Hey, all good?","E o fim de semana?":"Any weekend plans?","E-mail":"Email",Economia:"Thrift",Editando:"Editing","Editando arquivo":"Editing a file","Editando notebook {0}":"Editing notebook {0}","Editando via terminal":"Editing via the terminal","Editando {0}":"Editing {0}","Ei, {nome}!":"Hey, {nome}!","Eita!":"Yikes!",Elevador:"Elevator","Em quais telas aplico a mudan\xE7a?":"Which screens should I apply the change to?","Empatamos, ent\xE3o.":"A tie, then.","Empate! De novo!":"Tie! Again!",Empresa:"Company","Empresta o pente?":"Can I borrow your comb?","Encontrei o ponto do problema; vou ajustar agora.":"Found the source of the problem; fixing it now.","Enquanto o build roda\u2026 bora! \u23F3":"While the build runs\u2026 let's go! \u23F3","Enquanto voc\xEA estava fora":"While you were away","Entrando na cidade\u2026":"Entering the city\u2026","Entrando no modo de planejamento":"Entering plan mode",Entrar:"Sign in","Entrar (E)":"Enter (E)","Entre no pr\xE9dio ou chegue mais perto da porta para carimbar.":"Go into the building or get closer to the door to stamp.",Entrega:"Delivery","Entrega: {0}. Resumo enviado ao agente principal.":"Delivered: {0}. Summary sent to the main agent.","Entregando o resultado":"Delivering the result","Entregando: {0}":"Delivering: {0}","Entrego r\xE1pido":"I ship fast","Entregou: {0}":"Delivered: {0}","Enviando algo para voc\xEA":"Sending you something","Enviando commits (git push)":"Pushing commits (git push)","Enviou commits ao GitHub":"Pushed commits to GitHub","Enviou commits para {0}":"Pushed commits to {0}","Era pra ser pedra!":"I meant to throw rock!","Erro de rede":"Network error","Erro em {0}":"Error in {0}","Escolha um carimbo para a portaria":"Pick a stamp for the front desk","Escrevendo a resposta":"Writing the reply","Escrevendo arquivo":"Writing a file","Escrevendo um arquivo":"Writing a file","Escrevendo {0}":"Writing {0}","Escrever testes do carrinho":"Write cart tests","Escrevi 300 linhas e apaguei 400":"Wrote 300 lines and deleted 400",Escrit\u00F3rio:"Office","Escutando {0}":"Listening to {0}","Espelho? Preciso me arrumar \u2728":"Mirror? I need to freshen up \u2728","Esperando o dono":"Waiting for the owner","Esperando o shell":"Waiting on shell","Esperando o shell terminar":"Waiting for the shell to finish","Esperando o shell: ":"Waiting on shell: ","Esperando um shell":"Waiting on a shell","Esperando {0} shells: ":"Waiting on {0} shells: ",Esporte:"Sports","Essa pessoa n\xE3o est\xE1 mais por perto.":"That person isn't nearby anymore.","Esse bug em {sala} t\xE1 osso":"This bug in {sala} is brutal","Esse cabelo n\xE3o colabora\u2026":"This hair won't cooperate\u2026","Esse caf\xE9 t\xE1 forte!":"This coffee is strong!","Esse casal! \u{1F60D}":"These two! \u{1F60D}","Esse desenho \xE9 demais!":"This cartoon is awesome!","Esse goleiro \xE9 bom demais":"That goalie is way too good","Esse vil\xE3o n\xE3o presta":"That villain is no good","Este pr\xE9dio est\xE1 fechado a visitas.":"This building is closed to visitors.","Este pr\xE9dio n\xE3o est\xE1 mais aqui.":"This building isn't here anymore.","Este pr\xE9dio n\xE3o est\xE1 no mundo agora.":"This building isn't in the world right now.",Estilo:"Style","Eu assistia isso crian\xE7a!":"I watched this as a kid!","Eu sabia!":"I knew it!","Excluir a conta":"Delete the account","Excluir conta":"Delete account","Executando o m\xF3dulo {0}":"Running module {0}","Executando um script de shell":"Running a shell script","Executando um script {0}":"Running a {0} script","Executando {0}":"Running {0}","Existem 10 tipos de pessoas\u2026 \u{1F60F}":"There are 10 types of people\u2026 \u{1F60F}","Explorando pastas":"Exploring folders",Extrato:"Statement","Fazendo commit":"Committing","Fazendo merge":"Merging","Fazendo rebase":"Rebasing","Fazendo uma pergunta a voc\xEA":"Asking you a question","Fazendo uma requisi\xE7\xE3o HTTP":"Making an HTTP request",Fechado:"Closed","Fechado a visitas":"Closed to visitors",Fechar:"Close","Feito. A mudan\xE7a ficou pequena e coberta por testes.":"Done. The change is small and covered by tests.",Ferramenta:"Tool","Fica o caf\xE9":"Have a coffee","Ficou \xF3timo!":"Looks great!","Fila local at\xE9 a conex\xE3o voltar":"Local queue until the connection is back","Filtrando JSON":"Filtering JSON","Fingindo ser outra pessoa":"Pretending to be someone else","Fliperama? \u{1F47E}":"Arcade? \u{1F47E}",Fofoca:"Gossip",Fone:"Headphones","Formul\xE1rio de contato":"Contact form","Frase de apresenta\xE7\xE3o":"Intro phrase","Fui! Trabalho chegou":"Gotta go! Work's here","Funciona na minha m\xE1quina! \u{1F602}":"Works on my machine! \u{1F602}","F\xE3 de pixel art":"Pixel art fan","GOLA\xC7O! \u26BD":"WHAT A GOAL! \u26BD",Games:"Games","Ganhei de {a} a {b}! \u{1F3C6}":"I won {a} to {b}! \u{1F3C6}","Ganhei essa! \u{1F3C6}":"Won that one! \u{1F3C6}","Ganhei por W.O.! \u{1F60E}":"Won by forfeit! \u{1F60E}","Ganhei! \u{1F4B0}":"I won! \u{1F4B0}","Ganhei! \u{1F60E}":"I won! \u{1F60E}","Ganhou {0} de {1}":"Won {0} against {1}","Gente de cachorro":"Dog person","Gente de gato":"Cat person","Gerar o relat\xF3rio completo":"Generate the full report","GitHub CLI: gh {0}":"GitHub CLI: gh {0}","GitHub no escrit\xF3rio":"GitHub in the office","Guardando mudan\xE7as (stash)":"Stashing changes (stash)","Guardar e enviar depois":"Save and send later","HABBLAUD_WORLD_URL recusada":"HABBLAUD_WORLD_URL rejected","Habblaud World":"Habblaud World",Hahaha:"Hahaha","Hahaha!":"Hahaha!",Halloween:"Halloween",Hoje:"Today","Hoje eu t\xF4 on \u{1F60E}":"I'm on fire today \u{1F60E}","Hoje \xE9 meu dia!":"It's my day!",Hora:"Hour","H\xE3? Ah\u2026 bora \u{1F634}":"Huh? Oh\u2026 okay \u{1F634}","Idempot\xEAncia nos webhooks":"Webhook idempotency",Idioma:"Language","Ih, tenho que ir!":"Uh-oh, gotta go!","Implementa estorno de pagamentos via Pix":"Implement refunds for instant payments","Implementar rota POST /refunds":"Implement POST /refunds route","Instabilidade na API, tentando de novo":"API hiccup, retrying","Instalando depend\xEAncias":"Installing dependencies","Instalar as depend\xEAncias":"Install the dependencies","Integrar c\xE1lculo de frete":"Integrate shipping calculation",Integra\u00E7\u00E3o:"Integration","Interrompido pelo usu\xE1rio":"Interrupted by user","Interrompido por voc\xEA":"Interrupted by you","Investigar causa do bug":"Find the bug's root cause","Investigar fuso hor\xE1rio":"Investigate time zone",In\u00EDcio:"Start",Ir:"Go","Ir at\xE9 a porta deste pr\xE9dio":"Go to this building's door","Ir para":"Go to","Ir para um pr\xE9dio pelo c\xF3digo":"Go to a building by its code","Isso foi p\xEAnalti!":"That was a penalty!","Joga ping-pong, se alonga e vibra com o futebol na TV.":"Plays ping-pong, stretches and cheers for soccer on TV.","Jogando pingue-pongue":"Playing ping-pong","Jogando videogame":"Playing video games",Jokenp\u00F4:"Rock-paper-scissors","Jokenp\xF4 valendo nada?":"Rock-paper-scissors for nothing?","Jokenp\xF4 valendo \u{1FA99}{v}?":"Rock-paper-scissors for \u{1FA99}{v}?","Jokenp\xF4? S\xF3 pela honra \u{1F605}":"Rock-paper-scissors? Just for glory \u{1F605}","Jo\u2026":"Rock\u2026","Juiz ladr\xE3o! \u{1F624}":"The ref's a crook! \u{1F624}","Juntando os resultados da equipe":"Gathering the team's results","J\xE1 \xE9 o quinto caf\xE9 \u2615":"Fifth coffee already \u2615","J\xE1 \xE9!":"You bet!","Ken\u2026":"Paper\u2026",La\u00E7o:"Bow",Leitura:"Reading","Lendo a p\xE1gina":"Reading the page","Lendo arquivo":"Reading a file","Lendo o hist\xF3rico do git":"Reading git history","Lendo recursos MCP":"Reading MCP resources","Lendo uma p\xE1gina":"Reading a page","Lendo {0}":"Reading {0}","Limite do dia atingido: amanh\xE3 tem mais.":"Daily limit reached: more tomorrow.","Limite semanal":"Weekly limit","Linha do tempo":"Timeline",Linhas:"Lines","Lint e tipos":"Lint and types","Lista de tarefas atualizada":"Task list updated","Listando {0}":"Listing {0}","Look aprovado \u2728":"Look approved \u2728",Lounge:"Lounge","Luzes acesas":"Lights on","Luzes apagadas":"Lights off","META DA CIDADE":"CITY GOAL","Maiores esperas":"Longest waits","Mais perto da porta, d\xE1 para bater (K).":"Closer to the door, you can knock (K).","Mais simples, mas some quando o servidor reinicia":"Simpler, but lost when the server restarts","Mandou bem!":"Well done!","Mapear arquivos envolvidos":"Map affected files","Mapear fluxo de estorno":"Map refund flow","Melhor de tr\xEAs!":"Best of three!","Melhora o SEO das p\xE1ginas do blog":"Improve SEO on the blog pages","Melhora o layout mobile da vitrine":"Improve the storefront's mobile layout","Melhora o prompt para respostas mais curtas":"Improve the prompt for shorter replies",Mem\u00F3ria:"Memory","Mensagem com um bot\xE3o para tentar de novo":"Message with a button to try again","Mensagem para {0}":"Message to {0}","Mensagem pelo Habblaud":"Message via Habblaud","Mentira!":"No way!","Mentira!!":"No way!!","Mergeou {0}":"Merged {0}","Meta batida!":"Goal reached!","Meta tags do blog":"Blog meta tags","Meu build passou de primeira \u{1F60E}":"My build passed on the first try \u{1F60E}","Meu comando terminou! \u{1F3C3}":"My command finished! \u{1F3C3}","Meu comando t\xE1 rodando, d\xE1 tempo \u23F3":"My command's running, there's time \u23F3","Meu c\xF3digo n\xE3o tem bug, tem feature surpresa":"My code has no bugs, just surprise features","Meu dia":"My day","Meu dinheiro\u2026 \u{1F62D}":"My money\u2026 \u{1F62D}","Mexendo na nuvem ({0})":"Working in the cloud ({0})","Mexendo nas tags":"Working with tags","Mexendo nas worktrees":"Working with worktrees","Migra\xE7\xE3o do banco":"Database migration","Minimapa: clique para levar a c\xE2mera at\xE9 l\xE1":"Minimap: click to move the camera there",Modelo:"Model","Modo claro, sem medo":"Light mode, no fear","Modo demonstra\xE7\xE3o":"Demo mode","Modo discreto: o dono n\xE3o mostra os agentes.":"Discreet mode: the owner doesn't show the agents.","Modo discreto: o dono n\xE3o mostra os agentes. As salas aparecem vazias, com a luz acesa.":"Discreet mode: the owner doesn't show the agents. The rooms look empty, with the lights on.","Modo escuro sempre":"Dark mode, always","Mole demais \u{1F60E}":"Easy peasy \u{1F60E}","Monitorando um processo":"Monitoring a process","Mostrando texto no terminal":"Printing text to the terminal","Motivo da den\xFAncia":"Report reason","Movido a caf\xE9":"Powered by coffee","Movido a caf\xE9: a cafeteira da copa \xE9 a segunda casa.":"Runs on coffee: the kitchen coffee maker is a second home.","Mudando de pasta":"Changing folders","Muito bom \u{1F602}":"So good \u{1F602}",Mundo:"World","Na quina!":"Right on the edge!","Na trave!":"Off the post!",Natal:"Christmas","Navegador: {0}":"Browser: {0}","Navegando no navegador":"Browsing in the browser","Nem me fala\u2026":"Tell me about it\u2026",Nenhum:"None","Nenhum pr\xE9dio aceso para visitar agora.":"No lit building to visit right now.","Nenhum pr\xE9dio com o c\xF3digo {0}.":"No building with code {0}.","Ningu\xE9m me para!":"Nobody can stop me!","Ningu\xE9m por perto para cumprimentar.":"Nobody nearby to greet.","No mundo desde {0}":"In the world since {0}",Nome:"Name","Nome de jogador":"Player name","Nome ofensivo":"Offensive name",Normal:"Normal","Nota 10":"Top marks","Nova tarefa: {0}":"New task: {0}","Nova tarefa: \u201C{0}\u201D":"New task: \u201C{0}\u201D","N\xE3o acredito \u{1F62E}":"I can't believe it \u{1F62E}","N\xE3o acredito! \u{1F631}":"No way! \u{1F631}","N\xE3o acredito\u2026":"I can't believe it\u2026","N\xE3o combina com este cabelo":"Doesn't go with this hair","N\xE3o combina com o bon\xE9 ou o gorro":"Doesn't go with the cap or beanie","N\xE3o combina com o la\xE7o":"Doesn't go with the bow","N\xE3o d\xE1 para curtir o pr\xF3prio pr\xE9dio.":"You can't like your own building.","N\xE3o perde um programa na TV do lounge (de prefer\xEAncia com pipoca).":"Never misses a show on the lounge TV (ideally with popcorn).","N\xE3o vale!":"That doesn't count!","N\xE3o valeu!":"That didn't count!","N\xE3o verificado":"Unverified","N\xE3o verificado: os dados deste pr\xE9dio est\xE3o em revis\xE3o.":"Unverified: this building's data is under review.","O Habblaud World vai reiniciar: a conex\xE3o cai e volta sozinha.":"Habblaud World is restarting: the connection drops and comes back on its own.","O bot n\xE3o est\xE1 encaminhando para humano":"The bot isn't handing off to a human","O carimbo n\xE3o foi deixado. Tente de novo.":"The stamp wasn't left. Try again.","O c\xF3digo tem o formato HB-XXXX (letras e n\xFAmeros, sem 0, O, 1, I, L e U).":"The code looks like HB-XXXX (letters and numbers, no 0, O, 1, I, L or U).","O dono deste pr\xE9dio n\xE3o recebe batidas na porta.":"This building's owner doesn't take knocks.","O mais seguro \xE9 cobrir com um teste primeiro e depois ajustar o c\xF3digo.":"The safest move is to cover it with a test first and then adjust the code.","O mundo n\xE3o respondeu a tempo. Tente de novo.":"The world didn't answer in time. Try again.","O pr\xE9dio est\xE1 lotado (20 visitantes). Tente daqui a pouco.":"The building is full (20 visitors). Try again in a bit.","O pr\xE9dio fechou a visitas: voc\xEA voltou para a rua.":"The building closed to visitors: you're back on the street.","O pr\xE9dio saiu do mundo: voc\xEA voltou para a rua.":"The building left the world: you're back on the street.","O relat\xF3rio di\xE1rio est\xE1 vindo com datas erradas":"The daily report is coming out with wrong dates","O total do carrinho n\xE3o atualiza ao remover item":"The cart total doesn't update when an item is removed",Ocioso:"Idle","Oi, oi!":"Hey there!","Oi, prazer!":"Hi, nice to meet you!","Olha a cara dele \u{1F602}":"Look at his face \u{1F602}","Olha essa!":"Check this out!","Olhando um commit (git show)":"Looking at a commit (git show)","Olhando {0}":"Looking at {0}",Olhos:"Eyes","Ol\xE1!":"Hello!","Onde guardo o cache das sess\xF5es de login?":"Where should I store the login session cache?","Opa!":"Oh yeah!","Opa, me chamaram! \u{1F3C3}":"Oops, they're calling me! \u{1F3C3}","Opa, {nome}! Beleza?":"Hey, {nome}! What's up?","Organizando a mem\xF3ria (compactando)":"Tidying up memory (compacting)","Organizando arquivos":"Organizing files",Organiza\u00E7\u00E3o:"Organization",Origem:"Source","Orquestrando um workflow":"Orchestrating a workflow","Os subagentes terminaram; vou juntar o que cada um encontrou.":"The subagents are done; I'll gather what each one found.","Os testes est\xE3o verdes \u2705":"Tests are green \u2705","Os webhooks est\xE3o duplicando cobran\xE7as, investiga":"The webhooks are duplicating charges, look into it","Otimiza a transforma\xE7\xE3o que est\xE1 lenta":"Optimize the slow transformation",Outro:"Other","Outro motivo":"Other reason","Ouvi dizer que vai ter pizza \u{1F355}":"I heard there's gonna be pizza \u{1F355}",PREFEITURA:"CITY HALL","Paga!":"Pay up!",Pagamento:"Payment","Papo na copa":"Kitchen chat","Parab\xE9ns pela entrega!":"Congrats on shipping!","Parando um processo":"Stopping a process","Parte de baixo":"Bottom","Partiu!":"Off we go!","Passa no espelho do banheiro para se arrumar sempre que pode.":"Stops by the bathroom mirror to freshen up whenever possible.","Passa o \u{1FA99}!":"Hand over the \u{1FA99}!","Passei por aqui":"I was here",Pasta:"Folder","Pausa pro caf\xE9? \u2615":"Coffee break? \u2615",Pausado:"Paused",Pedido:"Request","Pedido atendido":"Request handled","Pedido de permiss\xE3o":"Permission request",Pedidos:"Requests","Pedra, papel e tesoura? \u{1FA99}{v}!":"Rock, paper, scissors? \u{1FA99}{v}!","Pensamos igual \u{1F602}":"Great minds think alike \u{1F602}",Pensando:"Thinking","Pensando\u2026":"Thinking\u2026","Perdeu essa?!":"How'd he miss that?!","Perdeu {0} para {1}":"Lost {0} to {1}",Persegui\u00E7\u00E3o:"Harassment",Personalidade:"Personality","Pesquisando na web":"Searching the web","Pesquisando \u201C{0}\u201D":"Searching the web for \u201C{0}\u201D","Pesquisar documenta\xE7\xE3o":"Research documentation",Piadas:"Jokes","Pingue-pongue? \u{1F3D3}":"Ping-pong? \u{1F3D3}",Plano:"Plan","Playwright no navegador, uns 5 min":"Playwright in the browser, about 5 min","Pois \xE9":"Yep","Ponto! \u{1F3D3}":"Point! \u{1F3D3}","Por que o dev foi ao m\xE9dico? Muitos bugs \u{1F41B}":"Why did the dev see a doctor? Too many bugs \u{1F41B}","Posso ver junto? \u{1F4FA}":"Can I watch too? \u{1F4FA}","Prazer!":"Nice to meet you!","Precisa de voc\xEA":"Needs you","Precisa de voc\xEA: {0}":"Needs you: {0}","Preciso checar se outros lugares dependem desse comportamento.":"I need to check whether other places depend on this behavior.","Preciso de f\xE9rias \u{1F3D6}\uFE0F":"I need a vacation \u{1F3D6}\uFE0F","Preenchendo formul\xE1rio":"Filling out a form","Prefere ficar na sua: l\xEA, olha a janela e entra menos nas rodas.":"Keeps to themselves: reads, looks out the window and joins fewer groups.","Prepara o bolso \u{1F4B0}":"Get your wallet ready \u{1F4B0}","Preparando arquivos (git add)":"Staging files (git add)",Principal:"Main","Processados {0} registros em {1}s":"Processed {0} records in {1}s","Procurando ferramentas":"Looking for tools","Procurando um programa":"Looking for a program","Procurando {0}":"Looking for {0}",Projeto:"Project","Projeto Ac\xE1cia":"Project Acacia","Projeto Ametista":"Project Amethyst","Projeto Andr\xF4meda":"Project Andromeda","Projeto Arauc\xE1ria":"Project Araucaria","Projeto Aroeira":"Project Aroeira","Projeto Aurora":"Project Aurora","Projeto Baob\xE1":"Project Baobab","Projeto Buriti":"Project Buriti","Projeto Carna\xFAba":"Project Carnauba","Projeto Carvalho":"Project Oak","Projeto Cassiopeia":"Project Cassiopeia","Projeto Cedro":"Project Cedar","Projeto Centauro":"Project Centaurus","Projeto Cerejeira":"Project Cherry Tree","Projeto Cisne":"Project Cygnus","Projeto Citrino":"Project Citrine","Projeto Cocheiro":"Project Auriga","Projeto Cruzeiro do Sul":"Project Crux","Projeto Drag\xE3o":"Project Draco","Projeto Esmeralda":"Project Emerald","Projeto Figueira":"Project Fig Tree","Projeto F\xEAnix":"Project Phoenix","Projeto Granada":"Project Garnet","Projeto Hidra":"Project Hydra","Projeto Ip\xEA":"Project Ip\xEA","Projeto Jacarand\xE1":"Project Jacaranda","Projeto Jade":"Project Jade","Projeto Jaspe":"Project Jasper","Projeto Jatob\xE1":"Project Jatob\xE1","Projeto Lira":"Project Lyra","Projeto Lobo":"Project Lupus","Projeto L\xE1pis-laz\xFAli":"Project Lapis Lazuli","Projeto Magn\xF3lia":"Project Magnolia","Projeto Malaquita":"Project Malachite","Projeto Obsidiana":"Project Obsidian","Projeto Oliveira":"Project Olive Tree","Projeto Opala":"Project Opal","Projeto Palmeira":"Project Palm","Projeto Pav\xE3o":"Project Pavo","Projeto Peridoto":"Project Peridot","Projeto Peroba":"Project Peroba","Projeto Perseu":"Project Perseus","Projeto Pinheiro":"Project Pine","Projeto Pomba":"Project Columba","Projeto Quartzo":"Project Quartz","Projeto Quilha":"Project Carina","Projeto Rubi":"Project Ruby","Projeto Safira":"Project Sapphire","Projeto Salgueiro":"Project Willow","Projeto Sequoia":"Project Sequoia","Projeto Top\xE1zio":"Project Topaz","Projeto Tucano":"Project Tucana","Projeto Turmalina":"Project Tourmaline","Projeto Turquesa":"Project Turquoise","Projeto Vela":"Project Vela","Projeto \xC1gata":"Project Agate","Projeto \xC1guia":"Project Aquila","Projeto \xC2mbar":"Project Amber","Projeto \xD3rion":"Project Orion","Projeto \xD4nix":"Project Onyx","Pronto pra pr\xF3xima reuni\xE3o \u2728":"Ready for the next meeting \u2728","Pronto! Ajustei o necess\xE1rio e os testes passaram.":"Done! I adjusted what was needed and the tests passed.","Propor plano de implementa\xE7\xE3o":"Propose an implementation plan","Pr\xE9dio apagado: o dono pausou ou n\xE3o est\xE1 com o Habblaud aberto. As salas ficam escuras e vazias.":"Lights off: the owner paused or doesn't have Habblaud open. The rooms are dark and empty.","Pr\xE9dio bonito!":"Nice building!","Pr\xE9dio de {0}":"{0}'s building","Pr\xE9dio falso":"Fake building","Pr\xE9dio lindo":"Lovely building","Pr\xE9dio longe daqui":"Building far from here",Pr\u00F3ximo:"Next","Publicando uma p\xE1gina":"Publishing a page","Publicou a release {0}":"Published release {0}","Publicou uma release":"Published a release","Puxa papo na copa e sabe de tudo o que acontece nas salas.":"Strikes up chats in the kitchen and knows everything going on in the rooms.","P\xE3o-duro: aposta pouco e \xE0s vezes foge da aposta.":"Penny-pincher: bets small and sometimes dodges the bet.","P\xF4!":"Scissors!","Quais testes eu rodo antes do commit?":"Which tests should I run before committing?","Qual o motivo?":"What's the reason?","Qualquer sof\xE1 ou puff vira cama.":"Any couch or beanbag becomes a bed.","Quase!":"So close!","Que dia, hein":"What a day, huh","Que epis\xF3dio!":"What an episode!","Que fase\u2026":"Rough times\u2026","Que fome\u2026 almo\xE7o? \u{1F37D}\uFE0F":"So hungry\u2026 lunch? \u{1F37D}\uFE0F","Que gola\xE7o!":"What a screamer!","Que isso!":"Come on!","Que jogada!":"What a play!","Que lag \xE9 esse?!":"What's with this lag?!","Que ralo!":"What a shot!","Que reviravolta!":"What a twist!","Que romance\u2026":"So romantic\u2026","Que tal?":"How do I look?","Quem mexeu no package-lock?!":"Who touched the package-lock?!","Quem topa um jokenp\xF4 depois? \u{1F3B2}":"Who's up for rock-paper-scissors later? \u{1F3B2}","Quem t\xE1 ganhando?":"Who's winning?","Recebeu a sua resposta":"Got your answer","Recebeu resultado em segundo plano":"Got a background result",Recep\u00E7\u00E3o:"Reception",Recusado:"Denied","Recusado no Habblaud":"Denied in Habblaud","Refatorar \xE9 meu hobby":"Refactoring is my hobby","Refatorei {sala} inteiro hoje":"Refactored all of {sala} today","Regra de escalonamento":"Escalation rule","Release no ar!":"Release is live!","Release {0} no ar!":"Release {0} is live!","Repetindo um comando em lote":"Repeating a command in batch","Respira\u2026 tudo vai compilar \u{1F9D8}":"Breathe\u2026 it'll all compile \u{1F9D8}",Responder:"Reply","Responder no terminal":"Answer in terminal",Respondido:"Answered","Respondido no Habblaud":"Answered in Habblaud","Restaurando arquivos (git restore)":"Restoring files (git restore)","Resuma como tratar erros de rede com fetch":"Summarize how to handle network errors with fetch","Resuma o que importa para a nossa implementa\xE7\xE3o":"Summarize what matters for our implementation",Retomar:"Resume","Revanche no ping-pong? \u{1F3D3}":"Ping-pong rematch? \u{1F3D3}","Revanche!":"Rematch!","Revisando as tarefas":"Reviewing tasks","Revisar c\xF3digo existente":"Review existing code","Rodando o Claude Code":"Running Claude Code","Rodando o linter":"Running the linter","Rodando o script {0}":"Running script {0}","Rodando testes":"Running tests","Rodando um comando no terminal":"Running a command in the terminal","Rodando {0}":"Running {0}","Rodar a su\xEDte de testes":"Run the test suite","Rodar os testes de integra\xE7\xE3o":"Run the integration tests","Rodar os testes do m\xF3dulo":"Run the module tests","Rodar su\xEDte de testes":"Run test suite",Rodas:"Hangouts","R\xE1pido, e j\xE1 roda no docker-compose do projeto":"Fast, and already runs in the project's docker-compose","Sabia que {nome} aposta tudo no jokenp\xF4?":"Did you know {nome} bets it all on rock-paper-scissors?","Sabia!":"Knew it!",Saindo:"Leaving","Saindo do pr\xE9dio\u2026":"Leaving the building\u2026",Sair:"Sign out","Sair do mundo":"Leave the world","Sair do pr\xE9dio":"Leave","Sair do pr\xE9dio (Esc)":"Leave the building (Esc)","Sair pelo elevador":"Leave by the elevator",Sala:"Room",Salas:"Rooms","Salas do pr\xE9dio":"Building rooms","Salvando\u2026":"Saving\u2026",Salvar:"Save","Se arrumando no espelho":"Primping at the mirror","Segunda-feira, n\xE9\u2026":"Monday, huh\u2026","Sem caf\xE9 n\xE3o compila \u2615":"No coffee, no compile \u2615","Sem conex\xE3o com o Habblaud World agora; o Habblaud tenta de novo sozinho.":"No connection to Habblaud World right now; Habblaud tries again on its own.","Sem estresse.":"No stress.","Sem spoiler, por favor!":"No spoilers, please!","Sem \u{1FA99}\u2026 valendo nada?":"No \u{1FA99}\u2026 play for nothing?","Sempre aprendendo":"Always learning","Sempre com um livro da estante (ou o celular) na m\xE3o.":"Always has a book from the shelf (or a phone) in hand.","Servidor de desenvolvimento rodando em http://localhost:5173":"Development server running at http://localhost:5173",Sess\u00E3o:"Session","Sess\xE3o de 5 h":"5 h session","Sess\xE3o de 5 horas":"5-hour session","Sess\xE3o pipoca? \u{1F37F}":"Popcorn break? \u{1F37F}",Sess\u00F5es:"Sessions","Sess\xF5es abertas":"Open sessions","Seu pr\xE9dio":"Your building","Seu pr\xE9dio, como os outros veem":"Your building, as others see it","Seu pr\xE9dio: os likes de hoje aparecem na barra do escrit\xF3rio.":"Your building: today's likes show up in the office bar.","Sextou! \u{1F389}":"TGIF! \u{1F389}","Se\xE7\xE3o de depoimentos":"Testimonials section","Shell falhou":"Shell failed","Shell falhou: ":"Shell failed: ","Shell interrompido":"Shell interrupted","Shell interrompido: ":"Shell interrupted: ","Shell terminou: ":"Shell finished: ","Shells rodando":"Running shells","Shhh, vai come\xE7ar!":"Shhh, it's starting!","Show de bola!":"Awesome!","Simbora!":"Let's go!",Simula\u00E7\u00E3o:"Simulation","Sobe um banco de teste no Docker":"Spins up a test database in Docker",Sonecas:"Naps",Sons:"Sounds","Sorte sua\u2026":"Lucky you\u2026","Spam de cumprimentos":"Greeting spam",'Sua conta saiu do mundo: o pr\xE9dio volta com "Voltar ao mundo", em Configura\xE7\xF5es.':'Your account left the world: the building comes back with "Back to the world", in Settings.',Subagente:"Subagent",Subagentes:"Subagents","Subagentes trabalhando em paralelo; os resultados chegam quando terminarem.":"Subagents working in parallel; results arrive when they finish.","Subindo o preview do build":"Starting the build preview","Subindo o servidor de dev":"Starting the dev server","Subir os containers":"Start the containers","S\xE9ries e TV":"TV & shows","S\xE9rio?!":"Seriously?!","S\xF3 aquecendo\u2026":"Just warming up\u2026","S\xF3 o nome, o papel, a ferramenta e o status de cada agente: o resto do escrit\xF3rio n\xE3o sai do computador do dono.":"Only each agent's name, role, tool and status: the rest of the office never leaves the owner's computer.","S\xF3 se for agora!":"Right now!","Tamo junto!":"Got your back!","Tarefa conclu\xEDda: {0}":"Task done: {0}","Tarefa em segundo plano conclu\xEDda":"Background task completed","Tarefa em segundo plano conclu\xEDda: {0}":"Background task completed: {0}","Tarefa em segundo plano falhou":"Background task failed","Tarefa em segundo plano falhou: {0}":"Background task failed: {0}",Tarefas:"Tasks",Teclado:"Keyboard",Telas:"Screens","Tem lugar pra mais um? \u2615":"Room for one more? \u2615","Tema escuro":"Dark theme","Tenho uma fofoca\u2026 \u{1F440}":"I've got some gossip\u2026 \u{1F440}","Tentar de novo":"Try again",Terminal:"Terminal","Terminei aquele livro!":"Finished that book!","Terminei. Se quiser, posso abrir um PR com essas mudan\xE7as.":"Finished. If you want, I can open a PR with these changes.","Terminou o build, fui!":"Build's done, gotta go!","Termos de Uso":"Terms of Use","Testando a API local":"Testing the local API","Testando o servidor local":"Testing the local server","Testar os fogos":"Test the fireworks",Testes:"Tests","Testes de conversa":"Conversation tests","Testes de ponta a ponta":"End-to-end tests","Testes de regress\xE3o":"Regression tests","Testo antes de escrever":"I test before I write","Time do ch\xE1":"Team tea","Time dos espa\xE7os":"Team spaces","Time dos tabs":"Team tabs",Timidez:"Shyness",Tipo:"Type","Tirando print da p\xE1gina":"Taking a screenshot of the page","Toc, toc! Voc\xEA bateu na porta de {0}.":"Knock, knock! You knocked on {0}'s door.",Todos:"All",Tom:"Tone","Toma!":"Take that!","Topa qualquer aposta e aposta alto no jokenp\xF4.":"Takes any bet and bets big at rock-paper-scissors.","Trazendo um commit (cherry-pick)":"Picking a commit (cherry-pick)","Trocando de branch":"Switching branches","Trocando de worktree":"Switching worktrees",Tudo:"All","Turno conclu\xEDdo em {0}":"Turn completed in {0}","T\xE1 arrasando!":"You're killing it!","T\xE1 f\xE1cil \u{1F60E}":"Too easy \u{1F60E}","T\xE1 jogando muito!":"They're playing great!","T\xE1 pago!":"Done and done!","T\xE1 passando a novela! \u{1F4FA}":"The soap opera is on! \u{1F4FA}","T\xE1 passando desenho! \u{1F604}":"Cartoons are on! \u{1F604}","T\xE1 passando o cl\xE1ssico! \u26BD":"The big rivalry game is on! \u26BD","T\xE1 tudo corrido hoje":"It's been crazy busy today","T\xE1, t\xE1\u2026":"Yeah, yeah\u2026","T\xF4 com sorte hoje \u{1F340}":"Feeling lucky today \u{1F340}","T\xF4 esperando o review\u2026":"Still waiting on the review\u2026","T\xF4 esperando o terminal mesmo\u2026":"I'm just waiting on the terminal anyway\u2026","T\xF4 juntando \u{1FA99} pra f\xE9rias":"Saving up \u{1FA99} for vacation","T\xF4 lendo um livro \xF3timo \u{1F4DA}":"I'm reading a great book \u{1F4DA}","T\xF4 liso \u{1F605} S\xF3 pela honra!":"I'm broke \u{1F605} Just for glory!","Um aceno":"A wave","Um carimbo por pr\xE9dio por dia. O dono v\xEA quantos de cada recebeu, nunca quem deixou.":"One stamp per building per day. The owner sees how many of each they got, never who left them.","Um passo de cada vez.":"One step at a time.","Uma a zero!":"One-nothing!","Uma tabela a mais no banco que j\xE1 existe":"One more table in the existing database",Unidade:"Unit","Uooou!":"Whoooa!","Uou!":"Whoa!","Upload de foto":"Photo upload","Usando a skill {0}":"Using the {0} skill","Usando a \xE1rea de transfer\xEAncia":"Using the clipboard","Usando o git":"Using git","Usando {0}":"Using {0}","Vai come\xE7ar o jogo! \u26BD":"The game's about to start! \u26BD","Vai come\xE7ar o programa!":"The show's starting!","Vai dar certo!":"It'll work out!","Vai perder!":"You're gonna lose!","Vai, {nome}!":"Go, {nome}!",Vaidade:"Vanity","Valendo pouco, hein":"Low stakes, okay?","Valeu a pausa!":"Worth the break!","Valeu!":"Thanks!","Validar formul\xE1rio de endere\xE7o":"Validate address form",Velocidade:"Speed","Vem jogar ping-pong!":"Come play ping-pong!","Vem tomar uma surra no ping-pong \u{1F60F}":"Come get crushed at ping-pong \u{1F60F}","Vendo TV":"Watching TV","Vendo quem mudou cada linha":"Seeing who changed each line","Vendo {0} na TV":"Watching {0} on TV","Ver como os outros veem":"See it as others do","Ver o pr\xE9dio":"See the building","Ver o que foi enviado":"See what was sent","Verdade!":"True!","Verificar cobertura de testes":"Check test coverage","Vida social":"Social life","Videogame? Melhor de tr\xEAs!":"Video games? Best of three!","Vim at\xE9 o fim":"Vim till the end","Viram o commit de {nome}? \u{1F440}":"Did you see {nome}'s commit? \u{1F440}","Viram o \xFAltimo epis\xF3dio? \u{1F4FA}":"Anyone see the latest episode? \u{1F4FA}",Visita:"Visit",Visitante:"Visitor","Visitar um pr\xE9dio aleat\xF3rio":"Visit a random building","Viu o jogo ontem? \u26BD":"Did you catch the game yesterday? \u26BD","Vive no videogame do lounge e nos fliperamas \u2014 e costuma ganhar.":"Lives on the lounge console and the arcade machines \u2014 and usually wins.","Vivo de c\xF3digo aberto":"Open source all the way","Voc\xEA bateu nesta porta h\xE1 pouco. Espere um minuto.":"You knocked on this door a moment ago. Wait a minute.","Voc\xEA ficou um bom tempo parado e saiu da rua: ande para voltar.":"You stood still for a long time and left the street: walk to come back.","Voc\xEA ficou um tempo parado.":"You stood still for a while.","Voc\xEA j\xE1 deixou um carimbo aqui hoje.":"You already left a stamp here today.","Voc\xEA j\xE1 deu os 50 likes de hoje. Amanh\xE3 tem mais!":"You've used today's 50 likes. More tomorrow!","Voc\xEA j\xE1 fez isso hoje.":"You already did that today.","Voc\xEA j\xE1 mandou as 5 den\xFAncias de hoje.":"You've already sent today's 5 reports.","Voc\xEA n\xE3o pode entrar neste pr\xE9dio.":"You can't enter this building.","Voc\xEA n\xE3o pode mais ficar neste pr\xE9dio: voltou para a rua.":"You can't stay in this building anymore: you're back on the street.","Voc\xEA recusou a a\xE7\xE3o":"You denied the action","Voc\xEA recusou: {0}":"You denied: {0}","Voc\xEAs deixam de se ver: na rua, nos pr\xE9dios, nos cumprimentos e nos carimbos.":"You stop seeing each other: on the street, in buildings, in greetings and in stamps.","Voltar ao mundo":"Back to the world","Voltar ao sorteio":"Back to random","Volto j\xE1!":"Be right back!","Vou te passar! \u{1F3CE}\uFE0F":"I'm passing you! \u{1F3CE}\uFE0F","Zen: alongamentos, janela e conversas tranquilas.":"Zen: stretches, the window and quiet chats.","Zerei aquele jogo ontem \u{1F3AE}":"Beat that game yesterday \u{1F3AE}","[chave privada]":"[private key]","a release {0}":"release {0}",aberta:"open",agente:"agent","agente principal":"main agent","agente trabalhando":"agent working",agentes:"agents","agentes trabalhando":"agents working",agora:"now",andar:"walk","ao vivo":"live",apagado:"lights off","aprovar acesso do sandbox":"approve sandbox access","aprovar o pedido de um worker":"approve a worker's request","aprovar o plano":"approve the plan","aprovar um comando":"approve a command","aprovar uma permiss\xE3o":"approve a permission",arquivos:"files","arquivos do Codex":"Codex files","at\xE9 1 milh\xE3o de tokens":"up to 1 million tokens","at\xE9 10 milh\xF5es de tokens":"up to 10 million tokens","at\xE9 100 mil tokens":"up to 100 thousand tokens","at\xE9 100 milh\xF5es de tokens":"up to 100 million tokens",bater:"knock","cada um":"each one",carimbo:"stamp",carimbos:"stamps",clique:"click",comando:"command",conclu\u00EDda:"completed","confiar nesta pasta":"trust this folder","corpo grande demais":"body too large",correr:"run",cumprimentar:"greet",curtir:"like","c\xE1lculo de frete correios api":"shipping rate postal service api","c\xF3digo {0}":"code {0}","de olho no terminal":"watching the terminal",demonstra\u00E7\u00E3o:"demo",derrota:"loss",derrotas:"losses",desconhecido:"unknown","desde {0}":"since {0}",desenho:"cartoons",desligado:"off",detalhes:"details","dia inv\xE1lido":"invalid day","dia inv\xE1lido: {0}":"invalid day: {0}",discreto:"discreet",disparado:"launched",disparados:"launched",ele:"it",elevador:"elevator","em andamento":"in progress","em {0}":"in {0}",encerrado:"ended",entrar:"enter",erro:"error","escolher uma op\xE7\xE3o":"choose an option",escrit\u00F3rio:"office",espera:"wait",esperando:"waiting","esperando agora":"waiting now","esperando o dono":"waiting for the owner",esperas:"waits","esta pasta":"this folder","este computador":"this computer",falhou:"failed","fechado a visitas":"closed to visitors","fechar um di\xE1logo aberto":"close an open dialog",ferramenta:"tool",ferramentas:"tools",futebol:"soccer","ganhou \u{1FA99}{0} de {1} {2}{3}":"won \u{1FA99}{0} from {1} {2}{3}",hist\u00F3rico:"history",indispon\u00EDvel:"unavailable",instalado:"installed",interativo:"interactive","ir at\xE9 l\xE1":"go there",ligado:"enabled",like:"like",likes:"likes",linha:"line",linhas:"lines","mais de 100 milh\xF5es de tokens":"over 100 million tokens","modo discreto":"discreet mode","na aposta":"on a bet",nenhuma:"none","no fliperama":"at the arcade","no jokenp\xF4":"at rock-paper-scissors","no mundo":"in the world","no pingue-pongue":"at ping-pong","no videogame":"at video games",nova:"new",novela:"a soap opera","npm test, cerca de 40 s":"npm test, about 40 s","n\xE3o \xE9 um arquivo":"not a file","o PR #{0}":"PR #{0}","o agente":"the agent","o agente espera":"the agent is waiting","o agente principal":"the main agent","o trabalho":"the work","op\xE7\xE3o {0}":"option {0}","outro agente":"another agent","package.json sem reposit\xF3rio no GitHub":"package.json has no GitHub repository","para {0} ":"to {0} ",parado:"stopped",pasta:"folder",pausado:"paused",pedido:"request","pedido desconhecido":"unknown request",pedidos:"requests","pelo mod":"via the mod","pix devolu\xE7\xE3o api bacen":"instant payment refund api","precisa de voc\xEA":"needs you","primeiro plano":"foreground","quase nada de tokens":"almost no tokens","responder no terminal":"answer in the terminal","responder uma pergunta":"answer a question",resposta:"response",resultado:"result",resultados:"results",sair:"leave",sala:"room",salas:"rooms","segundo plano":"background","sem cota":"no quota","sem t\xEDtulo":"untitled",sess\u00E3o:"session","sess\xE3o aberta":"open session",sess\u00F5es:"sessions","shell rodando":"shell running","shells rodando":"shells running",subagente:"subagent",subagentes:"subagents","s\xF3 o t\xE9rreo":"ground floor only","s\xF3 tokens":"tokens only","tarefa conclu\xEDda":"task completed","tarefas conclu\xEDdas":"tasks completed",terminal:"terminal","titulo: Lan\xE7amento":"titulo: Launch",trabalhando:"working","um PR":"a PR","uma release":"a release","venceu {0} {1}{2}":"beat {0} {1}{2}",visita:"visit",visitante:"visitor",visitas:"visits",vit\u00F3ria:"win",vit\u00F3rias:"wins","{0} aberto!":"{0} opened!","{0} agentes":"{0} agents","{0} andares":"{0} floors","{0} bloqueado. Para desfazer: Configura\xE7\xF5es \u203A Habblaud World \u203A Bloqueados.":"{0} blocked. To undo: Settings \u203A Habblaud World \u203A Blocked.","{0} curtidas":"{0} likes","{0} de {1}":"{0} of {1}","{0} de {1} h":"{0} of {1} h","{0} e mais {1}":"{0} and {1} more","{0} entregou":"{0} delivered","{0} frentes em paralelo":"{0} workstreams in parallel","{0} horas de agentes trabalhando":"{0} hours of agents working","{0} mergeado!":"{0} merged!","{0} pr\xE9dios acesos agora":"{0} buildings lit now","{0} recebidas":"{0} received","{0} tarefas j\xE1 conclu\xEDdas":"{0} tasks already done","{0} visitantes agora":"{0} visitors now","{0} \u2014 guia completo":"{0} \u2014 complete guide","{0}({1}/{2} conclu\xEDdas)":"{0}({1}/{2} done)","{0}. Investigue o c\xF3digo de {1} e devolva um resumo curto com os arquivos envolvidos.":"{0}. Look into the {1} code and return a short summary with the files involved.","{0}/{1} conclu\xEDdas":"{0}/{1} done","{0}: {1} {2} \u2014 G para responder":"{0}: {1} {2} \u2014 G to reply","{nome} t\xE1 h\xE1 horas no mesmo bug \u{1F92B}":"{nome}'s been stuck on the same bug for hours \u{1F92B}","\xC9 GOL!!":"GOAL!!","\xC9 hoje!":"Today's the day!","\xE0 toa":"idle","\u23F3 {0} est\xE1 esperando o shell em {1}: {2}":"\u23F3 {0} is waiting on the shell in {1}: {2}","\u2705 CI passou em {0}{1}":"\u2705 CI passed in {0}{1}","\u2705 {0} concluiu em {1}":"\u2705 {0} finished in {1}","\u2705 {0}: shell terminou em {1} \u2014 {2}":"\u2705 {0}: shell finished in {1} \u2014 {2}","\u270B {0} precisa de voc\xEA em {1}: {2}":"\u270B {0} needs you in {1}: {2}","\u2713 Comando conclu\xEDdo":"\u2713 Command complete","\u2713 Conclu\xEDdo":"\u2713 Done","\u2713 Nenhum problema encontrado ({0} arquivos)":"\u2713 No problems found ({0} files)","\u274C {0}: shell falhou em {1} \u2014 {2}":"\u274C {0}: shell failed in {1} \u2014 {2}","\u{1F389} {0} abriu {1} em {2}":"\u{1F389} {0} opened {1} in {2}","\u{1F389} {0} mergeou {1} em {2}":"\u{1F389} {0} merged {1} in {2}","\u{1F389} {0} publicou {1} em {2}":"\u{1F389} {0} published {1} in {2}","\u{1F3D7}\uFE0F Nova sala: {0}":"\u{1F3D7}\uFE0F New room: {0}","\u{1F44B} {0} chegou em {1}{2}":"\u{1F44B} {0} arrived in {1}{2}","\u{1F4E6} {0} entregou \u201C{1}\u201D para {2}":"\u{1F4E6} {0} delivered \u201C{1}\u201D to {2}","\u{1F680} {0} enviou commits {1}em {2}":"\u{1F680} {0} pushed commits {1}in {2}","\u{1F6A8} CI falhou em {0}{1}":"\u{1F6A8} CI failed in {0}{1}","\u{1F6AA} {0} encerrou a sess\xE3o":"\u{1F6AA} {0} ended the session"});var Pr={};$c(Pr,{CHARACTER_SHEET:()=>Ff,FURNITURE:()=>Ee,TILE:()=>y,appearanceFromSeed:()=>Mf,avatarCanvas:()=>Cf,characterSprite:()=>Rf,drawBoard:()=>wa,drawClock:()=>Ma,drawFloor:()=>Ef,drawRug:()=>Lf,drawScreen:()=>va,drawSouthWall:()=>Df,drawWallFace:()=>Of,drawWallTop:()=>Bf,drawWindowView:()=>Sa,editorConflict:()=>Ys,editorOptions:()=>dr,fitToOptions:()=>Xs,footballLance:()=>Ko,furnitureSprites:()=>Tf,hash32:()=>ve,iconSprite:()=>If,poseFrameCount:()=>qi,poseFrameDuration:()=>Af,roomTheme:()=>Pf});var Ws=["short","buzz","spiky","side_part","curly","afro","bob","long","ponytail","bun","pigtails","mohawk","bald","wavy"],zs=["tshirt","hoodie","shirt_tie","sweater","jacket","blouse","polo"],Ns=["none","glasses","sunglasses","headphones","cap","beanie","earrings","bow"],js=["none","stubble","beard","mustache","goatee"],Gs=["pants","shorts","skirt"],Fo=["skin","hair","hairStyle","eyes","top","topAccent","topStyle","bottom","bottomStyle","shoes","accessory","accessoryColor","facialHair"];function Ho(r){return r?Fo.map(e=>r[e]??"").join(","):""}function ve(r){let e=2166136261;for(let t=0;t<r.length;t++)e^=r.charCodeAt(t),e=Math.imul(e,16777619);return e>>>0}function J(r){let e=r>>>0;return()=>{e=e+1831565813>>>0;let t=e;return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/4294967296}}var y=16,Ee={desk:{mount:"floor",footprint:{w:2,h:1},blocks:!0,variants:["wood","white","dark"]},desk_back:{mount:"floor",footprint:{w:2,h:1},blocks:!0,variants:["wood","white","dark"]},office_chair_front:{mount:"floor",footprint:{w:1,h:1},blocks:!1,seat:!0,variants:["black","blue","red","green","gray"]},office_chair:{mount:"floor",footprint:{w:1,h:1},blocks:!1,seat:!0,variants:["black","blue","red","green","gray"]},bookshelf:{mount:"floor",footprint:{w:2,h:1},blocks:!0},filing_cabinet:{mount:"floor",footprint:{w:1,h:1},blocks:!0},printer:{mount:"floor",footprint:{w:1,h:1},blocks:!0},trash_bin:{mount:"floor",footprint:{w:1,h:1},blocks:!0},plant_small:{mount:"floor",footprint:{w:1,h:1},blocks:!0,variants:["fern","succulent","flower"]},plant_tall:{mount:"floor",footprint:{w:1,h:1},blocks:!0,variants:["palm","ficus","monstera","bonsai"]},glass_partition:{mount:"floor",footprint:{w:1,h:1},blocks:!0,variants:["h","v","end"]},binder_shelf:{mount:"floor",footprint:{w:1,h:1},blocks:!0},meeting_table:{mount:"floor",footprint:{w:3,h:2},blocks:!0},stool:{mount:"floor",footprint:{w:1,h:1},blocks:!1,seat:!0},floor_lamp:{mount:"floor",footprint:{w:1,h:1},blocks:!0},water_cooler:{mount:"floor",footprint:{w:1,h:1},blocks:!0},whiteboard:{mount:"wall",footprint:{w:3,h:0},blocks:!1},window:{mount:"wall",footprint:{w:2,h:0},blocks:!1},clock:{mount:"wall",footprint:{w:1,h:0},blocks:!1},poster:{mount:"wall",footprint:{w:1,h:0},blocks:!1,variants:["code","coffee","rocket","cat","bug","ship_it"]},painting:{mount:"wall",footprint:{w:2,h:0},blocks:!1},tv:{mount:"wall",footprint:{w:2,h:0},blocks:!1},light_switch:{mount:"wall",footprint:{w:1,h:0},blocks:!1,variants:["on","off"]},elevator:{mount:"wall",footprint:{w:2,h:0},blocks:!1,states:5},door_frame:{mount:"wall",footprint:{w:2,h:0},blocks:!1},sign:{mount:"wall",footprint:{w:3,h:0},blocks:!1},mirror:{mount:"wall",footprint:{w:1,h:0},blocks:!1},shelf_wall:{mount:"wall",footprint:{w:2,h:0},blocks:!1},counter:{mount:"floor",footprint:{w:1,h:1},blocks:!0,variants:["plain","drawers"]},counter_sink:{mount:"floor",footprint:{w:1,h:1},blocks:!0},coffee_machine:{mount:"floor",footprint:{w:1,h:1},blocks:!0,states:2},microwave:{mount:"floor",footprint:{w:1,h:1},blocks:!0},fridge:{mount:"floor",footprint:{w:1,h:1},blocks:!0},vending_machine:{mount:"floor",footprint:{w:1,h:1},blocks:!0},cafe_table:{mount:"floor",footprint:{w:1,h:1},blocks:!0},cafe_chair:{mount:"floor",footprint:{w:1,h:1},blocks:!1,seat:!0,variants:["up","down","left","right"]},sofa:{mount:"floor",footprint:{w:3,h:1},blocks:!1,seat:!0,variants:["down","up"]},armchair:{mount:"floor",footprint:{w:1,h:1},blocks:!1,seat:!0,variants:["up","down","left","right"]},coffee_table:{mount:"floor",footprint:{w:2,h:1},blocks:!0},pingpong_table:{mount:"floor",footprint:{w:3,h:2},blocks:!0},beanbag:{mount:"floor",footprint:{w:1,h:1},blocks:!1,seat:!0,variants:["red","blue","yellow","green"]},arcade:{mount:"floor",footprint:{w:1,h:1},blocks:!0},toilet_stall:{mount:"floor",footprint:{w:2,h:2},blocks:!0,states:2},sink:{mount:"floor",footprint:{w:1,h:1},blocks:!0},reception_desk:{mount:"floor",footprint:{w:3,h:1},blocks:!0},bench:{mount:"floor",footprint:{w:2,h:1},blocks:!1,seat:!0}};var Wo=["#ffe2cc","#f6cfb0","#eab894","#d69f78","#bd8560","#9a6444","#7a4a31","#5a3623"],Qn=[["#2b2530",5],["#3f2c22",5],["#5f3c28",4],["#87593a",2.5],["#b0703c",1.2],["#8e3b2b",1],["#d6ae68",1.8],["#ebdcb0",.7],["#8f929b",.7],["#d9dbe0",.5]],er=["#e47aa8","#5b8fe0","#8f6ad8","#3fb3a0","#e0584e","#7cc45a","#f0a24a"],tr=["#2b2236","#2b2236","#4a2f22","#5a3b22","#2f5f9e","#3c7a52"],ct=["#e2604f","#4a86d8","#4bab72","#efb54a","#8d66cf","#36b0b0","#e47aa8","#3d4352","#f1efe9","#8a96a3","#2f4c7d","#c9713f","#76913f","#e3d3b2","#f29b72","#5bc0de","#b04a5a","#f2d16b"],or=["#f4f4f0","#d3e3f4","#f3d6de","#dfe3e8","#e9f1dc","#fbf0d6"],nr=["#c0392b","#2f4c7d","#7b2d44","#2e7d4f","#d9a42e","#5b3a8c","#3d4352"],rr=["#2f3b55","#3d4352","#6b4a35","#55613b","#262a33","#b08a5e","#7a2f3a","#4a6a8a"],no=["#f4f4f0","#e8e3d6","#dfe7ef","#f6e7c8","#c9ced6"],sr=[["#3f5f8c",5],["#2e3e5e",4],["#2c2c35",4],["#b49c72",2],["#6d7480",2],["#6e4c38",1.5],["#5f6845",1.2],["#2c3655",2],["#7f9cc4",1.5],["#e2ded5",.5],["#9b3b3b",.4]],ar=[["#2b2b33",5],["#6b4630",3],["#ececec",3],["#d04848",1],["#3f63a8",1],["#b88752",1.5],["#7d8592",1]],ir={none:["#2b2b33"],glasses:["#2b2b33","#5a3a28","#3f63a8","#b03a3a","#8a8f99"],sunglasses:["#22232b"],headphones:["#2b2b33","#f1efe9","#e2604f","#4a86d8","#efb54a","#36b0b0"],cap:["#e2604f","#4a86d8","#2b2b33","#4bab72","#efb54a","#f1efe9","#2f4c7d"],beanie:["#e2604f","#efb54a","#4bab72","#8d66cf","#3d4352","#36b0b0"],earrings:["#f2c14e","#d9dde3"],bow:["#e2604f","#e47aa8","#efb54a","#4a86d8","#8d66cf"]},Zn=["#f2b33d","#e2604f","#4a86d8","#4bab72","#8d66cf","#36b0b0"],qc={m:{short:16,buzz:9,spiky:9,side_part:12,curly:9,afro:6,bob:2,long:4,ponytail:3,bun:4,pigtails:.4,mohawk:4,bald:5,wavy:9},f:{short:4,buzz:1.2,spiky:2,side_part:4,curly:9,afro:7,bob:13,long:16,ponytail:13,bun:10,pigtails:6,mohawk:1,bald:.4,wavy:13}},Uc={m:{tshirt:20,hoodie:16,shirt_tie:10,sweater:13,jacket:13,blouse:2,polo:14},f:{tshirt:17,hoodie:14,shirt_tie:5,sweater:14,jacket:12,blouse:20,polo:8}},Yc={m:{none:40,glasses:18,sunglasses:4,headphones:13,cap:7,beanie:6,earrings:2,bow:.3},f:{none:36,glasses:16,sunglasses:4,headphones:11,cap:4,beanie:5,earrings:13,bow:7}},Xc={none:62,stubble:12,beard:13,mustache:7,goatee:6},Jc={m:{pants:88,shorts:12,skirt:0},f:{pants:62,shorts:10,skirt:28}};function Zc(r){let e=(r^2654435769)>>>0;return e=Math.imul(e^e>>>16,2246822507),e=Math.imul(e^e>>>13,3266489909),(e^e>>>16)>>>0}function zo(r,e={}){let t=J(Zc(r)),o=z=>z[Math.floor(t()*z.length)%z.length],n=z=>{let V=Object.entries(z),ie=V.reduce((X,[,N])=>X+N,0),H=t()*ie;for(let[X,N]of V)if(H-=N,H<0)return X;return V[V.length-1][0]},s=z=>n(Object.fromEntries(z)),a=t(),i=e.look??(a<.5?"f":"m"),l=o(Wo),c=t()<.08?o(er):s(Qn),u=n(qc[i]),f=o(tr),h=n(Uc[i]),p,m;switch(h){case"shirt_tie":p=o(or),m=o(nr);break;case"jacket":p=o(rr),m=t()<.7?o(no):o(ct);break;case"hoodie":case"polo":p=o(ct),m=t()<.6?o(no):o(ct);break;default:p=o(ct),m=o(ct)}m===p&&(m=o(no));let b=s(sr),v=s(ar),k=n(Yc[i]);(k==="cap"||k==="beanie")&&(u==="afro"||u==="bun"||u==="mohawk"||u==="pigtails")&&(k="glasses"),k==="bow"&&(u==="bald"||u==="buzz")&&(k="earrings");let w=o(ir[k]),x=t(),A=n(Xc),C=i==="m"?A:"none",S=n(Jc[i]);i==="f"&&u==="bald"&&(u="buzz");let I={skin:l,hair:c,hairStyle:u,eyes:f,top:p,topAccent:m,topStyle:h,bottom:b,shoes:v,accessory:k,accessoryColor:w,lanyard:e.sub?Zn[Math.floor(x*Zn.length)%Zn.length]:null,look:i,facialHair:C,bottomStyle:S},O=e.parts;if(!O)return I;let E=Object.fromEntries(Fo.filter(z=>O[z]!==void 0).map(z=>[z,O[z]]));return{...I,...E}}function qs(r){return[r.skin,r.hair,r.hairStyle,r.eyes,r.top,r.topAccent,r.topStyle,r.bottom,r.shoes,r.accessory,r.accessoryColor,r.lanyard??"-",r.look,r.facialHair??"-",r.bottomStyle??"-"].join("|")}var Us=r=>[...new Set(r)],lr=r=>r.map(([e])=>e),Vs=Us([...no,...ct]);function Qc(r){switch(r){case"shirt_tie":return{top:or,topAccent:nr};case"jacket":return{top:rr,topAccent:Vs};default:return{top:ct,topAccent:Vs}}}function dr(r){let e=Qc(r.topStyle);return{skin:Wo,hair:[...lr(Qn),...er],hairStyle:Ws,eyes:Us(tr),top:e.top,topAccent:e.topAccent,topStyle:zs,bottom:lr(sr),bottomStyle:Gs,shoes:lr(ar),accessory:Ns,accessoryColor:ir[r.accessory],facialHair:js}}var $s=["afro","bun","mohawk","pigtails"],Ks=["bald","buzz"];function Ys(r,e,t){if(e==="accessory"){if((t==="cap"||t==="beanie")&&$s.includes(r.hairStyle))return g("N\xE3o combina com este cabelo");if(t==="bow"&&Ks.includes(r.hairStyle))return g("N\xE3o combina com este cabelo")}if(e==="hairStyle"){if((r.accessory==="cap"||r.accessory==="beanie")&&$s.includes(t))return g("N\xE3o combina com o bon\xE9 ou o gorro");if(r.accessory==="bow"&&Ks.includes(t))return g("N\xE3o combina com o la\xE7o")}}function Xs(r){let e=dr(r),t=(o,n)=>n.includes(o)?o:n[0];return{...r,top:t(r.top,e.top),topAccent:t(r.topAccent,e.topAccent),accessoryColor:t(r.accessoryColor,e.accessoryColor)}}var Js=new Map,Zs=[255,0,255,255];function He(r){let e=Js.get(r);return e||(e=eu(r),Js.set(r,e)),e}function eu(r){let e=r.trim().toLowerCase();if(e==="transparent")return[0,0,0,0];if(e.startsWith("#")){let f=e.slice(1);if(f.length===3||f.length===4){let h=[...f].map(p=>parseInt(p+p,16));return[h[0],h[1],h[2],f.length===4?h[3]:255]}if(f.length===6||f.length===8){let h=p=>parseInt(f.slice(p,p+2),16);return[h(0),h(2),h(4),f.length===8?h(6):255]}return Zs}let t=/^(rgba?|hsla?)\(([^)]*)\)$/.exec(e);if(!t)return Zs;let o=t[2].split(/[\s,/]+/).filter(Boolean),n=(f,h)=>f===void 0?1:f.endsWith("%")?parseFloat(f)/100*h:parseFloat(f),s=f=>{if(f===void 0)return 255;let h=f.endsWith("%")?parseFloat(f)/100:parseFloat(f);return Math.round(ro(h)*255)};if(t[1].startsWith("rgb"))return[Math.round(n(o[0],255)),Math.round(n(o[1],255)),Math.round(n(o[2],255)),s(o[3])];let a=parseFloat(o[0]??"0"),i=n(o[1],1),l=n(o[2],1),[d,c,u]=na(a,i,l);return[d,c,u,s(o[3])]}function ro(r){return r<0?0:r>1?1:r}var wt=r=>Math.round(Math.max(0,Math.min(255,r))).toString(16).padStart(2,"0");function cr(r,e,t,o=255){return o>=255?`#${wt(r)}${wt(e)}${wt(t)}`:`#${wt(r)}${wt(e)}${wt(t)}${wt(o)}`}function tu(r,e,t){let o=r/255,n=e/255,s=t/255,a=Math.max(o,n,s),i=Math.min(o,n,s),l=(a+i)/2;if(a===i)return[0,0,l];let d=a-i,c=l>.5?d/(2-a-i):d/(a+i),u;return a===o?u=(n-s)/d+(n<s?6:0):a===n?u=(s-o)/d+2:u=(o-n)/d+4,[u*60,c,l]}function na(r,e,t){let o=(r%360+360)%360/360;if(e===0){let i=Math.round(t*255);return[i,i,i]}let n=t<.5?t*(1+e):t+e-t*e,s=2*t-n,a=i=>{let l=i;return l<0&&(l+=1),l>1&&(l-=1),l<1/6?s+(n-s)*6*l:l<1/2?n:l<2/3?s+(n-s)*(2/3-l)*6:s};return[Math.round(a(o+1/3)*255),Math.round(a(o)*255),Math.round(a(o-1/3)*255)]}function Qs(r,e,t){let o=(e-r+540)%360-180;return Math.abs(o)<t?e:(o=Math.sign(o)*t,(r+o+360)%360)}var ea=new Map;function P(r,e){if(e===0)return r;let t=`${r}|${e}`,o=ea.get(t);if(o)return o;let[n,s,a,i]=He(r),[l,d,c]=tu(n,s,a),u=Math.abs(e);e<0?(l=Qs(l,235,u*55*Math.min(1,d*2+.2)),d=ro(d+u*.12)):(l=Qs(l,48,u*35*Math.min(1,d*2+.2)),d=ro(d-u*.05)),c=ro(c+e);let[f,h,p]=na(l,d,c),m=cr(f,h,p,i);return ea.set(t,m),m}function W(r,e,t){let o=He(r),n=He(e),s=ro(t);return cr(o[0]+(n[0]-o[0])*s,o[1]+(n[1]-o[1])*s,o[2]+(n[2]-o[2])*s,o[3]+(n[3]-o[3])*s)}function ur(r){let[e,t,o]=He(r);return(.2126*e+.7152*t+.0722*o)/255}var ta=new Map;function _(r,e=.08){let t=`${r}|${e}`,o=ta.get(t);return o||(o={hi:P(r,e*2),lt:P(r,e),base:r,dk:P(r,-e),dd:P(r,-e*2)},ta.set(t,o)),o}var ou="#272b3b",oa=new Map;function ra(r,e,t){let o=r<<16|e<<8|t,n=oa.get(o);return n||(n=W(P(cr(r,e,t),-.45),ou,.7),oa.set(o,n)),n}var re=class r{constructor(e,t){this.w=e;this.h=t;this.data=new Uint8ClampedArray(e*t*4)}w;h;data;ox=0;oy=0;inside(e,t){return e>=0&&t>=0&&e<this.w&&t<this.h}alpha(e,t){let o=e+this.ox,n=t+this.oy;return this.inside(o,n)?this.data[(n*this.w+o)*4+3]:0}set(e,t,o){if(!o)return;let n=Math.floor(e)+this.ox,s=Math.floor(t)+this.oy;if(!this.inside(n,s))return;let[a,i,l,d]=He(o);this.blend(n,s,a,i,l,d)}put(e,t,o){let n=e+this.ox,s=t+this.oy;if(n<0||s<0||n>=this.w||s>=this.h)return;let a=(s*this.w+n)*4;this.data[a]=o[0],this.data[a+1]=o[1],this.data[a+2]=o[2],this.data[a+3]=o[3]}blend(e,t,o,n,s,a){let i=(t*this.w+e)*4,l=this.data;if(a>=255){l[i]=o,l[i+1]=n,l[i+2]=s,l[i+3]=255;return}if(a<=0)return;let d=a/255,c=l[i+3]/255,u=d+c*(1-d);l[i]=(o*d+l[i]*c*(1-d))/u,l[i+1]=(n*d+l[i+1]*c*(1-d))/u,l[i+2]=(s*d+l[i+2]*c*(1-d))/u,l[i+3]=u*255}under(e,t,o){let n=Math.floor(e)+this.ox,s=Math.floor(t)+this.oy;if(!this.inside(n,s))return;let a=(s*this.w+n)*4,i=this.data,[l,d,c,u]=He(o),f=i[a+3]/255;if(f>=1)return;let h=u/255*(1-f),p=f+h;p<=0||(i[a]=(i[a]*f+l*h)/p,i[a+1]=(i[a+1]*f+d*h)/p,i[a+2]=(i[a+2]*f+c*h)/p,i[a+3]=p*255)}clear(e,t){let o=e+this.ox,n=t+this.oy;this.inside(o,n)&&this.data.fill(0,(n*this.w+o)*4,(n*this.w+o)*4+4)}clearRect(e,t,o,n){for(let s=t;s<t+n;s++)for(let a=e;a<e+o;a++)this.clear(a,s)}rect(e,t,o,n,s){if(!(!s||o<=0||n<=0))for(let a=t;a<t+n;a++)for(let i=e;i<e+o;i++)this.set(i,a,s)}hline(e,t,o,n){let s=Math.min(e,t),a=Math.max(e,t);for(let i=s;i<=a;i++)this.set(i,o,n)}vline(e,t,o,n){let s=Math.min(t,o),a=Math.max(t,o);for(let i=s;i<=a;i++)this.set(e,i,n)}line(e,t,o,n,s,a=1){let i=Math.round(e),l=Math.round(t),d=Math.round(o),c=Math.round(n),u=Math.abs(d-i),f=-Math.abs(c-l),h=i<d?1:-1,p=l<c?1:-1,m=u+f;for(;a<=1?this.set(i,l,s):this.rect(i,l,a,a,s),!(i===d&&l===c);){let b=2*m;b>=f&&(m+=f,i+=h),b<=u&&(m+=u,l+=p)}}ellipse(e,t,o,n,s){if(s)for(let a=Math.floor(t-n);a<=Math.ceil(t+n);a++)for(let i=Math.floor(e-o);i<=Math.ceil(e+o);i++){let l=(i+.5-e)/o,d=(a+.5-t)/n;l*l+d*d<=1&&this.set(i,a,s)}}shadow(e,t,o,n,s="#1c2034",a=.22){let[i,l,d]=He(s),c=`rgba(${i},${l},${d},${a})`,u=`rgba(${i},${l},${d},${Math.min(1,a*1.35)})`;for(let f=Math.floor(t-n);f<=Math.ceil(t+n);f++)for(let h=Math.floor(e-o);h<=Math.ceil(e+o);h++){let p=(h+.5-e)/o,m=(f+.5-t)/n,b=p*p+m*m;b<=1&&this.under(h,f,b<.45?u:c)}}stamp(e,t,o,n,s=!1){for(let a=0;a<e.length;a++){let i=e[a];for(let l=0;l<i.length;l++){let d=i[l];if(d==="."||d===" ")continue;let c=n[d];if(!c)continue;let u=s?i.length-1-l:l;this.set(t+u,o+a,c)}}}draw(e,t,o,n=!1){for(let s=0;s<e.h;s++)for(let a=0;a<e.w;a++){let i=(s*e.w+a)*4,l=e.data[i+3];if(!l)continue;let d=t+this.ox+(n?e.w-1-a:a),c=o+this.oy+s;this.inside(d,c)&&this.blend(d,c,e.data[i],e.data[i+1],e.data[i+2],l)}}flipped(){let e=new r(this.w,this.h);return e.draw(this,0,0,!0),e}crop(e,t,o,n){let s=new r(o,n);for(let a=0;a<n;a++)for(let i=0;i<o;i++){if(!this.inside(e+i,t+a))continue;let l=((t+a)*this.w+(e+i))*4,d=(a*o+i)*4;s.data[d]=this.data[l],s.data[d+1]=this.data[l+1],s.data[d+2]=this.data[l+2],s.data[d+3]=this.data[l+3]}return s}outline(e){let{w:t,h:o}=this,n=this.data.slice(),s=e?Math.max(0,e.x):0,a=e?Math.max(0,e.y):0,i=e?Math.min(t,e.x+e.w):t,l=e?Math.min(o,e.y+e.h):o,d=(c,u)=>c>=0&&u>=0&&c<t&&u<o&&n[(u*t+c)*4+3]>=160;for(let c=a;c<l;c++)for(let u=s;u<i;u++){let f=(c*t+u)*4;if(n[f+3]>=160)continue;let h=-1,p=1e9,m=(w,x)=>{if(!d(w,x))return;let A=(x*t+w)*4,C=n[A]*.3+n[A+1]*.59+n[A+2]*.11;C<p&&(p=C,h=A)};if(m(u,c-1),m(u-1,c),m(u+1,c),m(u,c+1),h<0)continue;let[b,v,k]=He(ra(n[h],n[h+1],n[h+2]));this.data[f]=b,this.data[f+1]=v,this.data[f+2]=k,this.data[f+3]=255}}bounds(){let e=this.w,t=this.h,o=-1,n=-1;for(let s=0;s<this.h;s++)for(let a=0;a<this.w;a++)this.data[(s*this.w+a)*4+3]!==0&&(a<e&&(e=a),a>o&&(o=a),s<t&&(t=s),s>n&&(n=s));return o<0?null:{x:e,y:t,w:o-e+1,h:n-t+1}}countOpaque(){let e=0;for(let t=3;t<this.data.length;t+=4)this.data[t]&&e++;return e}};var F=(r,e,t)=>({x:r,y:e,rows:t}),sa={down:F(0,4,["...ssssssss...","..ssssssssss..",".sssssssssssS.",".sssssssssssS.",".sssssssssssS.",".sssssssssssS.","ssssessssessSs","SsssEssssEssSS",".ssbssssssbsS.","..ssssmmsssS..","...sssssssS..."]),up:F(0,4,["...ssssssss...","..ssssssssss..",".sssssssssssS.",".sssssssssssS.",".sssssssssssS.",".sssssssssssS.","ssssssssssssSs","SssssssssssSSS",".sssssssssssS.","..ssssssssSS..","...sssssssS..."]),side:F(0,4,["...ssssssss...","..ssssssssss..",".sssssssssssS.",".sssssssssssS.",".sssssssssssS.",".sssssssssssS.",".sseSssssrsSS.","sssEsssssrsSS.",".sssbsssssSS..",".smssssssSS...","..sssssssS...."])},aa={short:{down:{front:F(0,2,["....oooooo....","..ooohhhhooo..",".oohhHHhhoood.","oohhhhhhoooodd","ohhooooooooddd","oooooooo...odd","ood.d.......dd","od..........dd"])},up:{front:F(0,2,["....oooooo....","..ooohhhhooo..",".oohhHHhhoood.","oohhhhhhoooodd","ohhooooooooddd","oooooooooooodd","oooooooooooodd","oooooooooooddd",".oooooooooodd.",".dooooooooodd.","..ddoooooddd..","....dddddd...."])},side:{front:F(0,2,["....oooooo....","..oohhhhhooo..",".ohhHHhhhoood.","oohhhhhhoooodd","oooooohooooodd",".o.o.ooooooodd",".......oooodd.",".......ooooddd",".......d.oodd.",".........oddd.","..........dd.."])}},buzz:{down:{front:F(0,3,["...oooooooo...","..ohhhhooood..",".ohhooooooood.",".oooooooooood.",".od........do.",".d..........d."])},up:{front:F(0,3,["...oooooooo...","..ohhhhooood..",".ohhooooooood.",".oooooooooood.",".oooooooooood.",".oooooooooodd.",".oooooooooodd.",".dooooooooodd.","..dooooooodd..","...dddddddd..."])},side:{front:F(0,3,["...oooooooo...","..ohhhhooood..",".ohhooooooood.",".oooooooooood.","....oooooood..",".......ooood..",".......d.ood..",".........od...",".........dd..."])}},spiky:{down:{front:F(0,0,["...o...o..o...","..oo..oho.oo..",".ooohhhhhoood.",".ohhHHhhooood.","oohhhhhooooodd","ohhooooooooodd","oooo.ooo.oo.dd","oo.o..o.....dd","od..........dd",".d..........d."])},up:{front:F(0,0,["...o...o..o...","..oo..oho.oo..",".ooohhhhhoood.",".ohhHHhhooood.","oohhhhhooooodd","ohhooooooooodd","oooooooooooodd","oooooooooooodd","oooooooooooddd",".oooooooooodd.",".dooooooooodd.","..ddoooooddd..","....dddddd...."])},side:{front:F(0,0,[".......o...o..","....oo.oo.oo..","..ooohhhhooo..",".ohhHHhhhoood.","oohhhhhhoooodd","oooooohooooodd","oo.o.ooooooodd",".......oooodd.",".......ooooddd",".......d.oodd.",".........oddd.","..........dd.."])}},side_part:{down:{front:F(0,2,["....oooooo....","..ooDhhhhooo..",".ooDhHHhhhood.","oooDhhhhhhoodd","ooo.oooooooddd","oo....oooooodd","od.......oo.dd","od..........dd"])},up:{front:F(0,2,["....oooooo....","..ooDhhhhooo..",".ooDhHHhhhood.","oooDhhhhhhoodd","oooDoooooooddd","oooooooooooodd","oooooooooooodd","oooooooooooddd",".oooooooooodd.",".dooooooooodd.","..ddoooooddd..","....dddddd...."])},side:{front:F(0,2,["....oooooo....","..oohhhhhooo..",".ohhHHhhhoood.","oohhhhhhoooodd","ohhhooooooodd.","oo.ooooooooodd","o......oooodd.",".......ooooddd",".......d.oodd.",".........oddd.","..........dd.."])}},curly:{down:{front:F(0,1,["....ohoooo....","..ohoHohooho..",".oHohhohohood.","ohohoohooohodd","oohoohoooohodd","ohoodoohodoodd","oodo.o..o.oodd","odo........odd","do..........dd"])},up:{front:F(0,1,["....ohoooo....","..ohoHohooho..",".oHohhohohood.","ohohoohooohodd","oohoohoooohodd","ohoodoohodoodd","oodoohoodoohdd","odohoodohoodod","ooodohooododdd",".ohoodohoodod.",".dodoohodoodd.","..ddodooddd...","....dddddd...."])},side:{front:F(0,1,["....ohoooo....","..ohoHohooho..",".oHohhohohood.","ohohoohooohodd","oohoohoooohodd","odo.dooohodood",".o.o..oodoohdd",".......ohooddd",".......doodod.","........d.odd.",".........oddd.","..........dd.."])}},afro:{down:{front:F(-1,0,["....oohhhooo....","..oohhHHhhoooo..",".oohhHHhhhooooo.","oohhhhhhoooooodd","ohhhhooooooooodd","ohhooooooooooodd","oooooooooooooodd","oooo........oodd","ooo..........odd","ood..........ddd","od............dd",".d............d."])},up:{front:F(-1,0,["....oohhhooo....","..oohhHHhhoooo..",".oohhHHhhhooooo.","oohhhhhhoooooodd","ohhhhooooooooodd","ohhooooooooooodd","oooooooooooooodd","oooooooooooooodd","oooooooooooooddd","oooooooooooooddd",".oooooooooooodd.",".ddooooooooddd..","...ddddddddd...."])},side:{front:F(-1,0,["....oohhhooo....","..oohhHHhhoooo..",".oohhHHhhhooooo.","oohhhhhhoooooodd","ohhhoooooooooodd","ohhooooooooooodd","oooooooooooooodd","oo...ooooooooodd","........oooooddd","........d.oooddd","..........oooddd","..........oddd..","...........dd..."])}},bob:{down:{front:F(0,2,["....oooooo....","..oohhhhhooo..",".ohhHHhhhoood.","ohhhhhhhoooodd","ohhooooooooodd","oooooooooooodd","ooo........odd","ood........odd","od..........dd","od..........dd","od..........dd","odd........ddd",".dd........dd."])},up:{front:F(0,2,["....oooooo....","..oohhhhhooo..",".ohhHHhhhoood.","ohhhhhhhoooodd","ohhooooooooodd","oooooooooooodd","oooooooooooodd","oooooooooooodd","oooooooooooddd","oooooooooooddd","oooooooooooddd","odoooooooodddd",".dddddddddddd."])},side:{front:F(0,2,["....oooooo....","..oohhhhhooo..",".ohhHHhhhoood.","oohhhhhhoooodd","ohhooooooooood","ooooooooooood.","oo....oooooodd","o.....oooooddd","......ohoooddd","......oooooddd","......ooooodd.","......dddoddd.",".......ddddd.."])}},long:{down:{front:F(0,2,["....oooooo....","..oohhhhhooo..",".ohhHhDhhHood.","ohhhhDDohhoodd","ohhoo....ooodd","oho........odd","oho........odd","oo..........dd","oo..........dd","oh..........dd","oo..........dd","oo..........dd","oho........odd","ooo........odd","odd........ddd",".dd........dd."]),back:F(-1,8,["oooooooooooooodd","oooooooooooooodd","oooooooooooooodd","oooooooooooooodd","oooooooooooooodd","oooooooooooooodd","oooooooooooooodd","oooooooooooooodd","dooooooooooooddd","dddoooooooooddd.",".dddddddddddd..."])},up:{front:F(0,2,["....oooooo....","..oohhhhhooo..",".ohhHHhhhoood.","ohhhhhhhoooodd","ohhooooooooodd","oooooooooooodd","ohoooooooooodd","ohoooooooooodd","oooooooooooddd","oooooooooooddd","ooohoooooooddd","oooooooooooddd","ooohooooooodd.","oooooooooooddd","odoooooooooddd","oddooooooodddd",".dddoooooddd..","...dddddddd..."])},side:{front:F(0,2,["....oooooo....","..oohhhhhooo..",".ohhHHhhhoood.","oohhhhhhoooodd","ohhooooooooodd","ooooooooooood.","oo....oooooodd","o.....ooooodd.","......ohooodd.","......oooooddd","......ooohoddd",".......oooodd.",".......ooooddd",".......ohooodd",".......oooodd.",".......ooood..","........dddd.."])}},ponytail:{down:{front:F(0,2,["....oooooo....","..oohhhhhooo..",".ohhHHhhhoood.","ohhhhhhhoooodd","ohoooooooooodd","oo..........dd","od..........dd",".d...........d"]),back:F(12,4,[".aa","ohd","ohd","ood","ohd",".od",".od",".od",".dd","..d"])},up:{front:F(0,2,["....oooooo....","..oohhhhhooo..",".ohhHHhhhoood.","ohhhhhhhoooodd","ohoooohooooddd","ooooodaadooodd","oooooohhoooodd","ooooohoodooood",".ooooohoddood.",".dooooohodood.","..ddooohodod..","....ddohoddd..","......ohod....","......ohdd....","......ood.....",".......dd....."])},side:{front:F(0,2,["....oooooo.....","..oohhhhhoooo..",".ohhHHhhhooaad.","oohhhhhhoooohd.","ohoooooooooohd.","oo.ooooooooohd.",".......ooood.od",".......oood..od",".......d.od..od",".........dd..dd","..............d"])}},bun:{down:{front:F(0,0,[".....oooo.....","....ohHhod....","...ooddddoo...","..oohhhhhooo..",".ohhHHhhhoood.","ohhhhhhhoooodd","ohoooooooooodd","oo..........dd","od..........dd",".d..........d."])},up:{front:F(0,0,[".....oooo.....","....ohHhod....","...ooddddoo...","..oohhhhhooo..",".ohhHHhhhoood.","ohhhhhhhoooodd","ohoooooooooodd","oooooooooooodd","oooooooooooodd","oooooooooooddd",".oooooooooodd.",".dooooooooodd.","..ddoooooddd..","....dddddd...."])},side:{front:F(0,0,[".........ooo..","........ohHod.","....ooooodddd.","..oohhhhhooo..",".ohhHHhhhoood.","oohhhhhhoooodd","ohoooooooooodd","oo.ooooooooodd",".......oooodd.",".......ooooddd",".......d.oodd.",".........oddd.","..........dd.."])}},pigtails:{down:{front:F(0,2,["....oooooo....","..oohhDhhooo..",".ohhHhDhHhood.","ohhhhhDhhhoodd","ohhooooooooodd","ooo.o....o.odd","od..........dd","od..........dd"]),back:F(-2,8,[".a..............a.","oho............ohd","ohd............ohd","ohd............odd","ood............odd",".od............dd.",".d..............d."])},up:{front:F(-2,2,["......oooooo......","....oohhDhhooo....","...ohhHhDhHhood...","..ohhhhhDhhhoodd..","..ohhoooDooooodd..","..ooooooDoooooddd.","..ooooooDoooooodd.",".aooooooDooooodda.","ohooooooDoooooodhd","ohd.ooooDooooo.ohd","ohd..ddoDoodd..odd","ood....dddd....odd",".od............dd.",".d..............d."])},side:{front:F(0,2,["....oooooo....","..oohhhhhooo..",".ohhHHhhhoood.","oohhhhhhoooodd","ohhooooooooodd","oo.o.ooooooodd",".......oooodd.",".......oooaad.",".......d.oohd.",".........ohdd.",".........ohd..",".........ood..",".........odd..","..........d..."])}},mohawk:{down:{front:F(0,0,["......oo......",".....ohoo.....",".....hHod.....","...zzhhodzz...","..zzzohodzzz..",".zzzzoooodzzz.",".zzzzoood.zzz.",".z..........z."])},up:{front:F(0,0,["......oo......",".....ohoo.....",".....hHod.....","...zzhhodzz...","..zzzohodzzz..",".zzzzoooodzzz.",".zzzzoooodzzz.",".zzzzoooodzzz.",".zzzzoooodzzz.",".zzzzzoodzzzz.",".zzzzzoodzzzz.","..zzzzoddzzz..","....zzddzz...."])},side:{front:F(0,0,["...ooo.o......","..oohhoooo.o..","..ohHHhhoooo..","..zzzzzzzzodd.",".zzzzzzzzzzzz.",".zzzzzzzzzzzz.",".......zzzzzz.","........zzzzz.",".......z.zzzz.",".........zzz.."])}},bald:{down:{front:F(0,4,["..............","....kk........","...k..........","..............","zz..........zz","zz..........zz"])},up:{front:F(0,4,["..............","....kk........","...k..........","..............",".zzzzzzzzzzzz.","zzzzzzzzzzzzzz",".zzzzzzzzzzzz.","..zzzzzzzzzz.."])},side:{front:F(0,4,["..............","....kk........","...k..........","..............",".......zzzzzz.",".......z.zzzz.",".........zzz.."])}},wavy:{down:{front:F(0,2,["....oooooo....","..oohhhhhooo..",".ohhHHhhhoood.","ohhhhhhhoooodd","ohhooooooooddd","oooooo....oodd","ohd.......oodd","oo........ohdd","ho..........dh","oh..........od","oo..........hd","ho..........do","dho........ohd",".dd........dd."]),back:F(-1,9,["oooooooooooooodd","hoooooooooooooho","oooooooooooooodd","ohooooooooooodhd","oooooooooooooodd","dhooooooooooohdd",".ddoooooooooddd."])},up:{front:F(0,2,["....oooooo....","..oohhhhhooo..",".ohhHHhhhoood.","ohhhhhhhoooodd","ohhooooooooddd","oooooooooooodd","ohoooohooooodd","oohooooohooodd","ooohoooooohodd","oohooooohooodd","ohoooohooooddd","oohoooooohoddd","ooohoooohooddd","dohooohooohodd",".ddohooohoddd.","...dddddddd..."])},side:{front:F(0,2,["....oooooo....","..oohhhhhooo..",".ohhHHhhhoood.","oohhhhhhoooodd","ohhooooooooodd","oooooo.oooood.","oo....oooooodd","......ohoooodd","......oohoohd.","......ohooohdd",".......oohoodd",".......ohoohd.",".......dohodd.","........ddd..."])}}},ia=new Set(["curly","afro"]);var ao=24,vr=34,la=12,da=31,St=5,Mt=3,nu=4,kr={stand:2,walk:4,run:4,sit:2,type:4,sleep:2,drink:2,use:2,raise_hand:2,talk:2,stretch:2,read:2,play:2,wait:2,cheer:2,laugh:2,game:2,rps:2,groom:2,sulk:2},ua={stand:650,walk:140,run:95,sit:800,type:120,sleep:1e3,drink:700,use:380,raise_hand:320,talk:280,stretch:800,read:1100,play:200,wait:480,cheer:260,laugh:190,game:150,rps:300,groom:420,sulk:1300},ru=new Set(["sit","type","sleep","wait"]),su=new Set(["walk","run","stretch","play","groom"]),au=new Set(["play","drink","raise_hand","stretch","cheer","laugh","game","rps","groom","sulk"]),fa=new Set(["rock","paper","scissors"]);function xr(r,e){return ru.has(r)||!!e&&!su.has(r)}var No=new Map;function iu(r){let e=No.get(r);if(e)return e;let t=_(r.skin,.07),o=ur(r.skin)<.38;return e={skin:t,hair:_(r.hair,.09),top:_(r.top,.08),acc:_(r.topAccent,.08),bottom:_(r.bottom,.07),shoes:_(r.shoes,.08),item:_(r.accessoryColor,.1),eyeTop:o?"#ece8f2":"#1d1826",eyeBot:o?W(r.eyes,"#0c0910",.55):W(r.eyes,"#1d1826",.25),blush:W(r.skin,"#ff7a7a",.32),mouth:P(r.skin,-.2),mouthOpen:"#7a2e35",shaved:W(r.skin,r.hair,.42),stubble:W(r.skin,r.hair,.3)},No.size>4096&&No.clear(),No.set(r,e),e}var lu={pts:[[6,18],[6,22]]},du={pts:[[16,18],[16,22]]};function T(...r){return{pts:r}}var cu=new Set(["box","laptop","papers","book"]);function uu(r,e){let t=r.pose,o=kr[t],n=(Math.floor(r.frame)%o+o)%o,s=xr(t,r.seated),a=r.held??"none",i={view:e,seated:s,ub:s?nu:0,hd:0,lean:0,legA:{dx:0,dy:0},legB:{dx:0,dy:0},armA:e==="side"?T([12,18],[12,22]):lu,armB:e==="side"?T([10,18],[10,22]):du,eyes:"open",mouth:"none",held:a,itemBehind:e==="up",twoHands:!1,itemAt:null,toeTap:!1,tapAt:null,kernelAt:null,crossFront:null},l=e==="side";switch(t){case"stand":case"sit":n===1&&(i.hd=1);break;case"walk":case"run":{let c=t==="run",u=c?2:1;if((n===1||n===3)&&(i.ub-=1),l){let f=[u+2,0,-(u+2),0][n];i.legB={dx:-f,dy:n===3?-2:0},i.legA={dx:f,dy:n===1?-2:0};let h=[-2-(c?1:0),0,2+(c?1:0),0][n];i.armB=T([10,18],[10+h,c?21:22]),i.armA=T([12,18],[12-h,c?21:22]),c&&(i.lean=-1)}else{i.legA.dy=[1,0,0,-u][n],i.legB.dy=[0,-u,1,0][n];let f=[-1,0,1,0][n]*(c?2:1);i.armA=T([6,18],[6-(c?1:0),22+f]),i.armB=T([16,18],[16+(c?1:0),22-f])}break}case"type":{let c=n%2===0;e==="up"?(i.armA=T([7,19],[5,21],[6,18+(c?-1:0)]),i.armB=T([15,19],[17,21],[16,18+(c?0:-1)])):e==="down"?(i.armA=T([6,18],[6,21],[8,22+(c?0:1)]),i.armB=T([16,18],[16,21],[14,22+(c?1:0)])):(i.armB=T([10,18],[9,21],[6,21+(c?0:-1)]),i.armA=T([12,18],[11,21],[7,21+(c?-1:0)]));break}case"sleep":i.hd=n===0?2:3,i.eyes="closed",e==="down"&&(i.armA=T([6,18],[7,21],[9,22]),i.armB=T([16,18],[15,21],[13,22]));break;case"raise_hand":{let c=n===1?1:0;l?i.armB=T([10,18],[4,14],[3-c,6]):i.armB=T([16,18],[19,14],[19+c,7+c]),i.mouth=e==="down"&&n===0?"open":"none";break}case"talk":i.mouth=n===0?"open":"none",l?i.armB=T([10,18],[9,21],n===0?[6,19]:[7,21]):n===0?i.armB=T([16,18],[17,21],[18,19]):i.armA=T([6,18],[5,21],[4,19]);break;case"stretch":i.eyes="closed",i.mouth=e==="down"?"open":"none",n===1&&(i.ub-=1),l?(i.armB=T([10,18],[5,13],[5,n===0?4:3]),i.armA=T([12,18],[17,12],[16,n===0?4:3])):(i.armA=T([6,18],[4,13],n===0?[5,5]:[4,4]),i.armB=T([16,18],[18,13],n===0?[17,5]:[18,4]));break;case"read":{i.held=a==="none"?"book":a,n===1&&(i.hd=1);break}case"play":i.held="paddle",l?i.armB=n===0?T([10,18],[13,20],[15,18]):T([10,18],[8,19],[5,18]):i.armB=n===0?T([16,18],[18,20],[19,18]):T([16,18],[18,17],[19,14]);break;case"use":{let c=n===1?1:0;e==="up"?i.armB=T([16,18],[17,15],[16,12-c]):e==="down"?i.armB=T([16,18],[16,21],[14,23+c]):i.armB=T([10,18],[8,20],[5-c,20]);break}case"wait":fu(i,e,n,a);break;case"drink":{a==="none"&&(i.held="coffee");let c=n===1;l?i.armB=c?T([10,18],[8,19],[6,15]):T([10,18],[10,21],[8,21]):e==="down"?i.armB=c?T([16,18],[16,19],[13,15]):T([16,18],[17,21],[16,21]):i.armB=c?T([16,18],[18,17],[16,14]):T([16,18],[17,21],[16,21]);break}case"cheer":hu(i,e,n);break;case"laugh":pu(i,e,n);break;case"game":mu(i,e,n);break;case"rps":bu(i,e,n,a);break;case"groom":gu(i,e,n,a);break;case"sulk":yu(i,e,n);break}let d=i.held;return d!=="none"&&!i.itemAt&&!au.has(t)&&(cu.has(d)||t==="read"?(i.twoHands=!0,l?(i.armB=T([10,18],[10,21],[7,21]),i.armA=T([12,18],[12,21],[8,20])):(i.armA=T([6,18],[6,20],[8,21]),i.armB=T([16,18],[16,20],[14,21]))):t!=="type"&&t!=="use"&&t!=="sleep"&&t!=="talk"&&(l?i.armB=T([10,18],[10,21],[8,21]):i.armB=T([16,18],[17,21],[16,21]))),d==="paddle"&&t!=="play"&&(i.held=t==="stand"||t==="walk"||t==="run"?"paddle":"none"),i}function fu(r,e,t,o){e==="down"?r.ub-=1:e==="up"?r.ub+=1:r.lean=1;let n=t===1;if(o==="popcorn"){r.itemBehind=!1,e==="down"?(r.itemAt=[9,17],r.armA=T([6,18],[6,21],[9,21]),r.armB=n?T([16,18],[17,19],[11,15]):T([16,18],[16,20],[15,20]),r.mouth=n?"none":"open",n&&(r.kernelAt=[11,14])):e==="up"?(r.itemAt=[0,18],r.armB=T([16,18],[16,22]),r.armA=n?T([6,18],[3,16],[6,13]):T([6,18],[4,20],[3,18])):(r.itemAt=[3,18],r.armA=T([12,18],[12,21],[8,22]),r.armB=n?T([10,18],[9,21],[5,16]):T([10,18],[10,21],[6,19]),r.mouth=n?"none":"open",n&&(r.kernelAt=[5,15]));return}if(o!=="none")return;let s=t===1;r.eyes="half",r.toeTap=s;let a=s?-1:0;e==="down"?r.crossFront=s?1:0:e==="up"?(r.armA=T([6,18],[4,20],[6,22]),r.armB=T([16,18],[18,20],[16,22]),r.tapAt=[3,19+a]):(r.armA=T([12,18],[12,21],[9,21]),r.armB=T([10,18],[10,21],[7,20+a]))}function hu(r,e,t){let o=t===1;if(r.mouth="open",o&&(r.eyes="happy"),o&&(r.seated?r.ub-=1:(r.ub-=2,r.legA={dx:0,dy:-2},r.legB={dx:0,dy:-2})),e==="side"){r.armB=o?T([10,18],[5,13],[3,3]):T([10,18],[6,13],[4,4]),r.armA=o?T([12,18],[17,12],[18,2]):T([12,18],[16,12],[17,3]);return}r.armA=o?T([6,18],[3,12],[2,3]):T([6,18],[4,12],[3,4]),r.armB=o?T([16,18],[19,12],[20,3]):T([16,18],[18,12],[19,4])}function pu(r,e,t){if(r.eyes="happy",r.mouth=t===0?"wide":"open",t===0&&(r.ub-=1),e==="side"){r.lean=t===0?1:-1,r.armB=T([10,18],[10,21],[7,22]),r.armA=t===0?T([12,18],[12,22]):T([12,18],[11,21],[9,23]);return}if(e==="up"){r.armA=T([6,18],[4,21],[7,22]),r.armB=T([16,18],[18,21],[15,22]);return}r.armB=T([16,18],[17,21],[14,22]),r.armA=t===0?T([6,18],[6,22]):T([6,18],[5,21],[4,23])}function mu(r,e,t){r.held="controller",r.twoHands=!0;let o=t===0?0:1,n=1-o;if(e==="down"){r.itemAt=[9,20],r.armA=T([6,18],[6,20],[8,20+o]),r.armB=T([16,18],[16,20],[15,20+n]);return}if(e==="side"){r.lean=-1,r.itemAt=[4,19],r.armA=T([12,18],[11,21],[7,20+o]),r.armB=T([10,18],[10,21],[6,20+n]);return}r.held="none",r.twoHands=!1,r.armA=T([6,18],[4,20],[7,21+o]),r.armB=T([16,18],[18,20],[15,21+n])}function bu(r,e,t,o){let n=fa.has(o);if(r.held=n?o:"rock",r.itemBehind=!1,!n){let a=t===0;e!=="up"&&(r.mouth=a?"open":"none"),e==="side"?(r.armB=a?T([10,18],[6,16],[3,12]):T([10,18],[6,18],[3,16]),r.armA=T([12,18],[12,22])):e==="down"?(r.armB=a?T([16,18],[18,15],[18,11]):T([16,18],[18,18],[18,15]),r.armA=T([6,18],[5,21],[6,22])):(r.armB=a?T([16,18],[19,15],[20,11]):T([16,18],[19,18],[20,15]),r.armA=T([6,18],[6,22]));return}let s=t===1?-1:0;e==="side"?(r.armB=T([10,18],[7,19],[4,19+s]),r.armA=T([12,18],[12,22])):e==="down"?(r.armB=T([16,18],[16,20],[13,20+s]),r.armA=T([6,18],[6,22])):(r.armB=T([16,18],[19,18],[21,17+s]),r.armA=T([6,18],[6,22]))}function gu(r,e,t,o){r.itemBehind=!1;let n=o==="comb";if(e==="up"){r.armB=t===0?T([16,18],[20,15],[18,11]):T([16,18],[20,14],[17,9]);return}if(e==="side"){r.armB=n?t===0?T([10,18],[8,15],[9,9]):T([10,18],[8,14],[11,8]):t===0?T([10,18],[9,17],[6,15]):T([10,18],[9,16],[6,14]);return}r.armB=n?t===0?T([16,18],[19,14],[18,9]):T([16,18],[19,13],[16,8]):t===0?T([16,18],[18,17],[14,15]):T([16,18],[18,17],[13,15]),n||(r.mouth="none")}function yu(r,e,t){if(r.eyes="half",r.mouth="frown",r.hd=t===0?1:2,r.seated||(r.ub+=1),e==="side"){r.lean=-1,r.armB=T([10,18],[10,22]),r.armA=T([12,18],[12,22]);return}r.armA=T([6,18],[7,22]),r.armB=T([16,18],[15,22])}function vu(r,e,t,o){let{b:n,p:s,r:a}=r,i=a.ub,l=e,d=t<4?s.skin:l,c=s.skin;for(let f=18;f<=20;f++)n.set(6,f+i,f===20?l.dk:l.base),n.set(7,f+i,l.dk),n.set(16,f+i,l.base),n.set(17,f+i,f===20?l.dd:l.dk);n.hline(8,15,21+i,d.dk),n.set(16,21+i,c.base),n.set(17,21+i,c.dk),n.hline(8,17,19+i,d.lt),n.hline(8,17,20+i,d.base),n.set(17,20+i,d.dk),n.set(12,20+i,d.dk);let u=o?18:19;n.set(5,u+i,c.lt),n.set(6,u+i,c.base),n.set(5,u+1+i,c.base),n.set(6,u+1+i,c.dk),n.set(7,19+i,c.base),n.set(7,20+i,c.dk)}function ku(r,e){let t=r.hair;return e?{o:W(t.base,r.skin.base,.3),h:W(t.lt,r.skin.base,.3),H:W(t.hi,r.skin.base,.35),d:W(t.dk,r.skin.base,.2),D:t.dd,z:r.shaved,k:r.skin.hi}:{o:t.base,h:t.lt,H:t.hi,d:t.dk,D:t.dd,z:r.shaved,k:r.skin.hi}}function xu(r,e,t,o,n=!1){let{b:s}=r,a=St+e.x+r.r.lean,i=Mt+e.y+o;if(!n){s.stamp(e.rows,a,i,t);return}for(let l=0;l<e.rows.length;l++){let d=e.rows[l];for(let c=0;c<d.length;c++){let u=d[c];if(!(u==="."||u===" ")){if(u==="o"){let f=(c*5+(e.y+l)*3)%7;f===0?u="d":f===3&&l<e.rows.length/2&&(u="h")}s.set(a+c,i+l,t[u])}}}}function fr(r){let{p:e,r:t}=r,o=sa[t.view],n=t.ub+t.hd,s=t.eyes==="closed"||t.eyes==="happy",a=t.eyes==="half",i=ur(e.eyeTop)>.5?e.eyeBot:e.eyeTop,l={s:e.skin.base,S:e.skin.dk,L:e.skin.lt,e:s?e.skin.base:a?P(e.skin.base,-.16):e.eyeTop,E:s?P(e.skin.base,-.3):a?i:e.eyeBot,b:e.blush,m:t.mouth==="open"||t.mouth==="wide"?e.mouthOpen:r.a.look==="f"?W(e.mouth,"#c0505a",.25):e.mouth,r:e.skin.dk};r.b.stamp(o.rows,St+o.x+t.lean,Mt+o.y+n,l);let d=St+o.x+t.lean,c=Mt+o.y+n;if(t.eyes==="happy"&&t.view!=="up"){let u=W(e.skin.base,"#1d1826",.7);for(let f of t.view==="down"?[4,9]:[3])r.b.set(d+f,c+6,u),r.b.set(d+f,c+7,e.skin.base),r.b.set(d+f-1,c+7,u),r.b.set(d+f+1,c+7,u)}if(t.mouth==="frown"&&t.view!=="up"){let u=P(e.mouth,-.12);t.view==="down"?(r.b.set(d+5,c+10,u),r.b.set(d+8,c+10,u)):r.b.set(d+3,c+10,u)}if(t.mouth==="wide"&&t.view!=="up"){let u="#d8646e";t.view==="down"?(r.b.set(d+5,c+9,e.mouthOpen),r.b.set(d+8,c+9,e.mouthOpen),r.b.set(d+6,c+10,u),r.b.set(d+7,c+10,u)):(r.b.set(d+1,c+9,e.mouthOpen),r.b.set(d+2,c+10,u))}t.view!=="up"&&r.b.set(St+3+t.lean,Mt+7+n,e.skin.lt)}function hr(r){let e=r.a.facialHair??"none";if(e==="none"||r.r.view==="up")return;let{b:t,p:o,r:n}=r,s=St+n.lean,a=Mt+n.ub+n.hd,i=e==="stubble"?o.stubble:o.hair.base,l=e==="stubble"?P(o.stubble,-.04):o.hair.dk,d=(c,u,f=i)=>t.set(s+c,a+u,f);if(n.view==="down"){if(e==="beard"||e==="stubble"){for(let c of[1,12])for(let u of[10,11])d(c,u,l);for(let c=1;c<=12;c++)d(c,12,c>9?l:i);for(let c=2;c<=11;c++)(c<6||c>7)&&d(c,13,c>9?l:i);for(let c=3;c<=10;c++)d(c,14,l);e==="beard"&&(d(5,12,o.hair.dk),d(8,12,o.hair.dk))}else if(e==="mustache")for(let c=5;c<=8;c++)d(c,12,c===8?l:i);else if(e==="goatee"){d(5,13,i),d(8,13,l);for(let c=5;c<=8;c++)d(c,14,c>6?l:i)}}else if(e==="beard"||e==="stubble"){for(let c of[10,11])d(7,c,l);for(let c=1;c<=8;c++)d(c,12,i);for(let c=1;c<=8;c++)c!==2&&d(c,13,c>5?l:i);for(let c=2;c<=8;c++)d(c,14,l)}else e==="mustache"?(d(1,12,i),d(2,12,i),d(3,12,l)):e==="goatee"&&(d(1,13,i),d(2,14,i),d(3,14,l))}function jo(r,e){let t=r.a.hairStyle,n=aa[t]?.[r.r.view]?.[e];if(!n)return;let a={...ku(r.p,t==="buzz"),a:r.a.accessory==="bow"?r.p.item.base:P(r.a.top,.05)};xu(r,n,a,r.r.ub+r.r.hd,ia.has(t))}function pr(r){let{b:e,p:t,r:o,a:n}=r,s=St+o.lean,a=Mt+o.ub+o.hd,i=(c,u,f)=>e.set(s+c,a+u,f),l=t.item,d=o.view;switch(n.accessory){case"glasses":{let c=P(l.dk,-.08),u="rgba(225,240,255,0.6)";if(d==="down"){for(let f of[3,8])i(f,10,c),i(f+1,10,c),i(f+2,10,c),i(f,11,c),i(f+2,11,u);for(let f of[1,2,6,7,11,12])i(f,10,l.base)}else if(d==="side"){i(2,10,c),i(3,10,c),i(4,10,c),i(2,11,c),i(4,11,c);for(let f=5;f<=8;f++)i(f,10,l.base)}else i(0,10,l.dk),i(13,10,l.dk);break}case"sunglasses":{if(d==="down"){for(let c=2;c<=11;c++)i(c,10,"#15161c");for(let c of[2,3,4,5,8,9,10,11])i(c,11,c===3||c===9?"#5a6b8a":"#15161c");i(0,10,"#15161c"),i(13,10,"#15161c")}else if(d==="side"){for(let c=1;c<=4;c++)i(c,10,"#15161c");for(let c=1;c<=3;c++)i(c,11,c===2?"#5a6b8a":"#15161c");for(let c=5;c<=8;c++)i(c,10,"#15161c")}else i(0,10,"#15161c"),i(13,10,"#15161c");break}case"headphones":{if(d==="side"){for(let c=5;c<=9;c++)i(c,2,c===7?l.lt:l.base);i(4,3,l.base),i(10,3,l.dk);for(let c=4;c<=8;c++)i(7,c,l.dk);for(let c=9;c<=12;c++)for(let u=6;u<=9;u++)i(u,c,c===9||u===6?l.lt:l.base);i(9,12,l.dk)}else{for(let c=3;c<=10;c++)i(c,1,c<6?l.lt:l.base);i(2,2,l.base),i(11,2,l.dk);for(let c=3;c<=8;c++)i(1,c,l.base),i(12,c,l.dk);for(let c=9;c<=12;c++)i(0,c,l.base),i(1,c,c===9?l.lt:l.base),i(12,c,l.dk),i(13,c,l.dk)}break}case"cap":{let c=l.dk;if(d==="down"){let u=["....oooooo....","..oohhhhoooo..",".ohhHhhhooood.",".oohhhooooood.","bbbbbbbbbbbbbb"];e.stamp(u,s,a+2,{o:l.base,h:l.lt,H:l.hi,d:l.dk,b:c}),i(6,3,"#f4f2ee"),i(7,3,"#f4f2ee")}else if(d==="up"){let u=["....oooooo....","..oohhhhoooo..",".ohhHhhhooood.",".oohhhooooood.",".oooo....oodd.",".....d..d....."];e.stamp(u,s,a+2,{o:l.base,h:l.lt,H:l.hi,d:l.dk})}else{let u=[".....oooooo...","...oohhhhooo..","..ohHhhhoooood","..ohhhooooooo.","bbbbbboooood.."];e.stamp(u,s-1,a+2,{o:l.base,h:l.lt,H:l.hi,d:l.dk,b:c})}break}case"beanie":{let c=l.dk,u=d==="side"?[".....ww.......","....oooooo....","..oohhhooooo..",".ohhHhhoooood.",".ohhhhooooood.",".rrrrrrrrrrrr."]:["......ww......","....oooooo....","..oohhhooooo..",".ohhHhhoooood.",".ohhhhooooood.","rrrrrrrrrrrrrr"];e.stamp(u,s,a+1,{o:l.base,h:l.lt,H:l.hi,d:l.dk,r:c,w:"#f4f2ee"});for(let f=1;f<=12;f+=2)i(f,6,P(c,-.06));break}case"earrings":{d==="down"?(i(0,12,l.base),i(13,12,l.dk)):d==="side"&&i(8,12,l.base);break}case"bow":{let c=["oo.oo","ohdho",".o.o."],u={o:l.base,h:l.lt,d:l.dd};d==="down"?e.stamp(c,s+8,a+2,u):d==="up"?e.stamp(c,s+1,a+2,u):e.stamp(c,s+7,a+1,u);break}case"none":break}}function we(r,e,t,o,n=0,s=!1){let{b:a,p:i,r:l}=r,d=[];for(let b=0;b<e.pts.length-1;b++){let[v,k]=e.pts[b],[w,x]=e.pts[b+1],A=Math.max(Math.abs(w-v),Math.abs(x-k));for(let C=b===0?0:1;C<=A;C++)d.push([Math.round(v+(w-v)*C/Math.max(1,A)),Math.round(k+(x-k)*C/Math.max(1,A))])}e.pts.length===1&&d.push([e.pts[0][0],e.pts[0][1]]);let c=l.ub,u=l.lean,f=n?_(P(i.skin.base,-n),.07):i.skin,h=n?_(P(t.base,-n),.08):t;if(s){let b=P(t.dd,-.06);for(let[v,k]of d)a.alpha(v+2+u,k+c)>0&&a.set(v+2+u,k+c,b)}d.forEach(([b,v],k)=>{let w=k===d.length-1,x=k<o&&!w,A=x?h:f;a.set(b+u,v+c,A.base),a.set(b+1+u,v+c,A.dk),a.set(b+u,v+1+c,x&&k===o-1?A.dk:A.base),a.set(b+1+u,v+1+c,A.dk)});let[p,m]=d[d.length-1];a.set(p+u,m+c,f.lt),a.set(p+1+u,m+c,f.base),a.set(p+u,m+1+c,f.base),a.set(p+1+u,m+1+c,f.dk)}function wu(r){switch(r.topStyle){case"tshirt":case"polo":return 2;case"blouse":return 3;default:return 99}}function mr(r){let{b:e,p:t,r:o,a:n}=r,s=t.bottom,a=t.shoes,i=n.bottomStyle??"pants",l=i!=="pants";if(o.view==="side"){Su(r,s,a,l);return}if(o.seated){if(o.view==="down"){let h=24+o.ub,p=i==="skirt"?t.bottom:s;e.rect(8,h,8,1,p.lt),e.rect(8,h+1,8,1,p.base),e.set(15,h,p.base),e.set(15,h+1,p.dk),e.set(11,h+1,p.dk),l?(e.rect(9,h+2,2,1,t.skin.base),e.rect(13,h+2,2,1,t.skin.dk)):(e.rect(8,h+2,3,1,s.dk),e.rect(13,h+2,3,1,s.dk)),e.rect(8,30,3,1,a.base),e.set(8,30,a.lt),o.toeTap?(e.rect(13,29,3,1,a.base),e.set(13,29,a.lt),e.set(14,30,a.dk)):(e.rect(13,30,3,1,a.base),e.set(13,30,a.lt))}else{let h=24+o.ub;e.rect(8,h,8,2,s.base),e.rect(8,h+1,8,1,s.dk),e.set(11,h,s.dk),e.set(12,h,s.dk)}return}let d=24+o.ub;e.rect(8,d,8,2,s.base),e.set(15,d,s.dk),e.set(15,d+1,s.dk),i==="skirt"&&(e.rect(7,d+2,10,1,s.base),e.set(16,d+2,s.dk),e.rect(8,d+2,1,1,s.lt),e.set(11,d+1,s.dk),e.set(12,d+2,s.dk));let c=(h,p,m)=>{let b=28+p;for(let v=d+2;v<=b;v++){let w=l&&v>=d+3?t.skin:s;e.set(h,v,w.base),e.set(h+1,v,w.base),e.set(h+2,v,m?w.dk:w.base)}e.rect(h,b+1,3,1,a.base),e.set(h,b+1,a.lt),e.rect(h,b+2,3,1,a.dk)},u=o.view==="up"?o.legB.dy:o.legA.dy,f=o.view==="up"?o.legA.dy:o.legB.dy;c(8,u,!0),c(13,f,!0),(!l||i==="shorts")&&(e.set(10,d+2,s.dk),e.set(13,d+2,s.base))}function Su(r,e,t,o){let{b:n,p:s,r:a,a:i}=r,l=i.bottomStyle??"pants";if(a.seated){let u=24+a.ub;n.rect(7,u-1,7,2,e.base),n.rect(7,u-1,6,1,e.lt),n.set(13,u,e.dk);let f=o?s.skin:e;n.rect(7,u+1,2,30-(u+1),f.base),n.set(8,u+1,f.dk),a.toeTap?(n.rect(5,29,2,1,t.base),n.set(5,29,t.lt),n.rect(7,30,2,1,t.base)):(n.rect(5,30,4,1,t.base),n.set(5,30,t.lt));return}let d=24+a.ub;n.rect(9,d,5,2,e.base),n.set(9,d,e.lt),n.set(13,d,e.dk),n.set(13,d+1,e.dk),l==="skirt"&&(n.rect(8,d+1,7,2,e.base),n.set(8,d+1,e.lt),n.set(14,d+2,e.dk));let c=(u,f,h)=>{let p=h?_(e.dk,.07):e,m=h?_(s.skin.dk,.07):s.skin,b=h?_(t.dk,.08):t,v=d+2,k=28-f;for(let x=v;x<=k;x++){let A=(x-v)/Math.max(1,k-v),C=Math.round(10+u*A),S=o&&x>=d+3?m:p;n.set(C,x,S.lt),n.set(C+1,x,S.base),n.set(C+2,x,S.dk)}let w=Math.round(10+u);n.rect(w-1,k+1,4,1,b.base),n.set(w-1,k+1,b.lt),n.rect(w-1,k+2,4,1,b.dk)};c(a.legA.dx,-a.legA.dy,!0),c(a.legB.dx,-a.legB.dy,!1)}function br(r){let{b:e,p:t,r:o,a:n}=r,s=18+o.ub,a=t.top,i=t.acc,l=o.lean;if(o.view==="side"){e.rect(8+l,s,7,6,a.base);for(let c=s;c<s+6;c++)e.set(8+l,c,a.lt),e.set(14+l,c,a.dk);switch(e.rect(8+l,s+5,7,1,a.dk),n.topStyle){case"hoodie":e.rect(12+l,s-1,3,2,a.dk),e.set(13+l,s-1,a.base),e.set(9+l,s+1,i.base),e.set(9+l,s+2,i.base),e.rect(9+l,s+4,4,1,a.dk);break;case"shirt_tie":e.set(9+l,s,a.hi),e.set(10+l,s,a.hi);for(let c=s+1;c<=s+4;c++)e.set(9+l,c,i.base);e.set(9+l,s,i.dk);break;case"jacket":e.set(9+l,s+1,i.base),e.set(9+l,s+2,i.base),e.set(9+l,s+3,i.base),e.set(10+l,s,a.hi);break;case"sweater":e.rect(9+l,s+2,6,1,i.base),e.rect(9+l,s+5,6,1,a.dd);break;case"polo":e.set(10+l,s,i.base),e.set(11+l,s,i.base);break;case"blouse":e.set(9+l,s,i.lt),e.set(10+l,s,i.lt),e.set(9+l,s+2,i.base),e.rect(8+l,s+5,7,1,a.dk);break;case"tshirt":e.set(9+l,s+2,i.base);break}ca(r);return}e.rect(8,s,8,6,a.base);for(let c=s;c<s+6;c++)e.set(8,c,a.lt),e.set(15,c,a.dk);e.rect(8,s+5,8,1,a.dk),e.set(8,s+5,a.base);let d=o.view==="down";switch(n.topStyle){case"tshirt":e.rect(10,s,4,1,a.dk),d&&(e.rect(10,s+2,2,2,i.base),e.set(11,s+3,i.dk));break;case"hoodie":d?(e.rect(9,s,6,1,a.dk),e.set(9,s,a.lt),e.set(10,s+1,i.lt),e.set(10,s+2,i.base),e.set(13,s+1,i.lt),e.set(13,s+2,i.base),e.rect(9,s+3,6,2,a.dk),e.rect(10,s+3,4,1,a.base)):(e.rect(9,s,6,3,a.dk),e.rect(10,s,4,2,a.dd),e.rect(10,s,4,1,a.dk)),e.rect(8,s+5,8,1,a.dd);break;case"shirt_tie":if(d){e.set(9,s,a.hi),e.set(10,s,a.hi),e.set(13,s,a.hi),e.set(14,s,a.hi),e.set(11,s,i.lt),e.set(12,s,i.base);for(let c=s+1;c<=s+4;c++)e.set(11,c,i.base),e.set(12,c,i.dk);e.set(11,s+5,i.dk)}else e.rect(9,s,6,1,a.hi);break;case"sweater":d&&e.rect(10,s,4,1,a.dd),e.rect(8,s+2,8,1,i.base),e.set(15,s+2,i.dk),e.rect(8,s+5,8,1,a.dd);break;case"jacket":if(d){e.rect(10,s,4,6,i.base),e.set(13,s,i.dk);for(let c=s;c<s+6;c++)e.set(13,c,i.dk);e.set(10,s,a.hi),e.set(13,s,a.lt),e.set(10,s+1,a.lt),e.set(13,s+1,a.base)}else e.vline(11,s+1,s+5,a.dk),e.rect(9,s,6,1,a.lt);break;case"blouse":d?(e.rect(9,s,6,1,i.lt),e.set(11,s+1,i.lt),e.set(12,s+1,i.base),e.set(11,s+3,i.dk)):e.rect(9,s,6,1,i.base),e.rect(7,s+5,10,1,a.dk),e.set(7,s+5,a.base);break;case"polo":d?(e.set(9,s,i.lt),e.set(10,s,i.base),e.set(13,s,i.base),e.set(14,s,i.dk),e.set(11,s,a.dk),e.set(12,s,a.dk),e.set(11,s+1,a.dk),e.set(11,s+2,i.lt)):e.rect(9,s,6,1,i.base);break}ca(r)}function ca(r){let e=r.a.lanyard;if(!e)return;let{b:t,r:o}=r,n=18+o.ub,s="#f6f4ee",a=o.lean;o.view==="down"?(t.set(10,n,e),t.set(13,n,e),t.set(10,n+1,e),t.set(13,n+1,e),t.set(11,n+2,e),t.set(12,n+2,e),t.rect(10,n+3,4,3,s),t.rect(10,n+3,4,1,P(e,-.05)),t.set(11,n+4,"#7f93b3"),t.set(12,n+4,"#c9d2e0"),t.set(13,n+5,"#d6d3cb")):o.view==="up"?(t.hline(9,14,n,e),t.set(9,n+1,P(e,-.1)),t.set(14,n+1,P(e,-.1))):(t.set(11+a,n,e),t.set(10+a,n+1,e),t.set(9+a,n+2,e),t.rect(8+a,n+3,2,3,s),t.set(8+a,n+3,P(e,-.05)),t.set(9+a,n+3,P(e,-.05)))}var Mu=["wwwo","cccw","rrrh","wwwh","www."],Au=["bbb","www","www",".w."];function so(r,e,t){let{b:o,r:n}=r,s=n.held,a=n.view==="side";switch(s){case"coffee":o.stamp(Mu,e,t,{w:"#f4f2ee",c:"#6b4226",r:"#e2604f",h:"#cfcac0",o:"#f4f2ee"},a);break;case"water":o.stamp(Au,e,t,{b:"#9ad4f5",w:"#eef6fb"});break;case"papers":if(a)o.rect(e,t,2,6,"#f6f4ee"),o.vline(e+1,t,t+5,"#d9d5cb");else{o.rect(e+1,t-1,6,6,"#e7e3d8"),o.rect(e,t,6,6,"#f8f6f0");for(let i=0;i<3;i++)o.hline(e+1,e+3+i%2,t+1+i*2,"#a6b0c0")}break;case"book":if(a)o.rect(e,t,2,6,"#3f63a8"),o.vline(e+1,t+1,t+4,"#f2efe6");else if(n.view==="down"&&n.twoHands){o.rect(e,t,8,5,"#f6f3ea"),o.vline(e+3,t,t+4,"#cfc8b8"),o.vline(e+4,t,t+4,"#e2dccd");for(let i=0;i<2;i++)o.hline(e+1,e+2,t+1+i*2,"#a8b0bf"),o.hline(e+5,e+6,t+1+i*2,"#a8b0bf");o.hline(e,e+7,t+5,"#3f63a8")}else o.rect(e,t,5,6,"#3f63a8"),o.rect(e+1,t+1,3,1,"#f2c14e"),o.vline(e+4,t,t+5,"#2d4a85");break;case"laptop":a?(o.rect(e,t,2,7,"#aeb6c2"),o.vline(e,t,t+6,"#d3d8df")):(o.rect(e,t,8,5,"#b9c0cb"),o.hline(e,e+7,t,"#d9dee5"),o.rect(e+3,t+2,2,1,"#eef1f5"),o.hline(e,e+7,t+4,"#8d96a5"));break;case"box":{let i=a?6:10;o.rect(e,t,i,7,"#c99a5e"),o.hline(e,e+i-1,t,"#dcb27a"),o.hline(e,e+i-1,t+6,"#a87b45"),o.rect(e+Math.floor(i/2)-1,t,2,7,"#e8d3a8"),o.vline(e+i-1,t+1,t+5,"#b3854d");break}case"paddle":o.stamp([".rr.","rRrr","rrrd",".rd.",".h..",".h.."],e,t,{r:"#d64545",R:"#ef7a6a",d:"#a83232",h:"#6b4a32"},a);break;case"popcorn":o.stamp(Fu,e,t,yr);break;case"controller":o.stamp(a?Cu:Ru,e,t,Tu);break;case"phone":o.stamp(a?Pu:Iu,e,t,_u);break;case"lipstick":n.view!=="up"&&o.stamp(["rgG"],e,t,{r:"#d8365a",g:"#f0c75a",G:"#b38a2e"});break;case"comb":o.stamp(["cccc","c.c."],e,t,{c:"#3d4252"});break;case"rock":case"paper":case"scissors":Ou(r,s,e,t);break;case"none":break}}var Ru=[".hLLLL.","LdLLrbL","cc...cc"],Cu=["hLL","cLr"],Tu={L:"#4c5263",h:"#737b8f",d:"#1d2029",r:"#e8545a",b:"#4f8fe6",c:"#363b48"},Iu=["dDd","dBd","dbd","dbd","ddd"],Pu=["dB","db","db","dd"],_u={d:"#2b2f3a",D:"#5a6172",b:"#6fbdf0",B:"#c8eaff"},Eu={rock:{rows:[".LLs","LsLs","sssS",".SS."],dx:-2,dy:-1},paper:{rows:["..L.L.","L.L.Ls",".LsLss","LsssSS",".SSSS."],dx:-4,dy:-3},scissors:{rows:["L....",".L...","..Lss",".SsSS","S...."],dx:-3,dy:-2}},Lu={rock:{rows:[".LL.","LsLs","sSsS",".SS."],dx:-1,dy:-1},paper:{rows:["L.L.L","L.L.s","sLsLs","sssss","SsssS",".SSS."],dx:-2,dy:-4},scissors:{rows:["L...s","L...s",".L.s.",".LsS.",".sSS.","..S.."],dx:-2,dy:-4}};function Ou(r,e,t,o){let{b:n,p:s,r:a}=r,i={L:s.skin.lt,s:s.skin.base,S:s.skin.dk},l,d,c=!1;if(a.view==="down"){let m=Lu[e];l=m.rows,d=t+m.dx,o+=m.dy}else{let m=Eu[e];l=m.rows,c=a.view==="up",d=c?t-m.dx-l[0].length+2:t+m.dx,o+=m.dy}n.stamp(l,d,o,i,c);let u=W(s.skin.dd,"#1d2433",.45),f=l[0].length,h=(m,b)=>{if(b<0||b>=l.length||m<0||m>=f)return!1;let v=l[b][c?f-1-m:m];return v!=="."&&v!==" "},p=[s.skin.lt,s.skin.base,s.skin.dk,s.skin.hi].map(Bu);for(let m=-1;m<=l.length;m++)for(let b=-1;b<=f;b++){if(h(b,m)||!(h(b-1,m)||h(b+1,m)||h(b,m-1)||h(b,m+1)))continue;let v=d+b,k=o+m;n.alpha(v,k)<160||p.includes(Du(n,v,k))||n.set(v,k,u)}}function Bu(r){let e=/^#([0-9a-f]{6})$/i.exec(r);return e?parseInt(e[1],16):-1}function Du(r,e,t){let o=e+r.ox,n=t+r.oy;if(!r.inside(o,n))return-1;let s=(n*r.w+o)*4;return r.data[s]<<16|r.data[s+1]<<8|r.data[s+2]}var Fu=[".pk.p.","kpypkK","aAAAAa","lwrwrW","lwrwrW","lwrwrW",".wrwr."],yr={p:"#fff9e6",k:"#f3e3b8",K:"#e2cc92",y:"#ffd75e",a:"#e9e3d6",A:"#fbf8f1",l:"#ef6457",r:"#d8413f",w:"#f6f1e6",W:"#cfc6b6"};function Hu(r){let{r:e}=r,t=e.held;if(t==="none")return null;if(e.itemAt)return[e.itemAt[0]+e.lean,e.itemAt[1]+e.ub];let o=e.armB.pts[e.armB.pts.length-1],n=o[0]+e.lean,s=o[1]+e.ub;if(fa.has(t))return[n,s];if(e.twoHands){if(e.view==="side")return[n-2,s-3];let a=18+e.ub+1;return t==="phone"?[10,a]:t==="box"?[7,a]:t==="laptop"?[8,a+1]:t==="book"&&e.view==="down"?[8,a+1]:[9,a]}switch(t){case"coffee":return e.view==="side"?[n-3,s-3]:[n,s-3];case"water":return e.view==="side"?[n-2,s-3]:[n,s-3];case"paddle":return e.view==="side"?[n-2,s-5]:[n+1,s-4];case"popcorn":return e.view==="side"?[n-5,s-4]:[n+1,s-4];case"controller":return e.view==="side"?[n-2,s]:[n-2,s];case"phone":return e.view==="side"?[n-2,s-3]:[n,s-4];case"lipstick":return e.view==="side"?[n-2,s+1]:[n-2,s+1];case"comb":return[n-1,s-2];default:return[n,s-2]}}function gr(r,e){if(!e)return;let{b:t,r:o}=r,n=St+o.lean,s=Mt+o.ub+o.hd;e==="santa"?(t.rect(n+2,s,9,4,"#c93945"),t.rect(n+4,s-2,5,2,"#e95452"),t.rect(n+9,s-1,3,3,"#a82436"),t.rect(n+11,s+1,3,3,"#fff3d9"),t.rect(n+1,s+4,11,2,"#fff3d9"),t.hline(n+2,n+10,s+5,"#ddd9cb")):e==="witch"?(t.rect(n+6,s-2,2,2,"#50336f"),t.rect(n+5,s,4,2,"#69428e"),t.rect(n+3,s+2,7,3,"#50336f"),t.hline(n+3,n+9,s+4,"#e9a548"),t.rect(n-1,s+5,15,2,"#372641"),t.set(n+7,s+4,"#ffe0a3")):e==="pumpkin"?(t.rect(n+6,s-2,2,3,"#47754b"),t.rect(n+2,s+1,10,4,"#ed963c"),t.rect(n+1,s+2,12,3,"#dc792e"),t.vline(n+4,s+1,s+4,"#f9ae48"),t.vline(n+8,s+1,s+4,"#f9ae48"),t.hline(n+2,n+11,s+5,"#8d4930")):(t.rect(n,s+12,2,5,"#702743"),t.rect(n+12,s+12,2,5,"#702743"))}function Go(r){if(r.dir==="right"){let c=Go({...r,dir:"left"});return{buf:c.buf.flipped(),ax:ao-c.ax,ay:c.ay}}let e=r.dir==="up"?"up":r.dir==="down"?"down":"side",t=new re(ao,vr),o=r.appearance,n={b:t,a:o,p:iu(o),r:uu(r,e)},s=n.r,a=wu(o),i=n.p.top,l=Hu(n);r.costume==="vampire"&&(t.rect(5+s.lean,18+s.ub,14,8,"#35283e"),t.rect(6+s.lean,19+s.ub,12,6,"#702743")),jo(n,"back"),l&&s.itemBehind&&so(n,l[0],l[1]);let d=()=>{fr(n),hr(n),jo(n,"front"),pr(n),gr(n,r.costume)};if(e!=="side"&&s.itemAt)mr(n),br(n),e==="up"?(l&&so(n,l[0],l[1]),we(n,s.armA,i,a),we(n,s.armB,i,a),d()):(d(),l&&so(n,l[0],l[1]),we(n,s.armA,i,a),we(n,s.armB,i,a));else if(e==="side")we(n,s.armA,i,a,.08),mr(n),br(n),fr(n),hr(n),jo(n,"front"),pr(n),gr(n,r.costume),l&&!s.itemBehind&&so(n,l[0],l[1]),we(n,s.armB,i,a,0,!0);else{mr(n);let c=s.view==="up"&&(r.pose==="type"||r.pose==="use"||r.pose==="drink");br(n),c&&(we(n,s.armA,i,a),we(n,s.armB,i,a));let u=f=>f.pts[f.pts.length-1][1]<16;s.crossFront===null&&!c&&(u(s.armA)||we(n,s.armA,i,a),!u(s.armB)&&!(l&&!s.itemBehind&&s.twoHands)&&we(n,s.armB,i,a)),fr(n),hr(n),jo(n,"front"),pr(n),gr(n,r.costume),s.crossFront!==null&&vu(n,i,a,s.crossFront===1),l&&!s.itemBehind&&(so(n,l[0],l[1]),s.twoHands&&(we(n,s.armA,i,a),we(n,s.armB,i,a))),!c&&s.crossFront===null&&(u(s.armA)&&we(n,s.armA,i,a),u(s.armB)&&we(n,s.armB,i,a))}if(s.tapAt){let[c,u]=s.tapAt;t.set(c+s.lean,u+s.ub,n.p.skin.base),t.set(c+s.lean,u+1+s.ub,n.p.skin.dk)}if(s.kernelAt){let[c,u]=s.kernelAt;t.set(c+s.lean,u+s.ub,yr.p),t.set(c+1+s.lean,u+s.ub,yr.y)}return t.outline(),s.seated||t.shadow(la,da-.5,6,2,"#1c2034",.2),{buf:t,ax:la,ay:da}}var ma=-1/0,ba=-1/0,ga=1/0,ya=1/0;function qo(r,e,t,o){ma=r,ba=e,ga=r+t,ya=e+o}function M(r,e,t,o,n,s){let a=Math.max(e,ma),i=Math.max(t,ba),l=Math.min(e+o,ga),d=Math.min(t+n,ya);l<=a||d<=i||(r.fillStyle=s,r.fillRect(a,i,l-a,d-i))}function fe(r,e=0){let t=(Math.imul(r|0,668265261)^Math.imul(e|0,374761393))>>>0;return t^=t>>>15,t=Math.imul(t,2246822507)>>>0,t^=t>>>13,t>>>0}function ut(r){return r-Math.floor(r)}var ha=["#ff79c6","#8be9fd","#f1fa8c","#50fa7b","#bd93f9","#ffb86c","#f8f8f2"];function va(r,e,t,o,n){let s=Math.round(e.x),a=Math.round(e.y),i=Math.round(e.w),l=Math.round(e.h);if(i<=0||l<=0)return;qo(s,a,i,l);let d=n>>>0;switch(t){case"off":{M(r,s,a,i,l,"#22324f"),M(r,s,a,i,1,"#2a3d5f"),M(r,s,a+l-1,i,1,"#1d2b45");let c=i-3-Math.floor(l/3);for(let u=0;u<l;u++){let f=s+c-u;M(r,f,a+u,2,1,"#2f4569"),M(r,f+2,a+u,1,1,"#293c5e"),M(r,f+5,a+u,1,1,"#283b5b")}break}case"standby":{let c=["#2d63ad","#285a9f","#235192","#1f4884"];for(let m=0;m<l;m++)M(r,s,a+m,i,1,c[Math.min(c.length-1,Math.floor(m*c.length/l))]);M(r,s,a,i,1,"#3a74c0");let u=s+Math.floor((i-1)/2),f=a+Math.floor((l-1)/2)-(l>=9?1:0),h=(Math.floor(o/700)+d%3)%4,p=["#9fcaf5","#b7d8f8","#d3e8fb","#b7d8f8"][h];M(r,u,f-1,1,1,p),M(r,u-1,f,1,1,p),M(r,u+1,f,1,1,p),M(r,u,f+1,1,1,p),M(r,u,f,1,1,"#6aa6e6"),l>=7&&M(r,u-2,f+3,5,1,"#4f86c9");break}case"idle":{for(let h=0;h<l;h++)M(r,s,a+h,i,1,W("#1b2a4a","#2c1f4a",h/l));let c=pa(o/140+d%17,Math.max(1,i-2)),u=pa(o/190+d%11,Math.max(1,l-2)),f=Math.floor(o/900+d)%4;M(r,s+c,a+u,2,2,["#7fd0ff","#ff9ad5","#9be59b","#ffd36b"][f]);break}case"code":{M(r,s,a,i,l,"#1d2130"),M(r,s,a,Math.min(2,i),l,"#252a3c");let c=Math.floor(l/2),u=Math.floor(o/420+d%50);for(let f=0;f<c;f++){let h=u+f,p=fe(d,h),m=a+f*2+1;if(m>=a+l)break;M(r,s,m,1,1,"#4a5170");let b=s+3+p%4,v=1+(p>>>3)%3;if((p>>>7)%7!==0){for(let k=0;k<v&&b<s+i-1;k++){let w=1+(p>>>9+k*4)%4;M(r,b,m,Math.min(w,s+i-1-b),1,ha[(p>>>5+k*3)%ha.length]),b+=w+1}f===c-1&&Math.floor(o/500)%2===0&&b<s+i&&M(r,b,m,1,1,"#f8f8f2")}}break}case"terminal":{M(r,s,a,i,l,"#0c120f");let c=Math.floor((l-1)/2),u=Math.floor(o/260)+d%40,f=b=>2+fe(d,b)%Math.max(2,i-4),h=Math.max(2,i-4)+3,p=Math.floor(u/h),m=Math.min(f(p),u-p*h);for(let b=0;b<c;b++){let v=p-(c-1)+b;if(v<0)continue;let k=a+1+b*2,w=v===p?m:f(v);M(r,s+1,k,1,1,"#5cff7a"),M(r,s+3,k,Math.min(w,i-4),1,v===p?"#8ef0a0":"#3fae5c"),v===p&&Math.floor(o/450)%2===0&&M(r,s+3+Math.min(w,i-5),k,1,1,"#d6ffe0")}break}case"browser":{M(r,s,a,i,l,"#f3f5f8"),M(r,s,a,i,2,"#d5dbe4"),M(r,s+1,a,1,1,"#ff6b6b"),i>6&&M(r,s+3,a,1,1,"#f7c948"),i>8&&M(r,s+5,a+1,i-6,1,"#ffffff");let c=Math.floor(o/900+d%9)%4,u=["#5b8fe0","#4cae6a","#e2604f","#8d66cf"][d%4],f=a+3;for(let h=0;h<l-3;h++){let p=h+c,m=f+h;p%6<3?p%12<3?M(r,s+1,m,Math.max(1,Math.floor(i*.45)),1,u):M(r,s+1,m,Math.max(1,i-2-p%5),1,p%6===0?"#9aa5b5":"#c8cfd9"):p%6===3&&(M(r,s+1,m,Math.floor(i/2)-1,2,W(u,"#ffffff",.55)),M(r,s+Math.floor(i/2)+1,m,Math.ceil(i/2)-2,1,"#c8cfd9"))}break}case"search":{M(r,s,a,i,l,"#ffffff"),M(r,s+1,a+1,i-2,2,"#e3e8ef"),M(r,s+2,a+1,Math.max(1,i-6),1,"#ffffff"),M(r,s+i-3,a+1,1,1,"#3f7fd8"),M(r,s+i-2,a+2,1,1,"#3f7fd8");let c=Math.floor(o/700+d%5)%3;for(let u=0;u<3;u++){let f=a+4+u*3;if(f+1>=a+l)break;u===c&&M(r,s,f-1,i,3,"#eef4ff"),M(r,s+1,f,Math.max(1,i-4-(d+u)%4),1,"#3f7fd8"),M(r,s+1,f+1,Math.max(1,i-6+(d+u)%3),1,"#b6bfcc")}break}case"chat":{M(r,s,a,i,l,"#eef1f6");let c=Math.floor(o/1100+d%13),u=Math.floor(l/3);for(let h=0;h<u;h++){let p=c+h,m=(fe(d,p)&1)===1,b=Math.max(3,Math.min(i-3,4+(fe(d,p)>>>2)%Math.max(1,i-5))),v=a+l-3-(u-1-h)*3;v<a||M(r,m?s+i-1-b:s+1,v,b,2,m?"#5b8fe0":"#d6dce6")}let f=Math.floor(o/250)%3;for(let h=0;h<3;h++)M(r,s+2+h*2,a+1,1,1,h===f?"#5b6b85":"#b8c2d2");break}case"docs":{M(r,s,a,i,l,"#e9edf2"),M(r,s+1,a,i-2,l,"#ffffff");let c=Math.floor(o/1500+d%7)%3;M(r,s+2,a+1,Math.max(1,Math.floor(i*.5)),1,"#2b2f3b");for(let u=0;u<l-3;u++){let f=u+c,h=a+3+u;f%4!==3&&M(r,s+2,h,Math.max(1,i-4-fe(d,f)%4),1,f%4===0?"#7d8796":"#b9c1cd")}break}case"tasks":{M(r,s,a,i,l,"#fffaf0");let c=Math.floor((l-1)/2),u=Math.floor(o/900+d%6)%(c+2);for(let f=0;f<c;f++){let h=a+1+f*2,p=f<u;M(r,s+1,h,1,1,p?"#3fae5c":"#b9c1cd"),M(r,s+3,h,Math.max(1,i-5-(d+f)%3),1,p?"#a8d8b3":"#8b95a5")}break}case"progress":{M(r,s,a,i,l,"#0b1210"),M(r,s,a+l-1,i,1,"#0f1916");let c=l<9;M(r,s+1,a+1,1,1,"#5cff7a"),M(r,s+3,a+1,Math.max(1,Math.min(i-5,4+fe(d,1)%Math.max(1,i-7))),1,"#3c8f57"),l>=13&&(M(r,s+3,a+3,Math.max(1,Math.min(i-5,3+fe(d,2)%Math.max(1,i-6))),1,"#2a5c3c"),M(r,s+3,a+5,Math.max(1,Math.min(i-5,2+fe(d,3)%Math.max(1,i-6))),1,"#2a5c3c"));let u=c?a+3:l>=13?a+l-7:a+3,f=c?1:2,h=Math.max(1,i-4);M(r,s+1,u,1,f,"#7d8ea0"),M(r,s+i-2,u,1,f,"#7d8ea0"),M(r,s+2,u,h,f,"#163322");let p=3400+d%5*300,m=(o+d%997*37)/p,b=ut(m),v=b<.85?Math.floor(b/.85*(h+1)):h,k=b>=.85;if(v>0){let x=k&&Math.floor(o/160)%2===0;M(r,s+2,u,v,f,x?"#b9ffca":"#3ccf63"),f>1&&M(r,s+2,u,v,1,x?"#e4ffe9":"#7cf09a"),k||M(r,s+1+v,u,1,f,"#d8ffe2")}let w=c?a+l-3:(l>=13,a+l-4);if(w+2<a+l){let x=[[1,0],[2,0],[2,1],[2,2],[1,2],[0,2],[0,1],[0,0]],A=Math.floor(o/110+d%8)%8;for(let S=0;S<8;S++){let I=(A-S+8)%8,O=I===0?"#9ff3ff":I===1?"#4fb8d6":I===2?"#2b6f86":"#173a45";M(r,s+1+x[S][0],w+x[S][1],1,1,O)}let C=Math.floor(o/420+d%3)%4;for(let S=0;S<C&&5+S*2<i-2;S++)M(r,s+5+S*2,w+2,1,1,"#3c8f57");Math.floor(o/500)%2===0&&s+11<s+i&&M(r,s+11,w+1,1,2,"#d6ffe0")}break}case"show":{let c=d%3;c===0?Nu(r,s,a,i,l,o,d):c===1?Gu(r,s,a,i,l,o,d):Vu(r,s,a,i,l,o,d);break}case"game":{d%2===0?$u(r,s,a,i,l,o,d):Ku(r,s,a,i,l,o,d);break}case"alert":{let c=Math.floor(o/380)%2===0;M(r,s,a,i,l,c?"#f2b33d":"#8a5a12");let u=s+Math.floor(i/2),f=a+Math.floor(l/2),h=c?"#3a2a08":"#f7d27a";M(r,u,f-2,1,3,h),M(r,u,f+2,1,1,h),l>=9&&(M(r,u-1,f-3,3,1,h),M(r,u,f-4,1,1,h));break}}}var Wu={G:["###","#..","#.#","#.#","###"],O:["###","#.#","#.#","#.#","###"],L:["#..","#..","#..","#..","###"],K:["#.#","##.","#..","##.","#.#"]};function zu(r,e,t,o,n){for(let s=0;s<e.length;s++){let a=Wu[e[s]];if(a)for(let i=0;i<a.length;i++){let l=a[i],d=0;for(;d<l.length;){if(l[d]!=="#"){d++;continue}let c=d;for(;c<l.length&&l[c]==="#";)c++;M(r,t+s*4+d,o+i,c-d,1,n),d=c}}}}function ka(r,e,t,o,n,s,a){let i=e.length*4-1,l=t+Math.floor((n-i)/2),d=o+Math.floor((s-5)/2);M(r,l-2,d-1,i+4,7,"rgba(12,16,28,0.78)"),zu(r,e,l,d,a)}var wr=7e3,xa=.8;function Ko(r,e){let t=Math.floor((r+e%997*13)/wr),o=ut((r+e%997*13)/wr);return{lance:t,progress:o,right:(fe(e,t)&1)===1,period:wr,goalAt:xa}}function Nu(r,e,t,o,n,s,a){let{lance:i,progress:l}=Ko(s,a);M(r,e,t,o,n,"#3f9a4a");for(let w=0;w*4<o;w+=2)M(r,e+w*4,t,4,n,"#48a855");let d=e+Math.floor(o/2),c=t+Math.floor(n/2);M(r,d,t,1,n,"#cfeccd"),n>=9&&(M(r,d-2,c-1,1,3,"#cfeccd"),M(r,d+2,c-1,1,3,"#cfeccd"),M(r,d-1,c-2,3,1,"#cfeccd"),M(r,d-1,c+2,3,1,"#cfeccd"));let u=Math.max(3,Math.floor(n/3));M(r,e,c-Math.floor(u/2),1,u,"#ffffff"),M(r,e+o-1,c-Math.floor(u/2),1,u,"#ffffff");let f=Ko(s,a).right,h=Math.min(1,l/.8),p=h*h*(3-2*h),m=Math.floor(o/2)-1,b=d+Math.round((f?1:-1)*m*p),v=Math.round(Math.sin(h*Math.PI*3+a%7)*Math.max(1,(n-6)/3)*(1-p)),k=c+v;for(let w=0;w<6;w++){let x=w<3,A=fe(a+w*31,7),C=d+(x?-1:1)*Math.floor(o/2*(.25+w%3*.22)),S=t+2+Math.floor((w%3+.5)*((n-4)/3)),I=.35+A%5*.08,O=Math.round(Math.sin(s/(420+A%300)+w)*1.2),E=Math.round(C+(b-C)*I)+O,z=Math.round(S+(k-S)*I*.6);M(r,E,z-1,1,2,x?"#e8454a":"#3d7ce0")}if(M(r,b,k+1,1,1,"rgba(10,40,10,0.45)"),M(r,b,k,1,1,"#ffffff"),o>=16&&n>=9){let w=[0,0];for(let x=i-i%4;x<i;x++)w[fe(a,x)&1]++;M(r,e+1,t+1,11,3,"rgba(12,16,28,0.8)"),M(r,e+2,t+2,1,1,"#e8454a");for(let x=0;x<w[0];x++)M(r,e+4+x,t+2,1,1,"#ffffff");M(r,e+9,t+2,1,1,"#3d7ce0");for(let x=0;x<w[1];x++)M(r,e+8-x-1,t+2,1,1,"#9fc4ff")}if(l>=xa){let x=Math.floor(s/180)%2===0?"#ffd84d":"#ffffff";M(r,e,t,o,1,x),M(r,e,t+n-1,o,1,x),M(r,e,t,1,n,x),M(r,e+o-1,t,1,n,x),o>=15&&n>=9&&ka(r,"GOL",e,t,o,n,x)}}function Vo(r,e,t,o,n,s,a,i,l){let d=6*o,c=7*o,u=e-Math.floor(d/2),f=t-Math.floor(c/2);a&&M(r,u-o,f,d+2*o,c+2*o,s),M(r,u,f+o,d,c-o,n),M(r,u+o,f+c,d-2*o,o,n),M(r,u,f-o,d,2*o,s),a||M(r,u,f+o,o,2*o,s);let h=i===0?o:0;M(r,u+o+h,f+3*o,o,o,"#2b2236"),M(r,u+4*o+h-o,f+3*o,o,o,"#2b2236"),l&&(M(r,u+o-(o>1?0:1)+h,f+4*o+(o>1?1:0),o,(o>1,1),"#f08a96"),M(r,u+4*o+h-o+(o>1?0:1),f+4*o+(o>1?1:0),o,1,"#f08a96")),M(r,u+2*o+h,f+5*o,Math.max(1,o+Math.floor(o/2)),Math.max(1,Math.floor(o/2)),"#b4475a")}function ju(r,e,t,o){M(r,e,t,1,1,o),M(r,e+2,t,1,1,o),M(r,e,t+1,3,1,o),M(r,e+1,t+2,1,1,o)}function Gu(r,e,t,o,n,s,a){let l=Math.floor((s+a%97*31)/2600)%4,d=["#c98a6a","#b77a62","#d6a27c","#8f6f9e"][a%4];M(r,e,t,o,n,d),M(r,e,t+n-Math.max(2,Math.floor(n/5)),o,Math.max(2,Math.floor(n/5)),W(d,"#2b2236",.35)),M(r,e+o-Math.floor(o/3),t+1,Math.floor(o/4),Math.floor(n/2),"#ffd59a"),M(r,e+o-Math.floor(o/3)+Math.floor(o/8),t+1,1,Math.floor(n/2),W(d,"#2b2236",.2));let c=n>=13?2:1,u={skin:"#f2c3a0",hair:"#5a2f24"},f={skin:"#c98f68",hair:"#2b2530"},h=t+Math.floor(n/2)+(c>1?1:0);if(l===0)Vo(r,e+Math.floor(o/2),h,c,u.skin,u.hair,!0,0,!0);else if(l===1)Vo(r,e+Math.floor(o/2),h,c,f.skin,f.hair,!1,1,!1);else{let p=o>=34?c:1;if(Vo(r,e+Math.floor(o*.3),h,p,u.skin,u.hair,!0,0,l===3),Vo(r,e+Math.floor(o*.7),h,p,f.skin,f.hair,!1,1,!1),l===3)for(let m=0;m<2;m++){let b=ut((s+m*700)/1400);ju(r,e+Math.floor(o/2)-1+(m?1:-1),t+n-3-Math.floor(b*(n-2)),m?"#ff7aa8":"#ff4f7e")}}}function Vu(r,e,t,o,n,s,a){M(r,e,t,o,n,"#7fd3ff"),M(r,e,t,o,Math.floor(n/3),"#9fe0ff");let i=Math.max(2,Math.floor(n/4));M(r,e,t+n-i,o,i,"#6cc04a"),M(r,e,t+n-i,o,1,"#8ee070"),M(r,e+o-4,t+1,3,3,"#ffd84d"),M(r,e+o-3,t+2,1,1,"#fff2a8");for(let m=0;m<2;m++){let b=e+o-1-Math.floor(ut(s/(9e3+m*4e3)+m*.5+a%5*.1)*(o+8)),v=t+1+m*3;M(r,b,v+1,5,2,"#ffffff"),M(r,b+1,v,3,1,"#ffffff")}let l=ut(s/5200+a%11*.09),d=t+n-i,c=Math.abs(Math.sin(s/260%Math.PI))*Math.max(2,n/3),u=e+Math.floor(l*(o+6))-3,f=d-4-Math.round(c);M(r,u,f,4,4,"#ff7ab8"),M(r,u+1,f+1,1,1,"#2b2236"),M(r,u+3,f+1,1,1,"#2b2236"),M(r,u+1,f+3,2,1,"#d84a8a");let h=u-7,p=d-3-Math.round(Math.abs(Math.sin((s/260+1.2)%Math.PI))*Math.max(1,n/4));M(r,h,p,3,3,"#ffd84d"),M(r,h+2,p+1,1,1,"#2b2236")}function $u(r,e,t,o,n,s,a){let i=Math.floor(n/2),l=["#e8454a","#3d7ce0"];for(let d=0;d<2;d++){let c=t+d*(n-i),u=d===0?i:n-i;M(r,e,c,o,u,"#6a7280"),M(r,e,c,o,1,"#4caf50"),M(r,e,c+u-1,o,1,"#4caf50");let f=.045+d*.006,h=Math.floor(s*f+a%13)%6,p=c+Math.floor(u/2);for(let w=-h;w<o;w+=6)M(r,e+w,p,3,1,"#f4f4f0");let m=Math.floor(s*f*.8+d*9)%(o+6);M(r,e+o-m,c,2,1,"#2e7d32");let b=Math.sin(s/2300+a%9+d*Math.PI),v=e+Math.floor(o*.3)+Math.round(b*Math.max(1,o/8)),k=p-1+(Math.floor(s/130+d)%2===0?0:u>=6?1:0);M(r,v,k,4,2,l[d]),M(r,v+2,k,1,1,"#cfe6ff"),M(r,v,k+2<=c+u-2?k+2:k+1,1,1,"#1d2029"),M(r,v+3,k+2<=c+u-2?k+2:k+1,1,1,"#1d2029")}M(r,e,t+i-(n%2===0?1:0),o,1,"#11141c")}function Ku(r,e,t,o,n,s,a){let l=s+a%991*17,d=Math.floor(l/9e3),c=ut(l/9e3);M(r,e,t,o,n,"#3b2a6b"),M(r,e,t+Math.floor(n/3),o,Math.floor(n/3),"#4b3784");let u=Math.max(2,Math.floor(n/4));M(r,e,t+n-u,o,u,"#7a4f2a"),M(r,e,t+n-u,o,1,"#a8723f");let f=fe(a,d)&1,h=Math.max(3,Math.floor(o/2)-2),p=Math.min(1,c/.82),m=A=>Math.max(0,1-p*(A===f?1:.55));for(let A=0;A<2;A++){let C=A===0?e+1:e+o-1-h;M(r,C,t+1,h,2,"#5a1d2a");let S=Math.round(h*m(A));S>0&&M(r,A===0?C:C+h-S,t+1,S,2,m(A)>.35?"#ffd84d":"#ff6b4a")}let b=t+n-u,v=Math.max(3,Math.round(o*(.18+.12*Math.abs(Math.sin(l/900))))),k=e+Math.floor(o/2),w=fe(a,Math.floor(l/300))%3,x=c>=.82;for(let A=0;A<2;A++){let C=A===0?1:-1,S=A===0?k-v-2:k+v,I=x&&A===f,O=A===0?"#e8454a":"#3d7ce0",E=!x&&w===1-A;if(I){M(r,S-1,b-2,4,2,O),M(r,A===0?S-3:S+3,b-2,2,2,"#f2c3a0");continue}let z=Math.floor(l/220+A)%2;M(r,S,b-7+z,2,2,E?"#ffffff":"#f2c3a0"),M(r,S,b-5+z,2,3,E?"#ffffff":O),M(r,S,b-2,1,2,"#2b2530"),M(r,S+1,b-2,1,2,"#2b2530");let V=!x&&w===A,ie=C>0?S+2:S-(V?3:1);M(r,ie,b-5+z,V?3:1,1,"#f2c3a0")}x&&Math.floor(l/200)%2===0&&o>=12&&n>=9&&ka(r,"KO",e,t,o,n,"#ffd84d")}function pa(r,e){let t=ut(r/(e*2))*e*2;return Math.floor(t<e?t:e*2-t)}var qu={pending:["#ffe27a","#ffd0a8"],in_progress:["#8fd0ff","#a9e0ff"],completed:["#9be59b","#b8efb0"]};function wa(r,e,t,o){let n=Math.round(e.x),s=Math.round(e.y),a=Math.round(e.w),i=Math.round(e.h);qo(n,s,a,i);let l=Math.floor(a/3),d=["#f2b33d","#3f7fd8","#3fae5c"];for(let h=0;h<3;h++)M(r,n+h*l+1,s,l-2,1,d[h]),h>0&&M(r,n+h*l-1,s+2,1,i-3,"#e1e6ec");let c=["pending","in_progress","completed"],u=l>=11?2:1,f=[0,0,0];for(let h of t){let p=c.indexOf(h.status);if(p<0)continue;let m=f[p]++,b=n+p*l+1+m%u*5,v=s+2+Math.floor(m/u)*4;if(v+3>s+i){m%u===0&&M(r,n+p*l+Math.floor(l/2)-1,s+i-1,3,1,"#9aa4b2");continue}let w=qu[h.status][m%2];M(r,b,v,4,3,w),M(r,b,v+2,4,1,W(w,"#7a6a4a",.25)),M(r,b+1,v+1,2,1,W(w,"#2b2f3b",.35)),h.status==="completed"&&M(r,b+3,v,1,1,"#2e8a46"),h.status==="in_progress"&&Math.floor(o/600+m)%2===0&&M(r,b,v,4,1,"#e8f6ff")}}var $o=[[0,"#0b1230","#1f2b57"],[4.6,"#0e1838","#28335f"],[5.6,"#38397a","#e48a6c"],[6.6,"#6ea6df","#f5c99c"],[8,"#79b8eb","#d2ebfa"],[16,"#70b0e8","#d8edf8"],[17.4,"#5f86c8","#f5b37c"],[18.4,"#4a4f96","#ef8a68"],[19.4,"#26295f","#7a4e86"],[20.4,"#111b42","#2b3565"],[24,"#0b1230","#1f2b57"]];function Uu(r){let e=(r%24+24)%24,t=0;for(;t<$o.length-2&&$o[t+1][0]<=e;)t++;let[o,n,s]=$o[t],[a,i,l]=$o[t+1],d=(e-o)/Math.max(.001,a-o),c=e<5||e>20?1:e<6.2?Math.max(0,(6.2-e)/1.2):e>19?Math.min(1,(e-19)/1.2):0,u=e>7&&e<17?1:e>=6&&e<=7?e-6:e>=17&&e<=18.5?(18.5-e)/1.5:0;return{top:W(n,i,d),bottom:W(s,l,d),night:c,day:u}}function Sa(r,e,t,o,n){let s=Math.round(e.x),a=Math.round(e.y),i=Math.round(e.w),l=Math.round(e.h);if(i<=0||l<=0)return;qo(s,a,i,l);let d=n>>>0,c=Uu(t);for(let b=0;b<l;b++)M(r,s,a+b,i,1,W(c.top,c.bottom,b/Math.max(1,l-1)));if(c.night>.3){for(let v=0;v<7;v++){let k=fe(d,v+101),w=s+k%i,x=a+(k>>>8)%Math.max(1,Math.floor(l*.55)),A=Math.floor(o/600+v)%5===0;M(r,w,x,1,1,A?"#8090c0":"#f2f4ff")}let b=s+Math.floor(i*.72);M(r,b,a+2,3,3,"#f4efd2"),M(r,b+2,a+2,1,1,c.top),M(r,b,a+4,1,1,"#d9d2ad")}let u=(t%24+24)%24;if(u>5.6&&u<19){let b=(u-5.6)/13.4,v=s+Math.floor(b*(i-3)),k=a+Math.floor((1-Math.sin(b*Math.PI))*(l*.55))+1,w=c.day<.7;M(r,v-1,k,5,3,w?"rgba(255,190,120,0.35)":"rgba(255,250,210,0.35)"),M(r,v,k,3,3,w?"#ffcf86":"#fff6c8")}if(c.night<.8){let b=c.day>.5?"rgba(255,255,255,0.9)":"rgba(255,214,190,0.75)";for(let v=0;v<2;v++){let k=fe(d,v+7),w=i+12,x=s-6+Math.floor(ut(o/1e3*(.35+v*.2)/w+k%100/100)*w),A=a+2+v*3+(k>>>4)%2,C=5+k%3;for(let S=0;S<C;S++){let I=x+S;I<s||I>=s+i||(M(r,I,A+1,1,1,b),S>0&&S<C-1&&M(r,I,A,1,1,b))}}}let f=W("#8ea8c6","#1a2138",Math.max(c.night,1-c.day)*.9),h=W("#b3c6dc","#262f4d",Math.max(c.night,1-c.day)*.9),p=s,m=0;for(;p<s+i;){let b=fe(d,m+300),v=3+b%4,k=3+(b>>>4)%Math.max(2,Math.floor(l*.42)),w=(b>>>9)%3===0,x=Math.min(v,s+i-p);if(M(r,p,a+l-k-(w?2:0),x,k+(w?2:0),w?h:f),c.night>.2)for(let A=a+l-k+1;A<a+l-1;A+=2)for(let C=p+1;C<p+x-1;C+=2)fe(d+C*31,A)%3===0&&M(r,C,A,1,1,Math.floor(o/3e3+C+A)%17===0?"#c99a40":"#f7d77a");else if(!w&&v>3)for(let A=a+l-k+1;A<a+l-1;A+=2)M(r,p+1,A,x-2,1,W(f,"#e6f0fa",.35));p+=v,m++}}function Ma(r,e,t){qo(Math.round(e.x),Math.round(e.y),Math.round(e.w),Math.round(e.h));let o=e.x+e.w/2,n=e.y+e.h/2,s=t.getSeconds(),a=t.getMinutes()+s/60,i=t.getHours()%12+a/60,l=(c,u,f)=>{let h=c-Math.PI/2,p=Math.ceil(u*2),m=-999,b=-999;for(let v=1;v<=p;v++){let k=u*v/p,w=Math.floor(o+Math.cos(h)*k),x=Math.floor(n+Math.sin(h)*k);w===m&&x===b||(M(r,w,x,1,1,f),m=w,b=x)}},d=Math.min(e.w,e.h);l(i/12*Math.PI*2,d*.26,"#2b2f3b"),l(a/60*Math.PI*2,d*.4,"#3a3f4b"),l(s/60*Math.PI*2,d*.38,"rgba(224,90,90,0.85)"),M(r,Math.floor(o),Math.floor(n),1,1,"#e05a5a")}function G(r,e,t,o=4,n=3){let s=new re(r*16+o*2,t+e*16+n);return s.ox=o,s.oy=t,{buf:s,ax:o+r*16/2,ay:t+e*16}}function Ae(r,e=2){let t=36,o=new re(r*16+e*2,t+2);return o.ox=e,o.oy=t,{buf:o,ax:e+r*16/2,ay:t}}function ke(r,e,t,o,n){return{x:e+r.buf.ox,y:t+r.buf.oy,w:o,h:n}}function Sr(r){let e=r.buf.bounds();if(!e)return r;let t=r.buf.crop(e.x,e.y,e.w,e.h),o;if(r.rects){o={};for(let[n,s]of Object.entries(r.rects))o[n]={x:s.x-e.x,y:s.y-e.y,w:s.w,h:s.h}}return{buf:t,ax:r.ax-e.x,ay:r.ay-e.y,rects:o}}var D={oak:_("#d9b88e",.06),oakDark:_("#b88c5e",.06),white:_("#e9e8e4",.045),walnut:_("#7a5a45",.065),steel:_("#b9c0ca",.06),steelDark:_("#6d7583",.07),graphite:_("#474d5c",.065),plastic:_("#e4e6ea",.045),stone:_("#e8e6e1",.04),terracotta:_("#c9714a",.07),ceramic:_("#eeebe4",.05),leaf:_("#4c9a55",.08),leafDark:_("#2f7044",.07),cardboard:_("#c99a5e",.06),blueFabric:_("#4f78b8",.07),orange:_("#ec8a3c",.07)},$e=["#3f7fd8","#ec8a3c","#4cae6a","#e05a5a","#f2c14e","#8d66cf","#36b0b0","#e47aa8"],Yu="#22324f";function de(r,e=0){return J((r*2654435761^e*40503^1540483477)>>>0)}function se(r,e){return e[Math.floor(r()*e.length)%e.length]}function oe(r,e,t,o,n,s){r.rect(e,t,o,n,s.lt),n>2&&r.hline(e,e+o-1,t,s.base),r.hline(e,e+o-1,t+n-1,s.hi)}function ce(r,e,t,o,n,s){r.rect(e,t,o,n,s.base),r.hline(e,e+o-1,t+n-1,s.dk),r.vline(e+o-1,t,t+n-1,s.dk),n>1&&r.hline(e,e+o-1,t,s.base)}function Ot(r,e,t,o,n,s,a,i=!1){let l=de(a,7);if(i){for(let d=e+2;d<e+o-1;d+=3+Math.floor(l()*2)){let c=t+Math.floor(l()*n),u=2+Math.floor(l()*(n-1));for(let f=c;f<Math.min(t+n,c+u);f++)r.set(d,f,s.base)}return}for(let d=t+1;d<t+n-1;d+=2+Math.floor(l()*2)){let c=e+Math.floor(l()*o),u=3+Math.floor(l()*(o/2));for(let f=c;f<Math.min(e+o,c+u);f++)r.set(f,d,s.base)}}function $(r,e,t,o,n,s=.2){let a=`rgba(28,32,52,${s})`,i=`rgba(28,32,52,${s*.55})`;for(let l=t;l<t+n;l++)for(let d=e;d<e+o;d++){if((d===e||d===e+o-1)&&(l===t||l===t+n-1))continue;let u=d===e||d===e+o-1||l===t+n-1;r.under(d,l,u?i:a)}}function Bt(r,e,t,o,n,s){for(let a=t;a<t+n;a++)for(let i=e;i<e+o;i++)r.under(i,a,s)}function Uo(r,e,t,o,n,s={}){let a=s.alpha??.42;if(r.rect(e,t,o,n,`rgba(168,212,238,${a})`),s.streaks===!1)return;let i=s.period??9;for(let l=-n+(s.offset??0);l<o;l+=i)for(let d=0;d<n;d++){let c=e+l+(n-1-d),u=t+d;c>=e&&c<e+o&&r.set(c,u,"rgba(255,255,255,0.42)"),c+1>=e&&c+1<e+o&&r.set(c+1,u,"rgba(255,255,255,0.22)")}r.hline(e,e+o-1,t,"rgba(255,255,255,0.35)")}var Et="rgba(60,40,40,0.2)",Lt="rgba(40,46,70,0.3)";function Le(r,e,t,o){r.hline(e+1,e+3,t+3,Et),r.hline(e,e+2,t,"#f4f2ee"),r.set(e+1,t,"#6b4226"),r.rect(e,t+1,3,2,o),r.set(e,t+1,P(o,.12)),r.set(e+2,t+2,P(o,-.12)),r.set(e+3,t+1,P(o,-.08)),r.set(e+3,t+2,P(o,-.15))}function nt(r,e,t,o=6,n=4,s="light"){let a=s==="onLight";r.hline(e+1,e+o,t+n,a?Lt:Et),a&&r.vline(e+o,t,t+n-1,Lt),r.rect(e+1,t-1,o,n,a?"#c4bfb2":"#dedad0"),r.rect(e,t,o,n,a?"#fbfaf6":"#f8f7f3"),r.hline(e,e+o-1,t+n-1,a?"#b9b3a6":"#d6d2c8"),a&&r.vline(e+o-1,t,t+n-1,"#cfcabd");for(let i=1;i<n-1;i++)r.hline(e+1,e+1+Math.max(1,o-3-i%2),t+i,a?"#93a0b4":"#b9c2d0")}function At(r,e,t,o=10,n="light"){let s=n==="dark"?{base:"#3d4250",key:"#5a6070",edge:"#2a2e38",sh:Et}:n==="onLight"?{base:"#b9c0cc",key:"#e4e8ee",edge:"#7d8696",sh:Lt}:{base:"#d9dce2",key:"#f4f5f7",edge:"#a9aeb8",sh:Et};r.hline(e+1,e+o,t+3,s.sh),r.rect(e,t,o,3,s.base);for(let a=0;a<o-1;a+=2)r.set(e+1+a,t,s.key),r.set(e+a,t+1,s.key);r.hline(e,e+o-1,t+2,s.edge),n==="onLight"&&(r.vline(e,t,t+2,"#a3abb8"),r.vline(e+o-1,t,t+2,s.edge))}function Dt(r,e,t,o="light"){let n=o==="onLight",s=o==="dark";r.hline(e+1,e+2,t+2,n?Lt:Et),n&&r.set(e+2,t+1,Lt),r.rect(e,t,2,2,s?"#3d4250":n?"#c3c9d3":"#eceef1"),r.set(e+1,t+1,s?"#2a2e38":n?"#7d8696":"#b4b9c2"),n&&r.set(e,t,"#e4e8ee")}function rt(r,e,t,o=16,n=11){let s="#2c313d";r.hline(e+3,e+o-2,t+n+3,Et),r.rect(e,t,o,n,s),r.hline(e,e+o-1,t,"#3e4554"),r.vline(e,t,t+n-1,"#363c4a"),r.hline(e,e+o-1,t+n-1,"#232732");let a=e+1,i=t+1,l=o-2,d=n-2;r.rect(a,i,l,d,Yu),r.rect(a,i,l,1,"#2a3d5f");for(let u=0;u<d;u++)r.set(a+l-3-u,i+u,"#2f4569");r.set(e+o-2,t+n-1,"#5fd07a");let c=e+Math.floor(o/2)-1;return r.rect(c,t+n,2,2,"#4a5060"),r.rect(c-2,t+n+2,6,1,"#5b6272"),r.set(c-2,t+n+2,"#6b7282"),{x:a,y:i,w:l,h:d}}function io(r,e,t,o){let{x:n,y:s,w:a,h:i}=e,l=de(o,41);if(t==="sheet"){r.rect(n,s,a,i,"#b4c0d2"),r.hline(n,n+a-1,s,"#5f86c4"),r.vline(n,s+1,s+i-1,"#9aa8bd");for(let c=s+2;c<s+i;c+=2)r.hline(n+1,n+a-1,c,"#a2afc3");for(let c=n+4;c<n+a;c+=4)r.vline(c,s+1,s+i-1,"#a2afc3");for(let c=0;c<3;c++){let u=n+1+4*Math.floor(l()*Math.max(1,Math.floor((a-1)/4))),f=s+1+2*Math.floor(l()*Math.max(1,Math.floor((i-1)/2)));r.rect(u,f,Math.min(3,n+a-u),1,se(l,["#6fa784","#d29b58","#7d9ad0"]))}return}if(t==="chart"){r.rect(n,s,a,i,"#22304a"),r.hline(n+1,n+Math.max(1,Math.floor(a/2)),s+1,"#6d7f9e");let c=s+i-1;r.hline(n,n+a-1,c,"#3d4f70");let u=["#4a86c8","#4fae7a","#d09a4a"];for(let f=n+1,h=0;f<n+a-1;f+=2,h++){let p=Math.max(1,Math.min(i-3,1+Math.floor(l()*(i-3))+Math.floor(h/2)));r.vline(f,c-p,c-1,u[h%u.length])}return}let d=["#a0628e","#4f8fa6","#a8a35f","#4f9c68","#8a72b0","#b08156"];r.rect(n,s,a,i,"#232a3d"),r.vline(n,s,s+i-1,"#2c3449");for(let c=s+1;c<s+i;c+=2){let u=n+2+Math.floor(l()*3),f=1+Math.floor(l()*3);for(let h=0;h<f&&u<n+a-1;h++){let p=Math.min(1+Math.floor(l()*4),n+a-1-u);r.hline(u,u+p-1,c,se(l,d)),u+=p+1}}}function Ft(r,e,t,o=16,n=10,s="light"){let a=s==="mid"?{hi:"#b4bcc8",lt:"#a3abb8",base:"#8f98a6",dk:"#747d8c",line:"#454c5a",stand:"#6b7383",foot:"#596170"}:{hi:"#e6eaf0",lt:"#d8dee6",base:"#c9d0da",dk:"#aab3c0",line:"#5b6577",stand:"#9aa3b0",foot:"#7d8696"},i=e+Math.floor(o/2);r.hline(e+2,e+o-1,t+n+3,Lt),r.rect(i-4,t+n+1,8,2,a.foot),r.hline(i-4,i+3,t+n+1,a.stand),r.set(i-4,t+n+2,a.line),r.set(i+3,t+n+2,a.line),r.rect(i-1,t+n-1,2,3,a.stand),r.vline(i,t+n-1,t+n+1,a.dk),r.rect(e,t,o,n,a.base),r.hline(e+1,e+o-2,t+1,a.lt),r.vline(e+1,t+1,t+n-2,a.lt),r.vline(e+o-2,t+1,t+n-2,a.dk),r.hline(e+1,e+o-2,t+n-2,a.dk),r.hline(e,e+o-1,t,a.hi),r.vline(e,t+1,t+n-1,a.line),r.vline(e+o-1,t+1,t+n-1,a.line),r.hline(e,e+o-1,t+n-1,a.line),r.set(e,t,a.lt),r.set(e+o-1,t,a.dk);for(let l=e+3;l<=e+o-4;l+=2)r.set(l,t+2,a.dk);r.rect(i-3,t+4,6,Math.max(2,n-6),a.lt),r.hline(i-3,i+2,t+4,a.hi),r.hline(i-3,i+2,t+4+Math.max(2,n-6)-1,a.dk),r.vline(i+2,t+5,t+4+Math.max(2,n-6)-1,a.dk),r.set(i-1,t+5,s==="mid"?"#cfd5de":"#f6f8fb"),r.set(i,t+5,s==="mid"?"#cfd5de":"#f6f8fb"),r.vline(i+2,t+n,t+n+2,a.line)}function Aa(r,e,t){r.set(e,t-2,"#e05a5a"),r.set(e+1,t-3,"#3f7fd8"),r.set(e+2,t-2,"#f2c14e"),r.rect(e,t-1,3,3,"#5b6272"),r.set(e,t-1,"#7a8292")}function ft(r,e,t){r.rect(e,t,4,3,"#e3e1db"),r.set(e+3,t+1,"#c2bfb7"),r.set(e+3,t+2,"#c2bfb7"),r.set(e+1,t-1,"#6fbf6a"),r.set(e+2,t-1,"#4c9a55"),r.set(e,t-2,"#6fbf6a"),r.set(e+3,t-2,"#4c9a55"),r.set(e+1,t-3,"#8fd68a"),r.set(e+2,t-2,"#3e8a4c")}function Mr(r,e,t){r.rect(e,t,4,4,"#3a3f4b"),r.rect(e+1,t+1,2,2,"#8fc8f0"),r.set(e+1,t+2,"#6fbf6a")}function Ht(r,e,t,o,n,s){r.rect(e,t,o,n,s),r.vline(e,t,t+n-1,P(s,.1)),r.vline(e+o-1,t,t+n-1,P(s,-.12)),n>4&&r.hline(e,e+o-1,t+1,P(s,.22)),n>6&&o>1&&r.hline(e,e+o-1,t+n-3,P(s,.22))}function Re(r,e,t,o,n,s,a){let i=de(a,3);r.ellipse(e,t+.5,o,n,s.dd);let l=[],d=Math.max(1.6,Math.min(o,n)*.55);for(let c=-n+d*.6;c<=n-d*.4;c+=d*1.05)for(let u=-o+d*.6;u<=o-d*.4;u+=d*1.15){let f=u+(i()-.5)*d*.7,h=c+(i()-.5)*d*.6;(f/o)**2+(h/n)**2>.82||l.push([e+f,t+h,d*(.85+i()*.35)])}l.sort((c,u)=>c[1]-u[1]);for(let[c,u,f]of l){let h=(u-t)/n,p=(e-c)/o,m=h>.35?s.dk:h>-.2||p<-.4?s.base:s.lt;for(let b=Math.floor(u-f);b<=Math.ceil(u+f);b++)for(let v=Math.floor(c-f);v<=Math.ceil(c+f);v++){let k=(v+.5-c)/f,w=(b+.5-u)/(f*.9),x=k*k+w*w;if(x>1)continue;let A=m;x>.4&&k+w*1.3<-.75?A=m===s.lt?s.hi:m===s.base?s.lt:s.base:x>.5&&k*.4+w>.7&&(A=m===s.lt?s.base:s.dd),r.set(v,b,A)}}}function Ar(r,e,t,o,n,s,a,i="monstera"){let l=Math.hypot(o-e,n-t),d=(o-e)/l,c=(n-t)/l,u=-c,f=d,h=Math.ceil(l*3),p=v=>s/2*Math.sin(Math.PI*Math.pow(Math.min(1,v),.7)),m=(v,k)=>{for(let w=0;w<=h;w++){let x=w/h,A=p(x)+v;for(let C=-A;C<=A;C+=.4)r.set(Math.round(e+d*l*x+u*C),Math.round(t+c*l*x+f*C),k(C))}v>0&&r.set(Math.round(o+d*v),Math.round(n+c*v),a.dd)};if(m(.9,()=>a.dd),m(0,v=>u*v+f*v<0?a.lt:a.base),r.line(Math.round(e),Math.round(t),Math.round(e+d*l*.92),Math.round(t+c*l*.92),a.dk),r.set(Math.round(e+d*l*.3+u*-p(.3)*.5),Math.round(t+c*l*.3+f*-p(.3)*.5),a.hi),i==="none")return;let b=i==="monstera"?[[.42,1],[.6,-1],[.76,1]]:Array.from({length:Math.floor(l/1.2)},(v,k)=>[.18+k*1.2/l,k%2?1:-1]).filter(([v])=>v<.95);for(let[v,k]of b){let w=p(v);for(let x=w*.35;x<=w+.5;x+=.4){let A=Math.round(e+d*l*(v+.04)+u*x*k),C=Math.round(t+c*l*(v+.04)+f*x*k);i==="pinnate"?r.clear(A,C):r.set(A,C,a.dd)}}}function Yo(r,e,t,o,n,s,a,i){let l=Math.hypot(o-e,n-t),d=Math.ceil(l*2),c=-(n-t)/l,u=(o-e)/l;for(let f=0;f<=d;f++){let h=f/d,p=s*Math.sin(Math.PI*Math.min(1,h*1.15))*.5,m=e+(o-e)*h,b=t+(n-t)*h;for(let v=-p;v<=p;v+=.5)r.set(Math.round(m+c*v),Math.round(b+u*v),v<0===i?a.lt:a.base)}r.line(e,t,Math.round(e+(o-e)*.85),Math.round(t+(n-t)*.85),a.dk)}function Oe(r,e,t,o,n,s=D.terracotta){r.rect(e,t,o,2,s.lt),r.hline(e,e+o-1,t,s.hi),r.hline(e+1,e+o-2,t+1,P(s.dd,-.1));for(let a=2;a<n;a++){let i=a>=n-2?1:0;r.hline(e+i,e+o-1-i,t+a,s.base),r.set(e+i,t+a,s.lt),r.set(e+o-1-i,t+a,s.dk),a===n-1&&r.hline(e+i,e+o-1-i,t+a,s.dk)}}var ht=_("#d8b98f",.06),Xo=_("#eceae5",.04);function Zo(r,e=16){for(let t=-r.oy;t<r.h-r.oy;t++)r.clear(-1,t),r.clear(e,t)}function Qo(r,e){if(ce(r,0,5,16,11,ht),r.vline(0,5,15,ht.lt),r.vline(15,5,13,ht.dd),r.rect(1,14,14,2,"#5a4a3c"),r.hline(1,14,14,"#43372d"),e==="drawers"){for(let t of[8,11])r.hline(1,14,t,ht.dd),r.hline(1,14,t+1,ht.lt);for(let t of[6,9,12])r.rect(6,t,4,1,"#8b939f")}else e==="doors"?(r.vline(7,6,13,ht.dd),r.vline(8,6,13,ht.lt),r.rect(5,8,1,3,"#8b939f"),r.rect(10,8,1,3,"#8b939f")):(r.rect(12,8,1,3,"#8b939f"),r.hline(1,14,6,ht.lt));oe(r,0,-3,16,7,Xo),r.hline(0,15,4,Xo.dk),r.hline(0,15,3,Xo.hi);for(let[t,o]of[[3,-1],[11,1],[7,0]])r.set(t,o,Xo.base)}function Ia(r){let e=G(1,1,6);return Qo(e.buf,r==="drawers"?"drawers":"plain"),e.buf.outline(),Zo(e.buf),$(e.buf,0,14,16,3,.2),{base:e}}function Pa(){let r=G(1,1,10),e=r.buf;return Qo(e,"doors"),e.rect(3,-1,10,4,"#aeb6c2"),e.rect(4,0,8,3,"#7d8592"),e.hline(4,11,0,"#5d6573"),e.set(8,2,"#3d4350"),e.hline(3,12,-1,"#d3d8df"),e.rect(7,-6,2,5,"#c3cad4"),e.hline(7,10,-7,"#e3e7ec"),e.set(10,-6,"#c3cad4"),e.set(9,-7,"#ffffff"),e.rect(5,-3,1,2,"#c3cad4"),e.outline(),Zo(e),$(e,0,14,16,3,.2),{base:r}}function _a(r){let e=G(1,1,18),t=e.buf;Qo(t,"drawers");let o=r>=1,n=_("#3a3f4b",.06),s=_("#c3cad4",.06);if(oe(t,2,-15,12,3,s),t.rect(2,-12,12,13,n.base),t.vline(2,-12,0,n.lt),t.vline(13,-12,0,n.dd),t.rect(3,-11,10,2,"#22262f"),t.set(4,-10,o?"#5fd07a":"#3b4a3f"),t.set(6,-10,o?"#f2c14e":"#4a4535"),t.rect(9,-11,3,2,o?"#7fd0ff":"#2a3a52"),t.rect(5,-7,6,2,s.base),t.hline(5,10,-7,s.hi),t.rect(7,-5,2,1,s.dk),t.rect(4,0,8,1,s.dk),t.hline(4,11,-1,s.base),t.rect(6,-3,4,3,"#f4f2ee"),t.set(10,-2,"#d6d2c8"),t.hline(6,9,-3,o?"#6b4226":"#f4f2ee"),o&&(t.vline(7,-4,-3,"#7a4a2a"),t.set(8,-4,"#9a6a3e")),t.rect(10,-18,3,3,"rgba(120,80,50,0.9)"),t.hline(10,12,-18,"rgba(240,240,240,0.8)"),t.outline(),Zo(t),$(t,0,14,16,3,.2),o)for(let[a,i,l]of[[12,-17,.55],[13,-18,.45],[12,-19,.35]])t.set(a,i,`rgba(255,255,255,${l})`);return{base:e}}function Ea(){let r=G(1,1,12),e=r.buf;Qo(e,"plain");let t=_("#e8eaee",.05);return oe(e,1,-11,14,3,t),ce(e,1,-8,14,9,t),e.rect(2,-7,9,6,"#2a303c"),e.hline(2,10,-7,"#3d4656"),e.line(4,-7,8,-2,"rgba(255,255,255,0.12)"),e.rect(12,-7,2,2,"#1f2a1f"),e.set(12,-7,"#7be08a"),e.set(13,-7,"#7be08a"),e.set(12,-4,"#9aa2ae"),e.set(13,-4,"#9aa2ae"),e.set(12,-3,"#9aa2ae"),e.set(13,-3,"#9aa2ae"),e.outline(),Zo(e),$(e,0,14,16,3,.2),{base:r}}function La(){let r=G(1,1,24),e=r.buf,t=_("#dfe3e9",.05);return oe(e,0,-23,16,3,t),ce(e,0,-20,16,34,t),e.vline(0,-20,13,t.hi),e.rect(1,14,14,2,"#4a505c"),e.hline(0,15,-9,t.dd),e.hline(0,15,-8,t.lt),e.rect(12,-17,2,6,"#9aa2ae"),e.vline(12,-17,-12,"#c3cad4"),e.rect(12,-5,2,9,"#9aa2ae"),e.vline(12,-5,3,"#c3cad4"),e.rect(3,-4,4,5,"#fbf4c0"),e.hline(4,6,-2,"#c9b77a"),e.hline(4,5,0,"#c9b77a"),e.set(5,-5,"#e05a5a"),e.set(8,4,"#3f7fd8"),e.set(4,6,"#4cae6a"),e.set(3,-15,"#f2c14e"),e.rect(6,-16,3,3,"#e47aa8"),e.outline(),$(e,0,13,16,4,.24),{base:r}}function Oa(){let r=G(1,1,24),e=r.buf,t=_("#c94a52",.07);oe(e,0,-23,16,3,t),ce(e,0,-20,16,36,t),e.vline(0,-20,15,t.lt);let o=2,n=-18,s=9,a=22;e.rect(o,n,s,a,"#fff7e0");let i=de(7,61),l=["#e05a5a","#f2c14e","#3f7fd8","#4cae6a","#ec8a3c","#8d66cf","#e47aa8"];for(let d=0;d<5;d++){let c=n+1+d*4;for(let u=0;u<3;u++){let f=se(i,l);e.rect(o+1+u*3,c,2,3,f),e.set(o+1+u*3,c,P(f,.2))}e.hline(o,o+s-1,c+3,"#c9b98a")}Uo(e,o,n,s,a,{alpha:.18}),e.rect(12,-16,3,12,"#2f333d"),e.rect(13,-15,1,2,"#7fd0ff");for(let d=0;d<4;d++)e.set(13,-11+d*2,"#d9dde3");return e.rect(12,-2,3,2,"#22262f"),e.rect(2,7,9,4,"#22262f"),e.hline(2,10,7,"#3a3f4b"),e.outline(),$(e,0,13,16,4,.26),r.rects={glow:ke(r,o,n,s,a)},{base:r}}function Ba(){let r=G(1,1,4),e=r.buf;e.ellipse(8,14.5,3.5,1.3,"#3a3f4b"),e.rect(7,7,2,7,"#4a505c"),e.vline(7,7,13,"#6b7282");let t=_("#f2efe8",.05);return e.ellipse(8,5.5,7,3.5,t.dk),e.ellipse(8,4.8,7,3.2,t.lt),e.set(4,3,t.hi),e.set(5,3,t.hi),e.rect(7,2,2,2,"#8fc8f0"),e.set(7,1,"#4cae6a"),e.set(8,0,"#f26d8a"),e.set(8,1,"#4cae6a"),e.outline(),$(e,3,13,10,3,.22),{base:r}}var Ke=_("#e0a84a",.07);function Da(r){let e=r??"down",t=G(1,1,10),o=t.buf,n="#3a3f4b";for(let l of[4,11])o.vline(l,9,15,n);for(let l of[5,10])o.vline(l,9,13,"#5a6070");let s=()=>{o.rect(3,5,10,4,Ke.lt),o.hline(3,12,5,Ke.hi),o.hline(3,12,8,Ke.dk),o.hline(3,12,9,Ke.dd)},a=(l,d,c,u,f)=>{o.rect(l,d,c,u,f.base),o.hline(l,l+c-1,d,f.hi),o.vline(l,d,d+u-1,f.lt),o.vline(l+c-1,d,d+u-1,f.dk)};if(e==="down"){for(let l of[4,11])o.vline(l,-3,5,n);return a(3,-6,10,5,Ke),s(),o.outline(),$(o,2,13,12,3,.2),{base:t}}if(e==="up"){s(),o.outline();let l=G(1,1,10),d=l.buf;for(let c of[4,11])d.vline(c,6,10,n);return d.rect(3,3,10,5,Ke.base),d.hline(3,12,3,Ke.hi),d.hline(3,12,7,Ke.dk),d.vline(12,3,7,Ke.dk),d.outline(),{base:t,front:l}}s();let i=e==="left"?11:3;return o.vline(i+1,0,8,n),a(i,-6,2,12,Ke),o.outline(),{base:t}}var j=_("#5b7fbd",.07),Be=_("#ee8d3e",.07);function Ra(r,e,t){r.rect(e,t,6,5,Be.base),r.hline(e+1,e+4,t,Be.hi),r.vline(e,t+1,t+3,Be.lt),r.vline(e+5,t+1,t+4,Be.dk),r.hline(e+1,e+5,t+4,Be.dk),r.set(e+2,t+2,Be.dk)}function lo(r,e,t,o,n,s,a=1){r.rect(e,t,o,n,s.base),r.rect(e,t,o,a,s.lt),r.hline(e+1,e+o-2,t,s.hi),r.hline(e,e+o-1,t+n-1,s.dk),r.vline(e+o-1,t+1,t+n-1,s.dk),r.vline(e,t+1,t+n-2,s.lt),r.set(e,t,s.base),r.set(e+o-1,t,s.dk),r.set(e,t+n-1,s.dk)}function pt(r,e,t,o,n){r.rect(e,t+2,o,n-t-2,j.base),r.rect(e,t,o,3,j.lt),r.hline(e+1,e+o-2,t,j.hi),r.hline(e,e+o-1,t+3,j.dk),r.vline(e,t+3,n,j.lt),r.vline(e+o-1,t+1,n,j.dk),r.hline(e,e+o-1,n,j.dd),r.clear(e,t),r.clear(e+o-1,t)}function Jo(r,e,t){for(let o of e)r.rect(o,t,2,2,"#5a4232"),r.set(o,t,"#7a5a42")}function Fa(r){let e=r==="up",t=G(3,1,14),o=t.buf;if(!e){o.rect(5,-11,38,13,j.dk),o.hline(6,41,-11,j.base);for(let a=0;a<3;a++)lo(o,6+a*12,-10,12,11,j,2);o.hline(6,41,1,j.dd);for(let a=0;a<3;a++)lo(o,6+a*12,2,12,7,_(j.lt,.06),4);return o.rect(5,9,38,5,j.dk),o.hline(5,42,9,j.base),o.hline(5,42,13,j.dd),Jo(o,[7,39],14),pt(o,0,-5,6,13),pt(o,42,-5,6,13),Jo(o,[1,45],14),Ra(o,7,-5),Ra(o,35,-5),o.outline(),$(o,-1,13,50,4,.24),{base:t}}Ha(o,5,42),Ca(o,8,-3),Ca(o,34,-3),pt(o,0,-7,6,13),pt(o,42,-7,6,13),o.outline(),$(o,-1,13,50,4,.24);let n=G(3,1,14),s=n.buf;return Wa(s,0,47),za(s,[2,23,44],14),s.outline(),{base:t,front:n}}function Ha(r,e,t){let o=_(j.lt,.06);r.rect(e,-3,t-e+1,5,o.base),r.hline(e,t,-3,j.base),r.hline(e,t,-2,o.lt)}function Ca(r,e,t){r.rect(e,t,6,4,Be.base),r.hline(e+1,e+4,t,Be.hi),r.vline(e,t+1,t+3,Be.lt),r.vline(e+5,t+1,t+3,Be.dk),r.set(e,t,Be.lt),r.set(e+5,t,Be.dk)}function Wa(r,e,t){let o=j.dk,n=j.dd;r.hline(e+3,t-3,1,j.lt),r.hline(e+1,t-1,2,j.base),r.hline(e+4,e+9,2,j.lt),r.hline(e,t,3,j.base),r.set(e+2,1,j.base),r.set(t-2,1,j.base),r.hline(e,t,4,n),r.rect(e,5,t-e+1,7,o),r.hline(e,t,5,W(o,j.base,.45)),r.hline(e,t,6,W(o,j.base,.2)),r.vline(e,4,12,j.base),r.vline(t,3,12,n),r.hline(e,t,12,n),r.hline(e,t,13,P(n,-.05))}function za(r,e,t){for(let o of e)r.rect(o,t,2,2,"#3b2d24"),r.set(o,t,"#54402f")}function Na(r){let e=r??"down",t=G(1,1,14),o=t.buf;if(e==="down"||e==="up"){if(e==="down")return o.rect(3,-10,10,12,j.dk),lo(o,3,-9,10,10,j,2),lo(o,3,2,10,7,_(j.lt,.06),4),o.rect(3,9,10,5,j.dk),o.hline(3,12,9,j.base),pt(o,0,-4,4,13),pt(o,12,-4,4,13),Jo(o,[1,13],14),o.outline(),$(o,-1,13,18,4,.24),{base:t};Ha(o,3,12),pt(o,0,-6,4,13),pt(o,12,-6,4,13),o.outline(),$(o,-1,13,18,4,.24);let a=G(1,1,14),i=a.buf;return Wa(i,0,15),za(i,[1,13],14),i.outline(),{base:t,front:a}}let s=e==="left"?11:0;return lo(o,1,2,14,8,_(j.lt,.06),5),o.rect(1,9,14,5,j.dk),o.hline(1,14,9,j.base),o.rect(s,-10,5,24,j.base),o.rect(s,-10,5,2,j.lt),o.hline(s+1,s+3,-10,j.hi),o.vline(s,-8,13,j.lt),o.vline(s+4,-8,13,j.dk),o.clear(s,-10),o.clear(s+4,-10),o.hline(s,s+4,13,j.dd),Jo(o,[1,13],14),o.outline(),$(o,-1,13,18,4,.24),{base:t}}function ja(r){let e=G(2,1,6),t=e.buf,o=_("#5d4637",.06);for(let n of[2,28])t.rect(n,9,2,5,o.dd);oe(t,1,1,30,8,o),Ot(t,2,2,28,6,o,r),t.hline(1,30,9,o.base),t.hline(1,30,10,o.dk),t.ellipse(11,4,4,2,"#f4f2ee"),t.ellipse(11,4.6,3,1.3,"#d6d2c8");for(let[n,s,a]of[[9,2,"#ee8d3e"],[11,2,"#e05a5a"],[13,3,"#ee8d3e"],[10,3,"#7cc45a"]])t.rect(n,s,2,2,a),t.set(n,s,P(a,.2));return t.rect(19,3,8,5,"#3f7fd8"),t.rect(20,2,7,5,"#f4f2ee"),t.rect(21,3,4,2,"#e05a5a"),t.hline(21,25,6,"#b9c2d0"),r%2&&Le(t,4,4,"#f2c14e"),t.outline(),$(t,0,12,32,4,.22),{base:e}}function Ga(){let r=G(3,2,8),e=r.buf,t=_("#2f72b8",.07);for(let o of[4,42])e.rect(o,22,2,9,"#3a3f4b"),e.vline(o,22,30,"#5a6070");e.rect(22,22,4,7,"#3a3f4b"),e.rect(0,-4,48,25,t.lt),e.hline(0,47,20,t.dk),e.hline(0,47,21,t.dd),e.rect(0,22,48,1,"#2a2e38"),e.hline(0,47,-4,"#f4f6f8"),e.hline(0,47,19,"#f4f6f8"),e.vline(0,-4,19,"#f4f6f8"),e.vline(47,-4,19,"#f4f6f8"),e.hline(1,46,7,"rgba(244,246,248,0.8)");for(let o=-8;o<=18;o++)e.set(23,o,o%2?"rgba(240,244,248,0.55)":"rgba(40,46,60,0.45)"),e.set(24,o,"rgba(40,46,60,0.35)");return e.hline(22,25,-9,"#3a3f4b"),e.hline(22,25,19,"#3a3f4b"),e.vline(22,-9,15,"#f4f6f8"),e.outline(),$(e,0,27,48,5,.22),{base:r}}var Ta={red:"#d65454",blue:"#4f78c8",yellow:"#e8b83f",green:"#4fae6a"};function Va(r){let e=_(Ta[r??"red"]??Ta.red,.08),t=G(1,1,6),o=t.buf;return o.ellipse(8,9,7.5,6,e.dk),o.ellipse(7.6,8,7,5.5,e.base),o.ellipse(7.2,6.5,5,3.5,e.lt),o.ellipse(8,7.5,3.5,2,e.base),o.set(4,4,e.hi),o.set(5,3,e.hi),o.set(6,3,e.hi),o.hline(4,12,14,e.dd),o.outline(),$(o,0,12,16,4,.24),{base:t}}function $a(){let r=G(1,1,24),e=r.buf,t=_("#5b3f9a",.07);ce(e,1,-20,14,36,t),e.vline(1,-20,15,t.lt),e.rect(1,-22,14,4,"#f2c14e"),e.hline(1,14,-22,"#fff2b0");for(let n of[3,5,8,10,12])e.set(n,-20,"#e05a5a");e.rect(2,-17,12,9,"#1a1f2e");let o={x:3,y:-16,w:10,h:7};e.rect(o.x,o.y,o.w,o.h,"#14213d"),e.rect(5,-13,2,2,"#7be08a"),e.rect(9,-15,2,1,"#ff79c6"),e.set(8,-11,"#f2c14e"),e.rect(1,-7,14,4,t.hi),e.hline(1,14,-4,t.dk),e.rect(4,-7,2,2,"#e05a5a"),e.set(4,-7,"#ff9a9a"),e.vline(5,-5,-4,"#2a2e38");for(let[n,s]of[[9,"#3f7fd8"],[11,"#f2c14e"],[13,"#4cae6a"]])e.set(n,-6,s);return e.rect(5,2,6,6,t.dd),e.set(6,4,"#f2a03d"),e.set(9,4,"#f2a03d"),e.line(2,13,6,9,"#e47aa8"),e.line(3,13,7,9,"#36b0b0"),e.outline(),$(e,0,13,16,4,.26),r.rects={screen:ke(r,o.x,o.y,o.w,o.h)},{base:r}}function Ka(r){let e=r>=1,t=_("#a9c4cf",.06),o=_("#c3cad4",.06),n=G(2,2,26,3,4),s=n.buf,a=_("#f6f6f3",.045);s.rect(11,-7,10,6,a.base),s.hline(11,20,-7,a.hi),s.hline(11,20,-2,a.dk),s.rect(14,-6,4,1,"#c9ced6"),s.ellipse(16,3,5.5,4,a.dk),s.ellipse(16,2.5,5,3.6,a.lt),s.ellipse(16,3,3,2.2,"#cfd8e0"),s.ellipse(16,3.2,2,1.4,"#a9c9de"),s.rect(3,2,3,3,"#ffffff"),s.set(5,4,"#d9dde3"),s.vline(3,2,4,"#9aa2ae");for(let d of[0,29])s.rect(d,-22,3,34,t.base),s.vline(d,-22,11,t.lt),s.vline(d+2,-22,11,t.dk),s.hline(d,d+2,-22,o.hi);s.outline(),Bt(s,2,0,28,12,"rgba(30,34,52,0.12)");let i=G(2,2,26,3,4),l=i.buf;l.rect(0,10,32,20,t.base),l.rect(0,9,32,2,o.lt),l.hline(0,31,9,o.hi),l.vline(0,11,29,t.lt),l.vline(31,11,29,t.dk),l.hline(0,31,29,t.dk);for(let d of[1,30])l.rect(d,30,1,2,"#9aa2ae");return e?(l.rect(7,12,18,17,t.lt),l.vline(7,12,28,t.dk),l.vline(24,12,28,t.dd),l.hline(7,24,12,t.hi),l.rect(21,18,2,3,"#5a6070"),l.rect(21,15,2,2,"#e05a5a")):(l.rect(19,12,6,17,"#3a4250"),l.rect(20,13,4,15,"#5a6577"),l.rect(7,12,12,17,t.lt),l.vline(7,12,28,t.dk),l.vline(18,12,28,t.dk),l.hline(7,18,12,t.hi),l.rect(16,18,2,3,"#5a6070"),l.rect(21,15,2,2,"#5fd07a")),l.outline(),{base:n,front:i}}function qa(){let r=G(1,1,10),e=r.buf,t=_("#e9e8e4",.05);return ce(e,1,4,14,12,t),e.vline(7,5,14,t.dd),e.vline(8,5,14,t.lt),e.rect(5,8,1,3,"#9aa2ae"),e.rect(10,8,1,3,"#9aa2ae"),oe(e,0,-3,16,7,_("#d7dbe1",.04)),e.ellipse(8,.5,5,2.6,"#f8f8f6"),e.ellipse(8,.8,4,1.8,"#dfe5ea"),e.set(8,1,"#7d8592"),e.rect(7,-5,2,3,"#c3cad4"),e.set(7,-5,"#ffffff"),e.hline(7,9,-6,"#d3d8df"),e.rect(12,-4,2,3,"#f2c14e"),e.set(12,-5,"#5a6070"),e.outline(),$(e,0,14,16,3,.2),{base:r}}function Ua(r){let e=G(3,1,16),t=e.buf,o=D.oak,n=_("#efede8",.04);return oe(t,1,-10,46,6,D.white),Ft(t,8,-15,13,7),Oe(t,38,-13,5,4,D.ceramic),Re(t,40.5,-16,3.5,3,D.leaf,r+1),ce(t,0,-2,48,18,o),Ot(t,1,-1,46,14,o,r,!0),t.rect(0,5,48,3,"#3f7fd8"),t.hline(0,47,5,"#6aa0ec"),t.hline(0,47,7,"#2d62b3"),t.rect(0,14,48,2,o.dd),oe(t,-1,-6,50,5,n),t.hline(-1,48,-2,n.dk),t.rect(30,-6,4,2,"#d9a42e"),t.set(31,-7,"#f2c14e"),t.set(32,-7,"#f2c14e"),nt(t,4,-5,7,3),t.line(14,-4,18,-5,"#3a3f4b"),t.outline(),$(t,-1,13,50,4,.24),{base:e}}function Ya(){let r=G(2,1,10),e=r.buf,t=D.oak,o="#3a3f4b";for(let n of[2,29])e.vline(n,-6,15,o),e.vline(n+1,8,15,"#5a6070");e.hline(2,30,13,o);for(let n of[-6,-3])e.rect(1,n,30,2,t.base),e.hline(1,30,n,t.lt);for(let n of[2,5])e.rect(0,n,32,3,t.lt),e.hline(0,31,n,t.hi),e.hline(0,31,n+2,t.dk);return e.rect(0,8,32,1,t.dd),e.outline(),$(e,0,13,32,3,.22),{base:r}}function Ja(r){switch(r){case"white":return{top:D.white,edge:_("#d7d6d1",.05),legs:D.steel,ped:_("#dcdbd6",.05)};case"dark":return{top:D.walnut,edge:_("#5f4535",.06),legs:D.graphite,ped:_("#5a4334",.06)};default:return{top:D.oak,edge:D.oakDark,legs:_("#e9e8e4",.05),ped:_("#e6e4de",.05)}}}var Rr=["#e2604f","#3f7fd8","#f2c14e","#4cae6a","#f4f2ee","#8d66cf"];function Za(r){Bt(r,3,8,26,7,"rgba(30,34,52,0.2)"),$(r,-1,13,34,4,.2)}function Qa(r,e,t,o){let n=r.buf;o&&(ce(n,1,8,30,6,e.ped),n.hline(1,30,8,e.ped.dk),n.hline(2,29,11,e.ped.lt));for(let s of[0,29])n.rect(s,8,3,8,e.legs.base),n.vline(s,8,15,e.legs.lt),n.vline(s+2,8,15,e.legs.dk),n.hline(s,s+2,15,e.legs.dd);o||(ce(n,19,8,10,8,e.ped),n.hline(19,28,11,e.ped.dk),n.hline(19,28,12,e.ped.lt),n.hline(22,25,9,e.ped.dd),n.hline(22,25,13,e.ped.dd)),oe(n,0,-6,32,12,e.top),Ot(n,1,-5,30,10,e.top,t),n.hline(0,31,6,e.edge.base),n.hline(0,31,7,e.edge.dk),n.set(0,6,e.edge.lt)}function Ju(r,e,t){let o=r.buf,n=de(e,11),s=e%6,a=se(n,Rr),i,l;switch(s){case 1:{i=rt(o,2,-17,16,11),l=rt(o,18,-16,13,10),io(o,l,"sheet",e),At(o,6,-1,11,t),Dt(o,20,0,t),Le(o,26,-2,a);break}case 2:{i=rt(o,5,-17,16,11),o.rect(22,-9,9,6,"#3a404d"),o.hline(22,30,-9,"#4d5464"),l={x:23,y:-8,w:7,h:4},io(o,l,"ide",e),o.rect(21,-3,11,2,"#c9ced6"),o.hline(21,31,-2,"#9aa1ad"),o.hline(22,31,-1,t==="onLight"?"rgba(40,46,70,0.3)":"rgba(60,40,40,0.2)"),At(o,8,-1,10,t),ft(o,1,-3);break}case 3:{i=rt(o,8,-17,16,11),o.rect(22,-15,2,2,"#f7d154"),o.rect(9,-15,2,2,"#ff9fb2"),At(o,11,-1,10,t),Dt(o,23,0,t),Mr(o,2,-5),nt(o,24,-4,6,4,t),Le(o,3,0,a);break}case 4:{i=rt(o,4,-17,15,11),l=rt(o,19,-17,12,10),io(o,l,"chart",e),At(o,7,-1,11,t),Dt(o,21,0,t),nt(o,1,-2,5,4,t);break}case 5:{i=rt(o,8,-17,16,11),At(o,11,-1,10,t),Dt(o,23,0,t),o.hline(2,6,-4,"#3a3f4b"),o.set(1,-3,"#3a3f4b"),o.set(7,-3,"#3a3f4b"),o.rect(1,-2,2,2,"#e2604f"),o.rect(6,-2,2,2,"#e2604f"),Le(o,26,-3,a),Aa(o,28,2);break}default:{i=rt(o,8,-17,16,11),At(o,11,-1,10,t),Dt(o,23,0,t),Le(o,3,-2,a),nt(o,25,-4,6,4,t),ft(o,26,2);break}}return{screen:i,screen2:l}}function ei(r){return r==="white"?"onLight":"light"}function ti(r,e){let t=G(2,1,20),o=Ja(r);Qa(t,o,e,!1);let n=Ju(t,e,ei(r));return t.buf.outline(),Za(t.buf),t.rects={screen:ke(t,n.screen.x,n.screen.y,n.screen.w,n.screen.h)},n.screen2&&(t.rects.screen2=ke(t,n.screen2.x,n.screen2.y,n.screen2.w,n.screen2.h)),{base:t}}function oi(r,e){let t=G(2,1,12),o=Ja(r),n=t.buf;Qa(t,o,e,!0);let s=de(e,12),a=e%4,i=se(s,Rr),l=ei(r),d=r==="dark"?"mid":"light";return a===1?(Ft(n,2,-7,15,10,d),Ft(n,17,-6,13,9,d)):(Ft(n,8,-7,16,10,d),a===2?ft(n,26,0):nt(n,25,-1,6,4,l),a===3?Mr(n,2,-3):Le(n,2,0,i)),n.outline(),Za(n),{base:t}}var Xa={black:"#41465a",blue:"#3f62a3",red:"#b44a4a",green:"#3f8a62",gray:"#8b929e"};function ni(r){return _(Xa[r??"black"]??Xa.black,.07)}function ri(r){let e="#565d6b",t="#23262e";r.hline(3,12,13,e),r.hline(5,10,14,e),r.set(3,13,"#6c7382");for(let[o,n]of[[2,14],[13,14],[4,15],[11,15]])r.set(o,n,t),r.set(o+(o<8?1:-1),n,t);r.rect(7,9,2,4,"#a3aab6"),r.vline(8,9,12,"#7d8592")}function si(r){let e=ni(r),t=G(1,1,6),o=t.buf;ri(o),o.rect(2,4,12,6,e.lt),o.hline(3,12,4,e.hi),o.hline(2,13,8,e.base),o.hline(2,13,9,e.dk),o.set(2,4,e.base),o.set(13,4,e.base),o.outline(),$(o,1,13,14,3,.22);let n=G(1,1,6),s=n.buf;return s.rect(4,7,8,6,e.base),s.hline(5,10,6,e.lt),s.hline(4,11,7,e.lt),s.set(5,7,e.hi),s.set(6,7,e.hi),s.vline(4,8,11,e.lt),s.vline(11,7,12,e.dk),s.hline(5,10,9,e.dk),s.hline(5,10,10,e.dk),s.hline(4,11,12,e.dd),s.rect(7,13,2,1,"#4a505c"),s.outline(),{base:t,front:n}}function ai(r){let e=ni(r),t=G(1,1,10),o=t.buf;ri(o),o.rect(3,-6,10,10,e.base),o.hline(4,11,-7,e.lt),o.rect(4,-5,8,7,e.lt),o.hline(5,10,-5,e.hi),o.vline(12,-6,3,e.dk),o.hline(3,12,3,e.dd),o.rect(7,4,2,2,"#4a505c"),o.rect(2,5,12,5,e.lt),o.hline(3,12,5,e.hi),o.hline(2,13,9,e.dk),o.hline(2,13,10,e.dd);for(let n of[1,13])o.rect(n,3,2,5,"#3a3f4b"),o.set(n,3,"#5a6070");return o.outline(),$(o,1,13,14,3,.22),{base:t}}function ii(r){let e=G(2,1,22),t=e.buf,o=D.oak,n=de(r,21);oe(t,0,-21,32,3,o),t.rect(0,-18,32,34,o.dk),t.rect(2,-17,28,31,P(o.dd,-.12)),t.vline(0,-18,15,o.lt),t.vline(1,-18,15,o.base),t.vline(30,-18,15,o.base),t.vline(31,-18,15,o.dd);let s=[-8,3,15];for(let a of s)t.hline(1,30,a,o.lt),t.hline(1,30,a+1,o.dk);return t.hline(0,31,15,o.dd),s.forEach((a,i)=>{let l=a-1,d=3;for(;d<29;){let c=n();if(c<.12&&d<25)Oe(t,d,l-3,4,4,D.ceramic),Re(t,d+2,l-5,2.5,2,D.leaf,r+d+i*7),d+=5;else if(c<.2&&d<24){let u=se(n,["#e9e4d6","#c9a46e","#9fb6cf"]);t.rect(d,l-4,5,5,u),t.hline(d,d+4,l-4,P(u,.1)),t.rect(d+1,l-2,3,1,P(u,-.2)),d+=6}else if(c<.26&&d<26)t.rect(d+1,l-4,3,2,"#f2c14e"),t.set(d,l-4,"#d9a42e"),t.set(d+4,l-4,"#d9a42e"),t.set(d+2,l-2,"#d9a42e"),t.rect(d+1,l-1,3,2,"#6b4a32"),d+=6;else{let u=2+Math.floor(n()*4);for(let f=0;f<u&&d<29;f++){let h=1+Math.floor(n()*2),p=6+Math.floor(n()*4);Ht(t,d,l-p+1,h,p,se(n,$e)),d+=h}n()<.3&&d<26?(t.line(d,l,d+3,l-6,se(n,$e),1),t.line(d+1,l,d+4,l-6,se(n,$e),1),d+=5):d+=1}}}),t.outline(),$(t,-1,13,34,4,.22),{base:e}}function li(r){let e=G(1,1,22),t=e.buf,o=_("#ecebe6",.05),n=de(r,23);oe(t,0,-21,16,3,o),t.rect(0,-18,16,34,o.dk),t.rect(1,-17,14,31,"#7d8592"),t.vline(0,-18,15,o.lt),t.vline(15,-18,15,o.dd);let s=[-8,3,15];for(let l of s)t.hline(1,14,l,o.lt),t.hline(1,14,l+1,o.dk);let a=[-17,-6,5],i=["#3f7fd8","#ec8a3c","#4cae6a","#3f7fd8","#ec8a3c","#e05a5a","#f2c14e"];return a.forEach((l,d)=>{let c=s[d]-1,u=c-l+1;if(d===2&&n()<.6){t.rect(2,c-6,6,7,D.cardboard.base),t.hline(2,7,c-6,D.cardboard.lt),t.rect(3,c-4,4,2,"#f4efe2"),t.rect(8,c-5,6,6,D.cardboard.dk),t.hline(8,13,c-5,D.cardboard.base),t.rect(9,c-3,4,2,"#f4efe2");return}let f=2;for(;f<14;){let h=se(n,i),p=Math.min(u-1,8+Math.floor(n()*2));t.rect(f,c-p+1,2,p,h),t.vline(f,c-p+1,c,P(h,.1)),t.set(f,c-p+3,"#f4f2ee"),t.set(f+1,c-p+3,"#f4f2ee"),t.set(f+1,c-1,P(h,-.2)),f+=2,n()<.12&&(f+=1)}}),t.outline(),$(t,0,13,16,4,.22),{base:e}}function di(){let r=G(1,1,8),e=r.buf,t=_("#c3c9d2",.06);oe(e,1,-7,14,4,t),ce(e,1,-3,14,19,t);for(let o of[3,9])e.hline(1,14,o,t.dd),e.hline(1,14,o+1,t.lt);for(let o of[-1,5,11])e.rect(6,o,4,1,"#7d8592"),e.rect(6,o+1,4,1,"#eef1f5"),e.set(5,o+1,"#9aa2ae");return e.set(2,-3,t.hi),ft(e,9,-9),e.outline(),$(e,0,13,16,4,.22),{base:r}}function ci(){let r=G(1,1,14),e=r.buf,t=_("#dfe2e7",.05),o=_("#7b8391",.06);ce(e,0,2,16,14,t);for(let n of[6,10])e.hline(1,14,n,t.dd),e.rect(6,n+1,4,1,o.base);return oe(e,0,-11,16,6,t),e.rect(1,-10,14,3,"#f4f5f7"),e.hline(1,14,-8,"#c9ced6"),ce(e,0,-5,16,7,t),e.rect(10,-10,5,3,o.base),e.rect(11,-9,3,1,"#7fd0ff"),e.set(14,-8,"#5fd07a"),e.rect(2,-4,9,2,"#3d4350"),e.rect(3,-5,7,2,"#fbfbf8"),e.hline(3,9,-3,"#e3e1da"),e.set(13,-2,"#5fd07a"),e.outline(),$(e,-1,13,18,4,.22),{base:r}}function ui(){let r=G(1,1,2),e=r.buf,t=_("#8a96a8",.07);for(let o=7;o<=15;o++){let n=o>13?1:0;e.hline(4+n,11-n,o,t.base),e.set(4+n,o,t.lt),e.set(11-n,o,t.dk)}return e.hline(5,10,15,t.dk),e.ellipse(8,6.5,4.5,2,t.lt),e.ellipse(8,6.6,3.5,1.3,"#3b4150"),e.rect(6,5,3,2,"#f4f2ee"),e.set(8,5,"#d8d4ca"),e.set(9,6,"#f7d154"),e.outline(),$(e,3,14,10,2,.22),{base:r}}function fi(r,e){let t=G(1,1,10),o=t.buf,n=r??"fern";if(n==="succulent"){Oe(o,4,9,8,7,D.ceramic),o.rect(5,9,6,1,"#5b4636");let s=_("#7fbf9f",.08);[[3,8,6,5],[13,8,10,5],[5,5,7,3],[11,5,9,3],[8,3,8,6],[4,7,8,6],[12,7,8,6]].forEach(([i,l,d,c],u)=>Yo(o,d,c+2,i,l,3,u<2?_(s.dk,.08):s,!0)),o.set(8,5,s.hi),o.set(7,6,s.lt)}else if(n==="flower"){Oe(o,4,9,8,7,D.terracotta),o.rect(5,9,6,1,"#5b4636");let s=D.leaf;for(let[i,l]of[[2,6],[14,5],[5,2],[11,2],[8,4]])Yo(o,8,9,i,l,3,s,i<8);let a=se(de(e,5),["#f26d8a","#f2c14e","#ffffff","#b07ae8"]);for(let[i,l]of[[4,1],[10,0],[7,3],[12,4],[3,5]])o.set(i,l,a),o.set(i+1,l,P(a,.12)),o.set(i,l+1,P(a,-.12)),o.set(i+1,l+1,"#f7d154")}else{Oe(o,4,9,8,7,D.terracotta),o.rect(5,9,6,1,"#5b4636");let s=D.leaf;[[0,7,0],[16,7,0],[2,1,1],[14,1,0],[5,-3,1],[11,-3,1],[8,-5,1],[-1,11,0],[17,11,0]].forEach(([i,l,d])=>Yo(o,8,9,i,l,2.6,d?s:_(s.dk,.07),i<8)),o.set(8,-5,s.hi)}return o.outline(),$(o,3,14,10,2,.24),{base:t}}function hi(r,e){let t=G(1,1,24,6),o=t.buf,n=r??"ficus";if(n==="bonsai"){let s=D.walnut;oe(o,1,7,14,3,s),ce(o,1,10,14,3,s);for(let l of[2,12])o.rect(l,13,2,3,s.dd);let a=_("#4f6a8f",.07);o.rect(3,4,10,1,a.lt),o.rect(3,5,10,2,a.base),o.hline(4,11,4,"#5b4636"),o.vline(12,5,6,a.dk),o.hline(4,11,6,a.dk);let i=_("#7a5a40",.08);o.line(7,4,6,0,i.base,2),o.line(6,0,9,-4,i.base,2),o.line(9,-4,8,-8,i.base,1),o.line(8,-3,4,-5,i.base,1),o.line(9,-5,12,-6,i.base,1),o.set(6,3,i.dk),o.set(9,4,i.lt),o.set(5,4,i.lt),Re(o,4,-6.5,3.6,2.2,D.leafDark,e+3),Re(o,12.5,-7.5,3.2,2,D.leafDark,e+4),Re(o,8.5,-10.5,4,2.4,D.leaf,e+5)}else if(n==="palm"){Oe(o,3,6,10,10,D.ceramic),o.rect(4,6,8,1,"#5b4636");let s=D.leaf,a=_(D.leaf.dk,.07);for(let l of[6,8,10])o.line(8,6,l,-4,"#86a04f",1);let i=[[7,-3,-2,-20,a],[9,-3,17,-19,a],[7,-2,-5,-8,s],[9,-2,21,-8,s],[8,-3,8,-23,s]];for(let[l,d,c,u,f]of i)Ar(o,l,d,c,u,6,f,"pinnate")}else if(n==="monstera"){Oe(o,3,6,10,10,D.terracotta),o.rect(4,6,8,1,"#5b4636");let s=_("#43995a",.08),a=_("#2f7a45",.08),i=[[7,-7,1,-17,9,a],[9,-7,16,-16,9,a],[8,-6,9,-21,9,s],[6,1,-3,-6,9,s],[10,1,19,-5,9,s],[8,3,6,-5,7,a]];for(let[l,d]of i)o.line(8,6,l,d,"#2f6b3d");for(let[l,d,c,u,f,h]of i)Ar(o,l,d,c,u,f,h,"monstera")}else{Oe(o,3,6,10,10,D.ceramic),o.rect(4,6,8,1,"#5b4636");let s="#7a5a3c";o.line(8,6,8,-4,s,1),o.line(7,6,7,0,"#8e6b48",1),o.line(8,-1,5,-5,s,1),o.line(8,-3,11,-6,s,1),Re(o,8,-10,7,5.5,D.leafDark,e+7),Re(o,6,-13,4.6,3.6,D.leaf,e+8),Re(o,11.5,-9,3.8,3.2,D.leaf,e+9),Re(o,4,-7,3.2,2.6,D.leaf,e+10)}return o.outline(),$(o,2,14,12,3,.24),{base:t}}function pi(r){let e=r??"h",t=G(1,1,22,2),o=t.buf,n=_("#f1f1ee",.045),s=_("#c3cad4",.06);if(e==="v"){["#aab2be","#fbfbf9","#f0f0ec","#dce9f3","rgba(130,190,230,0.75)","#e1e1dc","#d0d0cb","#9aa2ae"].forEach((i,l)=>o.vline(4+l,-16,15,i));for(let i=-16;i<16;i+=7)o.set(8,i,"rgba(255,255,255,0.8)");return Bt(o,12,-16,2,32,"rgba(30,34,52,0.12)"),{base:t}}if(e==="end")return oe(o,4,3,8,4,n),ce(o,4,7,8,9,n),o.hline(4,11,13,W(n.dk,"#9aa2ae",.5)),o.rect(6,-18,4,22,s.base),o.vline(6,-18,3,s.hi),o.vline(9,-18,3,s.dk),o.hline(6,9,-18,s.hi),o.outline(),$(o,3,13,10,4,.2),{base:t};o.rect(0,-14,16,20,"#000000"),o.rect(0,-17,16,3,s.lt),o.hline(0,15,-17,s.hi),o.hline(0,15,-15,s.dk),oe(o,0,6,16,3,n),ce(o,0,9,16,7,n),o.hline(0,15,14,W(n.dk,"#9aa2ae",.5)),o.outline(),o.clearRect(0,-14,16,20),o.rect(0,-14,16,20,"rgba(172,214,238,0.34)"),o.rect(0,-14,16,3,"rgba(255,255,255,0.22)");for(let a=0;a<20;a++){let i=13-Math.floor(a*.6);o.set(i,-14+a,"rgba(255,255,255,0.3)"),o.set(i-2,-14+a,"rgba(255,255,255,0.14)")}o.vline(0,-14,5,"rgba(195,202,212,0.85)"),o.hline(0,15,5,"rgba(120,150,175,0.35)");for(let a=0;a<o.h;a++)o.clear(-1,a-o.oy),o.clear(16,a-o.oy);return $(o,0,14,16,3,.16),{base:t}}function mi(r){let e=G(3,2,10),t=e.buf,o=D.white,n=de(r,31);for(let a of[2,43])t.rect(a,21,3,11,D.steel.base),t.vline(a,21,31,D.steel.lt),t.vline(a+2,21,31,D.steel.dk);oe(t,0,-4,48,24,o),t.hline(0,47,20,o.base),t.hline(0,47,21,o.dk),t.rect(4,2,40,10,D.oak.lt),t.hline(4,43,2,D.oak.base),t.hline(4,43,11,D.oak.hi),Ot(t,4,3,40,8,D.oak,r),t.rect(21,5,6,3,"#3a404d"),t.rect(22,5,4,1,"#5a6070"),t.set(24,6,"#5fd07a");let s=(a,i,l)=>{l==="down"?(t.rect(a,i,9,5,"#3a404d"),t.hline(a,a+8,i,"#4d5464"),io(t,{x:a+1,y:i+1,w:7,h:3},a<20?"ide":"sheet",r+a),t.rect(a-1,i+5,11,2,"#c9ced6"),t.hline(a-1,a+9,i+6,"#9aa1ad")):(t.rect(a-1,i,11,2,"#c9ced6"),t.rect(a,i+2,9,4,"#aeb5c0"),t.hline(a,a+8,i+2,"#d6dbe2"),t.set(a+4,i+4,"#eef1f5"))};return s(6,-3,"down"),s(32,13,"up"),r%2===0?s(34,-3,"down"):nt(t,34,-1,7,5),nt(t,8,14,6,4),Le(t,18,14,se(n,Rr)),t.rect(29,-1,2,3,"rgba(190,225,245,0.9)"),t.set(29,-1,"#ffffff"),t.rect(16,-2,2,3,"rgba(190,225,245,0.9)"),t.set(16,-2,"#ffffff"),t.outline(),$(t,-1,28,50,5,.22),Bt(t,4,22,40,8,"rgba(30,34,52,0.16)"),{base:e}}function bi(){let r=G(1,1,2),e=r.buf;e.ellipse(8,14.5,4,1.4,"#5b6272"),e.rect(7,8,2,6,"#9aa1ad"),e.vline(8,8,13,"#737b89"),e.hline(5,10,11,"#9aa1ad");let t=_("#3f7fd8",.07);return e.ellipse(8,6,5.5,3,t.dk),e.ellipse(8,5.4,5.5,2.6,t.lt),e.set(5,4,t.hi),e.set(6,4,t.hi),e.outline(),$(e,3,13,10,3,.22),{base:r}}function gi(){let r=G(1,1,26),e=r.buf;e.ellipse(8,14,4,1.5,"#3a3f4b"),e.hline(6,9,13,"#5a6070"),e.vline(8,-17,13,"#4a505c"),e.vline(7,-17,13,"#6b7282");let t=_("#f3e6c8",.05);for(let o=0;o<7;o++){let n=3+Math.floor(o/2);e.hline(8-n,7+n,-24+o,o===0?t.hi:t.lt),e.set(8-n,-24+o,t.hi),e.set(7+n,-24+o,t.dk)}return e.hline(3,12,-17,t.dk),e.hline(5,10,-16,"#fff6d8"),e.outline(),$(e,3,13,10,3,.22),r.rects={glow:ke(r,4,-20,8,6)},{base:r}}function yi(){let r=G(1,1,20),e=r.buf,t=_("#eceef1",.05);oe(e,3,-5,10,3,t),ce(e,3,-2,10,18,t),e.vline(3,-2,15,t.hi),e.rect(5,1,2,2,"#4a86d8"),e.rect(9,1,2,2,"#e05a5a"),e.set(5,1,"#8ab8f0"),e.set(9,1,"#f08a8a"),e.rect(4,5,8,2,"#c3c9d2"),e.hline(5,10,5,"#9aa2ae"),e.rect(4,8,8,7,t.base),e.hline(4,11,8,t.dk),e.rect(10,11,1,2,"#9aa2ae");let o="rgba(92,170,240,0.78)";e.rect(5,-6,6,1,"#5b8fd0");for(let n=-17;n<=-7;n++){let s=n<-15?1:0;e.hline(4+s,11-s,n,o)}return e.rect(6,-19,4,2,"#3f74c0"),e.vline(5,-15,-8,"rgba(255,255,255,0.65)"),e.vline(6,-14,-9,"rgba(255,255,255,0.3)"),e.hline(5,10,-12,"rgba(60,120,200,0.6)"),e.vline(10,-15,-8,"rgba(40,90,170,0.55)"),e.rect(13,-1,2,6,"#f4f6f8"),e.set(14,-1,"#c9ced6"),e.outline(),$(e,1,13,14,4,.22),{base:r}}function mt(r,e,t,o,n){for(let s=t+1;s<=t+n;s++)r.under(e+o,s,"rgba(30,34,52,0.16)");for(let s=e+1;s<=e+o;s++)r.under(s,t+n,"rgba(30,34,52,0.16)")}function vi(){let r=Ae(3),e=r.buf,t=_("#c3cad4",.06),o=2,n=-27,s=44,a=19;e.rect(o,n,s,a,t.base),e.hline(o,o+s-1,n,t.hi),e.vline(o,n,n+a-1,t.lt),e.vline(o+s-1,n,n+a-1,t.dk),e.hline(o,o+s-1,n+a-1,t.dk),e.rect(o+1,n+1,s-2,a-2,"#fbfcfd"),e.line(o+30,n+1,o+24,n+a-2,"rgba(210,225,240,0.5)"),e.line(o+33,n+1,o+27,n+a-2,"rgba(210,225,240,0.35)"),e.rect(o+3,n+a,s-6,2,t.base),e.hline(o+3,o+s-4,n+a,t.lt);for(let[i,l]of[[0,"#e05a5a"],[3,"#3f7fd8"],[6,"#2b2f3b"],[9,"#4cae6a"]])e.rect(o+8+i,n+a-1,2,1,l);return e.rect(o+s-14,n+a-2,5,2,"#3a3f4b"),e.hline(o+s-14,o+s-10,n+a-2,"#f2efe6"),e.outline(),mt(e,o-1,n-1,s+2,a+3),r.rects={board:ke(r,o+2,n+2,s-4,a-4)},{base:r}}function ki(){let r=Ae(2),e=r.buf,t=_("#f4f4f1",.05),o=2,n=-27,s=28,a=19;e.rect(o,n,s,2,t.lt),e.rect(o,n+a-2,s,2,t.base),e.rect(o,n,2,a,t.lt),e.rect(o+s-2,n,2,a,t.base),e.hline(o,o+s-1,n,t.hi),e.vline(o+s-1,n,n+a-1,t.dk),e.rect(o+13,n+2,2,a-4,t.base),e.vline(o+14,n+2,n+a-3,t.dk),e.hline(o+2,o+s-3,n+2,"rgba(40,50,70,0.25)");let i=o+2,l=n+2,d=s-4,c=a-4;for(let u of[3,16])e.line(i+u+6,l,i+u,l+c-1,"rgba(255,255,255,0.28)"),e.line(i+u+7,l,i+u+1,l+c-1,"rgba(255,255,255,0.16)");return e.rect(o-1,n+a,s+2,2,t.lt),e.hline(o-1,o+s,n+a,t.hi),e.hline(o-1,o+s,n+a+1,t.dk),e.outline(),mt(e,o-1,n,s+2,a+3),r.rects={glass:ke(r,i,l,d,c)},{base:r}}function xi(){let r=Ae(1),e=r.buf,t=8,o=-21.5;e.ellipse(t,o,6.5,6.5,"#3a3f4b"),e.ellipse(t,o,5.5,5.5,"#fbfbf8"),e.ellipse(t-1,o-1,3,3,"#ffffff");for(let[n,s]of[[0,-5],[5,0],[0,4],[-5,0]])e.set(Math.floor(t+n),Math.floor(o+s),"#5a6070");return e.outline(),mt(e,1,-29,14,14),r.rects={face:ke(r,3,-27,10,10)},{base:r}}function wi(r){let e=Ae(1),t=e.buf,o=2,n=-28,s=12,a=16;t.rect(o,n,s,a,"#2f3440");let i=o+1,l=n+1,d=s-2,c=a-2;switch(r??"code"){case"coffee":{t.rect(i,l,d,c,"#f2d7b0"),t.rect(i,l+c-4,d,4,"#c98a52"),Le(t,i+3,l+5,"#e2604f"),t.set(i+4,l+3,"#ffffff"),t.set(i+5,l+2,"#ffffff"),t.set(i+4,l+1,"#ffffff"),t.hline(i+2,i+7,l+c-2,"#f4efe2");break}case"rocket":{t.rect(i,l,d,c,"#24325a");for(let[u,f]of[[1,2],[8,1],[6,5],[2,9],[9,8]])t.set(i+u,l+f,"#f7e7a1");t.rect(i+4,l+3,2,6,"#f4f2ee"),t.set(i+4,l+2,"#e05a5a"),t.set(i+5,l+2,"#e05a5a"),t.set(i+4,l+5,"#5bc0de"),t.set(i+3,l+8,"#e05a5a"),t.set(i+6,l+8,"#e05a5a"),t.rect(i+4,l+9,2,2,"#f2a03d"),t.set(i+4,l+11,"#f7d154"),t.hline(i,i+d-1,l+c-1,"#3b4a7a");break}case"cat":{t.rect(i,l,d,c,"#f7c9d4");let u="#3a3f4b";t.set(i+2,l+4,u),t.set(i+7,l+4,u),t.rect(i+2,l+5,6,5,u),t.set(i+3,l+7,"#f7d154"),t.set(i+6,l+7,"#f7d154"),t.set(i+4,l+8,"#e47aa8"),t.set(i+5,l+8,"#e47aa8"),t.hline(i+1,i+8,l+c-2,"#e47aa8");break}case"bug":{t.rect(i,l,d,c,"#f7d154");let u="#3a3f4b";t.rect(i+3,l+5,4,5,"#4cae6a"),t.vline(i+5,l+5,l+9,u),t.rect(i+4,l+3,2,2,u);for(let f of[5,7,9])t.set(i+2,l+f,u),t.set(i+7,l+f,u);t.line(i+1,l+1,i+8,l+12,"#e05a5a");break}case"ship_it":{t.rect(i,l,d,c,"#bfe3f2"),t.rect(i,l+9,d,5,"#3f7fd8"),t.hline(i,i+d-1,l+9,"#8fc8f0"),t.rect(i+2,l+7,6,2,"#e05a5a"),t.hline(i+3,i+6,l+9,"#a83232"),t.vline(i+5,l+1,l+6,"#6b4a32"),t.rect(i+6,l+2,3,2,"#f4f2ee"),t.set(i+1,l+2,"#f7d154");break}default:{t.rect(i,l,d,c,"#1f2433");let u=["#ff79c6","#8be9fd","#f1fa8c","#50fa7b","#bd93f9"];for(let f=0;f<6;f++)t.hline(i+1+f%3,i+2+f*3%5+2,l+1+f*2,u[f%u.length]);break}}return t.outline(),mt(t,o-1,n-1,s+2,a+2),{base:e}}function Si(r){let e=Ae(2),t=e.buf,o=_("#c89b5c",.07),n=3,s=-27,a=26,i=17;t.rect(n,s,a,i,o.base),t.hline(n,n+a-1,s,o.hi),t.vline(n,s,s+i-1,o.lt),t.vline(n+a-1,s,s+i-1,o.dk),t.hline(n,n+a-1,s+i-1,o.dk);let l=n+2,d=s+2,c=a-4,u=i-4,h=de(r,41)()<.5;for(let m=0;m<u;m++)t.hline(l,l+c-1,d+m,P(h?"#f6c48a":"#9fd3f0",-m*.012));t.ellipse(l+15,d+3,2,2,h?"#fff2c2":"#fffbe6");let p=h?"#7a5a8a":"#5a7fa8";for(let m=0;m<c;m++){let b=Math.round(3+2.5*Math.sin(m*.55+r)+1.5*Math.sin(m*1.3));t.vline(l+m,d+u-4-b,d+u-4,p),t.set(l+m,d+u-4-b,P(p,.15))}return t.rect(l,d+u-4,c,4,h?"#4f8a6a":"#3f7fb0"),t.hline(l+3,l+9,d+u-3,"rgba(255,255,255,0.5)"),t.outline(),mt(t,n-1,s-1,a+2,i+2),e.rects={art:ke(e,l,d,c,u)},{base:e}}function Mi(){let r=Ae(2),e=r.buf,t=1,o=-27,n=30,s=18;return e.rect(t,o,n,s,"#23262f"),e.hline(t,t+n-1,o,"#3a3f4b"),e.hline(t,t+n-1,o+s-1,"#15171d"),e.rect(t+1,o+1,n-2,s-3,"#151b26"),e.line(t+20,o+1,t+12,o+s-3,"rgba(255,255,255,0.08)"),e.line(t+22,o+1,t+14,o+s-3,"rgba(255,255,255,0.05)"),e.set(t+n-3,o+s-2,"#e05a5a"),e.outline(),mt(e,t-1,o-1,n+2,s+2),r.rects={tv:ke(r,t+1,o+1,n-2,s-3)},{base:r}}function Ai(r){let e=Ae(1),t=e.buf,o=(r??"on")==="on";return t.rect(6,-19,5,7,"#f6f6f3"),t.hline(6,10,-19,"#ffffff"),t.vline(10,-19,-13,"#d3d6dc"),t.hline(6,10,-13,"#c9cdd4"),t.rect(7,-17,3,3,o?"#e9ebee":"#d5d8de"),t.hline(7,9,o?-17:-15,o?"#ffffff":"#b9bec7"),t.hline(7,9,o?-15:-17,o?"#c3c8d0":"#f4f5f7"),t.set(8,-18,o?"#7be08a":"#9aa1ad"),t.outline(),{base:e}}function Ri(r){let e=Ae(2,2),t=e.buf,o=Math.max(0,Math.min(4,Math.round(r))),n=_("#aeb6c2",.06),s=_("#c9d0d9",.05);t.rect(0,-28,32,28,n.base),t.hline(0,31,-28,n.hi),t.vline(0,-28,-1,n.lt),t.vline(31,-28,-1,n.dk),t.rect(10,-27,12,3,"#22262f");let a=o>0;t.set(13,-26,a?"#5fd07a":"#3b4a3f"),t.set(12,-25,a?"#5fd07a":"#3b4a3f"),t.set(14,-25,a?"#5fd07a":"#3b4a3f"),t.rect(16,-26,4,1,a?"#f2c14e":"#4a4535");let i=3,l=-23,d=26,c=23;t.rect(i,l,d,c,"#f3e2bf"),t.rect(i,l,d,3,"#fff3d6"),t.rect(i+2,l+3,d-4,c-7,"#e4caa0"),t.hline(i+2,i+d-3,l+12,"#b9c0ca"),t.rect(i,l+c-4,d,4,"#b89a72"),t.hline(i,i+d-1,l+c-4,"#a5865f");let u=13,f=o*3,h=(p,m)=>{if(!(m<=0)){t.rect(p,l,m,c,s.base),t.hline(p,p+m-1,l,s.hi),t.vline(p,l,l+c-1,s.lt),t.vline(p+m-1,l,l+c-1,s.dk);for(let b=2;b<m-1;b+=4)t.vline(p+b,l+2,l+c-3,"rgba(255,255,255,0.18)")}};return h(i,u-f),h(i+u+f,u-f),o===0&&t.vline(i+u,l,l+c-1,s.dd),t.rect(29,-15,2,4,"#22262f"),t.set(29,-14,a?"#f2c14e":"#6b7282"),t.set(29,-12,"#6b7282"),t.outline(),{base:e}}function Ci(){let r=Ae(2,3),e=r.buf,t=_("#f2f1ed",.05);return e.rect(-2,-27,3,27,t.base),e.vline(-2,-27,-1,t.hi),e.vline(0,-26,-1,t.dk),e.rect(31,-27,3,27,t.base),e.vline(31,-26,-1,t.dk),e.vline(33,-27,-1,t.dd),e.rect(-2,-30,36,3,t.lt),e.hline(-2,33,-30,t.hi),e.hline(1,30,-27,"rgba(30,34,52,0.35)"),e.outline(),{base:r}}function Ti(){let r=Ae(3),e=r.buf,t=3,o=-28,n=42,s=11,a=_("#3a4256",.07);return e.rect(t,o,n,s,a.base),e.hline(t,t+n-1,o,a.lt),e.hline(t,t+n-1,o+s-1,a.dd),e.rect(t+1,o+1,n-2,s-2,"#f7f3e8"),e.hline(t+1,t+n-2,o+1,"#ffffff"),e.hline(t+1,t+n-2,o+s-2,"#e6e0cf"),e.set(t+2,o+2,"#b9c0ca"),e.set(t+n-3,o+2,"#b9c0ca"),e.set(t+2,o+s-3,"#b9c0ca"),e.set(t+n-3,o+s-3,"#b9c0ca"),e.outline(),mt(e,t-1,o-1,n+2,s+2),r.rects={sign:ke(r,t+4,o+2,n-8,s-4)},{base:r}}function Ii(){let r=Ae(1),e=r.buf,t=2,o=-28,n=12,s=14,a=_("#c3cad4",.06);return e.rect(t,o,n,s,a.base),e.hline(t,t+n-1,o,a.hi),e.vline(t+n-1,o,o+s-1,a.dk),e.rect(t+1,o+1,n-2,s-2,"#cfe6f2"),Uo(e,t+1,o+1,n-2,s-2,{alpha:.5}),e.line(t+8,o+1,t+3,o+s-2,"rgba(255,255,255,0.75)"),e.outline(),mt(e,t-1,o-1,n+2,s+2),r.rects={glass:ke(r,t+1,o+1,n-2,s-2)},{base:r}}function Pi(r){let e=Ae(2),t=e.buf,o=de(r,51),n=D.oak,s=d=>{t.rect(1,d,30,2,n.lt),t.hline(1,30,d,n.hi),t.hline(1,30,d+1,n.dk);for(let c of[4,26])t.rect(c,d+2,2,2,"#5a6070")};s(-19),s(-9);let a=3,i=3+Math.floor(o()*3);for(let d=0;d<i;d++){let c=1+Math.floor(o()*2),u=5+Math.floor(o()*3);Ht(t,a,-19-u,c,u,se(o,$e)),a+=c}t.line(a,-20,a+3,-25,se(o,$e)),t.line(a+1,-20,a+4,-25,se(o,$e)),Oe(t,21,-23,5,4,D.ceramic),Re(t,23.5,-25,3,2.2,D.leaf,r+2),t.line(22,-23,20,-20,D.leaf.dk),t.line(25,-23,27,-19,D.leaf.base);let l=r%3;if(l===0)t.rect(3,-14,6,5,"#e9e4d6"),t.hline(3,8,-14,"#f7f3e8"),t.rect(4,-12,4,1,"#c9bfa6"),t.rect(11,-13,3,2,"#f2c14e"),t.set(10,-13,"#d9a42e"),t.set(14,-13,"#d9a42e"),t.set(12,-11,"#d9a42e"),t.rect(11,-10,3,1,"#6b4a32"),Le(t,18,-13,"#3f7fd8"),ft(t,24,-12);else if(l===1){for(let d=0;d<4;d++)Ht(t,4+d*2,-16,2,7,se(o,$e));t.rect(14,-13,7,4,"#c99a5e"),t.hline(14,20,-13,"#dcb27a"),t.rect(23,-15,4,6,"#3a3f4b"),t.rect(24,-14,2,2,"#8fc8f0")}else{ft(t,4,-12),t.rect(10,-15,5,6,"#f4f2ee"),t.rect(11,-14,3,3,"#e47aa8");for(let d=0;d<3;d++)Ht(t,18+d*2,-15+d%2,2,6-d%2,se(o,$e))}return t.outline(),{base:e}}var ef={desk:6,desk_back:4,bookshelf:4,binder_shelf:4,meeting_table:2,shelf_wall:3,painting:2,coffee_table:2,plant_small:3,plant_tall:3};function Cr(r,e,t,o){let n=Ee[r],s=n.variants?e&&n.variants.includes(e)?e:n.variants[0]:void 0,a=n.states??1,i=Math.max(0,Math.min(a-1,Math.floor(t??0))),l=ef[r]??1,d=l>1?(Math.floor(o??0)%l+l)%l:0;return{variant:s,state:i,vseed:d}}function tf(r,e,t,o){switch(r){case"desk":return ti(e,o);case"desk_back":return oi(e,o);case"office_chair":return si(e);case"office_chair_front":return ai(e);case"bookshelf":return ii(o);case"filing_cabinet":return di();case"printer":return ci();case"trash_bin":return ui();case"plant_small":return fi(e,o);case"plant_tall":return hi(e,o);case"glass_partition":return pi(e);case"binder_shelf":return li(o);case"meeting_table":return mi(o);case"stool":return bi();case"floor_lamp":return gi();case"water_cooler":return yi();case"whiteboard":return vi();case"window":return ki();case"clock":return xi();case"poster":return wi(e);case"painting":return Si(o);case"tv":return Mi();case"light_switch":return Ai(e);case"elevator":return Ri(t);case"door_frame":return Ci();case"sign":return Ti();case"mirror":return Ii();case"shelf_wall":return Pi(o);case"counter":return Ia(e);case"counter_sink":return Pa();case"coffee_machine":return _a(t);case"microwave":return Ea();case"fridge":return La();case"vending_machine":return Oa();case"cafe_table":return Ba();case"cafe_chair":return Da(e);case"sofa":return Fa(e);case"armchair":return Na(e);case"coffee_table":return ja(o);case"pingpong_table":return Ga();case"beanbag":return Va(e);case"arcade":return $a();case"toilet_stall":return Ka(t);case"sink":return qa();case"reception_desk":return Ua(o);case"bench":return Ya()}}function _i(r,e,t,o){let n=Cr(r,e,t,o),s=tf(r,n.variant,n.state,n.vseed);return{base:Sr(s.base),front:s.front?Sr(s.front):void 0}}var Ei={t:"#e6b37a",c:"#c48a52",C:"#8f5d36",g:"#e4f3fc",w:"#ffffff",G:"#a6c9e3",s:"#f5c451",S:"#d6952a"},Oi={alert:{rows:["....o....","...oyo...","...yky...","..yykyy..","..yykyy..",".yyykyyy.",".yyyyyyy.","yyyykyyyy","ddddddddd"],pal:{o:"#fff2a8",y:"#f7c843",k:"#4a3510",d:"#d9a12a"}},question:{rows:["..bbbbb..",".bbwwwbb.","bbwbbbwbb","bbbbbbwbb","bbbbbwbbb","bbbbwbbbb","bbbbbbbbb",".bbbwbbb.","..ddddd.."],pal:{b:"#4f8fe6",w:"#ffffff",d:"#3466b8"}},zzz:{rows:[".....zzzz",".......z.","......z..","zzz..zzzz","..z......",".z.......","zzz......"],pal:{z:"#cfe3ff"}},check:{rows:["..ggggg..",".ggggggg.","gggggggwg","ggggggwwg","gwggggwgg","gwwggwwgg","ggwwwwggg",".ggwwggg.","..ddddd.."],pal:{g:"#45b866",w:"#ffffff",d:"#2f8a4a"}},heart:{rows:[".rr...rr.","rhrr.rrrr","rhrrrrrrr","rrrrrrrrr",".rrrrrrd.","..rrrrd..","...rrd...","....d...."],pal:{r:"#ef5a6f",h:"#ffb3bf",d:"#c23a50"}},coffee:{rows:["..s..s...",".s..s....","..s..s...","wwwwwww..","wccccchhh","wrrrrrw.h","wrrrrrwhh","wwwwwww..",".ddddd..."],pal:{s:"#e6ecf5",w:"#f4f2ee",c:"#6b4226",r:"#e2604f",h:"#d6d2c8",d:"#b9b3a6"}},music:{rows:["...nnnnnn","...nhhhhn","...n....n","...n....n","...n....n",".nnn..nnn","nnnn.nnnn",".nn...nn."],pal:{n:"#8d66cf",h:"#b89aea"}},idea:{rows:["..yyyyy..",".yhhyyyy.","yhhyyyyyy","yhyyyyyyy","yyyyyyyyd",".yyyyyyd.","..yyyyd..","..ggggg..","...ggg..."],pal:{y:"#ffd84d",h:"#fff4b8",d:"#e0b12e",g:"#9aa2ae"}},sweat:{rows:["...b...","...b...","..bbb..",".bwbbb.",".bwbbb.","bbbbbbb",".bbbbd.","..ddd.."],pal:{b:"#6fc3f2",w:"#e6f6ff",d:"#3f9ad6"}},star:{rows:["....y....","...yhy...","...yhy...","yyyyhyyyy",".yyyyyyy.","..yyyyy..","..yyyyy..",".yyd.dyy.",".yd...dy."],pal:{y:"#ffcf3f",h:"#fff2a8",d:"#d99e1f"}},lightning:{rows:["....yyy","...yyy.","..yyy..",".yyyyyy","...yyy.","..yyy..",".yyd...",".yd....","yd....."],pal:{y:"#ffd84d",d:"#e0a62e"}},chat:{rows:[".wwwwwwww.","wwwwwwwwww","wwkwwkwwkw","wwwwwwwwww",".wwwwwwww.","..ww......",".w........"],pal:{w:"#ffffff",k:"#5b6b85"}},box:{rows:[".hhhtthhh.","hhhhtthhhh","ccccttcccc","cccctttccd","ccccccccdd","cccllllccd","ccccccccdd",".ddddddddd"],pal:{h:"#e2b47a",c:"#c99a5e",t:"#f1dfb6",l:"#8b6a43",d:"#a87b45"}},hourglass:{rows:["tcccccccC","CCCCCCCCC",".wgggggG.",".wsssssG.","..wsssG..","...gSG...","..wgsgG..",".wggsggG.",".wgsssSG.","tcccccccC","CCCCCCCCC"],pal:Ei},hourglass_flip:{rows:["tc.......tc","tcw.....Gtc","tcwg...gGtc","tcggg.ggGtc","tcsssSggGtc","tcsss.ggGtc","tcSs...sStc","tcS.....Stc","tc.......tc"],pal:{...Ei,t:"#d9a46c",c:"#a8723f"}},cobweb:{rows:["wwwwwwwwwwww","wf...w....w.","w.f..w....w.","w..fw.....w.","w..wf....w..","www..f...w..","w.....f.w...","w......w....","w.....w.l.l.","w...ww.lkKkl","wwww....eke.","w......l...l"],pal:{w:"#ffffff",f:"#d3dbe5",k:"#3a3346",K:"#6f6287",e:"#fff7d6",l:"#55496a"},outlineAlpha:.6,holeOutlineAlpha:.14},storm:{rows:["...hHHh....",".hhHHHHhhh.","hhHhhhhhhcc","cccccccccdd",".dddddddddd","......yo..b",".b...yo...B",".B..yyyyo..","......yo...",".b...yo....",".B...o....."],pal:{h:"#8d97ab",H:"#b3bccc",c:"#6b7489",d:"#4f566a",y:"#ffd84d",o:"#e3a530",b:"#9fd2f6",B:"#5a9fd8"}},wave:{rows:["..s.s.s..","..s.s.s.s","..s.s.s.s","s.sssssss","sssssssss",".sssssssd","..ssssssd","...ssssd."],pal:{s:"#ffd2a8",d:"#e0a87a"}},coin:{rows:["..yyyy..",".yhwyyy.","yhyKKyyd","yhKyyyyd","yhKyyyyd","yyyKKyyd",".yyyyydd","..dddd.."],pal:{y:"#ffcf3f",h:"#fff2a8",w:"#ffffff",K:"#d4931c",d:"#c98a1c"}},sparkle:{rows:["....y....","....y....","...yhy...","..yhwhy..","yyhwwwhyy","..yhwhy..","...yhy...","....y....","....y...."],pal:{y:"#ffe07a",h:"#fff6c8",w:"#ffffff"}},trophy:{rows:["yhhhyyyyd","yhwhyyydy","y.hhyyd.y",".yhhyyd.y","..hyyyd..","...yyd...","....y....","..bbbbb..",".BBBBBBB."],pal:{y:"#ffcf3f",h:"#fff2a8",w:"#ffffff",d:"#d99e1f",b:"#a8723f",B:"#7a4f2a"}},hand_rock:{rows:[".LL.LL.LL.","LsskssksSS","LsskssksSS","LssssssssS","LTTTTTsssS",".TTTTTssS.","..SSSSSS.."],pal:{L:"#ffe0c4",s:"#f6c9a2",S:"#d99d72",k:"#c48660",T:"#ecb68b"}},hand_paper:{rows:["..L.L....",".LsLsL...",".LsLsLs..",".LsLsLs..","LLsssss..","sLssssss.",".sssssSS.","..ssssS..","..SSSS..."],pal:{L:"#ffe0c4",s:"#f6c9a2",S:"#d99d72"}},hand_scissors:{rows:[".L...L...",".Ls..Ls..","..Ls.Ls..","..LsLs...",".LLsssk..",".LsksksS.",".sssssSS.","..SSSSS.."],pal:{L:"#ffe0c4",s:"#f6c9a2",S:"#d99d72",k:"#c48660"}}},bb=Object.keys(Oi);function Bi(r){let e=Oi[r],t=Math.max(...e.rows.map(i=>i.length)),o=e.rows.length,n=new re(t+2,o+2);n.stamp(e.rows,1,1,e.pal);let a=e.outlineAlpha!==void 0||e.holeOutlineAlpha!==void 0?n.data.slice():null;if(n.outline(),a){let i=Li(e.outlineAlpha??1),l=Li(e.holeOutlineAlpha??e.outlineAlpha??1),d=of(a,n.w,n.h);for(let c=0;c<n.w*n.h;c++){let u=c*4+3;a[u]===0&&n.data[u]>0&&(n.data[u]=d[c]?i:l)}}return{buf:n,ax:Math.floor((t+2)/2),ay:o+2}}function Li(r){return Math.round(Math.max(0,Math.min(1,r))*255)}function of(r,e,t){let o=new Uint8Array(e*t),n=[],s=(a,i)=>{if(a<0||i<0||a>=e||i>=t)return;let l=i*e+a;o[l]||r[l*4+3]!==0||(o[l]=1,n.push(l))};for(let a=0;a<e;a++)s(a,0),s(a,t-1);for(let a=0;a<t;a++)s(0,a),s(e-1,a);for(;n.length;){let a=n.pop(),i=a%e,l=(a-i)/e;s(i+1,l),s(i-1,l),s(i,l+1),s(i,l-1)}return o}var co=8,ne=co*16;function Rt(r,e,t=0,o=0){let n=Math.imul(r|0,2654435761)^Math.imul(e|0,2246822519)^Math.imul(t|0,3266489917)^Math.imul(o|0,668265263);return n^=n>>>15,n=Math.imul(n,739982445),n^=n>>>12,n=Math.imul(n,695872825),n^=n>>>15,n>>>0}function uo(r,e,t=0,o=0){return Rt(r,e,t,o)/4294967296}function Wt(r,e,t,o){let n=Math.floor(r/t),s=Math.floor(e/t),a=r/t-n,i=e/t-s,l=a*a*(3-2*a),d=i*i*(3-2*i),c=uo(n,s,0,o),u=uo(n+1,s,0,o),f=uo(n,s+1,0,o),h=uo(n+1,s+1,0,o);return c+(u-c)*l+(f-c)*d+(c-u-f+h)*l*d}function Wi(r,e,t,o){let n=new re(ne,ne),s=e*ne,a=t*ne;switch(r){case"wood":sf(n,s,a,o.seed);break;case"concrete":cf(n,s,a,o.seed);break;case"marble":hf(n,s,a,o.seed);break;case"sidewalk":mf(n,s,a,o.seed);break;default:for(let i=0;i<co;i++)for(let l=0;l<co;l++)n.ox=l*16,n.oy=i*16,nf(n,r,e*co+l,t*co+i,o);n.ox=0,n.oy=0}return n}function nf(r,e,t,o,n){let s=a=>uo(t,o,a,n.seed);switch(e){case"carpet":{let a=n.tint??"#c9d1dc",i=n.tint2??P(a,-.03),l=t+o&1,d=W(a,i,l?.55:.15);r.rect(0,0,16,16,d);let c=P(d,-.018);for(let u=1;u<15;u+=3)for(let f=1;f<15;f++)(f+u)%4!==0&&(l?r.set(f,u,c):r.set(u,f,c));for(let u=0;u<3;u++)r.set(Math.floor(s(u)*14)+1,Math.floor(s(u+9)*14)+1,P(d,u%2?.03:-.035));r.hline(0,15,15,P(d,-.06)),r.vline(15,0,15,P(d,-.06)),r.hline(0,14,0,P(d,.025)),r.vline(0,0,14,P(d,.025));break}case"tile_check":{let a="#f2ede4",i="#d2d8de";for(let l=0;l<2;l++)for(let d=0;d<2;d++){let c=(d+l+t+o)%2?i:a;r.rect(d*8,l*8,8,8,c),r.hline(d*8,d*8+6,l*8,P(c,.02)),r.hline(d*8,d*8+7,l*8+7,P(c,-.045)),r.vline(d*8+7,l*8,l*8+7,P(c,-.045)),s(d+l*2)<.3&&r.set(d*8+2+Math.floor(s(5)*4),l*8+2+Math.floor(s(6)*4),P(c,-.02))}break}case"tile_white":{let a="#eef2f5",i="#d3dae1";r.rect(0,0,16,16,a);for(let l=0;l<2;l++)r.hline(0,15,l*8+7,i),r.vline(l*8+7,0,15,i);for(let l=0;l<2;l++)for(let d=0;d<2;d++)r.hline(d*8,d*8+2,l*8,"#fbfcfd");s(1)<.4&&r.set(Math.floor(s(2)*14),Math.floor(s(3)*14),"#e4eaef");break}case"grass":{let a=_("#6cab57",.045),i=Wt(t*16,o*16,48,n.seed+5),l=W(a.dk,a.lt,i);r.rect(0,0,16,16,l);for(let d=0;d<12;d++){let c=Math.floor(s(d)*16),u=Math.floor(s(d+20)*16),f=s(d+40)<.5?P(l,.05):P(l,-.05);r.set(c,u,f),s(d+60)<.5&&r.set(c,u-1,P(f,.03))}for(let d=0;d<2;d++){let c=2+Math.floor(s(d+80)*12),u=3+Math.floor(s(d+90)*11);r.set(c,u,a.dd),r.set(c-1,u-1,a.dk),r.set(c+1,u-1,a.dk),r.set(c,u-2,a.lt)}if(s(99)<.12){let d=3+Math.floor(s(100)*10),c=3+Math.floor(s(101)*10),u=["#ffffff","#f7d154","#f28fb0","#b9a2f0"][Math.floor(s(102)*4)];r.set(d,c,u),r.set(d+1,c,u),r.set(d,c-1,u),r.set(d+1,c+1,"#f2c14e")}break}case"street":{let a=Wt(t*16,o*16,64,n.seed+9),i=W("#4b4f58","#565a63",a);r.rect(0,0,16,16,i);for(let l=0;l<14;l++)r.set(Math.floor(s(l)*16),Math.floor(s(l+30)*16),s(l+60)<.5?"#5f636c":"#43464e");break}default:r.rect(0,0,16,16,"#dcdedf")}}function We(r){return He(r)}var rf=["#c99668","#c48f61","#cf9f72","#c6925f"],Di=rf.map(r=>[r,P(r,.03),P(r,-.075),P(r,-.03),P(r,-.1),P(r,.03),P(r,-.12)].map(We));function sf(r,e,t,o){for(let n=0;n<ne;n++){let s=t+n,a=Math.floor(s/4),i=s-a*4,l=Rt(a,0,1,o)%48;for(let d=0;d<ne;d++){let c=e+d+l,u=Math.floor(c/48),f=c-u*48,h=Rt(a,u,2,o),p=Di[h%Di.length],m=0;f===0?m=4:i===3?m=2:i===0?m=f===1?5:1:i===2&&f===10+(h>>>12)%20&&(h>>>20)%5===0?m=6:i===1+(h>>>5)%2&&(f+(h>>>8))%23<7?m=3:f===1&&(m=5),r.put(d,n,p[m])}}}var bt=16,zi=Array.from({length:bt},(r,e)=>We(W("#d6d9dc","#e4e6e8",e/(bt-1)))),af=zi.map(r=>We(P(`rgb(${r[0]},${r[1]},${r[2]})`,.02))),lf=We("#c8cdd2"),df=[We("#cdd1d5"),We("#eceeef")];function cf(r,e,t,o){for(let n=0;n<ne;n++)for(let s=0;s<ne;s++){let a=e+s,i=t+n,l=a&31,d=i&31;if(l===31||d===31){r.put(s,n,lf);continue}let c=Rt(a,i,3,o)%61;if(c<2){r.put(s,n,df[c]);continue}let u=Wt(a,i,26,o)*.6+Wt(a,i,7,o+3)*.4,f=Math.min(bt-1,Math.floor(u*bt));r.put(s,n,l===0||d===0?af[f]:zi[f])}}var uf=Array.from({length:bt},(r,e)=>We(W("#ebe8e3","#f5f3f0",e/(bt-1)))),Fi=[We("#e2e3e6"),We("#cfd2d7")],ff=We("#d6d3ce");function hf(r,e,t,o){for(let n=0;n<ne;n++)for(let s=0;s<ne;s++){let a=e+s,i=t+n;if((a&31)===31||(i&31)===31){r.put(s,n,ff);continue}let l=Rt(a>>5,i>>5,4,o),d=l%1e3/1e3,u=(l>>>12)%5<2?Math.sin(a*.08+i*(.14+d*.1)+Wt(a,i,14,o+12)*2.4+d*6.28):0;u>.997?r.put(s,n,Fi[1]):u>.986?r.put(s,n,Fi[0]):r.put(s,n,uf[Math.min(bt-1,Math.floor(Wt(a,i,20,o+11)*bt))])}}var pf=["#d3cdc2","#cfc8bc","#d8d2c8"],Hi=pf.map(r=>[r,"#b8b1a5",P(r,.03),P(r,-.05)].map(We));function mf(r,e,t,o){for(let n=0;n<ne;n++)for(let s=0;s<ne;s++){let a=e+s,i=t+n,l=i>>3,d=l&1?8:0,c=a+d&15,u=i&7,f=Hi[Rt(a+d>>4,l,5,o)%Hi.length],h=0;u===7||c===15?h=1:u===0||c===0?h=2:Rt(a,i,6,o)%41===0&&(h=3),r.put(s,n,f[h])}}function bf(r,e,t,o){let n=de(e,91);for(let s=0;s<t;s++)r.set(Math.floor(n()*16),Math.floor(n()*16*2),o[Math.floor(n()*o.length)])}var st=32,Ce=4,Tr=3;function zt(r){return W(r.exterior?"#4a4f5c":"#3d4356",r.base,.1)}function Ni(r,e,t){let o=new re(16,st),n=r.base,s=r.pattern??"plain",a=r.trim??P(n,-.16),i=zt(r),l=Ce,d=st-Ce-Tr,c=de(e*31+t,43);for(let f=0;f<d;f++)o.hline(0,15,l+f,P(n,.02-f/d*.035));switch(s){case"stripes":{let f=P(n,-.035);for(let h=0;h<16;h+=4)o.rect(h,l,2,d,f);for(let h=1;h<16;h+=4)o.vline(h,l,l+d-1,P(n,-.02));break}case"tiles":{let f=P(n,-.09);for(let h=l;h<l+d;h++)(h-l)%6===5&&o.hline(0,15,h,f);for(let h=0;h<d;h+=6){let p=Math.floor(h/6)%2*4;for(let m=p;m<24;m+=8)o.vline((m+7)%16,l+h,Math.min(l+d-1,l+h+4),f);o.hline(0,15,l+h,P(n,.035))}break}case"wood_panel":{let f=_(W("#b98a5e",n,.15),.04),h=l+Math.floor(d*.45);o.rect(0,h,16,l+d-h,f.base);for(let p=0;p<16;p+=4)o.vline(p,h,l+d-1,f.dk),o.vline(p+1,h+1,l+d-1,f.lt);o.hline(0,15,h-1,f.hi),o.hline(0,15,h,f.lt),o.hline(0,15,h+1,f.dk);break}case"brick":{let f=_(n,.035),h=W(n,"#e9e4dc",.5);for(let p=0;p*4<d;p++){let m=l+p*4,b=p%2?4:0;for(let v=-8;v<16;v+=8){let k=v+b,w=[f.lt,f.base,f.base,f.dk][Math.floor(c()*4)];for(let x=Math.max(0,k);x<Math.min(16,k+7);x++)for(let A=m;A<Math.min(l+d,m+3);A++)o.set(x,A,A===m?P(w,.03):w);k+7>=0&&k+7<16&&o.vline(k+7,m,Math.min(l+d-1,m+2),h)}m+3<l+d&&o.hline(0,15,m+3,h)}break}case"glass":{o.clearRect(0,l,16,d),o.rect(0,l,16,d,"rgba(175,215,238,0.38)"),o.vline(0,l,l+d-1,"rgba(195,202,212,0.95)"),o.hline(0,15,l,"rgba(255,255,255,0.45)");for(let f=0;f<d;f++){let h=t*5+11-f&15;o.set(h,l+f,"rgba(255,255,255,0.35)"),o.set(h+1&15,l+f,"rgba(255,255,255,0.18)")}break}case"marble":{let f=W("#c9cdd3",n,.25);o.rect(0,l,16,d,f);for(let h=0;h<2;h++){let p=c()*16;for(let m=0;m<d;m++)o.set(Math.floor(p)&15,l+m,h?"rgba(120,126,138,0.4)":"rgba(250,250,252,0.55)"),p+=(c()-.35)*1.4}for(let h=0;h<8;h++)o.set(Math.floor(c()*16),l+Math.floor(c()*d),c()<.5?"#d8dbe0":"#b8bdc6");o.hline(0,15,l+Math.floor(d/2),"rgba(120,126,138,0.35)"),t%2===1&&o.vline(15,l,l+d-1,"rgba(120,126,138,0.35)");break}case"plain":r.exterior&&bf(o,e*13+t,5,[P(n,-.03),P(n,.03)]);break}s!=="glass"&&o.hline(0,15,l,P(n,-.06)),o.rect(0,0,16,Ce,i),o.hline(0,15,0,P(i,.08)),o.hline(0,15,Ce-1,P(i,-.06));let u=st-Tr;return o.rect(0,u,16,Tr,a),o.hline(0,15,u,P(a,.08)),o.hline(0,15,st-1,P(a,-.08)),o}function ji(r,e){let t=new re(16,16),o=zt(r),n=6;t.rect(0,0,16,n,o),t.hline(0,15,0,P(o,.08)),t.hline(0,15,n-1,P(o,-.05));let s=P(r.base,-.05);t.rect(0,n,16,16-n,s),t.hline(0,15,n,P(s,-.06));let a=r.trim??P(r.base,-.16);if(t.rect(0,14,16,2,a),t.hline(0,15,14,P(a,.06)),r.pattern==="brick"||r.exterior)for(let i=n+2;i<14;i+=3)t.hline(0,15,i,P(s,-.035));return e%4===3&&t.set(15,n+1,P(s,-.03)),t}function Gi(r,e,t,o){let n=new re(r,e),s=_(t,.06),a="#efe6d2",i=1,l=r-2;for(let p=2;p<e-2;p+=2)n.set(0,p,a),n.set(r-1,p,a);n.rect(i,0,l-i+1,e,s.dk),n.rect(i+1,1,l-i-1,e-2,s.base),n.rect(i+2,2,l-i-3,1,s.hi),n.rect(i+2,e-3,l-i-3,1,s.hi),n.rect(i+2,2,1,e-4,s.hi),n.rect(l-2,2,1,e-4,s.hi);let d=i+3,c=3,u=l-i-5,f=e-6,h=Math.abs(o)%3;for(let p=0;p<f;p++)for(let m=0;m<u;m++){let b=s.lt;if(h===0){let v=(Math.abs((m+3)%8-4)+Math.abs((p+3)%8-4))%8;v===4?b=s.base:v===0&&(b=s.hi)}else h===1?p%6===0?b=s.base:p%6===3&&(b=P(s.lt,.03)):(m*7+p*13)%11===0&&(b=s.base);n.set(d+m,c+p,b)}for(let[p,m]of[[i,0],[l,0],[i,e-1],[l,e-1]])n.clear(p,m);return n}var Ir=[{carpet:"#c9d1dc",carpet2:"#bdc6d3",wall:{base:"#eef1f4",trim:"#9fb0c4",pattern:"plain"},accent:"#3f7fd8",deskVariant:"white",chairVariant:"blue"},{carpet:"#dbcfba",carpet2:"#d0c2ab",wall:{base:"#f6f0e5",trim:"#b99f7a",pattern:"stripes"},accent:"#ec8a3c",deskVariant:"wood",chairVariant:"black"},{carpet:"#c4cfbb",carpet2:"#b8c5af",wall:{base:"#f1f3ea",trim:"#93a487",pattern:"wood_panel"},accent:"#4cae6a",deskVariant:"wood",chairVariant:"green"},{carpet:"#cdc8de",carpet2:"#c2bbd5",wall:{base:"#f3f1f8",trim:"#a59cc4",pattern:"plain"},accent:"#8d66cf",deskVariant:"white",chairVariant:"gray"},{carpet:"#e4cdbe",carpet2:"#dbc1b0",wall:{base:"#f8f1eb",trim:"#c99a83",pattern:"plain"},accent:"#e2604f",deskVariant:"wood",chairVariant:"red"},{carpet:"#bfd9d2",carpet2:"#b2cfc7",wall:{base:"#eef6f4",trim:"#7fb3a6",pattern:"stripes"},accent:"#36b0b0",deskVariant:"white",chairVariant:"green"},{carpet:"#aab1bd",carpet2:"#9fa7b4",wall:{base:"#e8eaee",trim:"#6d7583",pattern:"brick"},accent:"#f2c14e",deskVariant:"dark",chairVariant:"black"},{carpet:"#e0cad2",carpet2:"#d6bdc6",wall:{base:"#f9f2f4",trim:"#c08ea0",pattern:"stripes"},accent:"#e47aa8",deskVariant:"white",chairVariant:"black"},{carpet:"#c0d2e7",carpet2:"#b3c7e0",wall:{base:"#eef4fa",trim:"#8aa6c8",pattern:"wood_panel"},accent:"#5b8fe0",deskVariant:"wood",chairVariant:"blue"},{carpet:"#d1c5b8",carpet2:"#c5b8aa",wall:{base:"#f4efe8",trim:"#8a6a52",pattern:"wood_panel"},accent:"#c9713f",deskVariant:"dark",chairVariant:"gray"}],Pb=Ir.length;function Vi(r){let e=Ir.length,t=Ir[(Math.floor(r)%e+e)%e];return{...t,wall:{...t.wall}}}function Nt(r){let e=document.createElement("canvas");e.width=Math.max(1,r.w),e.height=Math.max(1,r.h);let t=e.getContext("2d");return t&&r.w>0&&r.h>0&&t.putImageData(new ImageData(r.data,r.w,r.h),0,0),e}function en(r){return{canvas:Nt(r.buf),ax:r.ax,ay:r.ay,rects:r.rects}}var at=class{constructor(e){this.limit=e}limit;map=new Map;get(e,t){let o=this.map.get(e);return o===void 0&&(this.map.size>=this.limit&&this.map.clear(),o=t(),this.map.set(e,o)),o}},gf=new at(3e4),yf=new at(4e3),Ki=new at(2e3),vf=new at(1500),kf=new at(64),xf=new at(2e3),wf=new at(512),$i=new WeakMap;function Sf(r){let e=$i.get(r);return e||(e=qs(r),$i.set(r,e)),e}function Mf(r,e={}){return zo(r,e)}function qi(r){return kr[r]??1}function Af(r){return ua[r]??500}function Rf(r){let e=qi(r.pose),t=(Math.floor(r.frame)%e+e)%e,o=xr(r.pose,r.seated),n=`${Sf(r.appearance)}|${r.dir}|${r.pose}|${t}|${r.held??"none"}|${o?1:0}|${r.costume??"none"}`;return gf.get(n,()=>en(Go({...r,frame:t,seated:o})))}function Cf(r,e={}){let t=Math.max(1,Math.round(e.scale??3)),o=`${r}|${e.look??"-"}|${e.sub?1:0}|${t}|${Ho(e.parts)}`;return xf.get(o,()=>{let s=Go({appearance:zo(r,e),dir:"down",pose:"stand",frame:0}).buf.crop(2,2,ao-4,20),a=new re(s.w*t,s.h*t);for(let i=0;i<a.h;i++)for(let l=0;l<a.w;l++){let d=(Math.floor(i/t)*s.w+Math.floor(l/t))*4,c=(i*a.w+l)*4;a.data[c]=s.data[d],a.data[c+1]=s.data[d+1],a.data[c+2]=s.data[d+2],a.data[c+3]=s.data[d+3]}return Nt(a)})}function Tf(r,e,t,o={}){let n=Cr(r,e,t,o.seed),s=`${r}|${n.variant??"-"}|${n.state}|${n.vseed}`;return yf.get(s,()=>{let a=_i(r,n.variant,n.state,n.vseed);return{base:en(a.base),front:a.front?en(a.front):void 0}})}function If(r){return kf.get(r,()=>en(Bi(r)))}function Pf(r){return Vi(r)}function _f(r,e,t){let o=Math.imul(e|0,2654435761)^Math.imul(t|0,2246822519)^Math.imul(r|0,3266489917);return o^=o>>>15,o=Math.imul(o,739982445),o^=o>>>12,o>>>0}function Ef(r,e,t,o,n,s,a){let i=Math.floor(t/ne),l=Math.floor(o/ne),d=Math.ceil((t+n)/ne),c=Math.ceil((o+s)/ne);for(let u=l;u<c;u++)for(let f=i;f<d;f++){let h=`f|${e}|${a.seed}|${a.tint??""}|${a.tint2??""}|${f}|${u}`,p=vf.get(h,()=>Nt(Wi(e,f,u,a))),m=f*ne,b=u*ne,v=Math.max(0,t-m),k=Math.max(0,o-b),w=Math.min(ne,t+n-m),x=Math.min(ne,o+s-b);w<=v||x<=k||r.drawImage(p,v,k,w-v,x-k,m+v,b+k,w-v,x-k)}}function Lf(r,e,t,o,n,s,a){let i=Math.max(4,Math.round(o)),l=Math.max(4,Math.round(n)),d=`${i}|${l}|${s}|${a}`,c=wf.get(d,()=>Nt(Gi(i,l,s,a)));r.drawImage(c,Math.round(e),Math.round(t))}function Ui(r){return`${r.base}|${r.trim??""}|${r.pattern??"plain"}|${r.exterior?1:0}`}function Yi(r,e,t){let o=[[r,r+e]];for(let n of t??[]){let s=[];for(let[a,i]of o){let l=n.x,d=n.x+n.w;if(d<=a||l>=i){s.push([a,i]);continue}l>a&&s.push([a,l]),d<i&&s.push([d,i])}o=s}return o}function Xi(r,e,t,o,n,s){for(let a=Math.floor(e/16);a*16<t;a++){let i=a*16,l=Math.max(0,e-i),d=Math.min(16,t-i);d<=l||r.drawImage(s(a),l,0,d-l,n,i+l,o,d-l,n)}}function Of(r,e,t,o,n,s={}){let a=Ui(n),i=f=>{let h=_f(7,f,0)%4,p=f&1;return Ki.get(`w|${a}|${h}|${p}`,()=>Nt(Ni(n,h,p)))},l=Yi(e,o,s.doorways),d=P(n.base,-.14),c=P(n.base,.04),u=zt(n);for(let[f,h]of l)Xi(r,f,h,t,st,i),h<e+o&&(r.fillStyle=d,r.fillRect(h-2,t+Ce,2,st-Ce),r.fillStyle=P(u,-.08),r.fillRect(h-1,t,1,Ce)),f>e&&(r.fillStyle=c,r.fillRect(f,t+Ce,1,st-Ce),r.fillStyle=d,r.fillRect(f+1,t+Ce,1,st-Ce),r.fillStyle=P(u,.06),r.fillRect(f,t,1,Ce))}function Bf(r,e,t,o,n,s){let a=zt(s);r.fillStyle=a,r.fillRect(e,t,o,n),r.fillStyle=P(a,.08),r.fillRect(e,t,o,1),o>2&&r.fillRect(e,t,1,n),r.fillStyle=P(a,-.06),n>2&&r.fillRect(e,t+n-1,o,1),o>2&&r.fillRect(e+o-1,t,1,n)}function Df(r,e,t,o,n,s={}){let a=Ui(n),i=d=>{let c=d&3;return Ki.get(`s|${a}|${c}`,()=>Nt(ji(n,c)))},l=zt(n);for(let[d,c]of Yi(e,o,s.doorways))Xi(r,d,c,t,16,i),c<e+o&&(r.fillStyle=P(l,-.08),r.fillRect(c-1,t,1,16)),d>e&&(r.fillStyle=P(l,.08),r.fillRect(d,t,1,16))}var Ff={w:ao,h:vr};function Ji(r,e){if(r&&r!=="auto")return r;let t=e.getMonth();return t===9?"halloween":t===10||t===11&&e.getDate()<=26?"christmas":"none"}var Zi={showNames:!0,bubbles:"important",liveliness:"normal",followSelected:!1,dayNight:!0,theme:"auto"};function Qi(){return""}function _r(r){return new Promise(e=>{let t=new Image;t.decoding="async",t.onload=()=>e(t.naturalWidth>0?t:null),t.onerror=()=>e(null),t.src=HABBLAUD_ART[r.replace(/^\/+/,"")]||""})}function Er(r){if(!r||typeof r!="object")return!1;let e=r;return typeof e.file=="string"&&e.file.length>0&&!e.file.includes("..")}async function el(r){try{let t=HABBLAUD_MANIFEST,o=[],n=Array.isArray(t.wallArt)?t.wallArt:[],s=await Promise.all(n.map(c=>Er(c)?_r(c.file):Promise.resolve(null))),a=await Promise.all(n.map(c=>Er(c.framed)?_r(c.framed.file):Promise.resolve(null)));n.forEach((c,u)=>{let f=s[u];if(!f||c.kind!=="painting"&&c.kind!=="poster")return;let h=f.naturalWidth,p=f.naturalHeight,m=typeof c.tiles=="number"&&c.tiles>0?c.tiles:c.kind==="poster"?1:h>40?4:2,b=a[u];o.push({id:String(c.id),kind:c.kind,img:f,w:h,h:p,tiles:m,variant:typeof c.variant=="string"?c.variant:void 0,framed:b?{img:b,w:b.naturalWidth,h:b.naturalHeight}:void 0})});let i=async c=>{if(!Er(c))return;let u=await _r(c.file);return u?{img:u,w:u.naturalWidth,h:u.naturalHeight}:void 0},[l,d]=await Promise.all([i(t.brand?.signage),i(t.brand?.mark)]);return!o.length&&!l&&!d?null:{wallArt:o,signage:l,mark:d}}catch{return null}}var U=16,qe=12,Te=5,Ue=2,fo=0,ae=qe,De=qe+Te,ue=qe*2+Te,Ye=7,jt=2,Lr=20,tl=20,Or=16,ol=24,Ct=3.2*16,Br=96,ze=16/2,Xe=11,ho=1,Gt=6,Dr=2600,nl=2200,rl=1500,sl=1200,Fr=3e3;var Hf={top:34,bottom:10,side:16};function al(r,e,t,o){let n=Hf,s={x:r.x-16/2,y:r.y-1.5*16,w:r.w+16,h:r.h+3.5*16},a=Math.max(80,e-o.left-o.right-2*n.side),i=Math.max(80,t-o.top-o.bottom-n.top-n.bottom);return{zoom:Math.min(a/s.w,i/s.h),cx:s.x+s.w/2,cy:s.y+s.h/2,dy:(n.top-n.bottom)/2}}var Wf=r=>r<.5?4*r*r*r:1-Math.pow(-2*r+2,3)/2,tn=class{x=0;y=0;zoom=2;viewW=800;viewH=600;dpr=1;minZoom=ho;bounds={x:0,y:0,w:800,h:600};follow=null;insets={top:0,right:0,bottom:0,left:0};anim=null;freeZoom=!1;setView(e,t,o){this.viewW=Math.max(1,e),this.viewH=Math.max(1,t),this.dpr=o||1}get animating(){return this.anim!==null}levels(){let e=Math.min(this.minZoom,ho),t=new Set;for(let n=1;n<=Gt*this.dpr;n++)t.add(Math.round(n/this.dpr*1e3)/1e3);for(let n=4;n<=Gt*2;n++)t.add(n/2);let o=[...t].filter(n=>n>=e-1e-6&&n<=Gt+1e-6).sort((n,s)=>n-s);return(!o.length||o[0]>e+1e-6)&&o.unshift(e),o}snapZoom(e,t="nearest"){let o=this.levels();if(t==="down"){let s=o[0];for(let a of o)a<=e+1e-6&&(s=a);return s}if(t==="up"){for(let s of o)if(s>=e-1e-6)return s;return o[o.length-1]}let n=o[0];for(let s of o)Math.abs(s-e)<Math.abs(n-e)&&(n=s);return n}stepZoom(e){let t=this.levels(),o=this.anim?this.anim.tz:this.zoom,n=0;for(let s=0;s<t.length;s++)Math.abs(t[s]-o)<Math.abs(t[n]-o)&&(n=s);return t[Math.max(0,Math.min(t.length-1,n+e))]}animateTo(e,t,o,n,s=400){let a=Math.max(Math.min(this.minZoom,ho),Math.min(Gt,o));this.anim={fx:this.x,fy:this.y,fz:this.zoom,tx:e,ty:t,tz:a,t0:n,dur:s}}stop(){this.anim=null}panBy(e,t){this.anim=null,this.x-=e/this.zoom,this.y-=t/this.zoom,this.clamp()}zoomAt(e,t,o,n,s=!0){let a=Math.max(Math.min(this.minZoom,ho),Math.min(Gt,e)),i=this.x+(t-this.viewW/2)/this.zoom,l=this.y+(o-this.viewH/2)/this.zoom,d=i-(t-this.viewW/2)/a,c=l-(o-this.viewH/2)/a;s?this.animateTo(d,c,a,n,160):(this.anim=null,this.x=d,this.y=c,this.zoom=a,this.freeZoom=!0,this.clamp())}settle(e){this.freeZoom&&(this.freeZoom=!1,this.zoomAt(this.snapZoom(this.zoom),this.viewW/2,this.viewH/2,e,!0))}update(e,t,o){if(this.anim){let n=this.anim,s=Math.min(1,(e-n.t0)/n.dur),a=Wf(s);this.zoom=n.fz+(n.tz-n.fz)*a,this.x=n.fx+(n.tx-n.fx)*a,this.y=n.fy+(n.ty-n.fy)*a,s>=1&&(this.anim=null)}else if(t){let n=1-Math.exp(-o*6);this.x+=(t.x-this.x)*n,this.y+=(t.y-this.y)*n}this.clamp()}clamp(){let e=this.bounds,t=this.zoom,o=this.insets,n=(-this.viewW/2+o.left)/t,s=(this.viewW/2-o.right)/t,a=(-this.viewH/2+o.top)/t,i=(this.viewH/2-o.bottom)/t;e.w<=s-n?this.x=e.x+e.w/2-(n+s)/2:this.x=Math.max(e.x-n,Math.min(e.x+e.w-s,this.x)),e.h<=i-a?this.y=e.y+e.h/2-(a+i)/2:this.y=Math.max(e.y-a,Math.min(e.y+e.h-i,this.y))}transform(){let e=this.zoom*this.dpr,t=Math.round(this.viewW*this.dpr/2-this.x*e),o=Math.round(this.viewH*this.dpr/2-this.y*e);return{scale:e,ox:t,oy:o}}worldToScreen(e,t){let{scale:o,ox:n,oy:s}=this.transform();return{x:(e*o+n)/this.dpr,y:(t*o+s)/this.dpr}}screenToWorld(e,t){let{scale:o,ox:n,oy:s}=this.transform();return{x:(e*this.dpr-n)/o,y:(t*this.dpr-s)/o}}fitZoom(e,t=24){let o=Math.max(80,this.viewW-this.insets.left-this.insets.right),n=Math.max(80,this.viewH-this.insets.top-this.insets.bottom);return Math.min((o-t*2)/e.w,(n-t*2)/e.h)}centerFor(e,t,o){return{x:e-(this.insets.left-this.insets.right)/2/o,y:t-(this.insets.top-this.insets.bottom)/2/o}}};var Wr=46,il=300;function zr(r,e){let t=r.replace(/\s+/g," ").trim();return t.length>e?`${t.slice(0,Math.max(1,e-1)).trimEnd()}\u2026`:t}function he(r,e,t,o){return{kind:r,icon:e,text:zr(ll(t.slice(0,Wr*8)),Wr),...o?{detail:zr(ll(o.slice(0,il*4)),il)}:{}}}var zf=[[/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,g("[chave privada]")],[/\b(authorization|proxy-authorization|cookie|set-cookie|x-api-key|api-key|x-auth-token|private-token)(\s*:\s*)[^'"\n]+/gi,"$1$2***"],[/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{6,}/g,"$1 ***"],[/(\b[a-z][a-z0-9+.-]*:\/\/[^\s:@/'"]+:)[^\s@/'"]+@/gi,"$1***@"],[/(\bhttps?:\/\/hooks\.slack\.com\/services\/)T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]+/gi,"$1***"],[/(\bhttps?:\/\/(?:discordapp|discord)\.com\/api\/webhooks\/)\d+\/[A-Za-z0-9_-]+/gi,"$1***"],[/(\bhttps?:\/\/api\.telegram\.org\/bot)\d+:[A-Za-z0-9_-]+/gi,"$1***"],[/((?:^|\s)(?:-u|--user)\s+['"]?[^\s:'"]+:)[^\s'"]+/g,"$1***"],[/((?:^|\s)--?(?:token|password|passwd|pass|secret|api-key|apikey|access-token|auth-token)(?:\s+|=))(['"]?)[^\s'"]+\2/gi,"$1$2***$2"],[/\b([A-Za-z0-9_.-]*?(?:token|secret|passw(?:or)?d|pwd|api[_-]?key|access[_-]?key|private[_-]?key|_key|credentials?))(["']?\s*[=:]\s*)(["']?)([^\s"'&;|,}]+)\3/gi,"$1$2$3***$3"],[/\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{8,}/g,"sk-***"],[/\bgh[pousr]_[A-Za-z0-9]{16,}/g,"gh*_***"],[/\bgithub_pat_[A-Za-z0-9_]{16,}/g,"github_pat_***"],[/\bglpat-[A-Za-z0-9_-]{16,}/g,"glpat-***"],[/\bxox[abposr]-[A-Za-z0-9-]{8,}/g,"xox*-***"],[/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,"AKIA***"],[/\bAIza[0-9A-Za-z_-]{30,}/g,"AIza***"],[/\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{10,}/g,"sk_***"],[/\bnpm_[A-Za-z0-9]{30,}/g,"npm_***"],[/\bhf_[A-Za-z0-9]{30,}/g,"hf_***"],[/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g,"eyJ***"]];function ll(r){let e=r;for(let[t,o]of zf)e=e.replace(t,o);return e}var t0={commit:["\u{1F4E6}",g("Fazendo commit")],push:["\u{1F680}",g("Enviando commits (git push)")],pull:["\u2B07\uFE0F",g("Atualizando do remoto (git pull)")],fetch:["\u2B07\uFE0F",g("Buscando do remoto (git fetch)")],checkout:["\u{1F33F}",g("Trocando de branch")],switch:["\u{1F33F}",g("Trocando de branch")],merge:["\u{1F500}",g("Fazendo merge")],rebase:["\u{1F500}",g("Fazendo rebase")],status:["\u{1F33F}",g("Conferindo o git status")],diff:["\u{1F33F}",g("Conferindo as mudan\xE7as (diff)")],show:["\u{1F33F}",g("Olhando um commit (git show)")],log:["\u{1F33F}",g("Lendo o hist\xF3rico do git")],add:["\u{1F33F}",g("Preparando arquivos (git add)")],stash:["\u{1F33F}",g("Guardando mudan\xE7as (stash)")],clone:["\u2B07\uFE0F",g("Clonando reposit\xF3rio")],branch:["\u{1F33F}",g("Conferindo as branches")],worktree:["\u{1F33F}",g("Mexendo nas worktrees")],reset:["\u{1F33F}",g("Desfazendo mudan\xE7as (git reset)")],restore:["\u{1F33F}",g("Restaurando arquivos (git restore)")],tag:["\u{1F3F7}\uFE0F",g("Mexendo nas tags")],blame:["\u{1F33F}",g("Vendo quem mudou cada linha")],"cherry-pick":["\u{1F352}",g("Trazendo um commit (cherry-pick)")]};function dl(r){let e=Math.round(r/1e3);if(e<60)return`${e}s`;let t=Math.floor(e/60);return t<60?`${t}min${e%60?` ${e%60}s`:""}`:`${Math.floor(t/60)}h${t%60?` ${t%60}min`:""}`}var Hr="ShellDone",Nf="ShellWait";function on(r,e,t=""){if(!e)return`${r.replace(/:\s*$/,"")}${t}`;let o=Math.max(8,Wr-r.length-t.length);return`${r}${zr(e,o)}${t}`}var cl={think:()=>he("think","\u{1F4AD}",g("Pensando\u2026")),respond:r=>he("respond","\u{1F4AC}",g("Escrevendo a resposta"),r),turnDone:r=>he("done","\u2705",r?g("Concluiu em {0}",[dl(r)]):g("Concluiu")),error:(r,e)=>he("error","\u26A0\uFE0F",r?g("Erro em {0}",[r]):g("Algo deu errado"),e),interrupted:()=>he("wait","\u270B",g("Interrompido por voc\xEA")),compact:()=>he("compact","\u{1F9F9}",g("Organizando a mem\xF3ria (compactando)")),waiting:r=>he("wait","\u270B",r?g("Precisa de voc\xEA: {0}",[r]):g("Precisa de voc\xEA")),backgroundResult:r=>he("other","\u{1F4EC}",g("Recebeu resultado em segundo plano"),r),apiRetry:()=>he("wait","\u{1F501}",g("Instabilidade na API, tentando de novo")),rejected:r=>he("wait","\u{1F6AB}",r?g("Voc\xEA recusou: {0}",[r]):g("Voc\xEA recusou a a\xE7\xE3o")),cleared:()=>he("compact","\u{1F9FD}",g("Come\xE7ou uma conversa nova (/clear)")),supervising:()=>he("delegate","\u{1F465}",g("Acompanhando os subagentes")),answered:r=>he("ask","\u{1F4AC}",g("Recebeu a sua resposta"),r),waitingShell:(r,e=1,t)=>({...he("wait","\u23F3",on(e>1?g("Esperando {0} shells: ",[e]):g("Esperando o shell: "),r),t),tool:Nf}),shellDone:(r,e,t,o)=>{if(e==="failed")return{...he("run","\u274C",on(g("Shell falhou: "),r),o),tool:Hr,error:!0};if(e==="killed")return{...he("run","\u{1F6D1}",on(g("Shell interrompido: "),r),o),tool:Hr,error:!0};let n=t!==void 0&&t>=1e3?` (${dl(t)})`:"";return{...he("run","\u2705",on(g("Shell terminou: "),r,n),o),tool:Hr}}};var Nr="ShellDone",ml=3*6e4,nn=10*6e4,jf=20*6e4,bl=25*6e4,Gf=1e4,Vf=800,$f=15e3,Kf=25e3,qf=2500,Uf=1300,Yf=18e3,Xf=32e3,Jf=4e3,rn=3,jr=1200,ul=6e3,po=3e4,fl=4e3,Zf=150,Qf=400;function sn(r){return r>=bl?"nap":r>=nn?"cobweb":r>=ml?"restless":"popcorn"}function gl(r){return r<nn?0:r>=jf?2:1}function yl(r){return Math.floor(r/jr)%2?"hourglass_flip":"hourglass"}function vl(r,e){return!e||r.background===!1}function mo(r,e){if(!r)return null;let t=null;for(let o of r)!vl(o,e)||!Number.isFinite(o.startedAt)||(!t||o.startedAt<t.startedAt)&&(t=o);return t}function kl(r,e){if(!r)return 0;let t=0;for(let o of r)vl(o,e)&&t++;return t}function xl(r,e){let t=mo(r,!0);return!!t&&e-t.startedAt>Gf}function wl(r){let e=mo(r.shells,r.status!=="shell");return e?e.startedAt:r.statusSince}function Sl(r){let e=r.status!=="shell",t=mo(r.shells,e),o=t?.label?.trim();return o||(t?.kind==="monitor"?g("Monitorando um processo"):e?g("Comando no terminal"):g("Comando em segundo plano"))}function Gr(r){let e=r.activity?.tool===Nr?r.activity:null,t=r.recent;if(t)for(let o=t.length-1;o>=0;o--){let n=t[o];n.tool===Nr&&(!e||n.at>e.at)&&(e=n)}return e}function eh(r){let e=Math.max(0,Math.floor(r/1e3));if(e<60)return`${e} s`;let t=Math.floor(e/60);if(t<60)return`${t} min`;let o=Math.floor(t/60),n=t%60;return`${o} h ${n<10?"0":""}${n}`}function Ml(r){let e=Math.max(0,Math.floor(r/1e3));return e<60?e:60+Math.floor(e/60)}function Al(r,e){return`${r} \xB7 ${eh(e)}`}function Rl(r,e=0){if(r<0)return 0;if(r<ul)return hl(r,ul);let t=(e%po+po)%po,o=r-po-t;if(o<0)return 0;let n=o%po;return n<fl?hl(n,fl):0}function hl(r,e){return Math.max(0,Math.min(1,r/Zf,(e-r)/Qf))}function Vr(r,e,t){let o=(r^Math.imul(e+1,2654435761)^Math.imul(t,2246822519))>>>0;return o^=o>>>16,o=Math.imul(o,2146121005),o^=o>>>15,o=Math.imul(o,2221713035),o^=o>>>16,(o>>>0)/4294967296}function Cl(r,e,t,o,n,s,a,i,l){if(r<e||r>=t)return-1;let d=e+o;for(let c=0;d<=r&&c<1e4;c++){if(r<d+a)return(r-d)/a;d+=n+Vr(i,c,l)*(s-n)}return-1}function Tl(r,e){return Cl(r,ml,nn,qf,$f,Kf,Vf,e,1)}function Il(r,e){return Cl(r,nn,bl,Jf,Yf,Xf,Uf,e,2)}var pl=["up","right","down","left"];function Pl(r,e){if(r<0)return e;let t=pl.indexOf(e),o=Math.min(3,Math.floor(r*4));return pl[(t+o+1)%4]}var an=["Lia","Ot\xE1vio","Bruna","Caio","Iara","Rui","Nina","Davi","Tais","Ivo"];function $r(r,e,t,o){let n=0,s=()=>Date.now(),a=()=>r.reapply(s()),i=()=>{let h=new Set([...r.rooms.values()].map(m=>m.slot));for(let m of r.injected.rooms)h.add(m.slot);let p=0;for(;h.has(p);)p++;return p},l=h=>{let p=s();return{look:n%2?"f":"m",role:h.kind==="main"?"Agente principal":"Explore",status:"working",recent:[],tasks:h.kind==="main"?[{id:"1",title:"Testar o mundo",status:"in_progress"},{id:"2",title:"Revisar",status:"pending"}]:[],startedAt:p,lastEventAt:p,statusSince:p,stats:{toolCalls:0,tokensIn:0,tokensOut:0,subagents:0},seed:ve(h.id),activity:{id:`dbg-act-${++n}`,kind:"edit",icon:"\u270F\uFE0F",text:"Editando world.ts",at:p},...h}},d=h=>h.map(p=>({id:p.id??`bdbg${(++n).toString(36)}`,label:p.label??"Rodar a su\xEDte de testes",command:p.command??"npm test",startedAt:p.startedAt??s()-(p.ageMinutes??0)*6e4-(p.ageSeconds??0)*1e3,background:p.background??!0,kind:p.kind??"shell"})),c=(h,p)=>h==="waiting"||h==="offline"||h==="done"?h:p.some(m=>m.background)?"shell":p.length?"working":h==="shell"?"idle":h,u=(h,p)=>{let m=r.injected.agents.findIndex(w=>w.id===h);if(m>=0){let w={...r.injected.agents[m]};return p(w),r.injected.agents[m]=w,!0}let b=r.chars.get(h);if(!b)return!1;let v={...b.info};p(v);let k={...r.agentPatches.get(h)};for(let w of["status","statusSince","shells","activity"])v[w]!==b.info[w]&&Object.assign(k,{[w]:v[w]});return r.agentPatches.set(h,k),!0},f=(h,p)=>{let m=c(h.status,p);m!==h.status&&(h.statusSince=s()),h.status=m,h.shells=p;let b=mo(p,!1);m==="shell"&&b&&(h.statusSince=Math.min(h.statusSince,b.startedAt))};return{state:()=>({cols:r.building.cols,camera:{x:Math.round(t.x),y:Math.round(t.y),zoom:t.zoom},rooms:[...r.rooms.values()].map(h=>({id:h.id,name:h.info.name,slot:h.slot,phase:h.phase,listed:h.listed,lightOn:h.lightOn,light:Math.round(h.light(s())*100)/100,occupants:r.occupants(h)})),chars:[...r.chars.values()].map(h=>({id:h.id,name:h.info.name,kind:h.info.kind,status:h.info.status,mode:h.mode,step:h.step?.t??null,queue:h.queue.map(p=>p.t),tile:[h.tx,h.ty],room:h.roomId,spot:h.atSpot,leaving:h.leaving,pose:h.pose,held:h.held,dir:h.dir,icon:h.icon,shell:h.mode==="shell"?{stage:h.shellStage,count:h.shellCount,label:h.shellLabel,ageMin:Math.round((s()-h.shellSince)/6e4*10)/10}:null}))}),spawnSession:(h={})=>{let p=h.project??`projeto-teste-${n+1}`,m=[...r.rooms.values()].map(x=>x.info).find(x=>x.name===p)??r.injected.rooms.find(x=>x.name===p);if(!m){let x=`/debug/${p}`;m={id:x,name:p,path:x,slot:i(),seed:ve(x),createdAt:s()},r.injected.rooms.push(m)}let b=++n,v=`dbg-sess-${b}`,k=h.account??[...r.accounts.keys()][b%Math.max(1,r.accounts.size)]??".claude",w=l({id:`dbg:${b}`,kind:"main",name:h.name??an[b%an.length],roomId:m.id,account:k,sessionId:v,status:h.status??"working",title:`Sess\xE3o de teste ${b}`});if(h.shell){let x=h.shell,A=Math.max(1,Math.floor(x.count??1)),C=[];for(let S=0;S<A;S++)C.push({label:S===0?x.label:`${x.label??"Rodar a su\xEDte de testes"} (${S+1})`,command:x.command,ageMinutes:Math.max(0,(x.ageMinutes??0)-S*.5),background:x.background??!0,kind:x.kind});f(w,d(C)),w.activity={id:`dbg-act-${++n}`,kind:"run",icon:"\u{1F4BB}",text:"Rodando em segundo plano",tool:"Bash",at:s()}}r.injected.agents.push(w);for(let x=0;x<(h.subs??0);x++){let A=++n;r.injected.agents.push(l({id:`${v}:sub${A}`,kind:"sub",parentId:w.id,name:an[A%an.length],roomId:m.id,account:k,sessionId:v,title:"Investigar o bug"}))}return a(),w.id},setStatus:(h,p,m)=>{let b=r.injected.agents.findIndex(k=>k.id===h);if(b<0)return;let v={...r.injected.agents[b]};r.injected.agents[b]=v,v.status=p,v.statusSince=s(),v.waitingFor=p==="waiting"?m??"aprovar uma permiss\xE3o":void 0,v.activity={id:`dbg-act-${++n}`,kind:p==="idle"||p==="done"?"done":p==="waiting"?"wait":"run",icon:p==="idle"||p==="done"?"\u2705":p==="waiting"?"\u270B":"\u{1F4BB}",text:p==="idle"||p==="done"?"Concluiu":p==="waiting"?"Precisa de voc\xEA":"Rodando testes",at:s()},a()},endSession:h=>{let p=r.injected.agents.find(m=>m.id===h);r.injected.agents=r.injected.agents.filter(m=>m.id!==h&&m.parentId!==h),p&&!r.injected.agents.some(m=>m.roomId===p.roomId)&&(r.injected.rooms=r.injected.rooms.filter(m=>m.id!==p.roomId)),a()},closeSession:h=>{r.forcedOffline.add(h);for(let p of r.chars.values())p.info.parentId===h&&r.forcedOffline.add(p.id);a()},closeRoom:h=>{for(let p of r.chars.values())p.roomId===h&&r.forcedOffline.add(p.id);r.hiddenRooms.add(h),a()},reset:()=>{r.agentPatches.clear(),r.forcedOffline.clear(),r.hiddenRooms.clear(),r.injected.agents=[],r.injected.rooms=[],a()},setHour:h=>{e.hourOverride=h},lookAt:(h,p,m)=>{o(),t.follow=null,t.stop(),t.x=h*16,t.y=p*16,m&&(t.zoom=m),t.clamp()},lookAtRoom:(h,p=2.5)=>{let m=[...r.rooms.values()].find(v=>v.id===h||v.info.name===h);if(!m)return;let b=m.layout.rect;o(),t.follow=null,t.stop(),t.x=(b.x+b.w/2)*16,t.y=(b.y+b.h/2)*16,t.zoom=p,t.clamp()},fastForward:()=>r.fastForward(s()),wanderNow:()=>{for(let h of r.chars.values())h.nextOutingAt=1},socialize:(h,p)=>(r.fastForward(s()),r.social.force(h,s(),p)),gatherings:()=>[...r.social.gatherings].map(h=>({kind:h.kind,phase:h.phase,program:h.program,bet:h.bet,score:h.score,members:h.members.map(p=>({name:r.chars.get(p.id)?.info.name??p.id,role:p.role,arrived:p.arrived,left:p.left,pose:p.pose}))})),coins:(h,p)=>{let m=r.social.wallets.get(h);return m?(p>0?r.social.wallets.credit(h,p,"\u{1F6E0}\uFE0F","Ajuste (depura\xE7\xE3o)",s()):m.coins=Math.max(0,m.coins+p),m.coins):0},setShells:(h,p)=>{u(h,m=>f(m,d(p)))&&a()},ageShells:(h,p)=>{let m=h*6e4;if(!Number.isFinite(m)||!m)return;let b=p?[p]:[...r.injected.agents.map(v=>v.id),...r.agentPatches.keys()];for(let v of b)u(v,k=>{k.shells?.length&&(k.shells=k.shells.map(w=>({...w,startedAt:w.startedAt-m})),k.status==="shell"&&(k.statusSince-=m))});a()},finishShell:(h,p="completed",m={})=>{let b=p==="completed";u(h,k=>{let w=[...k.shells??[]].sort((V,ie)=>V.startedAt-ie.startedAt),x=m.all?w:w.slice(0,1),A=m.all?[]:w.slice(1),C=s(),S=x[0]?C-x[0].startedAt:void 0,I=b?"ok":p==="killed"?"killed":"failed",O=x.map(V=>V.command??V.label).join(" | ")||void 0,E={id:`dbg-act-${++n}`,at:C,...cl.shellDone(x[0]?.label,I,S,O)};b&&S!==void 0&&(E.durationMs=S),k.activity=E,k.recent=[...k.recent??[],E].slice(-30),k.shells=A;let z=A.some(V=>V.background)?"shell":A.length?"working":m.then??"working";z!==k.status&&(k.status=z,k.statusSince=C)})&&a()},roomEffect:(h,p,m={})=>{let b=[...r.rooms.values()].find(A=>A.id===h||A.info.name===h);if(!b)return;if(!p){r.roomFx.active.delete(b.id);return}let v=s(),k=m.text??(p==="party"?"PR #12 mergeado!":"CI falhou (main)"),w=m.agentId??[...r.chars.values()].find(A=>A.roomId===b.id&&!A.leaving)?.id,x=v+(p==="party"?12e3:36e5);r.roomFx.active.set(b.id,{roomId:b.id,kind:p,text:k,agentId:w,key:v,start:v,end:x,cheered:new Set,sticky:!0})},sim:r,camera:t}}var th=3,Kr=.25,Ne=class{area;seq=0;constructor(e,t,o){this.area={id:e,kind:t,rect:o,floors:[],rugs:[],walls:[],wallItems:[],furniture:[],spots:[],walkable:[]}}get x0(){return this.area.rect.x}get y0(){return this.area.rect.y}px(e){return(this.x0+e)*16}py(e){return(this.y0+e)*16}floor(e,t,o,n,s,a,i,l){return this.area.floors.push({kind:e,x:this.px(t),y:this.py(o),w:n*16,h:s*16,seed:a,tint:i,tint2:l}),this}rug(e,t,o,n,s,a){return this.area.rugs.push({x:Math.round(this.px(e)),y:Math.round(this.py(t)),w:Math.round(o*16),h:Math.round(n*16),color:s,seed:a}),this}face(e,t,o,n=[],s=0){return this.area.walls.push({kind:"face",x:this.px(e),y:this.py(s),w:t*16,style:o,doorways:this.doors(n)}),this}south(e,t,o,n,s=[]){return this.area.walls.push({kind:"south",x:this.px(e),y:this.py(o),w:t*16,style:n,doorways:this.doors(s)}),this}cap(e,t,o,n,s){return this.area.walls.push({kind:"cap",x:this.px(e),y:this.py(t),w:o*16,h:n*16,style:s}),this}doors(e){return e.length?e.map(t=>({x:this.px(t.lx),w:t.w*16})):void 0}wall(e,t,o,n={}){let s=`${this.area.id}#w${this.seq++}:${e}`;return this.area.wallItems.push({id:s,kind:e,variant:o,cx:Math.round(this.px(t)),baseY:this.py(n.ly??2),on:n.on??"face",order:n.order??.5}),s}furn(e,t,o,n,s={}){let a=`${this.area.id}#f${this.seq++}:${e}`,i={id:a,kind:e,variant:n,tx:this.x0+t,ty:this.y0+o,dx:s.dx,dy:s.dy,order:s.order??.5,seat:s.seat};return this.area.furniture.push(i),a}spot(e,t,o,n,s={}){let a=this.x0+t,i=this.y0+o,l={id:`${this.area.id}#s${this.seq++}:${e}`,kind:e,areaId:this.area.id,tx:a,ty:i,x:s.x??a*16+ze+(s.dx??0),y:s.y??i*16+Xe+(s.dy??0),dir:n,seated:s.seated,furnitureId:s.furnitureId,sortY:s.sortY,group:s.group,deskId:s.deskId,rank:s.rank,side:s.side};return this.area.spots.push(l),l}seat(e,t,o,n,s,a,i={}){let l=i.noFurniture?i.furnitureId:this.furn(t,o,n,a,{dx:i.dx,order:i.order}),d=this.py(n+1);return this.spot(e,o,n,s,{...i,furnitureId:l,seated:!0,x:this.px(o)+16/2+(i.dx??0),y:d-th+(i.dy??0),sortY:d+Kr})}walk(e,t,o,n){return this.area.walkable.push({x:this.x0+e,y:this.y0+t,w:o,h:n}),this}block(e,t,o,n){return(this.area.blocked??=[]).push({x:this.x0+e,y:this.y0+t,w:o,h:n}),this}build(){return this.area}};function _l(r){let e=Ee[r];return e.mount==="floor"&&e.blocks}function El(r){let e=Ee[r];return e.mount==="floor"&&!!e.seat}var it="core:recepcao",ln="core:banheiros",dn="core:copa",cn="core:lounge",Vt={reception:{base:"#e9e5dc",trim:"#a88e6c",pattern:"wood_panel"},restroom:{base:"#dce8ee",trim:"#8fb0c0",pattern:"tiles"},cafe:{base:"#eef0ee",trim:"#9aa6ad",pattern:"plain"},cafeSplash:{base:"#d9dcdf",trim:"#8d969e",pattern:"marble"},lounge:{base:"#e6e2ea",trim:"#8f8aa3",pattern:"plain"},glass:{base:"#cfe6f0",trim:"#9fb9c6",pattern:"glass"}},oh=[3,6.5];function Ll(){let r=new Ne(it,"reception",{x:0,y:fo,w:U,h:qe}),e=Vt.reception;r.floor("marble",0,0,16,12,101),r.rug(1.5,2.2,6.5,2.6,"#3d5a80",102),r.rug(8.6,6.4,5.2,3.2,"#b65f3a",103),r.face(.5,15,e),r.cap(0,0,.5,12,e),r.cap(15.5,0,.5,12,e),oh.forEach((n,s)=>{r.wall("elevator",n,void 0,{order:.2+s*.1});let a=Math.floor(n-.5);r.spot("elevator",a,2,"up",{x:r.px(n),y:r.py(2)+2,group:`elevator:${s}`})}),r.wall("sign",11,void 0,{order:.9}),r.wall("clock",8.15,void 0,{order:.7}),r.wall("painting",14.25,void 0,{order:.6}),r.furn("plant_tall",1,2,"monstera",{order:.2}),r.furn("plant_tall",14,4,"ficus",{order:.21}),r.furn("reception_desk",9,5,void 0,{order:.4}),r.furn("plant_small",12,5,"flower",{order:.45}),r.furn("filing_cabinet",8,5,void 0,{order:.42}),r.seat("armchair","armchair",9,8,"right","right",{order:.6}),r.furn("coffee_table",10,8,void 0,{order:.58}),r.seat("armchair","armchair",12,8,"left","left",{order:.61}),r.furn("plant_tall",14,9,"palm",{order:.22});let t=r.furn("bench",2,7,void 0,{order:.5});for(let n=0;n<2;n++)r.seat("bench","bench",2+n,7,"down",void 0,{noFurniture:!0,furnitureId:t});r.furn("plant_small",4,7,"fern",{order:.52}),r.furn("water_cooler",1,7,void 0,{order:.53}),r.spot("water",1,8,"up",{dy:-3});for(let n of[1,2,3,12,13,14])r.furn("glass_partition",n,11,"h",{order:.15});r.walk(1,2,14,10),r.spot("talk",6,9,"right",{group:"talk:recepcao",dx:-1}),r.spot("talk",7,9,"left",{group:"talk:recepcao",dx:1});let o=r.build();return o.shade=void 0,o}function Ol(){let r=new Ne(ln,"restroom",{x:0,y:De,w:U,h:qe}),e=Vt.restroom;r.floor("tile_white",0,0,16,12,201),r.rug(2,3.15,3,.85,"#6fa3b8",202),r.face(.5,15,e,[{lx:7,w:2}]),r.wall("door_frame",8,void 0,{order:.05}),r.south(.5,15,11,{...e,exterior:!0}),r.cap(0,0,.5,12,e),r.cap(15.5,0,.5,12,e),r.walk(1,2,14,9),r.walk(7,0,2,2),r.area.door={x:7,y:De,w:2,h:2};for(let o=0;o<3;o++)r.wall("mirror",2.5+o,void 0,{order:.3}),r.furn("sink",2+o,2,void 0,{order:.35}),r.spot("sink",2+o,3,"up",{dy:-3});r.furn("trash_bin",5,2,void 0,{order:.4}),r.furn("plant_small",1,2,"fern",{order:.2}),r.wall("clock",6,void 0,{order:.5});for(let o=0;o<3;o++){let n=9+o*2,s=r.furn("toilet_stall",n,2,void 0,{order:.3+o*.05});r.spot("stall",n,4,"up",{furnitureId:s,x:r.px(n+1),y:r.py(4)-3,sortY:r.py(4)-.5})}r.wall("poster",1.5,"cat",{order:.5}),r.furn("plant_small",14,6,"succulent",{order:.2}),r.furn("plant_tall",1,10,"ficus",{order:.21}),r.furn("plant_tall",14,10,"monstera",{order:.22});let t=r.furn("bench",3,9,void 0,{order:.5});for(let o=0;o<2;o++)r.seat("bench","bench",3+o,9,"down",void 0,{noFurniture:!0,furnitureId:t});return r.furn("trash_bin",9,10,void 0,{order:.6}),r.rug(2.5,9.9,3,.9,"#9cc3cf",203),r.furn("plant_small",1,6,"flower",{order:.24}),r.furn("plant_small",12,10,"fern",{order:.25}),r.build()}function Bl(){let r=new Ne(dn,"cafe",{x:U,y:fo,w:U,h:qe}),e=Vt.cafe;r.floor("tile_check",0,0,16,12,301),r.face(.5,9,Vt.cafeSplash),r.face(9.5,6,e),r.cap(0,0,.5,12,e),r.cap(15.5,0,.5,12,e),r.furn("fridge",1,2,void 0,{order:.2}),r.spot("fridge",1,3,"up",{dy:-3}),r.furn("counter",2,2,"drawers",{order:.22}),r.furn("counter_sink",3,2,void 0,{order:.24}),r.spot("sink",3,3,"up",{dy:-3}),r.furn("counter",4,2,"plain",{order:.26});for(let o of[5,6]){let n=r.furn("coffee_machine",o,2,void 0,{order:.28});r.spot("coffee",o,3,"up",{dy:-3,furnitureId:n})}r.furn("microwave",7,2,void 0,{order:.3}),r.furn("counter",8,2,"drawers",{order:.32}),r.wall("shelf_wall",3,void 0,{order:.4}),r.wall("poster",5.5,"coffee",{order:.45}),r.wall("clock",7.5,void 0,{order:.6});let t=r.furn("vending_machine",9,2,void 0,{order:.34});r.spot("snack",9,3,"up",{dy:-3,furnitureId:t}),r.furn("water_cooler",10,2,void 0,{order:.36}),r.spot("water",10,3,"up",{dy:-3}),r.wall("window",12,void 0,{order:.4}),r.wall("window",14.25,void 0,{order:.45}),r.spot("window",11,2,"up",{dx:8,dy:1}),r.spot("window",13,2,"up",{dx:12,dy:1}),r.rug(2.6,4.15,8.8,3.7,"#b98a5e",302),r.furn("meeting_table",4,5,void 0,{order:.5}),r.furn("meeting_table",7,5,void 0,{order:.51});for(let o=0;o<6;o++){let n=4+o;r.seat("cafe_seat","cafe_chair",n,4,"down","down",{order:.55+o*.01}),r.seat("cafe_seat","cafe_chair",n,7,"up","up",{order:.62+o*.01})}r.furn("plant_small",3,5,"flower",{order:.52});for(let[o,n,s]of[[12,5,0],[12,8,1]])r.furn("cafe_table",o,n,void 0,{order:.7+s*.03}),r.seat("cafe_seat","cafe_chair",o-1,n,"right","right",{order:.72+s*.03}),r.seat("cafe_seat","cafe_chair",o+1,n,"left","left",{order:.73+s*.03});r.furn("plant_tall",1,10,"monstera",{order:.2}),r.furn("plant_tall",14,10,"ficus",{order:.21}),r.furn("trash_bin",1,6,void 0,{order:.6});for(let o of[1,2,3,4,5,10,11,12,13,14])r.furn("glass_partition",o,11,"h",{order:.15});return r.walk(1,2,14,10),r.spot("talk",7,9,"right",{group:"talk:copa",dx:-1}),r.spot("talk",8,9,"left",{group:"talk:copa",dx:1}),r.area.shade=void 0,r.build()}function Dl(){let r=new Ne(cn,"lounge",{x:U,y:De,w:U,h:qe}),e=Vt.lounge;r.floor("wood",0,0,16,12,401),r.rug(1.5,3.2,7,5.2,"#4f8a5b",402),r.rug(9.2,4.6,5.6,4.4,"#d7c8a8",403),r.face(.5,6.5,e),r.face(10,5.5,Vt.glass),r.south(.5,15,11,{...e,exterior:!0}),r.cap(0,0,.5,12,e),r.cap(15.5,0,.5,12,e),r.walk(1,2,14,9),r.walk(7,0,3,2),r.area.door={x:U+7,y:De,w:3,h:2},r.wall("tv",4.5,void 0,{order:.4}),r.wall("painting",1.75,void 0,{order:.5});let t=r.furn("sofa",3,6,"up",{order:.5});for(let s=0;s<3;s++)r.seat("sofa","sofa",3+s,6,"up","up",{noFurniture:!0,furnitureId:t});r.furn("coffee_table",3,4,void 0,{dx:16/2,order:.45}),r.block(5,4,1,1),r.seat("armchair","armchair",2,4,"right","right",{order:.55}),r.seat("armchair","armchair",6,4,"left","left",{order:.56}),r.furn("pingpong_table",10,6,void 0,{order:.4});let o=r.py(7)+5,n=r.py(8)+Kr;r.spot("pingpong",9,7,"right",{x:r.px(10)-8,y:o,group:"pingpong",sortY:n}),r.spot("pingpong",13,7,"left",{x:r.px(13)+8,y:o,group:"pingpong",sortY:n});for(let s of[13,14])r.furn("arcade",s,2,void 0,{order:.3}),r.spot("arcade",s,3,"up",{dy:-3});return r.furn("bookshelf",10,2,void 0,{order:.3}),r.spot("shelf",10,3,"up",{dx:8,dy:-2}),r.furn("binder_shelf",12,2,void 0,{order:.31}),r.furn("plant_small",1,2,"fern",{order:.2}),r.furn("plant_tall",6,2,"palm",{order:.21}),r.furn("printer",1,10,void 0,{order:.3}),r.furn("floor_lamp",1,7,void 0,{order:.32}),r.furn("plant_tall",14,10,"monstera",{order:.22}),["red","blue","yellow"].forEach((s,a)=>{r.seat("beanbag","beanbag",6+a*2,9,"down",s,{order:.6+a*.02})}),r.spot("talk",11,9,"right",{group:"talk:lounge",dx:-1}),r.spot("talk",12,9,"left",{group:"talk:lounge",dx:1}),r.spot("watch",10,5,"down",{group:"watch:pingpong",dx:2}),r.spot("watch",12,5,"down",{group:"watch:pingpong",dx:-2}),r.build()}function qr(r){return Ue+Math.floor(Math.max(0,r)/2)}function bo(r){return Math.max(0,r)%2===0?"north":"south"}function Ur(r,e){return{x:r*U,y:e==="north"?fo:De,w:U,h:qe}}function Fl(r){return Ur(qr(r),bo(r))}function un(r,e){return(r-Ue)*2+(e==="north"?0:1)}function Yr(r){let e=0;for(let t of r)e=Math.max(e,Math.floor(Math.max(0,t)/2));return Ue+e+1}function Hl(r){return{x:0,y:0,w:r*U,h:ue}}function Je(r,e,t){return e>=r.x&&t>=r.y&&e<r.x+r.w&&t<r.y+r.h}function nh(r){if(r?.closest?.('dialog, [popover], [role="dialog"], [aria-modal="true"]'))return!0;if(typeof document>"u")return!1;if(document.querySelector('dialog[open], :not(dialog)[aria-modal="true"]'))return!0;try{return!!document.querySelector(":popover-open")}catch{return!1}}function Wl(r,e,t){let o=new Map,n=0,s=0,a=!1,i=null,l=0,d=null,c={t:0,x:0,y:0};r.style.touchAction="none",r.style.cursor="grab";let u=x=>{let A=r.getBoundingClientRect();return{x:x.clientX-A.left,y:x.clientY-A.top}},f=x=>{if(x.button!==0&&x.pointerType==="mouse")return;let A=u(x);o.set(x.pointerId,A);try{r.setPointerCapture(x.pointerId)}catch{}if(o.size===1)n=A.x,s=A.y,a=!1;else if(o.size===2){let[C,S]=[...o.values()];i={dist:Math.hypot(C.x-S.x,C.y-S.y)||1,zoom:e.zoom,cx:(C.x+S.x)/2,cy:(C.y+S.y)/2},a=!0,t.interact()}},h=x=>{let A=u(x),C=o.get(x.pointerId);if(!C){x.pointerType==="mouse"&&t.hover(A.x,A.y,!0);return}if(o.set(x.pointerId,A),i&&o.size>=2){let[S,I]=[...o.values()],O=Math.hypot(S.x-I.x,S.y-I.y)||1,E=(S.x+I.x)/2,z=(S.y+I.y)/2;e.panBy(E-i.cx,z-i.cy),e.zoomAt(i.zoom*(O/i.dist),E,z,Date.now(),!1),i.cx=E,i.cy=z;return}!a&&Math.hypot(A.x-n,A.y-s)>5&&(a=!0,r.style.cursor="grabbing",t.interact()),a&&e.panBy(A.x-C.x,A.y-C.y)},p=x=>{let A=u(x);if(!o.delete(x.pointerId))return;if(i&&o.size<2){i=null,e.settle(Date.now());return}if(o.size>0)return;if(r.style.cursor="grab",a){a=!1;return}let S=t.pick(A.x,A.y);if(x.pointerType!=="mouse"){let I=performance.now();if(I-c.t<320&&Math.hypot(A.x-c.x,A.y-c.y)<24){t.doubleClick(S),c={t:0,x:0,y:0};return}c={t:I,x:A.x,y:A.y}}t.click(S,A)},m=x=>{o.delete(x.pointerId),o.size<2&&(i=null),o.size||(a=!1,r.style.cursor="grab")},b=()=>t.hover(0,0,!1),v=x=>{let A=u(x);t.doubleClick(t.pick(A.x,A.y))},k=x=>{if(!x.ctrlKey&&!x.metaKey)return;x.preventDefault();let A=u(x);t.interact();let C=x.deltaMode===1?x.deltaY*33:x.deltaMode===2?x.deltaY*400:x.deltaY;if(x.ctrlKey){e.zoomAt(e.zoom*Math.exp(-C*.012),A.x,A.y,Date.now(),!1),d&&clearTimeout(d),d=setTimeout(()=>e.settle(Date.now()),180);return}l+=C,Math.abs(l)>=50&&(t.zoomStep(l<0?1:-1,A.x,A.y),l=0)},w=x=>{if(x.defaultPrevented||x.ctrlKey||x.metaKey||x.altKey||t.active&&!t.active()||t.keys&&!t.keys())return;let A=x.target;if(A&&(A.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(A.tagName)||A.getAttribute?.("role")==="radio")||nh(A))return;let C=0,S=0;switch(x.key){case"ArrowLeft":case"a":case"A":C=90;break;case"ArrowRight":case"d":case"D":C=-90;break;case"ArrowUp":case"w":case"W":S=90;break;case"ArrowDown":case"s":case"S":S=-90;break;case"+":case"=":t.zoomStep(1),x.preventDefault();return;case"-":case"_":t.zoomStep(-1),x.preventDefault();return;case"0":t.overview(),x.preventDefault();return;default:return}x.preventDefault(),t.interact(),e.panBy(C,S)};return r.addEventListener("pointerdown",f),r.addEventListener("pointermove",h),r.addEventListener("pointerup",p),r.addEventListener("pointercancel",m),r.addEventListener("pointerleave",b),r.addEventListener("dblclick",v),r.addEventListener("wheel",k,{passive:!1}),window.addEventListener("keydown",w),()=>{r.removeEventListener("pointerdown",f),r.removeEventListener("pointermove",h),r.removeEventListener("pointerup",p),r.removeEventListener("pointercancel",m),r.removeEventListener("pointerleave",b),r.removeEventListener("dblclick",v),r.removeEventListener("wheel",k),window.removeEventListener("keydown",w),d&&clearTimeout(d)}}function zl(r,e){return e?{...r,serverTime:r.serverTime+e,agents:r.agents.map(t=>{let o={...t,statusSince:t.statusSince+e};return t.shells&&(o.shells=t.shells.map(n=>({...n,startedAt:n.startedAt+e}))),o})}:r}var gt=r=>r<0?0:r>1?1:r;function rh(r){return 1+2.70158*Math.pow(r-1,3)+1.70158*Math.pow(r-1,2)}function sh(r){return(1.70158+1)*r*r*r-1.70158*r*r}function Nl(r){return 1-Math.pow(1-r,3)}var go={floor:1,walls:1,sign:1,mode:"none",p:1};function lt(r,e){return r==="building"?{floor:gt(e/.4),walls:Nl(gt((e-.22)/.3)),sign:Nl(gt((e-.84)/.16)),mode:"build",p:e}:r==="dismantling"?{floor:1-gt((e-.7)/.3),walls:1-gt((e-.47)/.25),sign:1-gt(e/.15),mode:"dismantle",p:e}:go}function jl(r,e){if(r.mode==="build"){let t=gt((r.p-(.48+e*.36))/.13);return t<=0?0:t>=1?1:Math.max(0,rh(t))}if(r.mode==="dismantle"){let t=gt((r.p-(1-e)*.33)/.12);return t<=0?1:t>=1?0:Math.max(0,1-sh(t))}return 1}function Gl(r,e,t,o){return(r+e*.8)/(t+o*.8)}var Kl='ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif',Xr=`800 11.5px ${Kl}`,ah=22,ih=900,lh=42,Jr;function fn(){return Jr===void 0&&(Jr=typeof matchMedia=="function"?matchMedia("(prefers-reduced-motion: reduce)"):null),!!Jr?.matches}function Zr(r,e){return Math.max(0,Math.min(1,(e-r.start)/300,(r.end-e)/600))}function ql(r,e){let t=document.createElement("canvas");t.width=r[0].length,t.height=r.length;let o=t.getContext("2d");return r.forEach((n,s)=>{for(let a=0;a<n.length;a++){let i=e[n[a]];i&&(o.fillStyle=i,o.fillRect(a,s,1,1))}}),t}var dh=[["..kkkkk..",".kRbwbrk.","kRRbwbRrk","kRRbwbRrk","kRRRRRRrk","kmmmmmmmk","kMMMMMMMk",".kkkkkkk."],["..kkkkk..",".kRRRwbk.","kRRRRRwbk","kRRRRRwbk","kRRRRRRrk","kmmmmmmmk","kMMMMMMMk",".kkkkkkk."],["..kkkkk..",".kddddek.","kdddddddk","kdddddddk","kdddddeek","kmmmmmmmk","kMMMMMMMk",".kkkkkkk."],["..kkkkk..",".kbwRRrk.","kbwRRRRrk","kbwRRRRrk","kRRRRRRrk","kmmmmmmmk","kMMMMMMMk",".kkkkkkk."]],ch={k:"#3a1012",R:"#ff3b3b",r:"#c4161f",b:"#ff9a9a",w:"#fff4f4",d:"#9b161d",e:"#6d0d12",m:"#8d96a6",M:"#5c6372"},uh=[".kkkkkkk.","krrrrrrrk","krrrwrrrk","krrrwrrrk","krrrwrrrk","krrrrrrrk","krrrwrrrk","krrrrrrrk",".kkkkkkk.","...krk...","....k...."],fh={k:"#4a0d10",r:"#e5383b",w:"#ffffff"},hh=null,ph=null;function mh(){return hh??=dh.map(r=>ql(r,ch))}function bh(){return ph??=ql(uh,fh)}function gh(r){return Math.min(3,Math.floor(((r+.125)%1+1)%1*4))}function yh(r){return Math.max(0,Math.cos(r*Math.PI*2))}var Vl=new Map;function $l(r){let e=Vl.get(r);if(e)return e;e=document.createElement("canvas"),e.width=r,e.height=r;let t=e.getContext("2d"),o=t.createRadialGradient(r/2,r/2,0,r/2,r/2,r/2);return o.addColorStop(0,"rgba(255,36,48,0.75)"),o.addColorStop(.45,"rgba(255,36,48,0.3)"),o.addColorStop(1,"rgba(255,36,48,0)"),t.fillStyle=o,t.fillRect(0,0,r,r),Vl.set(r,e),e}function vh(r){return{room:{x:r.x*16,y:r.y*16,w:r.w*16,h:r.h*16},floor:{x:(r.x+.5)*16,y:(r.y+2)*16,w:(r.w-1)*16,h:(r.h-3)*16}}}var hn=class{acc=new Map;visibleRoom(e,t,o){let n=e.rooms.get(t.roomId);if(!n||!n.present||n.phase==="dismantling")return null;let s=vh(n.layout.rect),a=s.room;return a.x>o.x1||a.x+a.w<o.x0||a.y-8>o.y1||a.y+a.h<o.y0?null:s}drawFloor(e,t,o,n){if(!t.roomFx.active.size)return;let s=fn();for(let a of t.roomFx.active.values()){if(a.kind!=="alarm"||o>=a.end)continue;let i=this.visibleRoom(t,a,n);if(!i)continue;let l=s?.5:.5+.5*Math.sin((o-a.start)/1100*Math.PI*2),d=i.floor;e.globalAlpha=Zr(a,o)*(.08+.09*l),e.fillStyle="#ff2a36",e.fillRect(d.x,d.y,d.w,d.h)}e.globalAlpha=1}emit(e,t,o,n,s){if(!t.roomFx.active.size){this.acc.size&&this.acc.clear();return}let a=fn();for(let[i,l]of t.roomFx.active){if(l.kind!=="party"||o>=l.end||a){this.acc.delete(i);continue}let d=this.visibleRoom(t,l,s);if(!d)continue;let c=Math.min(1,(l.end-o)/2e3)*(o-l.start<1500?1.6:1),u=(this.acc.get(i)??0)+Math.min(.1,n)*lh*c,f=d.floor,h=d.room.y+4;for(;u>=1;){u-=1;let p=h+Math.random()*6;e.confettiFall(f.x+2+Math.random()*(f.w-4),p,f.y+f.h-4-p)}this.acc.set(i,u)}for(let i of this.acc.keys())t.roomFx.active.has(i)||this.acc.delete(i)}drawLights(e,t,o,n,s){if(!t.roomFx.active.size)return;let a=fn();for(let i of t.roomFx.active.values()){if(i.kind!=="alarm"||n>=i.end)continue;let l=Zr(i,n),d=this.visibleRoom(t,i,s);d&&this.drawBeacons(e,d,n-i.start,l,a);let c=i.agentId?o.get(i.agentId):void 0;if(c?.visible){let u=bh(),f=a?0:Math.round(Math.abs(Math.sin((n-i.start)/260))*2);e.globalAlpha=l,e.drawImage(u,Math.round(c.x+4),Math.round(c.y-u.height-1-f)),e.globalAlpha=1}}}drawBeacons(e,t,o,n,s){let a=mh(),i=t.room,l=t.floor,d=[i.x+4,i.x+i.w-4],c=s?0:o/ih,u=h=>s?.6:yh(c+h*.5);if(!s){e.save(),e.beginPath(),e.rect(i.x,i.y,i.w,i.h),e.clip();let h=$l(128),p=l.x+l.w/2,m=l.y+l.h/2;for(let b=0;b<2;b++){let v=c*Math.PI*2+b*Math.PI;e.globalAlpha=.3*n,e.drawImage(h,Math.round(p+Math.cos(v)*l.w*.3-64),Math.round(m+Math.sin(v)*l.h*.3-64))}e.restore()}let f=$l(48);for(let[h,p]of d.entries())e.globalAlpha=(.25+.75*u(h))*n,e.drawImage(f,Math.round(p-24),Math.round(i.y+3-24));e.globalAlpha=n;for(let[h,p]of d.entries()){let m=a[s?0:gh(c+h*.5)],b=Math.round(p-m.width/2),v=Math.round(i.y+7-m.height);if(e.drawImage(m,b,v),!s&&u(h)>.75){e.fillStyle="#ff6b6b";let k=v+2;e.fillRect(b-4,k,3,1),e.fillRect(b+m.width+1,k,3,1),e.fillRect(b-2,k-3,1,1),e.fillRect(b-3,k-4,1,1),e.fillRect(b+m.width+1,k-3,1,1),e.fillRect(b+m.width+2,k-4,1,1),e.fillRect(b+Math.floor(m.width/2),v-3,1,2)}}e.globalAlpha=1}};function Ul(r,e,t,o,n,s,a,i){let l=Zr(e,s);if(l<=0)return null;let d=fn(),c=e.kind==="party",u=c?"\u{1F389}":"\u{1F6A8}",f=d?0:Math.max(0,1-(s-e.start)/260),h=!d&&c?Math.sin((s-e.start)/320)*1.5:0,p=Math.round(o-f*10+h),m=6,b=n>=70?a(Xr,`${u} ${e.text}`,n-24-2*m):"";r.save(),r.globalAlpha=l,r.font=Xr,r.textBaseline="middle",r.textAlign="center";let v=d?0:.5+.5*Math.sin((s-e.start)/700*Math.PI*2),k=c?"#ffcf3a":v>.5?"#ef3340":"#c8202e",w=c?"#c98a12":"#7a0d16",x=c?"#3a2606":"#ffffff";if(!b||b==="\u2026")return r.fillStyle="rgba(16,20,32,0.25)",r.beginPath(),r.arc(t,p+11+1.5,11,0,Math.PI*2),r.fill(),r.fillStyle=k,r.beginPath(),r.arc(t,p+11,11,0,Math.PI*2),r.fill(),r.font=`13px ${Kl}`,r.fillText(u,t,p+11+1),r.restore(),{x:t-11,y:p,w:22,h:22};let A=i(Xr,b),C=Math.round(A+24+2*m),S=Math.round(t-C/2),I=ah,O=E=>{r.beginPath(),r.moveTo(S,p+E),r.lineTo(S+C,p+E),r.lineTo(S+C-m,p+E+I/2),r.lineTo(S+C,p+E+I),r.lineTo(S,p+E+I),r.lineTo(S+m,p+E+I/2),r.closePath()};if(r.fillStyle="rgba(16,20,32,0.28)",O(2),r.fill(),r.fillStyle=w,O(1),r.fill(),r.fillStyle=k,O(0),r.fill(),c){let E=["#ff4d6d","#3fa7ff","#3ddc84","#b06bff"];for(let z=0,V=S+m+6;V<S+C-m-6;z++,V+=9)r.fillStyle=E[z%E.length],r.beginPath(),r.moveTo(V-3,p),r.lineTo(V+3,p),r.lineTo(V,p+4),r.closePath(),r.fill()}return r.fillStyle=x,r.fillText(b,Math.round(t),p+I/2+1),r.restore(),{x:S,y:p,w:C,h:I}}var je='ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif',pn=`600 10.5px ${je}`,$t=`500 11.5px ${je}`,Qr=`500 10.5px ${je}`,kh=`800 12px ${je}`,Yl=`700 8px ${je}`,yo=`700 8px ${je}`,mn=`700 12px ${je}`,Xl=`600 11px ${je}`,xh=`600 9.5px ${je}`,Jl=r=>`700 ${r}px ${je}`,wh=220,Sh=340,Mh=20,Zl=15,bn=4e3,Ah=14,Rh=1.8,Ql=.6,Ch=1,Th=4,ed={"core:recepcao":g("Recep\xE7\xE3o"),"core:banheiros":g("Banheiros"),"core:copa":g("Copa"),"core:lounge":g("Lounge")},td=170,Ih=17,gn="\u23F3",ad="#161b26",od="CODEX";function nd(r,e,t,o,n,s){r.beginPath(),r.moveTo(e+s,t),r.lineTo(e+o-s,t),r.lineTo(e+o,t+s),r.lineTo(e+o,t+n-s),r.lineTo(e+o-s,t+n),r.lineTo(e+s,t+n),r.lineTo(e,t+n-s),r.lineTo(e,t+s),r.closePath()}function rd(r,e,t,o,n){if(r.beginPath(),r.arc(e,t,o,0,Math.PI*2),n.provider==="codex"){r.fillStyle=ad,r.fill(),r.lineWidth=Math.max(1.2,o*.55),r.strokeStyle=n.color,r.beginPath(),r.arc(e,t,o-r.lineWidth/2,0,Math.PI*2),r.stroke();return}r.fillStyle=n.color,r.fill()}function Ph(r){let e=/^#?([0-9a-f]{6})$/i.exec(r);if(!e)return .5;let t=parseInt(e[1],16);return(.2126*(t>>16&255)+.7152*(t>>8&255)+.0722*(t&255))/255}function _h(r){return r.icon==="storm"?13+rn:r.mode==="wait"||r.mode==="shell"||r.icon?13:0}function Eh(r){let e=(r??"").trim().replace(/^precisa de você:?\s*/i,"");return e?e.charAt(0).toUpperCase()+e.slice(1):g("Responder no terminal")}function Lh(r,e,t){let o=r.map((a,i)=>i).sort((a,i)=>r[i].prio-r[a].prio||r[i].changedAt-r[a].changedAt),n=new Set,s=new Map;for(let a of o){if(n.size>=t)break;let i=s.get(r[a].room)??0;i>=e||(s.set(r[a].room,i+1),n.add(a))}return n}var vo=class{constructor(e,t,o,n){this.ctx=e;this.sim=t;this.renderer=o;this.camera=n}ctx;sim;renderer;camera;widths=new Map;fitted=new Map;placed=[];items=[];bubblePool=[];labelPool=[];nb=0;nl=0;rationIn=[];rationIdx=[];k=1;ox=0;oy=0;zoom=1;resetCaches(){this.widths.clear(),this.fitted.clear()}measure(e,t){let o=`${e}|${t}`,n=this.widths.get(o);return n===void 0&&(this.widths.size>4e3&&this.widths.clear(),this.ctx.font=e,n=this.ctx.measureText(t).width,this.widths.set(o,n)),n}fit(e,t,o){let n=`${e}|${o}|${t}`,s=this.fitted.get(n);if(s!==void 0)return s;this.fitted.size>2e3&&this.fitted.clear();let a=t;if(this.measure(e,t)>o){let i=0,l=t.length;for(;i<l;){let d=i+l+1>>1;this.measure(e,`${t.slice(0,d).trimEnd()}\u2026`)<=o?i=d:l=d-1}a=i>0?`${t.slice(0,i).trimEnd()}\u2026`:""}return this.fitted.set(n,a),a}sx(e){return e*this.k+this.ox}sy(e){return e*this.k+this.oy}overlaps(e,t,o,n){let s=this.placed;for(let a=0;a<s.length;a+=4)if(e<s[a]+s[a+2]&&e+o>s[a]&&t<s[a+1]+s[a+3]&&t+n>s[a+1])return!0;return!1}place(e,t,o,n){this.placed.push(e,t,o,n)}draw(e,t,o){let{ctx:n,camera:s}=this,a=s.dpr;n.setTransform(a,0,0,a,0,0),n.textBaseline="middle",this.placed.length=0;let i=s.transform();this.k=i.scale/a,this.ox=i.ox/a,this.oy=i.oy/a,this.nb=0,this.nl=0;let l=this.zoom=s.zoom,d=s.viewW,c=s.viewH;if(o.room){let m=this.sim.rooms.get(o.room);if(m&&m.present){let b=m.layout.rect,v=this.sx(b.x*16),k=this.sy(b.y*16),w=this.sx((b.x+b.w)*16),x=this.sy((b.y+b.h)*16);n.save(),n.strokeStyle=m.theme.accent,n.lineWidth=2.5,n.globalAlpha=.85+Math.sin(e/300)*.15,n.beginPath(),n.roundRect(v-2,k-2,w-v+4,x-k+4,6),n.stroke(),n.restore()}}this.drawRoomTexts(e,l),this.drawFxBanners(e,l);let u=this.items;u.length=0;let f=this.renderer.heads,h=t.showNames&&l>=.99;for(let m of this.sim.people()){let b=f.get(m.id);if(!b||!b.visible)continue;let v=this.sx(b.x),k=this.sy(b.y);if(v<-120||v>d+120||k<-60||k>c+80)continue;let w=o.agent===m.id,x=o.hover===m.id,A=m===this.sim.visitor,C=w||x||m.mode==="wait"||h||A,S=C&&this.labelAbove(m),I=this.bubbleFor(m,b,e,t,w,x);if(I&&(I.extraLift=S?Zl+3:0,u.push(I)),C){let O=w?100:x?95:A?92:m.mode==="wait"?90:m.info.kind==="main"?50:40,E=this.labelPool[this.nl];E?(E.ch=m,E.head=b,E.prio=O,E.above=S):this.labelPool[this.nl]=E={type:"label",ch:m,head:b,prio:O,above:S,compact:!1,x:0,y:0,w:0,h:0},E.compact=l<2.5&&!w&&!x,this.nl++,u.push(E)}}this.ration(l),u.sort((m,b)=>b.prio-m.prio||(m.type===b.type?m.head.feetY-b.head.feetY:m.type==="bubble"?-1:1));let p=0;for(let m of u)(m.type==="bubble"?this.placeBubble(m):this.placeLabel(m))&&(u[p++]=m);u.length=p;for(let m=u.length-1;m>=0;m--){let b=u[m];b.type==="bubble"?this.drawBubble(b,e):this.drawLabel(b,o)}this.drawChats(e),this.drawFloaters(e),n.textBaseline="alphabetic"}labelAbove(e){if(!e.seated||e.dir!=="down"||!e.atSpot)return!1;let t=this.sim.spots.get(e.atSpot);return!!t&&t.kind==="desk"}ration(e){let t=this.items;if(e<Ql){let a=0;for(let i of t){if(i.type==="bubble"){if(i.tone==="info"&&i.prio<75||i.tone==="say")continue;i.chip=!0}t[a++]=i}t.length=a;return}if(e>=Rh)return;let o=this.rationIn,n=this.rationIdx;o.length=0,n.length=0;for(let a of t){if(a.type!=="bubble"||a.tone!=="info"&&a.tone!=="shell"&&a.tone!=="say"||a.prio>=75)continue;let i=a.ch;o.push({room:`${Math.floor(i.tx/U)}:${i.ty<ae?"n":i.ty<De?"c":"s"}`,prio:a.prio,changedAt:a.changedAt}),n.push(a)}if(!n.length)return;let s=Lh(o,Ch,Th);for(let a=0;a<n.length;a++)s.has(a)||(n[a].chip=!0)}drawRoomTexts(e,t){let{camera:o}=this,n=o.viewW,s=o.viewH,a=U*16*t;for(let i of this.renderer.areas.values()){let l=i.room,d=i.layout.rect,c=l?lt(l.phase,l.progress(e)):null,u=this.renderer.signRect(i),f=l?l.info.name:i.id==="core:recepcao"?"Habblaud":null,h=!!u&&u.h*t>=Ah;if(h&&u&&f&&(!c||c.sign>=1)){let b=this.sx(u.x),v=this.sy(u.y),k=u.w*t,w=u.h*t;b+k>0&&b<n&&v+w>0&&v<s&&(this.drawSignText(f,b,v,k,w,this.renderer.signIsDark(i),l?.accounts??[]),this.place(b,v,k,w))}if(l?h:t>=1.4)continue;let p=this.sx((d.x+d.w/2)*16),m=this.sy(d.y*16+6);if(!(p<-200||p>n+200||m<-40||m>s+40))if(l){if(!l.present||l.ghost||c&&c.walls<.6)continue;this.drawRoomPill(l.info.name,p,m,a-8,l.accounts,this.countIn(l.id),l.theme.accent,l.lightOn)}else ed[i.id]&&this.drawCorePill(ed[i.id],p,m,a-8)}}iconLift(e){let t=_h(e);return this.sim.roomFx.active.size&&this.sim.roomFx.alarmOwner(e.id,this.sim.now)?Math.max(t,13):t}drawFxBanners(e,t){let o=this.sim.roomFx.active;if(!o.size)return;let{camera:n}=this;for(let s of o.values()){let a=this.sim.rooms.get(s.roomId);if(!a||!a.present||e>=s.end)continue;let i=a.layout.rect,l=this.sx((i.x+i.w/2)*16),d=this.sy((i.y+2)*16)+4;if(l<-200||l>n.viewW+200||d<-40||d>n.viewH+40)continue;let c=Ul(this.ctx,s,l,d,i.w*16*t-12,e,(u,f,h)=>this.fit(u,f,h),(u,f)=>this.measure(u,f));c&&this.place(c.x,c.y,c.w,c.h)}}countIn(e){let t=0;for(let o of this.sim.chars.values())o.roomId===e&&!o.leaving&&t++;return t}drawSignText(e,t,o,n,s,a,i){let{ctx:l}=this,d=Math.min(18,Math.max(7,Math.floor(s*.72))),c=Jl(d);for(;d>7&&this.measure(c,e)>n-4;)d--,c=Jl(d);let u=this.fit(c,e,n-4);l.font=c,l.textAlign="center";let f=Math.round(t+n/2),h=Math.round(o+s/2)+.5;l.fillStyle=a?"rgba(0,0,0,0.35)":"rgba(255,255,255,0.45)",l.fillText(u,f,h+1),l.fillStyle=a?"#f5f1e6":"#26303e",l.fillText(u,f,h),l.textAlign="left";let p=Math.max(2.5,Math.min(4,s*.22)),m=t+n+p+3;for(let b of i){let v=this.sim.accounts.get(b);v&&(rd(l,m,o+s/2,p,v),l.beginPath(),l.arc(m,o+s/2,p,0,Math.PI*2),l.lineWidth=1,l.strokeStyle="rgba(20,24,36,0.65)",l.stroke(),m+=p*2+2)}}drawRoomPill(e,t,o,n,s,a,i,l){let{ctx:d}=this,c=s.filter(C=>this.sim.accounts.has(C)),u=a>0?String(a):"",f=u?this.measure(pn,u)+14:0,h=this.fit(mn,e,Math.min(180,n-(18+c.length*10+f)));if(h.length<Math.min(7,e.length)){let C=this.fit(mn,e,n-18);C.length>=4&&(h=C,c=[],u="",f=0)}let p=18+c.length*10+f,m=h!==e&&h.length<4,b=m?0:this.measure(mn,h),v=Math.round(m?Math.max(12,10+f+c.length*10):b+p),k=22,w=Math.round(t-v/2),x=Math.round(o-k-4);d.save(),d.globalAlpha=l?1:.8,d.fillStyle="rgba(16,20,32,0.28)",d.beginPath(),d.roundRect(w,x+2,v,k,7),d.fill(),d.fillStyle="rgba(22,27,40,0.9)",d.beginPath(),d.roundRect(w,x,v,k,7),d.fill(),d.fillStyle=i,d.beginPath(),d.roundRect(w,x,4,k,[7,0,0,7]),d.fill();let A=w+10;m||(d.font=mn,d.fillStyle="#f3f5fa",d.fillText(h,w+10,x+k/2+1),A=w+10+b+8);for(let C of c)rd(d,A+3,x+k/2,3.5,this.sim.accounts.get(C)),A+=10;u&&(d.fillStyle="rgba(255,255,255,0.14)",d.beginPath(),d.roundRect(A+2,x+4,f-4,k-8,5),d.fill(),d.font=pn,d.fillStyle="#dfe5f2",d.fillText(u,A+7,x+k/2+.5)),d.restore(),this.place(w,x,v,k)}drawCorePill(e,t,o,n){let{ctx:s}=this,a=this.measure(Xl,e)<=n-14?Xl:xh,i=this.fit(a,e,n-14);if(i.length<3)return;let l=this.measure(a,i),d=Math.round(l+14),c=18,u=Math.round(t-d/2),f=Math.round(o-c-4);s.fillStyle="rgba(22,27,40,0.62)",s.beginPath(),s.roundRect(u,f,d,c,6),s.fill(),s.font=a,s.fillStyle="#e8ecf5",s.fillText(i,u+7,f+c/2+1),this.place(u,f,d,c)}takeBubble(e,t,o,n,s,a,i,l){let d=this.bubblePool[this.nb];return d?(d.ch=e,d.head=t,d.icon=o,d.text=n,d.tone=s,d.prio=a,d.alpha=i,d.chip=!1,d.extraLift=0,d.changedAt=l,d.lifted=!1):(d={type:"bubble",ch:e,head:t,icon:o,text:n,tone:s,prio:a,alpha:i,chip:!1,extraLift:0,changedAt:l,x:0,y:0,w:0,h:0,fitted:"",lifted:!1},this.bubblePool[this.nb]=d),this.nb++,d}bubbleFor(e,t,o,n,s,a){if(n.bubbles==="none")return null;if(e.mode==="wait")return this.takeBubble(e,t,"\u270B",this.sim.visit?g("Esperando o dono"):Eh(e.info.waitingFor),"alert",100,1,o);if(e.bubbleText&&o<e.bubbleUntil){let d=Math.min(1,(o-e.bubbleAt)/150,(e.bubbleUntil-o)/400);return this.takeBubble(e,t,e.bubbleIcon,e.bubbleText,"deliver",90,d,e.bubbleAt)}if(e.sayText&&o<e.sayUntil&&!e.leaving){let d=Math.min(1,(o-e.sayAt)/120,(e.sayUntil-o)/300);return this.takeBubble(e,t,Oh(e.sayText),e.sayText,"say",55,d,e.sayAt)}let i=e.info.activity;if(e.mode==="shell"&&e.shellSince>0&&!e.leaving){let d=this.shellBubble(e,t,o,n,s,a);if(d)return d}if(!i||e.leaving)return null;let l=o-e.activityChangedAt;if(s)return this.takeBubble(e,t,i.icon,i.text,"info",80,1,e.activityChangedAt);if(a)return this.takeBubble(e,t,i.icon,i.text,"info",75,1,e.activityChangedAt);if(n.bubbles==="all"&&e.mode==="work")return this.takeBubble(e,t,i.icon,i.text,"info",l<bn?50:30,1,e.activityChangedAt);if(l<bn&&e.activityChangedAt>0){let d=Math.min(1,l/150,(bn-l)/500);return this.takeBubble(e,t,i.icon,i.text,"info",50,d,e.activityChangedAt)}return null}shellBubble(e,t,o,n,s,a){if(o-e.activityChangedAt<bn&&e.activityChangedAt>e.shellEnteredAt+500&&!s&&!a)return null;let l=this.shellText(e,o);if(s)return this.takeBubble(e,t,gn,l,"shell",80,1,e.shellEnteredAt);if(a)return this.takeBubble(e,t,gn,l,"shell",75,1,e.shellEnteredAt);if(n.bubbles==="all")return this.takeBubble(e,t,gn,l,"shell",45,1,e.shellEnteredAt);let d=Rl(o-e.shellEnteredAt,Vr(e.info.seed,0,3)*9e3);return d>.01?this.takeBubble(e,t,gn,l,"shell",50,d,e.shellEnteredAt):null}shellText(e,t){if(this.sim.visit)return e.shellLabel;let o=t-e.shellSince,n=Ml(o);return(n!==e.shellTextKey||!e.shellText)&&(e.shellTextKey=n,e.shellText=Al(e.shellLabel,o)),e.shellText}layoutBubble(e){let{camera:t}=this,o=Math.max(1,this.iconLift(e.ch))*this.zoom+e.extraLift,n=this.sx(e.head.x),s=this.sy(e.head.y),a=e.tone==="say",i=e.icon&&!a?this.measure($t,e.icon)+4:0;if(e.chip||!e.text)e.fitted="",e.w=Math.round(Math.max(20,(a?this.measure($t,e.icon)+4:i)+10));else if(a)e.fitted=this.fit(Qr,e.text,td-14),e.w=Math.round(Math.min(td,this.measure(Qr,e.fitted)+14));else{let l=e.tone==="alert"?Sh:wh;e.fitted=this.fit($t,e.text,l-16-i),e.w=Math.round(Math.min(l,this.measure($t,e.fitted)+i+14))}e.h=a&&!e.chip?Ih:Mh,e.x=Math.max(4,Math.min(t.viewW-e.w-4,Math.round(n-e.w/2))),e.y=Math.round(s-o-e.h-6)}placeBubble(e){if(this.layoutBubble(e),!this.overlaps(e.x,e.y,e.w,e.h))return this.place(e.x,e.y,e.w,e.h),!0;if(e.tone==="alert"){let t=e.y-e.h-6;return this.overlaps(e.x,t,e.w,e.h)||(e.y=t,e.lifted=!0),this.place(e.x,e.y,e.w,e.h),!0}return!e.chip&&(e.chip=!0,this.layoutBubble(e),!this.overlaps(e.x,e.y,e.w,e.h))?(this.place(e.x,e.y,e.w,e.h),!0):!1}drawBubble(e,t){let{ctx:o}=this,{x:n,y:s,w:a,h:i}=e,l=this.sx(e.head.x),d=e.tone,c=d==="alert"?"#ffcf4a":d==="deliver"?"#e2f0ff":d==="shell"?"#1d2433":d==="say"?"#ffffff":"#fffdf8",u=d==="alert"?"#c58f10":d==="deliver"?"#7aa7d9":d==="shell"?"#4b5d7e":d==="say"?"rgba(40,48,66,0.38)":"rgba(40,48,66,0.22)",f=d==="alert"?"#3b2a00":d==="deliver"?"#17324f":d==="shell"?"#b9f6b4":d==="say"?"#1d2330":"#232a36",h=d==="alert"?1+Math.sin(t/160)*.035:1;if(o.save(),o.globalAlpha=e.alpha,e.lifted){let m=Math.max(n+8,Math.min(n+a-8,Math.round(l)));o.strokeStyle=u,o.lineWidth=1.5,o.beginPath(),o.moveTo(m+.5,s+i),o.lineTo(m+.5,s+2*i+11),o.stroke()}h!==1&&(o.translate(l,s+i),o.scale(h,h),o.translate(-l,-(s+i)));let p=Math.max(n+8,Math.min(n+a-8,Math.round(l)));if(o.fillStyle="rgba(16,20,32,0.22)",o.beginPath(),o.roundRect(n,s+2,a,i,7),o.fill(),o.fillStyle=c,o.strokeStyle=u,o.lineWidth=1,o.beginPath(),o.roundRect(n+.5,s+.5,a-1,i-1,7),o.fill(),o.stroke(),o.beginPath(),o.moveTo(p-4.5,s+i-1),o.lineTo(p,s+i+5),o.lineTo(p+4.5,s+i-1),o.closePath(),o.fill(),o.beginPath(),o.moveTo(p-4.5,s+i-.5),o.lineTo(p,s+i+5),o.lineTo(p+4.5,s+i-.5),o.stroke(),o.fillStyle=c,o.fillRect(p-4,s+i-2,8,2),o.font=d==="say"&&!e.chip?Qr:$t,o.fillStyle=f,d==="say"&&!e.chip&&e.fitted)o.textAlign="center",o.fillText(e.fitted,n+a/2,s+i/2+1),o.textAlign="left";else if(e.chip||!e.fitted)o.textAlign="center",o.fillText(e.icon||"\u2026",n+a/2,s+i/2+1),o.textAlign="left";else{let m=n+7;e.icon&&(o.fillText(e.icon,m,s+i/2+1),m+=this.measure($t,e.icon)+4),o.fillText(e.fitted,m,s+i/2+1)}o.restore()}drawChats(e){let{ctx:t}=this;for(let o of this.sim.chars.values()){if(!o.chatEmoji||e>o.chatUntil)continue;let n=this.renderer.heads.get(o.id);if(!n||!n.visible)continue;let s=this.sx(n.x),a=this.sy(n.y),i=Math.min(1,(o.chatUntil-e)/300,1-(o.chatUntil-e-1e3)/200),l=12,d=o.dir==="left"?-1:1,c=Math.round(s+d*12),u=Math.round(a-16-(1-Math.min(1,i))*4);t.save(),t.globalAlpha=Math.max(0,Math.min(1,i)),t.fillStyle="rgba(16,20,32,0.2)",t.beginPath(),t.arc(c,u+1.5,l,0,Math.PI*2),t.fill(),t.fillStyle="#ffffff",t.beginPath(),t.arc(c,u,l,0,Math.PI*2),t.moveTo(c-d*4,u+l-2),t.lineTo(c-d*9,u+l+4),t.lineTo(c-d*1,u+l-1),t.fill(),t.font=`14px ${je}`,t.textAlign="center",t.fillText(o.chatEmoji,c,u+1),t.textAlign="left",t.restore()}}drawFloaters(e){let t=this.sim.social.floaters;if(!t.length||this.zoom<Ql)return;let{ctx:o}=this;o.save(),o.font=kh,o.textAlign="center",o.lineJoin="round";for(let n of t){let s=this.renderer.heads.get(n.charId);if(!s||!s.visible||e<n.at)continue;let a=Math.min(1,(e-n.at)/(n.until-n.at)),i=Math.round(this.sx(s.x)+10*this.zoom+12),l=Math.round(this.sy(s.y)+4*this.zoom-a*24);o.globalAlpha=a<.12?a/.12:Math.max(0,1-Math.max(0,a-.6)/.4),o.lineWidth=3,o.strokeStyle="rgba(20,24,36,0.85)",o.strokeText(n.text,i,l),o.fillStyle=n.color,o.fillText(n.text,i,l)}o.restore()}labelWidth(e){let t=e.ch,o=this.sim.accounts.get(t.info.account),n=this.measure(pn,t.info.name),s=o?13:0,i=t===this.sim.visitor?this.measure(yo,sd())+7:t.info.kind==="sub"&&!e.compact?this.measure(yo,"SUB")+7:0,l=t.info.provider==="codex"&&!e.compact?this.measure(yo,od)+7:0;return{nameW:n,chipW:s,badgeW:i,codexW:l}}placeLabel(e){let{nameW:t,chipW:o,badgeW:n,codexW:s}=this.labelWidth(e),a=Math.round(t+10+o+(n?n+3:0)+(s?s+3:0)),i=Zl,l=Math.round(this.sx(e.head.x)-a/2),d=Math.round(this.sy(e.head.feetY)+3),c=this.iconLift(e.ch)*this.zoom,u=Math.round(this.sy(e.head.y)-c-i-3),f=e.above?u:d,h=e.above?d:u;if(e.w=a,e.h=i,e.x=l,!this.overlaps(l,f,a,i))e.y=f;else if(!this.overlaps(l,h,a,i))e.y=h;else if(e.prio>=90)e.y=f;else return!1;return this.place(e.x,e.y,a,i),!0}drawLabel(e,t){let{ctx:o}=this,n=e.ch,s=this.sim.accounts.get(n.info.account),a=n.info.kind==="sub",i=n.info.provider==="codex"||s?.provider==="codex",{nameW:l,chipW:d,badgeW:c,codexW:u}=this.labelWidth(e),{x:f,y:h,w:p,h:m}=e,b=t.agent===n.id;o.fillStyle=b?"rgba(18,96,140,0.95)":n.mode==="wait"?"rgba(120,78,0,0.92)":"rgba(22,26,38,0.82)",o.beginPath(),o.roundRect(f,h,p,m,7.5),o.fill();let v=f+4;s&&i?(nd(o,v,h+m/2-5,10,10,2),o.fillStyle=ad,o.fill(),o.lineWidth=1.5,o.strokeStyle=s.color,nd(o,v+.75,h+m/2-4.25,8.5,8.5,1.6),o.stroke(),o.font=Yl,o.textAlign="center",o.fillStyle=s.color,o.fillText(s.short.slice(0,1),v+5,h+m/2+.5),o.textAlign="left",v+=d):s&&(o.beginPath(),o.arc(v+5,h+m/2,5,0,Math.PI*2),o.fillStyle=s.color,o.fill(),o.font=Yl,o.textAlign="center",o.fillStyle=Ph(s.color)>.62?"#1d2330":"#ffffff",o.fillText(s.short.slice(0,1),v+5,h+m/2+.5),o.textAlign="left",v+=d),o.font=pn,o.fillStyle="#f5f7fb",o.fillText(n.info.name,v+1,h+m/2+.5),v+=l+4,c?(o.fillStyle=n.appearance.lanyard??"#f2b33d",o.beginPath(),o.roundRect(v,h+3,c,m-6,4),o.fill(),o.font=yo,o.fillStyle="#2a2000",o.fillText(n===this.sim.visitor?sd():"SUB",v+3.5,h+m/2+.5),v+=c+3):a&&(o.fillStyle=n.appearance.lanyard??"#f2b33d",o.beginPath(),o.arc(f+p-3,h+3,2.5,0,Math.PI*2),o.fill()),u&&(o.fillStyle="rgba(255,255,255,0.16)",o.beginPath(),o.roundRect(v,h+3,u,m-6,3),o.fill(),o.font=yo,o.fillStyle="#e8ecf5",o.fillText(od,v+3.5,h+m/2+.5))}};function Oh(r){let e=/\p{Extended_Pictographic}(?:\uFE0F)?/u.exec(r);return e?e[0]:"\u{1F4AC}"}function sd(){return g("visitante").toLocaleUpperCase()}var yn={base:"#cfc8bd",trim:"#8a8174",pattern:"brick",exterior:!0};function es(r){let e=r*U,t={x:-Lr,y:-Or,w:e+Lr+tl,h:ue+Or+ol},o=c=>c*16,n=[],s=[],a=J(49374+r);n.push({kind:"grass",x:o(t.x),y:o(t.y),w:o(t.w),h:o(t.h),seed:11});let i=ue;n.push({kind:"sidewalk",x:o(t.x),y:o(i+2),w:o(t.w),h:o(2),seed:12}),n.push({kind:"street",x:o(t.x),y:o(i+4),w:o(t.w),h:o(5),seed:13}),n.push({kind:"sidewalk",x:o(t.x),y:o(i+9),w:o(t.w),h:o(2),seed:14}),n.push({kind:"sidewalk",x:o(-3),y:o(ae),w:o(3),h:o(5),seed:15}),n.push({kind:"sidewalk",x:o(-3),y:o(ae+5),w:o(2),h:o(i+2-ae-5),seed:16});for(let c=t.x+1;c<t.x+t.w-1;c+=4+Math.floor(a()*3))s.push({kind:a()<.25?"pine":"tree",x:o(c)+Math.floor(a()*8),y:o(-3)-Math.floor(a()*20),seed:Math.floor(a()*1e9)}),a()<.6&&s.push({kind:"bush",x:o(c+2),y:o(-1)-2,seed:Math.floor(a()*1e9)});for(let[c,u]of[[-6,5],[-10,6],[-14,8]])for(let f=t.x+2;f<t.x+t.w-1;f+=u+Math.floor(a()*4))s.push({kind:a()<.3?"pine":"tree",x:o(f)+Math.floor(a()*8),y:o(c)-Math.floor(a()*12),seed:Math.floor(a()*1e9)});for(let c of[-1,1])for(let u of[0,7,13]){let f=c<0?-6-u:e+4+u;for(let h=1;h<ue;h+=3+Math.floor(a()*3))c<0&&u===0&&h>=ae-1&&h<=i+1||(s.push({kind:a()<.3?"pine":"tree",x:o(f+Math.floor(a()*5)),y:o(h+1),seed:Math.floor(a()*1e9)}),u===0&&a()<.5&&s.push({kind:"bush",x:o(c<0?-2:e+1),y:o(h+2),seed:Math.floor(a()*1e9)}))}for(let c=0;c<e;c+=2){let u=Math.floor(c/U),f=c-u*U,h=u>=Ue&&(f===6||f===8)?un(u,"south"):void 0;s.push({kind:c/2%3===1?"flowers":"hedge",x:o(c)+16,y:o(i+1)+10,seed:c*7+3,whenRoom:h})}for(let c=t.x+4;c<t.x+t.w;c+=10)s.push({kind:"lamp",x:o(c),y:o(i+3)+6,seed:c});for(let c of[13,17,21])for(let u=t.x+3;u<t.x+t.w-2;u+=6+Math.floor(a()*5))s.push({kind:a()<.2?"pine":"tree",x:o(u)+Math.floor(a()*10),y:o(i+c)+Math.floor(a()*10),seed:Math.floor(a()*1e9)}),a()<.3&&s.push({kind:"bush",x:o(u+3),y:o(i+c+1),seed:Math.floor(a()*1e9)});s.push({kind:"bench",x:o(-4),y:o(ae+3)+6,seed:1}),s.push({kind:"totem",x:o(-3)+6,y:o(ae+1),seed:2});let l=o(i+4),d=o(5);return{bounds:t,floors:n,props:s,lanes:[{y:l+Math.round(d*.36),dir:1},{y:l+Math.round(d*.86),dir:-1}],streetY:l,streetH:d}}function id(r,e){let t=qr(r),o=bo(r),n=Ur(t,o),s=n.x*16,a=J(39549+r*31),i=[],l=[],d=[],c=[],u=U*16,f=m=>m*16,h=()=>Math.floor(a()*1e9),p=(m,b,v,k)=>{d.push({kind:"sidewalk",x:s+f(m),y:f(n.y+b),w:f(v),h:f(k),seed:r+7}),d.push({kind:"wood",x:s+f(m)+4,y:f(n.y+b)+4,w:f(v)-8,h:f(k)-8,seed:r+8})};if(o==="north"){let m=(ae-2)*16;i.push({kind:"face",x:s,y:m,w:u,style:yn}),[3,8,13].forEach((b,v)=>l.push({id:`shell:${r}:janela${v}`,kind:"window",cx:s+b*16,baseY:ae*16,on:"face",order:0})),e&&i.push({kind:"cap",x:s+u-16/2,y:m,w:16/2,h:32,style:yn}),d.push({kind:"sidewalk",x:s+f(7),y:f(n.y),w:f(2),h:f(3),seed:r}),p(3,3,10,5),c.push({kind:"parasol",x:s+f(5.5),y:f(n.y+6)+4,seed:h(),slot:r}),c.push({kind:"parasol",x:s+f(10.5),y:f(n.y+6)+4,seed:h(),slot:r}),c.push({kind:"bush",x:s+f(3.5),y:f(n.y+3)+6,seed:h(),slot:r}),c.push({kind:"bush",x:s+f(12.5),y:f(n.y+3)+6,seed:h(),slot:r});for(let b of[3,8,13])c.push({kind:"flowers",x:s+f(b),y:f(n.y+9)+12,seed:r*3+b,slot:r});c.push({kind:"tree",x:s+f(1)+4,y:f(n.y+3),seed:h(),slot:r}),c.push({kind:a()<.5?"pine":"tree",x:s+f(15)-4,y:f(n.y+3)+6,seed:h(),slot:r}),c.push({kind:"bush",x:s+f(1)+8,y:f(n.y+8),seed:h(),slot:r}),c.push({kind:"bush",x:s+f(15)-8,y:f(n.y+8),seed:h(),slot:r})}else{i.push({kind:"south",x:s,y:De*16,w:u,style:yn}),e&&i.push({kind:"cap",x:s+u-16/2,y:De*16,w:16/2,h:16,style:yn}),d.push({kind:"sidewalk",x:s+f(7),y:f(n.y+1),w:f(2),h:f(n.h-1),seed:r}),c.push({kind:"paving",x:s+f(7),y:f(ue),seed:r,slot:r}),p(3,3.5,10,5),c.push({kind:"parasol",x:s+f(5.5),y:f(n.y+6.5)+4,seed:h(),slot:r}),c.push({kind:"parasol",x:s+f(10.5),y:f(n.y+6.5)+4,seed:h(),slot:r}),c.push({kind:"bush",x:s+f(3.5),y:f(n.y+4)+4,seed:h(),slot:r}),c.push({kind:"bush",x:s+f(12.5),y:f(n.y+4)+4,seed:h(),slot:r});for(let m of[3,13])c.push({kind:"flowers",x:s+f(m),y:f(n.y+2),seed:r*3+m,slot:r});c.push({kind:"bench",x:s+f(4),y:f(n.y+10)+6,seed:r,slot:r}),c.push({kind:"bench",x:s+f(12),y:f(n.y+10)+6,seed:r+1,slot:r}),c.push({kind:"tree",x:s+f(1)+6,y:f(n.y+11),seed:h(),slot:r}),c.push({kind:a()<.5?"pine":"tree",x:s+f(15)-6,y:f(n.y+11)+4,seed:h(),slot:r}),c.push({kind:"rock",x:s+f(14),y:f(n.y+2)+4,seed:r+3,slot:r})}return{slot:r,rect:n,walls:i,windows:l,floors:d,props:c}}function dd(r,e){return e.missing||r==="offline"?"leave":r==="done"?e.kind==="sub"?"deliver":"idle":e.kind==="sub"&&e.parentGone?"leave":r==="waiting"?"wait":r==="shell"?"shell":r==="working"?e.now!==void 0&&xl(e.shells,e.now)?"shell":"work":"idle"}function cd(r){switch(r){case"edit":case"write":case"think":return"code";case"run":case"test":case"git":return"terminal";case"web":case"browser":case"mcp":return"browser";case"search":return"search";case"read":case"respond":case"compact":return"docs";case"plan":return"tasks";case"communicate":case"ask":case"prompt":case"delegate":return"chat";case"wait":case"error":return"alert";case"skill":return"tasks";case"done":return"idle";default:return"code"}}var ko={coffee:18,water:12,bathroom:8,lounge:12,pingpong:9,talk:13,window:7,shelf:6,stretch:8,arcade:5,snack:5,mirror:3,phone:6};function ud(r,e={},t=ko){let o=0;for(let s of Object.keys(ko))e[s]!==!1&&(o+=t[s]);if(o<=0)return null;let n=r()*o;for(let s of Object.keys(ko))if(e[s]!==!1&&(n-=t[s],n<0))return s;return null}var ld={calm:[16e3,42e3],normal:[6e3,2e4],lively:[3e3,1e4]};function Ze(r,e){let[t,o]=ld[e]??ld.normal;return t+r()*(o-t)}var Bh=10*6e4;function ts(r,e,t){return r==="idle"&&t-e>Bh}function os(r,e,t){let o=r.filter(n=>n.kind==="desk"&&e(n.id)).sort((n,s)=>(n.rank??99)-(s.rank??99));if(o.length)return o[0];for(let n of["stool","nook","stand"]){let s=r.find(a=>a.kind===n&&e(a.id));if(s)return s}return null}function ns(r,e){return e==="wait"?r>2:e==="work"?r>12:e==="shell"?r>20:!1}function vn(r,e,t){for(let o of t)if(o.id!==e&&o.roomId===r&&!o.leaving)return!1;return!0}function fd(r,e){return!r.listed&&r.occupants===0&&!r.lightOn&&r.dark&&r.unlistedForMs>=e}function hd(r,e){let t=Math.max(0,e);return r?t<70?.75:t<160?.1:t<220?.9:t<330?.25:Math.min(1,.25+(t-330)/220):t<60?.55:t<120?.95:Math.max(0,.95*(1-(t-120)/480))}var Kt=[255,255,255],Dh=[244,220,184],Fh=[255,222,184],Hh=[138,144,180],kn=[[0,1,0,[70,84,140]],[4.5,1,0,[72,86,142]],[5.25,.86,.25,[104,100,156]],[5.9,.56,.8,[190,146,168]],[6.5,.2,1,[255,208,174]],[7.25,0,.35,[255,238,220]],[8,0,0,Kt],[16.25,0,0,Kt],[17.25,.04,.45,[255,236,206]],[18,.24,1,[255,202,162]],[18.6,.55,.75,[194,148,164]],[19.25,.85,.3,[110,108,162]],[20,1,0,[80,96,150]],[24,1,0,[70,84,140]]],Tt=(r,e,t)=>r<e?e:r>t?t:r;function xo(r){return Number.isFinite(r)?(r%24+24)%24:0}function Se(r,e,t){let o=Tt(t,0,1);return[Math.round(r[0]+(e[0]-r[0])*o),Math.round(r[1]+(e[1]-r[1])*o),Math.round(r[2]+(e[2]-r[2])*o)]}function Wh(r){let e=xo(r);return e<5?"madrugada":e<7?"amanhecer":e<17?"dia":e<19?"entardecer":"noite"}function rs(r){let e=xo(r),t=0;for(;t<kn.length-2&&kn[t+1][0]<=e;)t++;let[o,n,s,a]=kn[t],[i,l,d,c]=kn[t+1],u=(e-o)/Math.max(1e-6,i-o),f=n+(l-n)*u,h=s+(d-s)*u,p=Se(a,c,u),m=Se(Se(Kt,Dh,f),Fh,h*(1-f)*.55),b=Se(Kt,Hh,f);return{hour:e,phase:Wh(e),night:f,warm:h,outside:p,inside:m,dim:b}}function pd(r){return r.night<.005&&r.outside[0]>=254&&r.outside[1]>=254&&r.outside[2]>=254&&r.inside[2]>=254}function md(r,e,t){let o=Tt(t,0,1);if(o>=1)return e;let n=(s,a)=>s+(a-s)*o;return{hour:e.hour,phase:e.phase,night:n(r.night,e.night),warm:n(r.warm,e.warm),outside:Se(r.outside,e.outside,o),inside:Se(r.inside,e.inside,o),dim:Se(r.dim,e.dim,o)}}function bd(r,e){let t=Math.abs(r.night-e.night)*255+Math.abs(r.warm-e.warm)*255;for(let o=0;o<3;o++)t+=Math.abs(r.outside[o]-e.outside[o])+Math.abs(r.inside[o]-e.inside[o])+Math.abs(r.dim[o]-e.dim[o]);return t}function gd(r){let e=xo(r);if(e<=6.1||e>=18.4)return null;let t=Tt((e-6)/12,0,1),o=Math.sin(t*Math.PI),n=Tt(18+(1-o)*70,18,88),s=Tt(-Math.cos(t*Math.PI)*.9,-.9,.9),a=Math.min(Tt((e-6.1)/.6,0,1),Tt((18.4-e)/.6,0,1)),i=Math.max(0,1-Math.abs(e-7.2)/1.6,1-Math.abs(e-17.2)/1.6);return{len:Math.round(n),skew:s,alpha:a*(.12+.2*i)}}function yd(r){if(!r)return null;let e;try{e=new URLSearchParams(r).get("hora")}catch{return null}if(e===null)return null;let t=/^\s*(\d{1,2})(?:\s*[:h]\s*(\d{2})?)?\s*$/i.exec(e);if(!t)return null;let o=Number(t[1]),n=t[2]===void 0?0:Number(t[2]);return o>24||n>59||o===24&&n>0?null:xo(o+n/60)}function vd(r,e,t){return e!==null&&Number.isFinite(e)?xo(e):r==="day"?13.5:r==="night"?22.5:t.getHours()+t.getMinutes()/60+t.getSeconds()/3600}function kd(r){return r.daylight==="auto"||r.daylight==="day"||r.daylight==="night"?r.daylight:r.dayNight?"auto":"day"}function qt(r){return`rgb(${r[0]},${r[1]},${r[2]})`}var yt=new Map;function Me(r,e){let t=document.createElement("canvas");t.width=r,t.height=e;let o=t.getContext("2d");return o.imageSmoothingEnabled=!1,[t,o]}function xd(r){let e=parseInt(r.slice(1),16);return[e>>16&255,e>>8&255,e&255]}var dt=class{constructor(e,t,o){this.ctx=e;this.w=t;this.h=o;this.data=e.getImageData(0,0,t,o)}ctx;w;h;data;set(e,t,o,n=255){if(e<0||t<0||e>=this.w||t>=this.h)return;let[s,a,i]=xd(o),l=(t*this.w+e)*4;this.data.data[l]=s,this.data.data[l+1]=a,this.data.data[l+2]=i,this.data.data[l+3]=n}alpha(e,t){return e<0||t<0||e>=this.w||t>=this.h?0:this.data.data[(t*this.w+e)*4+3]}flush(){this.ctx.putImageData(this.data,0,0)}};function Qe(r,e,t,o,n,s=.22){r.fillStyle=`rgba(28,36,52,${s})`;for(let a=-n;a<=n;a++){let i=Math.round(o*Math.sqrt(Math.max(0,1-a*a/(n*n))));r.fillRect(e-i,t+a,i*2,1)}}function as(r,e,t,o,n,s,a){let i=[[t,o,n]];for(let h=0;h<4;h++){let p=e()*Math.PI*2,m=n*(.35+e()*.35);i.push([t+Math.cos(p)*m,o+Math.sin(p)*m*.8,n*(.55+e()*.25)])}let l=(h,p)=>i.some(([m,b,v])=>(h-m)**2+(p-b)**2<=v*v),d=Math.floor(t-n*1.8),c=Math.ceil(t+n*1.8),u=Math.floor(o-n*1.6),f=Math.ceil(o+n*1.6);for(let h=u;h<=f;h++)for(let p=d;p<=c;p++){if(!l(p+.5,h+.5))continue;if(!l(p-.5,h+.5)||!l(p+1.5,h+.5)||!l(p+.5,h-.5)||!l(p+.5,h+1.5)){r.set(p,h,a);continue}let b=(p-t)/n,v=(h-o)/n,k=-b*.45-v*.75+(e()-.5)*.55,w=k>.55?3:k>.05?2:k>-.5?1:0;r.set(p,h,s[w])}}function zh(r){let e=J(r),[t,o]=Me(36,48);Qe(o,18,45,12,3,.25);let n=new dt(o,36,48);for(let a=30;a<46;a++)for(let i=16;i<21;i++){let l=i===16?"#8a6243":i===20?"#4a3222":"#6b4a32";n.set(i,a,l)}n.set(15,45,"#4a3222"),n.set(21,45,"#4a3222");let s=[["#2f6a43","#3f8550","#5aa45d","#86c873"],["#356b3c","#4b8a45","#6aa956","#9fcf74"],["#2c6250","#3a7e5f","#53a071","#82c489"]];return as(n,e,18,18,11+Math.floor(e()*3),s[Math.floor(e()*s.length)],"#25463a"),n.flush(),{canvas:t,ax:18,ay:45}}function Nh(r){let e=J(r),[t,o]=Me(28,48);Qe(o,14,45,9,3,.25);let n=new dt(o,28,48);for(let i=38;i<46;i++)for(let l=12;l<16;l++)n.set(l,i,l===12?"#8a6243":l===15?"#4a3222":"#6b4a32");let s=["#24533f","#2f6b4f","#3f8a5f","#62ab79"],a=4;for(let i=0;i<a;i++){let l=4+i*8,d=l+14;for(let c=l;c<d;c++){let u=Math.round((c-l)/(d-l)*(5+i*2.2));for(let f=14-u;f<=14+u;f++){let h=f===14-u||f===14+u||c===d-1,p=(14-f)/(u+1)-(c-l)/(d-l)+(e()-.5)*.5;n.set(f,c,h?"#1d3f33":s[p>.5?3:p>-.1?2:p>-.6?1:0])}}}return n.flush(),{canvas:t,ax:14,ay:45}}function jh(r){let e=J(r),[t,o]=Me(22,16);Qe(o,11,14,9,2,.22);let n=new dt(o,22,16);if(as(n,e,11,9,6,["#34663f","#47864c","#62a45a","#8cc66f"],"#264a36"),e()<.6){let s=["#f2d14b","#f28aa5","#ffffff"][Math.floor(e()*3)];for(let a=0;a<4;a++)n.set(6+Math.floor(e()*10),5+Math.floor(e()*6),s)}return n.flush(),{canvas:t,ax:11,ay:14}}function Gh(r){let e=J(r),[t,o]=Me(30,14),n=new dt(o,30,14);for(let a=4;a<13;a++)for(let i=1;i<29;i++){let l=a===4||a===12||i===1||i===28;n.set(i,a,l?a===12?"#8d8a82":"#b9b5aa":"#6a4b35")}let s=["#e8574a","#f2c94c","#f08bb0","#ffffff","#9b7be0"];for(let a=0;a<26;a++){let i=3+Math.floor(e()*24),l=2+Math.floor(e()*9);n.set(i,l+1,"#3f8550"),n.set(i,l,e()<.75?s[Math.floor(e()*s.length)]:"#5aa45d")}return n.flush(),{canvas:t,ax:15,ay:13}}function Vh(r){let e=J(r),[t,o]=Me(34,16);Qe(o,17,14,15,2,.2);let n=new dt(o,34,16);for(let s=3;s<14;s++)for(let a=1;a<33;a++){let i=s===3?2:s===4?1:0;if(a<1+i||a>32-i)continue;let l=s===3||s===13||a===1+i||a===32-i,d=-(s-3)/10+(e()-.5)*.6;n.set(a,s,l?"#264a36":d>0?"#6aa956":d>-.4?"#4b8a45":"#356b3c")}return n.flush(),{canvas:t,ax:17,ay:14}}function $h(){let[r,e]=Me(10,36);return Qe(e,5,34,4,1,.25),e.fillStyle="#2e3648",e.fillRect(4,6,2,28),e.fillStyle="#4a5468",e.fillRect(4,6,1,28),e.fillStyle="#2e3648",e.fillRect(1,2,8,5),e.fillStyle="#ffe9a8",e.fillRect(2,4,6,2),e.fillStyle="#fff6d6",e.fillRect(3,4,2,1),e.fillStyle="#3a4152",e.fillRect(3,32,4,2),{canvas:r,ax:5,ay:34}}function Kh(){let[r,e]=Me(26,14);return Qe(e,13,12,11,2,.22),e.fillStyle="#2e3648",e.fillRect(3,8,2,4),e.fillRect(21,8,2,4),e.fillStyle="#7a5232",e.fillRect(1,1,24,3),e.fillRect(1,6,24,3),e.fillStyle="#a0703f",e.fillRect(1,1,24,1),e.fillRect(1,6,24,1),e.fillStyle="#5b3c25",e.fillRect(1,8,24,1),e.fillRect(1,3,24,1),{canvas:r,ax:13,ay:12}}function qh(r){let e=J(r),[t,o]=Me(16,12),n=new dt(o,16,12);return as(n,e,8,7,4,["#7d8590","#959da8","#b3bac4","#d3d8de"],"#4d5562"),n.flush(),{canvas:t,ax:8,ay:11}}function Uh(r){let[e,t]=Me(32,34),o=[["#e8574a","#f6efe2","#a83a33"],["#2fb3a3","#f6efe2","#1f8579"],["#f2b33d","#fbf4e4","#c88a1f"]],[n,s,a]=o[r%o.length];Qe(t,16,29,12,3,.24),t.fillStyle="#5b3c25",t.fillRect(2,24,6,5),t.fillRect(24,24,6,5),t.fillStyle="#a0703f",t.fillRect(2,24,6,2),t.fillRect(24,24,6,2),t.fillStyle="#d8dde3",t.fillRect(10,24,12,5),t.fillStyle="#f4f6f8",t.fillRect(10,24,12,2),t.fillStyle="#8d96a3",t.fillRect(10,28,12,1),t.fillStyle="#4a5468",t.fillRect(15,11,2,14);let i=new dt(t,32,34),l=15.5,d=8;for(let c=0;c<=15;c++)for(let u=0;u<32;u++){let f=(u-l)/14.5,h=(c-d)/7.5,p=Math.abs(f)+Math.abs(h)*.55+Math.hypot(f,h)*.45;if(p>1)continue;let m=Math.atan2(c-d,u-l),b=Math.floor((m+Math.PI)/(Math.PI*2)*8)%2,v=p>.86,k=c<d-1;i.set(u,c,v?a:b?k?"#ffffff":s:k?n:a)}return i.set(15,8,"#2e3648"),i.set(16,8,"#2e3648"),i.flush(),{canvas:e,ax:16,ay:29}}function Yh(){let[r,e]=Me(14,34);return Qe(e,7,32,6,1.5,.25),e.fillStyle="#141b30",e.fillRect(2,2,10,30),e.fillStyle="#1c2541",e.fillRect(3,3,8,28),e.fillStyle="#2a355a",e.fillRect(3,3,1,28),e.fillStyle="#f2a33a",e.fillRect(3,5,8,2),e.fillStyle="#f5f1e6",e.fillRect(4,11,1,6),e.fillRect(8,11,1,6),e.fillRect(5,13,3,1),e.fillStyle="#f2a33a",e.fillRect(5,19,1,6),e.fillRect(6,21,2,1),e.fillRect(8,22,1,2),e.fillRect(6,24,2,1),e.fillStyle="#8d96a3",e.fillRect(1,31,12,2),{canvas:r,ax:7,ay:32}}function wd(r){let e=r.kind==="lamp"||r.kind==="bench"||r.kind==="totem"?r.kind:`${r.kind}:${r.seed%7}`,t=yt.get(e);if(t)return t;switch(r.kind){case"tree":t=zh(r.seed%7);break;case"pine":t=Nh(r.seed%7);break;case"bush":t=jh(r.seed%7);break;case"flowers":t=Gh(r.seed%7);break;case"hedge":t=Vh(r.seed%7);break;case"lamp":t=$h();break;case"bench":t=Kh();break;case"rock":t=qh(r.seed%7);break;case"parasol":t=Uh(r.seed%7);break;case"totem":t=Yh();break;default:t={canvas:Me(1,1)[0],ax:0,ay:0}}return yt.set(e,t),t}var ss=[["#d9534a","#a83a33","#f08a80"],["#3f7fd8","#2c5ea6","#7fb0f0"],["#f2f2ee","#c4c6c8","#ffffff"],["#f2b33d","#c88a1f","#ffd889"],["#2fb3a3","#1f8579","#79dccf"],["#4a5468","#323a4a","#76819a"]];function Sd(r,e){let t=`car:${r%ss.length}:${e?1:0}`,o=yt.get(t);if(o)return o;let[n,s,a]=ss[r%ss.length],[i,l]=Me(36,20);e&&(l.translate(36,0),l.scale(-1,1)),Qe(l,18,17,16,2,.3);let d="#2e3648";l.fillStyle=d,l.fillRect(2,8,32,8),l.fillRect(8,3,18,6),l.fillStyle=n,l.fillRect(3,9,30,6),l.fillRect(9,4,16,5),l.fillStyle=a,l.fillRect(3,9,30,1),l.fillRect(9,4,16,1),l.fillStyle=s,l.fillRect(3,13,30,2),l.fillStyle="#3a5f86",l.fillRect(10,5,6,3),l.fillRect(18,5,6,3),l.fillStyle="#9cc7ec",l.fillRect(10,5,2,1),l.fillRect(18,5,2,1),l.fillStyle="#fff3c4",l.fillRect(32,10,2,2),l.fillStyle="#e04a3a",l.fillRect(2,10,1,2);for(let u of[7,25])l.fillStyle=d,l.fillRect(u,13,5,5),l.fillStyle="#6b7385",l.fillRect(u+1,14,3,3),l.fillStyle="#9aa3b5",l.fillRect(u+2,15,1,1);let c={canvas:i,ax:18,ay:17};return yt.set(t,c),c}function Md(){let r=yt.get("shadow");if(r)return r;let[e,t]=Me(14,6);Qe(t,7,3,6,2,.28);let o={canvas:e,ax:7,ay:3};return yt.set("shadow",o),o}function Ut(r,e=64){let t=`glow:${r}:${e}`,o=yt.get(t);if(o)return o.canvas;let[n,s]=Me(e,e),a=s.createRadialGradient(e/2,e/2,0,e/2,e/2,e/2),[i,l,d]=xd(r);return a.addColorStop(0,`rgba(${i},${l},${d},0.9)`),a.addColorStop(.4,`rgba(${i},${l},${d},0.35)`),a.addColorStop(1,`rgba(${i},${l},${d},0)`),s.fillStyle=a,s.fillRect(0,0,e,e),yt.set(t,{canvas:n,ax:e/2,ay:e/2}),n}function Ad(r){let e=new re(40,64),t=(o,n,s,a,i)=>e.rect(o,n,s,a,i);if(r==="tree"){e.shadow(20,59,17,3,"#252c39",.22),t(17,49,6,9,"#80573d");for(let o=0;o<4;o++){let n=13+o*8,s=6+o*3;t(20-s,n,s*2+1,9,"#245644"),t(22-s,n,s*2-4,6,"#387956"),t(22-s,n+1,s-1,3,"#4d9361")}e.vline(20,5,13,"#ffe0a0"),e.hline(16,24,9,"#ffe0a0"),t(18,7,5,5,"#ffc45d");for(let[o,n]of[[16,20],[24,24],[13,31],[25,36],[9,42],[20,43],[31,44]])t(o,n,3,3,"#e05250"),e.set(o,n,"#ffb27b");for(let[o,n]of[[21,17],[15,26],[23,30],[15,38],[26,42],[11,47]])t(o,n,2,2,"#ffe8b2");t(3,52,10,8,"#a82d42"),t(6,51,2,9,"#e5c17b"),t(3,54,10,1,"#e5c17b"),t(26,51,10,9,"#e6b357"),t(30,50,2,10,"#b33549"),t(26,54,10,1,"#b33549")}else if(r==="gift")e.shadow(20,59,9,2,"#252c39",.2),t(11,49,17,11,"#bf3849"),t(11,49,17,3,"#e35a58"),t(18,49,3,11,"#efd1a0"),t(11,54,17,2,"#efd1a0"),t(14,46,5,3,"#e8b860"),t(21,46,5,3,"#e8b860");else if(r==="pumpkin")e.shadow(20,59,11,2,"#252c39",.2),t(18,41,3,6,"#557342"),t(11,46,18,14,"#c56832"),t(8,49,24,8,"#e18b39"),t(13,46,4,13,"#f0a647"),t(23,47,3,12,"#f0a647"),t(12,50,4,3,"#523347"),t(24,50,4,3,"#523347"),t(17,56,7,2,"#523347"),e.set(13,51,"#ffd680"),e.set(25,51,"#ffd680"),e.hline(18,22,56,"#ffd680");else if(r==="ghost"){t(15,39,10,3,"#e0dae9"),t(12,42,16,15,"#e0dae9"),t(14,41,11,15,"#fff4ed"),t(10,47,4,4,"#e0dae9"),t(26,47,4,4,"#e0dae9");for(let o of[12,18,24])t(o,56,4,3,"#e0dae9");t(16,46,2,3,"#574563"),t(23,46,2,3,"#574563"),t(19,51,3,2,"#574563")}else if(r==="wreath"){t(12,39,16,4,"#347653"),t(10,43,5,10,"#245644"),t(25,43,5,10,"#347653"),t(13,53,15,4,"#245644");for(let[o,n]of[[14,41],[26,47],[12,50],[23,54]])t(o,n,2,2,"#e45c58");t(15,55,4,4,"#c93945"),t(21,55,4,4,"#c93945"),t(19,54,2,4,"#f07368")}else t(18,51,5,6,"#47344f"),t(10,50,9,4,"#47344f"),t(22,50,9,4,"#47344f"),t(7,48,4,4,"#47344f"),t(30,48,4,4,"#47344f"),t(13,53,3,3,"#47344f"),t(25,53,3,3,"#47344f"),e.set(19,52,"#f5b95f"),e.set(21,52,"#f5b95f");return e.outline(),{buf:e,ax:20,ay:60}}var Rd=new Map;function xn(r){let e=Rd.get(r);if(!e){let{buf:t,ax:o,ay:n}=Ad(r),s=document.createElement("canvas");s.width=t.w,s.height=t.h,s.getContext("2d").putImageData(new ImageData(t.data,t.w,t.h),0,0),Rd.set(r,e={canvas:s,ax:o,ay:n})}return e}function is(r,e){if(r==="christmas")return"santa";if(r==="halloween")return["witch","pumpkin","vampire"][(e>>>0)%3]}function Td(r,e,t,o){if(r==="none"||t.kind==="restroom")return null;if(e==="plant_tall"){let n=t.furniture.find(s=>s.kind==="plant_tall");return!n||ve(n.id)!==o?null:xn(r==="christmas"?"tree":o%3===0?"ghost":"pumpkin")}return e==="plant_small"?xn(r==="christmas"?"gift":"pumpkin"):null}function Id(r,e){return r==="christmas"?"#a93649":r==="halloween"?"#60416f":e}function Pd(r,e){return r==="none"||e.pattern==="glass"?e:{...e,base:W(e.base,r==="christmas"?"#ffe3b4":"#bc97d1",.18),trim:r==="christmas"?"#4e7756":"#725486"}}function _d(r,e,t){if(e==="none")return;let o=Math.round(t.x),n=Math.round(t.y),s=Math.floor(t.w),a=Math.floor(t.h);if(!(s<25||a<16)){r.save(),r.fillStyle=e==="christmas"?"#ddb66e":"#e5a457",r.fillRect(o+4,n+4,s-8,1),r.fillRect(o+4,n+a-5,s-8,1);for(let i=o+14;i<o+s-10;i+=28){let l=Math.round(n+a/2);if(e==="christmas"){r.fillRect(i-4,l,9,1),r.fillRect(i,l-4,1,9);for(let d of[-2,2])r.fillRect(i+d,l+d,1,1),r.fillRect(i+d,l-d,1,1)}else r.fillRect(i-3,l-2,7,5),r.fillRect(i,l-4,1,2),r.fillStyle="#60416f",r.fillRect(i-2,l-1,1,1),r.fillRect(i+2,l-1,1,1),r.fillStyle="#e5a457"}r.restore()}}function Ed(r,e,t){if(e==="none"||t.kind!=="face")return;r.save();let o=Math.round(t.x+3),n=Math.floor(t.x+t.w-3),s=Math.round(t.y+5);for(let a=o;a<n;a++){if(t.doorways?.some(l=>a>=l.x-1&&a<l.x+l.w+1))continue;let i=Math.round(Math.sin((a-o)%48/48*Math.PI)*3);r.fillStyle=e==="christmas"?"#347653":"#584068",r.fillRect(a,s+i,1,e==="christmas"?3:1),(a-o)%12===6&&(r.fillStyle=e==="christmas"?"#f5d491":"#eea24d",r.fillRect(a,s+i+3,2,3),r.fillStyle=e==="christmas"?"#fff0be":"#ffd78a",r.fillRect(a,s+i+3,1,1))}if(e==="halloween"){r.strokeStyle="#d6bfdd",r.lineWidth=1;for(let a of[1,-1]){let i=a===1?o:n;r.beginPath();for(let[l,d]of[[15,0],[13,7],[7,13],[0,15]])r.moveTo(i,s+2),r.lineTo(i+a*l,s+2+d);for(let l of[5,10,15])r.moveTo(i+a*l,s+2),r.lineTo(i+a*Math.round(l*.7),s+2+Math.round(l*.7)),r.lineTo(i,s+2+l);r.stroke()}if(t.w>90){let a=xn("bat");r.drawImage(a.canvas,Math.round(t.x+t.w/2-a.ax),s+18-a.ay)}}r.restore()}function Ld(r,e,t,o){if(e==="none")return;let n=xn(e==="christmas"?"wreath":"bat");r.drawImage(n.canvas,Math.round(t-n.ax),Math.round(o-19-n.ay))}var Cd=new Map;function Xh(r){let e=Cd.get(r);if(!e){e=document.createElement("canvas"),e.width=e.height=34;let t=e.getContext("2d"),o=t.createRadialGradient(17,17,1,17,17,17);o.addColorStop(0,r==="christmas"?"#ffd58b":"#d8a5ed"),o.addColorStop(1,"rgba(255,220,180,0)"),t.fillStyle=o,t.fillRect(0,0,34,34),Cd.set(r,e)}return e}function Od(r,e,t,o){if(!(e==="none"||o<=.01)){r.save();for(let n of t.walls)if(n.kind==="face"){r.save(),r.beginPath(),r.rect(n.x,n.y+4,n.w,27),r.clip();for(let s=n.x+14;s<n.x+n.w-6;s+=24)n.doorways?.some(a=>s>=a.x-10&&s<=a.x+a.w+10)||(r.globalAlpha=o*.3,r.drawImage(Xh(e),Math.round(s-17),n.y-8),r.globalAlpha=o*.85,r.fillStyle=e==="christmas"?"#ffe4a9":"#ffd181",r.fillRect(Math.round(s),n.y+9,2,2));r.restore()}r.restore()}}function Bd(r,e,t,o,n){if(e==="christmas"){r.save(),r.beginPath(),r.rect(t.x,t.y,t.w,t.h),r.clip(),r.fillStyle="#edf3f3",r.globalAlpha*=.7,r.fillRect(t.x,t.y+t.h-2,t.w,2);for(let s=0;s<12;s++){let a=((n>>>0)+s*17)%Math.max(1,Math.floor(t.w)),i=(Math.floor(o/180)+s*11)%Math.max(1,Math.floor(t.h));r.fillRect(Math.floor(t.x+a),Math.floor(t.y+i),1,1)}r.restore()}}var vt=16,Jh=new Set(["window","clock","whiteboard","tv","elevator","light_switch","sign","mirror"]);function Dd(r,e){let t=document.createElement("canvas");t.width=Math.max(1,Math.ceil(r)),t.height=Math.max(1,Math.ceil(e));let o=t.getContext("2d");return o.imageSmoothingEnabled=!1,[t,o]}function wo(r,e,t=0){let o=e.states[t];if(o!==void 0)return o;let n=null;try{n=r.furnitureSprites(e.kind,e.variant,t,{seed:e.seed})??null,n&&!n.base?.canvas&&(n=null)}catch{n=null}return e.states[t]=n,n}var Fd=new WeakMap;function It(r){let e=Fd.get(r);if(e)return e;let t={x:0,y:0,w:r.width,h:r.height};try{let o=r.getContext("2d");if(o&&r.width>0&&r.height>0){let n=o.getImageData(0,0,r.width,r.height).data,s=r.width,a=r.height,i=-1,l=-1;for(let d=0;d<r.height;d++)for(let c=0;c<r.width;c++)n[(d*r.width+c)*4+3]>16&&(c<s&&(s=c),c>i&&(i=c),d<a&&(a=d),d>l&&(l=d));i>=0&&(t={x:s,y:a,w:i-s+1,h:l-a+1})}}catch{}return Fd.set(r,t),t}function xe(r,e){if(r.on==="south"){let t=It(e.canvas),o=r.baseY-16;return{x:Math.round(r.cx-(t.x+t.w/2)),y:Math.round(o+9-(t.y+t.h/2))}}return{x:Math.round(r.cx-e.ax),y:Math.round(r.baseY-e.ay)}}function be(r,e,t,o,n){try{let s=r.furnitureSprites(e,t,o,{seed:n});return s&&s.base?.canvas?s:null}catch{return null}}function Hd(r,e,t){try{t.kind==="face"?r.drawWallFace(e,t.x,t.y,t.w,t.style,t.doorways?{doorways:t.doorways}:void 0):t.kind==="south"?r.drawSouthWall(e,t.x,t.y,t.w,t.style,t.doorways?{doorways:t.doorways}:void 0):r.drawWallTop(e,t.x,t.y,t.w,t.h,t.style)}catch{e.fillStyle=t.style.base,e.fillRect(t.x,t.y,t.w,t.kind==="face"?32:t.kind==="south"?16:t.h)}}var Zh=28;function Qh(r,e,t,o,n){if(!r)return null;let s=r.wallArt.filter(a=>a.kind===e&&a.tiles===t);if(e==="poster"&&o){let a=s.filter(i=>i.variant===o);a.length&&(s=a)}return s.length?s[(n>>>0)%s.length]:null}function ep(r,e,t){let o=t.framed??(t.kind==="poster"?t:null);if(!o)return!1;let n=Math.round(e.cx-o.w/2),s=e.baseY-Zh;return r.fillStyle="rgba(30,34,52,0.16)",r.fillRect(n+o.w,s+1,1,o.h),r.fillRect(n+1,s+o.h,o.w,1),r.drawImage(o.img,n,s),!0}function tp(r,e,t,o,n){let s=e.rects?.art;if(!s){let c=It(e.canvas);s={x:c.x+2,y:c.y+2,w:c.w-4,h:c.h-4}}if(s.w<=2||s.h<=2)return;let a=Math.min(n.w,s.w),i=Math.min(n.h,s.h),l=Math.floor((n.w-a)/2),d=Math.floor((n.h-i)/2);r.drawImage(n.img,l,d,a,i,t+s.x+Math.floor((s.w-a)/2),o+s.y+Math.floor((s.h-i)/2),a,i)}function op(r,e,t){let o=/^#?([0-9a-f]{6})$/i.exec(t.trim());if(!o)return;let n=parseInt(o[1],16),s=.1,a=i=>Math.round(255+(i-255)*s);r.save(),r.globalCompositeOperation="multiply",r.fillStyle=`rgb(${a(n>>16&255)},${a(n>>8&255)},${a(n&255)})`,r.fillRect(e.x,e.y,e.w,e.h),r.restore()}function ls(r,e,t,o,n="none"){let s=e.rect,a={x:s.x*16,y:s.y*16,w:s.w*16,h:s.h*16},[i,l]=Dd(a.w,a.h);l.translate(-a.x,-a.y);for(let m of e.floors)try{r.drawFloor(l,m.kind,m.x,m.y,m.w,m.h,{seed:m.seed,tint:m.tint,tint2:m.tint2})}catch{l.fillStyle="#d9dde2",l.fillRect(m.x,m.y,m.w,m.h)}e.floorTint&&op(l,a,e.floorTint);for(let m of e.rugs){let b=Id(n,m.color);try{r.drawRug(l,m.x,m.y,m.w,m.h,b,m.seed)}catch{l.fillStyle=b,l.fillRect(m.x,m.y,m.w,m.h)}_d(l,n,m)}let[d,c]=Dd(a.w,a.h+vt);c.translate(-a.x,-a.y+vt);let u={face:0,south:1,cap:2};for(let m of[...e.walls].sort((b,v)=>u[b.kind]-u[v.kind]))Hd(r,c,{...m,style:Pd(n,m.style)});for(let m of e.walls)Ed(c,n,m);let f=[],h;for(let m of e.wallItems){let b=wn(m,e.id);if(Jh.has(m.kind)){m.kind==="sign"?h=b:f.push(b);continue}let v=m.kind==="painting"||m.kind==="poster"?Qh(o,m.kind,m.kind==="poster"?1:m.variant==="wide"?4:2,m.variant,b.seed):null;if(v&&b.on==="face"&&ep(c,b,v))continue;let k=be(r,m.kind,m.variant==="wide"?void 0:m.variant,0,b.seed);if(!k)continue;let w=xe(b,k.base);c.drawImage(k.base.canvas,w.x,w.y),v&&m.kind==="painting"&&tp(c,k.base,w.x,w.y,v)}let p=e.furniture.map(m=>{let b=Ee[m.kind],v=(m.tx+b.footprint.w/2)*16+(m.dx??0),k=(m.ty+b.footprint.h)*16+(m.dy??0);return{id:m.id,kind:m.kind,variant:m.variant,seed:ve(m.id),ax:v,ay:k,order:m.order,areaId:e.id,seatSpot:e.spots.find(w=>w.deskId===m.id)?.id,states:[]}});return{id:e.id,layout:e,room:t,px:a,floor:i,walls:d,furniture:p,wallItems:f,sign:h,version:t?.version??0}}function wn(r,e){return{id:r.id,kind:r.kind,variant:r.variant,seed:ve(r.id),cx:r.cx,baseY:r.baseY,on:r.on,order:r.order,areaId:e}}function ds(r,e,t,o){for(let n of t)try{r.drawFloor(e,n.kind,n.x,n.y,n.w,n.h,{seed:n.seed,tint:n.tint,tint2:n.tint2})}catch{e.fillStyle="#9fc77f",e.fillRect(n.x,n.y,n.w,n.h)}for(let n of o)Hd(r,e,n)}var np=4e3,ge=2,rp=1200,sp=250,ap=[255,236,196],ip=[255,214,150],lp=[196,222,255],dp=[236,190,255],cp=26,Wd=new Map;function Sn(r,e){let t=`${r.join(",")}:${e}`,o=Wd.get(t);if(o)return o;o=document.createElement("canvas"),o.width=e,o.height=e;let n=o.getContext("2d"),s=n.createRadialGradient(e/2,e/2,0,e/2,e/2,e/2),[a,i,l]=r;return s.addColorStop(0,`rgba(${a},${i},${l},1)`),s.addColorStop(.35,`rgba(${a},${i},${l},0.8)`),s.addColorStop(.7,`rgba(${a},${i},${l},0.3)`),s.addColorStop(1,`rgba(${a},${i},${l},0)`),n.fillStyle=s,n.fillRect(0,0,e,e),Wd.set(t,o),o}var Pt=null;function up(){if(Pt)return Pt;let r=64;Pt=document.createElement("canvas"),Pt.width=r,Pt.height=r;let e=Pt.getContext("2d"),t=e.createRadialGradient(r/2,r*.45,0,r/2,r*.45,r*.62);return t.addColorStop(0,"rgb(255,255,255)"),t.addColorStop(.5,"rgb(252,248,242)"),t.addColorStop(1,"rgb(212,196,176)"),e.fillStyle=t,e.fillRect(0,0,r,r),Pt}var zd=new Map;function fp(r){let e=r.join(","),t=zd.get(e);if(t)return t;t=document.createElement("canvas"),t.width=8,t.height=64;let o=t.getContext("2d"),n=o.createLinearGradient(0,0,0,64);return n.addColorStop(0,`rgba(${r[0]},${r[1]},${r[2]},0.9)`),n.addColorStop(.55,`rgba(${r[0]},${r[1]},${r[2]},0.55)`),n.addColorStop(1,`rgba(${r[0]},${r[1]},${r[2]},0)`),o.fillStyle=n,o.fillRect(0,0,8,64),o.globalCompositeOperation="destination-out",o.fillStyle="rgba(0,0,0,0.45)",o.fillRect(0,0,1,64),o.fillRect(7,0,1,64),zd.set(e,t),t}var Nd=()=>{try{return typeof matchMedia=="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches}catch{return!1}},Mn=class{constructor(e,t){this.art=e;this.sim=t}art;sim;ambient=rs(12);target=this.ambient;calcAt=-1e9;lastNow=0;mode=null;override=null;map=null;mapCtx=null;mapKey="";mapX=0;mapY=0;coreLevel=new Map;coreBusy=new Map;occAt=0;flies=[];fliesFor=null;reduced=Nd();reducedAt=0;update(e,t,o,n){let s=vd(t,o,n),a=t!==this.mode||o!==this.override;if(e-this.reducedAt>5e3&&(this.reducedAt=e,this.reduced=Nd()),a||e-this.calcAt>=np){let l=this.mode===null;this.mode=t,this.override=o,this.calcAt=e,this.target=rs(s),(l||this.reduced)&&(this.ambient=this.target)}let i=Math.max(0,Math.min(250,e-this.lastNow));return this.lastNow=e,this.ambient!==this.target&&(this.ambient=this.reduced?this.target:md(this.ambient,this.target,i/rp*3),bd(this.ambient,this.target)<3&&(this.ambient=this.target)),s}get night(){return this.ambient.night}drawAmbient(e,t,o,n,s){let a=this.ambient;if(this.updateOccupancy(t,n,s),pd(a))return;let i=this.ensureMap(t,n);if(!i)return;let l=this.mapX,d=this.mapY,c=l+i.width*ge,u=d+i.height*ge;e.save(),e.globalCompositeOperation="multiply";let f=Math.max(0,Math.floor((o.x0-l)/ge)-1),h=Math.max(0,Math.floor((o.y0-d)/ge)-1),p=Math.min(i.width,Math.ceil((o.x1-l)/ge)+1),m=Math.min(i.height,Math.ceil((o.y1-d)/ge)+1);p>f&&m>h&&e.drawImage(i,f,h,p-f,m-h,l+f*ge,d+h*ge,(p-f)*ge,(m-h)*ge),e.fillStyle=qt(a.outside);let b=o.x1-o.x0+4;o.y0<d&&e.fillRect(o.x0-2,o.y0-2,b,d-o.y0+2),o.y1>u&&e.fillRect(o.x0-2,u,b,o.y1-u+2);let v=Math.max(o.y0-2,d),k=Math.min(o.y1+2,u);k>v&&(o.x0<l&&e.fillRect(o.x0-2,v,l-o.x0+2,k-v),o.x1>c&&e.fillRect(c,v,o.x1-c+2,k-v)),e.restore()}updateOccupancy(e,t,o){if(t-this.occAt>=sp){this.occAt=t;for(let s of e.areas.values())s.room||!this.presenceLit(s)||this.coreBusy.set(s.id,this.someoneIn(s.layout.rect))}let n=this.reduced?1:Math.min(1,o*3.5);for(let[s,a]of this.coreBusy){let i=this.coreLevel.get(s)??(a?1:0),l=a?1:0;this.coreLevel.set(s,Math.abs(l-i)<.02?l:i+(l-i)*n)}}presenceLit(e){let t=e.layout.kind;return t==="cafe"||t==="lounge"||t==="restroom"}someoneIn(e){for(let t of this.sim.chars.values())if(!(t.gone||t.inside)&&t.tx>=e.x&&t.ty>=e.y&&t.tx<e.x+e.w&&t.ty<e.y+e.h)return!0;return!1}areaLight(e,t){let o=e.room;if(o){let n=o.phase==="building"||o.phase==="dismantling"?lt(o.phase,o.progress(t)).floor:1;return{lit:o.light(t),cover:n}}return this.presenceLit(e)?{lit:this.coreLevel.get(e.id)??0,cover:1}:{lit:1,cover:1}}areaColor(e,t,o){let n=this.ambient,s;return e.room?s=Se(Kt,n.inside,t):e.layout.kind==="corridor"?s=Se(n.inside,n.dim,.18):s=Se(n.dim,n.inside,t),o>=1?s:Se(n.outside,s,o)}ensureMap(e,t){let o=e.exterior.bounds,n=Math.ceil(o.w*16/ge),s=Math.ceil(o.h*16/ge);if(!this.map||this.map.width!==n||this.map.height!==s){try{this.map=document.createElement("canvas"),this.map.width=n,this.map.height=s,this.mapCtx=this.map.getContext("2d")}catch{this.map=null,this.mapCtx=null}this.mapKey=""}if(!this.map||!this.mapCtx)return null;this.mapX=o.x*16,this.mapY=o.y*16;let a=this.lightKey(e,t);return a!==this.mapKey&&(this.mapKey=a,this.paintMap(this.mapCtx,e,t)),this.map}lightKey(e,t){let o=this.ambient,n=`${Math.round(o.night*200)}|${o.outside.join(",")}|${o.inside.join(",")}|${o.dim.join(",")}|${this.sim.building.cols}`;for(let s of e.areas.values()){let{lit:a,cover:i}=this.areaLight(s,t);n+=`|${s.id}:${Math.round(a*24)}:${Math.round(i*20)}`}for(let s of e.shells)e.roomInSlot(s.slot)&&(n+=`|s${s.slot}`);return n}paintMap(e,t,o){let n=this.ambient,s=n.night;e.setTransform(1,0,0,1,0,0),e.globalCompositeOperation="source-over",e.globalAlpha=1,e.fillStyle=qt(n.outside),e.fillRect(0,0,this.map.width,this.map.height),e.setTransform(1/ge,0,0,1/ge,-this.mapX/ge,-this.mapY/ge);let a=qt(Se(n.inside,n.dim,.18));for(let p of t.shells){if(t.roomInSlot(p.slot))continue;let m=p.rect;e.fillStyle=a,m.y===0?e.fillRect(m.x*16,(m.y+m.h-2)*16,m.w*16,32):e.fillRect(m.x*16,m.y*16,m.w*16,16)}let i=new Map;for(let p of t.areas.values()){let m=this.areaLight(p,o);if(m.cover<=.01)continue;i.set(p,p.room?m.lit*m.cover:this.presenceLit(p)?.4+.6*m.lit:1);let b=p.px,v=p.room?p.layout.shade:void 0;v&&m.cover>=1?(e.fillStyle=a,e.fillRect(b.x,b.y,b.w,b.h),e.fillStyle=qt(this.areaColor(p,m.lit,m.cover)),e.fillRect(v.x,v.y,v.w,v.h)):(e.fillStyle=qt(this.areaColor(p,m.lit,m.cover)),e.fillRect(b.x,b.y,b.w,b.h));let k=(p.room||this.presenceLit(p)?m.lit:p.layout.kind==="corridor"?0:1)*m.cover*s;if(k>.05){let w=v??b;e.globalCompositeOperation="multiply",e.globalAlpha=Math.min(1,k),e.drawImage(up(),w.x,w.y,w.w,w.h),e.globalAlpha=1,e.globalCompositeOperation="source-over"}}if(s<.12){e.setTransform(1,0,0,1,0,0);return}e.globalCompositeOperation="lighten";let l=Sn(ap,64),d=Sn(ip,64),c=Sn(lp,48),u=Sn(dp,48),f=Math.min(1,(s-.12)/.5),h=(p,m,b,v,k,w)=>{w<=.01||(e.globalAlpha=Math.min(1,w),e.drawImage(p,m-v/2,b-k/2,v,k))};for(let[p,m]of i){if(!(p.room?p.room.lightOn&&m>=.3:!0))continue;let v=p.room?f*m:f;for(let k of p.furniture)k.kind==="floor_lamp"?h(l,k.ax,k.ay-6,92,66,v):k.kind==="vending_machine"?h(c,k.ax,k.ay+4,52,34,.9*v):k.kind==="arcade"&&h(u,k.ax,k.ay+4,44,30,.8*v)}for(let p of t.exterior.props)p.kind==="lamp"?(h(d,p.x,p.y+6,120,84,f),h(d,p.x,p.y-30,30,24,.7*f)):p.kind==="totem"&&h(c,p.x,p.y-4,34,22,.6*f);this.paintWindowSpill(t,i,f,h,d),e.globalAlpha=1,e.globalCompositeOperation="source-over",e.setTransform(1,0,0,1,0,0)}paintWindowSpill(e,t,o,n,s){let a=this.sim.building.cols*U*16,i=ue*16;for(let[d,c]of t){if(c<.3)continue;let u=d.layout.rect;if(u.y===0)for(let f of d.wallItems)f.kind==="window"&&n(s,f.cx,-12,58,30,.55*o*c);else if(d.layout.kind!=="corridor"&&u.y+u.h>=ue)for(let f of[.25,.75])n(s,(u.x+u.w*f)*16,i+16,96,30,.35*o*c)}let l=(ae+Te/2)*16;n(s,-20,l,56,92,.6*o),n(s,a+20,l,56,92,.45*o);for(let d of e.shellWindows){let c=Number(d.areaId.slice(6));e.roomInSlot(c)||n(s,d.cx,d.baseY-32-14,52,28,.5*o)}}drawGlows(e,t,o,n){let s=this.ambient.night;e.save(),e.globalCompositeOperation="lighter";let a=Ut("#7fb8ff",48),i=Ut("#ffcf7a",64),l=(d,c,u)=>d>o.x0-u&&d<o.x1+u&&c>o.y0-u&&c<o.y1+u;for(let d of t.areas.values()){let c=d.px;if(c.x>o.x1+40||c.x+c.w<o.x0-40||c.y>o.y1+40||c.y+c.h<o.y0-40)continue;let u=d.room,f=u?1-u.light(n):0,h=Math.max(s,f);if(!(h<.2)){for(let p of d.furniture)if(l(p.ax,p.ay,40))if(p.kind==="desk"||p.kind==="desk_back"){let m=t.deskScreen(p,d);if(m==="off")continue;e.globalAlpha=(m==="idle"?.2:.35)*h,e.drawImage(a,Math.round(p.ax-24),Math.round(p.ay-34))}else if(p.kind==="floor_lamp"&&s>.2&&(!u||u.lightOn)){let m=this.lampHead(p);e.globalAlpha=.5*s,e.drawImage(i,Math.round(m.x-16),Math.round(m.y-16),32,32)}else(p.kind==="vending_machine"||p.kind==="arcade")&&(e.globalAlpha=.25*h,e.drawImage(a,Math.round(p.ax-24),Math.round(p.ay-36)));if(s>.2)for(let p of d.wallItems)p.kind!=="tv"||!l(p.cx,p.baseY,60)||(e.globalAlpha=.3*s,e.drawImage(a,Math.round(p.cx-28),Math.round(p.baseY-30),56,56))}}if(this.drawSunbeams(e,t,o),s>.2){for(let d of t.exterior.props)d.kind!=="lamp"||!l(d.x,d.y,64)||(e.globalAlpha=.6*s,e.drawImage(i,Math.round(d.x-14),Math.round(d.y-43),28,28));this.drawHeadlights(e,t,o,s),s>.6&&!this.reduced&&this.drawFireflies(e,t,o,n,(s-.6)/.4)}e.restore()}drawSunbeams(e,t,o){let n=gd(this.ambient.hour);if(!n)return;let s=fp(Se([255,226,160],[255,150,64],this.ambient.warm));e.globalCompositeOperation="lighter";let a=(i,l)=>{if(!(l.x>o.x1||l.x+l.w<o.x0||l.y>o.y1||l.y+l.h<o.y0)){e.save(),e.beginPath(),e.rect(l.x,l.y,l.w,l.h),e.clip(),e.globalAlpha=n.alpha;for(let d of i){let c=this.windowGlass(d);c&&(e.save(),e.transform(1,0,n.skew,1,c.x-n.skew*d.baseY,0),e.drawImage(s,0,d.baseY,c.w,n.len),e.restore())}e.restore()}};for(let i of t.areas.values()){if(i.layout.rect.y!==0||i.room&&i.room.phase!=="ready")continue;let l=i.wallItems.filter(c=>c.kind==="window");if(!l.length)continue;let d=i.px;a(l,{x:d.x,y:d.y+32,w:d.w,h:d.h-48})}for(let i of t.shells){if(i.rect.y!==0||t.roomInSlot(i.slot))continue;let l=t.shellWindows.filter(d=>d.areaId===`shell:${i.slot}`);a(l,{x:i.rect.x*16,y:ae*16,w:i.rect.w*16,h:Te*16})}}windowGlass(e){let t=be(this.art,"window",e.variant,0,e.seed);if(!t)return null;let o=xe(e,t.base),n=t.base.rects?.glass;return n?{x:o.x+n.x,w:n.w}:{x:o.x+3,w:t.base.canvas.width-6}}lampHead(e){let t=wo(this.art,e)?.base,o=t?.rects?.glow;return t&&o?{x:e.ax-t.ax+o.x+o.w/2,y:e.ay-t.ay+o.y+o.h/2}:{x:e.ax,y:e.ay-33}}drawHeadlights(e,t,o,n){if(!t.cars.length)return;let s=Ut("#fff1c4",64),a=Ut("#ff4a3a",16);for(let i of t.cars){if(i.x<o.x0-80||i.x>o.x1+80||i.y<o.y0-30||i.y>o.y1+30)continue;let l=i.x+i.dir*16;e.globalAlpha=.55*n,e.drawImage(s,Math.round(l+(i.dir>0?0:-46)),Math.round(i.y-15),46,16),e.globalAlpha=.8*n,e.drawImage(a,Math.round(i.x-i.dir*16-4),Math.round(i.y-11),8,8)}}drawFireflies(e,t,o,n,s){this.fliesFor!==t.exterior&&this.seedFireflies(t.exterior);let a=Ut("#d8ff7a",12),i=n/1e3;for(let l of this.flies){let d=l.x+Math.sin(i*l.sx+l.ph)*7,c=l.y+Math.cos(i*l.sy+l.ph*1.7)*4;if(d<o.x0-8||d>o.x1+8||c<o.y0-8||c>o.y1+8)continue;let u=Math.sin(i*l.blink+l.ph*3);if(u<=.2)continue;let f=Math.pow((u-.2)/.8,2)*s;e.globalAlpha=.9*f,e.drawImage(a,Math.round(d-6),Math.round(c-6)),e.globalAlpha=f,e.fillStyle="#f4ffc8",e.fillRect(Math.round(d),Math.round(c),1,1)}}seedFireflies(e){this.fliesFor=e,this.flies=[];let t=J(61925+e.bounds.w),o=e.props.filter(n=>n.kind==="bush"||n.kind==="flowers"||n.kind==="tree");if(o.length)for(let n=0;n<cp;n++){let s=o[Math.floor(t()*o.length)];this.flies.push({x:s.x+(t()-.5)*28,y:s.y-6-t()*14,ph:t()*Math.PI*2,sx:.25+t()*.35,sy:.3+t()*.4,blink:.6+t()*.9})}}};var An=["#ff4d6d","#ffb11f","#ffe14d","#3ddc84","#3fa7ff","#b06bff","#ff7ad9"],hp="#fff6dc",pp="#f2c75c",mp="#7cc4ff",jd="#ffcf3a",bp="#c98a12",gp="#fff6c2",cs=["#ffffff","#fff3a6","#ffd1f0","#bfe9ff"],us={0:260,1:150,2:0,3:240,4:-14},Gd={0:0,1:2.2,2:0,3:0,4:3},Rn=class{cap;n=0;x;y;vx;vy;age;life;ph;kind;color;constructor(e=600){this.cap=e,this.x=new Float32Array(e),this.y=new Float32Array(e),this.vx=new Float32Array(e),this.vy=new Float32Array(e),this.age=new Float32Array(e),this.life=new Float32Array(e),this.ph=new Float32Array(e),this.kind=new Uint8Array(e),this.color=new Uint8Array(e)}get count(){return this.n}spawn(e,t,o,n,s,a,i=0){if(this.n>=this.cap)return;let l=this.n++;this.kind[l]=e,this.x[l]=t,this.y[l]=o,this.vx[l]=n,this.vy[l]=s,this.age[l]=0,this.life[l]=Math.max(.01,a),this.ph[l]=Math.random()*6.283,this.color[l]=i}popcorn(e,t){let o=-(62+Math.random()*26);this.spawn(0,e+(Math.random()*4-2),t,Math.random()*28-14,o,-2*o/us[0]+.05)}confetti(e,t,o=42){for(let n=0;n<o;n++){let s=-Math.PI/2+(Math.random()-.5)*2.4,a=55+Math.random()*70;this.spawn(1,e+(Math.random()*6-3),t,Math.cos(s)*a,Math.sin(s)*a,1.3+Math.random()*.9,Math.floor(Math.random()*An.length))}}confettiFall(e,t,o){this.spawn(1,e,t,Math.random()*24-12,8+Math.random()*16,Math.max(.3,o/34)*(.85+Math.random()*.3),Math.floor(Math.random()*An.length))}rain(e,t,o){this.spawn(2,e,t,0,32,Math.max(.05,o/32))}coins(e,t,o,n,s=7){let a=us[3];for(let i=0;i<s;i++){let l=.55+i*.07+Math.random()*.06,d=o+(Math.random()*6-3),c=n+(Math.random()*3-1),u=e+(Math.random()*4-2);this.spawn(3,u,t,(d-u)/l,(c-t)/l-.5*a*l,l)}}sparkle(e,t,o=9){for(let n=0;n<o;n++){let s=n/o*Math.PI*2+Math.random()*.5,a=5+Math.random()*6;this.spawn(4,e+Math.cos(s)*a,t+Math.sin(s)*a*.8-6,Math.cos(s)*6,-10-Math.random()*8,.8+Math.random()*.6,Math.floor(Math.random()*cs.length))}}update(e){let t=Math.min(.1,Math.max(0,e)),o=0;for(;o<this.n;){if(this.age[o]+=t,this.age[o]>=this.life[o]){this.remove(o);continue}let n=this.kind[o];this.vy[o]+=us[n]*t,Gd[n]&&(this.vx[o]*=Math.max(0,1-Gd[n]*t)),n===1&&this.vy[o]>38&&(this.vy[o]=38),this.x[o]+=this.vx[o]*t,this.y[o]+=this.vy[o]*t,o++}}draw(e,t,o,n,s,a){if(this.n){for(let i=0;i<this.n;i++){let l=Math.round(this.x[i]),d=Math.round(this.y[i]);if(l<t-2||l>n+2||d<o-2||d>s+2)continue;let c=this.kind[i],u=1-this.age[i]/this.life[i];if(c===0)e.globalAlpha=1,e.fillStyle=hp,e.fillRect(l,d,2,2),e.fillStyle=pp,e.fillRect(l+1,d+1,1,1);else if(c===1){e.globalAlpha=Math.min(1,u*3.5),e.fillStyle=An[this.color[i]%An.length];let f=Math.sin(a/90+this.ph[i])>0;e.fillRect(l,d,f?2:1,f?1:2)}else c===3?(e.globalAlpha=1,Math.sin(a/70+this.ph[i])>-.3?(e.fillStyle=bp,e.fillRect(l-1,d-1,3,3),e.fillStyle=jd,e.fillRect(l-1,d-1,2,2),e.fillStyle=gp,e.fillRect(l-1,d-1,1,1)):(e.fillStyle=jd,e.fillRect(l,d-1,1,3))):c===4?(e.globalAlpha=Math.min(1,u*2.5),e.fillStyle=cs[this.color[i]%cs.length],Math.sin(a/90+this.ph[i])>0?(e.fillRect(l-1,d,3,1),e.fillRect(l,d-1,1,3)):e.fillRect(l,d,1,1)):(e.globalAlpha=.9,e.fillStyle=mp,e.fillRect(l,d,1,2))}e.globalAlpha=1}}clear(){this.n=0}remove(e){let t=--this.n;e!==t&&(this.x[e]=this.x[t],this.y[e]=this.y[t],this.vx[e]=this.vx[t],this.vy[e]=this.vy[t],this.age[e]=this.age[t],this.life[e]=this.life[t],this.ph[e]=this.ph[t],this.kind[e]=this.kind[t],this.color[e]=this.color[t])}};var yp={"\xD7":["000","101","010","101","000"],"+":["000","010","111","010","000"],0:["111","101","101","101","111"],1:["010","110","010","010","111"],2:["110","001","010","100","111"],3:["110","001","010","001","110"],4:["101","101","111","001","001"],5:["111","100","110","001","110"],6:["011","100","111","101","111"],7:["111","001","010","010","010"],8:["111","101","111","101","111"],9:["111","101","111","001","110"]},vp="#2b3346",kp="#151a26",xp="#ffe08a",Vd=new Map;function $d(r,e){let t=document.createElement("canvas");t.width=r,t.height=e;let o=t.getContext("2d");return o.imageSmoothingEnabled=!1,{c:t,ctx:o}}function wp(r){return r>9?"\xD79+":`\xD7${Math.max(0,Math.floor(r))}`}function Kd(r){let e=Math.min(10,Math.max(2,Math.floor(r))),t=Vd.get(e);if(t)return t;let n=[...wp(e)],a=n.length*4-1+4,i=9,{c:l,ctx:d}=$d(a,i);d.fillStyle=kp,d.fillRect(1,0,a-2,i),d.fillRect(0,1,a,i-2),d.fillStyle=vp,d.fillRect(1,1,a-2,i-2),d.fillStyle=xp;let c=2;for(let u of n){let f=yp[u];if(f)for(let h=0;h<5;h++)for(let p=0;p<3;p++)f[h][p]==="1"&&d.fillRect(c+p,2+h,1,1);c+=4}return t={canvas:l,ax:0,ay:i},Vd.set(e,t),t}var Sp="#2a3142",Mp={hourglass:{rows:["oooooooo",".owwwwo.",".oyyyyo.","..oyyo..","...oo...","..owwo..",".owyywo.",".oyyyyo.","oooooooo"],pal:{o:"#8a5a2b",w:"#e8f4ff",y:"#ffd166"}},hourglass_flip:{rows:["...oo...","..owwo..",".owwyyo.","oowyyyoo","o.oyyo.o","oowwwwoo",".owwwwo.","..owwo..","...oo..."],pal:{o:"#8a5a2b",w:"#e8f4ff",y:"#ffd166"}},cobweb:{rows:["w....w....w.",".w...w...w..","..wwwwwww...","..w.w.w.w...",".wwwwwwwww..","..w.w.w.w...","...wwwwww...","....w.w.....",".....ww.....","......s.....","......s.....",".....kkk...."],pal:{w:"#e9eef7",s:"#c9d1de",k:"#2b2b33"},outline:!1},storm:{rows:["...cccc....",".cccwwccc..","cwwwwwwwcc.","cwwwwwwwwwc",".cccccyccc.",".....yy....","....yy.....",".....y....."],pal:{c:"#7d8799",w:"#c3cad6",y:"#ffd23f"}}},fs=new Map;function qd(r){if(fs.has(r))return fs.get(r);let e=Mp[r],t=null;if(e&&typeof document<"u"){let o=Math.max(...e.rows.map(i=>i.length)),n=e.rows.length,{c:s,ctx:a}=$d(o+2,n+2);if(a.fillStyle=Sp,e.outline!==!1)for(let i=0;i<n;i++)for(let l=0;l<e.rows[i].length;l++)e.pal[e.rows[i][l]]&&a.fillRect(l,i,3,3);for(let i=0;i<n;i++)for(let l=0;l<e.rows[i].length;l++){let d=e.pal[e.rows[i][l]];d&&(a.fillStyle=d,a.fillRect(l+1,i+1,1,1))}t={canvas:s,ax:Math.floor((o+2)/2),ay:n+2}}return fs.set(r,t),t}var Ud=["browser","idle","chat","code"],Ap={down:0,up:-9,left:-5,right:5},Rp={down:11,up:8,left:9,right:9},Cp=9,hs=.2,Tp=`rgba(18,40,26,${hs})`,So=class{constructor(e,t,o,n){this.canvas=e;this.art=t;this.sim=o;this.camera=n;this.ctx=e.getContext("2d",{alpha:!1}),this.ctx||(()=>{throw new Error("no 2d context")})(),this.exterior=es(o.building.cols),this.lighting=new Mn(t,o)}canvas;art;sim;camera;ctx;areas=new Map;heads=new Map;exterior;shells=[];shellWindows=[];base=null;baseX=0;baseY=0;baseCols=-1;layoutVersion=-1;assetsVersion=0;builtAssetsVersion=0;cars=[];nextCarAt=0;ents=[];pool=[];date=new Date;icons=[];particles=new Rn;roomFx=new hn;dt=0;iconCount=0;elevatorVis=[];occupiedSlots=new Set;hourOverride=null;clock=()=>Date.now();lighting;assets=null;night=0;clearColor="#7fae62";grass=null;theme="none";setAssets(e){this.assets=e,this.assetsVersion++}sync(e="none"){let t=this.sim,o=e!==this.theme;this.theme=e;let n=this.builtAssetsVersion!==this.assetsVersion||o;if((this.baseCols!==t.building.cols||n)&&this.buildBase(),this.layoutVersion!==t.layoutVersion||n){this.layoutVersion=t.layoutVersion;let s=new Set;for(let a of[...t.building.core,t.building.corridor]){s.add(a.id);let i=this.areas.get(a.id);(!i||i.layout!==a||n)&&this.areas.set(a.id,ls(this.art,a,void 0,this.assets,e))}for(let a of t.rooms.values())a.present&&s.add(a.id);for(let a of[...this.areas.keys()])s.has(a)||this.areas.delete(a);this.elevatorVis=this.areas.get("core:recepcao")?.wallItems.filter(a=>a.kind==="elevator")??[]}this.occupiedSlots.clear();for(let s of t.rooms.values()){if(!s.present)continue;this.occupiedSlots.add(s.slot);let a=this.areas.get(s.id);!a||a.layout!==s.layout||a.version!==s.version||n?this.areas.set(s.id,ls(this.art,s.layout,s,this.assets,e)):a.room=s}for(let[s,a]of this.areas)a.room&&!a.room.present&&this.areas.delete(s);this.builtAssetsVersion=this.assetsVersion}buildBase(){let e=this.sim.building.cols;this.baseCols=e,this.exterior=es(e);let t=this.exterior.bounds;this.baseX=t.x*16,this.baseY=t.y*16;let o=document.createElement("canvas");o.width=t.w*16,o.height=t.h*16;let n=o.getContext("2d");n.imageSmoothingEnabled=!1,n.translate(-this.baseX,-this.baseY),ds(this.art,n,this.exterior.floors,[]);let s=this.exterior.streetY+Math.round(this.exterior.streetH/2)-1;n.fillStyle="rgba(255,236,170,0.75)";for(let i=this.baseX+4;i<this.baseX+o.width;i+=24)n.fillRect(i,s,12,2);this.shells=[],this.shellWindows=[];for(let i=Ue;i<e;i++)for(let l of["north","south"]){let d=id(un(i,l),i===e-1);this.shells.push(d),ds(this.art,n,d.floors,d.walls);for(let c of d.windows)this.shellWindows.push(wn(c,`shell:${d.slot}`))}this.desaturate(n);let a=64;try{let i=document.createElement("canvas");i.width=2*a,i.height=2*a;let l=i.getContext("2d");l.imageSmoothingEnabled=!1;for(let[b,v]of[[0,0],[1,0],[0,1],[1,1]])l.setTransform(b?-1:1,0,0,v?-1:1,b?2*a:0,v?2*a:0),l.drawImage(o,0,0,a,a,0,0,a,a);l.setTransform(1,0,0,1,0,0);let d=l.getImageData(0,0,2*a,2*a).data,c=0,u=0,f=0;for(let b=0;b<d.length;b+=4)c+=d[b],u+=d[b+1],f+=d[b+2];let h=d.length/4,p=`rgb(${Math.round(c/h)},${Math.round(u/h)},${Math.round(f/h)})`;l.globalAlpha=.6,l.fillStyle=p,l.fillRect(0,0,2*a,2*a),l.globalAlpha=1,l.fillStyle=Tp,l.fillRect(0,0,2*a,2*a),this.grass=this.ctx.createPattern(i,"repeat");let m=hs;this.clearColor=`rgb(${Math.round(c/h*(1-m)+18*m)},${Math.round(u/h*(1-m)+40*m)},${Math.round(f/h*(1-m)+26*m)})`}catch{this.grass=null,this.clearColor="#6f9a5a"}this.finishBase(n,e),this.base=o}desaturate(e){let t=this.exterior.bounds;e.save();try{e.globalCompositeOperation="saturation",e.fillStyle="rgba(128,128,128,0.16)",e.fillRect(t.x*16,t.y*16,t.w*16,t.h*16)}catch{}e.restore()}finishBase(e,t){let o=this.exterior.bounds,n=o.x*16,s=o.y*16,a=o.w*16,i=o.h*16;e.save();let l=t*U,d=(u,f,h)=>{let p=Math.max(0,Math.min(1,(h-u)/Math.max(1e-6,f-u)));return p*p*(3-2*p)};try{let u=document.createElement("canvas");u.width=o.w,u.height=o.h;let f=u.getContext("2d"),h=f.createImageData(o.w,o.h);for(let p=0;p<o.h;p++)for(let m=0;m<o.w;m++){let b=o.x+m+.5,v=o.y+p+.5,k=b<0?d(6,-o.x,-b):b>l?d(6,o.x+o.w-l,b-l):0,w=v<0?d(5,-o.y,-v):v>ue?d(12,o.y+o.h-ue,v-ue):0,x=(p*o.w+m)*4;h.data[x]=18,h.data[x+1]=40,h.data[x+2]=26,h.data[x+3]=Math.round(Math.max(k,w)*hs*255)}f.putImageData(h,0,0),e.imageSmoothingEnabled=!0,e.drawImage(u,n,s,a,i),e.imageSmoothingEnabled=!1}catch{}let c=(ae+1.25)*16;e.fillStyle="#3f4652",e.fillRect(-1.75*16,c,1.5*16,2.5*16),e.fillStyle="#596170",e.fillRect(-1.75*16+2,c+2,1.5*16-4,2.5*16-4),e.fillStyle="#4b525f";for(let u=c+4;u<c+2.5*16-4;u+=3)e.fillRect(-1.75*16+3,u,1.5*16-6,1);e.restore()}frame(e,t,o,n){let{ctx:s,camera:a}=this;this.date.setTime(this.clock()),this.dt=t,this.updateCars(e,t);let i=this.canvas.width,l=this.canvas.height;s.setTransform(1,0,0,1,0,0),s.imageSmoothingEnabled=!1,s.fillStyle=this.clearColor,s.fillRect(0,0,i,l);let{scale:d,ox:c,oy:u}=a.transform();s.setTransform(d,0,0,d,c,u);let f=-c/d,h=-u/d,p=f+i/d,m=h+l/d;if(this.grass&&this.base){let S=this.baseX+this.base.width,I=this.baseY+this.base.height;(f<this.baseX||h<this.baseY||p>S||m>I)&&(s.fillStyle=this.grass,s.save(),s.translate(this.baseX,this.baseY),s.fillRect(f-this.baseX-1,h-this.baseY-1,p-f+2,m-h+2),s.restore())}let b=(S,I,O,E)=>S<p&&S+O>f&&I<m&&I+E>h;if(this.base){let S=Math.max(0,Math.floor(f-this.baseX)-1),I=Math.max(0,Math.floor(h-this.baseY)-1),O=Math.min(this.base.width-S,Math.ceil(p-f)+3),E=Math.min(this.base.height-I,Math.ceil(m-h)+3);O>0&&E>0&&s.drawImage(this.base,S,I,O,E,this.baseX+S,this.baseY+I,O,E)}if(this.hourOverride!==null){let S=Math.round(this.hourOverride*60);this.date.setHours(Math.floor(S/60)%24,S%60)}let v=this.lighting.update(e,kd(o),this.hourOverride,this.date),k=e;for(let S of this.shellWindows){let I=Number(S.areaId.slice(6)),O=this.roomInSlot(I);O&&O.phase==="ready"||b(S.cx-24,S.baseY-40,48,44)&&this.drawWindow(S,v,k,1)}for(let S of this.areas.values()){let I=S.px;if(!b(I.x,I.y-vt,I.w,I.h+vt))continue;let O=S.room?lt(S.room.phase,S.room.progress(e)):go;this.drawFloor(S,O)}for(let S of this.areas.values()){let I=S.px;if(!b(I.x,I.y-vt,I.w,I.h+vt))continue;let O=S.room?lt(S.room.phase,S.room.progress(e)):go;this.drawWalls(S,O,e,v)}let w={x0:f,y0:h,x1:p,y1:m};this.roomFx.drawFloor(s,this.sim,e,w);let x=this.ents;x.length=0;let A=0,C=(S,I,O,E,z)=>{let V=this.pool[A];V?(V.k=S,V.y=I,V.ref=O,V.area=E,V.scale=z):this.pool[A]=V={k:S,y:I,ref:O,area:E,scale:z},A++,x.push(V)};for(let S of this.areas.values()){let I=S.px;if(!b(I.x-16,I.y-48,I.w+32,I.h+64))continue;let O=S.room?lt(S.room.phase,S.room.progress(e)):go;for(let E of S.furniture){let z=O.mode==="none"?1:jl(O,E.order);if(z<=.01||!b(E.ax-48,E.ay-64,96,68))continue;C(0,E.ay,E,S,z),wo(this.art,E,this.furnState(E,e))?.front&&C(1,E.ay+.5,E,S,z)}}for(let S of this.sim.people()){let I=this.headOf(S);if(I.visible=!1,!(S.inside||S.alpha<=.01||e<S.hiddenUntil)){if(!b(S.x-24,S.y-48,48,56)){I.x=S.x,I.y=S.y-26,I.feetY=S.y;continue}C(2,S.depth(),S,null,1)}}for(let S of this.exterior.props){if(!b(S.x-24,S.y-56,48,60))continue;let I=1;if(S.whenRoom!==void 0){let O=this.roomInSlot(S.whenRoom);if(!O)continue;if(O.phase==="building"||O.phase==="dismantling"){let E=O.progress(e);if(I=O.phase==="building"?Math.min(1,E*3):1-Math.min(1,Math.max(0,(E-.75)*4)),I<=.02)continue}}C(3,S.y,S,null,I)}for(let S of this.shells){let I=this.roomInSlot(S.slot),O=1;if(I){if(I.phase!=="building"&&I.phase!=="dismantling")continue;let E=I.progress(e);if(O=I.phase==="building"?1-Math.min(1,E*3):Math.min(1,Math.max(0,(E-.75)*4)),O<=.02)continue}for(let E of S.props)b(E.x-24,E.y-56,48,60)&&C(3,E.y,E,null,O)}for(let S of this.cars)b(S.x-24,S.y-24,48,28)&&C(4,S.y,S,null,1);x.sort((S,I)=>S.y-I.y||S.k-I.k),this.iconCount=0;for(let S of x)switch(S.k){case 0:this.drawFurniture(S.ref,S.area,S.scale,!1,e);break;case 1:this.drawFurniture(S.ref,S.area,S.scale,!0,e);break;case 2:this.drawCharacter(S.ref,e,n);break;case 3:this.drawProp(S.ref,S.scale);break;case 4:this.drawCar(S.ref);break}if(this.drawPingPong(e),this.drawCobwebs(e),this.drainEffects(e),this.roomFx.emit(this.particles,this.sim,e,t,w),this.particles.update(t),this.particles.draw(s,f,h,p,m,e),this.night=this.lighting.night,this.drawLighting(e,f,h,p,m),this.theme!=="none")for(let S of this.areas.values())S.room&&S.room.phase!=="ready"||b(S.px.x,S.px.y,S.px.w,S.px.h)&&Od(s,this.theme,S.layout,S.room?S.room.light(e):1);this.roomFx.drawLights(s,this.sim,this.heads,e,w);for(let S=0;S<this.iconCount;S++){let I=this.icons[S],O=this.icon(I.name);if(!O)continue;s.globalAlpha=I.alpha;let E=Math.round(I.x-O.ax),z=Math.round(I.y-O.ay-I.bounce);if(s.drawImage(O.canvas,E,z),I.badge>1){let V=Kd(I.badge);s.drawImage(V.canvas,E+O.canvas.width-1,z+O.canvas.height-V.ay+1)}}s.globalAlpha=1}headOf(e){let t=this.heads.get(e.id);return t||this.heads.set(e.id,t={x:0,y:0,feetY:0,visible:!1,bx:0,by:0,bw:0,bh:0,depth:0}),t}pruneHeads(){for(let e of this.heads.keys())this.sim.person(e)||this.heads.delete(e)}roomInSlot(e){if(this.occupiedSlots.has(e)){for(let t of this.sim.rooms.values())if(t.slot===e&&t.present)return t}}drawFloor(e,t){let{ctx:o}=this,n=e.px;if(t.floor>=1){o.drawImage(e.floor,n.x,n.y);return}if(t.floor<=0)return;let s=e.layout.rect.w,a=e.layout.rect.h,i=t.floor*1.06;for(let l=0;l<a;l++)for(let d=0;d<s;d++)Gl(d,l,s,a)>i||o.drawImage(e.floor,d*16,l*16,16,16,n.x+d*16,n.y+l*16,16,16)}drawWalls(e,t,o,n){let{ctx:s}=this,a=e.px;if(t.walls<=0)return;let i=Math.round((1-t.walls)*10);t.walls<1&&(s.globalAlpha=t.walls),s.drawImage(e.walls,a.x,a.y-vt+i);for(let l of e.wallItems)this.drawWallItem(e,l,o,n,i);if(s.globalAlpha=1,e.sign&&t.sign>0){let l=Math.round((1-t.sign)*-18);s.globalAlpha=t.sign,this.drawSign(e,e.sign,l),s.globalAlpha=1}}drawWallItem(e,t,o,n,s){let{ctx:a}=this;switch(t.kind){case"window":this.drawWindow(t,n,o,1,s);return;case"elevator":{let i=this.elevatorVis.indexOf(t),l=this.sim.elevators[i]?.state??0,d=be(this.art,"elevator",t.variant,l,t.seed);if(!d)return;let c=xe(t,d.base);a.drawImage(d.base.canvas,c.x,c.y+s),Ld(a,this.theme,t.cx,t.baseY+s);return}case"light_switch":{let i=e.room?e.room.lightOn:!0,l=be(this.art,"light_switch",i?"on":"off",0,t.seed);if(!l)return;let d=xe(t,l.base);a.drawImage(l.base.canvas,d.x,d.y+s);return}case"clock":{let i=be(this.art,"clock",t.variant,0,t.seed);if(!i)return;let l=xe(t,i.base);a.drawImage(i.base.canvas,l.x,l.y+s);let d=i.base.rects?.face;d&&this.safe(()=>this.art.drawClock(a,{x:l.x+d.x,y:l.y+s+d.y,w:d.w,h:d.h},this.date));return}case"whiteboard":{let i=be(this.art,"whiteboard",t.variant,0,t.seed);if(!i)return;let l=xe(t,i.base);a.drawImage(i.base.canvas,l.x,l.y+s);let d=i.base.rects?.board;d&&this.safe(()=>this.art.drawBoard(a,{x:l.x+d.x,y:l.y+s+d.y,w:d.w,h:d.h},e.room?.board??[],o));return}case"tv":{let i=be(this.art,"tv",t.variant,0,t.seed);if(!i)return;let l=xe(t,i.base);a.drawImage(i.base.canvas,l.x,l.y+s);let d=i.base.rects?.tv,c=this.sim.social.tvScreen(),u=c?c.mode:Ud[Math.floor(o/9e3)%Ud.length],f=c?c.seed:t.seed;d&&this.safe(()=>this.art.drawScreen(a,{x:l.x+d.x,y:l.y+s+d.y,w:d.w,h:d.h},u,o,f));return}case"mirror":{let i=be(this.art,"mirror",t.variant,0,t.seed);if(!i)return;let l=xe(t,i.base);a.drawImage(i.base.canvas,l.x,l.y+s);let d=i.base.rects?.glass;d&&this.drawReflection(t,l.x+d.x,l.y+s+d.y,d.w,d.h);return}default:{let i=be(this.art,t.kind,t.variant,0,t.seed);if(!i)return;let l=xe(t,i.base);a.drawImage(i.base.canvas,l.x,l.y+s)}}}drawWindow(e,t,o,n,s=0){let{ctx:a}=this,i=be(this.art,"window",e.variant,0,e.seed);if(!i)return;let l=xe(e,i.base),d=i.base.rects?.glass;if(!d){let c=It(i.base.canvas);d={x:c.x+2,y:c.y+2,w:c.w-4,h:c.h-4}}a.globalAlpha*=n,this.safe(()=>this.art.drawWindowView(a,{x:l.x+d.x,y:l.y+s+d.y,w:d.w,h:d.h},t,o,e.seed)),Bd(a,this.theme,{x:l.x+d.x,y:l.y+s+d.y,w:d.w,h:d.h},o,e.seed),a.drawImage(i.base.canvas,l.x,l.y+s)}drawSign(e,t,o){let{ctx:n}=this;if(!e.room&&this.assets?.signage&&e.id==="core:recepcao"){let i=this.assets.signage,l=80,c=Math.min(l/i.w,24/i.h),u=c>=1?Math.floor(c):c,f=Math.round(i.w*u),h=Math.round(i.h*u);n.save(),n.imageSmoothingEnabled=u<1,n.drawImage(i.img,Math.round(t.cx-f/2),Math.round(t.baseY-8-h)+o,f,h),n.restore();return}let s=be(this.art,"sign",t.variant,0,t.seed);if(!s)return;let a=xe(t,s.base);n.drawImage(s.base.canvas,a.x,a.y+o)}signRect(e){if(!e.sign||!e.room&&this.assets?.signage&&e.id==="core:recepcao")return null;let t=be(this.art,"sign",e.sign.variant,0,e.sign.seed);if(!t)return null;let o=xe(e.sign,t.base),n=t.base.rects?.sign??(()=>{let s=It(t.base.canvas);return{x:s.x+3,y:s.y+3,w:s.w-6,h:s.h-6}})();return{x:o.x+n.x,y:o.y+n.y,w:n.w,h:n.h}}paintingRect(e){let t=this.areas.get(e),o=t?.layout.wallItems.find(l=>l.kind==="painting");if(!t||!o)return null;let n=wn(o,t.id),s=be(this.art,"painting",o.variant==="wide"?void 0:o.variant,0,n.seed);if(!s)return null;let a=xe(n,s.base),i=It(s.base.canvas);return{x:a.x+i.x,y:a.y+i.y,w:i.w,h:i.h}}signIsDark(e){let t=e.sign?be(this.art,"sign",e.sign.variant,0,e.sign.seed):null;if(!t)return!1;let o=t.base.canvas;if(o.__dark!==void 0)return o.__dark;let n=!1;try{let s=t.base.rects?.sign??{x:2,y:2,w:o.width-4,h:o.height-4},a=o.getContext("2d").getImageData(s.x,s.y,Math.max(1,s.w),Math.max(1,s.h)).data,i=0,l=0;for(let d=0;d<a.length;d+=4)a[d+3]<128||(i+=.2126*a[d]+.7152*a[d+1]+.0722*a[d+2],l++);n=l>0&&i/l<120}catch{n=!1}return o.__dark=n,n}furnState(e,t){return e.kind==="coffee_machine"?(this.sim.machineUntil.get(e.id)??0)>t?1:0:e.kind==="toilet_stall"&&this.sim.stallBusy.has(e.id)?1:0}drawFurniture(e,t,o,n,s){let{ctx:a}=this,i=this.furnState(e,s),l=wo(this.art,e,i);if(!l)return;let d=n?l.front:Td(this.theme,e.kind,t.layout,e.seed)??l.base;if(!d)return;let c=Math.round(e.ax-d.ax),u=Math.round(e.ay-d.ay),f=o!==1;if(f&&(a.save(),a.translate(e.ax,e.ay),a.scale(o,o),a.translate(-e.ax,-e.ay)),a.drawImage(d.canvas,c,u),!n){if(e.kind==="desk"&&d.rects?.screen){let h=d.rects.screen,p=this.deskScreen(e,t);this.safe(()=>this.art.drawScreen(a,{x:c+h.x,y:u+h.y,w:h.w,h:h.h},p,s,e.seed))}else if(e.kind==="coffee_machine"&&i===1)this.drawSteam(e.ax,u+2,s,e.seed);else if(e.kind==="arcade"&&d.rects?.screen){let h=this.sim.social.arcadeSeed(),p=d.rects.screen;h!==null&&this.safe(()=>this.art.drawScreen(a,{x:c+p.x,y:u+p.y,w:p.w,h:p.h},"game",s,h))}}f&&a.restore()}deskScreen(e,t){let o=t.room;if(o&&o.light(this.sim.now)<.3)return"off";let n=e.seatSpot?this.sim.spots.ownerOf(e.seatSpot):void 0,s=n?this.sim.chars.get(n):void 0;if(!s||s.leaving)return"off";let a=s.atSpot===e.seatSpot;return s.mode==="wait"?"alert":a?s.mode==="work"?cd(s.info.activity?.kind):s.mode==="shell"?"progress":"idle":"idle"}drawSteam(e,t,o,n){let{ctx:s}=this;s.fillStyle="#ffffff";for(let a=0;a<3;a++){let i=((o/900+a/3+n%7/7)%1+1)%1;s.globalAlpha=.75*(1-i);let l=Math.round(e-1+Math.sin(i*6+a*2)*1.5+(a-1)),d=Math.round(t-i*9);s.fillRect(l,d,1,2)}s.globalAlpha=1}drawCharacter(e,t,o){let{ctx:n}=this,s=this.headOf(e),a=Math.round(e.x+e.offX),i=Math.round(e.y+e.offY);if(n.globalAlpha=e.alpha,e.mode==="wait"&&this.drawAlertRing(a,i,t),o.agent===e.id?this.drawRing(a,i,"#7fe3ff",t,!0):o.hover===e.id&&this.drawRing(a,i,"#ffffff",t,!1),!e.seated){let h=Md();n.drawImage(h.canvas,a-h.ax,i-h.ay)}let l=null,d=this.req;d.appearance=e.appearance,d.dir=e.dir,d.pose=e.pose,d.held=e.held,d.seated=e.seated,d.costume=is(this.theme,e.info.seed);try{l=this.charSprite(d,e.animT)}catch{l=null}if(!l&&(d.pose==="wait"||d.held==="popcorn")){d.pose=d.pose==="wait"?"sit":d.pose,d.held="none";try{l=this.charSprite(d,e.animT)}catch{l=null}}if(l){let h=a-l.ax,p=i-l.ay;n.drawImage(l.canvas,h,p);let m=It(l.canvas);s.bx=h+m.x,s.by=p+m.y,s.bw=m.w,s.bh=m.h,s.y=p+m.y}else s.bx=a-7,s.by=i-26,s.bw=14,s.bh=26,s.y=i-26;n.globalAlpha=1,s.x=a,s.feetY=i,s.visible=!0,s.depth=e.depth();let c=e.mode==="wait"?"alert":e.icon,u=e.mode==="shell"&&e.shellSince>0&&!e.leaving,f=0;if(u&&(!c||c==="zzz")&&(c=yl(t),f=e.shellCount),c){let h=c==="alert"?Math.round(Math.abs(Math.sin(t/180))*4):c==="zzz"?Math.round(Math.sin(t/500)*1.5):c==="hourglass"||c==="hourglass_flip"?t%jr<110?1:0:Math.round(Math.max(0,1-(t-e.iconAt)/250)*4),p=c==="storm"?rn:0;this.pushIcon(a,s.y-2-p,c,h,e.alpha,f),c==="storm"&&Math.random()<this.dt*24&&this.particles.rain(a-3+Math.floor(Math.random()*7),s.y-3-p,p+1)}if(u&&e.shellStage==="nap"&&e.pose==="sleep"&&this.pushIcon(a+10,s.y-13,"zzz",Math.round(Math.sin(t/500)*1.5),e.alpha,0),u&&e.pose==="wait"&&e.held==="popcorn"&&l&&t>=e.popcornAt){e.popcornAt=t+450+Math.random()*1200;let h=a-1+(Ap[e.dir]??0),p=i-1-(Rp[e.dir]??10);this.particles.popcorn(h,p),Math.random()<.3&&this.particles.popcorn(h,p)}}pushIcon(e,t,o,n,s,a){if(this.iconCount>=256)return;let i=this.icons[this.iconCount];i||(this.icons[this.iconCount]=i={x:0,y:0,name:o,bounce:0,alpha:1,badge:0}),i.x=e,i.y=t,i.name=o,i.bounce=n,i.alpha=s,i.badge=a,this.iconCount++}charSprite(e,t){let{art:o}=this,n=Math.max(1,o.poseFrameCount(e.pose)||1),s=Math.max(30,o.poseFrameDuration(e.pose)||500);return e.frame=Math.floor(t/s)%n,o.characterSprite(e)}drawCobwebs(e){if(this.sim.visit)return;let{ctx:t}=this;for(let o of this.sim.chars.values()){if(o.mode!=="shell"||!o.shellSince||o.leaving||!o.seated||o.atSpot!==o.homeSpot)continue;let n=gl(e-o.shellSince);if(!n)continue;let s=this.heads.get(o.id);if(!s||!s.visible)continue;let a=this.icon("cobweb");if(!a)return;let i=(o.info.seed&1)===0,l=this.neighborAt(s,-1),d=this.neighborAt(s,1);(i?l&&!d:d&&!l)&&(i=!i),t.globalAlpha=o.alpha,this.drawWeb(a,s,i,n,i?l:d),o.shellStage==="nap"&&this.drawWeb(a,s,!i,1,i?d:l)}t.globalAlpha=1}neighborAt(e,t){for(let o of this.heads.values()){if(o===e||!o.visible||Math.abs(o.feetY-e.feetY)>10)continue;let n=(o.x-e.x)*t;if(n>0&&n<2.2*16)return!0}return!1}drawWeb(e,t,o,n,s){let{ctx:a}=this,i=e.canvas.width*n,l=e.canvas.height*n,d=s?Math.min(i-3*n,Cp):i-3*n,c=Math.round(t.by+2);if(o){a.drawImage(e.canvas,Math.round(t.bx-d),c,i,l);return}let u=Math.round(t.bx+t.bw+d-i);a.save(),a.translate(u+i,c),a.scale(-1,1),a.drawImage(e.canvas,0,0,i,l),a.restore()}drainEffects(e){let t=this.sim.effects;for(let o=0;o<t.length;o++){let n=t[o],s=this.heads.get(n.charId);if(!(!s||!s.visible||e-n.at>1500)){if(n.kind==="confetti")this.particles.confetti(s.x,s.y-4);else if(n.kind==="sparkle")this.particles.sparkle(s.x,s.y+4);else if(n.kind==="coins"){let a=this.heads.get(n.toId);a&&a.visible&&this.particles.coins(s.x,s.y+2,a.x,a.y+2)}}}t.length=0}reflectReq={appearance:void 0,dir:"down",pose:"stand",frame:0,held:"none",seated:!1};drawReflection(e,t,o,n,s){let{ctx:a}=this;for(let i of this.sim.chars.values()){if(i.inside||i.alpha<.5||i.dir!=="up"||i.seated||Math.abs(i.x-e.cx)>5)continue;let l=i.y-e.baseY;if(l<14||l>30)continue;let d=this.reflectReq;d.appearance=i.appearance,d.pose=i.pose==="groom"?"groom":"stand",d.held=i.pose==="groom"?i.held:"none",d.seated=!1,d.costume=is(this.theme,i.info.seed);let c;try{c=this.charSprite(d,i.animT)}catch{return}a.save(),a.beginPath(),a.rect(t,o,n,s),a.clip(),a.globalAlpha=.8*i.alpha,a.drawImage(c.canvas,Math.round(t+n/2-c.ax),Math.round(o-6)),a.globalAlpha=.28,a.fillStyle="#cfe6f2",a.fillRect(t,o,n,s),a.restore();return}}req={appearance:void 0,dir:"down",pose:"stand",frame:0,held:"none",seated:!1};drawRing(e,t,o,n,s){let{ctx:a}=this,i=s?1+Math.sin(n/220)*.08:1;a.save(),a.globalAlpha*=s?.95:.6,a.strokeStyle=o,a.lineWidth=1,a.beginPath(),a.ellipse(e,t,8*i,3.5*i,0,0,Math.PI*2),a.stroke(),a.restore()}drawAlertRing(e,t,o){let{ctx:n}=this,s=o%1100/1100;n.save(),n.strokeStyle="#ffb11f",n.lineWidth=1.5,n.globalAlpha*=.9*(1-s),n.beginPath(),n.ellipse(e,t,6+s*12,2.5+s*5,0,0,Math.PI*2),n.stroke(),n.restore()}drawProp(e,t){if(e.kind==="paving"){let n=this.pavingCanvas(e);t<1&&(this.ctx.globalAlpha=t),this.ctx.drawImage(n,e.x,e.y),this.ctx.globalAlpha=1;return}let o=wd(e);t<1&&(this.ctx.globalAlpha=t),this.ctx.drawImage(o.canvas,Math.round(e.x-o.ax),Math.round(e.y-o.ay)),this.ctx.globalAlpha=1}pavings=new Map;pavingCanvas(e){let t=`${e.x},${e.y}`,o=this.pavings.get(t);if(o)return o;o=document.createElement("canvas"),o.width=32,o.height=32;let n=o.getContext("2d");return n.imageSmoothingEnabled=!1,n.translate(-e.x,-e.y),this.safe(()=>this.art.drawFloor(n,"sidewalk",e.x,e.y,32,32,{seed:e.seed})),this.pavings.set(t,o),o}drawCar(e){let t=Sd(e.variant,e.dir<0);this.ctx.drawImage(t.canvas,Math.round(e.x-t.ax),Math.round(e.y-t.ay))}updateCars(e,t){let o=this.exterior.bounds,n=o.x*16-40,s=(o.x+o.w)*16+40;if(e>=this.nextCarAt){this.nextCarAt=e+4e3+Math.random()*9e3;let a=this.exterior.lanes[Math.floor(Math.random()*this.exterior.lanes.length)];a&&this.cars.push({x:a.dir>0?n:s,y:a.y,dir:a.dir,speed:38+Math.random()*30,variant:Math.floor(Math.random()*6)})}for(let a of this.cars)a.x+=a.dir*a.speed*Math.min(t,.1);this.cars.length&&(this.cars=this.cars.filter(a=>a.x>=n-10&&a.x<=s+10))}drawPingPong(e){let{ctx:t}=this;for(let o of this.sim.social.gatherings){if(o.kind!=="pingpong"||o.phase!=="run")continue;let n,s;for(let p of o.members)p.role!=="player"||p.left||(n?s=this.sim.chars.get(p.id):n=this.sim.chars.get(p.id));if(!n||!s)continue;let a=n.x<s.x?n:s,i=n.x<s.x?s:n,l=1100,d=(e-o.startAt)%(l*2)/l,c=d<1?d:2-d,u=a.x+9+(i.x-a.x-18)*c,f=(a.y+i.y)/2-9,h=Math.sin(Math.PI*(c*2%1))*6;t.fillStyle="rgba(30,40,60,0.35)",t.fillRect(Math.round(u)-1,Math.round(f)+1,2,1),t.fillStyle="#ffffff",t.fillRect(Math.round(u)-1,Math.round(f-h)-1,2,2)}}icon(e){try{let t=this.art.iconSprite(e);if(t&&t.canvas.width>0)return t}catch{}return qd(e)}drawLighting(e,t,o,n,s){let{ctx:a}=this,i={x0:t,y0:o,x1:n,y1:s};this.lighting.drawAmbient(a,this,i,e,this.dt);let l=this.night;for(let d of this.areas.values()){let c=d.room;if(!c||!d.layout.shade)continue;let u=c.light(e),f=(c.phase==="building"?.5:.74)+.1*l,h=c.phase==="building"||c.phase==="dismantling"?lt(c.phase,c.progress(e)).floor:1,p=(1-u)*f*h;if(p<=.01)continue;let m=d.layout.shade;a.fillStyle=`rgba(8,12,36,${p})`,a.fillRect(m.x,m.y,m.w,m.h)}this.lighting.drawGlows(a,this,i,e)}safe(e){try{e()}catch{}}};var Cn=class{constructor(e,t,o=0){this.w=e;this.h=t;this.version=o;this.cells=new Uint8Array(e*t)}w;h;version;cells;inside(e,t){return e>=0&&t>=0&&e<this.w&&t<this.h}get(e,t){return this.inside(e,t)?this.cells[t*this.w+e]:0}set(e,t,o){this.inside(e,t)&&(this.cells[t*this.w+e]=o)}walkable(e,t){return this.get(e,t)!==0}fill(e,t,o,n,s){for(let a=t;a<t+n;a++)for(let i=e;i<e+o;i++)this.set(i,a,s)}nearestWalkable(e,t,o=12){if(this.walkable(e,t))return{x:e,y:t};for(let n=1;n<=o;n++){let s=null,a=1/0;for(let i=-n;i<=n;i++)for(let l=-n;l<=n;l++){if(Math.max(Math.abs(l),Math.abs(i))!==n||!this.walkable(e+l,t+i))continue;let d=l*l+i*i;d<a&&(a=d,s={x:e+l,y:t+i})}if(s)return s}return null}reachableFrom(e,t){let o=new Uint8Array(this.w*this.h);if(!this.walkable(e,t))return o;let n=new Int32Array(this.w*this.h),s=0,a=0;for(n[a++]=t*this.w+e,o[t*this.w+e]=1;s<a;){let i=n[s++],l=i%this.w,d=(i-l)/this.w;for(let c=0;c<4;c++){let u=l+(c===0?1:c===1?-1:0),f=d+(c===2?1:c===3?-1:0);if(!this.walkable(u,f))continue;let h=f*this.w+u;o[h]||(o[h]=1,n[a++]=h)}}return o}};var Ip="core:corredor",Tn=["ficus","palm","monstera","bonsai"],In=["fern","succulent","flower"],Yd=["#8b9bb0","#8597ab","#909fb3"];function Xd(r){let e=r*U,t=new Ne(Ip,"corridor",{x:0,y:ae,w:e,h:Te});t.floor("concrete",0,0,e,Te,501);for(let o=0;o<Te;o++)t.furn("glass_partition",0,o,o===0||o===Te-1?"end":"v",{order:.1}),t.furn("glass_partition",e-1,o,o===0||o===Te-1?"end":"v",{order:.1});t.walk(1,0,e-2,Te);for(let o=0;o<r;o++){let n=o*U,s=o===r-1;if(o===0)t.furn("plant_tall",n+2,4,"palm",{order:.5}),t.furn("plant_small",n+13,4,"flower",{order:.5});else if(o===1){let a=t.furn("bench",n+2,0,void 0,{order:.5});for(let i=0;i<2;i++)t.seat("bench","bench",n+2+i,0,"down",void 0,{noFurniture:!0,furnitureId:a});t.furn("plant_tall",n+13,0,"monstera",{order:.5})}else{let a=o-Ue;if(a%2===0)t.furn("water_cooler",n+3,0,void 0,{order:.5}),t.spot("water",n+3,1,"up",{dy:-3}),t.furn("plant_small",n+4,0,In[a%In.length],{order:.5});else{let i=t.furn("bench",n+11,0,void 0,{order:.5});for(let l=0;l<2;l++)t.seat("bench","bench",n+11+l,0,"down",void 0,{noFurniture:!0,furnitureId:i});t.furn("plant_tall",n+13,0,Tn[a%Tn.length],{order:.5})}a%2===1&&t.furn("plant_small",n+12,4,In[(a+1)%In.length],{order:.5})}!s&&o%2===1&&t.furn("plant_tall",n+15,4,Tn[(o+1)%Tn.length],{order:.5}),t.rug(n+2,1.95,U-4,1.1,Yd[o%Yd.length],502+o),t.spot("talk",n+5,2,"right",{group:`talk:corredor:${o}`,dx:-1}),t.spot("talk",n+6,2,"left",{group:`talk:corredor:${o}`,dx:1})}return t.build()}var Pp=null;function _p(){return Pp??=[Ll(),Ol(),Bl(),Dl()]}function Ep(r,e){for(let t of e.walkable)r.fill(t.x,t.y,t.w,t.h,1);for(let t of e.blocked??[])r.fill(t.x,t.y,t.w,t.h,0);for(let t of e.furniture){let o=Ee[t.kind];if(o.mount!=="floor")continue;let{w:n,h:s}=o.footprint;if(_l(t.kind))r.fill(t.tx,t.ty,n,s,0);else if(El(t.kind))for(let a=t.ty;a<t.ty+s;a++)for(let i=t.tx;i<t.tx+n;i++)r.get(i,a)===1&&r.set(i,a,2)}}function Lp(r,e,t=0){let o=new Cn(r*U,ue,t);for(let n of e)Ep(o,n);return o}function ps(r,e,t=0){let o=_p(),n=Xd(r),s=[...o,n,...e],a=Lp(r,s,t),i=[];for(let l of s)i.push(...l.spots);return{cols:r,rect:Hl(r),core:o,corridor:n,rooms:[...e],grid:a,spots:i}}var Mo=["palm","ficus","monstera","bonsai"],Xt=["fern","succulent","flower"],Jd=["code","coffee","rocket","cat","bug","ship_it"],Ao=["red","blue","yellow","green"];function ms(r,e){let t=/^#?([0-9a-f]{6})$/i.exec(r.trim());if(!t)return r;let o=parseInt(t[1],16),n=l=>Math.max(0,Math.min(255,Math.round(l+(e>0?(255-l)*e:l*e)))),s=n(o>>16&255),a=n(o>>8&255),i=n(o&255);return`#${(s<<16|a<<8|i).toString(16).padStart(6,"0")}`}function Op(r){let e=J((r^31249)>>>0),t=e()<.5,o=e(),n=o<.45?"table":o<.78?"round":"lounge",s=["rest","print","green"],a=["standdesk","stands","green"],i=s[Math.floor(e()*s.length)%s.length],l=a[Math.floor(e()*a.length)%a.length];return l===i&&(l="stands"),{mirror:t,meeting:n,left:i,right:l}}function Pn(r,e){let t=Fl(r.slot),o=bo(r.slot),n=J(r.seed^24301),s=H=>H[Math.floor(n()*H.length)%H.length],a=Op(r.seed),i=new Ne(r.id,"room",t),l=i.area;l.side=o;let d=e.wall,c=o==="north",u={lx:Ye,w:jt},f=a.mirror,h=(H,X=1)=>f?16-H-X:H,p=H=>f&&(H==="left"||H==="right")?H==="left"?"right":"left":H,m=H=>H===void 0?void 0:f?-H:H,b=(H,X,N,Y,pe={})=>i.furn(H,h(X,Ee[H].footprint.w),N,Y,{...pe,dx:m(pe.dx)}),v=(H,X,N,Y,pe={})=>i.spot(H,h(X),N,p(Y),{...pe,dx:m(pe.dx)}),k=(H,X,N,Y,pe,oo,Bo={},ot=!1)=>i.seat(H,X,h(N),Y,p(pe),ot?p(pe):oo,{...Bo,dx:m(Bo.dx)}),w=(H,X,N,Y={})=>i.wall(H,f?16-X:X,N,Y),x=(H,X,N,Y,pe,oo)=>i.rug(h(H,N),X,N,Y,pe,oo);i.floor("marble",0,0,16,12,r.seed),l.floorTint=e.carpet,x(1.5,3.25,7,5.5,e.carpet,r.seed),x(Ye-.25,c?9.5:2,jt+.5,1.25,ms(e.carpet2,-.1),r.seed+1),c?(i.face(.5,15,d),i.south(.5,15,11,d,[u])):(i.face(.5,15,d,[u]),i.south(.5,15,11,{...d,exterior:!0}),i.wall("door_frame",Ye+jt/2,void 0,{order:.05})),i.cap(0,0,.5,12,d),i.cap(15.5,0,.5,12,d),i.walk(1,2,14,9),l.door=c?{x:t.x+Ye,y:t.y+11,w:jt,h:1}:{x:t.x+Ye,y:t.y,w:jt,h:2},i.walk(l.door.x-t.x,l.door.y-t.y,l.door.w,l.door.h);let A=c?8:10.5;l.signId=w("sign",A,void 0,{order:.95}),c?(w("whiteboard",4.5,void 0,{order:.6}),w("clock",10,void 0,{order:.7}),w("poster",11.1,s(Jd),{order:.5}),w("window",12.75,void 0,{order:.4}),w("light_switch",Ye-.5,"on",{ly:12,on:"south",order:.8}),v("switch",Ye-1,10,"down",{dy:-1})):(w("whiteboard",2.5,void 0,{order:.6}),w("light_switch",Ye-.5,"on",{order:.8}),w("clock",12.3,void 0,{order:.7}),w("poster",13.35,s(Jd),{order:.5}),v("switch",Ye-1,2,"up",{dy:-3})),v("whiteboard",c?4:2,2,"up",{dx:8,dy:2});let C=e.deskVariant,S=e.chairVariant,I=[2,0,4];for(let H=0;H<3;H++){let X=2+H*2,N=b("desk_back",X,5,C,{order:.35+H*.05,seat:`N${H}`}),Y=b("desk",X,6,C,{order:.4+H*.05,seat:`S${H}`});k("desk","office_chair_front",X,4,"down",S,{dx:16/2,deskId:N,rank:I[H]+1,side:"N",order:.55+H*.03}),k("desk","office_chair",X,7,"up",S,{dx:16/2,deskId:Y,rank:I[H],side:"S",order:.6+H*.03})}b("trash_bin",9,6,void 0,{order:.7}),a.meeting==="table"?(b("meeting_table",10,5,void 0,{order:.45}),k("stool","stool",10,4,"down",void 0,{order:.65}),k("stool","stool",12,4,"down",void 0,{order:.66}),k("stool","stool",10,7,"up",void 0,{order:.67}),k("stool","stool",12,7,"up",void 0,{order:.68})):a.meeting==="round"?(b("cafe_table",11,4,void 0,{order:.45}),k("stool","stool",10,4,"right",void 0,{order:.65}),k("stool","stool",12,4,"left",void 0,{order:.66}),b("cafe_table",11,7,void 0,{order:.46}),k("stool","stool",10,7,"right",void 0,{order:.67}),k("stool","stool",12,7,"left",void 0,{order:.68}),b("plant_small",12,5,s(Xt),{order:.47})):(x(9.6,3.7,4.8,4.6,ms(e.carpet2,.25),r.seed+2),b("coffee_table",10,5,void 0,{order:.45}),k("nook","armchair",9,5,"right",void 0,{order:.65},!0),k("nook","armchair",12,5,"left",void 0,{order:.66},!0),k("nook","beanbag",10,7,"up",s(Ao),{order:.67}),k("nook","beanbag",11,7,"up",s(Ao),{order:.68}),k("nook","beanbag",11,3,"down",s(Ao),{order:.69}));let O=s(Mo),E=c?1:4;b("bookshelf",E,2,void 0,{order:.25}),v("shelf",E,3,"up",{dx:8,dy:-2}),b("plant_tall",14,2,O,{order:.2}),c?v("window",12,2,"up",{dx:12,dy:1}):b("plant_small",1,2,s(Xt),{order:.22});let z=Math.floor(n()*3);z===0?(b("binder_shelf",14,4,void 0,{order:.3}),b("printer",14,6,void 0,{order:.32}),b("floor_lamp",14,8,void 0,{order:.34})):z===1?(b("binder_shelf",14,4,void 0,{order:.3}),b("binder_shelf",14,5,void 0,{order:.31}),b("floor_lamp",14,8,void 0,{order:.34})):(b("floor_lamp",14,4,void 0,{order:.3}),b("filing_cabinet",14,6,void 0,{order:.32}),b("plant_tall",14,8,s(Mo),{order:.34})),V(a.left,"left"),V(a.right,"right");function V(H,X){let N=X==="left"?1:10,Y=.2+(X==="left"?0:.05);switch(H){case"rest":{x(N+.5,8.85,4,2,ms(e.carpet,.35),r.seed+3),k("nook","beanbag",N+1,10,"up",s(Ao),{order:Y+.4}),k("nook","beanbag",N+3,10,"up",s(Ao),{order:Y+.41}),b("plant_small",N+2,10,s(Xt),{order:Y}),b("plant_tall",X==="left"?N:N+4,10,s(Mo),{order:Y+.01});return}case"print":{b("printer",N,10,void 0,{order:Y}),b("binder_shelf",N+1,10,void 0,{order:Y+.01}),b("binder_shelf",N+2,10,void 0,{order:Y+.02}),b("filing_cabinet",N+3,10,void 0,{order:Y+.03}),b("trash_bin",N+4,10,void 0,{order:Y+.04});return}case"green":{b("plant_tall",N,10,s(Mo),{order:Y}),b("floor_lamp",N+1,10,void 0,{order:Y+.01}),k("nook","armchair",N+2,10,"up",void 0,{order:Y+.4},!0),b("plant_small",N+3,10,s(Xt),{order:Y+.02}),b("plant_tall",N+4,10,s(Mo),{order:Y+.03});return}case"standdesk":{b("cafe_table",N+2,10,void 0,{order:Y}),v("stand",N+2,9,"down",{dy:-1}),b("plant_small",N+4,10,s(Xt),{order:Y+.01}),b("trash_bin",N,10,void 0,{order:Y+.02});return}case"stands":{b("filing_cabinet",N+4,10,void 0,{order:Y}),b("plant_small",N,10,s(Xt),{order:Y+.01}),v("stand",N+1,9,"up",{dy:-2}),v("stand",N+2,9,"up",{dy:-2});return}}}v("stand",9,3,"left"),v("stand",1,7,"right"),v("stand",13,9,"up",{dy:-2});let ie={x:t.x*16,y:t.y*16,w:t.w*16,h:t.h*16};return l.shade=c?{x:ie.x,y:ie.y,w:ie.w,h:ie.h-16}:{x:ie.x,y:ie.y,w:ie.w,h:ie.h},i.build()}var Bp=6,Dp=.35,Fp=[1,-1,0,0],Hp=[0,0,1,-1],_n=class{g;f;from;dirIn;stamp;closed;heap;heapKey;heapSize=0;gen=0;grid;constructor(e){this.setGrid(e)}setGrid(e){let t=e.w*e.h;(!this.g||this.g.length!==t)&&(this.g=new Float32Array(t),this.f=new Float32Array(t),this.from=new Int32Array(t),this.dirIn=new Int8Array(t),this.stamp=new Uint32Array(t),this.closed=new Uint32Array(t),this.heap=new Int32Array(t*4+8),this.heapKey=new Float32Array(t*4+8),this.gen=0),this.grid=e}find(e,t,o,n,s){s.length=0;let a=this.grid;if(!a.inside(e,t)||!a.walkable(o,n))return!1;if(e===o&&t===n)return!0;let i=a.w,l=a.cells;++this.gen>=4294967295&&(this.stamp.fill(0),this.closed.fill(0),this.gen=1);let d=this.gen,c=t*i+e,u=n*i+o;for(this.heapSize=0,this.stamp[c]=d,this.g[c]=0,this.f[c]=Math.abs(e-o)+Math.abs(t-n),this.from[c]=-1,this.dirIn[c]=-1,this.push(c);this.heapSize>0;){let f=this.pop();if(f===u)return this.reconstruct(u,c,i,s),!0;if(this.closed[f]===d)continue;this.closed[f]=d;let h=f%i,p=(f-h)/i,m=this.g[f],b=this.dirIn[f];for(let v=0;v<4;v++){let k=h+Fp[v],w=p+Hp[v];if(k<0||w<0||k>=i||w>=a.h)continue;let x=w*i+k,A=l[x];if(A===0||this.closed[x]===d)continue;let C=A===2&&x!==u?Bp:1;b>=0&&b!==v&&(C+=Dp);let S=m+C;if(this.stamp[x]===d&&S>=this.g[x])continue;this.stamp[x]=d,this.g[x]=S;let I=Math.abs(k-o)+Math.abs(w-n);this.f[x]=S+I*1.001,this.from[x]=f,this.dirIn[x]=v,this.push(x)}}return!1}reconstruct(e,t,o,n){let s=0;for(let i=e;i!==t&&i>=0;i=this.from[i])s++;n.length=s*2;let a=s-1;for(let i=e;i!==t&&i>=0;i=this.from[i]){let l=i%o;n[a*2]=l,n[a*2+1]=(i-l)/o,a--}}push(e){if(this.heapSize>=this.heap.length){let a=new Int32Array(this.heap.length*2);a.set(this.heap),this.heap=a;let i=new Float32Array(this.heapKey.length*2);i.set(this.heapKey),this.heapKey=i}let t=this.heap,o=this.heapKey,n=this.f[e],s=this.heapSize++;for(;s>0;){let a=s-1>>1;if(o[a]<=n)break;t[s]=t[a],o[s]=o[a],s=a}t[s]=e,o[s]=n}pop(){let e=this.heap,t=this.heapKey,o=e[0],n=--this.heapSize,s=e[n],a=t[n],i=0;for(;;){let l=i*2+1;if(l>=n)break;let d=l+1,c=d<n&&t[d]<t[l]?d:l;if(t[c]>=a)break;e[i]=e[c],t[i]=t[c],i=c}return e[i]=s,t[i]=a,o}};var Jt=["competicao","apostas","games","series","fofoca","vaidade","cafeina","piadas","esporte","timidez","economia","sonecas","calma","leitura"],Zd=[["timidez","piadas"],["timidez","fofoca"],["apostas","economia"],["esporte","sonecas"],["calma","competicao"]];var Wp={floors:64,agentsPerFloor:64,agentsTotal:256,bytes:64*1024};var Ro={competicao:{id:"competicao",emoji:"\u{1F3C6}",label:g("Competi\xE7\xE3o"),desc:g("Adora competir: desafia os colegas no ping-pong, no videogame e no jokenp\xF4.")},apostas:{id:"apostas",emoji:"\u{1F3B2}",label:g("Apostas"),desc:g("Topa qualquer aposta e aposta alto no jokenp\xF4.")},games:{id:"games",emoji:"\u{1F3AE}",label:g("Games"),desc:g("Vive no videogame do lounge e nos fliperamas \u2014 e costuma ganhar.")},series:{id:"series",emoji:"\u{1F4FA}",label:g("S\xE9ries e TV"),desc:g("N\xE3o perde um programa na TV do lounge (de prefer\xEAncia com pipoca).")},fofoca:{id:"fofoca",emoji:"\u{1F5E3}\uFE0F",label:g("Fofoca"),desc:g("Puxa papo na copa e sabe de tudo o que acontece nas salas.")},vaidade:{id:"vaidade",emoji:"\u{1F484}",label:g("Vaidade"),desc:g("Passa no espelho do banheiro para se arrumar sempre que pode.")},cafeina:{id:"cafeina",emoji:"\u2615",label:g("Cafe\xEDna"),desc:g("Movido a caf\xE9: a cafeteira da copa \xE9 a segunda casa.")},piadas:{id:"piadas",emoji:"\u{1F602}",label:g("Piadas"),desc:g("Conta piada em toda conversa e faz a roda rir.")},esporte:{id:"esporte",emoji:"\u{1F3D3}",label:g("Esporte"),desc:g("Joga ping-pong, se alonga e vibra com o futebol na TV.")},timidez:{id:"timidez",emoji:"\u{1F648}",label:g("Timidez"),desc:g("Prefere ficar na sua: l\xEA, olha a janela e entra menos nas rodas.")},economia:{id:"economia",emoji:"\u{1F4B0}",label:g("Economia"),desc:g("P\xE3o-duro: aposta pouco e \xE0s vezes foge da aposta.")},sonecas:{id:"sonecas",emoji:"\u{1F634}",label:g("Sonecas"),desc:g("Qualquer sof\xE1 ou puff vira cama.")},calma:{id:"calma",emoji:"\u{1F9D8}",label:g("Calma"),desc:g("Zen: alongamentos, janela e conversas tranquilas.")},leitura:{id:"leitura",emoji:"\u{1F4DA}",label:g("Leitura"),desc:g("Sempre com um livro da estante (ou o celular) na m\xE3o.")}};function Qd(r,e){return Zd.some(([t,o])=>t===r&&o===e||t===e&&o===r)}var bs=[g("Bora!"),g("Partiu!"),g("T\xE1 pago!"),g("\xC9 hoje!"),g("Simbora!"),g("Bora codar!"),g("Deu bom!"),g("Que isso!"),g("Show de bola!"),g("Tamo junto!"),g("Sem estresse."),g("Vai dar certo!")];function tc(r){let e=(r^1540483477)>>>0;return e=Math.imul(e^e>>>15,739982445),e=Math.imul(e^e>>>12,695872825),(e^e>>>15)>>>0}var En=new Map;function Z(r){let e=En.get(r);if(e)return e;let t=J(tc(r)),o=t()<.55?2:3,n=[];for(let d=0;n.length<o&&d<40;d++){let c=Jt[Math.floor(t()*Jt.length)%Jt.length];n.includes(c)||n.some(u=>Qd(u,c))||n.push(c)}let s=.45+t()*.3;n.includes("timidez")&&(s-=.3),n.includes("fofoca")&&(s+=.2),n.includes("piadas")&&(s+=.12);let a=.3+t()*.4;n.includes("games")&&(a+=.2),n.includes("esporte")&&(a+=.15),n.includes("sonecas")&&(a-=.1);let i=bs[Math.floor(t()*bs.length)%bs.length],l={traits:n,sociability:ec(s),skill:ec(a),catchphrase:i};return En.size>500&&En.clear(),En.set(r,l),l}function ec(r){return Math.max(.05,Math.min(.95,r))}function q(r,e){return r.traits.includes(e)}function Zt(r,e){if(r===e)return null;let t=Math.min(r>>>0,e>>>0),o=Math.max(r>>>0,e>>>0),n=J(tc(t^Math.imul(o,2654435761)))(),s=Z(r),a=Z(e),i=.12+(q(s,"competicao")&&q(a,"competicao")?.18:0),l=.22+([s,a].some(d=>q(d,"fofoca")||q(d,"piadas"))?.08:0);return n<i?"rivalidade":n<i+l?"amizade":null}var zp={cafeina:{coffee:3},vaidade:{mirror:5,bathroom:1.3},leitura:{shelf:3,phone:1.6,window:1.2},sonecas:{lounge:2.5},esporte:{stretch:2.5,water:1.5},calma:{window:2.5,stretch:1.5},games:{arcade:3,phone:1.4},timidez:{window:1.5,shelf:1.5,phone:1.5},fofoca:{coffee:1.4,phone:1.4},series:{phone:1.5,lounge:1.3},economia:{snack:.4,water:1.6}};function oc(r){let e={...ko};for(let t of r.traits)for(let[o,n]of Object.entries(zp[t]??{}))e[o]*=n;return e}var Ln={futebol:0,novela:1,desenho:2},te={tv:{label:g("Vendo TV"),emoji:"\u{1F4FA}",min:2,max:5},videogame:{label:g("Jogando videogame"),emoji:"\u{1F3AE}",min:2,max:5,match:!0},arcade:{label:g("Duelo no fliperama"),emoji:"\u{1F47E}",min:2,max:2,match:!0},pingpong:{label:g("Jogando pingue-pongue"),emoji:"\u{1F3D3}",min:2,max:4,match:!0},kitchen:{label:g("Papo na copa"),emoji:"\u2615",min:2,max:4},talk:{label:g("Conversando"),emoji:"\u{1F4AC}",min:2,max:2},rps:{label:g("Jokenp\xF4"),emoji:"\u270A",min:2,max:4,match:!0},mirror:{label:g("Se arrumando no espelho"),emoji:"\u{1F484}",min:1,max:2,solo:!0}};function ys(r){return`g:${r.id}`}function Qt(r){return r.members.filter(e=>e.role==="player"&&!e.left)}function ye(r){return r.members.filter(e=>!e.left)}var vs={tv:10,videogame:9,arcade:5,pingpong:9,kitchen:12,talk:8,rps:8,mirror:2},Np={series:{tv:3},games:{videogame:3,arcade:2.5},esporte:{pingpong:3,tv:1.3},competicao:{pingpong:1.8,videogame:1.8,rps:1.8,arcade:1.5},apostas:{rps:3.5},fofoca:{kitchen:2.5,talk:1.8},cafeina:{kitchen:2.2},piadas:{kitchen:1.5,talk:1.5},vaidade:{mirror:5},timidez:{talk:.6,kitchen:.7,rps:.6,pingpong:.7,videogame:.8},sonecas:{tv:1.5,pingpong:.6},economia:{rps:.4},calma:{talk:1.3,kitchen:1.2,rps:.5,pingpong:.7},leitura:{tv:.8}};function gs(r,e){let t=vs[r];for(let o of e.traits)t*=Np[o]?.[r]??1;return t}function nc(r,e,t){let o=Object.keys(vs).filter(a=>t[a]),n=0;for(let a of o)n+=gs(a,e);if(n<=0)return null;let s=r()*n;for(let a of o)if(s-=gs(a,e),s<0)return a;return o[o.length-1]??null}function rc(r,e,t,o){let n=gs(r,e)/vs[r]+e.sociability;return t==="amizade"&&(n+=1.2),t==="rivalidade"&&(n+=te[r].match?1.6:-.8),n+o()*1.2}function sc(r,e){if(q(e,"esporte")&&r()<.7)return"futebol";if(q(e,"series")&&r()<.6)return"novela";let t=r();return t<.4?"futebol":t<.75?"novela":"desenho"}var jp=50;function ac(r,e,t,o,n,s,a){let i=Math.min(o,n,jp);if(i<1)return 0;let l;if(r==="rps")l=10,(q(e,"apostas")||q(t,"apostas"))&&(l=20),q(e,"competicao")&&(l+=5);else if(te[r].match){let d=s==="rivalidade"||q(e,"apostas")||q(t,"apostas");if(!d&&!(q(e,"competicao")&&a()<.35)||d&&a()<.3)return 0;l=s==="rivalidade"?15:10}else return 0;return(q(e,"economia")||q(t,"economia"))&&(l=5),Math.max(1,Math.min(i,l))}function ic(r,e){return r===e?0:{rock:"scissors",scissors:"paper",paper:"rock"}[r]===e?1:2}var Gp=["rock","paper","scissors"];function ks(r,e){return q(e,"competicao")&&r()<.2?"rock":Gp[Math.floor(r()*3)%3]}function xs(r,e){return Math.max(.15,Math.min(.85,.5+(r-e)*.6))}var ws={pingpong:5,videogame:2,arcade:1},Ss={rock:"hand_rock",paper:"hand_paper",scissors:"hand_scissors"};var Co=class{id;info;appearance;rng;x=0;y=0;tx=0;ty=0;dir="down";pose="stand";held="none";seated=!1;alpha=1;visible=!0;sortY=null;animT=0;mode="idle";queue=[];step=null;stepT=0;stepStarted=!1;replan=!1;homeSpot=null;atSpot=null;tempSpots=[];roomId;leaving=!1;gone=!1;arriving=!1;missingSince=null;nextOutingAt=0;gathering=null;nextSocialAt=0;hiddenUntil=0;inside=!1;thinkAt=0;delivered=!1;stallUntil=0;enterFrom=null;standTile=null;speedK;lane;offX=0;offY=0;icon=null;iconUntil=0;iconAt=0;bubbleText=null;bubbleIcon="";bubbleAt=0;bubbleUntil=0;chatEmoji="";chatUntil=0;sayText="";sayAt=0;sayUntil=0;lastActivityId=null;activityChangedAt=0;shellSince=0;shellCount=0;shellLabel="";shellStage=null;shellEnteredAt=0;shellText="";shellTextKey=-1;reactUntil=0;shellDoneAt=0;popcornAt=0;constructor(e,t){this.id=e.id,this.info=e,this.appearance=t,this.roomId=e.roomId,this.rng=J((e.seed^2654435769)>>>0);let o=J((e.seed^1374496675)>>>0);this.speedK=.92+o()*.16,this.lane=Math.round((o()*2-1)*3.5)}updateLane(e){let t=this.pose==="walk"||this.pose==="run",o=this.dir==="left"||this.dir==="right",n=t&&!o?this.lane:0,s=t&&o?this.lane*.6:0,a=Math.min(1,e*5);this.offX+=(n-this.offX)*a,this.offY+=(s-this.offY)*a,Math.abs(this.offX)<.05&&(this.offX=0),Math.abs(this.offY)<.05&&(this.offY=0)}placeAtTile(e,t){this.tx=e,this.ty=t,this.x=e*16+ze,this.y=t*16+Xe}setPose(e,t="none"){this.pose!==e&&(this.pose=e,this.animT=0),this.held=t}setIcon(e,t,o){this.icon=e,this.iconAt=o,this.iconUntil=e?o+t:0}showBubble(e,t,o,n){this.bubbleIcon=e,this.bubbleText=t,this.bubbleAt=n,this.bubbleUntil=n+o}depth(){return this.sortY??this.y}};function To(r,e,t){return Math.abs(r)<.01&&Math.abs(e)<.01?t:Math.abs(r)>=Math.abs(e)?r>0?"right":"left":e>0?"down":"up"}function eo(r,e,t,o){return To(t-r,o-e,"down")}var Ge={tv:[g("Bora ver TV? \u{1F4FA}"),g("Sess\xE3o pipoca? \u{1F37F}"),g("Vai come\xE7ar o programa!"),g("Bora ver um pouco de TV?")],futebol:[g("Vai come\xE7ar o jogo! \u26BD"),g("Bora ver o futebol?"),g("T\xE1 passando o cl\xE1ssico! \u26BD")],novela:[g("T\xE1 passando a novela! \u{1F4FA}"),g("Bora ver o cap\xEDtulo de hoje?")],desenho:[g("T\xE1 passando desenho! \u{1F604}"),g("Bora ver desenho?")],videogame:[g("Bora uma partida no videogame? \u{1F3AE}"),g("Duvido voc\xEA me ganhar \u{1F3AE}"),g("Videogame? Melhor de tr\xEAs!")],arcade:[g("Fliperama? \u{1F47E}"),g("Aposto que bato teu recorde \u{1F47E}"),g("Bora no fliperama?")],pingpong:[g("Pingue-pongue? \u{1F3D3}"),g("Bora uma partidinha? \u{1F3D3}"),g("Vem jogar ping-pong!")],pingpongRival:[g("Vem tomar uma surra no ping-pong \u{1F60F}"),g("Revanche no ping-pong? \u{1F3D3}")],kitchen:[g("Bora tomar um caf\xE9? \u2615"),g("Pausa pro caf\xE9? \u2615"),g("Bora dar uma pausa na copa?")],kitchenGossip:[g("Tenho uma fofoca\u2026 \u{1F440}"),g("Copa. Agora. Tenho novidade \u{1F440}")],talk:[g("E a\xED, tudo certo?"),g("Ei, {nome}!"),g("Bora trocar uma ideia?"),g("Opa, {nome}! Beleza?")],rps:[g("Jokenp\xF4 valendo \u{1FA99}{v}?"),g("Aposto \u{1FA99}{v} no jokenp\xF4!"),g("Pedra, papel e tesoura? \u{1FA99}{v}!")],rpsHonor:[g("Jokenp\xF4? S\xF3 pela honra \u{1F605}"),g("Jokenp\xF4 valendo nada?")],mirror:[g("Bora dar um tapa no visual? \u{1F484}"),g("Espelho? Preciso me arrumar \u2728")]},lc=[g("Bora!"),g("Partiu!"),"Fechado! \u{1F91D}",g("S\xF3 se for agora!"),g("Opa!"),g("J\xE1 \xE9!"),g("Demorou!")],dc=["Fechado! \u{1F91D}",g("Prepara o bolso \u{1F4B0}"),g("Vai perder!"),g("Aceito!")],cc=[g("T\xF4 liso \u{1F605} S\xF3 pela honra!"),g("Sem \u{1FA99}\u2026 valendo nada?")],uc=[g("H\xE3? Ah\u2026 bora \u{1F634}"),g("Acordei! Bora."),g("Cinco minutinhos\u2026 t\xE1, bora.")],fc=[g("Enquanto o build roda\u2026 bora! \u23F3"),g("Meu comando t\xE1 rodando, d\xE1 tempo \u23F3"),g("T\xF4 esperando o terminal mesmo\u2026")],hc=[g("Aposta? S\xF3 um pouquinho \u{1F4B0}"),g("Valendo pouco, hein")],Ve={futebol:{goal:["GOOOL! \u26BD",g("\xC9 GOL!!"),g("GOLA\xC7O! \u26BD"),g("Que gola\xE7o!")],miss:["Uuuuh! \u{1F631}",g("Na trave!"),g("Quase!"),g("Perdeu essa?!")],against:[g("Ah n\xE3o! Gol deles \u{1F629}"),g("Que fase\u2026"),g("Acorda, zaga!"),g("N\xE3o acredito\u2026")],talk:[g("Juiz ladr\xE3o! \u{1F624}"),g("Que jogada!"),g("Esse goleiro \xE9 bom demais"),g("Bora, time!"),g("Isso foi p\xEAnalti!"),g("T\xE1 jogando muito!")]},novela:{twist:[g("N\xE3o acredito! \u{1F631}"),g("Eu sabia!"),g("Que reviravolta!"),g("Mentira!!")],love:[g("Esse casal! \u{1F60D}"),"Finalmente! \u{1F60D}",g("Que romance\u2026")],talk:[g("Shhh, vai come\xE7ar!"),g("Chora n\xE3o\u2026 \u{1F62D}"),g("Esse vil\xE3o n\xE3o presta"),g("Amanh\xE3 \xE9 o \xFAltimo cap\xEDtulo!")]},desenho:{funny:["KKKKK \u{1F602}",g("Hahaha!"),g("Muito bom \u{1F602}"),g("Esse desenho \xE9 demais!")],talk:[g("Eu assistia isso crian\xE7a!"),g("Cl\xE1ssico!"),g("Olha a cara dele \u{1F602}")]},end:[g("Bom demais!"),g("Amanh\xE3 tem mais \u{1F4FA}"),g("Que epis\xF3dio!"),g("Valeu a pausa!")]},Io={trash:[g("Vou te passar! \u{1F3CE}\uFE0F"),g("Que lag \xE9 esse?!"),"Combo! \u{1F4A5}",g("N\xE3o vale!"),g("T\xE1 f\xE1cil \u{1F60E}"),g("S\xF3 aquecendo\u2026"),g("Ningu\xE9m me para!"),g("Olha essa!")],round:[g("Ganhei essa! \u{1F3C6}"),g("Uma a zero!"),g("Toma!")],cheer:[g("Vai, {nome}!"),g("Uooou!"),g("Que jogada!"),g("Aperta o bot\xE3o!")]},On={point:[g("Ponto! \u{1F3D3}"),g("Toma!"),g("Na quina!"),g("Corta!"),g("Defende essa!")],cheer:[g("Boa!"),g("Vai, {nome}!"),g("Uooou!"),g("Que ralo!")],final:["{a} a {b}! \u{1F3C6}",g("Ganhei de {a} a {b}! \u{1F3C6}")]},et={count:[g("Jo\u2026"),g("Ken\u2026"),g("P\xF4!")],tie:[g("Empate! De novo!"),g("Pensamos igual \u{1F602}"),g("De novo!")],win:[g("Ganhei! \u{1F4B0}"),g("Hoje \xE9 meu dia!"),g("Passa o \u{1FA99}!"),g("Mole demais \u{1F60E}"),g("Sabia!")],winHonor:[g("Ganhei! \u{1F60E}"),g("Sabia!"),g("Hoje \xE9 meu dia!")],lose:[g("N\xE3o valeu!"),g("Sorte sua\u2026"),g("Meu dinheiro\u2026 \u{1F62D}"),g("T\xE1, t\xE1\u2026"),g("Era pra ser pedra!")],rematch:[g("Revanche!"),g("Melhor de tr\xEAs!"),g("De novo, valendo!")],stalemate:[g("Deixa quieto \u{1F605}"),g("Empatamos, ent\xE3o.")],watch:["KKKKK",g("Uou!"),g("Eita!"),g("Paga!")]},Bn={solo:["Arrasei \u2728",g("Hoje eu t\xF4 on \u{1F60E}"),g("Cabelo no lugar \u2705"),g("Look aprovado \u2728"),g("Esse cabelo n\xE3o colabora\u2026"),g("Pronto pra pr\xF3xima reuni\xE3o \u2728")],lipstick:[g("Batom perfeito \u{1F484}"),g("Agora sim \u{1F48B}")],duo:[g("Empresta o pente?"),g("Ficou \xF3timo!"),g("Que tal?"),g("T\xE1 arrasando!")]},Dn={fofoca:[g("Viram o commit de {nome}? \u{1F440}"),g("Dizem que {sala} vai pro ar hoje\u2026"),g("{nome} t\xE1 h\xE1 horas no mesmo bug \u{1F92B}"),g("Ouvi dizer que vai ter pizza \u{1F355}"),g("Sabia que {nome} aposta tudo no jokenp\xF4?")],work:[g("Meu build passou de primeira \u{1F60E}"),g("Esse bug em {sala} t\xE1 osso"),g("Deploy na sexta? \u{1F608}"),g("Quem mexeu no package-lock?!"),g("Os testes est\xE3o verdes \u2705"),g("T\xF4 esperando o review\u2026"),g("Escrevi 300 linhas e apaguei 400"),g("Refatorei {sala} inteiro hoje")],cafeina:[g("Esse caf\xE9 t\xE1 forte!"),g("J\xE1 \xE9 o quinto caf\xE9 \u2615"),g("Sem caf\xE9 n\xE3o compila \u2615")],piadas:[g("Funciona na minha m\xE1quina! \u{1F602}"),g("Por que o dev foi ao m\xE9dico? Muitos bugs \u{1F41B}"),g("Existem 10 tipos de pessoas\u2026 \u{1F60F}"),g('Commit: "ajustes finais (agora vai)"'),g("Meu c\xF3digo n\xE3o tem bug, tem feature surpresa")],esporte:[g("Viu o jogo ontem? \u26BD"),g("Bora correr no fim de semana?")],series:[g("Viram o \xFAltimo epis\xF3dio? \u{1F4FA}"),g("Sem spoiler, por favor!")],games:[g("Zerei aquele jogo ontem \u{1F3AE}"),g("Bora jogar online hoje?")],leitura:[g("T\xF4 lendo um livro \xF3timo \u{1F4DA}"),g("Terminei aquele livro!")],calma:[g("Respira\u2026 tudo vai compilar \u{1F9D8}"),g("Um passo de cada vez.")],apostas:[g("Quem topa um jokenp\xF4 depois? \u{1F3B2}"),g("T\xF4 com sorte hoje \u{1F340}")],economia:[g("T\xF4 juntando \u{1FA99} pra f\xE9rias"),g("Caf\xE9 de gra\xE7a \xE9 o melhor caf\xE9")],generic:[g("E o fim de semana?"),g("Preciso de f\xE9rias \u{1F3D6}\uFE0F"),g("Que dia, hein"),g("T\xE1 tudo corrido hoje")],react:["KKKKK",g("S\xE9rio?!"),g("N\xE3o acredito \u{1F62E}"),g("Verdade!"),g("Hahaha"),g("Nem me fala\u2026"),"\u{1F440}",g("Pois \xE9"),g("Mentira!"),g("Que isso!")],laugh:["KKKKK",g("Hahaha!"),"\u{1F602}\u{1F602}\u{1F602}"]},pc=[g("Opa, me chamaram! \u{1F3C3}"),g("Fui! Trabalho chegou"),g("Volto j\xE1!"),g("Ih, tenho que ir!")],mc=[g("Meu comando terminou! \u{1F3C3}"),g("Terminou o build, fui!")],bc={fofoca:"fofoca",cafeina:"cafeina",piadas:"piadas",esporte:"esporte",series:"series",games:"games",leitura:"leitura",calma:"calma",apostas:"apostas",economia:"economia"};function gc(r){let e=r.getDay(),t=r.getHours();return e===5&&t>=12?g("Sextou! \u{1F389}"):e===1&&t<12?g("Segunda-feira, n\xE9\u2026"):t>=6&&t<10?g("Bom dia! \u2600\uFE0F"):t>=11&&t<14?g("Que fome\u2026 almo\xE7o? \u{1F37D}\uFE0F"):t>=20||t<5?g("Ainda aqui a essa hora? \u{1F319}"):null}function Vp(r,e){let t=!0,o=r.replace(/\{(nome|sala|v|a|b)\}/g,(n,s)=>{let a=e[s];return a===void 0||a===""?(t=!1,""):String(a)});return t?o:null}function K(r,e,t={},o){let n=r.length,s=Math.floor(e()*n),a=null;for(let i=0;i<n;i++){let l=Vp(r[(s+i)%n],t);if(l!==null){if(l!==o)return l;a??=l}}return a??r.find(i=>!/\{\w+\}/.test(i))??"\u2026"}var Kp="world:";function yc(r){return r.startsWith(Kp)}var vc={main:100,sub:30},Po=10,Mc=15,Ac=5,Rc="habblaud.wallets.v1",qp="habblaud:world-wallet",Ms=12,kc=300,Up=72*36e5,xc=400,As=["office","world"],wc={office:Rc,world:qp},Fn=r=>yc(r)?"world":"office";function Cc(){return null}function Sc(r){return`${r.id}|${r.title}`}var Hn=class{constructor(e){this.storage=e;this.load()}storage;map=new Map;dirty={office:!1,world:!1};get(e){return this.map.get(e)}coins(e){return this.map.get(e)?.coins??0}ensure(e,t){let o=this.map.get(e.id);if(o)return o.name!==e.name&&(o.name=e.name),t-o.seenAt>6e4&&(o.seenAt=t,this.touch(e.id)),{entry:o,created:!1};let n=vc[e.kind]??vc.main;o={name:e.name,coins:n,earned:n,wins:0,losses:0,vs:{},paid:[],ledger:[],createdAt:t,seenAt:t},this.map.set(e.id,o),this.log(o,{at:t,delta:n,icon:"\u{1F3E2}",text:g("Chegou ao escrit\xF3rio")});let s=e.tasks.filter(a=>a.status==="completed");if(s.length){for(let i of s)o.paid.push(Sc(i));let a=s.length*Po;o.coins+=a,o.earned+=a,this.log(o,{at:t,delta:a,icon:"\u2705",text:s.length===1?g("1 tarefa j\xE1 conclu\xEDda"):g("{0} tarefas j\xE1 conclu\xEDdas",[s.length])})}return this.touch(e.id),{entry:o,created:!0}}payTasks(e,t){let o=this.map.get(e.id);if(!o)return 0;let n=0;for(let s of e.tasks){if(s.status!=="completed")continue;let a=Sc(s);o.paid.includes(a)||(o.paid.push(a),o.paid.length>kc&&o.paid.splice(0,o.paid.length-kc),o.coins+=Po,o.earned+=Po,n+=Po,this.log(o,{at:t,delta:Po,icon:"\u2705",text:g("Tarefa conclu\xEDda: {0}",[s.title])}))}return n&&this.touch(e.id),n}credit(e,t,o,n,s){let a=this.map.get(e);return!a||t<=0?0:(a.coins+=t,a.earned+=t,this.log(a,{at:s,delta:t,icon:o,text:n}),this.touch(e),t)}transfer(e,t,o,n,s,a){let i=this.map.get(e),l=this.map.get(t);if(!i||!l||e===t)return 0;let d=Math.max(0,Math.min(Math.floor(o),i.coins));return d?(i.coins-=d,l.coins+=d,this.log(i,{at:a,delta:-d,icon:n,text:g("Perdeu {0} para {1}",[s,l.name])}),this.log(l,{at:a,delta:d,icon:n,text:g("Ganhou {0} de {1}",[s,i.name])}),this.touch(e),this.touch(t),d):0}recordMatch(e,t){let o=this.map.get(e),n=this.map.get(t);!o||!n||(o.wins++,n.losses++,(o.vs[t]??=[0,0])[0]++,(n.vs[e]??=[0,0])[1]++,this.touch(e),this.touch(t))}save(e){for(let t of As){if(!this.dirty[t]||(this.dirty[t]=!1,this.prune(e,t),!this.storage))continue;let o=Object.fromEntries([...this.map].filter(([n])=>Fn(n)===t));try{this.storage.setItem(wc[t],JSON.stringify({v:1,wallets:o}))}catch{}}}prune(e,t){for(let o of t?[t]:As){let n=[...this.map].filter(([i])=>Fn(i)===o);for(let[i,l]of n)e-l.seenAt>Up&&this.map.delete(i);let s=n.filter(([i])=>this.map.has(i));if(s.length<=xc)continue;let a=s.sort((i,l)=>i[1].seenAt-l[1].seenAt);for(let[i]of a.slice(0,s.length-xc))this.map.delete(i)}}touch(e){this.dirty[Fn(e)]=!0}log(e,t){e.ledger.unshift(t),e.ledger.length>Ms&&(e.ledger.length=Ms)}load(){for(let e of As)this.loadPart(e)}loadPart(e){if(this.storage)try{let t=this.storage.getItem(wc[e]);if(!t)return;let o=JSON.parse(t);for(let[n,s]of Object.entries(o.wallets??{}))Fn(n)===e&&(!s||typeof s.coins!="number"||!Number.isFinite(s.coins)||this.map.set(n,{name:typeof s.name=="string"?s.name:n,coins:Math.max(0,Math.floor(s.coins)),earned:typeof s.earned=="number"?s.earned:s.coins,wins:typeof s.wins=="number"?s.wins:0,losses:typeof s.losses=="number"?s.losses:0,vs:s.vs&&typeof s.vs=="object"?s.vs:{},paid:Array.isArray(s.paid)?s.paid.filter(a=>typeof a=="string"):[],ledger:Array.isArray(s.ledger)?s.ledger.slice(0,Ms):[],createdAt:typeof s.createdAt=="number"?s.createdAt:0,seenAt:typeof s.seenAt=="number"?s.seenAt:0}))}catch{}}};var Yp=4e4,Xp=35e3,Jp=2600,Zp=1900,Qp=24,em=40,Tc="#ffd34d",tm="#ff8a8a",om=Object.keys(te),nm={[cn]:g("Lounge"),[dn]:g("Copa"),[it]:g("Recep\xE7\xE3o"),[ln]:g("Banheiros")},rm={rps:g("no jokenp\xF4"),pingpong:g("no pingue-pongue"),videogame:g("no videogame"),arcade:g("no fliperama")};function Ie(r,e,t){return e+r()*(t-e)}var Wn=class{constructor(e,t){this.sim=e;this.wallets=new Hn(t)}sim;gatherings=new Set;wallets;floaters=[];events=[];seq=1;eventSeq=0;nextSaveAt=0;canJoin(e,t){return!(e.gone||e.leaving||e.arriving||e.inside||e.gathering||e.mode!=="idle"&&e.mode!=="shell"||e.step||e.queue.length||!e.homeSpot||e.atSpot!==e.homeSpot||t<e.reactUntil||e.mode==="shell"&&(!e.shellSince||t-e.shellSince<Yp))}candidates(e,t){let o=[];for(let n of this.sim.chars.values())n!==e&&this.canJoin(n,t)&&o.push(n);return o}hasCompany(e,t){for(let o of this.sim.chars.values())if(o!==e&&this.canJoin(o,t))return!0;return[...this.gatherings].some(o=>this.openSpotFor(o,e)!==void 0)}tryInitiate(e,t,o){if(!this.canJoin(e,t))return!1;let n=Z(e.info.seed),s=this.joinable(e,n);if(s&&e.rng()<.4)return this.join(s,e,t);let a=this.candidates(e,t),i={};for(let d of om){let c=d==="mirror"?o?1:0:te[d].min-1;if(!(a.length<c)){if(d==="mirror"&&!o){i[d]=!!this.plan(d,1,e);continue}te[d].solo&&c===0||(i[d]=!!this.plan(d,c+1,e))}}let l=nc(e.rng,n,i);return l&&this.start(l,e,a,t,o)?!0:s?this.join(s,e,t):!1}startSolo(e,t,o){return this.canJoin(t,o)?this.start(e,t,[],o,!1,0):!1}force(e,t,o){let n=o?.length?o.map(u=>this.sim.chars.get(u)).filter(u=>!!u):[...this.sim.chars.values()];for(let u of n)u.gathering&&this.sim.clearPlan(u),(u.mode==="idle"||u.mode==="shell")&&!u.leaving&&(u.step||u.queue.length)&&this.sim.clearPlan(u);let s=n.filter(u=>!u.leaving&&!u.gone&&(u.mode==="idle"||u.mode==="shell")&&u.homeSpot&&u.atSpot===u.homeSpot&&!u.step&&!u.queue.length);if(!s.length)return null;let[a,...i]=s,l=e==="mirror"?Math.min(1,i.length):Math.min(i.length,te[e].max-1);if(!this.start(e,a,i,t,!1,Math.max(te[e].min-1,Math.min(l,e==="tv"||e==="kitchen"?3:1)),!0))return null;let c=a.gathering;return c?c.members.map(u=>this.sim.chars.get(u.id)?.info.name??u.id):null}start(e,t,o,n,s,a,i=!1){let l=te[e],d=t.rng,c=Z(t.info.seed),u;a!==void 0?u=a:e==="tv"?u=1+Math.floor(d()*3):e==="kitchen"?u=1+Math.floor(d()*2.4):e==="mirror"?u=s||o.some(x=>q(Z(x.info.seed),"vaidade"))&&d()<.5?1:0:u=l.min-1,a===void 0&&(e==="pingpong"||e==="videogame"||e==="rps")&&d()<.3&&u++,u=Math.max(0,Math.min(u,o.length,l.max-1));let h=o.map(x=>{let A=Z(x.info.seed),C=rc(e,A,Zt(t.info.seed,x.info.seed),d);return this.sim.longIdle(x,n)&&(C-=1.5),e==="mirror"&&!q(A,"vaidade")&&(C-=2),{c:x,s:C}}).sort((x,A)=>A.s-x.s).slice(0,u).map(x=>x.c);if(i||(h=h.filter((x,A)=>A<l.min-1||!this.sim.longIdle(x,n)||d()<.35)),h.length+1<(e==="mirror"?s?2:1:l.min))return!1;let p=this.plan(e,h.length+1,t);if(!p)return!1;let m=this.seq++,b={id:m,kind:e,host:t.id,members:[],phase:"gather",createdAt:n,startAt:0,until:0,nextAt:0,step:0,seed:(t.info.seed^Math.imul(m,2654435761))>>>0,rng:J((t.info.seed^Math.imul(m,2246822507))>>>0),program:e==="tv"?sc(d,c):null,bet:0,score:[0,0],gestures:null,ties:0,rematches:0,winner:null,loser:null,pool:[],lastLine:null,lastSpeaker:null,pending:[]},v=ys(b);for(let x of p.pool)this.sim.spots.reserve(x.id,v)&&b.pool.push(x.id);let k=[t,...h],w=l.match?2:k.length;if(k.forEach((x,A)=>{let C=l.match?A<w?"player":"watcher":e==="kitchen"||e==="talk"?"talker":"player",S=p.seats[A]??null,I=this.member(x,C,S);!S&&C==="watcher"&&(I.tile=this.standNear(b,x)??void 0),b.members.push(I)}),l.match){let[x,A]=k;b.bet=ac(e,c,Z(A.info.seed),this.wallets.coins(x.id),this.wallets.coins(A.id),Zt(x.info.seed,A.info.seed),b.rng)}this.gatherings.add(b);for(let x of b.members)this.dispatch(b,x,this.sim.chars.get(x.id),n);return this.invite(b,t,h,n),!0}member(e,t,o){return{id:e.id,role:t,spot:o?.id??null,arrived:!1,left:!1,pose:"stand",held:"none",actPose:null,actHeld:"none",actUntil:0,carry:"none"}}invite(e,t,o,n){let s=e.rng,a=Z(t.info.seed),i=o[0],l={nome:i?.info.name,v:e.bet},d=lc,c=null;switch(e.kind){case"tv":c=K(s()<.5?Ge.tv:Ge[e.program??"futebol"],s,l);break;case"pingpong":c=K(i&&Zt(t.info.seed,i.info.seed)==="rivalidade"?Ge.pingpongRival:Ge.pingpong,s,l);break;case"kitchen":c=K(q(a,"fofoca")?Ge.kitchenGossip:Ge.kitchen,s,l);break;case"rps":c=K(e.bet?Ge.rps:Ge.rpsHonor,s,l),d=e.bet?i&&q(Z(i.info.seed),"economia")?hc:dc:cc;break;case"mirror":c=o.length?K(Ge.mirror,s,l):null;break;default:c=K(Ge[e.kind],s,l)}c&&this.say(t,c,n),o.forEach((u,f)=>{let p=this.sim.longIdle(u,n)?uc:u.mode==="shell"&&e.kind!=="rps"?fc:d;e.pending.push({id:u.id,at:n+900+f*650,text:K(p,s)})})}dispatch(e,t,o,n){let s=this.sim;o.gathering=e,o.nextSocialAt=0,o.icon==="zzz"&&o.setIcon(null,0,n);let a=[];o.atSpot&&a.push({t:"exit"});let i="none";if(e.kind==="kitchen"){let d=q(Z(o.info.seed),"cafeina")||o.rng()<.65?"coffee":"water",c=s.spots.findFree(d,{by:o.id,rng:o.rng})??s.spots.findFree(d==="coffee"?"water":"coffee",{by:o.id,rng:o.rng});if(c&&o.rng()<.8&&s.reserveTemp(o,c)){let u=c.kind==="coffee";a.push({t:"go",tx:c.tx,ty:c.ty,fx:c.x,fy:c.y,dir:c.dir},{t:"act",pose:"use",ms:u?1500:900,machine:u?c.furnitureId:void 0,icon:u?"coffee":void 0},{t:"do",fn:()=>s.spots.release(c.id,o.id)}),i=t.carry=u?"coffee":"water"}}let l=t.spot?s.spots.get(t.spot):void 0;l?.seated?a.push({t:"go",tx:l.tx,ty:l.ty,held:i},{t:"enter",spot:l.id}):l?a.push({t:"go",tx:l.tx,ty:l.ty,fx:l.x,fy:l.y,dir:l.dir,held:i}):t.tile&&a.push({t:"go",tx:t.tile.x,ty:t.tile.y,dir:t.tile.dir,held:i}),a.push({t:"gather",g:e},{t:"exit"},{t:"do",fn:()=>o.gathering===e&&(o.gathering=null)}),o.queue.push(...a),s.pushHome(o,t.carry)}joinable(e,t){let o=null,n=0;for(let s of this.gatherings){if(s.phase!=="run"&&s.phase!=="gather"||s.kind==="talk"||s.kind==="arcade"||s.kind==="mirror"||ye(s).length>=te[s.kind].max||this.openSpotFor(s,e)===void 0)continue;let a=te[s.kind].match?.8:1;a*=s.kind==="tv"?q(t,"series")?3:1.4:s.kind==="kitchen"?q(t,"fofoca")||q(t,"cafeina")?2.5:1:q(t,"competicao")||q(t,"esporte")||q(t,"games")?2:1;for(let i of ye(s)){let l=this.sim.chars.get(i.id);(l?Zt(e.info.seed,l.info.seed):null)==="amizade"&&(a+=.8)}a*=.6+e.rng()*.8,a>n&&(n=a,o=s)}return o}openSpotFor(e,t){if(e.phase==="final"||e.phase==="ended"||e.kind==="talk"||e.kind==="arcade"||e.kind==="mirror"||ye(e).length>=te[e.kind].max)return;let o=new Set(ye(e).map(n=>n.spot));for(let n of e.pool)if(!o.has(n))return this.sim.spots.get(n)??void 0;if(e.kind==="rps")return this.standNear(e,t)?null:void 0}join(e,t,o){let n=this.openSpotFor(e,t);if(n===void 0)return!1;let s=e.kind==="kitchen"?"talker":te[e.kind].match?"watcher":"player",a=this.member(t,s,n);if(a.late=!0,!n){let l=this.standNear(e,t);if(!l)return!1;a.tile=l}e.phase==="run"&&this.basePose(e,a,o),e.members.push(a),this.dispatch(e,a,t,o);let i=e.kind==="tv"?g("Posso ver junto? \u{1F4FA}"):e.kind==="kitchen"?g("Tem lugar pra mais um? \u2615"):g("Quem t\xE1 ganhando?");return this.say(t,i,o),!0}standNear(e,t){let n=e.members.filter(h=>h.role==="player"&&!h.left).map(h=>h.spot?this.sim.spots.get(h.spot):void 0).filter(h=>!!h);if(!n.length)return null;let s=n.reduce((h,p)=>h+p.tx,0)/n.length,a=n.reduce((h,p)=>h+p.ty,0)/n.length,i=this.sim.building.grid,l=this.sim.busyTiles(t.id),d=new Set(e.members.filter(h=>h.tile&&!h.left).map(h=>h.tile.y*i.w+h.tile.x)),c=null,u=1/0,f=h=>h===-1?0:h===-2?1.2:h===1?2.5:h===0?2:4;for(let h=-2;h<=2;h++)for(let p=-2;p<=3;p++){let m=Math.round(s)+p,b=Math.round(a)+h,v=b*i.w+m;if(i.get(m,b)!==1||l.has(v)||d.has(v)||n.some(x=>x.tx===m&&x.ty===b))continue;let k=n.some(x=>x.tx===m&&x.ty===b+1),w=Math.abs(m+.5-s)+f(h)+(k?3:0);w>=u||(u=w,c={x:m,y:b})}return c?{...c,dir:eo(c.x*16,c.y*16,s*16,a*16)}:null}plan(e,t,o){let n=this.sim.spots,s=a=>n.isFree(a.id,o.id)&&!this.inPool(a.id);switch(e){case"tv":case"videogame":{if(this.tvBusy())return null;let a=[...n.ofKind("sofa"),...n.ofKind("armchair")].filter(c=>c.areaId===cn&&s(c)),i=a.filter(c=>c.kind==="sofa").sort((c,u)=>c.tx-u.tx),l=a.filter(c=>c.kind!=="sofa");if(e==="videogame"){for(let c=0;c+1<i.length;c++){if(i[c+1].tx!==i[c].tx+1)continue;let u=[i[c],i[c+1]],f=[...i.filter(h=>!u.includes(h)),...l];return t>2+f.length?null:{seats:[...u,...f.slice(0,t-2)],pool:[...u,...f]}}return null}let d=[...i,...l];return d.length<t?null:{seats:d.slice(0,t),pool:d}}case"arcade":{let a=n.ofKind("arcade").filter(s);return a.length>=2&&t<=2?{seats:a.slice(0,2),pool:a.slice(0,2)}:null}case"pingpong":{let a=n.findFreeGroup("pingpong",{filter:l=>l.every(s)});if(!a)return null;let i=n.ofKind("watch").filter(s);return t>2+i.length?null:{seats:[...a,...i].slice(0,t),pool:[...a,...i]}}case"talk":case"rps":{let a=n.findFreeGroup("talk",{rng:o.rng,filter:i=>i.every(s)});return a?{seats:[...a],pool:[...a]}:null}case"kitchen":return this.kitchenSeats(t,s,o.rng);case"mirror":{let a=n.ofKind("sink").filter(i=>i.areaId===ln&&s(i)).sort((i,l)=>i.tx-l.tx);if(t===1)return a.length?{seats:[a[Math.floor(o.rng()*a.length)]],pool:[]}:null;for(let i=0;i+1<a.length;i++)if(a[i+1].tx===a[i].tx+1)return{seats:[a[i],a[i+1]],pool:[]};return null}}}kitchenSeats(e,t,o){let n=this.sim.spots.ofKind("cafe_seat").filter(u=>u.areaId===dn),s=(u,f,h)=>n.find(p=>p.tx===u&&p.ty===f&&p.dir===h),a=[];for(let u of n)if(u.dir==="down"){let f=s(u.tx,u.ty+3,"up");f&&a.push([u,f])}else if(u.dir==="right"){let f=s(u.tx+2,u.ty,"left");f&&a.push([u,f])}let i=a.filter(u=>u.every(t));if(!i.length)return null;if(e<=2){let u=i[Math.floor(o()*i.length)];return{seats:u,pool:u}}let l=[];for(let u of i){if(u[0].dir!=="down")continue;let f=i.find(h=>h[0].dir==="down"&&h[0].tx===u[0].tx+1);f&&l.push([u[0],f[0],u[1],f[1]])}if(!l.length)return null;let d=l[Math.floor(o()*l.length)],c=[d[0],d[2],d[1],d[3]];return{seats:c.slice(0,e),pool:c}}inPool(e){let t=this.sim.spots.ownerOf(e);return!!t&&t.startsWith("g:")}tvBusy(){for(let e of this.gatherings)if((e.kind==="tv"||e.kind==="videogame")&&e.phase!=="ended")return!0;return!1}tvScreen(){for(let e of this.gatherings)if(!(e.phase!=="run"&&e.phase!=="final")){if(e.kind==="tv")return{mode:"show",seed:Ln[e.program??"futebol"]};if(e.kind==="videogame")return{mode:"game",seed:e.seed}}return null}arcadeSeed(){for(let e of this.gatherings)if(e.kind==="arcade"&&(e.phase==="run"||e.phase==="final"))return e.seed;return null}stepGather(e,t,o){let n=t.members.find(i=>i.id===e.id);if(!n||n.left||t.phase==="ended")return!0;n.arrived||(n.arrived=!0);let s=n.spot?this.sim.spots.get(n.spot):void 0;n.actPose&&o<n.actUntil?e.setPose(n.actPose,n.actHeld):t.phase==="gather"?e.setPose(e.seated?"sit":"stand",n.carry==="none"?"none":n.carry):e.setPose(n.pose,n.held);let a=n.tile?.dir??s?.dir;return a&&(e.dir=a),!1}leave(e,t){let o=e.gathering;if(e.gathering=null,!o||o.phase==="ended")return;let n=o.members.find(a=>a.id===e.id);if(!n||n.left)return;n.left=!0,o.pending=o.pending.filter(a=>a.id!==e.id);let s=ye(o);if(!s.length)return this.end(o,t);if(o.phase==="gather"){let a=te[o.kind].match?2:o.kind==="mirror"?1:te[o.kind].min;(te[o.kind].match?Qt(o).length:s.length)<a&&this.end(o,t);return}if(o.phase==="run"){if(te[o.kind].match&&n.role==="player"){let a=Qt(o)[0],i=a?this.sim.chars.get(a.id):void 0;i&&(this.say(i,g("Ganhei por W.O.! \u{1F60E}"),t),this.act(a,"cheer","none",1600,t)),o.phase="final",o.until=t+1800;return}(s.length<Math.max(1,te[o.kind].min)||o.kind!=="tv"&&s.length<2&&o.kind!=="mirror")&&(o.until=Math.min(o.until||t+4e3,t+4e3),o.kind!=="tv"&&(o.phase="final",o.until=t+1200))}}calledAway(e,t,o){e.gathering&&this.say(e,K(t==="shell"?mc:pc,e.rng),o)}end(e,t){if(e.phase==="ended")return;e.phase="ended";let o=ys(e);for(let n of e.pool)this.sim.spots.release(n,o);e.pool.length=0;for(let n of e.members){if(n.left||n.arrived)continue;let s=this.sim.chars.get(n.id);s&&s.gathering===e&&this.sim.clearPlan(s)}}reset(e){for(let t of this.gatherings)this.end(t,e);this.gatherings.clear();for(let t of this.sim.chars.values())t.gathering=null;this.floaters.length=0}update(e){for(let t of this.gatherings)if(t.phase!=="ended"){if(t.pending.length&&this.flushPending(t,e),t.phase==="gather"){this.checkStart(t,e);continue}if(t.phase==="final"){e>=t.until&&this.end(t,e);continue}e>=t.nextAt&&this.beat(t,e)}if(this.floaters.length){let t=0;for(let o of this.floaters)e<o.until&&(this.floaters[t++]=o);this.floaters.length=t}}housekeeping(e){for(let t of this.gatherings)t.phase==="ended"&&this.gatherings.delete(t);e>=this.nextSaveAt&&(this.nextSaveAt=e+5e3,this.wallets.save(e))}flushPending(e,t){let o=0;for(let n of e.pending){if(t<n.at){e.pending[o++]=n;continue}let s=this.sim.chars.get(n.id);s&&this.say(s,n.text,t)}e.pending.length=o}checkStart(e,t){let o=e.members.filter(a=>!a.left&&a.role!=="watcher"&&!a.late),n=o.filter(a=>a.arrived),s=e.kind==="mirror"?1:te[e.kind].min;if(n.length===o.length&&n.length>=s)return this.begin(e,t);if(!(t-e.createdAt<Xp)){if(!te[e.kind].match&&n.length>=s){for(let a of o)a.arrived||this.dropMember(e,a);return this.begin(e,t)}this.end(e,t)}}dropMember(e,t){t.left=!0;let o=this.sim.chars.get(t.id);o&&o.gathering===e&&this.sim.clearPlan(o)}begin(e,t){e.phase="run",e.startAt=t,e.nextAt=t+900;let o=e.rng;for(let n of ye(e))this.basePose(e,n,t);switch(e.kind){case"tv":e.until=t+Ie(o,3e4,65e3),e.nextAt=t+1500;break;case"kitchen":e.until=t+Ie(o,24e3,45e3),e.nextAt=t+500;break;case"talk":e.until=t+Ie(o,1e4,18e3),e.nextAt=t+400;break;case"mirror":e.until=t+Ie(o,6e3,11e3),e.nextAt=t+Ie(o,2e3,3500);break;case"videogame":case"arcade":e.until=t+Ie(o,7e3,1e4),e.nextAt=t+1200;break;case"pingpong":e.nextAt=t+Ie(o,1800,3e3);break;case"rps":e.nextAt=t+600;break}}basePose(e,t,o){let n=e.rng,s=this.sim.chars.get(t.id),a=s?Z(s.info.seed):null;switch(e.kind){case"tv":a&&(q(a,"series")||q(a,"sonecas")||n()<.3)?[t.pose,t.held]=["wait","popcorn"]:[t.pose,t.held]=["sit","none"];break;case"videogame":[t.pose,t.held]=t.role==="player"?["game","controller"]:["sit","none"];break;case"arcade":[t.pose,t.held]=["use","none"];break;case"pingpong":[t.pose,t.held]=t.role==="player"?["play","paddle"]:["stand","none"];break;case"kitchen":[t.pose,t.held]=["sit",t.carry==="none"?"none":t.carry];break;case"mirror":[t.pose,t.held]=["groom",n()<.5?"lipstick":"comb"];break;default:[t.pose,t.held]=["stand","none"]}}beat(e,t){switch(e.kind){case"tv":return this.beatTv(e,t);case"videogame":case"arcade":return this.beatGame(e,t);case"pingpong":return this.beatPingPong(e,t);case"kitchen":case"talk":return this.beatChat(e,t);case"rps":return this.beatRps(e,t);case"mirror":return this.beatMirror(e,t)}}beatTv(e,t){let o=e.rng,n=ye(e);if(t>=e.until){let l=this.charOf(this.randomOf(n,o));l&&this.say(l,K(Ve.end,o),t),e.phase="final",e.until=t+1400;return}e.nextAt=t+Ie(o,3500,6500);for(let l of n){let d=this.charOf(l);d&&l.pose!=="sleep"&&q(Z(d.info.seed),"sonecas")&&t-e.startAt>(e.until-e.startAt)*.5&&([l.pose,l.held]=["sleep","none"],d.setIcon("zzz",Math.max(1e3,e.until-t),t))}let s=n.filter(l=>l.pose!=="sleep");if(!s.length)return;let a=this.charOf(this.randomOf(s,o)),i=o();switch(e.program){case"futebol":{let l=this.sim.footballLance(t),d=l?l.progress>=l.goalAt&&e.step!==l.lance:i<.25;if(l){let c=(l.goalAt-l.progress+(l.progress>=l.goalAt?1:0))*l.period+150;e.nextAt=Math.min(e.nextAt,t+c)}if(d&&l&&!l.right){e.step=l.lance;for(let c of s)this.act(c,"sulk","none",1600,t);a&&this.say(a,K(Ve.futebol.against,o),t)}else if(d){l&&(e.step=l.lance);for(let c of s)this.act(c,"cheer","none",1900,t);a&&this.say(a,K(Ve.futebol.goal,o),t);for(let c of s){let u=this.charOf(c);u&&q(Z(u.info.seed),"esporte")&&u.setIcon("star",1600,t)}}else if(i<.3){a&&this.say(a,K(Ve.futebol.miss,o),t);for(let c of s)this.charOf(c)!==a&&this.emote(c,"\u{1F631}",t)}else a&&i<.75&&this.say(a,K(Ve.futebol.talk,o,{},e.lastLine),t);break}case"novela":if(i<.3){a&&this.say(a,K(Ve.novela.twist,o),t);for(let l of s)this.charOf(l)!==a&&this.emote(l,"\u{1F631}",t)}else if(i<.5){a&&this.say(a,K(Ve.novela.love,o),t);for(let l of s)this.charOf(l)?.setIcon("heart",1600,t)}else a&&this.say(a,K(Ve.novela.talk,o,{},e.lastLine),t);break;default:if(i<.45){for(let l of s)this.act(l,"laugh","none",1600,t);a&&this.say(a,K(Ve.desenho.funny,o),t)}else a&&this.say(a,K(Ve.desenho.talk,o,{},e.lastLine),t)}}beatGame(e,t){let o=e.rng,n=Qt(e);if(n.length<2){e.phase="final",e.until=t+1e3;return}if(t<e.until){e.nextAt=t+Ie(o,2e3,3400);let b=n[e.step++%2],v=this.charOf(b);v&&o()<.75&&this.say(v,K(Io.trash,o,{},e.lastLine),t);for(let k of ye(e).filter(w=>w.role==="watcher"))if(o()<.35){this.act(k,"cheer","none",1300,t);let w=this.charOf(k),x=this.charOf(n[Math.floor(o()*2)]);w&&x&&o()<.6&&this.say(w,K(Io.cheer,o,{nome:x.info.name}),t)}return}let[s,a]=n,i=this.charOf(s),l=this.charOf(a),d=i?Z(i.info.seed):null,c=l?Z(l.info.seed):null,u=o()<xs(d?.skill??.5,c?.skill??.5),[f,h]=u?[s,a]:[a,s];e.score[u?0:1]++;let p=ws[e.kind]??1;if(Math.max(...e.score)>=p)return this.finishMatch(e,f,h,t);this.act(f,"cheer",e.kind==="videogame"?"controller":"none",1500,t),this.act(h,"sulk",e.kind==="videogame"?"controller":"none",1500,t);let m=this.charOf(f);m&&this.say(m,K(Io.round,o),t),e.until=t+1500+Ie(o,7e3,1e4),e.nextAt=t+1900}beatPingPong(e,t){let o=e.rng,n=Qt(e);if(n.length<2){e.phase="final",e.until=t+1e3;return}e.nextAt=t+Ie(o,2200,3800);let[s,a]=n,i=this.charOf(s),l=this.charOf(a),d=o()<xs(i?Z(i.info.seed).skill:.5,l?Z(l.info.seed).skill:.5),c=d?0:1;e.score[c]++;let u=d?s:a,f=d?a:s;if(e.score[c]>=(ws.pingpong??5))return this.finishMatch(e,u,f,t);let h=this.charOf(u);if(h&&o()<.6){let p=e.score[c],m=e.score[1-c];this.say(h,o()<.5?`${p} \xD7 ${m} \u{1F3D3}`:K(On.point,o,{},e.lastLine),t)}for(let p of ye(e).filter(m=>m.role==="watcher"))if(o()<.4){this.act(p,"cheer","none",1200,t);let m=this.charOf(p);m&&h&&o()<.4&&this.say(m,K(On.cheer,o,{nome:h.info.name}),t)}}finishMatch(e,t,o,n){let s=e.rng,a=this.charOf(t),i=this.charOf(o);e.winner=t.id,e.loser=o.id;let l=e.kind==="videogame"?"controller":e.kind==="pingpong"?"paddle":"none";this.act(t,"cheer",l,3e3,n),this.act(o,"sulk",l==="paddle"?"none":l,3e3,n),a?.setIcon("trophy",3e3,n);let[d,c]=e.score,u=Math.max(d,c),f=Math.min(d,c);a&&this.say(a,e.kind==="pingpong"?K(On.final,s,{a:u,b:f}):K(Io.round,s),n),i&&e.pending.push({id:i.id,at:n+1e3,text:K(et.lose,s)});for(let h of ye(e))h.role==="watcher"&&this.act(h,s()<.5?"cheer":"laugh","none",1800,n);this.settle(e,t,o,n),e.phase="final",e.until=n+3400}settle(e,t,o,n){let s=this.charOf(t),a=this.charOf(o);if(!s||!a)return;this.wallets.recordMatch(t.id,o.id);let i=rm[e.kind]??g("na aposta"),l=te[e.kind].emoji,d=e.bet?this.wallets.transfer(o.id,t.id,e.bet,l,i,n):0;d&&(this.float(s,`+\u{1FA99}${d}`,Tc,n),this.float(a,`\u2212\u{1FA99}${d}`,tm,n),this.sim.pushEffect({kind:"coins",charId:a.id,toId:s.id,at:n}));let c=e.kind==="pingpong"||e.kind==="videogame"?g(" ({0} a {1})",[Math.max(...e.score),Math.min(...e.score)]):"";this.event(e,l,s.id,d?g("ganhou \u{1FA99}{0} de {1} {2}{3}",[d,a.info.name,i,c]):g("venceu {0} {1}{2}",[a.info.name,i,c]),n)}beatChat(e,t){let o=e.rng,n=ye(e);if(n.length<2||t>=e.until){e.phase="final",e.until=t+900;return}e.nextAt=t+Ie(o,2400,4200);let s=n.filter(h=>h.id!==e.lastSpeaker),a=s[0],i=-1;for(let h of s){let p=this.charOf(h),m=(p?Z(p.info.seed).sociability:.5)+o();m>i&&(i=m,a=h)}let l=this.charOf(a);if(!l)return;let d=Z(l.info.seed),{line:c,topic:u}=this.topicLine(e,l,d,t);e.lastSpeaker=a.id,this.act(a,"talk",a.pose==="sit"?a.held:"none",1700,t),this.say(l,c,t);let f=n.filter(h=>h!==a);if(u==="piadas"){for(let p of f)this.act(p,"laugh","none",1600,t);let h=this.charOf(this.randomOf(f,o));h&&e.pending.push({id:h.id,at:t+800,text:K(Dn.laugh,o)})}else if(u==="fofoca")for(let h of f)this.emote(h,"\u{1F440}",t+300);else if(o()<.45){let h=this.charOf(this.randomOf(f,o));h&&e.pending.push({id:h.id,at:t+1100,text:K(Dn.react,o)})}for(let h of n)h!==a&&(h.held==="coffee"||h.held==="water")&&o()<.2&&this.act(h,"drink",h.held,1400,t)}topicLine(e,t,o,n){let s=e.rng,a={nome:this.otherName(e,t,s),sala:this.roomName(t,s)},i=s();if(i<.12){let c=gc(new Date(n));if(c&&c!==e.lastLine)return{line:c,topic:"time"}}if(i<.2)return{line:o.catchphrase,topic:"catch"};let l=o.traits.map(c=>bc[c]).filter(c=>!!c),d=l.length&&s()<.65?l[Math.floor(s()*l.length)]:s()<.6?"work":"generic";return(d==="react"||d==="laugh")&&(d="generic"),{line:K(Dn[d],s,a,e.lastLine),topic:d}}beatRps(e,t){let o=e.rng,n=Qt(e);if(n.length<2){e.phase="final",e.until=t+1e3;return}let[s,a]=n,i=this.charOf(s),l=this.charOf(a);if(!(!i||!l)){if(e.step<=2){for(let d of n)this.act(d,"rps","none",540,t);if(this.say(i,et.count[e.step],t,700),e.step===0)for(let d of n)this.emote(d,"\u270A",t);e.step++,e.nextAt=t+540;return}if(e.step===3){let d=ks(o,Z(i.info.seed)),c=ks(o,Z(l.info.seed));e.gestures=[d,c],this.act(s,"rps",d,2200,t),this.act(a,"rps",c,2200,t),i.setIcon(Ss[d],2200,t),l.setIcon(Ss[c],2200,t),e.step=4,e.nextAt=t+1500;return}if(e.step===4){let d=ic(e.gestures[0],e.gestures[1]);if(d===0){e.ties++;for(let k of n)this.act(k,"laugh","none",1e3,t);if(e.ties>=3){this.say(i,K(et.stalemate,o),t),e.phase="final",e.until=t+1600;return}this.say(this.charOf(n[e.ties%2])??i,K(et.tie,o),t),e.step=0,e.nextAt=t+1400;return}let[c,u]=d===1?[s,a]:[a,s],f=this.charOf(c),h=this.charOf(u);this.act(c,"cheer","none",2600,t),this.act(u,"sulk","none",2600,t),f.setIcon(e.bet?"coin":"trophy",2600,t),this.say(f,K(e.bet?et.win:et.winHonor,o),t),e.pending.push({id:h.id,at:t+1e3,text:K(et.lose,o)});for(let k of ye(e))k.role==="watcher"&&this.act(k,"laugh","none",1600,t);let p=ye(e).find(k=>k.role==="watcher"),m=p?this.charOf(p):void 0;m&&e.pending.push({id:m.id,at:t+600,text:K(et.watch,o)}),this.settle(e,c,u,t);let b=Z(h.info.seed);if((q(b,"competicao")||q(b,"apostas"))&&e.rematches<1&&o()<.6&&(!e.bet||this.wallets.coins(h.id)>=1)){e.rematches++,e.bet=e.bet?Math.min(e.bet,this.wallets.coins(h.id),this.wallets.coins(f.id)):0,e.pending.push({id:h.id,at:t+2200,text:K(et.rematch,o)}),e.step=0,e.ties=0,e.nextAt=t+3400;return}e.phase="final",e.until=t+2900}}}beatMirror(e,t){let o=e.rng,n=ye(e);if(n.length){if(t>=e.until){for(let s of n){let a=this.charOf(s);a&&(a.setIcon("sparkle",1800,t),this.sim.pushEffect({kind:"sparkle",charId:a.id,at:t}),this.say(a,K(s.held==="lipstick"&&o()<.6?Bn.lipstick:Bn.solo,o),t),this.act(s,"stand","none",2e3,t))}e.phase="final",e.until=t+1600;return}if(e.nextAt=t+Ie(o,2600,3600),n.length>1){let s=this.charOf(n[e.step++%n.length]);s&&this.say(s,K(Bn.duo,o,{},e.lastLine),t)}else o()<.3&&this.charOf(n[0])&&this.emote(n[0],o()<.5?"\u{1F485}":"\u2728",t)}}syncAgent(e,t,o,n){let{created:s}=this.wallets.ensure(t,o);if(s)return;let a=this.wallets.payTasks(t,o);a&&n&&this.earned(e,a,o)}turnDone(e,t){let o=this.wallets.credit(e.id,Ac,"\u{1F4AC}",g("Pedido atendido"),t);o&&this.earned(e,o,t)}delivered(e,t){let o=this.wallets.credit(e.id,Mc,"\u{1F4E6}",g("Entregou: {0}",[e.info.title??g("resultado")]),t);o&&this.earned(e,o,t)}earned(e,t,o){this.float(e,`+\u{1FA99}${t}`,Tc,o),e.icon||e.setIcon("coin",1400,o)}doing(e){let o=this.sim.chars.get(e)?.gathering;if(!o||o.phase==="ended")return null;let n=ye(o).filter(l=>l.id!==e).map(l=>this.sim.chars.get(l.id)?.info.name).filter(l=>!!l),s=o.kind==="tv"&&o.program?g("Vendo {0} na TV",[o.program==="futebol"?g("futebol"):o.program==="novela"?g("novela"):g("desenho")]):te[o.kind].label,a=o.phase==="gather"?g(" (a caminho)"):"",i=o.bet&&te[o.kind].match?g(" \xB7 valendo \u{1FA99}{0}",[o.bet]):"";return`${te[o.kind].emoji} ${s}${n.length?` com ${sm(n)}`:""}${i}${a}`}info(e){let t=this.sim.chars.get(e);if(!t)return null;let o=Z(t.info.seed),n=this.wallets.get(e),s=[];for(let a of this.sim.chars.values()){if(a===t||a.leaving||a.gone)continue;let i=Zt(t.info.seed,a.info.seed);i&&s.push({id:a.id,name:a.info.name,kind:i,record:n?.vs[a.id]?[n.vs[a.id][0],n.vs[a.id][1]]:null})}return s.sort((a,i)=>a.kind===i.kind?a.name.localeCompare(i.name):a.kind==="amizade"?-1:1),{traits:o.traits.map(a=>({emoji:Ro[a].emoji,label:Ro[a].label,desc:Ro[a].desc})),catchphrase:o.catchphrase,coins:n?.coins??0,earned:n?.earned??0,wins:n?.wins??0,losses:n?.losses??0,bonds:s,doing:this.doing(e),ledger:n?n.ledger.map(a=>({...a})):[]}}say(e,t,o,n=Jp){e.sayText=t,e.sayAt=o,e.sayUntil=o+n;let s=e.gathering;s&&(s.lastLine=t)}act(e,t,o,n,s){e.actPose=t,e.actHeld=o,e.actUntil=s+n}emote(e,t,o){let n=this.charOf(e);!n||n.sayText&&o<n.sayUntil||(n.chatEmoji=t,n.chatUntil=o+1300)}float(e,t,o,n){this.floaters.length>=Qp&&this.floaters.shift(),this.floaters.push({charId:e.id,text:t,color:o,at:n,until:n+Zp})}event(e,t,o,n,s){this.events.length>=em&&this.events.shift();let a=e.members.find(d=>d.spot),i=a?.spot?this.sim.spots.get(a.spot)?.areaId:void 0,l=i&&(nm[i]??this.sim.rooms.get(i)?.info.name)||g("Escrit\xF3rio");this.events.push({id:`social:${e.id}:${++this.eventSeq}`,at:s,icon:t,agentId:o,text:n,place:l})}charOf(e){return e?this.sim.chars.get(e.id):void 0}randomOf(e,t){return e.length?e[Math.floor(t()*e.length)%e.length]:void 0}otherName(e,t,o){let n=new Set(e.members.map(i=>i.id)),s=[...this.sim.chars.values()].filter(i=>i!==t&&!i.leaving),a=s.filter(i=>!n.has(i.id));return this.randomOf(a.length?a:s,o)?.info.name}roomName(e,t){let o=this.sim.rooms.get(e.roomId)?.info.name;if(o&&t()<.6)return o;let n=[...this.sim.rooms.values()].filter(s=>s.listed);return this.randomOf(n,t)?.info.name??o}};function sm(r){return r.length<=1?r[0]??"":r.length===2?`${r[0]} e ${r[1]}`:`${r.slice(0,-1).join(", ")} e ${r[r.length-1]}`}var zn=class{constructor(e,t){this.index=e;this.spotId=t}index;spotId;door=0;holdUntil=0;users=new Set;nextAppearAt=0;request(e){this.users.add(e)}release(e,t){this.users.delete(e)&&(this.holdUntil=Math.max(this.holdUntil,t+650))}get load(){return this.users.size}get isOpen(){return this.door>=3.95}get state(){return Math.max(0,Math.min(4,Math.round(this.door)))}update(e,t){let o=this.users.size>0||t<this.holdUntil;this.door=Math.max(0,Math.min(4,this.door+(o?1:-1)*9*e))}reserveAppear(e){let t=Math.max(e,this.nextAppearAt);return this.nextAppearAt=t+520,t}reset(){this.users.clear(),this.door=0,this.holdUntil=0,this.nextAppearAt=0}};var Rs=2600,am=180,im=700,lm=3e3,Nn=class{active=new Map;sync(e,t,o){let n=new Set;for(let s of e){let a=s.effect;if(!a||a.until<=t)continue;n.add(s.id);let i=o+(a.until-t),l=this.active.get(s.id);if(l&&l.key===a.at&&l.kind===a.kind){l.end=i,l.text=a.text,l.agentId=a.agentId;continue}let d=Math.max(0,Math.min(t-a.at,a.until-a.at));this.active.set(s.id,{roomId:s.id,kind:a.kind,text:a.text,agentId:a.agentId,key:a.at,start:o-d,end:i,cheered:new Set})}for(let[s,a]of[...this.active])!n.has(s)&&!a.sticky&&this.active.delete(s)}get(e,t){let o=this.active.get(e);return o&&t<o.end?o:void 0}alarmOwner(e,t){for(let o of this.active.values())if(o.kind==="alarm"&&o.agentId===e&&t<o.end)return o}update(e,t){for(let[o,n]of this.active){if(t>=n.end){this.active.delete(o);continue}n.kind==="party"&&n.end-t>=lm&&cm(e,n,t)}}};function dm(r){return ve(r)%im}function cm(r,e,t){let o=r.rooms.get(e.roomId);if(!(!o||!o.present))for(let n of r.chars.values()){if(e.cheered.has(n.id)||!um(n,e.roomId,o.layout.rect,t)||t-e.start<dm(n.id))continue;e.cheered.add(n.id);let s=n.id===e.agentId;s&&(n.setIcon("star",Rs,t),r.pushEffect({kind:"confetti",charId:n.id,at:t}));let a=r.spots.get(n.homeSpot);a&&n.atSpot===a.id&&!n.step&&!n.queue.length&&!n.gathering?(n.reactUntil=t+Rs+2*am+200,a.seated&&n.queue.push({t:"exit"}),n.queue.push({t:"act",pose:"cheer",ms:Rs}),a.seated&&n.queue.push({t:"enter",spot:a.id})):s||(n.chatEmoji="\u{1F389}",n.chatUntil=t+2400)}}function um(r,e,t,o){return r.gone||r.leaving||r.inside||r.arriving||r.alpha<.5||o<r.hiddenUntil||r.mode==="wait"||r.mode==="leave"||r.mode==="deliver"?!1:r.roomId===e||Je(t,r.tx,r.ty)}var _o=class{info;seed;slot;theme;layout;phase;phaseAt;listed=!0;unlistedAt=0;lightOn;lightAt=-1e9;switchClaim=null;readyToDismantleAt=0;accounts=[];board=[];version=0;ghost=!1;constructor(e,t,o,n,s,a,i){this.info=e,this.seed=e.seed,this.slot=i,this.theme=t,this.layout=o,this.phase=n,this.phaseAt=s,this.lightOn=a,a&&(this.lightAt=s-1e4)}get id(){return this.info.id}progress(e){return this.phase==="building"?Math.min(1,(e-this.phaseAt)/Dr):this.phase==="dismantling"?Math.min(1,(e-this.phaseAt)/nl):this.phase==="ready"?1:0}get present(){return this.phase==="building"||this.phase==="ready"||this.phase==="dismantling"}setPhase(e,t){this.phase=e,this.phaseAt=t}rebuild(e){if(this.phase==="dismantling"){let t=this.progress(e);this.phase="building",this.phaseAt=e-(1-t)*Dr}else this.phase==="gone"&&this.setPhase("building",e)}setLight(e,t){this.lightOn!==e&&(this.lightOn=e,this.lightAt=t)}light(e){return hd(this.lightOn,e-this.lightAt)}};var jn=class{spots=new Map;owners=new Map;byKind=new Map;byGroup=new Map;setSpots(e){this.spots.clear(),this.byKind.clear(),this.byGroup.clear();for(let o of e){this.spots.set(o.id,o);let n=this.byKind.get(o.kind);if(n||this.byKind.set(o.kind,n=[]),n.push(o),o.group){let s=this.byGroup.get(o.group);s||this.byGroup.set(o.group,s=[]),s.push(o)}}let t=[];for(let[o,n]of this.owners)this.spots.has(o)||(t.push({spotId:o,owner:n}),this.owners.delete(o));return t}get(e){return e?this.spots.get(e):void 0}all(){return this.spots.values()}ofKind(e){return this.byKind.get(e)??[]}group(e){return this.byGroup.get(e)??[]}ownerOf(e){return this.owners.get(e)}isFree(e,t){let o=this.owners.get(e);return o===void 0||o===t}reserve(e,t){return!this.spots.has(e)||!this.isFree(e,t)?!1:(this.owners.set(e,t),!0)}release(e,t){e&&this.owners.get(e)===t&&this.owners.delete(e)}releaseAll(e){for(let[t,o]of this.owners)o===e&&this.owners.delete(t)}reservedBy(e){let t=[];for(let[o,n]of this.owners)n===e&&t.push(o);return t}findFree(e,t={}){let o=this.byKind.get(e);if(!o)return null;let n=[];for(let s of o){if(!this.isFree(s.id,t.by)||t.filter&&!t.filter(s))continue;let a=t.near?Math.abs(s.tx-t.near.tx)+Math.abs(s.ty-t.near.ty):0;n.push({s,d:a})}return n.length?(n.sort((s,a)=>s.d-a.d),t.rng?n[Math.floor(t.rng()*Math.min(3,n.length))].s:n[0].s):null}findFreeGroup(e,t={}){let o=[],n=new Set;for(let s of this.byKind.get(e)??[]){if(!s.group||n.has(s.group))continue;n.add(s.group);let a=this.group(s.group);a.length<2||!a.every(i=>this.isFree(i.id))||t.filter&&!t.filter(a)||o.push(a)}return o.length?o[Math.floor((t.rng??Math.random)()*o.length)]:null}};var xt="visita:eu",Ec="#ff8a3d",Lc=1.6,to={dx:0,dy:0,run:!1};function Oc(r,e){return{id:xt,kind:"main",provider:"claude",roomId:it,name:r.name,look:r.look,...r.parts&&Object.keys(r.parts).length?{parts:r.parts}:{},role:g("Visitante"),sessionId:xt,account:"",status:"idle",recent:[],tasks:[],startedAt:e,lastEventAt:e,statusSince:e,stats:{toolCalls:0,tokensIn:0,tokensOut:0,subagents:0},seed:ve(`${xt}:${r.name}`)}}function Eo(r,e){return{x:Math.floor(r/16),y:Math.floor(e/16)}}var Gn=4,Ic=4,Pc=2;function _c(r,e,t){for(let[o,n]of[[-Gn,-Ic],[Gn,-Ic],[-Gn,Pc],[Gn,Pc]]){let s=Eo(e+o,t+n),a=r.get(s.x,s.y);if(a===0||a===2)return!1}return!0}function Bc(r,e,t,o){let{dx:n,dy:s}=t;if(n=Math.sign(n),s=Math.sign(s),!n&&!s)return{...e,moved:!1};let a=n&&s?Math.SQRT1_2:1,{x:i,y:l}=e,d=!1;if(n){let c=i+n*o*a;_c(r,c,l)&&(i=c,d=!0)}if(s){let c=l+s*o*a;_c(r,i,c)&&(l=c,d=!0)}return{x:i,y:l,dir:To(n,s,e.dir),moved:d}}var Vn=2200,Cs=4e3,fm=32,hm="@mudan\xE7a",Ts={carpet:"#5b7fa6",carpet2:"#4f7093",wall:{base:"#e7e3db",trim:"#9b9184",pattern:"plain"},accent:"#3f7fd8",deskVariant:"wood",chairVariant:"black"},Dc=["sofa","armchair","beanbag"],Fc=["beanbag","sofa","armchair","cafe_seat","bench"],pm=["sofa","armchair","beanbag","cafe_seat"],mm=.15,bm=9e4,gm=5e3,Is=180;function tt(r,e,t){return e+r()*(t-e)}var Hc=r=>`${r.seed}|${r.look}|${Ho(r.parts)}`,Lo=class{constructor(e,t,o=Cc(),n={}){this.art=e;this.options=t;this.visit=!!n.visit,this.social=new Wn(this,o),this.building=ps(Yr([]),[],0),this.finder=new _n(this.building.grid),this.spots.setSpots(this.building.spots);for(let s of this.spots.ofKind("elevator"))this.elevators.push(new zn(this.elevators.length,s.id))}art;options;chars=new Map;rooms=new Map;spots=new jn;elevators=[];building;finder;layoutVersion=0;now=0;initialized=!1;machineUntil=new Map;stallBusy=new Set;social;forcedOffline=new Set;hiddenRooms=new Set;accounts=new Map;injected={rooms:[],agents:[]};agentPatches=new Map;effects=[];roomFx=new Nn;lastSnapshot=null;gapSince=0;moveSeq=0;shrinkPending=!1;nextHousekeeping=0;visit;visitor=null;visitorIntent={...to};visitLight="live";applySnapshot(e,t){let o=this.injected.rooms.length||this.injected.agents.length?{...e,rooms:[...e.rooms,...this.injected.rooms],agents:[...e.agents,...this.injected.agents]}:e;if(this.agentPatches.size){let d=this.agentPatches;o={...o,agents:o.agents.map(c=>d.has(c.id)?{...c,...d.get(c.id)}:c)}}this.lastSnapshot=e,this.now=t;let n=!this.initialized;this.initialized=!0,this.accounts=new Map(o.accounts.map(d=>[d.id,{short:d.short,color:d.color,name:d.name,...d.provider==="codex"?{provider:d.provider}:{}}]));let s=!1,a=new Set;for(let d of[...o.rooms].sort((c,u)=>c.slot-u.slot)){if(this.hiddenRooms.has(d.id))continue;a.add(d.id);let c=this.rooms.get(d.id);if(!c){this.createRoom(d,n,t),s=!0;continue}(c.info.name!==d.name||c.info.seed!==d.seed)&&c.version++,c.info=d,c.listed||(c.listed=!0,c.readyToDismantleAt=0,c.phase==="dismantling"&&c.rebuild(t))}for(let d of this.rooms.values())!a.has(d.id)&&d.listed&&(d.listed=!1,d.unlistedAt=t);s&&this.relayout(),this.roomFx.sync(o.rooms,e.serverTime,t);let i=new Set,l=[];for(let d of o.agents){i.add(d.id);let c=this.chars.get(d.id);if(c){this.updateAgent(c,d,t),this.social.syncAgent(c,d,t,!0);continue}if(d.status==="offline"||this.forcedOffline.has(d.id)||this.hiddenRooms.has(d.roomId)||d.status==="done")continue;if(d.kind==="sub"&&d.parentId){let f=this.chars.get(d.parentId);if(f&&(f.leaving||f.gone))continue}let u=this.spawn(d,n,t);u&&(l.push(u),this.social.syncAgent(u,d,t,!1))}for(let d of this.chars.values())!i.has(d.id)&&!d.leaving&&d.missingSince===null&&(d.missingSince=t);for(let d of l)d.mode=this.modeOf(d),this.refreshShell(d,t);if(n){let d=new Set,c=[...l].sort((u,f)=>+(u.mode==="idle")-+(f.mode==="idle"));for(let u of c)this.placeInitial(u,t,d)}this.refreshRoomInfo(),this.visit&&this.applyVisitLight(t,n)}reapply(e){this.lastSnapshot&&this.applySnapshot(this.lastSnapshot,e)}createRoom(e,t,o){let n=Ts;try{n=this.art.roomTheme(e.seed)??Ts}catch{n=Ts}let s=this.freeSlot(),a=Pn({id:e.id,slot:s,seed:e.seed},n),i=new _o(e,n,a,t?"ready":"building",o,t,s);return this.rooms.set(e.id,i),i}freeSlot(){let e=new Set;for(let o of this.rooms.values())o.phase!=="gone"&&e.add(o.slot);let t=0;for(;e.has(t);)t++;return t}updateAgent(e,t,o){let n=e.info.status,s=!!e.info.shells?.length,a=Hc(e.info);if(e.info=t,Hc(t)!==a)try{e.appearance=this.art.appearanceFromSeed(t.seed,{look:t.look,sub:t.kind==="sub",parts:t.parts})}catch{}e.missingSince=null,t.roomId!==e.roomId&&!e.leaving&&(e.homeSpot&&this.spots.release(e.homeSpot,e.id),e.homeSpot=null,e.roomId=t.roomId,this.interrupt(e));let i=t.activity;if(i&&i.id!==e.lastActivityId){let d=e.lastActivityId===null;e.lastActivityId=i.id,d||(e.activityChangedAt=o,i.kind==="done"&&e.setIcon("check",2600,o),i.kind==="error"&&e.setIcon("sweat",2200,o),i.kind==="delegate"&&e.info.kind==="main"&&t.status==="working"&&this.planDelegate(e,o),i.kind==="done"&&e.info.kind==="main"&&this.social.turnDone(e,o))}let l=Gr(t);l&&l.at>e.shellDoneAt&&(e.shellDoneAt=l.at,this.reactShellDone(e,!l.error,o)),(n!==t.status||s||t.shells?.length||e.mode==="shell"||this.forcedOffline.has(e.id))&&this.refreshMode(e),this.refreshShell(e,o)}refreshMode(e){if(e.leaving)return;let t=this.modeOf(e);if(t===e.mode)return;let o=e.mode;e.mode=t,o==="idle"&&t!=="idle"&&(e.nextOutingAt=0),e.icon==="zzz"&&e.setIcon(null,0,this.now),this.refreshShell(e,this.now),!(e.gathering&&(t==="idle"||t==="shell")&&(o==="idle"||o==="shell"))&&(e.gathering&&this.social.calledAway(e,o,this.now),!(this.now<e.reactUntil&&t!=="leave"&&t!=="deliver")&&(e.reactUntil=0,this.interrupt(e)))}modeOf(e){let t=e.info;if(e.leaving)return"leave";let o=t.parentId?this.chars.get(t.parentId):void 0,n=!!o&&(o.leaving||o.gone),s=e.missingSince!==null&&this.now-e.missingSince>=Fr,a=this.forcedOffline.has(e.id);if(t.kind==="sub"&&t.status==="done"&&!e.delivered&&!a&&!n)return"deliver";let i=dd(a?"offline":t.status,{kind:t.kind,missing:s,parentGone:n,shells:t.shells,now:this.now});return i==="deliver"&&e.delivered?"leave":i}refreshShell(e,t){if(e.mode!=="shell"){e.shellSince=0,e.shellCount=0,e.shellStage=null,e.shellEnteredAt=0;return}let o=e.info;e.shellEnteredAt||(e.shellEnteredAt=t),e.shellSince=Math.min(t,wl(o)),e.shellCount=Math.max(1,kl(o.shells,o.status!=="shell"));let n=Sl(o);n!==e.shellLabel&&(e.shellLabel=n,e.shellTextKey=-1),e.shellStage=this.visit?null:sn(t-e.shellSince)}reactShellDone(e,t,o){if(e.leaving||e.mode==="leave"||e.mode==="deliver")return;e.setIcon(t?"star":"storm",t?Vn:Cs,o),t&&this.pushEffect({kind:"confetti",charId:e.id,at:o});let n=this.spots.get(e.homeSpot);!n||e.atSpot!==n.id||e.step||e.queue.length||e.gathering||(t?(e.reactUntil=o+Vn+2*Is+200,n.seated&&e.queue.push({t:"exit"}),e.queue.push({t:"act",pose:"stretch",ms:Vn*.55},{t:"act",pose:"raise_hand",ms:Vn*.45}),n.seated&&e.queue.push({t:"enter",spot:n.id})):(e.reactUntil=o+Cs,e.queue.push({t:"act",pose:n.seated?"sleep":"stand",ms:Cs})))}footballLance(e){try{return this.art.footballLance?.(e,Ln.futebol)??null}catch{return null}}pushEffect(e){this.effects.length>=fm&&this.effects.shift(),this.effects.push(e)}spawn(e,t,o){let n;try{n=this.art.appearanceFromSeed(e.seed,{look:e.look,sub:e.kind==="sub",parts:e.parts})}catch{return null}let s=new Co(e,n);if(s.lastActivityId=e.activity?.id??null,s.shellDoneAt=Gr(e)?.at??0,this.chars.set(e.id,s),t)return s;let a=this.pickElevator(s),i=this.spots.get(a.spotId);return s.placeAtTile(i.tx,i.ty),s.x=i.x,s.y=i.y-6,s.dir="down",s.alpha=0,s.inside=!0,s.arriving=!0,s.hiddenUntil=a.reserveAppear(o),e.kind==="sub"&&(s.hiddenUntil+=Math.floor(s.rng()*600)),s.queue.push({t:"elevOut",elev:a.index,phase:0}),s}placeInitial(e,t,o){this.assignHome(e);let n=this.spots.get(e.homeSpot);if(e.nextOutingAt=t+gm+Ze(e.rng,this.options().liveliness)*e.rng(),e.mode==="idle"&&!!n&&o.has(e.roomId)&&t-e.info.statusSince>=bm&&!ts(e.info.status,e.info.statusSince,t)&&e.rng()<mm){let a=this.randomFree(pm,e);if(a&&this.spots.reserve(a.id,e.id)){e.tempSpots.push(a.id),this.snapTo(e,a);let i=a.kind==="cafe_seat"?"coffee":"none";e.queue.push({t:"act",pose:"sit",held:i,ms:tt(e.rng,4e3,14e3)},{t:"exit"},{t:"do",fn:()=>this.releaseTemp(e)});return}}n?(this.snapTo(e,n),o.add(e.roomId)):this.placeOverflow(e)}placeOverflow(e){let t=this.rooms.get(e.roomId),o=t&&t.present?this.overflowTile(e,t):null;e.standTile=o;let n=o??this.lobbyTile(e);e.placeAtTile(n.x,n.y)}snapTo(e,t){e.tx=t.tx,e.ty=t.ty,e.x=t.x,e.y=t.y,e.dir=t.dir,e.atSpot=t.id,e.seated=!!t.seated,e.sortY=t.sortY??null}assignHome(e){if(e.homeSpot&&this.spots.get(e.homeSpot)&&this.spots.ownerOf(e.homeSpot)===e.id)return;e.homeSpot=null;let t=this.rooms.get(e.roomId);if(!t||!t.present)return;let o=os(t.layout.spots,n=>this.spots.isFree(n,e.id),e.info.kind);o&&this.spots.reserve(o.id,e.id)&&(e.homeSpot=o.id)}pickElevator(e){let t=this.elevators[0];for(let o of this.elevators)(o.load<t.load||o.load===t.load&&e.rng()<.5)&&(t=o);return t}relayout(e=!1){let t=[...this.rooms.values()].filter(i=>i.present),o=Yr(t.map(i=>i.slot)),n=this.building.cols;if(o<n&&!e){let i=o*U*16;[...this.chars.values()].some(l=>!l.gone&&l.x>=i-16)?(o=n,this.shrinkPending=!0):this.shrinkPending=!1}else this.shrinkPending=!1;let s=ps(o,t.map(i=>i.layout),this.layoutVersion+1);this.building=s,this.layoutVersion++,this.finder.setGrid(s.grid);let a=this.spots.setSpots(s.spots);for(let{owner:i}of a){let l=this.chars.get(i);l&&(l.homeSpot&&!this.spots.get(l.homeSpot)&&(l.homeSpot=null),l.tempSpots=l.tempSpots.filter(d=>this.spots.get(d)))}for(let i of this.chars.values()){i.atSpot&&!this.spots.get(i.atSpot)&&(i.atSpot=null,i.seated=!1,i.sortY=null);let l=!1;for(let d of i.step?[i.step,...i.queue]:i.queue)d.t==="go"&&(d.path=void 0,this.building.grid.nearestWalkable(d.tx,d.ty,4)||(l=!0));if(l&&this.interrupt(i),!this.building.grid.walkable(i.tx,i.ty)&&!i.atSpot&&!i.inside){let d=this.building.grid.nearestWalkable(i.tx,i.ty);d&&(i.tx=d.x,i.ty=d.y)}}}update(e,t){this.now=t;for(let o of this.elevators)o.update(e,t);this.updateRooms(t),this.social.update(t),this.roomFx.active.size&&this.roomFx.update(this,t);for(let o of this.chars.values())o.missingSince!==null&&!o.leaving&&t-o.missingSince>=Fr&&this.refreshMode(o),this.runCharacter(o,e,t);this.visitor&&this.runVisitor(this.visitor,e,t);for(let[o,n]of this.chars)n.gone&&(this.spots.releaseAll(o),this.chars.delete(o));t>=this.nextHousekeeping&&(this.nextHousekeeping=t+1e3,this.housekeeping(t))}housekeeping(e){for(let t of this.chars.values())t.info.kind==="sub"&&!t.leaving?this.refreshMode(t):!t.leaving&&(t.mode==="shell"||t.info.status==="working"&&t.info.shells?.length)&&this.refreshMode(t),t.mode==="idle"&&this.longIdle(t,e)&&t.atSpot===t.homeSpot&&t.pose==="sleep"&&t.icon!=="zzz"&&t.setIcon("zzz",1e12,e);this.shrinkPending&&this.relayout(),this.social.housekeeping(e);for(let[t,o]of this.machineUntil)o<e&&this.machineUntil.delete(t);this.refreshRoomInfo(),this.visit&&this.applyVisitLight(e)}updateRooms(e){let t=!1;for(let o of this.rooms.values())if(o.phase==="building"&&o.progress(e)>=1&&o.setPhase("ready",e),o.phase==="dismantling"&&o.progress(e)>=1&&(o.setPhase("gone",e),t=!0),!o.listed&&(o.phase==="ready"||o.phase==="building")){let n=this.occupants(o);n===0&&o.lightOn&&!this.switchClaimValid(o)&&e-o.unlistedAt>2500&&o.setLight(!1,e),fd({listed:o.listed,occupants:n,lightOn:o.lightOn,dark:o.light(e)<=.01,unlistedForMs:e-o.unlistedAt},0)?o.readyToDismantleAt?e-o.readyToDismantleAt>=rl&&o.setPhase("dismantling",e):o.readyToDismantleAt=e:o.readyToDismantleAt=0}for(let[o,n]of this.rooms)n.phase==="gone"&&(this.rooms.delete(o),t=!0);t&&this.relayout(),this.compact(e)}compact(e){let t=this.freeSlot(),o=null;for(let n of this.rooms.values())n.slot>t&&!n.ghost&&n.listed&&n.phase==="ready"&&(!o||n.slot>o.slot)&&(o=n);if(!o){this.gapSince=0;return}this.gapSince||(this.gapSince=e),!(e-this.gapSince<sl)&&(this.gapSince=0,this.moveRoom(o,t,e))}moveRoom(e,t,o){let n=e.layout,s=`${e.id}#mudan\xE7a${++this.moveSeq}`,a=Pn({id:s,slot:e.slot,seed:e.seed},e.theme),i=new _o({...e.info,id:s,seed:e.seed},e.theme,a,"ready",o,!1,e.slot);i.ghost=!0,i.listed=!1,i.unlistedAt=o,i.lightOn=e.lightOn,i.lightAt=e.lightAt,this.rooms.set(s,i);let l=new Map;n.spots.forEach((d,c)=>{let u=a.spots[c];u&&u.kind===d.kind&&l.set(d.id,u.id)}),e.slot=t,e.layout=Pn({id:e.id,slot:t,seed:e.seed},e.theme),e.setPhase("building",o),e.lightOn=!1,e.lightAt=-1e9,e.switchClaim=null,e.readyToDismantleAt=0,e.version++,this.relayout();for(let d of a.spots)this.spots.reserve(d.id,hm);for(let d of this.chars.values()){if(d.gone)continue;let c=!1;d.atSpot&&l.has(d.atSpot)&&(d.atSpot=l.get(d.atSpot),c=!0);for(let u of d.step?[d.step,...d.queue]:d.queue)u.t==="enter"&&l.has(u.spot)?(u.spot=l.get(u.spot),c=!0):u.t==="switch"&&u.room===e.id?(u.room=s,c=!0):u.t==="go"&&Je(n.rect,u.tx,u.ty)&&(c=!0);d.tempSpots.some(u=>l.has(u))&&(c=!0),(c||d.roomId===e.id&&d.standTile||Je(n.rect,d.tx,d.ty))&&(d.standTile=null,this.interrupt(d))}}switchClaimValid(e){if(!e.switchClaim)return!1;let t=this.chars.get(e.switchClaim);return!t||t.gone?(e.switchClaim=null,!1):!0}occupants(e,t){let o=0;for(let n of this.chars.values())n.gone||n.id===t||(n.roomId===e.id&&!n.leaving||Je(e.layout.rect,n.tx,n.ty))&&o++;return o}physicallyInside(e,t){let o=0;for(let n of this.chars.values())!n.gone&&n.id!==t&&Je(e.layout.rect,n.tx,n.ty)&&o++;return o}refreshRoomInfo(){for(let e of this.rooms.values()){let t=new Set,o=[];for(let n of this.chars.values())if(!(n.roomId!==e.id||n.leaving)&&(t.add(n.info.account),n.info.kind==="main"))for(let s of n.info.tasks)o.length<15&&o.push({status:s.status});e.accounts=[...t].sort(),e.board=o}}runCharacter(e,t,o){if(e.animT+=t*1e3,e.updateLane(t),e.icon&&o>=e.iconUntil&&(e.icon=null),e.icon==="zzz"&&e.pose!=="sleep"&&(e.icon=null),e.mode==="shell"&&e.shellSince&&!this.visit&&(e.shellStage=sn(o-e.shellSince)),e.step||(e.replan&&(e.replan=!1,this.clearPlan(e)),e.step=e.queue.shift()??null,e.stepT=0,e.stepStarted=!1),e.step){let n=this.runStep(e,e.step,t,o);e.stepT+=t*1e3,n&&(e.step=null,e.replan&&(e.replan=!1,this.clearPlan(e)));return}o>=e.thinkAt&&(this.think(e,o)||(e.thinkAt=o+400)),!e.step&&!e.queue.length&&this.restPose(e,o)}runStep(e,t,o,n){let s=!e.stepStarted;switch(e.stepStarted=!0,t.t){case"go":return this.stepGo(e,t,o);case"enter":{let a=this.spots.get(t.spot);if(!a)return!0;s&&(e.enterFrom={x:e.x,y:e.y},a.seated&&(e.sortY=a.sortY??null));let i=Math.min(1,(e.stepT+o*1e3)/Is),l=e.enterFrom??{x:e.x,y:e.y};return e.x=l.x+(a.x-l.x)*i,e.y=l.y+(a.y-l.y)*i,i>=1?(this.snapTo(e,a),e.setPose(a.seated?"sit":"stand",e.held),!0):!1}case"exit":{if(!e.atSpot)return!0;let a=this.spots.get(e.atSpot);if(!a)return e.atSpot=null,e.seated=!1,e.sortY=null,!0;let i=a.tx*16+ze,l=a.ty*16+Xe;s&&(e.enterFrom={x:e.x,y:e.y});let d=Math.min(1,(e.stepT+o*1e3)/Is),c=e.enterFrom??{x:e.x,y:e.y};return e.x=c.x+(i-c.x)*d,e.y=c.y+(l-c.y)*d,e.seated=!1,e.setPose("stand",e.held),d>=1?(e.atSpot=null,e.sortY=null,e.tx=a.tx,e.ty=a.ty,!0):!1}case"act":return s&&(t.dir&&(e.dir=t.dir),t.icon&&e.setIcon(t.icon,t.ms,n),t.machine&&this.machineUntil.set(t.machine,n+t.ms)),e.setPose(t.pose,t.held??"none"),e.stepT>=t.ms;case"until":return s&&t.dir&&(e.dir=t.dir),e.setPose(t.pose??(e.seated?"sit":"stand"),t.held??e.held),e.stepT>=t.maxMs?!0:e.stepT>=t.minMs&&t.cond();case"elevOut":return this.stepElevOut(e,t,o,n);case"elevIn":return this.stepElevIn(e,t,o,n);case"stall":return this.stepStall(e,t,o,n);case"switch":return this.stepSwitch(e,t,n);case"gather":return this.social.stepGather(e,t.g,n);case"do":return t.fn(),!0;case"remove":return e.gone=!0,!0}}findPath(e,t,o,n,s){let a=this.building.grid;if(!a.walkable(o,n)){let l=a.nearestWalkable(o,n,4);if(!l)return!1;o=l.x,n=l.y}if(this.finder.find(e,t,o,n,s))return!0;let i=a.nearestWalkable(e,t,6);return i&&(i.x!==e||i.y!==t)&&this.finder.find(i.x,i.y,o,n,s)?(s.unshift(i.x,i.y),!0):!1}stepGo(e,t,o){t.path||(t.path=[],t.i=0,this.findPath(e.tx,e.ty,t.tx,t.ty,t.path)||(e.placeAtTile(t.tx,t.ty),t.path.length=0));let n=t.path,s=(t.run?Br:Ct)*e.speedK*o,a=!1;for(;s>1e-4;){let l,d,c=t.i??0;if(c<n.length)e.tx=n[c],e.ty=n[c+1],l=e.tx*16+ze,d=e.ty*16+Xe;else if(t.fx!==void 0&&t.fy!==void 0&&!t.fine)l=t.fx,d=t.fy;else break;let u=l-e.x,f=d-e.y,h=Math.hypot(u,f);h>.001&&(e.dir=To(u,f,e.dir)),h<=s?(e.x=l,e.y=d,s-=h,c<n.length?t.i=c+2:t.fine=!0):(e.x+=u/h*s,e.y+=f/h*s,s=0),a=!0}return(t.i??0)>=n.length&&(t.fx===void 0||t.fine)?(t.dir&&(e.dir=t.dir),e.setPose("stand",t.held??"none"),!0):(a&&e.setPose(t.run?"run":"walk",t.held??"none"),!1)}stepElevOut(e,t,o,n){let s=this.elevators[t.elev]??this.elevators[0],a=this.spots.get(s.spotId);if(e.dir="down",t.phase===0)return e.alpha=0,e.setPose("stand"),n>=e.hiddenUntil&&(s.request(e.id),t.phase=1),!1;if(t.phase===1)return e.x=a.x,e.y=a.y-6,s.door>=2.5&&(e.inside=!1,e.alpha=Math.min(1,e.alpha+o*5),e.alpha>=1&&s.isOpen&&(t.phase=2)),!1;let i=a.tx*16+ze,l=a.ty*16+Xe,d=i-e.x,c=l-e.y,u=Math.hypot(d,c),f=Ct*o;return e.alpha=1,u<=f?(e.x=i,e.y=l,e.tx=a.tx,e.ty=a.ty,s.release(e.id,n),e.setPose("stand"),!0):(e.x+=d/u*f,e.y+=c/u*f,e.setPose("walk"),!1)}stepElevIn(e,t,o,n){let s=this.elevators[t.elev]??this.elevators[0],a=this.spots.get(s.spotId);if(t.phase===0)return e.dir="up",e.setPose("stand"),s.request(e.id),s.isOpen&&(t.phase=1),!1;if(t.phase===1){let i=a.x,l=a.y-6,d=i-e.x,c=l-e.y,u=Math.hypot(d,c),f=Ct*o;return e.dir="up",u<=f?(e.x=i,e.y=l,t.phase=2,e.dir="down",e.setPose("stand")):(e.x+=d/u*f,e.y+=c/u*f,e.setPose("walk")),!1}return e.alpha=Math.max(0,e.alpha-o*3.5),e.alpha<=0?(e.inside=!0,s.release(e.id,n),!0):!1}stepStall(e,t,o,n){let s=this.spots.get(t.spot);if(!s)return!0;let a=s.furnitureId??s.id,i=s.tx*16+ze,l=s.ty*16+Xe;if(t.phase===0){let h=s.x-e.x,p=s.y-e.y,m=Math.hypot(h,p),b=Ct*.8*o;return e.dir="up",e.setPose("walk"),m>b?(e.x+=h/m*b,e.y+=p/m*b):(e.x=s.x,e.y=s.y),e.alpha=Math.max(0,e.alpha-o*4),m<=b&&e.alpha<=0&&(e.inside=!0,this.stallBusy.add(a),t.phase=1,e.stallUntil=n+t.ms),!1}if(t.phase===1)return n>=(e.stallUntil??0)&&(t.phase=2,this.stallBusy.delete(a),e.inside=!1,e.dir="down"),!1;let d=i-e.x,c=l-e.y,u=Math.hypot(d,c),f=Ct*.8*o;return e.alpha=Math.min(1,e.alpha+o*4),e.dir="down",e.setPose("walk"),u>f?(e.x+=d/u*f,e.y+=c/u*f,!1):(e.x=i,e.y=l,e.alpha=1,e.tx=s.tx,e.ty=s.ty,e.setPose("stand"),!0)}stepSwitch(e,t,o){let n=this.rooms.get(t.room);if(!n)return!0;let s=n.layout.spots.find(a=>a.kind==="switch");return s&&(e.dir=s.dir),t.phase===0?(e.setPose("use"),e.stepT>=420&&(t.phase=1,(!t.onlyIfLast||vn(n.id,e.id,this.chars.values()))&&(!t.on||n.present)&&n.setLight(t.on,o)),!1):(e.setPose("use"),e.stepT>=700?(e.setPose("stand"),!0):!1)}interrupt(e){if(e.step&&!this.interruptible(e.step)){e.replan=!0,e.step.t==="stall"&&e.step.phase<=1&&(e.stallUntil=Math.min(e.stallUntil??0,this.now+2e3));return}this.clearPlan(e)}interruptible(e){return e.t==="go"||e.t==="act"||e.t==="until"||e.t==="gather"||e.t==="do"}clearPlan(e){e.queue.length=0,e.step=null,e.thinkAt=0,this.releaseTemp(e);let t=this.rooms.get(e.roomId);t&&t.switchClaim===e.id&&(t.switchClaim=null),e.gathering&&this.social.leave(e,this.now),e.chatUntil=0}releaseTemp(e){for(let t of e.tempSpots)t!==e.homeSpot&&this.spots.release(t,e.id);e.tempSpots.length=0}reserveTemp(e,t){return this.spots.reserve(t.id,e.id)?(e.tempSpots.push(t.id),!0):!1}think(e,t){if(e.gone)return!1;if(e.mode==="leave")return this.planLeave(e,t);if(e.mode==="deliver")return this.planDeliver(e,t);let o=this.rooms.get(e.roomId);if(!o||!o.present)return this.planLobby(e,o);if(this.assignHome(e),!e.homeSpot)return this.planOverflow(e,o);if(e.standTile=null,!o.lightOn&&o.phase!=="dismantling"&&!this.switchClaimValid(o)){o.switchClaim=e.id;let n=o.layout.spots.find(s=>s.kind==="switch");if(n){let s=[];return this.pushLeave(e,s),s.push({t:"go",tx:n.tx,ty:n.ty,fx:n.x,fy:n.y,dir:n.dir,run:e.mode==="wait"},{t:"until",cond:()=>o.phase==="ready",minMs:0,maxMs:6e3,dir:n.dir},{t:"switch",room:o.id,on:!0,phase:0},{t:"do",fn:()=>o.switchClaim===e.id&&(o.switchClaim=null)}),e.queue.push(...s),!0}}if(e.atSpot!==e.homeSpot)return this.planGoHome(e,t);if(e.arriving=!1,e.mode==="idle"&&!this.longIdle(e,t)&&(e.nextOutingAt||(e.nextOutingAt=t+Ze(e.rng,this.options().liveliness)),t>=e.nextOutingAt)){if(this.planOuting(e,t))return!0;e.nextOutingAt=t+Ze(e.rng,this.options().liveliness)}if(e.mode==="shell"&&(e.nextSocialAt||(e.nextSocialAt=t+Ze(e.rng,this.options().liveliness)*1.3),t>=e.nextSocialAt)){e.nextSocialAt=t+Ze(e.rng,this.options().liveliness)*1.3;let n=Z(e.info.seed);if(this.social.hasCompany(e,t)&&e.rng()<.5+n.sociability*.4&&this.social.tryInitiate(e,t,!0))return!0}return!1}pushLeave(e,t){e.atSpot&&t.push({t:"exit"})}planGoHome(e,t,o="none"){let n=this.spots.get(e.homeSpot);if(!n)return!1;let s=[];this.pushLeave(e,s);let a=Math.abs(n.tx-e.tx)+Math.abs(n.ty-e.ty),i=ns(a,e.mode)&&(!e.arriving||e.mode==="wait");return s.push({t:"go",tx:n.tx,ty:n.ty,run:i,held:o},{t:"enter",spot:n.id}),e.mode==="idle"&&s.push({t:"do",fn:()=>e.nextOutingAt=this.now+Ze(e.rng,this.options().liveliness)}),e.queue.push(...s),!0}planLobby(e,t){let o=this.lobbyTile(e);return e.queue.push({t:"go",tx:o.x,ty:o.y},{t:"until",cond:()=>!!t&&t.present,minMs:800,maxMs:4e3,dir:"down"}),!0}planOverflow(e,t){let n=e.standTile&&!e.atSpot&&e.tx===e.standTile.x&&e.ty===e.standTile.y&&this.overflowFree(e.tx,e.ty,e)?e.standTile:this.overflowTile(e,t);if(!n)return this.planLobby(e,t);e.standTile=n,e.arriving=!1;let s=[];this.pushLeave(e,s);let a=t.layout.rect,i=eo(n.x*16,n.y*16,(a.x+5)*16,(a.y+6)*16);if(n.x!==e.tx||n.y!==e.ty||e.atSpot){let c=Math.abs(n.x-e.tx)+Math.abs(n.y-e.ty);s.push({t:"go",tx:n.x,ty:n.y,dir:i,run:ns(c,e.mode)})}let l=e.mode==="wait"?"raise_hand":e.mode==="work"?"read":"stand",d=e.mode==="work"?"laptop":"none";return s.push({t:"until",cond:()=>this.hasFreeSeat(t,e),minMs:1500,maxMs:12e3,pose:l,held:d,dir:i}),e.queue.push(...s),!0}hasFreeSeat(e,t){return!!os(e.layout.spots,o=>this.spots.isFree(o,t.id),t.info.kind)}overflowFree(e,t,o,n=this.busyTiles(o.id)){let s=this.building.grid;if(s.get(e,t)!==1||n.has(t*s.w+e))return!1;for(let a of this.spots.all())if(a.tx===e&&a.ty===t)return!1;return!0}overflowTile(e,t){let o=this.building.grid,n=t.layout.rect,s=t.layout.door,a=this.busyTiles(e.id),i=null,l=-1/0;for(let d=n.y+2;d<=n.y+10;d++)for(let c=n.x+1;c<=n.x+14;c++){if(!this.overflowFree(c,d,e,a)||s&&Math.abs(c-(s.x+s.w/2-.5))<=1.5&&Math.abs(d-(s.y+s.h/2-.5))<=2)continue;let u=(b,v)=>o.get(c+b,d+v)===0,f=0;for(let[b,v]of[[1,0],[-1,0],[0,1],[0,-1]])a.has((d+v)*o.w+c+b)&&f++;let h=u(0,-1)||u(0,1)?2:u(1,0)||u(-1,0)?1:0,p=u(1,0)&&u(-1,0)||u(0,1)&&u(0,-1)?3:0,m=h-p-f*3-(Math.abs(c-e.tx)+Math.abs(d-e.ty))*.05+e.rng()*.8;m>l&&(l=m,i={x:c,y:d})}return i}lobbyTile(e){let o=this.building.core.find(n=>n.id===it).rect;for(let n=0;n<20;n++){let s=o.x+2+Math.floor(e.rng()*12),a=o.y+3+Math.floor(e.rng()*7);if(this.building.grid.get(s,a)===1)return{x:s,y:a}}return{x:o.x+6,y:o.y+9}}planDelegate(e,t){if(e.step||e.queue.length||e.atSpot!==e.homeSpot||!e.homeSpot)return;let n=this.rooms.get(e.roomId)?.layout.door,s=n?eo(e.x,e.y,(n.x+n.w/2)*16,(n.y+n.h/2)*16):"down",a=e.homeSpot;e.queue.push({t:"exit"},{t:"until",cond:()=>![...this.chars.values()].some(i=>i.info.parentId===e.id&&i.arriving),minMs:2600,maxMs:7500,pose:"talk",held:"none",dir:s},{t:"go",tx:e.tx,ty:e.ty},{t:"enter",spot:a}),e.setIcon("chat",2600,t)}planLeave(e,t){e.leaving=!0,e.arriving=!1,this.spots.releaseAll(e.id),e.homeSpot=null,e.tempSpots.length=0,e.gathering&&this.social.leave(e,t);let o=[];this.pushLeave(e,o);let n=this.rooms.get(e.roomId);if(n&&n.present&&n.lightOn&&!this.switchClaimValid(n)&&vn(n.id,e.id,this.chars.values())){let i=n.layout.spots.find(l=>l.kind==="switch");i&&(n.switchClaim=e.id,o.push({t:"go",tx:i.tx,ty:i.ty,fx:i.x,fy:i.y,dir:i.dir},{t:"until",cond:()=>this.physicallyInside(n,e.id)===0,minMs:250,maxMs:9e3,dir:i.dir},{t:"switch",room:n.id,on:!1,phase:0,onlyIfLast:!0},{t:"do",fn:()=>n.switchClaim===e.id&&(n.switchClaim=null)}))}let s=this.pickElevator(e),a=this.spots.get(s.spotId);return o.push({t:"go",tx:a.tx,ty:a.ty,fx:a.tx*16+ze+(a.x-(a.tx*16+ze))*.5,fy:a.ty*16+Xe-2,dir:"up"}),o.push({t:"elevIn",elev:s.index,phase:0},{t:"remove"}),e.queue.push(...o),!0}planDeliver(e,t){let o=e.info.parentId?this.chars.get(e.info.parentId):void 0;if(!o||o.leaving||o.gone)return e.delivered=!0,e.mode="leave",this.planLeave(e,t);let n=this.besideTile(o,e),s=[];this.pushLeave(e,s);let a=e.rng()<.5?"papers":"box",i=e.info.title??g("resultado");return s.push({t:"go",tx:n.x,ty:n.y,held:a},{t:"do",fn:()=>{e.dir=eo(e.x,e.y,o.x,o.y),e.showBubble("\u{1F4E6}",g("Entregando: {0}",[i]),3e3,this.now),e.setIcon("box",2800,this.now),o.setIcon(o.rng()<.5?"heart":"check",2800,this.now)}},{t:"act",pose:"talk",held:a,ms:2700},{t:"do",fn:()=>{e.delivered=!0,e.mode="leave",this.social.delivered(e,this.now)}}),e.queue.push(...s),!0}besideTile(e,t){let o=this.building.grid,n=this.busyTiles(t.id,e.id),s=null,a=1/0;for(let[i,l]of[[-1,0],[1,0],[0,1],[0,-1],[-1,1],[1,1],[-1,-1],[1,-1]]){let d=e.tx+i,c=e.ty+l,u=o.get(d,c);if(u===0)continue;let f=Math.abs(d-t.tx)+Math.abs(c-t.ty)+(u===2?20:0)+(n.has(c*o.w+d)?40:0)+(i&&l?3:0);f<a&&(a=f,s={x:d,y:c})}return s??o.nearestWalkable(e.tx,e.ty)??{x:e.tx,y:e.ty}}busyTiles(e,t){let o=this.building.grid.w,n=new Set;for(let s of this.chars.values()){if(s.gone||s.id===e||s.id===t)continue;n.add(s.ty*o+s.tx);let a=s.step?.t==="go"?s.step:s.queue.find(i=>i.t==="go");a&&n.add(a.ty*o+a.tx),s.standTile&&n.add(s.standTile.y*o+s.standTile.x)}return n}randomFree(e,t){let o=[];for(let n of e)for(let s of this.spots.ofKind(n))this.spots.isFree(s.id,t.id)&&o.push(s);return o.length?o[Math.floor(t.rng()*o.length)]:null}planOuting(e,t){let o={tx:e.tx,ty:e.ty},n=e.rng,s=Z(e.info.seed);if(this.social.hasCompany(e,t)&&n()<.45+s.sociability*.4&&this.social.tryInitiate(e,t,!1))return!0;let a={coffee:!!this.spots.findFree("coffee",{by:e.id}),water:!!this.spots.findFree("water",{by:e.id}),bathroom:!!this.spots.findFree("stall",{by:e.id}),lounge:Dc.some(f=>!!this.spots.findFree(f,{by:e.id})),pingpong:!1,talk:!1,window:!!this.spots.findFree("window",{by:e.id}),shelf:!!this.spots.findFree("shelf",{by:e.id}),arcade:!!this.spots.findFree("arcade",{by:e.id}),snack:!!this.spots.findFree("snack",{by:e.id}),stretch:!0,mirror:!!this.social.plan("mirror",1,e),phone:!!this.randomFree(Fc,e)},i=ud(n,a,oc(s));if(!i)return!1;let l=[],d=(f,h="none")=>{l.push({t:"go",tx:f.tx,ty:f.ty,fx:f.x,fy:f.y,dir:f.dir,held:h})},c=f=>l.push({t:"do",fn:()=>this.spots.release(f.id,e.id)}),u="none";switch(i){case"coffee":{let f=this.spots.findFree("coffee",{near:o,by:e.id,rng:n});if(!this.reserveTemp(e,f))return!1;if(this.pushLeave(e,l),d(f),l.push({t:"act",pose:"use",ms:1900,machine:f.furnitureId,icon:"coffee"},{t:"act",pose:"drink",held:"coffee",ms:2600}),c(f),u="coffee",n()<.45){let h=this.spots.findFree("cafe_seat",{by:e.id,rng:n,near:{tx:f.tx,ty:f.ty}});h&&this.reserveTemp(e,h)&&(l.push({t:"go",tx:h.tx,ty:h.ty,held:"coffee"},{t:"enter",spot:h.id},{t:"act",pose:"sit",held:"coffee",ms:tt(n,6e3,15e3)},{t:"exit"}),c(h))}break}case"water":{let f=this.spots.findFree("water",{near:o,by:e.id,rng:n});if(!this.reserveTemp(e,f))return!1;this.pushLeave(e,l),d(f),l.push({t:"act",pose:"use",ms:1e3},{t:"act",pose:"drink",held:"water",ms:2500}),c(f),u=n()<.4?"water":"none";break}case"bathroom":{let f=this.spots.findFree("stall",{by:e.id,rng:n});if(!this.reserveTemp(e,f))return!1;this.pushLeave(e,l),l.push({t:"go",tx:f.tx,ty:f.ty},{t:"stall",spot:f.id,ms:tt(n,5e3,12e3),phase:0}),c(f);let h=this.spots.findFree("sink",{near:{tx:f.tx,ty:f.ty},by:e.id});h&&this.reserveTemp(e,h)&&(d(h),l.push({t:"act",pose:"use",ms:2200}),c(h));break}case"lounge":{let f=this.randomFree(Dc,e);if(!f||!this.reserveTemp(e,f))return!1;this.pushLeave(e,l),l.push({t:"go",tx:f.tx,ty:f.ty},{t:"enter",spot:f.id}),n()<(q(s,"sonecas")?.7:.25)?l.push({t:"act",pose:"sit",ms:tt(n,3e3,6e3)},{t:"act",pose:"sleep",ms:tt(n,8e3,16e3),icon:"zzz"}):l.push({t:"act",pose:"sit",ms:tt(n,9e3,22e3),icon:n()<.3?"music":void 0}),l.push({t:"exit"}),c(f);break}case"pingpong":case"talk":return this.social.tryInitiate(e,t,!1);case"mirror":return this.social.startSolo("mirror",e,t);case"phone":{let f=this.randomFree(Fc,e);if(!f||!this.reserveTemp(e,f))return!1;this.pushLeave(e,l),l.push({t:"go",tx:f.tx,ty:f.ty},{t:"enter",spot:f.id},{t:"act",pose:"read",held:"phone",ms:tt(n,8e3,18e3)},{t:"exit"}),c(f);break}case"window":{let f=n()<.35?this.spots.findFree("whiteboard",{by:e.id,filter:p=>p.areaId===e.roomId}):null,h=f??this.spots.findFree("window",{by:e.id,rng:n});if(!h||!this.reserveTemp(e,h))return!1;this.pushLeave(e,l),d(h),l.push({t:"act",pose:f?"read":"stand",held:f?"papers":"none",ms:tt(n,5e3,1e4),icon:n()<.3?"idea":void 0}),c(h);break}case"shelf":{let f=this.spots.findFree("shelf",{by:e.id,rng:n});if(!this.reserveTemp(e,f))return!1;this.pushLeave(e,l),d(f),l.push({t:"act",pose:"read",held:"book",ms:tt(n,5e3,9e3)}),c(f);break}case"arcade":{let f=this.spots.findFree("arcade",{by:e.id,rng:n});if(!this.reserveTemp(e,f))return!1;this.pushLeave(e,l),d(f),l.push({t:"act",pose:"use",ms:tt(n,6e3,12e3),icon:n()<.4?"star":void 0}),c(f);break}case"snack":{let f=this.spots.findFree(n()<.6?"snack":"fridge",{by:e.id,rng:n})??this.spots.findFree("snack",{by:e.id,rng:n});if(!f||!this.reserveTemp(e,f))return!1;this.pushLeave(e,l),d(f),l.push({t:"act",pose:"use",ms:1600},{t:"act",pose:"stand",ms:900}),c(f);break}case"stretch":{let f=e.homeSpot;return f?(l.push({t:"exit"},{t:"act",pose:"stretch",ms:2600},{t:"enter",spot:f}),l.push({t:"do",fn:()=>e.nextOutingAt=this.now+Ze(e.rng,this.options().liveliness)}),e.queue.push(...l),!0):!1}}return e.queue.push(...l),this.pushHome(e,u),!0}pushHome(e,t){let o=this.spots.get(e.homeSpot);e.queue.push({t:"do",fn:()=>this.releaseTemp(e)}),o&&(e.queue.push({t:"go",tx:o.tx,ty:o.ty,held:t},{t:"enter",spot:o.id}),e.queue.push({t:"do",fn:()=>e.nextOutingAt=this.now+Ze(e.rng,this.options().liveliness)}))}restPose(e,t){let o=e.atSpot?this.spots.get(e.atSpot):void 0,n=!!o&&e.atSpot===e.homeSpot;if(!o){e.mode==="wait"?e.setPose("raise_hand"):e.mode==="work"&&e.standTile?e.setPose("read","laptop"):e.setPose("stand");return}if(o.kind==="stand"){e.dir=o.dir,e.mode==="work"?e.setPose("read","laptop"):e.mode==="wait"?e.setPose("raise_hand"):e.setPose("stand");return}if(!o.seated){e.setPose("stand");return}e.dir=o.dir;let s=o.kind==="stool"||o.kind==="nook";n&&e.mode==="work"?e.setPose("type",s?"laptop":"none"):n&&e.mode==="wait"?e.setPose("raise_hand"):n&&e.mode==="shell"?this.shellPose(e,o,t):e.mode==="idle"&&this.longIdle(e,t)?e.setPose("sleep"):e.setPose("sit")}shellPose(e,t,o){if(this.visit){e.setPose("wait");return}let n=o-e.shellSince;switch(e.shellStage??sn(n)){case"popcorn":e.setPose("wait","popcorn");return;case"restless":{e.dir=Pl(Tl(n,e.info.seed),t.dir),e.setPose("wait");return}case"cobweb":{Il(n,e.info.seed)>=0?(o>e.chatUntil&&(e.chatEmoji="\u{1F971}",e.chatUntil=o+1300),e.setPose("sleep")):e.setPose("wait");return}case"nap":e.setPose("sleep");return}}longIdle(e,t){return!this.visit&&ts(e.info.status,e.info.statusSince,t)}*people(){yield*this.chars.values(),this.visitor&&!this.visitor.gone&&(yield this.visitor)}person(e){return this.chars.get(e)??(this.visitor?.id===e?this.visitor:void 0)}setVisitor(e,t){let o=this.visitor;if(o)for(let l of this.elevators)l.release(o.id,t);if(this.visitor=null,this.visitorIntent={...to},!e)return null;let n;try{n={...this.art.appearanceFromSeed(e.seed,{look:e.look,sub:!1,parts:e.parts}),lanyard:Ec}}catch{return null}let s=new Co(e,n),a=this.elevators[0],i=a?this.spots.get(a.spotId):void 0;return!a||!i?null:(s.placeAtTile(i.tx,i.ty),s.x=i.x,s.y=i.y-6,s.dir="down",s.alpha=0,s.inside=!0,s.arriving=!0,s.hiddenUntil=a.reserveAppear(t),s.queue.push({t:"elevOut",elev:a.index,phase:0}),this.visitor=s,s)}get visitorBusy(){let e=this.visitor;return!e||e.gone?!0:e.leaving||[e.step,...e.queue].some(t=>t?.t==="elevOut"||t?.t==="elevIn")}visitorWalkTo(e,t,o=!1){let n=this.visitor;return!n||this.visitorBusy?!1:(n.queue.length=0,n.step=null,n.queue.push({t:"go",tx:e,ty:t,run:o}),!0)}visitorElevator(){let e=this.visitor;if(!e||this.visitorBusy)return null;let t=Eo(e.x,e.y);for(let o of this.elevators){let n=this.spots.get(o.spotId);if(n&&Math.hypot(n.tx-t.x,n.ty-t.y)<=Lc)return o}return null}visitorExit(e){let t=this.visitor;if(!t||this.visitorBusy)return!1;let o=Eo(t.x,t.y),n=null;for(let s of this.elevators){let a=this.spots.get(s.spotId);if(!a)continue;let i=Math.hypot(a.tx-o.x,a.ty-o.y);(!n||i<n.d)&&(n={e:s,d:i,tx:a.tx,ty:a.ty})}return n?(t.queue.length=0,t.step=null,t.leaving=!0,this.visitorIntent={...to},t.queue.push({t:"go",tx:n.tx,ty:n.ty},{t:"elevIn",elev:n.e.index,phase:0},{t:"do",fn:e}),!0):!1}applyVisitLight(e,t=!1){if(!this.visit||this.visitLight==="live")return;let o=t?e-1e4:e;for(let n of this.rooms.values())!n.present||n.ghost||(this.visitLight==="away"?n.lightOn&&this.occupants(n)===0&&!this.switchClaimValid(n)&&n.setLight(!1,o):!n.lightOn&&n.phase==="ready"&&n.setLight(!0,o))}runVisitor(e,t,o){e.animT+=t*1e3,e.icon&&o>=e.iconUntil&&(e.icon=null);let n=this.visitorIntent;if(!this.visitorBusy&&(n.dx||n.dy)){e.queue.length=0,e.step=null;let a=Bc(this.building.grid,{x:e.x,y:e.y,dir:e.dir},n,(n.run?Br:Ct)*t);e.x=a.x,e.y=a.y,e.dir=a.dir;let i=Eo(e.x,e.y);e.tx=i.x,e.ty=i.y,e.setPose(a.moved?n.run?"run":"walk":"stand");return}if(e.step||(e.step=e.queue.shift()??null,e.stepT=0,e.stepStarted=!1),e.step){let a=this.runStep(e,e.step,t,o);e.stepT+=t*1e3,a&&(e.step=null),e.arriving&&!e.step&&!e.queue.length&&(e.arriving=!1);return}e.setPose("stand")}fastForward(e){this.now=e;for(let o of this.rooms.values())o.phase==="building"&&o.setPhase("ready",e-1e4),o.phase==="dismantling"&&o.setPhase("gone",e),o.lightAt=e-1e4;this.updateRooms(e);for(let o of this.elevators)o.reset();this.machineUntil.clear(),this.social.reset(e);for(let o of[...this.chars.values()]){for(let n=0;n<60&&!o.gone&&(o.step||(o.step=o.queue.shift()??null),!!o.step);n++)this.finishStep(o,o.step,e),o.step=null;if(o.gathering=null,o.leaving&&!o.gone&&(o.gone=!0),o.gone){this.spots.releaseAll(o.id),this.chars.delete(o.id);continue}if(o.alpha=1,o.inside=!1,o.arriving=!1,o.hiddenUntil=0,o.stepT=0,o.mode==="work"||o.mode==="wait"||o.mode==="idle"||o.mode==="shell"){o.reactUntil=0,this.assignHome(o);let n=this.spots.get(o.homeSpot);n?(this.snapTo(o,n),o.standTile=null):(o.atSpot=null,o.seated=!1,o.sortY=null,this.placeOverflow(o)),this.releaseTemp(o),o.nextOutingAt=e+Ze(o.rng,this.options().liveliness)}}for(let o of this.rooms.values())o.present&&this.occupants(o)>0&&o.setLight(!0,e-1e4),o.switchClaim=null;this.stallBusy.clear();let t=this.visitor;if(t){for(let o=0;o<10&&(t.step||(t.step=t.queue.shift()??null),!!t.step);o++){let n=t.step;t.step=null,n.t==="elevIn"?(t.inside=!0,t.alpha=0):this.finishStep(t,n,e)}t.leaving||(t.alpha=1,t.inside=!1,t.arriving=!1,t.hiddenUntil=0,t.setPose("stand"))}this.visit&&this.applyVisitLight(e)}finishStep(e,t,o){switch(t.t){case"go":e.placeAtTile(t.tx,t.ty),t.fx!==void 0&&t.fy!==void 0&&(e.x=t.fx,e.y=t.fy),t.dir&&(e.dir=t.dir);break;case"enter":{let n=this.spots.get(t.spot);n&&this.snapTo(e,n);break}case"exit":if(e.atSpot){let n=this.spots.get(e.atSpot);n&&e.placeAtTile(n.tx,n.ty)}e.atSpot=null,e.seated=!1,e.sortY=null;break;case"switch":{let n=this.rooms.get(t.room);n&&(!t.onlyIfLast||vn(n.id,e.id,this.chars.values()))&&n.setLight(t.on,o-1e4);break}case"stall":{let n=this.spots.get(t.spot);n&&e.placeAtTile(n.tx,n.ty);break}case"elevOut":{let n=this.elevators[t.elev]??this.elevators[0],s=this.spots.get(n.spotId);s&&e.placeAtTile(s.tx,s.ty);break}case"do":t.fn();break;case"remove":case"elevIn":e.gone=!0;break;default:break}}};var Oo=class{constructor(e,t,o=Math.random){this.sim=e;this.camera=t;this.rng=o}sim;camera;rng;doors=[];keysAt=0;nextKeysAt=0;nextArcadeAt=0;rally=new Map;update(e,t){let o=this.camera.screenToWorld(0,0),n=this.camera.screenToWorld(this.camera.viewW,this.camera.viewH),s={x0:o.x,y0:o.y,x1:n.x,y1:n.y},a=Math.max(.45,Math.min(1,.25+this.camera.zoom*.25));this.elevators(s,t),this.keys(e,s,a,t),this.social(e,s,a,t)}pan(e,t){let o=Math.max(1,(t.x1-t.x0)/2);return Math.max(-.7,Math.min(.7,(e-(t.x0+t.x1)/2)/o*.7))}inView(e,t,o,n=16){return e>o.x0-n&&e<o.x1+n&&t>o.y0-n&&t<o.y1+n}elevators(e,t){this.sim.elevators.forEach((o,n)=>{let s=this.doors[n];if(this.doors[n]=o.door,s===void 0||s>.01||o.door<=.01)return;let a=this.sim.spots.get(o.spotId);a&&t({kind:"elevator",gain:this.inView(a.x,a.y,e,24)?1:.5,pan:this.pan(a.x,e)})})}keys(e,t,o,n){if(e-this.keysAt<160)return;this.keysAt=e;let s=0,a=0;for(let i of this.sim.chars.values())!ym(i)||!this.inView(i.x,i.y,t)||(s++,a+=i.x);!s||e<this.nextKeysAt||this.rng()>Math.min(.8,.3+.12*s)||(this.nextKeysAt=e+(700+this.rng()*1500)/Math.sqrt(Math.min(s,6)),n({kind:"keys",gain:o*Math.min(1,.6+.1*s),pan:this.pan(a/s,t),count:2+Math.floor(this.rng()*5)}))}social(e,t,o,n){let s=new Set;for(let a of this.sim.social.gatherings){if(a.phase!=="run"||a.kind!=="pingpong"&&a.kind!=="arcade")continue;let i=0,l=0,d=0;for(let c of a.members){if(c.role!=="player"||c.left)continue;let u=this.sim.chars.get(c.id);u&&(i+=u.x,l+=u.y,d++)}if(d&&(i/=d,l/=d,!!this.inView(i,l,t,24)))if(a.kind==="pingpong"){s.add(a.id);let c=Math.floor((e-a.startAt)%(1100*2)/(1100/2)),u=this.rally.get(a.id);this.rally.set(a.id,c),u!==void 0&&u!==c&&n({kind:c%2===0?"pingpong":"table",gain:o,pan:this.pan(i,t)})}else e>=this.nextArcadeAt&&(this.nextArcadeAt=e+500+this.rng()*900,n({kind:"arcade",gain:o*.8,pan:this.pan(i,t)}))}for(let a of this.rally.keys())s.has(a)||this.rally.delete(a)}};function ym(r){return r.mode==="work"&&r.seated&&r.pose==="type"&&!r.leaving&&!r.inside&&r.alpha>.5}var $n=Pr;function Wc(r,e,t={}){let o={...Zi},n=!!t.visit,s=new tn,a=new Lo($n,()=>o,void 0,{visit:n}),i=new So(r,$n,a,s),l=new vo(i.ctx,a,i,s),d=null,c=null,u=0,f=new Set,h=new Set,p=new Set,m=new Set,b=new Set,v=new Oo(a,s),k=null,w=null,x=null,A=0,C=0,S=0,I=!1,O=0,E=!1,z=!1,V=-1,ie=new AbortController,H=()=>{let R=Math.max(1,Math.min(3,window.devicePixelRatio||1)),L=r.clientWidth||window.innerWidth,B=r.clientHeight||window.innerHeight,Q=Math.floor(L*R),ee=Math.floor(B*R);(r.width!==Q||r.height!==ee)&&(r.width=Q,r.height=ee),s.setView(L,B,R),N()},X=()=>({x:0,y:0,w:a.building.cols*U*16,h:ue*16}),N=()=>{let R=X();s.bounds={x:R.x-112,y:R.y-96,w:R.w+224,h:R.h+288};let L=s.fitZoom(R,16);s.minZoom=Math.min(1,Math.max(.25,L)),s.clamp()},Y=()=>{let R=al(X(),s.viewW,s.viewH,s.insets),L=Math.max(s.minZoom,R.zoom),B=s.snapZoom(L,"down"),Q=B>=L*.82?B:L,ee=Math.min(Q,4),le=s.centerFor(R.cx,R.cy,ee);return{x:le.x,y:le.y-R.dy/ee,zoom:ee}},pe=(R=!0)=>{s.follow=null;let L=Y();R?s.animateTo(L.x,L.y,L.zoom,Date.now(),420):(s.stop(),s.x=L.x,s.y=L.y,s.zoom=L.zoom,s.clamp())},oo=()=>f.forEach(R=>R(k)),Bo=(R,L)=>R===L||!!R&&!!L&&R.type===L.type&&R.id===L.id,ot=(R,L=!1)=>{let B=Bo(R,k);k=R,o.followSelected&&(s.follow=R?.type==="agent"?R.id:null),L&&R&&(R.type==="agent"?Kn(R.id,{follow:o.followSelected}):qn(R.id)),B||oo()},Kn=(R,L={})=>{let B=a.person(R);if(!B)return;E=!0;let Q=Math.max(s.zoom,s.snapZoom(3)),ee=s.centerFor(B.x,B.y-12,Q);s.animateTo(ee.x,ee.y,Q,Date.now(),420),s.follow=L.follow?R:null},qn=R=>{let L=a.rooms.get(R);if(!L)return;E=!0,s.follow=null;let B=L.layout.rect,Q={x:B.x*16,y:B.y*16-8,w:B.w*16,h:B.h*16+16},ee=s.fitZoom(Q,40),le=Math.min(4,Math.max(s.minZoom,s.snapZoom(ee,"down"))),Pe=s.centerFor(Q.x+Q.w/2,Q.y+Q.h/2,le);s.animateTo(Pe.x,Pe.y,le,Date.now(),420)},Ps=(R,L=s.viewW/2,B=s.viewH/2)=>{E=!0,s.zoomAt(s.stepZoom(R),L,B,Date.now(),!0)},Un=(R,L)=>{let B=s.screenToWorld(R,L),Q=null,ee=-1/0,le=Math.max(1,3/s.zoom);for(let[_e,me]of i.heads)!me.visible||_e===xt||B.x<me.bx-le||B.x>me.bx+me.bw+le||B.y<me.by-le||B.y>me.by+me.bh+le||me.depth>ee&&(ee=me.depth,Q=_e);if(Q)return{type:"agent",id:Q};let Pe=Math.floor(B.x/16),Fe=Math.floor(B.y/16);for(let _e of a.rooms.values())if(_e.present&&!_e.ghost&&Je(_e.layout.rect,Pe,Fe))return{type:"room",id:_e.id};return null},Do=R=>{R!==w&&(w=R,r.style.cursor=R?"pointer":"grab",h.forEach(L=>L(R)))},zc=(R,L)=>{if(R?.type==="agent")return ot(R);ot(null);let B=s.screenToWorld(L.x,L.y);a.visitorWalkTo(Math.floor(B.x/16),Math.floor(B.y/16))&&Yn()},Yn=()=>{a.visitor&&(E=!0,s.follow=xt)},Nc=Wl(r,s,{pick:Un,click:(R,L)=>n?zc(R,L):ot(R),doubleClick:R=>{R?.type==="agent"?(ot(R),Kn(R.id,{follow:!0})):R?.type==="room"&&qn(R.id)},hover:(R,L,B)=>{x=B?{x:R,y:L}:null,B||Do(null)},interact:()=>{E=!0,s.follow=null,s.stop()},overview:()=>pe(!0),zoomStep:Ps,active:()=>!I,keys:()=>!n&&document.activeElement===r}),_s=()=>{let R=e.snapshot;if(R)try{c?a.applySnapshot(zl(R,u-R.serverTime),u):a.applySnapshot(R,Date.now())}catch(L){console.error("[mundo] snapshot inv\xE1lido ignorado",L)}},jc=e.on("snapshot",_s);e.snapshot&&_s(),el(ie.signal).then(R=>{R&&(d=R,i.setAssets(R))}),document.fonts&&document.fonts.addEventListener?.("loadingdone",()=>l.resetCaches(),{signal:ie.signal});let Xn=R=>{A=requestAnimationFrame(Xn);let L=Date.now(),B=C?Math.min(.1,Math.max(0,(R-C)/1e3)):1/60;C=R;let Q=c?Math.max(0,c.scale()):1,ee=B*Q;c&&(u+=ee*1e3);let le=c?u:L;try{let Pe=Math.max(1,Math.min(3,window.devicePixelRatio||1));(r.clientWidth!==s.viewW||r.clientHeight!==s.viewH||Pe!==s.dpr)&&H(),a.update(ee,le);let Fe=a.social.events;if(Fe.length){if(!c)for(let me of Fe)for(let Jn of p)Jn(me);Fe.length=0}i.sync(Ji(o.theme,new Date)),a.building.cols!==V&&(V=a.building.cols,N(),!z&&a.initialized?(pe(!1),z=!0):E||pe(!0)),n&&a.visitor&&(a.visitorIntent.dx||a.visitorIntent.dy)&&s.follow!==xt&&Yn();let _e=s.follow?a.person(s.follow):void 0;if(s.follow&&!_e&&(s.follow=null),s.update(L,_e?s.centerFor(_e.x,_e.y-12,s.zoom):null,B),i.frame(le,ee,o,{agent:k?.type==="agent"?k.id:null,room:k?.type==="room"?k.id:null,hover:w}),l.draw(le,o,{agent:k?.type==="agent"?k.id:null,room:k?.type==="room"?k.id:null,hover:w}),i.pruneHeads(),m.size&&!c&&v.update(le,me=>m.forEach(Jn=>Jn(me))),x){let me=Un(x.x,x.y);Do(me?.type==="agent"?me.id:null)}k?.type==="agent"&&!a.chars.has(k.id)&&ot(null),k?.type==="room"&&!a.rooms.has(k.id)&&ot(null)}catch(Pe){console.error("[mundo] erro no frame",Pe)}},Es=()=>{if(!I){if(document.hidden){S=Date.now();return}C=0,S&&Date.now()-S>5e3&&a.fastForward(c?u:Date.now()),S=0}},Ls=R=>{if(!b.size)return;let L=r.getBoundingClientRect(),B=R.clientX-L.left,Q=R.clientY-L.top,ee=Un(B,Q),le=s.screenToWorld(B,Q),Pe=ee?.type==="room"?ee.id:ee?.type==="agent"?a.chars.get(ee.id)?.roomId??null:[...a.rooms.values()].find(Fe=>Fe.present&&!Fe.ghost&&Je(Fe.layout.rect,Math.floor(le.x/16),Math.floor(le.y/16)))?.id??null;!Pe||!a.rooms.has(Pe)||(R.preventDefault(),b.forEach(Fe=>Fe(Pe,{x:R.clientX,y:R.clientY})))};r.addEventListener("contextmenu",Ls),window.addEventListener("resize",H),document.addEventListener("visibilitychange",Es),H(),A=requestAnimationFrame(Xn);let Os=()=>E=!0,Bs=$r(a,i,s,Os),Gc=()=>{if(a.social.wallets.save(Date.now()),a=new Lo($n,()=>o,c?null:void 0,{visit:n}),i=new So(r,$n,a,s),d&&i.setAssets(d),c){let R=c;i.clock=()=>R.clock()}l=new vo(i.ctx,a,i,s),Bs=$r(a,i,s,Os),v=new Oo(a,s),V=-1,Do(null)};return{select:(R,L)=>ot(R,!!L?.focus),getSelection:()=>k,onSelect:R=>(f.add(R),()=>{f.delete(R)}),onHover:R=>(h.add(R),()=>{h.delete(R)}),focusAgent:Kn,focusRoom:qn,overview:()=>{E=!1,pe(!0)},zoomBy:R=>{if(!Number.isFinite(R)||R<=0||R===1)return;let L=s.snapZoom(s.zoom*R,R>1?"up":"down");Math.abs(L-s.zoom)<.001?Ps(R>1?1:-1):(E=!0,s.zoomAt(L,s.viewW/2,s.viewH/2,Date.now(),!0))},getOptions:()=>({...o}),setOptions:R=>{o={...o,...R},R.followSelected!==void 0&&(s.follow=R.followSelected&&k?.type==="agent"?k.id:null)},setViewInsets:R=>{let L=(Q,ee)=>typeof Q=="number"&&Number.isFinite(Q)?Math.max(0,Q):ee,B=s.insets;s.insets={top:L(R.top,B.top),right:L(R.right,B.right),bottom:L(R.bottom,B.bottom),left:L(R.left,B.left)},N(),!E&&z&&pe(!0)},screenPositionOf:R=>{let L=i.heads.get(R);if(!L||!L.visible)return null;let B=s.worldToScreen(L.x,L.y-2);return B.x<0||B.y<0||B.x>s.viewW||B.y>s.viewH?null:B},social:R=>a.social.info(R),onRoomContextMenu:R=>(b.add(R),()=>{b.delete(R)}),onSocialEvent:R=>(p.add(R),()=>{p.delete(R)}),setPlayback:R=>{c=R,u=R?R.clock():0,Gc()},onSound:R=>(m.add(R),()=>{m.delete(R)}),setSuspended:R=>{if(R!==I){if(I=R,R){cancelAnimationFrame(A),O=Date.now(),Do(null),x=null;return}C=0,O&&Date.now()-O>5e3&&a.fastForward(c?u:Date.now()),O=0,S=0,A=requestAnimationFrame(Xn)}},destroy:()=>{cancelAnimationFrame(A),ie.abort(),jc(),Nc(),window.removeEventListener("resize",H),r.removeEventListener("contextmenu",Ls),document.removeEventListener("visibilitychange",Es),f.clear(),h.clear(),p.clear(),m.clear()},get debug(){return Bs},visit:{setVisitor:R=>{n&&a.setVisitor(R?Oc(R,Date.now()):null,Date.now())},setIntent:R=>{a.visitorIntent=n?{...R}:{...to}},setLight:R=>{!n||a.visitLight===R||(a.visitLight=R,a.applyVisitLight(Date.now()))},atExit:()=>n&&!!a.visitorElevator(),exit:R=>!n||!a.visitorExit(R)?!1:(Yn(),!0),visitorScreen:()=>{let R=i.heads.get(xt);if(!R||!R.visible)return null;let L=s.worldToScreen(R.x,R.y-2);return L.x<0||L.y<0||L.x>s.viewW||L.y>s.viewH?null:L},boardScreen:()=>{let R=n?i.paintingRect(it):null;if(!R)return null;let L=s.worldToScreen(R.x,R.y),B=s.worldToScreen(R.x+R.w,R.y+R.h);return B.x<0||B.y<0||L.x>s.viewW||L.y>s.viewH?null:{x:L.x,y:L.y,w:B.x-L.x,h:B.y-L.y}}}}}function vm(r,e={}){let t=new Set,o={snapshot:null,on(a,i){return t.add(i),()=>{t.delete(i)}}},n=Wc(r,o),s=n.onSelect(a=>{!a||a.type!=="agent"||(e.onAgent&&e.onAgent(a.id),n.select(null))});return{push(a){o.snapshot=a,t.forEach(i=>i())},zoomBy(a){n.zoomBy(a)},overview(){n.overview()},suspend(a){n.setSuspended&&n.setSuspended(a)},destroy(){s(),n.destroy()}}}var D2={mount:vm};
return D2
}
// <<< habblaud-engine
