import videosPicture from '@app/assets/tiles/videos.jpg'
import { ownFirst } from '@app/lib/language'
import { discoverTiles } from '@app/lib/sections'
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { api, query } from '../api/client'
import { GoldCard, Logo, Pill, Script } from '../components/brand'
import BannerSlider from '../components/BannerSlider'
import LogoGrid from '../components/LogoGrid'
import PagedList from '../components/PagedList'
import ChannelGrid from '../components/ChannelGrid'
import { Art, Avatar, Dropdown, Empty, Icon, Loading, MiniSwitch, Page, Press, Problem, TextTabs, Txt } from '../components/ui'
import { useApp } from '../context/appContext'
import { useAction, useContentLanguage, useDelayed, useFormat, useGet, useMemberOnly, usePaged, usePlanOnly } from '../hooks'
import { compact, groupName, inLanguage } from '../utils'
import { TvPlayer } from './LivePlayerPage'

// Discover, Book Tickets and Clubs from the client's Excel sheet (3 Dec 2026).
// Matches mobile/src/screens/ExploreScreens.js, so change both together.

// Tiles that show a picture instead of an icon (the client's testing sheet, 29 Dec 2026).
const PICTURES = { videos: videosPicture }

function Tile({ tone, icon, title, hint, live, to }) {
  const { t } = useApp()
  const picture = PICTURES[tone]
  return (
    <Press to={to} label={title} className={`discover-tile ${picture ? 'tile-picture' : `tile-${tone}`}`}>
      {picture ? <><img className="tile-picture-image" src={picture} alt="" /><span className="tile-picture-shade" /></>
        : <span className="tile-icon"><Icon name={icon} size={34} color="onImage" /></span>}
      <span className="flex">
        {live && <span className="tile-live">{t('discover.live')}</span>}
        <Txt className={title.length > 20 ? 'tile-title tile-title-long' : 'tile-title'} lines={title.length > 20 ? 3 : 2}>{title}</Txt>
        <Txt className="tile-hint" lines={1}>{hint}</Txt>
      </span>
      <span className="tile-arrow"><Icon name="chevron-right" size={16} /></span>
    </Press>
  )
}

export function DiscoverPage() {
  const { t, settings, banners } = useApp()
  const hasPicture = banners.some((b) => b.placement === 'discover' && b.image_url)
  // Admins can hide tiles and change their order (Settings, App sections).
  const tiles = discoverTiles(settings, [
    ['tv', 'tv', 'LiveTv', '/live/tv', true], ['radio', 'radio', 'LiveRadio', '/live/fm', true], ['news', 'newspaper', 'LiveNews', '/live/news'],
    ['movienews', 'file-text', 'MovieNews', '/movie-news'], ['papers', 'newspaper', 'Papers', '/papers'], ['videos', 'clapperboard', 'MovieVideos', '/watch'], ['movies', 'film', 'Movies', '/movies'],
    ...(settings.market_enabled !== false ? [['ott', 'tv-minimal-play', 'OttPlatforms', '/ott']] : []), ['jobs', 'briefcase-business', 'Jobs', '/jobs'],
    ...(settings.market_enabled !== false ? [['market', 'handshake', 'Market', '/market']] : []), ['cricket', 'trophy', 'Cricket', '/cricket', true],
    // Meeting rooms and Fan of the Day have their own tiles (the client's testing sheet, 19 Dec 2026).
    ...(settings.rooms_enabled ? [['rooms', 'mic', 'Rooms', '/rooms']] : []), ['fotd', 'star', 'FanOfTheDay', '/fan-of-the-day'],
    ['membership', 'crown', 'Membership', '/membership'], ['referral', 'gift', 'Referral', '/points'],
  ])
  return (
    <Page className="page-flush">
      {/* Pictures added in the admin panel (Banners, Discover) replace the built-in one. */}
      {hasPicture ? <BannerSlider placement="discover" className="banner-slider-inset banner-slider-discover" /> : (
        <div className="discover-hero">
          <span className="discover-logo"><Logo size={26} /></span>
          <div className="discover-hero-text">
            <Txt className="discover-title" color="onImage">{t('discover.hero')}</Txt>
            <Script size={22}>{t('discover.heroWith')}</Script>
            <span className="discover-tag"><Txt kind="small" color="onAccent" className="bold">{t('discover.heroTag')}</Txt></span>
          </div>
        </div>
      )}
      <div className="tiles">
        {tiles.map(([tone, icon, key, to, live]) => (
          <Tile key={key} tone={tone} icon={icon} live={live} to={to} title={t(`discover.${key}`)} hint={t(`discover.${key}Hint`)} />
        ))}
      </div>
    </Page>
  )
}

const Logomark = ({ item, size = 46 }) => <Avatar person={{ display_name: item.name, avatar_url: item.logo_url }} size={size} />

/**
 * Live TV, Live News and Live Radio (the client's sheets of 19 and 26 Dec 2026): a Telugu / Hindi dropdown above the
 * heading, then the channels three to a row. Live TV leaves out Sports, which has its own place under Cricket. It also starts playing a
 * channel at the top, with the others below to switch to (the client's testing sheet). Matches LiveScreen.
 */
export function LivePage() {
  const { t } = useApp()
  const { kind } = useParams()
  const above = useOutletContext()
  const [language, setLanguage] = useContentLanguage()
  const result = useGet(`/live-links?kind=${kind}`)
  const items = inLanguage(result.data?.items ?? [], language).filter((x) => kind !== 'tv' || !/sport/i.test(x.group ?? ''))
  // The channel at the top: the one the member picked, or else the first that plays.
  const [picked, setPicked] = useState(null)
  const [failed, setFailed] = useState([])
  const top = useRef(null)
  const playable = kind === 'tv' ? items.filter((x) => x.stream_url) : []
  const playing = playable.find((x) => x.id === picked) ?? playable.find((x) => !failed.includes(x.id)) ?? playable[0]
  const tryNext = () => { if (playing.id !== picked) setFailed((ids) => (ids.includes(playing.id) ? ids : [...ids, playing.id])) }
  const pick = (item) => { setPicked(item.id); top.current?.scrollIntoView({ block: 'start' }) }
  const others = items.filter((x) => x !== playing)
  const groups = [...new Set(others.map((x) => x.group || ''))]
  return (
    <Page result={result}>
      {/* The language is above the page's heading (the client's testing sheet, row 78). */}
      {above && createPortal(<Dropdown label={t('switch.language')} options={[['te', t('switch.telugu')], ['hi', t('switch.hindi')]]} value={language} onChange={setLanguage} />, above)}
      {playing && <div ref={top} className="live-top"><TvPlayer key={playing.id} item={playing} onFail={tryNext} /></div>}
      {items.length === 0 && <Empty text={t('live.empty')} />}
      {groups.map((group) => (
        <section key={group} className="live-group">
          {group ? <Txt kind="heading" as="h2">{groupName(group)}</Txt> : null}
          <ChannelGrid items={others.filter((x) => (x.group || '') === group)} onPick={kind === 'tv' ? pick : undefined} />
        </section>
      ))}
    </Page>
  )
}

/** Film stories from the newspapers. Each opens on the newspaper's own site. */
export function FilmStories({ items }) {
  const { ago } = useFormat()
  return items.map((item) => (
    <Press key={item.id} href={item.url} className="headline">
      {item.image ? <img src={item.image} alt="" loading="lazy" className="headline-image" /> : null}
      <span className="flex"><Txt kind="label" color="cream" lines={3}>{item.title}</Txt><Txt kind="small" color="muted" lines={1}>{item.published_at ? `${item.source} · ${ago(item.published_at)}` : item.source}</Txt></span>
    </Press>
  ))
}

/**
 * Movie News (the client's testing sheet, 19 Dec 2026): a Telugu / Hindi switch, then Tollywood or Bollywood film news
 * websites, or the latest film stories from the newspapers in that language. Matches MovieNewsScreen in the app.
 */
export function MovieNewsPage() {
  const { t } = useApp()
  const [tab, setTab] = useState('websites')
  const [language, setLanguage] = useContentLanguage()
  const sites = useGet('/live-links?kind=website')
  const news = useGet(`/film-news?language=${language}`, { enabled: tab === 'articles' })
  const items = inLanguage(sites.data?.items ?? [], language)
  return (
    <>
      <TextTabs options={['websites', 'articles'].map((id) => ({ id, name: t(`movienews.${id}`) }))} value={tab} onChange={setTab} />
      <Page result={tab === 'articles' ? news : sites}>
        {/* The language is next to the heading, on the right (the client's testing sheet). */}
        <div className="head-switch">
          <Txt kind="heading" as="h2">{t(language === 'hi' ? 'movienews.bollywood' : 'movienews.tollywood')}</Txt>
          <MiniSwitch label={t('switch.language')} options={[['te', t('switch.telugu')], ['hi', t('switch.hindi')]]} value={language} onChange={setLanguage} />
        </div>
        {tab === 'websites' ? <LogoGrid items={items} /> : (
          <>
            {news.data?.items.length === 0 && <Empty text={t('movienews.noHeadlines')} />}
            <FilmStories items={news.data?.items ?? []} />
          </>
        )}
      </Page>
    </>
  )
}

/** One newspaper: its latest film headlines. Each story opens on the newspaper's own site. */
export function NewspaperPage() {
  const { t } = useApp()
  const { ago } = useFormat()
  const { id } = useParams()
  const result = useGet(`/newspapers/${id}`)
  const paper = result.data
  return (
    <Page result={result}>
      {paper && (
        <>
          <GoldCard className="paper">
            <Logomark item={paper} size={52} />
            <span className="flex"><Txt kind="label" color="cream" as="h1">{paper.name}</Txt><Txt kind="small" color="muted">{paper.group}</Txt></span>
            <Pill on icon="external-link" title={t('movienews.visit')} label={t('movienews.openPaper', { name: paper.name })} href={paper.url} />
          </GoldCard>
          {paper.items.length === 0 && <Empty text={t('movienews.noHeadlines')} />}
          <div>
            {paper.items.map((item) => (
              <Press key={item.id} href={item.url} className="headline">
                {/* Some papers refuse pictures to other sites, so a missing one is simply left out. */}
                {item.image ? <img src={item.image} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.hidden = true }} /> : null}
                <span className="flex"><Txt kind="label" color="cream" lines={3}>{item.title}</Txt>{item.published_at ? <Txt kind="small" color="muted">{ago(item.published_at)}</Txt> : null}</span>
              </Press>
            ))}
          </div>
          {paper.items.length > 0 && <Txt kind="small" color="muted">{t('movienews.credit', { name: paper.name })}</Txt>}
        </>
      )}
    </Page>
  )
}

// The client wants a poster tap to go straight to booking: the link for the chosen city first, BookMyShow before

/** Book Tickets: popular movies, then the booking apps for your city. Booking happens on their own sites. */
export function BookTicketsPage() {
  const { t, pick, user, language } = useApp()
  // Every film shows. A member's own city only decides which booking link opens.
  const city = user?.city ?? ''
  const movies = useGet('/tickets?limit=50')
  const providers = useGet(`/tickets/providers${query({ city: city || undefined })}`).data?.items ?? []
  const linkFor = (movie, name) => {
    const links = (movie.ticket_links ?? []).filter((l) => l.provider === name)
    return links.find((l) => city && l.city?.toLowerCase() === city.toLowerCase()) ?? links.find((l) => !l.city) ?? links[0]
  }
  return (
    <Page className="page-flush">
      {/* No sliding pictures, city choice or search box (the client's testing sheet). */}
      <div className="ticket-head">
        <Txt kind="small" color="muted">{t('tickets.subtitle')}</Txt>
      </div>
      {/* One section for each booking site, with its logo, and the films the team added for it (the client's testing
          sheet, 19 Dec 2026). Tapping a film opens it on that site. Matches BookTicketsScreen in the app. */}
      {movies.isPending && <Loading />}
      {providers.map((p) => {
        const films = ownFirst(movies.data?.items ?? [], language)
          .map((movie) => ({ movie, link: linkFor(movie, p.name) }))
          .filter((x) => x.link)
        return (
          <section key={p.id} className="site-section">
            <Press href={p.url ?? undefined} disabled={!p.url} className="site-head">
              <span className="provider-logo">{p.logo_url ? <img src={p.logo_url} alt="" /> : <Txt className="provider-initial" color="onAccent">{p.name.charAt(0)}</Txt>}</span>
              <Txt kind="heading" as="h2" className="flex">{p.name}</Txt>
              <Icon name="external-link" size={18} color="accent" />
            </Press>
            {films.length ? (
              <div className="poster-row">
                {films.map(({ movie, link }) => (
                  <Press key={movie.id} href={link.url} label={`${pick(movie, 'title')}, ${p.name}`} className="poster-card">
                    <Art url={movie.poster_url} title={pick(movie, 'title')} seed={movie.id} className="poster-art" />
                    <Txt className="poster-title" color="cream" lines={2}>{pick(movie, 'title')}</Txt>
                  </Press>
                ))}
              </div>
            ) : <Txt kind="small" color="muted" className="padded-x">{t('tickets.noFilms', { name: p.name })}</Txt>}
          </section>
        )
      })}
      <Txt kind="small" color="muted" className="padded">{t('tickets.note')}</Txt>
    </Page>
  )
}

/** The Clubs tab: search, then the categories such as Hero and Movie Lovers. */
export function ClubCategoriesPage() {
  const { t, pick } = useApp()
  const navigate = useNavigate()
  const planOnly = usePlanOnly('club_creation_requires_subscription')
  const [text, setText] = useState('')
  // Movies or cricket, and for movies Telugu or Hindi (the client's testing sheet, 19 Dec 2026). Matches the app.
  const [field, setField] = useState('movies')
  const [language, setLanguage] = useContentLanguage()
  const q = useDelayed(text.trim())
  const categories = useGet(`/club-categories?field=${field}`)
  const found = usePaged('/fan-clubs', { q }, { enabled: q.length >= 2 })
  const header = (
    <div className="clubs-header">
      <div className="clubs-brand">
        <Logo size={30} tagline="Fans • Connect • Celebrate" />
        <span className="flex"><Txt kind="title" color="cream" as="h1">{t('clubs.title')}</Txt><Txt kind="small" color="muted">{t('clubs.subtitle')}</Txt></span>
      </div>
      <label className="pill-search pill-search-flush">
        <Icon name="search" size={20} color="muted" />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('clubs.search')} aria-label={t('clubs.search')} />
      </label>
      <div className="club-actions">
        <Pill icon="users-round" title={t('club.mine')} to="/clubs/mine" />
        <Pill icon="plus" title={t('club.create')} onClick={() => planOnly(() => navigate('/clubs/new'))} />
      </div>
      {q.length < 2 && (
        <div className="club-switches">
          <MiniSwitch label={t('switch.field')} options={[['movies', t('home.movies')], ['cricket', t('home.cricket')]]} value={field} onChange={setField} />
          {field === 'movies' && <MiniSwitch label={t('switch.language')} options={[['te', t('switch.telugu')], ['hi', t('switch.hindi')]]} value={language} onChange={setLanguage} />}
        </div>
      )}
    </div>
  )
  if (q.length >= 2) {
    return (
      <PagedList result={found} header={header} empty={t('club.empty')} renderItem={(club) => (
        <Press to={`/clubs/${club.id}`} className="group-row">
          <Art url={club.photo_url} title={club.name} seed={club.id} bare className="group-art" />
          <span className="flex"><Txt kind="label" color="cream">{club.name}</Txt><Txt kind="small" color="muted">{t(club.member_count === 1 ? 'clubs.member' : 'clubs.members', { n: compact(club.member_count) })}</Txt></span>
          <Icon name="chevron-right" size={18} color="muted" />
        </Press>
      )} />
    )
  }
  return (
    <Page result={categories} className="page-flush">
      {header}
      <div className="categories">
        {(categories.data?.items ?? []).map((c) => (
          <Press key={c.id} to={`/club-categories/${c.id}${field === 'movies' ? `?language=${language}` : ''}`} className="category">
            <Art url={c.banner_url} title={pick(c, 'name')} seed={c.key ?? c.id} bare className="category-art" />
            <Txt className="category-name" color="cream" lines={1}>{pick(c, 'name')}</Txt>
            <Txt className="category-members" color="muted" lines={1}>{t(c.member_count === 1 ? 'clubs.member' : 'clubs.members', { n: compact(c.member_count) })}</Txt>
          </Press>
        ))}
      </div>
    </Page>
  )
}

/**
 * A category page, such as Hero: its sub-groups only, such as Allu Arjun Fans (the client's testing sheet, 19 Dec 2026).
 * Opening a sub-group shows its posts. Matches ClubCategoryScreen in the app.
 */
export function ClubCategoryPage() {
  const { t, pick, ready } = useApp()
  const memberOnly = useMemberOnly()
  const planOnly = usePlanOnly('club_creation_requires_subscription')
  const navigate = useNavigate()
  const { id } = useParams()
  const language = new URLSearchParams(useLocation().search).get('language')
  const result = useGet(`/club-categories/${id}${language ? `?language=${language}` : ''}`)
  const join = useAction((clubId) => api.put(`/fan-clubs/${clubId}/membership`), { refresh: [`/club-categories/${id}`, '/fan-clubs'] })
  if (result.isPending) return <Loading />
  if (result.error) return <Problem error={result.error} onRetry={result.refetch} />
  const c = result.data
  const groups = [...c.top, ...c.groups]
  const joined = ready && c.club?.membership?.status === 'active'
  return (
    <Page>
      <Txt kind="title" color="cream" as="h1">{pick(c, 'name')}</Txt>
      {c.tagline ? <Script size={24}>{c.tagline}</Script> : null}
      <div className="cat-actions">
        {c.club && <Pill on={joined} icon={joined ? 'check' : 'users-round'} title={t(joined ? 'clubs.joined' : 'clubs.join')} busy={join.isPending}
          onClick={() => (joined ? navigate(`/clubs/${c.club.id}`) : memberOnly(() => join.mutate(c.club.id)))} />}
        <Pill icon="plus" title={t('clubs.startGroup')} onClick={() => planOnly(() => navigate(`/clubs/new?category=${c.id}`))} />
      </div>
      {groups.length === 0 && <Empty text={t('clubs.noGroups')} />}
      <div className="star-grid">
        {groups.map((club) => (
          <Press key={club.id} to={`/clubs/${club.id}`} className="star-tile">
            <Art url={club.photo_url} title={club.star ? pick(club.star, 'name') : club.name} seed={club.id} bare className="star-art" />
            <Txt className="star-name" color="cream" lines={2}>{club.star ? pick(club.star, 'name') : club.name}</Txt>
            <Txt className="star-members" color="muted">{t(club.member_count === 1 ? 'clubs.member' : 'clubs.members', { n: compact(club.member_count) })}</Txt>
          </Press>
        ))}
      </div>
    </Page>
  )
}
