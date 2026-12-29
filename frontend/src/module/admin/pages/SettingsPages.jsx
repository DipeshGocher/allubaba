import { MENU_ONLY, sectionOrder } from '@app/lib/sections'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { useState } from 'react'
import { api } from '../api/client'
import FormDialog from '../components/FormDialog'
import { options } from '../config/resources'
import Status from '../components/Status'
import { useAction, useGet } from '../hooks'
import { dateTime, label, money } from '../utils/format'

const CHOICES = { post_moderation_mode: ['auto', 'flagged', 'queue'], referral_qualifying_event: ['onboarding', 'first_post'] }
const HIDDEN_KEYS = new Set(['app_sections'])

const SETTING_GROUPS = [
  {
    title: 'Membership & Paid Rules',
    subtitle: 'Control which features require a paid membership plan.',
    keys: [
      'subscriptions_enabled',
      'club_creation_requires_subscription',
      'club_posting_requires_subscription',
      'job_posting_requires_subscription',
      'job_contact_requires_subscription',
      'job_alerts_require_subscription',
    ],
  },
  {
    title: 'Fan of the Day',
    subtitle: 'Pricing, booking window, discounts, and cancellation rules.',
    keys: [
      'fotd_enabled',
      'fotd_daily_price',
      'fotd_subscription_discount_percent',
      'fotd_daily_slot_days',
      'fotd_cancel_cutoff_hours',
      'fotd_min_account_age_days',
      'fotd_rules',
    ],
  },
  {
    title: 'Moderation & Safety',
    subtitle: 'Post review rules, blocked words, and member appeals.',
    keys: ['post_moderation_mode', 'blocked_words', 'appeals_enabled', 'super_hide_daily_limit'],
  },
  {
    title: 'Jobs, Marketplace & Referrals',
    subtitle: 'Turn community features on or off and set referral limits.',
    keys: ['job_submissions_enabled', 'market_enabled', 'referral_qualifying_event', 'referral_daily_review_threshold'],
  },
  {
    title: 'Cricket & Content',
    subtitle: 'External feeds and highlight channels.',
    keys: ['cricket_video_channels'],
  },
  {
    title: 'Support & Legal',
    subtitle: 'Grievance contact and terms version shown to members.',
    keys: ['support_contact', 'terms_version'],
  },
]

const SETTING_META = {
  subscriptions_enabled: { title: 'Enable paid memberships', hint: 'Turn on when Regular and Super plans are ready to sell.' },
  club_creation_requires_subscription: { title: 'Paid plan required to create a fan club', hint: 'If off, any member can request a new fan club.' },
  club_posting_requires_subscription: { title: 'Paid plan required to post in fan clubs', hint: 'Club admins can always post even when this is on.' },
  job_posting_requires_subscription: { title: 'Paid plan required to post film jobs', hint: 'If off, any member can submit a job for admin approval.' },
  job_contact_requires_subscription: { title: 'Paid plan required to apply for film jobs', hint: 'If off, free members can also apply and view contact details.' },
  job_alerts_require_subscription: { title: 'Paid plan required for job alerts', hint: 'If off, free members also get notified when matching jobs are approved.' },
  fotd_enabled: { title: 'Enable Fan of the Day bookings', hint: 'Turn on to let members book daily spotlight slots.' },
  fotd_daily_price: { title: 'Daily Fan of the Day slot price', hint: 'Amount charged per day in rupees (₹).' },
  fotd_subscription_discount_percent: { title: 'Member discount on Fan of the Day (%)', hint: 'Set to 0 to disable the discount.' },
  fotd_daily_slot_days: { title: 'Days ahead slots open automatically', hint: 'Set to 0 to stop opening new daily slots automatically.' },
  fotd_cancel_cutoff_hours: { title: 'Cancellation deadline (hours before slot)', hint: 'Members cannot cancel or request a refund after this cutoff.' },
  fotd_min_account_age_days: { title: 'Minimum account age to book (days)', hint: 'Set to 0 to allow brand-new accounts to book.' },
  fotd_rules: { title: 'Fan of the Day booking & refund rules', hint: 'Shown to members before they pay.' },
  post_moderation_mode: { title: 'Post moderation mode', hint: 'auto: publish immediately · flagged: hold posts with blocked words · queue: review every post.' },
  blocked_words: { title: 'Blocked words for review queue', hint: 'Posts or comments containing these words wait for moderator approval.' },
  appeals_enabled: { title: 'Allow members to appeal moderation', hint: 'Lets members contest a hidden post or moderation decision once.' },
  super_hide_daily_limit: { title: 'Daily hide limit for Super members', hint: 'Max club posts a Super member can hide per day.' },
  job_submissions_enabled: { title: 'Allow members to submit film jobs', hint: 'All submitted jobs still require Super Admin approval.' },
  market_enabled: { title: 'Enable Sale/Purchase section', hint: 'Shows or hides member-listed OTT seats and social accounts.' },
  referral_qualifying_event: { title: 'When referral AB coins are awarded', hint: 'onboarding: on sign-up · first_post: after the invited friend’s first post.' },
  referral_daily_review_threshold: { title: 'Daily referrals before manual review', hint: 'Extra referrals beyond this number per day are flagged for review.' },
  cricket_video_channels: { title: 'YouTube channels for cricket highlights', hint: 'Channel IDs (starting with UC) for English, Hindi, and Telugu.' },
  support_contact: { title: 'Public grievance & support contact', hint: 'Email or phone shown to members on help and legal screens.' },
  terms_version: { title: 'Current Terms version', hint: 'Recorded whenever a member accepts the terms.' },
}

/** Picks the right input from the setting's value. The API checks the value again before saving it. */
function fieldsFor({ key, value }) {
  if (key === 'fotd_rules') return [{ name: 'en', label: 'English', type: 'textarea', rows: 6, required: true, max: 5000 }, { name: 'te', label: 'Telugu', type: 'textarea', rows: 6, required: true, max: 5000 }, { name: 'hi', label: 'Hindi', type: 'textarea', rows: 6, max: 5000, hint: 'Leave empty to show the English rules.' }]
  if (key === 'cricket_video_channels') return [{ name: 'en', label: 'English channel IDs (one per line)', type: 'lines', rows: 4 }, { name: 'hi', label: 'Hindi channel IDs (one per line)', type: 'lines', rows: 4 }, { name: 'te', label: 'Telugu channel IDs (one per line)', type: 'lines', rows: 4 }]
  if (key === 'fotd_daily_price') return [{ name: 'value', label: 'Price in rupees (₹)', type: 'rupees', min: 0, required: true }]
  if (CHOICES[key]) return [{ name: 'value', label: 'Option', type: 'select', required: true, options: options(...CHOICES[key]) }]
  if (typeof value === 'boolean') return [{ name: 'value', label: 'Turned on', type: 'checkbox' }]
  if (typeof value === 'number') return [{ name: 'value', label: 'Value', type: 'number', min: 0, required: true }]
  if (Array.isArray(value)) return [{ name: 'value', label: 'One per line', type: 'lines', rows: 8 }]
  return [{ name: 'value', label: 'Value', max: 200 }]
}

function show({ key, value }) {
  if (key === 'fotd_daily_price') return money(value)
  if (key === 'fotd_subscription_discount_percent') return `${value}%`
  if (typeof value === 'boolean') return value ? <Status value="active" /> : <Status value="hidden" />
  if (Array.isArray(value)) return value.length ? value.join(', ') : 'None'
  if (value && typeof value === 'object') {
    if ('en' in value && Array.isArray(value.en)) {
      const all = [value.en, value.hi, value.te].flat().filter(Boolean)
      return all.length ? all.join(', ') : 'None'
    }
    return <span className="clamp">{value.en}</span>
  }
  return value === '' ? 'Not set' : typeof value === 'string' ? label(value) : String(value)
}

export function SettingsPage() {
  const { data, error, isPending, isFetching, refetch } = useGet('/admin/settings')
  const toggle = useAction(({ key, value }) => api.put(`/admin/settings/${key}`, { value }), 'Setting saved')
  const [dialog, setDialog] = useState(null)

  if (isPending) return <div className="state" role="status">Loading…</div>
  if (error) return <div className="state" role="alert"><p>{error.message}</p><button className="button" onClick={refetch}>Try again</button></div>

  const visible = (data?.items ?? []).filter((s) => !HIDDEN_KEYS.has(s.key) && !s.key.startsWith('demo_'))
  const byKey = new Map(visible.map((s) => [s.key, s]))
  const groupedKeys = new Set(SETTING_GROUPS.flatMap((g) => g.keys))
  const otherItems = visible.filter((s) => !groupedKeys.has(s.key))
  const groups = [
    ...SETTING_GROUPS.map((g) => ({ ...g, items: g.keys.map((k) => byKey.get(k)).filter(Boolean) })).filter((g) => g.items.length > 0),
    ...(otherItems.length ? [{ title: 'Other', subtitle: 'Additional platform settings.', items: otherItems }] : []),
  ]

  const openEdit = (s) => {
    const meta = SETTING_META[s.key]
    const multi = s.key === 'fotd_rules' || s.key === 'cricket_video_channels'
    setDialog({
      key: s.key,
      title: meta?.title ?? s.description,
      fields: fieldsFor(s),
      initial: multi ? (s.value ?? {}) : { value: s.value },
      submitLabel: 'Save',
      success: 'Setting saved',
      onSubmit: (body) => api.put(`/admin/settings/${s.key}`, { value: multi ? body : body.value }),
    })
  }

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Platform settings</h1>
          <p>Changes apply right away on every app. Confirm prices and rules with the product owner before turning on paid features.</p>
        </div>
      </header>
      {toggle.error && <p className="alert" role="alert">{toggle.error.message}</p>}
      <div style={{ display: 'grid', gap: '1.75rem' }}>
        {groups.map((group) => (
          <section key={group.title}>
            <div style={{ marginBottom: '.65rem' }}>
              <h2>{group.title}</h2>
              <p className="muted" style={{ marginTop: '.2rem', fontSize: '.9rem' }}>{group.subtitle}</p>
            </div>
            <div className={`table-wrap${isFetching ? ' is-fetching' : ''}`}>
              <table className="table">
                <thead>
                  <tr><th>Setting</th><th>Value</th><th>Changed</th><th></th></tr>
                </thead>
                <tbody>
                  {group.items.map((s) => {
                    const meta = SETTING_META[s.key]
                    return (
                      <tr key={s.key}>
                        <td>
                          <div><strong>{meta?.title ?? s.description}</strong></div>
                          <div className="muted" style={{ fontSize: '.84rem', marginTop: '.2rem' }}>{meta?.hint ?? s.description}</div>
                        </td>
                        <td>{show(s)}</td>
                        <td className="nowrap">{dateTime(s.updated_at)}</td>
                        <td className="row-actions">
                          {typeof s.value === 'boolean' ? (
                            <button
                              type="button"
                              className={`button small${s.value ? '' : ' primary'}`}
                              disabled={toggle.isPending}
                              onClick={() => toggle.mutate({ key: s.key, value: !s.value })}
                            >
                              {s.value ? 'Turn off' : 'Turn on'}
                            </button>
                          ) : (
                            <button type="button" className="button small" onClick={() => openEdit(s)}>Edit</button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
      {dialog && <FormDialog {...dialog} onClose={() => setDialog(null)} />}
    </>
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
