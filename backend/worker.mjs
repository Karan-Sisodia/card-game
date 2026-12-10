import { lockTeam, playTurn } from './battle.mjs'

const sessionAge = 60 * 60 * 24 * 14
const encoder = new TextEncoder()
const json = (body, status = 200, headers = {}) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
})
const error = (message, status) => json({ error: message }, status)
const hex = (bytes) => Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')
const now = () => Math.floor(Date.now() / 1000)
const digest = async (value) => hex(await crypto.subtle.digest('SHA-256', encoder.encode(value)))

async function hashPassword(password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  return hex(await crypto.subtle.deriveBits({
    name: 'PBKDF2', salt: encoder.encode(salt), iterations: 100000, hash: 'SHA-256',
  }, key, 256))
}

function sameHash(a, b) {
  let difference = 0
  for (let index = 0; index < a.length; index++) difference |= a.charCodeAt(index) ^ b.charCodeAt(index)
  return difference === 0
}

function sessionCookie(request, value, maxAge) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : ''
  return 'veyra_session=' + value + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + maxAge + secure
}

async function readSession(db, request) {
  const token = request.headers.get('Cookie')?.match(/(?:^|;\s*)veyra_session=([a-f0-9]{64})(?:;|$)/)?.[1]
  if (!token) return null
  return db.prepare(
    'SELECT players.id, name, token_hash FROM sessions JOIN players ON players.id = player_id WHERE token_hash = ? AND expires > ?',
  ).bind(await digest(token), now()).first()
}

async function readBody(request) {
  const reader = request.body?.getReader()
  if (!reader) throw new Error('Missing request body')
  const decoder = new TextDecoder()
  let data = ''
  let bytes = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > 4096) {
      await reader.cancel()
      throw new Error('Request too large')
    }
    data += decoder.decode(value, { stream: true })
  }
  const parsed = JSON.parse(data + decoder.decode())
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid body')
  return parsed
}

async function authenticate(db, request, mode, body) {
  const { password } = body
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const signup = mode === 'signup'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      typeof password !== 'string' || password.length < 8 || password.length > 128 ||
      (signup && (!name || name.length > 32))) {
    return error('Enter a valid email, a password of 8–128 characters, and a name when signing up.', 400)
  }

  const time = now()
  const ip = request.headers.get('CF-Connecting-IP') || 'local'
  const key = await digest(ip)
  const limit = await db.prepare(
    'INSERT INTO auth_limits VALUES (?, ?, 1) ON CONFLICT(key) DO UPDATE SET attempts = CASE WHEN expires <= ? THEN 1 ELSE attempts + 1 END, expires = CASE WHEN expires <= ? THEN excluded.expires ELSE expires END RETURNING attempts',
  ).bind(key, time + 600, time, time).first()
  if (limit.attempts > 30) return error('Too many attempts. Try again in a few minutes.', 429)

  let player = await db.prepare('SELECT * FROM players WHERE email = ?').bind(email).first()
  if (signup) {
    if (player) return error('That email is already registered. Sign in instead.', 409)
    const id = crypto.randomUUID()
    const salt = crypto.randomUUID()
    const result = await db.prepare(
      'INSERT INTO players VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING',
    ).bind(id, name, email, salt, await hashPassword(password, salt)).run()
    if (!result.meta.changes) return error('That email is already registered. Sign in instead.', 409)
    player = { id, name }
  } else {
    const calculated = await hashPassword(password, player?.salt ?? 'veyra-dummy-salt')
    if (!player || !sameHash(calculated, player.password_hash)) return error('Email or password is incorrect.', 401)
  }

  const token = hex(crypto.getRandomValues(new Uint8Array(32)))
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE expires <= ?').bind(time),
    db.prepare('DELETE FROM auth_limits WHERE expires <= ?').bind(time),
    db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').bind(await digest(token), player.id, time + sessionAge),
  ])
  return json({ player: { id: player.id, name: player.name } }, 200, {
    'Set-Cookie': sessionCookie(request, token, sessionAge),
  })
}

async function readDuel(db, id) {
  return db.prepare(
    'SELECT duels.*, h.name AS host_name, g.name AS guest_name FROM duels JOIN players h ON h.id = host LEFT JOIN players g ON g.id = guest WHERE duels.id = ?',
  ).bind(id).first()
}

function duelView(row, player) {
  const seat = row.host === player.id ? 0 : row.guest === player.id ? 1 : null
  const state = JSON.parse(row.state)
  const ready = state.teams.map(Boolean)
  if (state.phase === 'lobby') {
    state.teams = state.teams.map((team, index) => index === seat ? team : null)
    state.turn = null
  }
  return { ...state, id: row.id, seat, version: row.version, names: [row.host_name, row.guest_name], ready }
}

async function duels(db, player, path, method, body) {
  if (path === '/api/duels' && method === 'POST') {
    const id = crypto.randomUUID()
    const state = {
      phase: 'lobby', teams: [null, null], active: [0, 0],
      turn: crypto.getRandomValues(new Uint8Array(1))[0] % 2, winner: null, log: [],
    }
    await db.prepare('INSERT INTO duels (id, host, state) VALUES (?, ?, ?)').bind(id, player.id, JSON.stringify(state)).run()
    return json(duelView(await readDuel(db, id), player), 201)
  }
  const match = path.match(/^\/api\/duels\/([a-f0-9-]{36})(?:\/(join|team|move))?$/)
  if (!match) return error('Page not found.', 404)
  const [, id, action] = match
  const row = await readDuel(db, id)
  if (!row) return error('This duel link could not be found.', 404)
  const view = duelView(row, player)
  if (view.seat === null && row.guest) return error('This duel is already full.', 403)
  if (method === 'GET' && !action) return json(view)
  if (method !== 'POST') return error('Page not found.', 404)

  if (action === 'join') {
    if (view.seat !== null) return json(view)
    const joined = await db.prepare(
      'UPDATE duels SET guest = ?, version = version + 1 WHERE id = ? AND guest IS NULL',
    ).bind(player.id, id).run()
    if (!joined.meta.changes) {
      const current = await readDuel(db, id)
      if (current.guest !== player.id) return error('This duel is already full.', 409)
      return json(duelView(current, player))
    }
    return json(duelView(await readDuel(db, id), player))
  }

  if (view.seat === null) return error('Join this duel first.', 403)
  const state = JSON.parse(row.state)
  try {
    if (action === 'team') lockTeam(state, view.seat, body.cards)
    else if (action === 'move') {
      if (body.version !== row.version) return error('The duel has updated. Try your move again.', 409)
      playTurn(state, view.seat, body)
    } else return error('Page not found.', 404)
  } catch (issue) {
    return error(issue.message, 400)
  }
  const saved = await db.prepare(
    'UPDATE duels SET state = ?, version = version + 1 WHERE id = ? AND version = ?',
  ).bind(JSON.stringify(state), id, row.version).run()
  if (!saved.meta.changes) return error('The duel has updated. Try again.', 409)
  return json(duelView(await readDuel(db, id), player))
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    const { method } = request
    const path = url.pathname
    try {
      let body
      if (method === 'POST') {
        if (request.headers.get('Origin') !== url.origin) return error('Invalid request origin.', 403)
        if (!request.headers.get('Content-Type')?.startsWith('application/json')) return error('Expected JSON.', 415)
        try {
          body = await readBody(request)
        } catch {
          return error('Invalid request body.', 400)
        }
        if (path === '/api/signup' || path === '/api/login') return await authenticate(env.DB, request, path.slice(5), body)
      }
      const session = await readSession(env.DB, request)
      if (path === '/api/me' && method === 'GET') {
        return json({ player: session ? { id: session.id, name: session.name } : null })
      }
      if (!session) return error('Sign in to continue.', 401)
      if (method === 'POST' && path === '/api/logout') {
        await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(session.token_hash).run()
        return json({}, 200, { 'Set-Cookie': sessionCookie(request, '', 0) })
      }
      return await duels(env.DB, session, path, method, body)
    } catch (issue) {
      console.error(issue)
      return error('Something went wrong. Please try again.', 500)
    }
  },
}
