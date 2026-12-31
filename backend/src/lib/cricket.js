// The cricket section (the client's request of 14 Dec 2026), built on free sources only:
//  - live scores from ESPNcricinfo's live-scores feed (one line per match: teams, runs and wickets),
//  - cricket news from ESPNcricinfo's news feed,
//  - highlights from the feeds of official YouTube channels, such as the ICC and Star Sports Telugu.
// The server fetches each feed at most once a minute (news and videos less often) and every member gets the same copy,
// so the sources see very few requests. ESPNcricinfo's feeds ask for credit and a link back, which the screens show.
import { db } from '../db/index.js'
import { log } from './util.js'

const FEEDS = {
  scores: { url: 'https://static.cricinfo.com/rss/livescores.xml', maxAge: 60_000 },
  news: { url: 'https://www.espncricinfo.com/rss/content/story/feeds/0.xml', maxAge: 10 * 60_000 },
}
// Highlights come from YouTube channel feeds, chosen for each language in the admin panel (cricket_video_channels).
const VIDEO_MAX_AGE = 30 * 60_000

// Teams shown first: India, then the other full ICC members, then everyone else.
const MAJOR = ['Australia', 'England', 'South Africa', 'New Zealand', 'Pakistan', 'Sri Lanka', 'Bangladesh', 'West Indies', 'Afghanistan', 'Zimbabwe', 'Ireland']
const IPL = ['Chennai Super Kings', 'Mumbai Indians', 'Royal Challengers', 'Kolkata Knight Riders', 'Sunrisers Hyderabad', 'Delhi Capitals', 'Rajasthan Royals', 'Punjab Kings', 'Lucknow Super Giants', 'Gujarat Titans']

const decode = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).trim()
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`)); return m ? decode(m[1]) : '' }
const attr = (xml, name, key) => (xml.match(new RegExp(`<${name}[^>]*\\s${key}="([^"]*)"`)) || [])[1] ?? ''
const items = (xml, name) => [...xml.matchAll(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, 'g'))].map((m) => m[1])

/** "India 248/6 *" → { name: 'India', score: '248/6', batting: true }. Test scores look like "250 & 120/3". */
function side(text) {
  const m = text.trim().match(/^(.+?)(?:\s+(\d+(?:\/\d+)?d?(?:\s*&\s*\d+(?:\/\d+)?d?)?))?\s*(\*)?$/)
  return m ? { name: m[1].trim(), score: m[2] ?? null, batting: Boolean(m[3]) } : { name: text.trim(), score: null, batting: false }
}
// Indian state teams (Ranji Trophy and other domestic cricket), Andhra and Hyderabad first for Telugu fans.
const HOME_STATES = ['Andhra', 'Hyderabad']
const STATES = ['Assam', 'Baroda', 'Bengal', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
  'Jammu & Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Keralam', 'Madhya Pradesh', 'Maharashtra', 'Mumbai', 'Odisha', 'Puducherry', 'Punjab',
  'Railways', 'Rajasthan', 'Saurashtra', 'Services', 'Tamil Nadu', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'Vidarbha']
// Other national teams, for international matches such as World Cup qualifiers.
const ASSOCIATES = ['Nepal', 'Netherlands', 'Scotland', 'Namibia', 'United States of America', 'USA', 'United Arab Emirates', 'UAE', 'Oman',
  'Canada', 'Papua New Guinea', 'PNG', 'Uganda', 'Hong Kong', 'Kenya', 'Jersey', 'Italy', 'Germany', 'Malaysia', 'Singapore', 'Qatar', 'Bahrain',
  'Kuwait', 'Saudi Arabia', 'Tanzania', 'Rwanda', 'Thailand', 'Japan', 'Denmark', 'Austria', 'Spain', 'France', 'Vanuatu', 'Samoa', 'Fiji', 'Nigeria']
const national = (name) => /^India$/.test(name.replace(/ Women$/, '')) || [...MAJOR, ...ASSOCIATES].includes(name.replace(/ Women$/, ''))
/** International matches (national teams) and IPL matches only, as the client asked (testing sheet, 19 Dec 2026). */
export const matchKind = (m) => (m.teams.every((t) => national(t.name)) ? 'international' : m.teams.every((t) => IPL.some((n) => t.name.startsWith(n))) ? 'ipl' : null)
export const isMajorMatch = (m) => matchKind(m) !== null

const rank = (name) => (/^India( Women)?$/i.test(name) ? 0 : MAJOR.some((t) => name === t || name === `${t} Women`) ? 1
  : IPL.some((t) => name.startsWith(t)) || HOME_STATES.includes(name) ? 2 : STATES.includes(name) ? 3 : 4)

export function parseScores(xml) {
  return items(xml, 'item').map((x) => {
    const [home, away] = tag(x, 'title').split(/\s+v\s+/)
    const teams = [side(home ?? ''), side(away ?? '')]
    const id = (tag(x, 'guid').match(/match\/(\d+)/) || [])[1] ?? tag(x, 'guid')
    return {
      id, teams, live: teams.some((t) => t.batting), started: teams.some((t) => t.score),
      url: id ? `https://www.espncricinfo.com/ci/engine/match/${id}.html` : null,
      women: /women/i.test(tag(x, 'title')), priority: Math.min(...teams.map((t) => rank(t.name))),
    }
  }).filter((m) => m.teams[0].name && m.teams[1].name)
    // Most important first, live before finished before not started.
    .sort((a, b) => a.priority - b.priority || Number(b.live) - Number(a.live) || Number(b.started) - Number(a.started))
}

export function parseNews(xml) {
  return items(xml, 'item').slice(0, 30).map((x) => ({
    id: tag(x, 'guid'), title: tag(x, 'title'), summary: tag(x, 'description'),
    url: tag(x, 'url') || tag(x, 'link'), image: (tag(x, 'coverImages') || attr(x, 'media:content', 'url')).replace(/^http:/, 'https:') || null,
    published_at: tag(x, 'pubDate') ? new Date(tag(x, 'pubDate')).toISOString() : null,
  })).filter((n) => n.title && n.url)
}

export function parseVideos(xml) {
  return items(xml, 'entry').slice(0, 12).map((x) => ({
    id: tag(x, 'yt:videoId'), title: tag(x, 'title'), published_at: tag(x, 'published') || null,
    thumbnail: attr(x, 'media:thumbnail', 'url').replace(/^http:/, 'https:') || null,
  })).filter((v) => v.id)
}

const PARSE = { scores: parseScores, news: parseNews }
const cache = new Map() // key → { at, data, loading }

/** Fetches a feed. YouTube's feeds sometimes fail for a moment, so those are tried twice. */
async function download(url, tries) {
  try {
    const res = await fetch(url, { headers: { 'user-agent': 'ALLU BABA/1.0 (+https://allu-baba.vercel.app)' }, signal: AbortSignal.timeout(10_000) })
    if (!res.ok) throw new Error(`status ${res.status}`)
    return await res.text()
  } catch (e) {
    if (tries <= 1) throw e
    await new Promise((resolve) => setTimeout(resolve, 800))
    return download(url, tries - 1)
  }
}

/** A feed's latest copy. A stale copy is still served if the source is down, so the section keeps working. */
async function feed(key) {
  const entry = cache.get(key)
  const isVideos = !FEEDS[key]
  const source = FEEDS[key] ?? { url: `https://www.youtube.com/feeds/videos.xml?channel_id=${key.slice(7)}`, maxAge: VIDEO_MAX_AGE }
  if (entry && Date.now() - entry.at < source.maxAge) return entry.data
  if (entry?.loading) return entry.loading
  const loading = (async () => {
    try {
      const data = (PARSE[key] ?? parseVideos)(await download(source.url, isVideos ? 2 : 1))
      cache.set(key, { at: Date.now(), data })
      // The last good list of highlights is kept, so a restart while YouTube is down doesn't leave the section empty.
      if (isVideos && data.length) await db.change('feed_copies', { key }, { $set: { data, saved_at: new Date() } }, { upsert: true }).catch((e) => log('warn', 'feed copy not saved', { feed: key, error: e.message }))
      return data
    } catch (e) {
      log('warn', 'cricket feed failed', { feed: key, error: e.message })
      // A source that is down is tried again after a minute, not on every request.
      const data = entry?.data?.length || !isVideos ? entry?.data ?? [] : (await db.one('feed_copies', { key }).catch(() => null))?.data ?? []
      cache.set(key, { at: Date.now() - source.maxAge + 60_000, data })
      return data
    }
  })()
  cache.set(key, { ...(entry ?? { at: 0, data: [] }), loading })
  return loading
}

/** Only the scores, for the alerts. */
export const cricketScores = () => feed('scores')

/** Scores (international and IPL only), news, and highlights from the given YouTube channels, newest first. */
export const cricketFeeds = async (channelIds = []) => {
  const [matches, news, ...lists] = await Promise.all([feed('scores'), feed('news'), ...channelIds.map((id) => feed(`videos:${id}`))])
  const videos = lists.flat().sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? '')).slice(0, 12)
  return { matches: matches.map((m) => ({ ...m, kind: matchKind(m) })).filter((m) => m.kind), news, videos }
}

/** For tests: forget the cached copies. */
export const clearCricketCache = () => cache.clear()
