import { MENU_ONLY, sectionOrder } from '@app/lib/sections'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { useState } from 'react'
import { api } from '../api/client'
import ListPage from '../components/ListPage'
import { options } from '../config/resources'
import Status from '../components/Status'
import { useAction, useGet } from '../hooks'
import { label } from '../utils/format'

const CHOICES = { post_moderation_mode: ['auto', 'flagged', 'queue'], referral_qualifying_event: ['onboarding', 'first_post'] }

/** Picks the right input from the setting's value. The API checks the value again before saving it. */
function fieldsFor({ key, value }) {
  if (key === 'fotd_rules') return [{ name: 'en', label: 'English', type: 'textarea', rows: 6, required: true, max: 5000 }, { name: 'te', label: 'Telugu', type: 'textarea', rows: 6, required: true, max: 5000 }, { name: 'hi', label: 'Hindi', type: 'textarea', rows: 6, max: 5000, hint: 'Leave empty to show the English rules.' }]
  if (CHOICES[key]) return [{ name: 'value', label: 'Option', type: 'select', required: true, options: options(...CHOICES[key]) }]
  if (typeof value === 'boolean') return [{ name: 'value', label: 'Turned on', type: 'checkbox' }]
  if (typeof value === 'number') return [{ name: 'value', label: 'Value', type: 'number', min: 0, required: true }]
  if (Array.isArray(value)) return [{ name: 'value', label: 'One per line', type: 'lines', rows: 8 }]
  return [{ name: 'value', label: 'Value', max: 200 }]
}
function show({ value }) {
  if (typeof value === 'boolean') return value ? 'On' : 'Off'
  if (Array.isArray(value)) return value.length ? value.join(', ') : 'None'
  if (value && typeof value === 'object') return <span className="clamp">{value.en}</span>
  return value === '' ? 'Not set' : typeof value === 'string' ? label(value) : String(value)
}

export function SettingsPage() {
  return (
    <ListPage title="Platform settings" description="Changes apply right away on every app. Confirm prices and rules with the product owner before turning on paid features." path="/admin/settings" rowKey="key" keep={(s) => s.key !== 'app_sections'}
      columns={[{ key: 'description', label: 'Setting' }, { key: 'value', label: 'Value', render: show }, { key: 'updated_at', label: 'Changed', type: 'datetime' }]}
      actions={(s) => [{ label: 'Edit', dialog: {
        title: s.description, fields: fieldsFor(s), initial: s.key === 'fotd_rules' ? s.value : { value: s.value }, submitLabel: 'Save', success: 'Setting saved',
        onSubmit: (body) => api.put(`/admin/settings/${s.key}`, { value: s.key === 'fotd_rules' ? body : body.value }),
      } }]} />
  )
}

const SECTION_NAMES = {
  tv: 'Live TV', radio: 'Live Radio', news: 'Live News', movienews: 'Movie News', papers: 'E-Paper', videos: 'ALLU BABA Videos', movies: 'Movies', ott: 'OTT platforms',
  jobs: 'Film jobs', market: 'Sale/Purchase', cricket: 'Cricket', rooms: 'Meeting rooms', fotd: 'Fan of the Day', membership: 'Membership', referral: 'AB coins and referrals',
  nearby: 'Fans near you', cinemanews: 'Cinema news',
}

/** Show or hide each section in the menus and on Discover, and change the order of Discover. */
export function SectionsPage() {
  const { data, error, isPending, refetch } = useGet('/admin/settings')
  const save = useAction((value) => api.put('/admin/settings/app_sections', { value }), 'Sections saved')
  if (isPending) return <div className="state" role="status">Loading…</div>
  if (error) return <div className="state" role="alert"><p>{error.message}</p><button className="button" onClick={refetch}>Try again</button></div>
  const value = data.items.find((s) => s.key === 'app_sections')?.value ?? { hidden: [], order: [] }
  const order = sectionOrder(value)
  const marketOff = data.items.some((s) => s.key === 'market_enabled' && s.value === false)
  const tiles = order.filter((id) => !MENU_ONLY.includes(id))
  const toggle = (id) => save.mutate({ order: value.order, hidden: value.hidden.includes(id) ? value.hidden.filter((x) => x !== id) : [...value.hidden, id] })
  const move = (index, by) => {
    const next = [...tiles]
    ;[next[index], next[index + by]] = [next[index + by], next[index]]
    save.mutate({ hidden: value.hidden, order: [...next, ...MENU_ONLY] })
  }
  return (
    <>
      <header className="page-header"><div><h1>App sections</h1><p>Hide a section to take it out of the menus, Discover and Home. The arrows change the order on Discover. Nothing is deleted, and direct links to a hidden section still open.</p></div></header>
      {save.error && <p className="alert" role="alert">{save.error.message}</p>}
      <div className="table-wrap">
        <table>
          <thead><tr><th>Section</th><th>Members see it</th><th>Order on Discover</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {[...tiles, ...MENU_ONLY].map((id, index) => {
              const hidden = value.hidden.includes(id), name = SECTION_NAMES[id]
              return (
                <tr key={id}>
                  <td>{name}</td>
                  <td><Status value={hidden ? 'hidden' : 'active'} />{id === 'market' && marketOff && ' Turned off in Platform settings'}</td>
                  <td className="nowrap">
                    {MENU_ONLY.includes(id) ? 'Menu only' : (
                      <>
                        <button className="icon-button" aria-label={`Move ${name} up`} disabled={index === 0 || save.isPending} onClick={() => move(index, -1)}><ArrowUp size={18} /></button>
                        <button className="icon-button" aria-label={`Move ${name} down`} disabled={index === tiles.length - 1 || save.isPending} onClick={() => move(index, 1)}><ArrowDown size={18} /></button>
                      </>
                    )}
                  </td>
                  <td className="row-actions"><button className="button" aria-label={`${hidden ? 'Show' : 'Hide'} ${name}`} disabled={save.isPending} onClick={() => toggle(id)}>{hidden ? 'Show' : 'Hide'}</button></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

const blank = () => ({ title: '', message: '', idempotency_key: crypto.randomUUID() })

export function AnnouncementsPage() {
  const [form, setForm] = useState(blank)
  const send = useAction(() => api.post('/admin/announcements', form), 'Announcement sent')
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  return (
    <>
      <header className="page-header"><div><h1>Send an announcement</h1><p>This goes to every member who allows featured notifications. It can’t be taken back.</p></div></header>
      <form className="panel" onSubmit={(e) => { e.preventDefault(); send.mutate(undefined, { onSuccess: () => setForm(blank()) }) }}>
        <div className="field"><label htmlFor="a-title">Title</label><input id="a-title" required minLength={3} maxLength={100} value={form.title} onChange={set('title')} /></div>
        <div className="field"><label htmlFor="a-message">Message</label><textarea id="a-message" rows={4} required minLength={3} maxLength={250} value={form.message} onChange={set('message')} /></div>
        {send.error && <p className="alert" role="alert">{send.error.message}</p>}
        <button className="button primary" disabled={send.isPending}>{send.isPending ? 'Sending…' : 'Send to members'}</button>
      </form>
    </>
  )
}
