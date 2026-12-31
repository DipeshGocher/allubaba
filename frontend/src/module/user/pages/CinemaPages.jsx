import { posterColors } from '@app/theme'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import tmdbLogo from '@app/assets/brands/tmdb.png'
import { youtubeId, youtubeThumb } from '@app/lib/video'
import { api } from '../api/client'
import PagedList from '../components/PagedList'
import PostCard from '../components/PostCard'
import { BrandIcon } from '../components/brand'
import { LinkButton } from '../components/shared'
import { Empty, MiniSwitch, Avatar, Art, Button, Choices, Field, Icon, Loading, MenuItem, Notice, Page, Poster, Press, Problem, Row, Section, Status, Ticket, ToolBar, Txt } from '../components/ui'
import { MatchCard } from './CricketPage'
import { FilmStories } from './ExplorePages'
import { ListingRow, MarketTools } from './MarketPages'
import { useApp } from '../context/appContext'
import { useAction, useContentLanguage, useDelayed, useFormat, useGet, useMarketSides, useMemberOnly, usePaged } from '../hooks'

// Matches mobile/src/screens/CinemaScreens.js, so change both together.

const PATHS = { Ott: '/ott', News: '/news', Watch: '/watch', Jobs: '/jobs', Celebrities: '/stars' }

/** One coloured block in the Discover mosaic. Matches Block in the app. */
function Block({ name, icon, colour, tall, wide }) {
  const { t } = useApp()
  const [background, text] = posterColors[colour]
  return (
    <Press to={PATHS[name]} className={`block${tall ? ' block-tall' : ''}${wide ? ' block-wide' : ''}`} style={{ background, color: text }}>
      <Icon name={icon} size={30} />
      <span className="block-text">
        <Txt kind="heading" style={{ color: text }}>{t(`discover.${name}`)}</Txt>
        <Txt kind="small" style={{ color: text }}>{t(`discover.${name}Hint`)}</Txt>
      </span>
    </Press>
  )
}

export function DiscoverPage() {
  const { t, pick } = useApp()
  const movies = useGet('/movies?limit=12').data?.items ?? []
  return (
    <Page className="discover">
      <div className="padded-x">
        <Ticket tone="accent" to="/tickets" label={t('discover.Tickets')} stub={<Icon name="ticket" size={30} color="onAccent" />}>
          <Txt kind="title" color="onAccent">{t('discover.Tickets')}</Txt>
          <Txt color="onAccent">{t('discover.TicketsHint')}</Txt>
        </Ticket>
      </div>
      {movies.length > 0 && (
        <section className="rail-movies">
          <Row className="rail-head">
            <Txt kind="title" as="h2" className="flex">{t('discover.Movies')}</Txt>
            <Press to="/movies" className="see-all"><Txt kind="label" color="accent">{t('common.seeAll')}</Txt></Press>
          </Row>
          <div className="rail-items">
            {movies.map((movie) => (
              <Press key={movie.id} to={`/movies/${movie.id}`} className="rail-item">
                <Poster url={movie.poster_url} title={pick(movie, 'title')} seed={movie.id} width={124} />
                <Txt kind="label" lines={2}>{pick(movie, 'title')}</Txt>
                <Status value={movie.release_status} />
              </Press>
            ))}
          </div>
        </section>
      )}
      <div className="mosaic">
        <Block name="Ott" icon="tv" colour={2} wide />
        <Row className="mosaic-row">
          <Block name="News" icon="newspaper" colour={3} tall />
          <div className="mosaic-column">
            <Block name="Watch" icon="circle-play" colour={4} />
            <Block name="Jobs" icon="briefcase" colour={5} />
          </div>
        </Row>
        <Block name="Celebrities" icon="star" colour={1} wide />
      </div>
      <div className="padded-x">
        <Ticket tone="red" to="/fan-of-the-day" label={t('discover.FanOfTheDay')} stub={<span className="wiggle"><Icon name="trophy" size={30} color="onRed" /></span>}>
          <Txt kind="title" color="onRed">{t('discover.FanOfTheDay')}</Txt>
          <Txt color="onRed">{t('discover.FanOfTheDayHint')}</Txt>
        </Ticket>
      </div>
    </Page>
  )
}

function SearchHeader({ text, setText, placeholder, children }) {
  return (
    <div>
      <div className="search-box"><Field placeholder={placeholder} value={text} onChange={setText} maxLength={80} type="search" /></div>
      {children}
    </div>
  )
}

function MovieRow({ movie, children }) {
  const { pick } = useApp()
  const { date } = useFormat()
  return (
    <div className="tile">
      <Press to={`/movies/${movie.id}`} className="tile-main">
        <Poster url={movie.poster_url} title={pick(movie, 'title')} />
        <span className="flex">
          <Txt kind="heading">{pick(movie, 'title')}</Txt>
          <Status value={movie.release_status} />
          {movie.release_date && <Txt kind="small" color="muted">{date(movie.release_date)}</Txt>}
          {movie.locations?.length > 0 && <Txt kind="small" color="muted">{movie.locations.join(', ')}</Txt>}
        </span>
      </Press>
      {children}
    </div>
  )
}

/** Each booking site is a marigold ticket stub that opens the provider. */
const TicketLinks = ({ links }) => (
  <div className="links">
    {links.map((link) => (
      <Ticket key={link.id} tone="accent" href={link.url} label={link.provider}>
        <Txt kind="heading" color="onAccent">{link.provider}</Txt>
        {link.city ? <Txt kind="small" color="onAccent">{link.city}</Txt> : null}
      </Ticket>
    ))}
  </div>
)

export function TicketsPage() {
  const { t } = useApp()
  const [text, setText] = useState('')
  const [city, setCity] = useState('')
  const cities = useGet('/tickets/cities').data?.items ?? []
  return (
    <PagedList grid result={usePaged('/tickets', { q: useDelayed(text.trim()), city })} empty={t('tickets.empty')}
      header={
        <SearchHeader text={text} setText={setText} placeholder={t('movies.search')}>
          <Txt kind="small" color="muted" className="note">{t('tickets.note')}</Txt>
          {cities.length > 0 && <Choices scroll optional options={cities.map((c) => ({ id: c, name: c }))} value={city} onChange={setCity} />}
        </SearchHeader>
      }
      renderItem={(movie) => <MovieRow movie={movie}><TicketLinks links={movie.ticket_links} /></MovieRow>} />
  )
}

/**
 * Movies and Matches (the client's testing sheet, 19 Dec 2026): a Movies / Cricket switch and a Telugu / Hindi switch,
 * then Coming soon, Released or OTT. No search, and only films that have a picture. Cricket shows the upcoming matches.
 */
export function MoviesPage() {
  const { t } = useApp()
  const [field, setField] = useState('movies')
  const [language, setLanguage] = useContentLanguage(true)
  const [show, setShow] = useState('coming')
  const result = usePaged('/movies', { language, show, with_poster: 'true' }, { enabled: field === 'movies' })
  const cricket = useGet('/cricket', { enabled: field === 'cricket' })
  const switches = (
    <div className="movie-head">
      <div className="club-switches">
        <MiniSwitch label={t('switch.field')} options={[['movies', t('home.movies')], ['cricket', t('home.cricket')]]} value={field} onChange={setField} />
        {field === 'movies' && <MiniSwitch label={t('switch.language')} options={[['te', t('switch.telugu')], ['hi', t('switch.hindi')], ['en', t('switch.english')]]} value={language} onChange={setLanguage} />}
      </div>
      {field === 'movies' && <Choices options={['coming', 'released', 'ott'].map((id) => ({ id, name: t(`movies.show.${id}`) }))} value={show} onChange={setShow} />}
    </div>
  )
  if (field === 'cricket') {
    const matches = cricket.data?.matches ?? []
    const groups = [
      ['cricket.live', matches.filter((m) => m.live)], ['cricket.scheduled', matches.filter((m) => !m.started)],
      ['cricket.results', matches.filter((m) => m.started && !m.live)],
    ].filter(([, list]) => list.length)
    return (
      <Page>
        {switches}
        {cricket.isPending ? <Loading /> : cricket.error ? <Problem error={cricket.error} onRetry={cricket.refetch} /> : groups.length === 0 && <Empty text={t('cricket.noMatches')} />}
        {groups.map(([title, list]) => <Section key={title} title={t(title)}>{list.map((match) => <MatchCard key={match.id} match={match} wide />)}</Section>)}
      </Page>
    )
  }
  return <PagedList grid result={result} empty={t('movies.empty')} renderItem={(movie) => <MovieRow movie={movie}><MovieActions movie={movie} /></MovieRow>} header={switches} />
}

// Following a film also joins its fan club, which starts with its first follower (the client's sheet of 26 Dec 2026).
const MOVIE_REFRESH = ['/movies', '/profiles', '/posts', '/fan-clubs', '/club-categories']

/** Follow, post about, or read and write comments on a film from the list (the client's testing sheet, 19 Dec 2026). */
function MovieActions({ movie }) {
  const { t } = useApp()
  const navigate = useNavigate()
  const memberOnly = useMemberOnly()
  const path = `/users/me/favourites/movie/${movie.id}`
  const follow = useAction(() => (movie.following ? api.del(path) : api.put(path)), { refresh: MOVIE_REFRESH })
  return (
    <ToolBar tools={[
      { icon: movie.following ? 'check' : 'plus', label: t(movie.following ? 'profile.unfollow' : 'profile.follow'), on: movie.following, busy: follow.isPending, onClick: () => memberOnly(() => follow.mutate()) },
      { icon: 'square-pen', label: t('home.post'), to: `/create?movie=${movie.id}` },
      { icon: 'message-circle', label: t('movies.comments'), onClick: () => navigate(`/movies/${movie.id}`, { state: { comments: true } }) },
    ]} />
  )
}

function FollowButton({ type, item, refresh }) {
  const { t } = useApp()
  const memberOnly = useMemberOnly()
  const path = `/users/me/favourites/${type}/${item.id}`
  const follow = useAction(() => (item.following ? api.del(path) : api.put(path)), { refresh })
  return (
    <Button kind={item.following ? 'secondary' : 'primary'} title={t(item.following ? 'profile.unfollow' : 'profile.follow')} busy={follow.isPending}
      onClick={() => memberOnly(() => follow.mutate())} />
  )
}

/** Recent fan posts about a movie or star, which is where members share reviews. */
function Discussion({ params, createLink, focus }) {
  const { t } = useApp()
  const top = useRef(null)
  useEffect(() => { if (focus) top.current?.scrollIntoView({ block: 'start' }) }, [focus])
  const posts = usePaged('/posts', { ...params, feed: 'latest' })
  return (
    <div ref={top} className="discussion-top">
      <Section title={t('movies.discussion')}>
        {createLink && <Button kind="secondary" icon="square-pen" title={t('movies.writePost')} to={createLink} />}
        {posts.isSuccess && posts.items.length === 0 && <Txt color="muted">{t('movies.noPosts')}</Txt>}
        <div className="discussion">{posts.items.slice(0, 20).map((post) => <PostCard key={post.id} post={post} />)}</div>
      </Section>
    </div>
  )
}

/** One TMDB review: the first lines, with Read more, and a link to the whole review on TMDB. */
function Review({ review }) {
  const { t } = useApp()
  const { date } = useFormat()
  const [open, setOpen] = useState(false)
  return (
    <div className="review">
      <Row className="review-head">
        <Txt kind="label" className="flex" lines={1}>{review.author}</Txt>
        {review.rating != null && <Txt kind="small" color="accent" className="bold">★ {review.rating}/10</Txt>}
      </Row>
      {review.written_at ? <Txt kind="small" color="muted">{date(review.written_at)}</Txt> : null}
      <Txt lines={open ? undefined : 4} className="review-text">{review.content}</Txt>
      <Row className="review-links">
        <Press onClick={() => setOpen(!open)} className="inline-link"><Txt kind="small" color="accent" className="bold">{t(open ? 'movies.less' : 'movies.more')}</Txt></Press>
        {review.url ? <Press href={review.url} className="inline-link"><Txt kind="small" color="muted">{t('movies.readOnTmdb')}</Txt></Press> : null}
      </Row>
    </div>
  )
}

export function MoviePage() {
  const { t, pick } = useApp()
  const { date } = useFormat()
  const navigate = useNavigate()
  const { id } = useParams()
  const { state } = useLocation()
  const result = useGet(`/movies/${id}`)
  const movie = result.data
  const other = movie && (pick(movie, 'title') === movie.title ? movie.title_te : movie.title)
  const trailer = movie && youtubeId(movie.trailer_url)
  return (
    <Page result={result} className="split page-hero">
      {movie && (
        <>
          <div className="split-side">
            <Art url={movie.backdrop_url ?? movie.poster_url} title={pick(movie, 'title')} seed={movie.id} bare fade drift className="hero">
              <span className="hero-text">
                <Txt kind="display" as="h1">{pick(movie, 'title')}</Txt>
                {other ? <Txt kind="heading" color="accent">{other}</Txt> : null}
              </span>
            </Art>
            <Row className="wrap">
              <Status value={movie.release_status} />
              <Txt color="muted">{[date(movie.release_date), ...movie.genres.map((g) => pick(g, 'name'))].filter(Boolean).join(' · ')}</Txt>
            </Row>
            {movie.rating != null || movie.runtime || movie.directors?.length ? (
              <Row className="wrap">
                {movie.rating != null && <span className="rating-chip"><Txt kind="label" color="onAccent">★ {movie.rating.toFixed(1)}</Txt><Txt kind="small" color="onAccent">TMDB · {t('movies.votes', { n: movie.rating_count })}</Txt></span>}
                <Txt kind="small" color="muted" className="flex">{[
                  movie.runtime ? t('movies.runtime', { h: Math.floor(movie.runtime / 60), m: movie.runtime % 60 }) : null,
                  movie.directors?.length ? t('movies.directedBy', { names: movie.directors.join(', ') }) : null,
                ].filter(Boolean).join(' · ')}</Txt>
              </Row>
            ) : null}
            <FollowButton type="movie" item={movie} refresh={MOVIE_REFRESH} />
            {movie.club && <Button kind="secondary" icon="users-round" title={t('movies.fanClub')} to={`/clubs/${movie.club.id}`} />}
            {trailer ? (
              <Press onClick={() => navigate(`/play/${trailer}`, { state: { title: pick(movie, 'title'), movieId: movie.id } })} className="trailer">
                <BrandIcon name="youtube" size={28} /><Txt kind="label" className="flex">{t('movies.trailer')}</Txt><Icon name="play" size={18} color="accent" />
              </Press>
            ) : null}
            {movie.synopsis ? <Txt>{movie.synopsis}</Txt> : null}
            {movie.ticket_links.length > 0 && (
              <Section title={t('discover.Tickets')}>
                <Txt kind="small" color="muted">{t('tickets.note')}</Txt>
                <TicketLinks links={movie.ticket_links} />
              </Section>
            )}
            {movie.ott.length > 0 && (
              <Section title={t('discover.Ott')}>
                {movie.ott.map((item) => <MenuItem key={item.id} title={item.platform} detail={t(`status.${item.status}`)} to={`/ott/${item.id}`} />)}
              </Section>
            )}
            {movie.cast_members.length > 0 && (
              <Section title={t('movies.cast')}>
                {movie.cast_members.map((person) => <MenuItem key={person.id} title={pick(person, 'name')} detail={t(`profession.${person.profession}`)} to={`/stars/${person.id}`} />)}
              </Section>
            )}
            {movie.tmdb_cast?.length > 0 && movie.cast_members.length === 0 && (
              <Section title={t('movies.cast')}>
                <div className="cast-row">
                  {movie.tmdb_cast.map((person) => (
                    <div key={person.name} className="cast-card">
                      <Avatar person={{ display_name: person.name, avatar_url: person.photo }} size={64} />
                      <Txt kind="small" lines={2}>{person.name}</Txt>
                      {person.character ? <Txt kind="small" color="muted" lines={1}>{person.character}</Txt> : null}
                    </div>
                  ))}
                </div>
              </Section>
            )}
            {movie.reviews?.length > 0 && (
              <Section title={t('movies.reviews')}>
                {movie.reviews.map((review) => <Review key={review.id} review={review} />)}
              </Section>
            )}
            {movie.tmdb_url ? (
              <Press href={movie.tmdb_url} className="tmdb-note">
                <img src={tmdbLogo} alt="TMDB" width={92} height={12} />
                <Txt kind="small" color="muted" className="flex">{t('movies.tmdbNote')}</Txt>
              </Press>
            ) : null}
          </div>
          <Discussion focus={Boolean(state?.comments)} params={{ movie_id: id }} createLink={`/create?movie=${id}`} />
        </>
      )}
    </Page>
  )
}

export function CelebritiesPage() {
  const { t, pick, professions } = useApp()
  const [text, setText] = useState('')
  const [profession, setProfession] = useState('')
  return (
    <PagedList grid result={usePaged('/celebrities', { q: useDelayed(text.trim()), profession })} gap={false} empty={t('celebrities.empty')}
      header={
        <SearchHeader text={text} setText={setText} placeholder={t('celebrities.search')}>
          <Choices scroll optional options={professions.map((id) => ({ id, name: t(`profession.${id}`) }))} value={profession} onChange={setProfession} />
        </SearchHeader>
      }
      renderItem={(person) => <MenuItem icon="star" title={pick(person, 'name')} detail={t(`profession.${person.profession}`)} to={`/stars/${person.id}`} />} />
  )
}

export function CelebrityPage() {
  const { t, pick } = useApp()
  const { id } = useParams()
  const result = useGet(`/celebrities/${id}`)
  const person = result.data
  return (
    <Page result={result} className="split">
      {person && (
        <>
          <div className="split-side">
            <Row className="top gap-16">
              {person.photo_url && <Poster url={person.photo_url} title={pick(person, 'name')} width={112} />}
              <div className="flex">
                <Txt kind="title" as="h1">{pick(person, 'name')}</Txt>
                <Txt color="muted">{t(`profession.${person.profession}`)}</Txt>
                <Txt color="muted">{t('celebrities.followers', { n: person.followers })}</Txt>
              </div>
            </Row>
            <FollowButton type="celebrity" item={person} refresh={['/celebrities', '/profiles', '/posts']} />
            {person.bio ? <Txt>{person.bio}</Txt> : null}
            {person.movies.length > 0 && (
              <Section title={t('discover.Movies')}>
                {person.movies.map((movie) => <MenuItem key={movie.id} title={pick(movie, 'title')} to={`/movies/${movie.id}`} />)}
              </Section>
            )}
          </div>
          <Discussion params={{ celebrity_id: id }} />
        </>
      )}
    </Page>
  )
}

/** Never shows an unconfirmed date as if it were certain. */
function OttDate({ release }) {
  const { t } = useApp()
  const { date } = useFormat()
  if (!release.release_date || release.status === 'removed') return null
  return (
    <Txt kind="small" color={release.is_confirmed ? 'muted' : 'wait'}>
      {release.is_confirmed ? date(release.release_date) : t('ott.tentative', { date: date(release.release_date) })}
    </Txt>
  )
}

function OttRow({ release }) {
  const { t, pick } = useApp()
  return (
    <Press to={`/ott/${release.id}`} className="tile tile-main">
      <Poster url={release.poster_url} title={pick(release, 'title')} />
      <span className="flex">
        <Txt kind="heading">{pick(release, 'title')}</Txt>
        <Txt kind="small" color="muted">{release.platform} · {t(`ott.${release.content_type}`)}</Txt>
        <Status value={release.status} />
        <OttDate release={release} />
      </span>
    </Press>
  )
}

/**
 * OTT Subscription Sharing: one-day OTT seats that members sell or want. The release search and the list of platforms
 * were removed at the client's request.
 */
export function OttPage() {
  const { t, settings } = useApp()
  const sides = useMarketSides()
  const [side, setSide] = useState('')
  const market = settings.market_enabled !== false
  const listings = usePaged('/market', { kind: 'ott_seat', side }, { enabled: market })
  return (
    <PagedList grid result={market ? listings : { ...listings, isPending: false, error: null }} empty={t('market.empty')}
      renderItem={(item) => <ListingRow item={item} />}
      header={market ? (
        <div className="market-header">
          <Txt kind="heading" as="h2">{t('market.ottTitle')}</Txt>
          <MarketTools kind="ott_seat" />
          <Choices scroll options={sides} value={side} onChange={setSide} />
        </div>
      ) : null} />
  )
}

export function OttReleasePage() {
  const { t, pick } = useApp()
  const { id } = useParams()
  const result = useGet(`/ott-releases/${id}`)
  const r = result.data
  return (
    <Page result={result}>
      {r && (
        <>
          <Row className="top gap-16">
            <Poster url={r.poster_url} title={pick(r, 'title')} width={112} />
            <div className="flex">
              <Txt kind="title" as="h1">{pick(r, 'title')}</Txt>
              <Txt color="muted">{[r.platform, t(`ott.${r.content_type}`), pick(r, 'genre')].filter(Boolean).join(' · ')}</Txt>
              <Status value={r.status} />
              <OttDate release={r} />
            </div>
          </Row>
          {r.status === 'unconfirmed' && <Notice>{t('ott.unconfirmed')}</Notice>}
          {r.status === 'removed' && <Notice>{t('ott.removed')}</Notice>}
          {r.region_note ? <Notice>{r.region_note}</Notice> : null}
          {r.synopsis ? <Txt>{r.synopsis}</Txt> : null}
          {r.link?.kind === 'title' && <LinkButton kind="primary" url={r.link.url} title={t('ott.openTitle', { platform: r.platform })} />}
          {r.link?.kind === 'homepage' && (
            <Section>
              <LinkButton url={r.link.url} title={t('ott.openHome', { platform: r.platform })} />
              <Txt kind="small" color="muted">{t('ott.homeHint')}</Txt>
            </Section>
          )}
          {r.movie_id && <Button kind="secondary" icon="message-circle" title={t('ott.discussion')} to={`/movies/${r.movie_id}`} />}
          {r.sources.length > 0 && (
            <Section title={t('ott.sources')}>
              {r.sources.map((url) => <LinkButton key={url} url={url} title={url.replace(/^https:\/\/(www\.)?/, '').split('/')[0]} />)}
            </Section>
          )}
          {r.related.length > 0 && <Section title={t('ott.related')}>{r.related.map((item) => <OttRow key={item.id} release={item} />)}</Section>}
        </>
      )}
    </Page>
  )
}

/** Cinema News: the ALLU BABA team's own stories, then film stories from the newspapers, in Telugu or Hindi. */
export function NewsPage() {
  const { t, pick } = useApp()
  const { ago } = useFormat()
  const [language, setLanguage] = useContentLanguage()
  const ours = usePaged('/news', {})
  const papers = useGet(`/film-news?language=${language}`)
  const stories = papers.data?.items ?? []
  const loading = ours.isPending || papers.isPending
  const error = ours.error ?? papers.error
  return (
    <Page>
      <MiniSwitch label={t('switch.language')} options={[['te', t('switch.telugu')], ['hi', t('switch.hindi')]]} value={language} onChange={setLanguage} />
      {ours.items.map((item) => (
        <Press key={item.id} to={`/news/${item.id}`} className="tile">
          <Txt kind="heading">{pick(item, 'title')}</Txt>
          <Txt lines={3}>{pick(item, 'summary')}</Txt>
          <Txt kind="small" color="muted">{t('news.source', { name: item.publisher })} · {ago(item.published_at)}</Txt>
        </Press>
      ))}
      {ours.hasNextPage && <Button kind="secondary" title={t('common.more')} busy={ours.isFetchingNextPage} onClick={() => ours.fetchNextPage()} />}
      <FilmStories items={stories} />
      {loading ? <Loading /> : ours.items.length + stories.length === 0 && (error ? <Problem error={error} onRetry={() => { ours.refetch(); papers.refetch() }} /> : <Empty text={t('news.empty')} />)}
    </Page>
  )
}

export function NewsItemPage() {
  const { t, pick } = useApp()
  const { date } = useFormat()
  const { id } = useParams()
  const result = useGet(`/news/${id}`)
  const item = result.data
  return (
    <Page result={result}>
      {item && (
        <>
          <Txt kind="title" as="h1">{pick(item, 'title')}</Txt>
          <Txt color="muted">{t('news.source', { name: item.publisher })} · {date(item.published_at)}</Txt>
          {item.corrected_at && <Notice>{t('news.corrected', { date: date(item.corrected_at) })}</Notice>}
          <Txt className="article">{pick(item, 'summary')}</Txt>
          {/* News written by the ALLU BABA team has no outside source. */}
          {item.source_url && <LinkButton kind="primary" url={item.source_url} title={t('news.read', { name: item.publisher })} />}
          <Button kind="secondary" title={t('news.correction')} to={`/help?type=correction&url=${encodeURIComponent(item.source_url ?? '')}`} />
        </>
      )}
    </Page>
  )
}

/** A video that plays on the site. Matches VideoCard in the app. */
function VideoCard({ video }) {
  const { t } = useApp()
  const navigate = useNavigate()
  const id = youtubeId(video.url)
  return (
    <Press label={`${t('player.play')}: ${video.title}`} onClick={() => navigate(`/play/${id}`, { state: { title: video.title, movieId: video.movie_id ?? undefined } })} className="video-card">
      <span className="video-card-thumb"><img src={youtubeThumb(id)} alt="" loading="lazy" /><span className="video-play"><BrandIcon name="youtube" size={40} /></span></span>
      <Txt kind="small" color="cream" lines={2} className="bold">{video.title}</Txt>
    </Press>
  )
}

/**
 * Watch Videos (the client's testing sheet, 31 Dec 2026): a Movies / Cricket switch and a Telugu / Hindi switch, then
 * the admins' categories, whose videos play here. The switches are kept in the address, so going back from a video
 * returns to the same list. Matches WatchScreen in the app.
 */
export function WatchPage() {
  const { t, pick } = useApp()
  const [params, setParams] = useSearchParams()
  const [own] = useContentLanguage()
  const field = params.get('field') === 'cricket' ? 'cricket' : 'movies'
  const language = ['te', 'hi'].includes(params.get('language')) ? params.get('language') : own
  const choose = (change) => setParams({ field, language, ...change }, { replace: true })
  const result = useGet(`/youtube/categories?language=${language}&field=${field}`)
  return (
    <Page className="watch-page">
      <div className="club-switches">
        <MiniSwitch label={t('switch.field')} options={[['movies', t('home.movies')], ['cricket', t('home.cricket')]]} value={field} onChange={(next) => choose({ field: next })} />
        <MiniSwitch label={t('switch.language')} options={[['te', t('switch.telugu')], ['hi', t('switch.hindi')]]} value={language} onChange={(next) => choose({ language: next })} />
      </div>
      {result.isPending && <Loading />}
      {result.error && !result.data && <Problem error={result.error} onRetry={result.refetch} />}
      {(result.data?.items ?? []).map((category) => (
        <Section key={category.id} title={pick(category, 'title') || t('watch.videos')}
          action={category.has_more && <Press to={`/watch/${category.id}?language=${language}`} className="see-all"><Txt kind="label" color="accent">{t('common.seeAll')}</Txt></Press>}>
          <div className="video-strip">{category.videos.map((video) => <VideoCard key={video.id} video={video} />)}</div>
        </Section>
      ))}
      {result.data?.items.length === 0 && <Txt color="muted">{t('watch.empty')}</Txt>}
    </Page>
  )
}

/** Every video in one category. Matches VideoCategoryScreen in the app. */
export function VideoCategoryPage() {
  const { t, pick } = useApp()
  const { id } = useParams()
  const [params] = useSearchParams()
  const [own] = useContentLanguage()
  const language = ['te', 'hi'].includes(params.get('language')) ? params.get('language') : own
  const category = useGet(`/youtube/categories?language=${language}`).data?.items.find((c) => c.id === id)
  return (
    <PagedList result={usePaged('/youtube/videos', { category_id: id, language })} padded itemsClass="video-grid" empty={t('watch.empty')}
      header={category && <Txt kind="heading" as="h2" className="video-heading">{pick(category, 'title') || t('watch.videos')}</Txt>}
      renderItem={(video) => <VideoCard video={video} />} />
  )
}

/** Plays a YouTube video on the site, with YouTube's own player. Matches PlayerScreen in the app. */
/**
 * A trailer, movie video or cricket highlight, with fan posts below it (the client's request of 18 Dec 2026):
 * posts about the movie, or the latest posts. Matches PlayerScreen in the app.
 */
export function PlayerPage() {
  const { t, language } = useApp()
  const { id } = useParams()
  const { title, movieId } = useLocation().state ?? {}
  const about = usePaged('/posts', { feed: 'latest', movie_id: movieId }, { enabled: Boolean(movieId) })
  const latest = usePaged('/posts', { feed: 'latest', language })
  // A movie nobody has posted about yet shows the latest posts instead.
  const own = Boolean(movieId) && !(about.isSuccess && about.items.length === 0)
  return (
    <Page>
      <div className="player-frame">
        <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={title ?? 'YouTube'} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      </div>
      {title ? <Txt kind="label" color="cream">{title}</Txt> : null}
      <Button kind="secondary" icon="external-link" title={t('player.openYouTube')} href={`https://www.youtube.com/watch?v=${id}`} />
      <PagedList result={own ? about : latest} gap={false} empty={t('movies.noPosts')} renderItem={(post) => <PostCard post={post} />}
        header={<Txt kind="heading" as="h2" className="player-posts">{t(own ? 'player.moviePosts' : 'player.fanPosts')}</Txt>} />
    </Page>
  )
}
