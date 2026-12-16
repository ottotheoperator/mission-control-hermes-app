// desktop/plugin.js - the console's first native page in the Hermes app: "Waiting for you".
//
// READ ONLY, on purpose. It lists which agents have an approval or a question open in a conversation this console started, what the
// conversation is called and when it started (Hermes 1.0 does not say since when it waits), and says where to answer. It never answers: the answer goes through the console's chat,
// which holds the passkey rule, the wrong-conversation guard and the "may not have arrived" notice, and this file has no copy of them.
//
// Data: the console's own GET routes through ctx.rest and Hermes' `session.active_list` through host.request. Server and agent text is only
// ever a React child; no innerHTML, no eval, no fetch, no import beyond the two the loader allows.

// A namespace import: an older app missing an export gives `undefined`, where a named import would fail the whole load.
import * as SDK from '@hermes/plugin-sdk'
import { createElement as h } from 'react'

// The installer renames this id in the copy; ctx.rest reaches the console of the same name.
const ID = 'mission-control'
const { ROUTES_AREA, SIDEBAR_NAV_AREA, STATUSBAR_AREAS, THEMES_AREA, host, useQuery } = SDK
// Two installed copies must not share an address or name: both come from the id.
const TAG = ID.split('-').slice(2).join('-') // the id is two words, then whatever the installer added
const PATH = `/${ID}-waiting`
const SUFFIX = TAG ? ` (${TAG})` : ''
const EVERY = 30000
const MAX_ROWS = 200
const MAX_TITLE = 200
const MAX_LABEL = 100
const CHUNK = 4
const LIMIT = 15000

const plural = (one, other) => n => (n === 1 ? one : other.replace('{n}', n))

const STRINGS = {
  en: {
    title: 'Waiting for you',
    themeLabel: 'Mission Control paper',
    themeNote: 'The console\'s look: warm paper and ink, light and dark. Colours and fonts only.',
    intro: 'Approvals and questions your agents asked in the Mission Control chat and that are still open.',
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
    owner: 'The list of waiting conversations is only shown to the owner.',
    bar: n => `${n} waiting`,
    more: n => `+${n} more not shown`,
    ago: { now: 'a moment ago', min: n => `${n} min ago`, hour: n => `${n} h ago`, day: n => `${n} d ago` }
  },
  nl: {
    title: 'Wacht op jou',
    themeLabel: 'Mission Control papier',
    themeNote: 'De look van de console: warm papier en inkt, licht en donker. Alleen kleuren en lettertypes.',
    intro: 'Goedkeuringen en vragen die je agenten in de Mission Control-chat stelden en die nog openstaan.',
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
    owner: 'De lijst met wachtende gesprekken is alleen voor de eigenaar.',
    bar: n => (n === 1 ? '1 wacht' : `${n} wachten`),
    more: n => `+${n} niet getoond`,
    ago: { now: 'zojuist', min: n => `${n} min geleden`, hour: n => `${n} u geleden`, day: n => `${n} d geleden` }
  },
  fr: {
    title: 'Attend votre réponse',
    themeLabel: 'Mission Control papier',
    themeNote: "L’apparence de la console : papier chaud et encre, clair et sombre. Couleurs et polices seulement.",
    intro: "Approbations et questions que vos agents ont posées dans le chat de Mission Control et qui sont encore ouvertes.",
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
    owner: 'La liste des conversations en attente est réservée au propriétaire.',
    bar: n => `${n} en attente`,
    more: n => `+${n} de plus, non affichées`,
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
// A hung request ends as a failed read (shown as "could not be read, will retry"), never as "Looking for what waits..." for ever.
const within = promise =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timed out')), LIMIT)

    promise.then(
      v => (clearTimeout(timer), resolve(v)),
      e => (clearTimeout(timer), reject(e))
    )
  })
const get = path => within(CTX.rest(path, { method: 'GET' }))
const isObj = v => Boolean(v) && typeof v === 'object'
const text = v => (typeof v === 'string' || typeof v === 'number' ? String(v) : '')
// The REST door throws "<status>: <body>" with an integer `statusCode`; Electron wraps it as "Error invoking remote method ...: Error: 403: ...".
const statusOf = err => {
  const n = Number(isObj(err) && (err.statusCode || err.status))

  return n > 0 ? n : Number((/(?:^|Error:\s*)(?:HTTP\s*)?(\d{3})\b/.exec(String((isObj(err) && err.message) || err || '')) || [])[1]) || 0
}

// A person Hermes does not serve from this connection (another profile's runtime, one that is draining) is skipped, not a failed read.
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

const NOTHING = { rows: [], more: 0, url: null, owner: true, partial: false, unknown: false }

// One person's waiting conversations, as {rows} (or {skip}, {partial}, {denied}). An unexpected answer shape is a failed read, never an empty one.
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

// One look: the people, then the owner probe (first, so a colleague is told so even when nothing waits), then per person what waits.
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

  for (const p of people.profiles) {
    if (!isObj(p) || typeof p.name !== 'string' || !p.name || named.has(p.name)) continue

    named.add(p.name)
    names.push({ name: p.name, label: (text(isObj(p.look) && p.look.label) || text(p.display_name) || p.name).slice(0, MAX_LABEL) })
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

  let url = null

  if (rows.length) {
    try {
      const status = await get('/ticket-notify/status')

      url = safeUrl(isObj(status) && typeof status.console_url === 'string' ? status.console_url : '')
    } catch (err) {
      url = null
    }
  }

  return { rows, more, url, owner, partial, unknown: names.length > 0 && answered === 0 }
}

const useWaiting = () =>
  useQuery({ queryKey: [ID, 'waiting'], queryFn: look, refetchInterval: EVERY, retry: 1 })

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

function Row({ row, t }) {
  return h(
    'li',
    { style: { ...line, padding: '0.75rem', listStyle: 'none', minWidth: 0 } },
    h('div', { dir: 'auto', style: { ...wrap, fontWeight: 600 } }, row.who),
    h('div', { dir: 'auto', style: wrap }, row.title || t.untitled),
    h('div', { style: { ...muted, fontSize: '0.8125rem' } }, (row.began ? t.since : t.active)(ago(t, row.at)))
  )
}

function Page() {
  const t = useLang()
  const waiting = useWaiting()
  const data = waiting.data
  const rows = data ? data.rows : []
  let body

  // A failed read: the last known list stays, marked; "nothing waits" is never said then.
  const stale = Boolean(waiting.isError || (data && data.partial))

  if (waiting.isError && !data) body = h('p', { style: muted }, t.error)
  else if (!data) body = h('p', { style: muted }, t.loading)
  else if (!data.owner) body = h('p', { style: muted }, t.owner)
  else if (data.unknown) body = h('p', { style: muted }, t.unknown)
  else if (!rows.length) body = h('p', { role: 'status', style: muted }, stale ? t.error : t.empty)
  else {
    body = h(
      'div',
      { style: { display: 'flex', flexDirection: 'column', gap: '0.75rem', minWidth: 0 } },
      h('p', { role: 'status', style: { fontWeight: 600, margin: 0 } }, t.count(rows.length)),
      h('p', { style: { ...muted, margin: 0 } }, t.hint),
      data.url
        ? h('button', {
            type: 'button',
            style: { ...line, padding: '0.375rem 0.75rem', alignSelf: 'flex-start', cursor: 'pointer' },
            onClick: () => CTX && CTX.os.openExternal(data.url)
          }, t.open)
        : h('p', { style: { ...muted, margin: 0 } }, t.noAddress),
      stale
        ? h('p', { role: 'status', style: { margin: 0, padding: '0.25rem 0 0.25rem 0.75rem', borderLeft: '3px solid var(--ui-text-secondary)' } }, t.stale)
        : null,
      h('ul', { style: { display: 'flex', flexDirection: 'column', gap: '0.5rem', margin: 0, padding: 0 } },
        rows.map(row => h(Row, { key: row.key, row, t }))),
      data.more ? h('p', { style: muted }, t.more(data.more)) : null
    )
  }

  return h(
    'div',
    { style: { height: '100%', overflow: 'auto', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', minWidth: 0 } },
    h('h1', { style: { fontSize: '1.125rem', fontWeight: 600, margin: 0 } }, t.title),
    h('p', { style: { ...muted, margin: 0 } }, t.intro),
    body
  )
}

function Bar() {
  const t = useLang()
  const waiting = useWaiting()
  const data = waiting.data
  const shown = data && data.owner && !data.unknown ? data.rows.length : 0
  // The same list the page shows (stale or not); a capped list says "200+", never a count that is too low.
  const n = data && data.more ? `${shown}+` : shown

  return shown
    ? h('button', {
        type: 'button',
        style: { padding: '0 0.375rem', fontSize: '0.6875rem', color: 'var(--ui-text-tertiary)', cursor: 'pointer', whiteSpace: 'nowrap' },
        onClick: () => host.navigate(PATH)
      }, t.bar(n))
    : null
}

export default {
  id: ID,
  name: `Mission Control${SUFFIX}`,
  register(ctx) {
    CTX = ctx
    ctx.onDispose(() => {
      if (CTX === ctx) CTX = null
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

      if (STATUSBAR_AREAS && STATUSBAR_AREAS.right) {
        attempt(() => ctx.register({ id: 'waiting', area: STATUSBAR_AREAS.right, order: 120, render: () => h(Bar, null) }))
      }
    }

    // Label and theme name are plain data: written at load, again once the console's language is read.
    let drop = null
    let dropTheme = null
    const row = lang => {
      if (drop) drop()
      if (dropTheme) dropTheme()
      drop = dropTheme = null

      if (THEMES_AREA) {
        dropTheme = attempt(() => ctx.register({
          id: 'theme',
          area: THEMES_AREA,
          data: { name: ID, label: STRINGS[lang].themeLabel + SUFFIX, description: STRINGS[lang].themeNote, colors: PAPER, darkColors: INK, typography: FONTS }
        }))
      }

      if (SIDEBAR_NAV_AREA && typeof useQuery === 'function') {
        drop = attempt(() => ctx.register({ id: 'nav', area: SIDEBAR_NAV_AREA, data: { path: PATH, label: STRINGS[lang].title + SUFFIX, codicon: 'bell' } }))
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
