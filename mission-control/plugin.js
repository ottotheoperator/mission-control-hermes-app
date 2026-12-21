// page-version: 1.13.1 (raise with every change, or the app offers no update)
// desktop/plugin.js - the console's native pages in the Hermes app: "Waiting for you", "Home" and "Your squad".
//
// READ ONLY, with one narrow exception. "Waiting for you" draws the console's My Tickets (the tickets and stuck missions that wait on you) and Home
// the console's Home (greeting, what needs you, today's schedule, recent activity, the brief), from the console's own GET routes. Approvals, access,
// actions, proposals, Discard, Park, Nudge and every other write are never done here: each is one button that opens Mission Control, which holds the
// passkey rule. The exception (M578) is a FACT question, or one option of a lettered decision (its code, such as A1): the page shows the exact text
// or code, waits 8 seconds with an Undo, and sends it to the console's ordinary answer door with the owner's normal sign-in (the block marked
// "answer-from-app" below holds every write this file can make). The console decides; this file never retries a send.
//
// Data: the console's own GET routes through ctx.rest. Server and agent text (a briefing too) is only ever a React child; no innerHTML, no eval, no
// fetch, no import beyond the two the loader allows. "Discuss with" starts a chat draft in the app and never sends it.

// A namespace import: an older app missing an export gives `undefined`, where a named import would fail the whole load.
import * as SDK from '@hermes/plugin-sdk'
import { createElement as h, useEffect, useState } from 'react'

// The installer renames this id in the copy.
const ID = 'mission-control'
const { ROUTES_AREA, SIDEBAR_NAV_AREA, SIDEBAR_NAV_PREFS_AREA, STATUSBAR_AREAS, THEMES_AREA, gatewayActivationEpoch, host, queryClient, useQuery, useValue } = SDK
const TAG = ID.split('-').slice(2).join('-') // the id is two words, then whatever the installer added
const PAGE_VERSION = '1.13.1' // the first line's number, shown at the foot of Home
const PATH = `/${ID}-waiting`
const SQUAD_PATH = `/${ID}-squad`
const HOME_PATH = `/${ID}-home`
const TICKET_PATH = `/${ID}-ticket`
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
    'Open in Mission Control': 'Openen in Mission Control'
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
    'Open in Mission Control': 'Ouvrir dans Mission Control'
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
const useTickets = () => {
  const scope = useScope()

  useEffect(poll, [])

  return useQuery({ queryKey: [ID, 'tickets', scope], queryFn: () => tix([ID, 'tickets', scope]), staleTime: 60000, refetchOnWindowFocus: false, retry: 0 })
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
function Face({ who, name, src }) {
  const tone = toneOf(who)

  return h('span', { 'aria-hidden': 'true', style: { position: 'relative', flex: 'none', width: '2.4rem', height: '2.4rem', borderRadius: '50%', overflow: 'hidden', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, color: PRIMARY, background: tint(tone, 22) } },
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

      attempt(() => ctx.register({ id: 'squad-page', area: ROUTES_AREA, title: STRINGS[browserLang()].squadTitle + SUFFIX, data: { path: SQUAD_PATH }, render: () => h(SquadPage, null) }))

      if (STATUSBAR_AREAS && STATUSBAR_AREAS.right) {
        attempt(() => ctx.register({ id: 'waiting', area: STATUSBAR_AREAS.right, order: 120, render: () => h(Bar, null) }))
      }
    }

    // Label and theme name are plain data: written at load, again once the console's language is read.
    let drop = null
    let dropSquad = null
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
        if (!dropOrder) dropOrder = attempt(() => ctx.register({ id: 'order', area: SIDEBAR_NAV_PREFS_AREA, order: 1000, data: { order: [...HOME_FIRST, `${ID}:nav`, `${ID}:squad-nav`] } }))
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
      if (dropHome) dropHome()
      if (dropTheme) dropTheme()
      drop = dropSquad = dropHome = dropTheme = null

      try {
        if (style) style.textContent = paperCss({ home: STRINGS[lang].homeTitle + SUFFIX, waiting: STRINGS[lang].title + SUFFIX, squad: STRINGS[lang].squadTitle + SUFFIX })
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
