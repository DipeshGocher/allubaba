import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { close } from '../src/db/index.js'
import { setup as setupDb } from '../src/db/setup.js'
import { clearCricketCache, cricketFeeds } from '../src/lib/cricket.js'
import { ago, as, db, member, MINUTE, setup, staff } from './helpers.js'

// What was still open in the client's testing sheet on 29 Dec 2026.

const guest = as(null)
let seller, admin
before(async () => {
  await setup()
  seller = await member()
  admin = await staff('super_admin')
})
after(() => close())

const portal = as(null, 'admin')
const signInWithCode = async (phone) => {
  const { challengeId } = (await portal.post('/auth/otp/request', { phone }, 200)).body
  const { accessToken } = (await portal.post('/auth/otp/verify', { challengeId, code: '123456' }, 200)).body
  await db.removeMany('otp_challenges', {})
  return as(accessToken, 'admin')
}
const login = (login_id, password, status) => portal.post('/auth/admin/login', { login_id, password }, status)

describe('Pincode from the location', () => {
  test('gives the closest pincode, and nothing outside India', async () => {
    const at = (lat, lng, status) => guest.post('/pincodes/nearest', { lat, lng }, status)
    assert.deepEqual((await at(17.4483, 78.3915, 200)).body, { pincode: '500081', city: 'Hyderabad', state: 'Telangana' })
    await at(12, 70, 404)
    await at(91, 78, 400)
  })
})

describe('Admin user ID and password', () => {
  let phone
  before(async () => { phone = (await db.one('users', { id: admin.id })).phone })

  test('is set after a code by SMS, and then signs in', async () => {
    const session = await signInWithCode(phone)
    assert.equal((await session.get('/auth/admin/credentials', 200)).body.login_id, null)
    await session.put('/auth/admin/credentials', { login_id: 'allu.admin', password: 'short' }, 400)
    await session.put('/auth/admin/credentials', { login_id: 'abc', password: 'Cinema2026' }, 400)
    // Any characters will do, so an email address works too.
    for (const [id, password] of [['allubaba#@gmail.com', 'Stage@2026'], ['allu_admin', 'cinema'], ['admin@allu', '123456'], ['name@example.com', 'show#time']]) {
      await session.put('/auth/admin/credentials', { login_id: id, password }, 200)
      await login(id, password, 200)
    }
    await session.put('/auth/admin/credentials', { login_id: 'Allu.Admin', password: 'Cinema2026' }, 200)
    assert.equal((await session.get('/auth/admin/credentials', 200)).body.login_id, 'allu.admin')

    const saved = await db.one('admin_credentials', { user_id: admin.id })
    assert.ok(!JSON.stringify(saved).includes('Cinema2026'))
    const { accessToken } = (await login('ALLU.admin', 'Cinema2026', 200)).body
    await as(accessToken, 'admin').get('/admin/dashboard', 200)
  })

  test('a wrong password and an unknown user ID look the same, and five tries lock it', async () => {
    const wrong = (await login('allu.admin', 'Wrong12345', 401)).body.error
    const unknown = (await login('nobody.here', 'Wrong12345', 401)).body.error
    assert.deepEqual([wrong.code, wrong.message], [unknown.code, unknown.message])
    const tries = await Promise.all(Array.from({ length: 10 }, () => login('allu.admin', 'Wrong12345')))
    assert.equal(tries.filter((r) => r.status === 401).length, 4)
    assert.equal((await login('allu.admin', 'Cinema2026', 429)).body.error.code, 'LOGIN_LOCKED')
    await db.updateMany('admin_login_attempts', {}, { $set: { created_at: ago(16 * MINUTE) } })
    await login('allu.admin', 'Cinema2026', 200)
  })

  test('a reset needs a fresh code, signs out other admin sessions and ends the old password', async () => {
    const withPassword = as((await login('allu.admin', 'Cinema2026', 200)).body.accessToken, 'admin')
    const change = { login_id: 'allu.admin', password: 'NewReel2027' }
    assert.equal((await withPassword.put('/auth/admin/credentials', change, 403)).body.error.code, 'OTP_NEEDED')

    const old = await signInWithCode(phone)
    await db.updateMany('user_sessions', { user_id: admin.id, method: 'otp' }, { $set: { created_at: ago(16 * MINUTE) } })
    assert.equal((await old.put('/auth/admin/credentials', change, 403)).body.error.code, 'OTP_NEEDED')

    const fresh = await signInWithCode(phone)
    await fresh.put('/auth/admin/credentials', change, 200)
    await fresh.get('/admin/dashboard', 200)
    await withPassword.get('/admin/dashboard', 401)
    await login('allu.admin', 'Cinema2026', 401)
    await login('allu.admin', 'NewReel2027', 200)
  })

  test('user IDs are unique, and only staff can have one', async () => {
    const editor = await staff('moderator')
    const session = await signInWithCode((await db.one('users', { id: editor.id })).phone)
    assert.equal((await session.put('/auth/admin/credentials', { login_id: 'allu.admin', password: 'Another123' }, 409)).body.error.code, 'LOGIN_ID_TAKEN')
    await session.put('/auth/admin/credentials', { login_id: 'moderator.one', password: 'Another123' }, 200)
    await seller.put('/auth/admin/credentials', { login_id: 'just.a.fan', password: 'Another123' }, 403)
    await db.removeMany('user_roles', { user_id: editor.id })
    await login('moderator.one', 'Another123', 401) // no longer staff
  })
})

describe('Admin lists, clubs and video pictures', () => {
  // The tests above sign the first admin out.
  let admin
  before(async () => { admin = await staff('super_admin') })

  test('each kind of live link has its own list', async () => {
    const { id } = (await admin.post('/admin/live-links', { kind: 'fm', name: 'Test FM', group: 'Telugu radio', language: 'te' }, 201)).body
    const list = async (kind) => (await admin.get(`/admin/live-links?limit=50&kind=${kind}`, 200)).body.items
    for (const kind of ['tv', 'news', 'fm', 'website', 'newspaper']) {
      const rows = await list(kind)
      assert.ok(rows.every((x) => x.kind === kind), kind)
      assert.equal(rows.some((x) => x.id === id), kind === 'fm')
    }
    assert.equal((await admin.get('/admin/live-links?kind=fm&q=test%20fm', 200)).body.items.length, 1)
    await admin.get('/admin/live-links?kind=nothing', 400)
  })

  test('an admin can edit a club, and its name stays unique', async () => {
    const [first, second] = await Promise.all(['Night Show Club', 'Matinee Club'].map((name) => db.insert('fan_clubs', {
      name, name_key: name.toLowerCase(), description: 'A club for the test', rules: '', category: 'topic', visibility: 'public', status: 'approved', is_official: false, created_by: admin.id,
    })))
    const url = `/admin/clubs/${first.id}`
    await admin.patch(url, { name: 'Late Night Show Club', description: 'Fans of the late show', rules: 'Be kind' }, 200)
    const { body } = await guest.get(`/fan-clubs/${first.id}`, 200)
    assert.deepEqual([body.name, body.description, body.rules], ['Late Night Show Club', 'Fans of the late show', 'Be kind'])
    assert.equal((await admin.patch(url, { name: 'matinee club' }, 409)).body.error.code, 'CLUB_EXISTS')
    await admin.patch(url, { name: 'late night show club' }, 200) // the same name in small letters is still its own
    await admin.patch(`/admin/clubs/${second.id}`, { name: 'Night Show Club' }, 200) // the old name is free again
    await admin.patch(url, { description: 'short' }, 400)
    await seller.patch(url, { name: 'Taken over' }, 403)
    await admin.patch('/admin/clubs/11111111-1111-4111-8111-111111111111', { name: 'Nobody here' }, 404)
    assert.ok(await db.exists('audit_logs', { action: 'club.update', target_id: first.id }))
  })

  test('a video tile shows the picture an admin gave it, or none', async () => {
    const tile = await db.one('youtube_shortcuts', { title: 'Trailers', language: 'te' })
    const shown = async () => (await guest.get('/youtube/shortcuts?language=te&field=movies', 200)).body.items.find((x) => x.id === tile.id)
    assert.equal((await shown()).image_url, null)
    await db.update('youtube_shortcuts', { id: tile.id }, { $set: { image_media_id: '11111111-1111-4111-8111-111111111111' } })
    assert.match((await shown()).image_url, /11111111/)
  })

  test('Telugu highlights have a channel, and the last good list is used while YouTube is down', async () => {
    const { value } = await db.one('app_settings', { key: 'cricket_video_channels' })
    assert.deepEqual(value.te, ['UCRSgG6dLT2x2WuIy2AmJOgA'])
    const real = globalThis.fetch
    let up = true
    let tries = 0
    globalThis.fetch = async (url, options) => {
      if (!String(url).includes('youtube.com/feeds')) return String(url).startsWith('http://127.0.0.1') || String(url).startsWith('http://localhost') ? real(url, options) : new Response('', { status: 503 })
      tries += 1
      return up ? new Response('<feed><entry><yt:videoId>abc123xyz00</yt:videoId><title>Telugu highlight</title><published>2026-12-29T06:00:00+00:00</published></entry></feed>') : new Response('', { status: 404 })
    }
    try {
      clearCricketCache()
      assert.equal((await cricketFeeds(value.te)).videos[0].title, 'Telugu highlight')
      up = false
      tries = 0
      clearCricketCache() // as after a restart
      assert.equal((await cricketFeeds(value.te)).videos[0]?.title, 'Telugu highlight')
      assert.equal(tries, 2)
    } finally {
      globalThis.fetch = real
      clearCricketCache()
    }
  })
})

describe('Sale/Purchase, plans and legal pages', () => {
  test('an OTT listing carries the platform logo', async () => {
    const platform = await db.one('ott_platforms', { name: 'Netflix' })
    await db.update('ott_platforms', { id: platform.id }, { $set: { logo_media_id: '11111111-1111-4111-8111-111111111111' } })
    const day = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10)
    const seat = { kind: 'ott_seat', side: 'sell', platform: platform.id, title: 'Netflix seat', price: 50, day, accept_terms: true }
    const { id } = (await seller.post('/market', seat, 201)).body
    assert.match((await guest.get(`/market/${id}`, 200)).body.platform_logo_url, /\/media\/11111111/)
    const { id: page } = (await seller.post('/market', { ...seat, kind: 'social', platform: 'facebook', day: null }, 201)).body
    assert.equal((await guest.get(`/market/${page}`, 200)).body.platform_logo_url, null)
  })

  test('plans describe what they really give, in three languages', async () => {
    await db.updateMany('subscription_plans', {}, { $set: { is_active: true } })
    const [regular, top] = (await guest.get('/subscriptions/plans', 200)).body.items
    assert.ok(regular.benefits.includes('Apply for film jobs') && regular.description && regular.description_te && regular.description_hi)
    assert.equal(top.benefits[0], 'Everything in Regular')
    for (const plan of [regular, top]) {
      assert.equal(plan.benefits_te.length, plan.benefits.length)
      assert.equal(plan.benefits_hi.length, plan.benefits.length)
      assert.doesNotMatch(plan.terms, /demo/i)
    }
  })

  test('the update replaces the demo words on a live database, but not an admin’s own', async () => {
    const demo = { benefits: ['Post in fan clubs', 'Animated reactions'], benefits_te: ['x'], terms: 'Demo terms. Prices and benefits are not final.' }
    await db.update('subscription_plans', { key: 'regular' }, { $set: demo, $unset: { description: 1 } })
    await db.update('subscription_plans', { key: 'super' }, { $set: { benefits: ['Our own words'], terms: 'Our own terms' } })
    await db.insert('legal_pages', { slug: 'terms', language: 'te', title: 'T', body: 'మా సొంత నిబంధనలు' })
    await db.removeMany('migrations', { key: { $in: ['2026-12-29-plan-text', '2026-12-29-telugu-legal-drafts'] } })
    await setupDb()
    const regular = await db.one('subscription_plans', { key: 'regular' })
    assert.ok(regular.benefits.length > 5 && regular.description && !/demo/i.test(regular.terms))
    const top = await db.one('subscription_plans', { key: 'super' })
    assert.deepEqual([top.benefits, top.terms], [['Our own words'], 'Our own terms'])
    assert.equal((await guest.get('/app/legal/terms?language=te', 200)).body.language, 'te')
  })

  test('without a Telugu privacy page, Telugu readers get the English one', async () => {
    assert.equal((await guest.get('/app/legal/privacy?language=te', 200)).body.language, 'en')
  })
})
