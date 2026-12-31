import { Alert } from '@app/lib/alert'
import { useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import { BrandIcon } from '../components/brand'
import PagedList from '../components/PagedList'
import { Avatar, Button, Choices, Field, Icon, Loading, MiniSwitch, Notice, Page, Press, Problem, Row, Status, Toggle, Txt } from '../components/ui'
import { useApp } from '../context/appContext'
import { useAction, useFormat, useGet, useGoBack, useMarketSides, useMemberOnly, usePaged, useStartChat } from '../hooks'
import { compact, inDays, SOCIAL } from '../utils'

// Sale/Purchase (the client's testing sheet, 19 Dec 2026): one-day OTT seats, and YouTube, Instagram and
// Facebook accounts, listed by members for sale or as wanted. ALLU BABA only shows them; see market.disclaimer.

function usePrice() {
  const { t } = useApp()
  const { money } = useFormat()
  return (price) => (price ? money(price * 100) : t('market.free'))
}

/** The logo of the platform a listing is for: the social app's own icon, or the OTT logo from the admin panel. */
function PlatformLogo({ item, size }) {
  if (SOCIAL.some((x) => x.id === item.platform)) return <BrandIcon name={item.platform} size={size} />
  if (item.platform_logo_url) return <img src={item.platform_logo_url} alt="" width={size} height={size} className="platform-logo" />
  return <Avatar person={{ display_name: item.platform_name }} size={size} />
}

const SideBadge = ({ side }) => {
  const { t } = useApp()
  return <span className={`side-badge side-${side}`}>{t(side === 'sell' ? 'market.sell' : 'market.buy')}</span>
}

const Fact = ({ icon, children }) => <span className="listing-fact"><Icon name={icon} size={14} color="accent" /><Txt kind="small">{children}</Txt></span>

/** One listing as a card: the platform's logo, the price and the facts, then who posted it. Matches ListingRow in the app. */
export function ListingRow({ item, mine }) {
  const { t } = useApp()
  const { date, ago } = useFormat()
  const price = usePrice()
  const social = SOCIAL.find((x) => x.id === item.platform)
  return (
    <Press to={`/market/${item.id}`} className="listing-card">
      <Row className="listing-top">
        <SideBadge side={item.side} />
        <Txt kind="small" color="muted" className="flex listing-ago">{ago(item.created_at)}</Txt>
        {mine && item.status !== 'open' && <Status value={item.status} />}
      </Row>
      <Row className="listing-main">
        <PlatformLogo item={item} size={52} />
        <span className="flex">
          <Txt kind="label" color="cream" lines={2}>{item.title}</Txt>
          <Txt kind="small" color="muted" lines={1}>{social?.name ?? item.platform_name}</Txt>
        </span>
      </Row>
      <Row className="listing-facts">
        <Txt className="listing-price" color="accent">{price(item.price)}</Txt>
        {item.day && <Fact icon="calendar">{date(item.day)}</Fact>}
        {item.followers != null && <Fact icon="users-round">{t('market.followersCount', { n: compact(item.followers) })}</Fact>}
      </Row>
      <Row className="listing-foot">
        {item.user ? <Avatar person={item.user} size={28} /> : null}
        <Txt kind="small" className="flex strong" lines={1}>{item.user?.display_name}</Txt>
        <span className="listing-open"><Txt kind="small">{t('market.view')}</Txt><Icon name="chevron-right" size={16} /></span>
      </Row>
    </Press>
  )
}

/** Choosing the platform by its logo, on the form. */
function PlatformPicker({ platforms, value, onChange }) {
  const { t } = useApp()
  return (
    <div className="field" role="radiogroup" aria-label={t('market.platform')}>
      <Txt kind="label">{t('market.platform')}</Txt>
      <div className="platform-picker">
        {platforms.map((p) => (
          <Press key={p.platform} role="radio" aria-checked={value === p.platform} onClick={() => onChange(p.platform)} className={`platform-choice${value === p.platform ? ' platform-on' : ''}`}>
            <PlatformLogo item={p} size={40} />
            <Txt kind="small" lines={2}>{p.platform_name}</Txt>
          </Press>
        ))}
      </div>
    </div>
  )
}

/** The disclaimer and the Post button, above every list of listings. */
export function MarketTools({ kind }) {
  const { t } = useApp()
  const navigate = useNavigate()
  const memberOnly = useMemberOnly()
  return (
    <div className="market-tools">
      <Notice>{t('market.disclaimer')} {t('market.logoNote')}</Notice>
      <Row className="market-buttons">
        <Button className="flex" icon="plus" title={t('market.post')} onClick={() => memberOnly(() => navigate(`/market/new?kind=${kind}`))} />
        <Button kind="secondary" title={t('market.mine')} onClick={() => memberOnly(() => navigate('/market/mine'))} />
      </Row>
    </div>
  )
}

export function MarketPage() {
  const { t } = useApp()
  const sides = useMarketSides()
  const [params] = useSearchParams()
  const [kind, setKind] = useState(params.get('kind') === 'ott_seat' ? 'ott_seat' : 'social')
  const [side, setSide] = useState('')
  return (
    <PagedList grid result={usePaged('/market', { kind, side })} empty={t('market.empty')} renderItem={(item) => <ListingRow item={item} />}
      header={
        <div className="market-header">
          <MiniSwitch label={t('market.title')} options={[['social', t('market.social')], ['ott_seat', t('market.ott')]]} value={kind} onChange={setKind} />
          <Txt kind="heading" as="h2">{t(kind === 'social' ? 'market.socialTitle' : 'market.ottTitle')}</Txt>
          <MarketTools kind={kind} />
          <Choices scroll options={sides} value={side} onChange={setSide} />
        </div>
      } />
  )
}

export function MyListingsPage() {
  const { t } = useApp()
  return <PagedList result={usePaged('/market/mine')} empty={t('market.noneMine')} renderItem={(item) => <ListingRow item={item} mine />} />
}

const Detail = ({ icon, label, value }) => (value ? (
  <Row className="job-detail">
    <Icon name={icon} size={20} color="accent" />
    <span className="flex"><Txt kind="small" color="muted" as="div">{label}</Txt><Txt as="div">{value}</Txt></span>
  </Row>
) : null)

export function ListingPage() {
  const { t } = useApp()
  const { date } = useFormat()
  const price = usePrice()
  const startChat = useStartChat()
  const { id } = useParams()
  const result = useGet(`/market/${id}`)
  const item = result.data
  const close = useAction(() => api.post(`/market/${id}/close`), { refresh: ['/market'] })
  const confirmClose = () => Alert.alert(t('market.close'), t('market.closeHint'), [
    { text: t('common.cancel'), style: 'cancel' }, { text: t('market.close'), style: 'destructive', onPress: () => close.mutate() },
  ])
  const social = item && SOCIAL.find((x) => x.id === item.platform)
  return (
    <Page result={result}>
      {item && (
        <>
          <Row className="job-top">
            <SideBadge side={item.side} />
            <span className="flex" />
            {item.status !== 'open' && <Status value={item.status} />}
          </Row>
          <Row className="listing-main">
            <PlatformLogo item={item} size={64} />
            <span className="flex">
              <Txt kind="title" as="h1">{item.title}</Txt>
              <Txt kind="heading" color="accent" as="div">{price(item.price)}</Txt>
            </span>
          </Row>
          <div className="job-details">
            <Detail icon={social?.icon ?? 'tv-minimal-play'} label={t('market.platform')} value={social?.name ?? item.platform_name} />
            <Detail icon="calendar" label={t('market.day')} value={item.day && date(item.day)} />
            <Detail icon="users-round" label={t('market.followers')} value={item.followers != null && item.followers.toLocaleString('en-IN')} />
          </div>
          {item.link ? <Button kind="secondary" icon="external-link" title={t('market.link')} href={item.link} /> : null}
          {item.description ? <Txt as="p">{item.description}</Txt> : null}
          <Notice>{t('market.disclaimer')}</Notice>
          {item.user && (
            <Press to={`/u/${item.user.id}`} className="row job-applicant">
              <Avatar person={item.user} size={44} />
              <span className="flex"><Txt kind="small" color="muted" as="div">{t('market.seller')}</Txt><Txt className="strong" as="div">{item.user.display_name}</Txt></span>
            </Press>
          )}
          {item.is_mine ? (item.status === 'open' && (
            <>
              <Button title={t('market.edit')} to={`/market/${id}/edit`} />
              <Button kind="danger" title={t('market.close')} busy={close.isPending} onClick={confirmClose} />
            </>
          )) : (
            <>
              {item.user && <Button icon="message-circle" title={t('chat.message')} onClick={() => startChat(item.user)} />}
              <Button kind="secondary" icon="flag" title={t('market.report')} to={`/report/listing/${id}`} />
            </>
          )}
        </>
      )}
    </Page>
  )
}

function ListingForm({ listing }) {
  const { t } = useApp()
  const { date } = useFormat()
  const goBack = useGoBack()
  const [params] = useSearchParams()
  const platforms = useGet('/ott-platforms').data?.items ?? []
  const [form, setForm] = useState({
    kind: listing?.kind ?? (params.get('kind') === 'ott_seat' ? 'ott_seat' : 'social'), side: listing?.side ?? 'sell', platform: listing?.platform ?? '',
    title: listing?.title ?? '', price: listing ? String(listing.price) : '', day: listing?.day ?? '',
    followers: listing?.followers != null ? String(listing.followers) : '', link: listing?.link ?? '', description: listing?.description ?? '',
  })
  const [accepted, setAccepted] = useState(false)
  const set = (key) => (value) => setForm((current) => ({ ...current, [key]: value }))
  const ott = form.kind === 'ott_seat'
  const save = useAction(() => {
    const body = {
      kind: form.kind, side: form.side, platform: form.platform, title: form.title.trim(), price: Number(form.price || 0),
      day: ott ? form.day : null, followers: !ott && form.followers ? Number(form.followers) : null,
      link: !ott && form.link.trim() ? form.link.trim() : null, description: form.description.trim(), accept_terms: accepted,
    }
    return listing ? api.put(`/market/${listing.id}`, body) : api.post('/market', body)
  }, {
    refresh: ['/market'],
    onSuccess: () => { goBack(); Alert.alert(t('market.posted')) },
  })
  const days = Array.from({ length: 30 }, (_, i) => inDays(i))
  const digits = (key) => (v) => set(key)(v.replace(/\D/g, '').slice(0, key === 'price' ? 8 : 10))
  const complete = accepted && form.platform && form.title.trim().length >= 3 && (!ott || form.day) && (ott || !form.link.trim() || /^https:\/\//.test(form.link.trim()))
  return (
    <Page>
      {!listing && (
        <MiniSwitch label={t('market.title')} options={[['social', t('market.social')], ['ott_seat', t('market.ott')]]} value={form.kind}
          onChange={(kind) => setForm((current) => ({ ...current, kind, platform: '' }))} />
      )}
      <Choices label={t('market.side')} options={[{ id: 'sell', name: t('market.sideSell') }, { id: 'buy', name: t('market.sideBuy') }]} value={form.side} onChange={set('side')} />
      <PlatformPicker value={form.platform} onChange={set('platform')}
        platforms={ott ? platforms.map((p) => ({ platform: p.id, platform_name: p.name, platform_logo_url: p.logo_url })) : SOCIAL.map((x) => ({ platform: x.id, platform_name: x.name }))} />
      <Field label={t('market.listingTitle')} value={form.title} onChange={set('title')} maxLength={120} placeholder={ott ? t('market.titleHint') : undefined} />
      <Field label={t('market.price')} value={form.price} onChange={digits('price')} inputMode="numeric" />
      {ott ? (
        <Choices scroll label={t('market.day')} options={days.map((d) => ({ id: d, name: date(d) }))} value={form.day} onChange={set('day')} />
      ) : (
        <>
          <Field label={t('market.followers')} value={form.followers} onChange={digits('followers')} inputMode="numeric" hint={t('common.optional')} />
          <Field label={t('market.link')} value={form.link} onChange={set('link')} type="url" autoCapitalize="none" placeholder="https://" hint={t('common.optional')} />
        </>
      )}
      <Field label={t('market.description')} value={form.description} onChange={set('description')} multiline maxLength={1000} hint={t('common.optional')} />
      <Notice>{t('market.disclaimer')}</Notice>
      <Toggle label={t('market.accept')} value={accepted} onChange={setAccepted} />
      <Button title={t('market.post')} busy={save.isPending} disabled={!complete} onClick={() => save.mutate()} />
    </Page>
  )
}

export const NewListingPage = () => <ListingForm />

export function EditListingPage() {
  const { id } = useParams()
  const listing = useGet(`/market/${id}`)
  if (listing.isPending) return <Loading />
  if (listing.error) return <Problem error={listing.error} onRetry={listing.refetch} />
  return <ListingForm listing={listing.data} />
}
