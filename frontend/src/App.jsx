import { useEffect, useRef, useState } from 'react'
import Home from './pages/Home.jsx'
import { CardArt } from './components/Card.jsx'
import { cardById, elements, multiplier } from '../../shared/cards.mjs'

async function api(path, body) {
  const response = await fetch('/api/' + path, body === undefined ? { cache: 'no-store' } : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'The arena is unavailable.')
  return data
}

function Account({ initial, onClose, onSuccess }) {
  const [mode, setMode] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dialog = useRef(null)
  useEffect(() => {
    dialog.current.showModal()
  }, [])

  async function submit(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError('')
    try {
      onSuccess((await api(mode, values)).player)
    } catch (issue) {
      setError(issue.message)
    } finally {
      setBusy(false)
    }
  }

  return <dialog ref={dialog} className="panel auth" onClose={onClose}>
    <button className="remove close" onClick={onClose} aria-label="Close">×</button>
    <h2>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h2>
    <form onSubmit={submit}>
      {mode === 'signup' && <label>Name<input name="name" autoComplete="nickname" required maxLength={32} /></label>}
      <label>Email<input type="email" name="email" autoComplete="email" required maxLength={254} /></label>
      <label>Password<input type="password" name="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
        required minLength={8} maxLength={128} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary full" disabled={busy}>{mode === 'signup' ? 'Sign up' : 'Sign in'}</button>
    </form>
    <button className="text-button" disabled={busy} onClick={() => {
      setMode(mode === 'signup' ? 'login' : 'signup')
      setError('')
    }}>{mode === 'signup' ? 'Already have an account? Sign in' : 'New to the arena? Sign up'}</button>
  </dialog>
}

function Invite({ duel, onJoin, busy }) {
  const [copied, setCopied] = useState(false)
  const url = new URL(location.pathname, location.origin)
  url.searchParams.set('duel', duel.id)

  async function copy() {
    try {
      await navigator.clipboard.writeText(url.href)
      setCopied(true)
    } catch {
      const input = document.getElementById('invite-link')
      input.focus()
      input.select()
    }
  }

  return <section className="panel lobby">
    <div>
      <p className="eyebrow">FRIEND DUEL</p>
      <h2>{duel.seat === null ? duel.names[0] + ' invited you' : duel.names[1] ? duel.names.join(' vs. ') : 'Waiting for your friend'}</h2>
      {duel.seat !== null && <p>{duel.ready[duel.seat] ? 'Your team is locked.' : 'Choose and lock in three cards.'} {duel.names[1] && (duel.ready[1 - duel.seat] ? 'Your opponent is ready.' : 'Your opponent is choosing cards.')}</p>}
    </div>
    {duel.seat === null ? <button className="primary" disabled={busy} onClick={onJoin}>Join duel ↗</button> :
      <div className="share"><input id="invite-link" aria-label="Friend invite link" value={url.href} readOnly onFocus={(event) => event.target.select()} />
        <button className="secondary" onClick={copy}>{copied ? 'Copied!' : 'Copy link'}</button></div>}
  </section>
}

function Fighter({ name, team, active }) {
  const member = team[active]
  const card = cardById(member.id)
  return <section className={'panel fighter ' + card.type}>
    <div className="fighter-heading"><h3>{name}</h3><span className="card-type">{elements[card.type].symbol} {elements[card.type].name}</span></div>
    <CardArt card={card} />
    <h2>{card.name}</h2>
    <p>{member.hp} / {card.hp} HP {member.guard > 0 && ' · ' + member.guard + ' guard'}</p>
    <progress aria-label={card.name + ' health'} value={member.hp} max={card.hp} />
    <div className="reserves">{team.map((unit, index) => <span key={unit.id} className={index === active ? 'active' : ''}
      aria-current={index === active ? 'true' : undefined}>{cardById(unit.id).name} · {unit.hp} HP</span>)}</div>
  </section>
}

function Battle({ duel, onMove, busy }) {
  const { seat, teams, active, names } = duel
  const rival = 1 - seat
  const member = teams[seat][active[seat]]
  const card = cardById(member.id)
  const opponent = cardById(teams[rival][active[rival]].id)
  const finished = duel.phase === 'finished'
  const canPlay = !finished && duel.turn === seat && !busy
  const mod = multiplier(card.type, opponent.type)
  return <section className="arena">
    <div className="arena-title"><p className="eyebrow">FRIEND DUEL</p>
      <h1 aria-live="polite">{finished ? (duel.winner === seat ? 'Victory!' : 'Defeat') : duel.turn === seat ? 'Your move' : names[rival] + '’s move'}</h1>
    </div>
    <div className="fighters">
      <Fighter name={names[seat] + ' (you)'} team={teams[seat]} active={active[seat]} />
      <Fighter name={names[rival]} team={teams[rival]} active={active[rival]} />
    </div>
    {!finished && <div className="panel moves">
      <button className="primary" disabled={!canPlay} onClick={() => onMove('attack')}>
        Strike · {Math.round(card.power * mod)} damage
      </button>
      <button className="secondary" disabled={!canPlay || member.used} onClick={() => onMove('skill')}>
        {card.skill}{member.used ? ' · Used' : ''}
      </button>
      {teams[seat].map((unit, index) => index !== active[seat] && unit.hp > 0 &&
        <button className="secondary" key={unit.id} disabled={!canPlay} onClick={() => onMove('switch', index)}>
          Switch to {cardById(unit.id).name}
        </button>)}
      <p>{card.detail} Switching uses your turn.</p>
    </div>}
    {finished && <a className="primary" href={location.pathname}>Create another duel ↗</a>}
    <section className="panel battle-log"><h2>Battle log</h2><ol aria-live="polite">{[...duel.log].reverse().map((entry, index) =>
      <li key={duel.log.length - index + entry}>{entry}</li>)}</ol></section>
  </section>
}

export default function App() {
  const [player, setPlayer] = useState(null)
  const [checking, setChecking] = useState(true)
  const [duelId, setDuelId] = useState(() => new URLSearchParams(location.search).get('duel'))
  const [duel, setDuel] = useState(null)
  const [selection, setSelection] = useState([])
  const [account, setAccount] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [connection, setConnection] = useState('')
  const createAfterLogin = useRef(false)

  useEffect(() => {
    let current = true
    api('me').then(({ player }) => { if (current) setPlayer(player) })
      .catch(() => { if (current) setError('Could not connect to the arena. Refresh to try again.') })
      .finally(() => { if (current) setChecking(false) })
    return () => { current = false }
  }, [])

  useEffect(() => {
    if (!player || !duelId) return
    let current = true
    let timer
    async function refresh() {
      try {
        if (!document.hidden) {
          const next = await api('duels/' + encodeURIComponent(duelId))
          if (current) {
            setConnection('')
            setDuel((previous) => previous?.id === next.id && previous.version > next.version ? previous : next)
            if (next.phase === 'finished') return
          }
        }
      } catch (issue) {
        if (current) setConnection(issue.message)
      }
      if (current) timer = setTimeout(refresh, document.hidden ? 8000 : 3000)
    }
    refresh()
    return () => { current = false; clearTimeout(timer) }
  }, [player, duelId])

  async function run(action) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (issue) {
      setError(issue.message)
    } finally {
      setBusy(false)
    }
  }

  function update(next) {
    setDuel((previous) => previous?.id === next.id && previous.version > next.version ? previous : next)
  }

  function create() {
    return run(async () => {
      const next = await api('duels', {})
      const url = new URL(location.href)
      url.searchParams.set('duel', next.id)
      history.replaceState(null, '', url)
      setDuelId(next.id)
      update(next)
      update(await api('duels/' + next.id + '/team', { cards: selection }))
    })
  }

  function start() {
    if (player) create()
    else {
      createAfterLogin.current = true
      setAccount('signup')
    }
  }

  const inBattle = duel && duel.phase !== 'lobby'
  const showBuilder = !duelId || (duel && duel.seat !== null && !duel.ready[duel.seat])
  return <>
    <header className="site-header"><div className="wrap navigation">
      <a className="brand" href={location.pathname}><span aria-hidden="true">✦</span> VEYRA <small>ARENA</small></a>
      <div className="account-actions">
        {player ? <><span className="player-name">{player.name}</span><button className="secondary" disabled={busy} onClick={() => run(async () => {
          await api('logout', {})
          setDuel(null)
          setConnection('')
          setPlayer(null)
        })}>Sign out</button></> :
          <><button className="text-button" onClick={() => setAccount('login')}>Sign in</button>
            <button className="secondary" onClick={() => setAccount('signup')}>Sign up</button></>}
      </div>
    </div></header>

    <main className="wrap">
      {!duelId && <section className="hero">
        <div className="hero-copy"><p className="eyebrow"><span aria-hidden="true">✦</span> ELEMENTAL CARD DUELS</p>
          <h1>Three cards.<br /><em>One champion.</em></h1>
          <p>Build a team of elemental creatures, send a friend your link, and outplay them in a turn-based duel.</p>
        </div>
      </section>}
      {error && <p className="error" role="alert">{error}</p>}
      {connection && <p className="error" role="status">{connection} <a href={location.pathname}>Back to roster</a></p>}
      {duelId && !duel && !connection && <section className="panel lobby">
        <div><p className="eyebrow">FRIEND DUEL</p><h2>{checking || player ? 'Opening your duel…' : 'You have a duel invite'}</h2>
          {!checking && !player && <p>Sign in or create an account to join.</p>}</div>
        {!checking && !player && <button className="primary" onClick={() => setAccount('signup')}>Sign up to join ↗</button>}
      </section>}
      {duel && !inBattle && <Invite duel={duel} onJoin={() => run(async () => {
        update(await api('duels/' + duel.id + '/join', {}))
      })} busy={busy} />}
      {showBuilder && <Home selection={selection} setSelection={setSelection} busy={busy || checking}
        action={duel ? 'Lock in team' : 'Create friend duel'}
        onSubmit={duel ? () => run(async () => update(await api('duels/' + duel.id + '/team', { cards: selection }))) : start} />}
      {inBattle && <Battle duel={duel} busy={busy} onMove={(move, target) => run(async () => {
        update(await api('duels/' + duel.id + '/move', { move, target, version: duel.version }))
      })} />}
    </main>
    <footer className="wrap footer"><span>✦ VEYRA ARENA</span><span>Private 1v1 card duels</span></footer>
    {account && <Account initial={account} onClose={() => { createAfterLogin.current = false; setAccount(null) }}
      onSuccess={(next) => {
        setPlayer(next)
        setAccount(null)
        if (createAfterLogin.current) {
          createAfterLogin.current = false
          create()
        }
      }} />}
  </>
}
