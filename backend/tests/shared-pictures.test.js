// One picture can be used by several categories and clubs. Changing it in one place must not delete it for the others.
import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import sharp from 'sharp'
import { cleanMedia } from '../src/lib/media.js'
import { app, base, db, guest, member, request, setup, staff, teardown } from './helpers.js'

let admin
before(async () => {
  await setup()
  admin = await staff('super_admin')
})
after(teardown)

const upload = async () => {
  const file = await sharp({ create: { width: 30, height: 30, channels: 3, background: 'blue' } }).png().toBuffer()
  const res = await request(app).post(`${base}/media`).set('x-client', 'admin').set('authorization', `Bearer ${admin.token}`).field('purpose', 'catalogue').attach('file', file, 'a.png')
  assert.equal(res.status, 201, JSON.stringify(res.body))
  return res.body.id
}
const shown = async (id) => (await cleanMedia(), (await request(app).get(`${base}/media/${id}`)).status)

describe('Shared pictures', () => {
  test('a picture is deleted only when nothing uses it any more', async () => {
    const [one, two] = await db.find('club_categories', {}, { sort: { sort_order: 1 }, limit: 2 })
    const club = await db.one('fan_clubs', { id: one.club_id })
    const shared = await upload()
    await admin.patch(`/admin/club-categories/${one.id}`, { banner_media_id: shared }, 200)
    await db.update('club_categories', { id: two.id }, { $set: { banner_media_id: shared } })
    await db.update('fan_clubs', { id: club.id }, { $set: { cover_media_id: shared } })

    await admin.patch(`/admin/club-categories/${one.id}`, { banner_media_id: await upload() }, 200)
    assert.equal(await shown(shared), 200)
    await admin.patch(`/admin/club-categories/${two.id}`, { banner_media_id: null }, 200)
    assert.equal(await shown(shared), 200)
    await admin.put(`/admin/clubs/${club.id}/cover`, { cover_media_id: await upload() }, 200)
    assert.equal(await shown(shared), 404)
  })

  test('admins change and remove a club cover, and members cannot', async () => {
    const { club_id: clubId } = await db.one('club_categories', { name: 'Hero' })
    const picture = await upload()
    const saved = (await admin.put(`/admin/clubs/${clubId}/cover`, { cover_media_id: picture }, 200)).body
    assert.ok(saved.cover_url.endsWith(picture))
    assert.equal((await guest.get(`/fan-clubs/${clubId}`, 200)).body.cover_url, saved.cover_url)
    // Saving the same picture again keeps it.
    await admin.put(`/admin/clubs/${clubId}/cover`, { cover_media_id: picture }, 200)
    assert.equal(await shown(picture), 200)
    await (await member('Cover Fan')).put(`/admin/clubs/${clubId}/cover`, { cover_media_id: null }, 403)
    await admin.put(`/admin/clubs/${clubId}/cover`, { cover_media_id: null }, 200)
    assert.equal(await shown(picture), 404)
  })
})
