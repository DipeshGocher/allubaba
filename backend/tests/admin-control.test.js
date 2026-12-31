import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { db, guest, member, setup, staff, teardown } from './helpers.js'

// Sections, earning rules and rewards that admins manage themselves (asked for on 26 Dec 2026).

let admin
before(async () => { await setup(); admin = await staff('super_admin') })
after(teardown)

const rule = (key, changes) => admin.patch(`/admin/points-rules/${key}`, { points: 5, daily_limit: 2, expiry_days: 365, is_active: true, ...changes }, 200)
const earned = (user, key) => db.count('points_ledger', { user_id: user.id, rule_key: key })

test('admins hide and move sections, and the apps are told', async () => {
  const sections = async () => (await guest.get('/app/bootstrap', 200)).body.settings.app_sections
  assert.deepEqual(await sections(), { hidden: [], order: [] })
  const value = { hidden: ['fotd', 'cricket'], order: ['jobs', 'tv'] }
  await admin.put('/admin/settings/app_sections', { value }, 200)
  assert.deepEqual(await sections(), value)
  await admin.put('/admin/settings/app_sections', { value: { hidden: ['home'], order: [] } }, 400) // not a section
  await admin.put('/admin/settings/app_sections', { value: { hidden: ['tv', 'tv'], order: [] } }, 400)
  await (await member('Fan')).put('/admin/settings/app_sections', { value }, 403)
  const app = await import('../../mobile/src/lib/sections.js')
  for (const id of app.SECTIONS) await admin.put('/admin/settings/app_sections', { value: { hidden: [id], order: app.SECTIONS } }, 200)
})

test('admins add professions, and the apps are told their names', async () => {
  const boot = async () => (await guest.get('/app/bootstrap', 200)).body
  assert.equal((await boot()).strings.en['profession.singer'], 'Singer')
  const row = (await admin.post('/admin/professions', { name: 'Stunt Master', name_te: 'స్టంట్ మాస్టర్' }, 201)).body
  assert.equal(row.key, 'stunt_master')
  await admin.post('/admin/professions', { name: 'stunt master' }, 409)
  await (await member('Fan')).post('/admin/professions', { name: 'Lyricist' }, 403)
  assert.ok((await admin.get('/admin/options/professions', 200)).body.items.some((x) => x.id === row.key && x.name === 'Stunt Master'))

  await admin.post('/admin/celebrities', { name: 'Nobody', profession: 'not_listed' }, 400)
  const star = (await admin.post('/admin/celebrities', { name: 'Stunt Star', profession: row.key }, 201)).body
  assert.equal(star.profession_name, 'Stunt Master')
  assert.deepEqual((await guest.get(`/celebrities?profession=${row.key}`, 200)).body.items.map((x) => x.id), [star.id])

  // Renaming keeps the key, so celebrities keep their profession.
  assert.equal((await admin.patch(`/admin/professions/${row.id}`, { name: 'Action Director' }, 200)).body.key, row.key)
  const { strings, professions } = await boot()
  assert.ok(professions.includes(row.key))
  assert.deepEqual(['en', 'te', 'hi'].map((l) => strings[l]['profession.stunt_master']), ['Action Director', 'స్టంట్ మాస్టర్', 'Action Director'])
  // The old name is free again, and names without Latin letters work.
  assert.match((await admin.post('/admin/professions', { name: 'Stunt Master' }, 201)).body.key, /^stunt_master_[0-9a-f]{8}$/)
  assert.match((await admin.post('/admin/professions', { name: 'రచయిత' }, 201)).body.key, /^profession_[0-9a-f]{8}$/)

  await admin.del(`/admin/professions/${row.id}`, null, 409) // in use
  await admin.del(`/admin/celebrities/${star.id}`)
  await admin.del(`/admin/professions/${row.id}`)
  await admin.del(`/admin/professions/${(await db.one('professions', { key: 'cricketer' })).id}`, null, 409)
})

test('admins change the words of an earning rule', async () => {
  await rule('post_published', { description: 'Share something', description_te: 'షేర్ చేయండి' })
  const user = await member('Reader')
  const shown = (await user.get('/points', 200)).body.rules.find((r) => r.key === 'post_published')
  assert.deepEqual([shown.description, shown.description_te], ['Share something', 'షేర్ చేయండి'])
  await rule('post_published', {}) // older admin pages do not send the words
  assert.equal((await db.one('points_rules', { key: 'post_published' })).description, 'Share something')
  await admin.patch('/admin/points-rules/post_published', { description: '', points: 5, daily_limit: 2, expiry_days: 365, is_active: true }, 400)
})

test('the new ways to earn start off, and pay once they are on', async () => {
  const keys = ['daily_visit', 'comment_added', 'club_joined', 'review_written']
  assert.equal(await db.count('points_rules', { key: { $in: keys }, is_active: false }), 4)
  const [author, fan] = [await member('Author'), await member('Earner')]
  const post = (await author.post('/posts', { body: 'Hello fans' }, 201)).body
  const comment = (who) => who.post(`/posts/${post.id}/comments`, { body: 'Nice one' }, 201)
  await comment(fan)
  assert.equal(await earned(fan, 'comment_added'), 0)
  for (const key of keys) await rule(key)
  for (let i = 0; i < 3; i++) await comment(fan)
  assert.equal(await earned(fan, 'comment_added'), 2, 'the daily limit holds')
  await comment(author)
  assert.equal(await earned(author, 'comment_added'), 0, 'not for comments on your own post')

  const club = await db.insert('fan_clubs', { ...(await db.one('fan_clubs', { status: 'approved' })), id: undefined, name: 'Coin Club', slug: 'coin-club', celebrity_id: null, visibility: 'public', status: 'approved' }).catch(() => null)
    ?? await db.one('fan_clubs', { status: 'approved', visibility: 'public', id: { $nin: await db.distinct('fan_club_members', 'club_id', { user_id: fan.id }) } })
  for (let i = 0; i < 2; i++) { await fan.put(`/fan-clubs/${club.id}/membership`, {}, 200); await fan.del(`/fan-clubs/${club.id}/membership`) }
  assert.equal(await earned(fan, 'club_joined'), 1, 'leaving and joining again does not pay twice')

  const visitor = await member('Visitor')
  const { awardVisit } = await import('../src/lib/points.js')
  await awardVisit(visitor.id); await awardVisit(visitor.id)
  assert.equal(await earned(visitor, 'daily_visit'), 1)
})

test('a reward can be deleted until someone has asked for it', async () => {
  const add = async (name) => (await admin.post('/admin/points-rewards', { name, cost: 10, is_active: true }, 201)).body
  const [unused, used] = [await add('Unused'), await add('Used')]
  await db.insert('points_redemptions', { user_id: admin.id, reward_id: used.id, ledger_id: used.id, cost: 10, status: 'requested', note: '', processed_by: null })
  await admin.del(`/admin/points-rewards/${unused.id}`)
  assert.equal(await db.exists('points_rewards', { id: unused.id }), false)
  assert.equal((await admin.del(`/admin/points-rewards/${used.id}`)).status, 409)
})
