import { cardById, makeTeam, multiplier } from '../shared/cards.mjs'

export function lockTeam(state, seat, ids) {
  if (state.teams[seat]) throw new Error('Your team is already locked.')
  if (!Array.isArray(ids) || ids.length !== 3 || new Set(ids).size !== 3 || !ids.every(cardById)) {
    throw new Error('Choose exactly three different cards.')
  }
  state.teams[seat] = makeTeam(ids)
  if (state.teams.every(Boolean)) {
    state.phase = 'battle'
    state.log.push('Both teams are ready. The duel begins!')
  }
}

export function playTurn(state, seat, { move, target }) {
  if (state.phase !== 'battle' || state.turn !== seat) throw new Error('Wait for your turn.')
  const foe = 1 - seat
  const team = state.teams[seat]
  const attacker = team[state.active[seat]]
  const defender = state.teams[foe][state.active[foe]]
  const card = cardById(attacker.id)
  const enemy = cardById(defender.id)

  if (move === 'switch') {
    if (!team[target]?.hp || !Number.isInteger(target) || state.active[seat] === target) {
      throw new Error('Choose a living reserve card.')
    }
    state.active[seat] = target
    state.log.push(card.name + ' tagged in ' + cardById(team[target].id).name + '.')
  } else if (move === 'attack' || move === 'skill') {
    if (move === 'skill' && attacker.used) throw new Error('This ability has already been used.')
    const effect = move === 'skill' ? card.effect : 'attack'
    const label = move === 'skill' ? card.skill : 'Strike'
    if (move === 'skill') attacker.used = true

    if (effect === 'heal') {
      const restored = Math.min(card.amount, card.hp - attacker.hp)
      attacker.hp += restored
      state.log.push(card.name + ' used ' + label + ' and restored ' + restored + ' HP.')
    } else if (effect === 'guard') {
      attacker.guard = card.amount
      state.log.push(card.name + ' used ' + label + ' and gained ' + card.amount + ' guard.')
    } else {
      const modifier = multiplier(card.type, enemy.type)
      const damage = Math.round((move === 'attack' ? card.power : card.amount) * modifier)
      const blocked = Math.min(defender.guard, damage)
      const dealt = Math.min(defender.hp, damage - blocked)
      defender.hp -= dealt
      defender.guard = 0
      const restored = effect === 'drain' ? Math.min(card.hp - attacker.hp, Math.floor(dealt / 2)) : 0
      attacker.hp += restored
      const matchup = modifier > 1 ? ' Elemental advantage!' : modifier < 1 ? ' Elemental resistance.' : ''
      state.log.push(card.name + ' used ' + label + ' for ' + dealt + ' damage.' + matchup +
        (blocked ? ' ' + blocked + ' blocked.' : '') + (restored ? ' Restored ' + restored + ' HP.' : ''))
      if (!defender.hp) {
        state.log.push(enemy.name + ' was knocked out.')
        const next = state.teams[foe].findIndex((member) => member.hp > 0)
        if (next === -1) {
          state.phase = 'finished'
          state.winner = seat
        } else {
          state.active[foe] = next
          state.log.push(cardById(state.teams[foe][next].id).name + ' entered the arena.')
        }
      }
    }
  } else {
    throw new Error('Choose a valid move.')
  }

  state.turn = foe
  state.log = state.log.slice(-16)
}
