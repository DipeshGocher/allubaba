// The client's sheet and call of 26 Dec 2026: film fan clubs, ticks, coins, and voice notes on job applications.
import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import { addCelebrity, app, base, db, guest, member, request, set, setup, signIn, staff, star, teardown, as, nextPhone, required } from './helpers.js'

before(setup)
after(teardown)

const addMovie = (title, more = {}) => db.insert('movies', { title, title_te: '', language: 'te', release_status: 'upcoming', release_date: '2027-01-14', is_active: true, poster_media_id: null, ...more })
const clubsOf = async (movie) => db.find('fan_clubs', { movie_key: movie.id })

describe('Following a film', () => {
  test('starts its fan club with the first follower, later followers join it, and unfollowing leaves it', async () => {
    const movie = await addMovie('Test Film')
    const [a, b] = [await member('First'), await member('Second')]
    assert.equal((await guest.get(`/movies/${movie.id}`, 200)).body.club, null)
    const made = (await a.put(`/users/me/favourites/movie/${movie.id}`, {}, 200)).body.club
    assert.equal(made.name, 'Test Film Fans')
    assert.equal((await b.put(`/users/me/favourites/movie/${movie.id}`, {}, 200)).body.club.id, made.id)
    await b.put(`/users/me/favourites/movie/${movie.id}`, {}, 200) // following twice changes nothing
    const club = (await a.get(`/fan-clubs/${made.id}`, 200)).body
    assert.deepEqual([club.status, club.member_count, club.membership.status, club.language, club.movie_id], ['approved', 2, 'active', 'te', movie.id])
    assert.equal((await guest.get(`/movies/${movie.id}`, 200)).body.club.id, made.id)
    await b.del(`/users/me/favourites/movie/${movie.id}`, null, 204)
    assert.equal((await b.get(`/fan-clubs/${made.id}`, 200)).body.membership, null)
    assert.equal((await b.get(`/movies/${movie.id}`, 200)).body.following, false)
  })

  test('two first followers at once make one club, a taken name gets the year, and a closed club stays closed', async () => {
    const movie = await addMovie('Race')
    const fans = [await member('R1'), await member('R2'), await member('R3')]
    await Promise.all(fans.map((f) => f.put(`/users/me/favourites/movie/${movie.id}`, {}, 200)))
    const clubs = await clubsOf(movie)
    assert.equal(clubs.length, 1)
    assert.equal(await db.count('fan_club_members', { club_id: clubs[0].id }), 3)
    const again = await addMovie('Race')
    assert.equal((await fans[0].put(`/users/me/favourites/movie/${again.id}`, {}, 200)).body.club.name, 'Race (2027) Fans')
    await db.update('fan_clubs', { id: clubs[0].id }, { $set: { status: 'suspended' } })
    const late = await member('Late')
    assert.equal((await late.put(`/users/me/favourites/movie/${movie.id}`, {}, 200)).body.club, null)
    await late.put('/users/me/favourites/movie/00000000-0000-4000-8000-000000000000', {}, 404)
    const actor = await addCelebrity('Followed Actor')
    assert.equal((await late.put(`/users/me/favourites/celebrity/${actor.id}`, {}, 200)).body.club, null)
  })

  test('someone banned from the club is not let back in by following again', async () => {
    const movie = await addMovie('Strict')
    const fan = await member('Banned')
    const { club } = (await fan.put(`/users/me/favourites/movie/${movie.id}`, {}, 200)).body
    await db.update('fan_club_members', { club_id: club.id, user_id: fan.id }, { $set: { status: 'banned' } })
    await fan.del(`/users/me/favourites/movie/${movie.id}`, null, 204)
    await fan.put(`/users/me/favourites/movie/${movie.id}`, {}, 200)
    assert.equal((await db.one('fan_club_members', { club_id: club.id, user_id: fan.id })).status, 'banned')
  })
})

test('super admins have their own tick', async () => {
  const [admin, fan] = [await staff('super_admin'), await member('Plain')]
  const tick = async (who) => { const p = (await guest.get(`/profiles/${who.id}`, 200)).body; return [p.verified, p.super_admin] }
  assert.deepEqual([await tick(admin), await tick(fan)], [[false, true], [false, false]])
})

test('both friends get 50 coins, and a movie ticket costs 1000', async () => {
  await set('referral_qualifying_event', 'onboarding')
  const rules = Object.fromEntries((await db.find('points_rules', {})).map((r) => [r.key, r]))
  assert.deepEqual([rules.referral_joined.points, rules.referral_rewarded.points], [50, 50])
  assert.equal((await db.one('points_rewards', { name: 'Movie ticket voucher' })).cost, 1000)
  const inviter = await member('Inviter')
  const before = (await inviter.get('/points', 200)).body.balance
  const friend = as((await signIn(nextPhone())).body.accessToken)
  const me = (await friend.post('/users/me/onboarding', {
    ...required(), display_name: 'Friend', preferred_language: 'en', accept_terms: true, gender: 'male', fan_of_celebrity_id: star.id, referral_code: inviter.me.referral_code,
  }, 200)).body
  const referral = await db.one('referrals', { invitee_id: me.id })
  // Every test request comes from one IP address, so an admin may have to approve it first.
  if (referral.status === 'review') await (await staff('super_admin')).post(`/admin/referrals/${referral.id}/decision`, { approve: true, reason: 'Test decision' }, 200)
  assert.equal((await inviter.get('/points', 200)).body.balance - before, 50)
  assert.ok(await db.exists('points_ledger', { user_id: me.id, rule_key: 'referral_joined', delta: 50 }))
})

test('a voice note goes with a job application, and only the agent hears it', async () => {
  const [agent, fan] = [await member('Agent'), await member('Seeker')]
  const category = await db.one('job_categories', { is_active: true })
  const soon = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10)
  const { id } = (await agent.post('/jobs', {
    category_id: category.id, movie: 'Voice Film', agent: 'Agent', amount: '1000', work_date: soon, location: 'Hyderabad', pickup_time: '06:00', drop_time: '18:00', description: 'Crowd scene',
  }, 201)).body
  await db.update('jobs', { id }, { $set: { status: 'approved' } })
  const note = async () => {
    const ogg = Buffer.concat([Buffer.from('OggS'), Buffer.alloc(24), Buffer.from('OpusHead'), Buffer.alloc(200)])
    const res = await request(app).post(`${base}/media`).set('x-client', 'android').set('authorization', `Bearer ${fan.token}`).field('purpose', 'voice').attach('file', ogg, 'note.ogg')
    assert.equal(res.status, 201, JSON.stringify(res.body))
    return res.body.id
  }
  const form = { name: 'Sai', age: 22, amount_ok: true, timing_ok: true }
  const first = await note()
  assert.equal((await fan.post(`/jobs/${id}/apply`, { ...form, voice_media_id: first }, 200)).body.voice_media_id, first)
  assert.match((await agent.get(`/jobs/${id}/applicants`, 200)).body.items[0].voice_url, new RegExp(first))
  assert.equal((await fan.post(`/jobs/${id}/apply`, form, 200)).body.voice_media_id, first, 'an older app does not remove the note')
  const second = await note()
  await fan.post(`/jobs/${id}/apply`, { ...form, voice_media_id: second }, 200)
  assert.equal((await db.one('media_assets', { id: first })).status, 'removed')
  assert.equal((await fan.post(`/jobs/${id}/apply`, { ...form, voice_media_id: null }, 200)).body.voice_url, null)
  await (await member('Other')).post(`/jobs/${id}/apply`, { ...form, voice_media_id: second }, 400) // not their upload
})
