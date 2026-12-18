// page-version: 1.5.0 (raise with every change, or the app offers no update)
// desktop/plugin.js - the console's first native page in the Hermes app: "Waiting for you".
//
// READ ONLY, with one narrow exception. It lists the tickets that wait on you (M558) and the agents that have an approval or a question open
// in a conversation this console started. Approvals, decisions, access and actions are never answered here: they go through the console,
// which holds the passkey rule. The exception (M574) is a FACT question, and only while the owner has unlocked "Answer from the Hermes app" in
// the console's own settings: the page then shows the exact text, waits 8 seconds with an Undo, and sends it to the console's one door for that
// (the block marked "answer-from-app" below holds every write this file can make). The console decides; this file never retries a send.
//
// Data: the console's own GET routes through ctx.rest and Hermes' `session.active_list` through host.request. Server and agent text is only
// ever a React child; no innerHTML, no eval, no fetch, no import beyond the two the loader allows.

// A namespace import: an older app missing an export gives `undefined`, where a named import would fail the whole load.
import * as SDK from '@hermes/plugin-sdk'
import { createElement as h, useEffect, useState } from 'react'

// The installer renames this id in the copy.
const ID = 'mission-control'
const { ROUTES_AREA, SIDEBAR_NAV_AREA, SIDEBAR_NAV_PREFS_AREA, STATUSBAR_AREAS, THEMES_AREA, gatewayActivationEpoch, host, queryClient, useQuery, useValue } = SDK
const TAG = ID.split('-').slice(2).join('-') // the id is two words, then whatever the installer added
const PATH = `/${ID}-waiting`
const SQUAD_PATH = `/${ID}-squad`
const HOME_PATH = `/${ID}-home`
const SUFFIX = TAG ? ` (${TAG})` : ''
const EVERY = 30000
// GET /tickets reads every board, so it is asked less often than the chat part.
const TIX_EVERY = 120000
const MAX_TIX = 25
const MAX_STUCK = 10
const MAX_ROWS = 200
const MAX_PEOPLE = 40
const MAX_MSGS = 5
const MAX_TEXT = 240
const MAX_TITLE = 200
const MAX_LABEL = 100
const MAX_BODY = 300
const CHUNK = 4
const LIMIT = 15000

const plural = (one, other) => n => (n === 1 ? one : other.replace('{n}', n))

const STRINGS = {
  en: {
    title: 'Waiting for you',
    themeLabel: 'Mission Control paper',
    themeNote: 'The console\'s look: warm paper and ink, light and dark. Colours and fonts only.',
    intro: 'Tickets your agents are blocked on, and approvals and questions from the Mission Control chat, that are still open.',
    tix: plural('1 ticket is waiting on you', '{n} tickets are waiting on you'),
    asks: plural('1 question', '{n} questions'),
    asked: t => `asked ${t}`,
    view: 'Open',
    tixError: 'Tickets could not be read right now. They will be tried again.',
    tixPartial: 'Some tickets could not be read, so more may be waiting.',
    stuck: plural('1 stuck mission is waiting on you', '{n} stuck missions are waiting on you'),
    ownerChat: 'Chat approvals are only shown to the owner.',
    ownerTix: 'Tickets are only shown to the owner.',
    count: plural('1 conversation is waiting for your answer', '{n} conversations are waiting for your answer'),
    empty: 'Nothing is waiting for you.',
    hint: 'Answer it in Mission Control: the approval and its safety checks live there. This page only shows what waits.',
    open: 'Open Mission Control',
    noAddress: 'Open Mission Control in your browser to answer.',
    since: t => `conversation started ${t}`,
    active: t => `last active ${t}`,
    untitled: 'Conversation without a title',
    loading: 'Looking for what waits...',
    error: 'What waits could not be read right now. It will be tried again.',
    unknown: 'This Hermes does not say what waits.',
    stale: 'Not everything could be read just now, so this list may be out of date.',
    owner: 'What is waiting is only shown to the owner.',
    bar: n => `${n} waiting`,
    more: n => `+${n} more not shown`,
    moreT: n => `and ${n} more: open Mission Control`,
    wait: d => `waiting ${d}`,
    u: { d: 'd', h: 'h', m: 'm' },
    high: 'HIGH',
    rec: 'recommended',
    needDec: 'Needs your decision',
    heads: {},
    awaiting: n => `${n} awaiting you`,
    answer: 'Open in Mission Control to answer',
    ansLocked: 'Answering here is locked. Unlock it in Mission Control (account menu, Approval passkey, Answer from the Hermes app).',
    ansCred: 'Never type passwords, keys or codes here. If it asks for one, open Mission Control.',
    ansWhole: 'Show the whole question',
    ansHideWhole: 'Hide the whole question',
    ansPaused: 'Answering from the app is paused for a few minutes because the Discord confirmations could not be sent. Try again later, or answer in Mission Control.',
    ansAgain: 'Write a new answer anyway',
    ansLastOk: t => `Your answer to “${t}” was sent.`,
    ansLastUnsure: t => `Your answer to “${t}” may not have been sent. Check it in Mission Control.`,
    ansLastNo: t => `Your answer to “${t}” was not sent.`,
    ansOpen: (time, n) => `Answering from the app is unlocked until ${time} (${n === 1 ? '1 answer' : `${n} answers`} left)`,
    ansNone: 'No answers are left for now. Answer in Mission Control, or try again later.',
    ansNeeds: 'This one needs you in Mission Control.',
    ansLabel: 'Your answer',
    ansCount: (n, max) => `${n} / ${max}`,
    ansBad: list => `These characters cannot be sent: ${list}. Remove them to go on.`,
    ansReview: 'Review answer',
    ansTo: 'To',
    ansAbout: 'About',
    ansWritten: agent => `This goes to ${agent} as written. It is sent without your passkey while answering from the app is unlocked.`,
    ansSend: 'Send',
    ansEdit: 'Edit',
    ansUndo: 'Undo',
    ansHold: n => `Sending in ${n} s. Press Undo to stop it.`,
    ansSending: 'Sending...',
    ansSent: agent => `Sent. ${agent} will continue.`,
    ansCancelled: 'Cancelled. Nothing was sent.',
    ansClosed: 'Answering from the app is locked, so nothing was sent. Unlock it in Mission Control.',
    ansDm: 'Could not send you the Discord confirmation, so nothing was sent. Answer in Mission Control instead.',
    ansCtl: 'The answer contains characters that cannot be sent.',
    ansLimit: 'Limit reached. Answering from the app is locked again.',
    ansRefused: 'Mission Control did not accept this answer from the app. Answer in Mission Control instead.',
    ansFail: 'Could not send. Answer in Mission Control.',
    ansUnsure: 'No reply came back, so the answer may or may not have arrived. Check in Mission Control before sending it again.',
    moreA: n => `+${n} more on this ticket`,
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
    homeTitle: 'Home',
    homeIntro: 'A calm look at what needs you, your squad and the latest brief.',
    homeSee: 'The Waiting for you page in the menu lists them.',
    homeAsk: plural('1 agent shows as waiting on you', '{n} agents show as waiting on you'),
    homeNone: 'No tickets or stuck missions are waiting on you.',
    homeBrief: (w, old) => `Latest brief, ${w ? w + (old ? ': not today\'s' : '') : 'time not recorded'}`,
    homeSays: 'The brief says:',
    homeNoBrief: 'No brief yet.',
    homeBriefErr: 'The brief could not be read right now.',
    homeUnknown: 'Whether dispatch is paused is not known.',
    homeLoading: 'Looking at what needs you...',
    homeStatus: { on_track: 'On track', needs_attention: 'Needs attention', at_risk: 'At risk' },
    homePaused: 'Dispatch is paused: no new work is handed out.',
    ago: { now: 'a moment ago', min: n => `${n} min ago`, hour: n => `${n} h ago`, day: n => `${n} d ago` }
  },
  nl: {
    title: 'Wacht op jou',
    themeLabel: 'Mission Control papier',
    themeNote: 'De look van de console: warm papier en inkt, licht en donker. Alleen kleuren en lettertypes.',
    intro: 'Tickets waar je agenten op vastlopen, en goedkeuringen en vragen uit de Mission Control-chat, die nog openstaan.',
    tix: plural('1 ticket wacht op jou', '{n} tickets wachten op jou'),
    asks: plural('1 vraag', '{n} vragen'),
    asked: t => `gevraagd ${t}`,
    view: 'Openen',
    tixError: 'Tickets konden nu niet worden gelezen. Het wordt opnieuw geprobeerd.',
    tixPartial: 'Sommige tickets konden niet worden gelezen, dus er kan meer wachten.',
    stuck: plural('1 vastzittende missie wacht op jou', '{n} vastzittende missies wachten op jou'),
    ownerChat: 'Goedkeuringen uit de chat worden alleen aan de eigenaar getoond.',
    ownerTix: 'Tickets worden alleen aan de eigenaar getoond.',
    count: plural('1 gesprek wacht op je antwoord', '{n} gesprekken wachten op je antwoord'),
    empty: 'Er wacht niets op jou.',
    hint: 'Beantwoord het in Mission Control: daar staan de goedkeuring en de beveiligingscontroles. Deze pagina laat alleen zien wat er wacht.',
    open: 'Mission Control openen',
    noAddress: 'Open Mission Control in je browser om te antwoorden.',
    since: t => `gesprek gestart ${t}`,
    active: t => `laatst actief ${t}`,
    untitled: 'Gesprek zonder titel',
    loading: 'Aan het kijken wat er wacht...',
    error: 'Wat er wacht kon nu niet worden gelezen. Het wordt opnieuw geprobeerd.',
    unknown: 'Deze Hermes meldt niet wat er wacht.',
    stale: 'Niet alles kon nu worden gelezen, dus deze lijst kan verouderd zijn.',
    owner: 'Wat er wacht wordt alleen aan de eigenaar getoond.',
    bar: n => (n === 1 ? '1 wacht' : `${n} wachten`),
    more: n => `+${n} niet getoond`,
    moreT: n => `en nog ${n}: open Mission Control`,
    wait: d => `wacht ${d}`,
    u: { d: 'd', h: 'u', m: 'm' },
    high: 'HOOG',
    rec: 'aanbevolen',
    needDec: 'Heeft jouw beslissing nodig',
    heads: { 'Needs your input': 'Heeft jouw input nodig', 'Needs a capability it does not have': 'Heeft een mogelijkheid nodig die het niet heeft', 'Blocked by a transient failure': 'Geblokkeerd door een tijdelijke storing' },
    awaiting: n => `${n} wacht op jou`,
    answer: 'Open in Mission Control om te antwoorden',
    ansLocked: 'Hier antwoorden is vergrendeld. Ontgrendel het in Mission Control (accountmenu, Passkey voor goedkeuring, Antwoorden vanuit de Hermes-app).',
    ansCred: 'Typ hier nooit wachtwoorden, sleutels of codes. Als er om een gevraagd wordt, open dan Mission Control.',
    ansWhole: 'Toon de hele vraag',
    ansHideWhole: 'Verberg de hele vraag',
    ansPaused: 'Antwoorden vanuit de app is een paar minuten gepauzeerd, omdat de Discord-bevestigingen niet verstuurd konden worden. Probeer het later opnieuw, of antwoord in Mission Control.',
    ansAgain: 'Toch een nieuw antwoord schrijven',
    ansLastOk: t => `Je antwoord op “${t}” is verstuurd.`,
    ansLastUnsure: t => `Je antwoord op “${t}” is misschien niet verstuurd. Kijk in Mission Control na.`,
    ansLastNo: t => `Je antwoord op “${t}” is niet verstuurd.`,
    ansOpen: (time, n) => `Antwoorden vanuit de app is ontgrendeld tot ${time} (nog ${n === 1 ? '1 antwoord' : `${n} antwoorden`})`,
    ansNone: 'Er zijn nu geen antwoorden meer over. Antwoord in Mission Control, of probeer het later opnieuw.',
    ansNeeds: 'Hiervoor moet je in Mission Control zijn.',
    ansLabel: 'Jouw antwoord',
    ansCount: (n, max) => `${n} / ${max}`,
    ansBad: list => `Deze tekens kunnen niet verstuurd worden: ${list}. Haal ze weg om door te gaan.`,
    ansReview: 'Antwoord nakijken',
    ansTo: 'Aan',
    ansAbout: 'Over',
    ansWritten: agent => `Dit gaat precies zo naar ${agent}. Het wordt zonder je passkey verstuurd zolang antwoorden vanuit de app is ontgrendeld.`,
    ansSend: 'Versturen',
    ansEdit: 'Aanpassen',
    ansUndo: 'Ongedaan maken',
    ansHold: n => `Verstuurt over ${n} s. Druk op Ongedaan maken om te stoppen.`,
    ansSending: 'Versturen...',
    ansSent: agent => `Verstuurd. ${agent} gaat verder.`,
    ansCancelled: 'Geannuleerd. Er is niets verstuurd.',
    ansClosed: 'Antwoorden vanuit de app is vergrendeld, dus er is niets verstuurd. Ontgrendel het in Mission Control.',
    ansDm: 'De Discord-bevestiging kon niet naar je verstuurd worden, dus er is niets verstuurd. Antwoord in plaats daarvan in Mission Control.',
    ansCtl: 'Het antwoord bevat tekens die niet verstuurd kunnen worden.',
    ansLimit: 'Limiet bereikt. Antwoorden vanuit de app is weer vergrendeld.',
    ansRefused: 'Mission Control nam dit antwoord vanuit de app niet aan. Antwoord in plaats daarvan in Mission Control.',
    ansFail: 'Versturen is niet gelukt. Antwoord in Mission Control.',
    ansUnsure: 'Er kwam geen antwoord terug, dus het antwoord is misschien wel of niet aangekomen. Kijk in Mission Control na voordat je het opnieuw verstuurt.',
    moreA: n => `+${n} meer op dit ticket`,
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
    homeTitle: 'Home',
    homeIntro: 'Een rustige blik op wat jou nodig heeft, je team en het laatste overzicht.',
    homeSee: 'De pagina Wacht op jou in het menu toont ze.',
    homeAsk: plural('1 agent staat als wachtend op jou', '{n} agents staan als wachtend op jou'),
    homeNone: 'Er wachten geen tickets of vastzittende missies op jou.',
    homeBrief: (w, old) => `Laatste overzicht, ${w ? w + (old ? ': niet van vandaag' : '') : 'tijd niet vastgelegd'}`,
    homeSays: 'Het overzicht zegt:',
    homeNoBrief: 'Nog geen overzicht.',
    homeBriefErr: 'Het overzicht kon nu niet worden gelezen.',
    homeUnknown: 'Of het verzenden is gepauzeerd is niet bekend.',
    homeLoading: 'Aan het kijken wat jou nodig heeft...',
    homeStatus: { on_track: 'Op koers', needs_attention: 'Vraagt aandacht', at_risk: 'In gevaar' },
    homePaused: 'Verzenden is gepauzeerd: er wordt geen nieuw werk uitgedeeld.',
    ago: { now: 'zojuist', min: n => `${n} min geleden`, hour: n => `${n} u geleden`, day: n => `${n} d geleden` }
  },
  fr: {
    title: 'Attend votre réponse',
    themeLabel: 'Mission Control papier',
    themeNote: "L’apparence de la console : papier chaud et encre, clair et sombre. Couleurs et polices seulement.",
    intro: "Tickets où vos agents sont bloqués, et approbations et questions du chat de Mission Control, encore ouverts.",
    tix: plural('1 ticket attend votre réponse', '{n} tickets attendent votre réponse'),
    asks: plural('1 question', '{n} questions'),
    asked: t => `demandé ${t}`,
    view: 'Ouvrir',
    tixError: 'Impossible de lire les tickets pour le moment. Une nouvelle tentative suivra.',
    tixPartial: "Certains tickets n’ont pas pu être lus ; d’autres attendent peut-être.",
    stuck: plural('1 mission bloquée attend votre réponse', '{n} missions bloquées attendent votre réponse'),
    ownerChat: 'Les approbations du chat sont réservées au propriétaire.',
    ownerTix: 'Les tickets sont réservés au propriétaire.',
    count: plural('1 conversation attend votre réponse', '{n} conversations attendent votre réponse'),
    empty: 'Rien ne vous attend.',
    hint: "Répondez dans Mission Control : l’approbation et ses contrôles de sécurité s’y trouvent. Cette page montre seulement ce qui attend.",
    open: 'Ouvrir Mission Control',
    noAddress: 'Ouvrez Mission Control dans votre navigateur pour répondre.',
    since: t => `conversation commencée ${t}`,
    active: t => `dernière activité ${t}`,
    untitled: 'Conversation sans titre',
    loading: 'Recherche de ce qui attend...',
    error: 'Impossible de lire ce qui attend pour le moment. Une nouvelle tentative suivra.',
    unknown: "Cet Hermes n’indique pas ce qui attend.",
    stale: "Tout n’a pas pu être lu à l’instant ; cette liste est peut-être périmée.",
    owner: 'Ce qui attend est réservé au propriétaire.',
    bar: n => `${n} en attente`,
    more: n => `+${n} de plus, non affichées`,
    moreT: n => `et ${n} de plus : ouvrez Mission Control`,
    wait: d => `attend depuis ${d}`,
    u: { d: 'j', h: 'h', m: 'min' },
    high: 'ÉLEVÉE',
    rec: 'recommandé',
    needDec: 'Attend votre décision',
    heads: { 'Needs your input': 'Attend votre saisie', 'Needs a capability it does not have': 'Il lui faut une capacité qu’il n’a pas', 'Blocked by a transient failure': 'Bloqué par une panne passagère' },
    awaiting: n => `${n} attend votre réponse`,
    answer: 'Ouvrir dans Mission Control pour répondre',
    ansLocked: 'Répondre ici est verrouillé. Déverrouillez-le dans Mission Control (menu du compte, Clé d’accès pour l’approbation, Répondre depuis l’app Hermes).',
    ansCred: 'N’écrivez jamais de mots de passe, de clés ou de codes ici. Si on vous en demande un, ouvrez Mission Control.',
    ansWhole: 'Afficher toute la question',
    ansHideWhole: 'Masquer toute la question',
    ansPaused: 'Répondre depuis l’app est en pause pendant quelques minutes, car les confirmations Discord n’ont pas pu être envoyées. Réessayez plus tard, ou répondez dans Mission Control.',
    ansAgain: 'Écrire quand même une nouvelle réponse',
    ansLastOk: t => `Votre réponse à « ${t} » a été envoyée.`,
    ansLastUnsure: t => `Votre réponse à « ${t} » n’a peut-être pas été envoyée. Vérifiez dans Mission Control.`,
    ansLastNo: t => `Votre réponse à « ${t} » n’a pas été envoyée.`,
    ansOpen: (time, n) => `Répondre depuis l\'app est déverrouillé jusqu\'à ${time} (${n === 1 ? '1 réponse restante' : `${n} réponses restantes`})`,
    ansNone: 'Il ne reste plus de réponses pour le moment. Répondez dans Mission Control, ou réessayez plus tard.',
    ansNeeds: 'Celle-ci demande votre présence dans Mission Control.',
    ansLabel: 'Votre réponse',
    ansCount: (n, max) => `${n} / ${max}`,
    ansBad: list => `Ces caractères ne peuvent pas être envoyés : ${list}. Retirez-les pour continuer.`,
    ansReview: 'Relire la réponse',
    ansTo: 'À',
    ansAbout: 'Sujet',
    ansWritten: agent => `Ceci part chez ${agent} tel quel. C\'est envoyé sans votre passkey tant que répondre depuis l\'app est déverrouillé.`,
    ansSend: 'Envoyer',
    ansEdit: 'Modifier',
    ansUndo: 'Annuler',
    ansHold: n => `Envoi dans ${n} s. Appuyez sur Annuler pour l\'arrêter.`,
    ansSending: 'Envoi...',
    ansSent: agent => `Envoyé. ${agent} continue.`,
    ansCancelled: 'Annulé. Rien n\'a été envoyé.',
    ansClosed: 'Répondre depuis l\'app est verrouillé, donc rien n\'a été envoyé. Déverrouillez-le dans Mission Control.',
    ansDm: 'La confirmation Discord n\'a pas pu vous être envoyée, donc rien n\'a été envoyé. Répondez plutôt dans Mission Control.',
    ansCtl: 'La réponse contient des caractères qui ne peuvent pas être envoyés.',
    ansLimit: 'Limite atteinte. Répondre depuis l\'app est de nouveau verrouillé.',
    ansRefused: 'Mission Control n\'a pas accepté cette réponse depuis l\'app. Répondez plutôt dans Mission Control.',
    ansFail: 'Envoi impossible. Répondez dans Mission Control.',
    ansUnsure: 'Aucune réponse n\'est revenue, la réponse est peut-être arrivée ou non. Vérifiez dans Mission Control avant de la renvoyer.',
    moreA: n => `+${n} de plus sur ce ticket`,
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
    homeTitle: 'Accueil',
    homeIntro: "Un regard calme sur ce qui vous attend, votre équipe et le dernier point.",
    homeSee: "La page « Attend votre réponse » du menu les liste.",
    homeAsk: plural('1 agent est signalé en attente de vous', '{n} agents sont signalés en attente de vous'),
    homeNone: 'Aucun ticket ni mission bloquée n’attend votre réponse.',
    homeBrief: (w, old) => `Dernier point, ${w ? w + (old ? ' : pas celui d’aujourd’hui' : '') : 'heure non enregistrée'}`,
    homeSays: 'Le point dit :',
    homeNoBrief: 'Pas encore de point.',
    homeBriefErr: 'Impossible de lire le point pour le moment.',
    homeUnknown: 'On ne sait pas si la distribution est en pause.',
    homeLoading: 'Regard sur ce qui vous attend...',
    homeStatus: { on_track: 'Sur la bonne voie', needs_attention: 'Demande de l’attention', at_risk: 'À risque' },
    homePaused: "La distribution est en pause : aucun nouveau travail n’est confié.",
    ago: { now: "à l’instant", min: n => `il y a ${n} min`, hour: n => `il y a ${n} h`, day: n => `il y a ${n} j` }
  }
}

const langOf = code => {
  const two = String(code || '').slice(0, 2).toLowerCase()

  return STRINGS[two] ? two : null
}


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

// A person Hermes does not serve from this connection is skipped, not a failed read.
const notHere = err => /profile_mismatch|runtime_draining/.test(String((isObj(err) && err.message) || err || ''))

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

const NOTHING = { rows: [], more: 0, url: null, owner: true, partial: false, unknown: false }

// One person's waiting conversations. An unexpected answer shape is a failed read, never an empty one.
async function one(person, known) {
  let live

  try {
    live = await within(host.request('session.active_list', { profile: person.name }))
  } catch (err) {
    return notHere(err) ? { skip: true } : { partial: true }
  }

  if (!isObj(live) || !Array.isArray(live.sessions)) return { partial: true }

  const seen = new Set()
  const waiting = live.sessions.filter(s => {
    if (!isObj(s) || s.status !== 'waiting' || typeof s.session_key !== 'string' || !s.session_key || seen.has(s.session_key)) return false

    seen.add(s.session_key)

    return true
  })

  if (!waiting.length) return { rows: [], ok: true }

  let ids

  try {
    ids = await known(person)
  } catch (err) {
    // A colleague is refused the record of chats: nothing is offered then, as in the chat's own badge.
    return statusOf(err) === 403 ? { denied: true, ok: true } : { partial: true, ok: true }
  }

  return {
    ok: true,
    rows: waiting.filter(s => ids.has(s.session_key)).map(s => ({
      key: `${person.name}:${s.session_key}`,
      who: person.label,
      title: (typeof s.title === 'string' && s.title ? s.title : typeof s.preview === 'string' ? s.preview : '').slice(0, MAX_TITLE),
      at: secondsOf(Number(s.started_at || s.last_active || 0)),
      began: Boolean(s.started_at)
    }))
  }
}

// One look: the people, the owner probe (so a colleague is told so even when nothing waits), then per person what waits.
async function look() {
  let people

  try {
    people = await get('/profiles')
  } catch (err) {
    const code = statusOf(err)

    // Refused or signed out: whatever was shown before is dropped; the page says why, never "nothing waits".
    if (code === 401 || code === 403) return { ...NOTHING, owner: code !== 403, partial: true }

    throw err
  }

  if (!isObj(people) || !Array.isArray(people.profiles)) throw new Error('the list of people is not a list')

  const names = []
  const named = new Set()
  const labels = new Map()

  for (const p of people.profiles) {
    if (!isObj(p) || typeof p.name !== 'string' || !p.name || named.has(p.name)) continue

    named.add(p.name)
    names.push({ name: p.name, label: (text(isObj(p.look) && p.look.label) || text(p.display_name) || p.name).slice(0, MAX_LABEL) })
    if (text(isObj(p.look) && p.look.label) || text(p.display_name)) labels.set(p.name, names[names.length - 1].label)
  }

  const records = new Map()
  const known = person => {
    if (!records.has(person.name)) {
      records.set(person.name, get(`/chat-sessions?agent=${enc(person.name)}`).then(a => {
        if (!isObj(a) || !Array.isArray(a.ids)) throw new Error('the record of chats is not a list')

        return new Set(a.ids.filter(id => typeof id === 'string'))
      }))
      records.get(person.name).catch(() => records.delete(person.name))
    }

    return records.get(person.name)
  }
  let partial = false

  // With nobody listed (a colleague with no agent assigned) the owner probe still runs, against the default agent.
  try {
    await known(names[0] || { name: 'default' })
  } catch (err) {
    if (statusOf(err) === 403) return { ...NOTHING, owner: false }

    partial = true
  }

  let rows = []
  let owner = true
  let answered = 0

  for (let i = 0; i < names.length; i += CHUNK) {
    const got = await Promise.all(names.slice(i, i + CHUNK).map(person => one(person, known)))

    for (const g of got) {
      if (g.denied) owner = false

      if (g.partial) partial = true
      if (g.ok) answered += 1

      rows = rows.concat(g.rows || [])
    }
  }

  if (!owner) return { ...NOTHING, owner: false }

  const seen = new Set()

  rows = rows.filter(r => !seen.has(r.key) && seen.add(r.key))
  rows.sort((a, b) => a.at - b.at)

  const more = Math.max(0, rows.length - MAX_ROWS)

  rows = rows.slice(0, MAX_ROWS)

  const url = rows.length ? await addr() : null

  return { rows, more, url, owner, partial, unknown: names.length > 0 && answered === 0, labels }
}

// What a ticket's card shows, from fields GET /tickets already has: its first open ask (the server's own `what`, `type`, `reason`).
const cut = (s, n) => {
  const a = Array.from(s)
  return a.length > n ? a.slice(0, n).join('').trimEnd() + '…' : s
}
// Plain text from a markdown reason: only list, heading and quote leaders, **bold** and `code` marks go; a real "-5%" or "2*3" stays.
const plain = s => s.replace(/^[ \t]*(?:[-*+]|#{1,6}|>)[ \t]+/gm, '').replace(/\*\*(.+?)\*\*|`([^`\n]*)`/g, '$1$2')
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
const shape = gs => {
  return gs.map(g => {
    // The console's own test of "recommended"; with more than one marked in a decision, none is (the agent has not said which).
    const rec = g.opts.map(o => rec1(o.w))
    const one = rec.filter(Boolean).length === 1

    return { letter: g.letter, label: cut(g.label, MAX_LABEL), opts: g.opts.map((o, n) => ({ code: o.code, rec: one && rec[n], text: cut(words(o.w, one && rec[n]), 120) })) }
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
const cardOf = k => {
  const open = (Array.isArray(k.asks) ? k.asks : []).filter(x => isObj(x) && x.state === 'open')
  const a = open[0]
  const q = Boolean(a && a.filed_as_question)
  const raw = a ? text(a.reason).replace(/\r\n?/g, '\n').trim() : ''
  // The console reads a staged proposal's and a question card's words as no list; so does this.
  const d = a && !q && a.source !== 'proposal' ? decide(raw) : null
  return {
    high: k.priority === 'high',
    // The agent's own sentence on why it is high: the ask's bold first line in the console.
    why: a && a.priority === 'high' ? cut(text(a.priority_reason).trim(), MAX_TEXT) : '',
    board: isObj(k.board) && typeof k.board.slug === 'string' ? k.board.slug : '',
    kind: !a ? '' : d ? 'decision' : q ? 'question' : text(a.type),
    // The question chip says it; the console's heading for one is only "filed this card as a question".
    what: d ? 'decision' : a && !q ? text(a.what).slice(0, MAX_LABEL) : '',
    said: cut(plain(d ? d.text : raw).split('\n').map(x => x.trim()).filter(Boolean).slice(0, 4).join('\n'), MAX_BODY),
    groups: d ? d.groups : [],
    // The ask this card could be answered on from the app: the server's own test (type `fact`, not a proposal's, not a Triage card), and no options.
    fact: factId(a, d),
    // Looks like a question the owner could answer here (a fact, or a card filed as a question), whether or not it is one that may be.
    like: Boolean(a && (a.type === 'fact' || q)),
    // The whole question for the box's "show the whole question" (the card itself shows only its first lines).
    full: factId(a, d) ? cut(raw, 2000) : '',
    extra: Math.max(0, open.length - 1)
  }
}

const listOf = (list, cap, rich) => {
  const seen = new Set()
  const all = list.filter(k => isObj(k) && typeof k.id === 'string' && k.id && k.complete !== true && !seen.has(k.id) && seen.add(k.id))
  const now = Date.now() / 1000
  const rows = all.slice(0, cap).map(k => ({
    key: k.id,
    who: text(k.profile).slice(0, MAX_LABEL),
    title: text(k.title).slice(0, MAX_TITLE),
    at: typeof k.waited_seconds === 'number' && k.waited_seconds >= 0 && Number.isFinite(k.waited_seconds) ? now - k.waited_seconds : 0,
    asks: isObj(k.counts) && Number.isInteger(k.counts.open) ? k.counts.open : 0,
    card: rich ? cardOf(k) : null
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
    if (statusOf(err) === 403) return { owner: false, total: 0, rows: [], more: 0, stuck: listOf([], 0), url: null, partial: false }

    throw err
  }

  if (!isObj(a) || !Array.isArray(a.tickets) || (a.stalled !== undefined && !Array.isArray(a.stalled))) throw new Error('the tickets are not a list')

  const t = listOf(a.tickets, MAX_TIX, true)
  const stuck = listOf(a.stalled || [], MAX_STUCK)

  const url = t.rows.length || stuck.rows.length ? await addr() : null
  const projects = new Map()
  const patch = more => key && USERS > 0 && queryClient && queryClient.setQueryData && queryClient.setQueryData(key, old => (isObj(old) && old.rows === t.rows ? { ...old, ...more } : old))

  // The project each board belongs to: one read for every card, never one per ticket. The cards are drawn at once; the names are added to this
  // answer when the boards arrive (however late), only while a page is still mounted and only if this answer is still the one shown.
  if (t.rows.length) {
    get('/kanban/boards').catch(() => null).then(boards => {
      const found = new Map()

      for (const b of isObj(boards) && Array.isArray(boards.boards) ? boards.boards : []) {
        if (isObj(b) && typeof b.slug === 'string' && isObj(b.project) && text(b.project.name)) found.set(b.slug, text(b.project.name).slice(0, MAX_LABEL))
      }

      if (found.size) patch({ projects: found })
    })
    faces().then(f => f.size && patch({ faces: f }), () => null)
  }

  return { owner: true, ...t, stuck, projects, faces: FACES, url, partial: a.complete === false }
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
    waiting: all.filter(p => state(p) === 'waiting').length,
    boards,
    found,
    room,
    msgs,
    partial,
    url: link(ad)
  }
}

// Home's two small reads: the newest brief (its one line and status) and /brief (is dispatch paused). Each fails alone; both 403 = owner only.
async function homeRead() {
  const one = p => get(p).then(v => ({ v }), e => ({ e }))
  const [b, s] = await Promise.all([one('/brief/latest'), one('/brief')])
  const codes = [b, s].map(x => (x.e ? statusOf(x.e) : 0))

  if (codes.every(c => c === 403)) return { owner: false }
  if (codes.includes(401)) return { owner: true, signedOut: true }
  if (b.e && s.e) throw b.e

  const p = !b.e && isObj(b.v) && b.v.available === true && isObj(b.v.payload) ? b.v.payload : null
  // A version 1 brief has one recommended action; a version 2 one, its first priority.
  const first = p && (text(p.recommended_next_action) || (Array.isArray(p.priorities) && isObj(p.priorities[0]) ? text(p.priorities[0].text) : ''))
  const at = p ? Number(b.v.generated_at) : 0

  return {
    owner: true,
    got: b.e ? 'failed' : p ? 'ok' : 'none',
    said: first ? cut(first, MAX_TEXT) : '',
    status: p && /^(on_track|needs_attention|at_risk)$/.test(p.overall_status) ? p.overall_status : '',
    at: at > 0 && Number.isFinite(at) ? secondsOf(at) : 0,
    paused: !s.e && isObj(s.v) && typeof s.v.dispatch_paused === 'boolean' ? s.v.dispatch_paused : null
  }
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
        for (const k of ['tickets', 'squad', 'home', 'answers']) queryClient.refetchQueries({ queryKey: [ID, k], type: 'active' }, { cancelRefetch: false })
      }
    }, TIX_EVERY)
  }

  return () => {
    USERS -= 1

    if (USERS < 1 && STOP) STOP = void STOP()
  }
}

const useWaiting = () => useQuery({ queryKey: [ID, 'waiting', useScope()], queryFn: look, refetchInterval: EVERY, retry: 1 })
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

  return m >= 1440 ? `${Math.floor(m / 1440)}${u.d} ${Math.floor((m % 1440) / 60)}${u.h}` : m >= 60 ? `${Math.floor(m / 60)}${u.h} ${m % 60}${u.m}` : m ? `${m}${u.m}` : `<1${u.m}`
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

  return h('span', { 'aria-hidden': 'true', style: { position: 'relative', flex: 'none', width: '2.25rem', height: '2.25rem', borderRadius: '50%', overflow: 'hidden', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, color: PRIMARY, background: tint(tone, 22) } },
    (Array.from(name.trim())[0] || '?').toUpperCase(),
    typeof src === 'string' && FACE.test(src) ? h('img', { src, alt: '', decoding: 'async', style: { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }, onError: e => { e.currentTarget.style.display = 'none' } }) : null)
}
const GREEN = 'var(--ui-green, var(--ui-text-secondary))'
const ORANGE = 'var(--ui-orange, var(--ui-text-secondary))'
// Small words are ink on a tint of the colour, never the colour itself on the page (orange or green on white is under 4.5:1).
const PRIMARY = 'var(--ui-text-primary)'
const tint = (c, n) => `color-mix(in srgb, ${c} ${n}%, transparent)`
const flag = { ...chip, fontWeight: 600, color: PRIMARY, background: tint(ORANGE, 16), borderColor: ORANGE }
const ring = { onFocus: e => { if (e.currentTarget.matches(':focus-visible')) e.currentTarget.style.outline = '2px solid var(--ui-accent, var(--ui-text-primary))' }, onBlur: e => { e.currentTarget.style.outline = '' } }

// >>> answer-from-app (M574): every write this file can make is in this block, and nowhere else.
// The console decides whether an answer is taken (the owner's unlock window, fact questions only, a Discord message to the owner first, 5 per 10 minutes);
// this page only asks, and shows what it knows. It never retries a send, and it never sends after the page is gone.
const MAX_ANS = 2000
const HOLD = 8
const SEND_LIMIT = 75000 // the console waits up to a minute for Hermes
// The console's own list of what cannot be sent (control characters but tab, line feed and carriage return; invisible and bidi marks and overrides, tag characters).
// A joiner (U+200D) and the variation selectors stay allowed: emoji need them. A lone surrogate half is refused too: it is no text.
const UNSAFE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff\ud800-\udfff\ufff9-\ufffb\u{e0000}-\u{e007f}\u{e0100}-\u{e01ef}]/u
const LONE = /[\ud800-\udfff]/u
// Drafts and the one answer being handled live here, in memory only: a refresh of the page's data cannot clear a draft, and nothing is stored.
const ANS = { drafts: new Map(), flow: null, timer: null, subs: new Set(), seq: 0, last: null, focus: '', whole: new Set() }
const tell = () => ANS.subs.forEach(f => f())
const stopHold = () => {
  if (ANS.timer) clearTimeout(ANS.timer)

  ANS.timer = null
}
// The ask id when the page can be sure the console takes an answer to it from the app: type `fact` (the console's own list), not a proposal's, not a
// Triage card (`answer_path`), no options; anything less sure is no box.
const factId = (a, options) => (a && !options && a.type === 'fact' && a.source !== 'proposal' && a.answer_path === 'unblock' && typeof a.id === 'string' ? a.id : '')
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
const sendable = s => Boolean(s.trim()) && !badIn(s).length
// Stop whatever is held (never a send already on its way); `quiet` leaves no note behind.
const cancelHold = (quiet, kind = 'cancelled') => {
  stopHold()

  if (ANS.flow && ANS.flow.stage === 'hold') {
    ANS.flow = quiet ? null : { ...ANS.flow, stage: 'result', kind }
    ANS.focus = 'result'
  }

  tell()
}
const reviewing = (askId, ticketId, agent, title) => {
  const said = draftOf(askId)

  if (busy() || !sendable(said)) return

  // The text sent is the text shown: without the spaces and blank lines around it.
  ANS.flow = { id: (ANS.seq += 1), askId, ticketId, agent, title, text: said.trim(), stage: 'review', left: HOLD }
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
  const named = (/app_answers_[a-z_]+|answer-control-characters/.exec(said) || [''])[0]

  if (named === 'app_answers_dm_failed') return 'dm'
  if (named === 'answer-control-characters') return 'ctl'
  if (named === 'app_answers_unconfirmed') return 'unsure'
  if (named === 'app_answers_attempts') return 'paused'
  if (named === 'app_answers_rate_limit' || code === 429) return 'limit'
  if (named === 'app_answers_closed') return 'closed'
  if (named === 'app_answers_not_fact') return 'needs'
  if (code === 403) return 'refused'
  if (named === 'app_answers_failed') return 'fail'
  if (!code || code >= 500) return 'unsure'

  return 'fail'
}
const refresh = () => {
  if (queryClient && queryClient.refetchQueries) {
    for (const k of ['answers', 'tickets']) queryClient.refetchQueries({ queryKey: [ID, k] }, { cancelRefetch: false })
  }
}
// The end of a send. `last` is what the page top tells when the card is no longer there to tell it.
const finish = (flow, kind) => {
  ANS.last = { askId: flow.askId, title: flow.title, kind }

  if (ANS.flow && ANS.flow.id === flow.id) {
    ANS.flow = { ...flow, stage: 'result', kind }
    ANS.focus = 'result'
  }

  if (kind === 'ok' || kind === 'unsure') ANS.drafts.delete(flow.askId)
  if (kind === 'closed') ANS.drafts.clear()

  tell()
  refresh()
}
// The one send, after the hold: the window is asked again first, so a window that closed during the hold stops it.
async function fire(flow) {
  ANS.flow = { ...flow, stage: 'sending' }
  tell()

  let state

  try {
    state = await get('/app-answers/status')
  } catch (err) {
    return ANS.flow && ANS.flow.id === flow.id ? finish(flow, 'closed') : undefined
  }

  if (!ANS.flow || ANS.flow.id !== flow.id) return

  if (!isObj(state) || state.open !== true || !(Number(state.expires_at) * 1000 > Date.now())) return finish(flow, 'closed')

  let kind

  try {
    const done = await within(CTX.rest(`/tickets/${enc(flow.ticketId)}/resolve-from-app`, { method: 'POST', body: { ask_id: flow.askId, answer: flow.text }, timeoutMs: SEND_LIMIT }), SEND_LIMIT)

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
// The page's own: it listens too (for the line at its top), and a new `scope` ends everything of the one before.
const usePageAnswers = scope => {
  const [, set] = useState(0)

  useEffect(() => {
    const f = () => set(n => n + 1)

    ANS.last = null
    ANS.subs.add(f)

    return function leavePage() {
      ANS.subs.delete(f)
      dropAll()
    }
  }, [scope])
}
const hhmm = at => {
  const d = new Date(at * 1000)

  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
// GET /app-answers/status (owner only: 403 and 404 mean no answer UI at all). Anything else that fails throws: the page then says "locked".
async function answersRead() {
  let a

  try {
    a = await get('/app-answers/status')
  } catch (err) {
    if (statusOf(err) === 403 || statusOf(err) === 404) return { none: true }

    throw err
  }

  if (!isObj(a) || typeof a.open !== 'boolean') throw new Error('the unlock state is not readable')

  const r = isObj(a.remaining) ? a.remaining : {}
  const left = [r.per_10_minutes, r.per_day].map(Number).filter(Number.isFinite)

  return {
    none: false,
    app: a.this_request_is_the_app !== false,
    open: a.open,
    until: Number.isFinite(Number(a.expires_at)) ? Number(a.expires_at) : 0,
    left: left.length ? Math.max(0, Math.floor(Math.min(...left))) : 0,
    facts: Array.isArray(a.ask_types) && a.ask_types.includes('fact')
  }
}
// The page's whole view of it: 'none' (no answer UI, quietly), 'locked', 'open'.
const modeOf = q => {
  if (!q || (!q.data && !q.isError)) return 'none'

  if (q.isError) return 'locked'

  const d = q.data

  if (!isObj(d) || d.none || d.app === false || d.facts === false) return 'none'

  return d.open && d.until * 1000 > Date.now() ? 'open' : 'locked'
}
const useAnswers = () => {
  const scope = useScope()

  useEffect(poll, [])

  return useQuery({ queryKey: [ID, 'answers', scope], queryFn: answersRead, staleTime: 60000, refetchOnWindowFocus: false, retry: 0 })
}
const small = { ...line, padding: '0.375rem 0.75rem', cursor: 'pointer' }
const quiet = { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }
const failText = { fail: 'ansFail', unsure: 'ansUnsure', dm: 'ansDm', ctl: 'ansCtl', limit: 'ansLimit', paused: 'ansPaused', closed: 'ansClosed', needs: 'ansNeeds', refused: 'ansRefused', cancelled: 'ansCancelled' }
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
// The answer box of one card whose ask is a fact, while the unlock is open. Everything typed is a React child or a value, never markup.
function AnswerBox({ askId, ticketId, agent, title, full, go, t, left }) {
  useAnswerFlow()
  useEffect(() => () => {
    if (mine(askId) && ANS.flow.stage === 'hold') cancelHold(true)
    else if (mine(askId) && ANS.flow.stage !== 'sending') ANS.flow = null
  }, [])

  const said = draftOf(askId)
  const flow = mine(askId) ? ANS.flow : null
  const bad = badIn(said)
  const stage = flow ? flow.stage : 'edit'
  const open = ANS.whole.has(askId)
  const note = { ...muted, fontSize: '0.8125rem' }

  if (stage === 'review' || stage === 'hold' || stage === 'sending') {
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
            h('button', { type: 'button', style: small, ...ring, onClick: editing }, t.ansEdit))
        : stage === 'hold'
          ? h('div', { style: { display: 'flex', alignItems: 'center', gap: '0.75rem' } },
              h('span', { 'aria-hidden': 'true', style: bold }, t.ansHold(flow.left)),
              h('button', { type: 'button', ref: grab('hold'), style: small, ...ring, onClick: () => cancelHold(false) }, t.ansUndo))
          : h('p', { role: 'status', style: { ...bold, fontSize: '0.875rem', margin: 0 } }, t.ansSending),
      // Read out at the start and at 3 s only; the number above changes every second without a word.
      h('span', { 'aria-live': 'polite', style: quiet }, stage === 'hold' && (flow.left === HOLD || flow.left === 3) ? t.ansHold(flow.left) : ''))
  }

  if (stage === 'result') {
    const sure = flow.kind === 'unsure'

    return h('div', { style: flex('0.375rem') },
      h('p', { role: 'status', tabIndex: -1, ref: grab('result'), style: { ...(flow.kind === 'ok' ? bold : warn), margin: 0, fontSize: '0.875rem' } }, flow.kind === 'ok' ? t.ansSent(agent) : t[failText[flow.kind] || 'ansFail']),
      flow.kind === 'ok' ? null
        : sure
          ? h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '0.5rem' } },
              go ? h('button', { type: 'button', style: small, ...ring, onClick: go }, t.open) : null,
              h('button', { type: 'button', style: { ...small, ...muted, fontSize: '0.75rem' }, ...ring, onClick: () => again(flow) }, t.ansAgain))
          : h('button', { type: 'button', style: { ...small, alignSelf: 'flex-start' }, ...ring, onClick: editing }, t.ansEdit))
  }

  return h('div', { style: flex('0.375rem') },
    h('button', { type: 'button', style: { ...small, alignSelf: 'flex-start', fontSize: '0.75rem' }, ...ring, onClick: () => toggleWhole(askId) }, open ? t.ansHideWhole : t.ansWhole),
    open ? h('div', { dir: 'auto', style: { ...line, ...wrap, padding: '0.5rem 0.75rem', whiteSpace: 'pre-wrap', fontSize: '0.8125rem' } }, full) : null,
    h('p', { style: { ...note, margin: 0, fontWeight: 600 } }, t.ansCred),
    h('label', { style: { fontSize: '0.8125rem', fontWeight: 600 } }, t.ansLabel,
      h('textarea', { dir: 'auto', rows: 3, value: said, ref: grab('box'), disabled: busy() || left < 1, onChange: e => typed(askId, e && e.target ? e.target.value : ''), style: { ...line, display: 'block', width: '100%', boxSizing: 'border-box', marginTop: '0.25rem', padding: '0.5rem 0.75rem', font: 'inherit', fontWeight: 400, resize: 'vertical', background: 'transparent', color: 'inherit' } })),
    h('div', { style: { ...muted, fontSize: '0.75rem' } }, t.ansCount(chars(said).length, MAX_ANS)),
    bad.length ? h('p', { role: 'status', style: { ...warn, fontSize: '0.8125rem' } }, t.ansBad(bad.slice(0, 10).join(', ') + (bad.length > 10 ? ', ...' : ''))) : null,
    h('button', { type: 'button', disabled: busy() || left < 1 || bad.length > 0 || !said.trim(), style: { ...small, alignSelf: 'flex-start' }, ...ring, onClick: () => reviewing(askId, ticketId, agent, title) }, t.ansReview))
}
// <<< answer-from-app

// A ticket as the console's My Tickets draws it, read only: the agent's face, the name, HIGH, the project, who waits and how long, "n awaiting you"; then the
// ask (the agent's own sentence on why, the kind and heading, its first lines, and a decision's options side by side with the recommended one marked).
// Answering needs the passkey, so the one button hands over to the browser.
function Card({ row, t, project, face, label, go, ans }) {
  const c = row.card
  const own = (o, k) => Object.hasOwn(o, k) && o[k]
  const kind = own(t.kinds, c.kind)
  const head = c.what === 'decision' ? t.needDec : own(t.heads, c.what) || c.what
  const name = label || row.who.charAt(0).toUpperCase() + row.who.slice(1)
  const wait = [name, row.at > 0 ? t.wait(dur(t, Math.max(0, Date.now() / 1000 - row.at))) : ''].filter(Boolean).join(' · ')

  return h(
    'li',
    { style: { ...line, ...flex('0.75rem'), padding: '1rem', listStyle: 'none' } },
    h('div', { style: { display: 'flex', alignItems: 'flex-start', gap: '0.75rem', minWidth: 0 } },
      h(Face, { who: row.who, name, src: face }),
      h('div', { style: flex('0.125rem', { flex: 1 }) },
        h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem', minWidth: 0 } },
          h('span', { dir: 'auto', style: { ...wrap, fontWeight: 600, fontSize: '1rem' } }, row.title || t.untitled),
          c.high ? h('span', { style: flag }, t.high) : null,
          project ? h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '0.25rem', ...muted, fontSize: '0.75rem', minWidth: 0 } },
            h('span', { 'aria-hidden': 'true', style: { flex: 'none', width: '0.5rem', height: '0.5rem', borderRadius: '50%', background: toneOf(project) } }),
            h('span', { dir: 'auto', style: wrap }, project)) : null),
        wait ? h('div', { dir: 'auto', style: { ...muted, ...wrap, fontSize: '0.8125rem' } }, wait) : null),
      row.asks ? h('span', { style: { ...flag, flex: 'none' } }, t.awaiting(row.asks)) : null),
    kind || head || c.why || c.said || c.groups.length
      ? h('div', { style: flex('0.5rem', { borderInlineStart: '3px solid var(--ui-accent, var(--ui-stroke-secondary))', borderRadius: '0.25rem', paddingInlineStart: '0.75rem' }) },
          c.why ? h('div', { dir: 'auto', style: { ...wrap, fontWeight: 700, borderInlineStart: `3px solid ${ORANGE}`, paddingInlineStart: '0.5rem' } }, c.why) : null,
          kind ? h('span', { style: { ...chip, alignSelf: 'flex-start', fontSize: '0.6875rem' } }, kind) : null,
          head ? h('div', { dir: 'auto', style: { ...wrap, fontWeight: 600 } }, head) : null,
          c.said ? h('div', { dir: 'auto', style: { ...wrap, whiteSpace: 'pre-line', fontSize: '0.875rem' } }, c.said) : null,
          c.groups.map((g, i) =>
            h('div', { key: i, style: flex('0.375rem') },
              g.letter || g.label
                ? h('div', { style: { display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 } },
                    g.letter ? h('span', { style: { flex: 'none', width: '1.25rem', height: '1.25rem', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.6875rem', fontWeight: 700, color: PRIMARY, background: 'transparent', border: `1px solid ${PRIMARY}` } }, g.letter) : null,
                    g.label ? h('span', { dir: 'auto', style: { ...wrap, fontWeight: 600 } }, g.label) : null)
                : null,
              h('ul', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 14rem), 1fr))', gap: '0.5rem', margin: 0, padding: 0 } }, g.opts.map(o =>
                h('li', { key: o.code, style: { ...line, display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 0.625rem', listStyle: 'none', minWidth: 0, ...(o.rec ? { borderColor: `color-mix(in srgb, ${GREEN} 60%, transparent)`, background: `color-mix(in srgb, ${GREEN} 10%, transparent)` } : null) } },
                  h('span', { style: { ...chip, flex: 'none', fontSize: '0.6875rem', fontWeight: 600 } }, o.code),
                  h('span', { dir: 'auto', style: { ...wrap, flex: 1, fontSize: '0.875rem' } }, o.text),
                  o.rec ? h('span', { style: { flex: 'none', color: PRIMARY, background: tint(GREEN, 22), borderRadius: '0.25rem', padding: '0 0.375rem', fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' } }, t.rec) : null))))))
      : null,
    c.extra ? h('div', { style: { ...muted, fontSize: '0.8125rem' } }, t.moreA(c.extra)) : null,
    // M574: a fact question can be answered here while the owner has unlocked it; everything else says it needs the console.
    !ans || ans.mode !== 'open' ? null
      : c.fact ? h(AnswerBox, { key: c.fact, askId: c.fact, ticketId: row.key, agent: name, title: row.title, full: c.full, go, t, left: ans.left })
      : c.like ? h('p', { style: { ...muted, margin: 0, fontSize: '0.8125rem' } }, t.ansNeeds)
      : null,
    go ? h('button', { type: 'button', style: { ...line, padding: '0.375rem 0.75rem', alignSelf: 'flex-start', cursor: 'pointer' }, ...ring, onClick: go }, t.answer) : null
  )
}

// The console opens a ticket at `?ticket=<id>`; built on the checked address only.
const ticketLink = (base, id) => {
  try {
    const u = new URL(base)

    u.searchParams.set('ticket', id)

    return safeUrl(u.href)
  } catch (err) {
    return null
  }
}

const bold = { fontWeight: 600, margin: 0 }
// A warning is louder than a note, and sits above the lists it qualifies.
const warn = { margin: 0, padding: '0.25rem 0 0.25rem 0.75rem', borderLeft: '3px solid var(--ui-text-secondary)' }
// Only a page's first state (loading, failed, refused) is a `status` that is announced; later notes are not read out on every refresh.
const noteIn = (body, t, role) => (k, style = muted) => body.push(h('p', { key: k, role, style }, t[k]))
const openBtn = (url, t, none) =>
  url
    ? h('button', { key: 'open', type: 'button', style: { ...line, padding: '0.375rem 0.75rem', alignSelf: 'flex-start', cursor: 'pointer' }, onClick: () => CTX && CTX.os.openExternal(url) }, t.open)
    : none ? h('p', { key: 'addr', style: { ...muted, margin: 0 } }, t[none]) : null
// `column`: the console centres its ticket list in a column of about 60rem; the other pages stay full width.
const shell = (title, intro, body, column) => {
  const inner = [
    h('h1', { key: 'h', style: { fontSize: '1.125rem', fontWeight: 600, margin: 0 } }, title),
    h('p', { key: 'i', style: { ...muted, margin: 0 } }, intro),
    h('div', { key: 'b', style: flex('0.75rem') }, body)
  ]

  return h('div', { style: flex('0.75rem', { height: '100%', overflow: 'auto', padding: '1.25rem' }) }, column ? h('div', { style: flex('0.75rem', { width: '100%', maxWidth: '60rem', marginInline: 'auto' }) }, ...inner) : inner)
}
const flex = (gap, extra) => ({ display: 'flex', flexDirection: 'column', gap, minWidth: 0, ...extra })
const ul = flex('0.5rem', { margin: 0, padding: 0 })

const ok = x => Boolean(x && x.owner)

function Page() {
  const t = useLang()
  const waiting = useWaiting()
  const tickets = useTickets()
  const unlock = useAnswers()
  const mode = modeOf(unlock)
  usePageAnswers(useScope())
  const data = waiting.data
  const tk = tickets.data
  const rows = data && data.owner && !data.unknown ? data.rows : []
  const tr = ok(tk) ? tk.rows : []
  const sr = ok(tk) ? tk.stuck.rows : []
  const nT = ok(tk) ? tk.total : 0
  const nS = ok(tk) ? tk.stuck.total : 0
  const body = []
  const stale = Boolean(waiting.isError || (data && data.partial))
  const tStale = Boolean(tickets.isError || (tk && tk.partial))
  const url = (data && data.url) || (tk && tk.url)
  const note = noteIn(body, t, 'status')
  const ans = { mode, left: mode === 'open' ? unlock.data.left : 0 }
  const both = Boolean(data && !data.owner && tk && !tk.owner)

  // The unlock closing (or not being readable) drops every draft and cancels a held answer.
  useEffect(() => {
    if (mode !== 'open') {
      ANS.drafts.clear()

      if (ANS.flow && ANS.flow.stage !== 'sending') {
        if (ANS.flow.stage === 'hold') cancelHold(true)
        else editing()
      }
    }
  }, [mode])

  // Every state says at least one sentence: loading, failed, refused, partial or all clear.
  if (waiting.isError && !data) note('error')
  else if (!data) note('loading')
  else if (!data.owner) note(both ? 'owner' : 'ownerChat')
  else if (data.unknown) note('unknown')
  else if (!rows.length && stale) note('error')

  if (tickets.isError && !tk) note('tixError')
  else if (!tk) data && note('loading')
  else if (!tk.owner) both || note('ownerTix')
  else if (!nT && !nS && tStale) note(tickets.isError ? 'tixError' : 'tixPartial')

  // A send that ended after its card was gone (answered elsewhere, or the list moved on) still says how it ended, once.
  const lost = ANS.last && !tr.some(r => r.card && r.card.fact === ANS.last.askId) ? ANS.last : null

  if (lost) body.push(h('p', { key: 'last', role: 'status', style: bold }, (lost.kind === 'ok' ? t.ansLastOk : lost.kind === 'unsure' ? t.ansLastUnsure : t.ansLastNo)(lost.title || t.untitled)))

  const count = []
  const lists = []
  const more = (k, n) => (n ? h('p', { key: k, style: muted }, (k === 'tm' ? t.moreT : t.more)(n)) : null)
  const group = (k, n, text, list, left) => {
    count.push(h('p', { key: k + 'c', role: 'status', style: bold }, text(n)))
    lists.push(
      h('ul', { key: k + 'l', style: ul }, list.map(row => {
        const link = url && ticketLink(url, row.key)

        if (row.card) return h(Card, { key: row.key, row, t, project: tk.projects && tk.projects.get(row.card.board), face: tk.faces && tk.faces.get(row.who), label: data && data.labels && data.labels.get(row.who), go: link ? () => CTX && CTX.os.openExternal(link) : null, ans })

        return h(Row, {
          key: row.key,
          row,
          sub: { untitled: t.untitled, view: t.view, line: row.line || [row.at > 0 ? t.asked(ago(t, row.at)) : '', row.asks ? t.asks(row.asks) : ''].filter(Boolean).join(' · ') },
          go: link && row.go !== false ? () => CTX && CTX.os.openExternal(link) : null
        })
      })),
      more(k + 'm', left)
    )
  }

  if (tr.length) group('t', nT, t.tix, tr, tk.more)
  if (sr.length) group('s', nS, t.stuck, sr, tk.stuck.more)

  if (rows.length) {
    group('c', rows.length, t.count, rows.map(r => ({ ...r, line: (r.began ? t.since : t.active)(ago(t, r.at)), go: false })), data.more)
  }

  if (count.length) {
    body.push(
      ...count,
      h('p', { key: 'hint', style: { ...muted, margin: 0 } }, t.hint),
      mode === 'locked' && tr.some(r => r.card && r.card.fact) ? h('p', { key: 'locked', style: muted }, t.ansLocked) : null,
      mode === 'open' ? h('p', { key: 'unlocked', role: 'status', style: bold }, unlock.data.left > 0 ? t.ansOpen(hhmm(unlock.data.until), unlock.data.left) : t.ansNone) : null,
      openBtn(url, t, 'noAddress'),
      stale || tStale ? h('p', { key: 'stale', role: 'status', style: warn }, t.stale) : null,
      ...lists
    )
  }

  // "Nothing" only when chat, tickets and stuck missions were all read whole and are all empty.
  if (data && data.owner && !data.unknown && !stale && ok(tk) && !tStale && !rows.length && !nT && !nS) note('empty')

  return shell(t.title, t.intro, body, true)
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

// Home: read only, a block each; a block that fails says one quiet line and the others still show.
function HomePage() {
  const t = useLang()
  const tickets = useTickets()
  const sq = useSquad()
  const home = useHome()
  const tk = tickets.data
  const d = sq.data
  const hm = home.data
  const body = []
  const calm = noteIn(body, t, 'status')
  const put = (k, s, style = muted) => body.push(h('p', { key: k, dir: 'auto', style: { ...style, ...wrap } }, s))
  const okT = ok(tk)
  const okS = Boolean(d && d.owner && !d.signedOut)
  const okH = Boolean(hm && hm.owner && !hm.signedOut)
  // A failed refresh keeps the old answer: it is shown with the same warning the other pages give.
  const stale = (tickets.isError && tk) || (okT && tk.partial) || (sq.isError && d) || (okS && (d.boards || d.partial)) || (home.isError && hm)
  const wait = okS ? d.waiting : 0
  const sure = okT && !tickets.isError && !tk.partial && okS && !sq.isError && !d.boards && d.colleague === false

  if (okH && hm.paused) put('hp', t.homePaused, warn)
  else if ((okH && hm.paused === null) || (home.isError && !hm)) put('hu', t.homeUnknown)

  if (stale) put('hx', t.stale, warn)

  if (!tk && !d && !hm && !tickets.isError && !sq.isError && !home.isError) calm('homeLoading')

  if (tickets.isError && !tk) calm('tixError')
  else if (tk && !tk.owner) calm('ownerTix')
  else if (okT) {
    if (tk.total) put('ht', t.tix(tk.total), bold)
    if (tk.stuck.total) put('hs', t.stuck(tk.stuck.total), bold)
    if (tk.total || tk.stuck.total) put('hw', t.homeSee)
  }

  if ((sq.isError && !d) || (d && d.signedOut)) calm('squadError')
  else if (d && !d.owner) calm('squadOwner')
  else if (okS) {
    if (d.people.length) put('hq', t.squadCount(d.people.length + d.more, d.active), bold)
    else calm(d.colleague === null ? 'squadUnsure' : d.colleague ? 'squadYou' : 'squadEmpty')
    if (wait) put('hk', t.homeAsk(d.boards ? wait + '+' : wait))
  }

  // "Nothing" only when every source was read whole and none has anything.
  if (sure && !tk.total && !tk.stuck.total && !wait) put('he', t.homeNone)

  if (home.isError && !hm) put('hf', t.homeBriefErr)
  else if (okH && hm.got === 'failed') put('hf', t.homeBriefErr)
  else if (okH && hm.got === 'none') put('hn', t.homeNoBrief)
  else if (okH && (hm.said || hm.status)) {
    // Older than a day and a bit: said so, and drawn quiet; the agent's words are quoted, never the page's own sentence.
    const old = hm.at > 0 && Date.now() / 1000 - hm.at > 93600
    const tone = old || hm.at <= 0 ? muted : {}

    put('hb', t.homeBrief(hm.at > 0 ? ago(t, hm.at) : '', old), { ...bold, ...tone })
    if (hm.status) put('hs2', t.homeStatus[hm.status], tone)
    if (hm.said) {
      put('hy', t.homeSays)
      put('hl', `“${hm.said}”`, { ...tone, margin: 0, borderLeft: '3px solid var(--ui-stroke-secondary)', paddingLeft: '0.75rem' })
    }
  }

  body.push(openBtn((okT && tk.url) || (okS && d.url) || null, t))

  return shell(t.homeTitle, t.homeIntro, body)
}

function Bar() {
  const t = useLang()
  const waiting = useWaiting()
  const tickets = useTickets()
  const data = waiting.data
  const tk = tickets.data
  const shown = (data && data.owner && !data.unknown ? data.rows.length : 0) + (ok(tk) ? tk.total + tk.stuck.total : 0)
  // The same lists the page shows (stale or not); a capped or unread part says "200+", never a count that is too low.
  const n = (data && data.more) || tickets.isError || (tk && tk.partial) ? `${shown}+` : shown

  return shown
    ? h('button', {
        type: 'button',
        style: { padding: '0 0.375rem', fontSize: '0.6875rem', color: 'var(--ui-text-tertiary)', cursor: 'pointer', whiteSpace: 'nowrap' },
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
    `${icon.map(s => s + '::before').join(',')}{content:'';position:absolute;inset:0;background:currentColor;mask:center/contain no-repeat;-webkit-mask:center/contain no-repeat}`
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
