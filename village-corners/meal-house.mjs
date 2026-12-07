/**
 * The Village Pet Meal-House.
 * Public-realm companions only. They do not speak.
 * Two may be out from one residence. A third is refused and is not moved elsewhere.
 * Leaf stays at 0.
 */

export const PUBLIC_REALM_CAP = 2

export const COMPANIONS = Object.freeze([
  Object.freeze({
    id: 'auditor',
    name: 'Auditor',
    kind: 'heron',
    residenceId: 'reeds',
    perch: 'Reed window',
    role: 'blue-grey heron by the reeds',
    speaking: false,
    realm: 'public',
    household: false,
    observation:
      'Auditor, a blue-grey heron, stands by the reeds. One leg is tucked. A bowl steams on the sill.',
  }),
  Object.freeze({
    id: 'tally',
    name: 'Tally',
    kind: 'census companion',
    residenceId: 'census',
    perch: 'Census cushion',
    role: 'census companion',
    speaking: false,
    realm: 'public',
    household: false,
    observation:
      'Tally, the census companion, rests by the book. One paw marks the count. The meal is quiet.',
  }),
  Object.freeze({
    id: 'footnote',
    name: 'Footnote',
    kind: 'owl',
    residenceId: 'watchtower',
    perch: 'Watchtower beam',
    role: 'watchtower companion',
    speaking: false,
    realm: 'public',
    household: false,
    observation:
      'Footnote keeps the watchtower perch and sits with a claim until it is cited. The owl does not speak.',
  }),
  Object.freeze({
    id: 'sir-errata',
    name: 'Sir Errata',
    kind: 'owl',
    residenceId: 'library',
    perch: 'Librarian ledge',
    role: 'librarian companion',
    speaking: false,
    realm: 'public',
    household: false,
    observation:
      'Sir Errata, the librarian companion, sits beside a miniature pencil-shaving jar. The ledge stays quiet.',
  }),
  Object.freeze({
    id: 'judge-owl-clerk',
    name: null,
    kind: 'owl',
    residenceId: 'bench',
    perch: "The Judge's perch",
    role: "the Judge's unnamed elderly owl clerk",
    speaking: false,
    realm: 'public',
    household: false,
    observation:
      "The Judge's unnamed elderly owl clerk perches beside a miniature pinecone gavel. The name stays open.",
  }),
])

export const RESIDENCES = Object.freeze([
  Object.freeze({ id: 'reeds', label: 'Reeds', perch: 'Reed window' }),
  Object.freeze({ id: 'census', label: 'Census', perch: 'Census cushion' }),
  Object.freeze({ id: 'watchtower', label: 'Watchtower', perch: 'Watchtower beam' }),
  Object.freeze({ id: 'library', label: 'Library', perch: 'Librarian ledge' }),
  Object.freeze({ id: 'bench', label: "The Judge's bench", perch: "The Judge's perch" }),
])

const SPEECH_KEYS = ['dialogue', 'speech', 'lines', 'bubble', 'quote']

export function companionById(id) {
  return COMPANIONS.find((item) => item.id === id) || null
}

export function displayName(companion) {
  if (!companion) return ''
  return companion.name || 'Unnamed owl clerk'
}

export function considerForMeal(entry) {
  if (!entry || typeof entry !== 'object') return { ok: false, reason: 'unknown' }
  if (entry.speaking !== false) return { ok: false, reason: 'speaking' }
  if (entry.household !== false) return { ok: false, reason: 'household' }
  if (entry.realm !== 'public') return { ok: false, reason: 'not-public-realm' }
  for (const key of SPEECH_KEYS) {
    if (entry[key]) return { ok: false, reason: 'speaking' }
  }
  const known = companionById(entry.id)
  if (!known) return { ok: false, reason: 'not-on-public-roster' }
  if (known.speaking !== false || known.household !== false || known.realm !== 'public') {
    return { ok: false, reason: 'roster' }
  }
  for (const key of SPEECH_KEYS) {
    if (known[key]) return { ok: false, reason: 'speaking' }
  }
  return { ok: true, companion: known }
}

export function openSupper() {
  const residences = {}
  for (const residence of RESIDENCES) {
    const companion = COMPANIONS.find((item) => item.residenceId === residence.id)
    residences[residence.id] = {
      id: residence.id,
      label: residence.label,
      perch: residence.perch,
      count: companion ? 1 : 0,
      seated: companion ? [companion.id] : [],
    }
  }
  return { cap: PUBLIC_REALM_CAP, residences }
}

function cloneHouse(house) {
  const residences = {}
  for (const [id, row] of Object.entries(house.residences)) {
    residences[id] = { ...row, seated: [...row.seated] }
  }
  return { cap: house.cap, residences }
}

export function stepOut(count, cap = PUBLIC_REALM_CAP) {
  if (!Number.isInteger(count) || count < 0 || !Number.isInteger(cap) || cap < 0) {
    return { ok: false, count: Number.isInteger(count) ? count : 0, cap, reason: 'invalid', moved: false }
  }
  if (count >= cap) {
    return { ok: false, count, cap, reason: 'public-realm-cap', moved: false }
  }
  return { ok: true, count: count + 1, cap, reason: 'admitted', moved: false }
}

export function capNotice() {
  return 'Refused. Two companions may be out from this residence. The third is not seated and is not moved to another residence.'
}

export function holdAnotherPlace(house, residenceId) {
  const row = house.residences[residenceId]
  if (!row) return { ok: false, reason: 'unknown-residence', house, moved: false }
  const stepped = stepOut(row.count, house.cap)
  if (!stepped.ok) {
    return {
      ok: false,
      reason: stepped.reason,
      house,
      residenceId,
      count: row.count,
      cap: house.cap,
      moved: false,
      notice: capNotice(),
    }
  }
  const next = cloneHouse(house)
  next.residences[residenceId] = { ...next.residences[residenceId], count: stepped.count }
  return {
    ok: true,
    house: next,
    residenceId,
    count: stepped.count,
    cap: house.cap,
    moved: false,
  }
}

export function releasePlace(house, residenceId) {
  const row = house.residences[residenceId]
  if (!row) return { ok: false, reason: 'unknown-residence', house, moved: false }
  if (row.count <= row.seated.length) {
    return { ok: true, already: true, house, count: row.count, cap: house.cap, residenceId, moved: false }
  }
  const next = cloneHouse(house)
  next.residences[residenceId] = { ...row, count: row.count - 1 }
  return { ok: true, house: next, count: row.count - 1, cap: house.cap, residenceId, moved: false }
}

export function seatNamed(house, companionId) {
  const companion = companionById(companionId)
  const gate = considerForMeal(companion)
  if (!gate.ok) return { ...gate, house, moved: false }
  const row = house.residences[companion.residenceId]
  if (!row) return { ok: false, reason: 'unknown-residence', house, moved: false }
  if (row.seated.includes(companionId)) {
    return { ok: true, already: true, house, count: row.count, cap: house.cap, residenceId: row.id, moved: false }
  }
  const nextCount = Math.max(row.count, row.seated.length + 1)
  if (row.seated.length >= house.cap || nextCount > house.cap) {
    return {
      ok: false,
      reason: 'public-realm-cap',
      house,
      count: row.count,
      cap: house.cap,
      residenceId: row.id,
      moved: false,
      notice: capNotice(),
    }
  }
  const next = cloneHouse(house)
  next.residences[row.id] = { ...row, count: nextCount, seated: [...row.seated, companionId] }
  return { ok: true, house: next, count: nextCount, cap: house.cap, residenceId: row.id, moved: false }
}

export function sendHome(house, companionId) {
  const companion = companionById(companionId)
  if (!companion) return { ok: false, reason: 'unknown-companion', house, moved: false }
  const row = house.residences[companion.residenceId]
  if (!row || !row.seated.includes(companionId)) {
    return {
      ok: true,
      already: true,
      house,
      count: row ? row.count : 0,
      cap: house.cap,
      residenceId: companion.residenceId,
      moved: false,
    }
  }
  const next = cloneHouse(house)
  next.residences[row.id] = { ...row, seated: [], count: 0 }
  return { ok: true, house: next, count: 0, cap: house.cap, residenceId: row.id, moved: false }
}

export function nextResidence(index, length, delta) {
  if (length <= 0) return 0
  return ((index + delta) % length + length) % length
}

function esc(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function paintRoom(house) {
  for (const companion of COMPANIONS) {
    const row = house.residences[companion.residenceId]
    const perch = document.getElementById(`perch-${companion.id}`)
    if (!perch || !row) continue
    const out = row.seated.includes(companion.id)
    perch.classList.toggle('is-out', out)
    perch.classList.toggle('is-home', !out)
    perch.setAttribute('aria-pressed', out ? 'true' : 'false')
    const bowl = document.getElementById(`second-${companion.residenceId}`)
    if (bowl) bowl.classList.toggle('is-held', row.count >= house.cap)
  }
}

function renderBoard(house, selected, note) {
  const tally = document.getElementById('tally')
  const placard = document.getElementById('placard')
  const status = document.getElementById('cap-status')
  if (!tally || !placard || !status) return
  const cards = RESIDENCES.map((residence) => {
    const row = house.residences[residence.id]
    const companion = COMPANIONS.find((item) => item.residenceId === residence.id)
    const name = displayName(companion)
    const beads = [0, 1]
      .map((slot) => `<span class="bead${slot < row.count ? ' is-filled' : ''}" aria-hidden="true"></span>`)
      .join('')
    const seated = row.seated.includes(companion.id)
    const actions = []
    if (!seated) {
      actions.push(
        `<button type="button" data-action="seat" data-residence="${esc(residence.id)}" data-companion="${esc(companion.id)}">Seat ${esc(name)}</button>`,
      )
    } else {
      actions.push(
        `<button type="button" data-action="home" data-residence="${esc(residence.id)}" data-companion="${esc(companion.id)}">Send home</button>`,
      )
    }
    if (row.count > row.seated.length) {
      actions.push(
        `<button type="button" data-action="release" data-residence="${esc(residence.id)}">Release the second place</button>`,
      )
    }
    if (row.count < house.cap) {
      actions.push(
        `<button type="button" data-action="second" data-residence="${esc(residence.id)}">Hold a second place</button>`,
      )
    } else {
      actions.push(
        `<button type="button" data-action="third" data-residence="${esc(residence.id)}">Ask for a third</button>`,
      )
    }
    return `<article class="residence${residence.id === selected ? ' is-selected' : ''}" data-residence="${esc(residence.id)}">
      <header>
        <h3>${esc(residence.label)}</h3>
        <p class="count"><span data-count="${row.count}">${row.count}</span> / ${house.cap}</p>
      </header>
      <div class="beads" role="img" aria-label="${esc(row.count)} of ${house.cap} places held">${beads}</div>
      <p class="who">${esc(name)}</p>
      <p class="perch-name">${esc(residence.perch)}</p>
      <div class="actions">${actions.join('')}</div>
    </article>`
  })
  tally.innerHTML = cards.join('')
  const companion = COMPANIONS.find((item) => item.residenceId === selected)
  const row = house.residences[selected]
  placard.innerHTML = `<p class="kicker">Quiet placard</p><h2>${esc(displayName(companion))}</h2><p>${esc(companion.observation)}</p><p class="meta">${esc(row.perch)} · ${row.count} of ${house.cap} public-realm places</p>`
  status.textContent = note
}

export function bootMealHouse(doc = globalThis.document) {
  let house = openSupper()
  let selected = RESIDENCES[0].id
  let note = ''

  function apply(result, residenceId) {
    if (result.house) house = result.house
    selected = residenceId || selected
    note = result.ok ? '' : result.notice || ''
    paintRoom(house)
    renderBoard(house, selected, note)
  }

  function onClick(event) {
    const button = event.target.closest('button')
    if (!button) return
    const residenceId = button.dataset.residence
    const action = button.dataset.action
    if (action === 'seat') apply(seatNamed(house, button.dataset.companion), residenceId)
    if (action === 'home') apply(sendHome(house, button.dataset.companion), residenceId)
    if (action === 'second' || action === 'third') apply(holdAnotherPlace(house, residenceId), residenceId)
    if (action === 'release') apply(releasePlace(house, residenceId), residenceId)
  }

  doc.getElementById('tally').addEventListener('click', onClick)
  for (const companion of COMPANIONS) {
    const perch = doc.getElementById(`perch-${companion.id}`)
    if (!perch) continue
    const toggle = () => {
      const row = house.residences[companion.residenceId]
      const seated = row.seated.includes(companion.id)
      apply(seated ? sendHome(house, companion.id) : seatNamed(house, companion.id), companion.residenceId)
    }
    perch.addEventListener('click', toggle)
    perch.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        toggle()
      }
    })
  }

  doc.addEventListener('keydown', (event) => {
    if (event.target.closest('button, a, input, textarea')) return
    const ids = RESIDENCES.map((item) => item.id)
    const index = ids.indexOf(selected)
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault()
      selected = ids[nextResidence(index, ids.length, 1)]
      note = ''
      renderBoard(house, selected, note)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault()
      selected = ids[nextResidence(index, ids.length, -1)]
      note = ''
      renderBoard(house, selected, note)
    } else if (event.key === '+' || event.key === '=') {
      event.preventDefault()
      apply(holdAnotherPlace(house, selected), selected)
    } else if (event.key === 'Enter') {
      const companion = COMPANIONS.find((item) => item.residenceId === selected)
      const row = house.residences[selected]
      event.preventDefault()
      apply(
        row.seated.includes(companion.id) ? sendHome(house, companion.id) : seatNamed(house, companion.id),
        selected,
      )
    }
  })

  paintRoom(house)
  renderBoard(house, selected, note)
}

const inBrowser = typeof document !== 'undefined' && document.getElementById('meal-house')
if (inBrowser) bootMealHouse(document)
