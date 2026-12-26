// My Portfolio: photos and a PDF resume (the client's testing sheet, 19 Dec 2026).
import assert from 'node:assert/strict'
import { after, before, describe, test } from 'node:test'
import sharp from 'sharp'
import { app, base, db, guest, member, request, setup, teardown } from './helpers.js'

before(setup)
after(teardown)

const upload = async (who, purpose, buffer, name) => request(app).post(`${base}/media`).set('x-client', 'android')
  .set('authorization', `Bearer ${who.token}`).field('purpose', purpose).attach('file', buffer, name)
const png = () => sharp({ create: { width: 40, height: 30, channels: 3, background: 'blue' } }).png().toBuffer()
const pdf = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n')

describe('My Portfolio', () => {
  test('a member saves photos and a resume, and anyone who can see the profile sees them', async () => {
    const fan = await member('Portfolio Fan')
    const photo = (await upload(fan, 'portfolio', await png(), 'a.png')).body
    assert.equal((await upload(fan, 'resume', await png(), 'a.png')).status, 400)
    const resume = (await upload(fan, 'resume', pdf, 'cv.pdf')).body
    assert.ok(photo.id && resume.id)
    const saved = (await fan.put('/users/me/portfolio', { image_ids: [photo.id], resume_media_id: resume.id, resume_name: 'My CV.pdf' }, 200)).body
    assert.deepEqual([saved.images.length, saved.resume.name], [1, 'My CV.pdf'])
    const seen = (await guest.get(`/profiles/${fan.id}/portfolio`, 200)).body
    assert.deepEqual([seen.images[0].width, seen.resume.name], [40, 'My CV.pdf'])
    const file = await request(app).get(new URL(seen.resume.url).pathname)
    assert.deepEqual([file.status, file.headers['content-type']], [200, 'application/pdf'])
    await fan.put('/users/me/portfolio', { image_ids: [photo.id], resume_media_id: resume.id }, 200) // saving again keeps them
    await fan.put('/users/me/portfolio', { image_ids: [], resume_media_id: null }, 200)
    assert.deepEqual((await guest.get(`/profiles/${fan.id}/portfolio`, 200)).body, { images: [], resume: null })
    // Five photos at most (the client's sheet of 26 Dec 2026).
    const photos = []
    for (let i = 0; i < 6; i += 1) photos.push((await upload(fan, 'portfolio', await png(), `${i}.png`)).body.id)
    assert.equal((await fan.put('/users/me/portfolio', { image_ids: photos, resume_media_id: null }, 400)).body.error.code, 'PORTFOLIO_FULL')
    await fan.put('/users/me/portfolio', { image_ids: photos.slice(0, 5), resume_media_id: null }, 200)
    // Someone who had more from before can still remove one at a time.
    await db.update('user_profiles', { user_id: fan.id }, { $set: { portfolio_image_ids: [...photos, 'old'] } })
    await fan.put('/users/me/portfolio', { image_ids: photos, resume_media_id: null }, 200)
    const other = await member('Someone Else')
    await other.put('/users/me/portfolio', { image_ids: [photo.id], resume_media_id: null }, 400) // not their upload
  })
})
