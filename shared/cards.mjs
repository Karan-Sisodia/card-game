export const elements = {
  ember: { name: 'Ember', symbol: '♨', beats: 'grove' },
  tide: { name: 'Tide', symbol: '≋', beats: 'ember' },
  grove: { name: 'Grove', symbol: '❋', beats: 'tide' },
}

export const cards = [
  { id: 'cinder', name: 'Cinder Drake', type: 'ember', hp: 100, power: 24, skill: 'Wildfire', effect: 'burst', amount: 35, detail: 'Deal 35 base damage.' },
  { id: 'reef', name: 'Reef Titan', type: 'tide', hp: 120, power: 20, skill: 'Tidal Guard', effect: 'guard', amount: 26, detail: 'Block up to 26 damage from the next hit.' },
  { id: 'moss', name: 'Mosswarden', type: 'grove', hp: 110, power: 21, skill: 'Verdant Mend', effect: 'heal', amount: 36, detail: 'Restore up to 36 HP.' },
  { id: 'ash', name: 'Ashwing', type: 'ember', hp: 90, power: 23, skill: 'Phoenix Heart', effect: 'heal', amount: 32, detail: 'Restore up to 32 HP.' },
  { id: 'abyss', name: 'Abyss Ray', type: 'tide', hp: 95, power: 23, skill: 'Undertow', effect: 'drain', amount: 25, detail: 'Deal 25 base damage and heal for half the damage dealt.' },
  { id: 'thorn', name: 'Thornblade', type: 'grove', hp: 95, power: 25, skill: 'Briar Drain', effect: 'drain', amount: 27, detail: 'Deal 27 base damage and heal for half the damage dealt.' },
]

export function cardById(id) {
  return cards.find((card) => card.id === id)
}

export function makeTeam(ids) {
  return ids.map((id) => ({ id, hp: cardById(id).hp, guard: 0, used: false }))
}

export function multiplier(from, to) {
  if (elements[from].beats === to) return 1.5
  if (elements[to].beats === from) return 0.75
  return 1
}
