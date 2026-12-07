/**
 * Proposed pet roster. Not affirmed.
 * A pet is a note on exactly one estate, not a holding and not an E-id.
 * Leaf stays at 0. These rules wait for the Hearth Council.
 * Ruled by the Keeper, Nov 17, 2026.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

function rosterPath() {
  return join(dirname(fileURLToPath(import.meta.url)), 'pets.json')
}

function fail(reason) {
  return { ok: false, reason }
}

function askedId(args) {
  return args?.familiarId ?? args?.petId
}

function findPet(roster, petId) {
  return roster.pets.find((item) => item.id === petId) || null
}

function timed(at) {
  return typeof at === 'string' && at.trim().length > 0 && !/[\r\n]/.test(at)
}

export function atMostOneEstate(roster) {
  if (!roster || !Array.isArray(roster.pets)) return false
  const seen = new Set()
  for (const pet of roster.pets) {
    if (!pet || typeof pet.id !== 'string' || seen.has(pet.id)) return false
    seen.add(pet.id)
    if (Array.isArray(pet.estate)) return false
    if (Array.isArray(pet.estates) && pet.estates.length > 1) return false
  }
  return true
}

export function openRoster(data) {
  const source = data ?? JSON.parse(readFileSync(rosterPath(), 'utf8'))
  const roster = structuredClone(source)
  if (!atMostOneEstate(roster)) throw new Error('A familiar has at most one estate.')
  return roster
}

export function petsOn(roster, estate) {
  return roster.pets.filter((pet) => pet.estate === estate)
}

export function giftPet(roster, args = {}) {
  if (!findPet(roster, askedId(args))) return fail('no-pet')
  return fail('no-gift')
}

export function transferPet(roster, args = {}) {
  if (!findPet(roster, askedId(args))) return fail('no-pet')
  return fail('no-transfer')
}

export function letGo(roster, args = {}) {
  const { estate, at } = args
  const petId = askedId(args)
  const pet = findPet(roster, petId)
  if (!pet) return fail('no-pet')
  if (!timed(at)) return fail('time')
  if (pet.estate == null) return fail('unassigned')
  if (estate !== pet.estate) return fail('not-holder')
  const from = pet.estate
  pet.estate = null
  roster.history.push({ kind: 'let-go', at, petId: pet.id, estate: from })
  return { ok: true, reason: null }
}

export function issuedEstates(roster) {
  if (!Array.isArray(roster?.issued)) return []
  return roster.issued.filter((id) => Number.isInteger(id) && id >= 0)
}

export function issueEstate(roster, id) {
  if (!Number.isInteger(id) || id < 0) return fail('no-estate')
  if (!Array.isArray(roster.issued)) roster.issued = []
  if (!roster.issued.includes(id)) roster.issued.push(id)
  return { ok: true, reason: null }
}

export function claimPet(roster, args = {}) {
  const { estate, at } = args
  const petId = askedId(args)
  const pet = findPet(roster, petId)
  if (!pet) return fail('no-pet')
  if (!timed(at)) return fail('time')
  if (!Number.isInteger(estate) || estate < 0 || !issuedEstates(roster).includes(estate)) return fail('no-estate')
  if (pet.estate != null) return fail('no-transfer')
  pet.estate = estate
  roster.history.push({ kind: 'pick-up', at, petId: pet.id, estate })
  return { ok: true, reason: null }
}

export const familiarsOn = petsOn
export const giftFamiliar = giftPet
export const transferFamiliar = transferPet
export const claimFamiliar = claimPet
export const openFamiliars = openRoster
export const atMostOneFamiliar = atMostOneEstate

export function companionName(being) {
  if (!being) return null
  return being.familiarName ?? being.petName ?? null
}
