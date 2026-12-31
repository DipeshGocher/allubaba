import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import videosPicture from '../assets/tiles/videos.jpg';
import { GoldCard, Logo, Pill, Script } from '../components/brand';
import { FadeIn, Pressy } from '../components/motion';
import BannerSlider from '../components/BannerSlider';
import LogoGrid from '../components/LogoGrid';
import PagedList from '../components/PagedList';
import { compact } from '../components/PostCard';
import { Art, Avatar, Dropdown, Empty, Icon, Loading, MiniSwitch, Page, Problem, TextTabs, Txt } from '../components/ui';
import { useApp } from '../context/AppContext';
import { useAction, useContentLanguage, useFormat, useGet, useMemberOnly, usePaged, usePlanOnly } from '../hooks';
import { ownFirst } from '../lib/language';
import { api } from '../lib/api';
import { openLink } from '../lib/links';
import { discoverTiles } from '../lib/sections';
import { colors, glow, gradients } from '../theme';
import { useDelayed } from './FeedScreens';
import { ChannelGrid, groupName, inLanguage } from '../components/ChannelGrid';
import { TvPlayer } from './LivePlayerScreen';

// Discover, Book Tickets and Clubs from the client's Excel sheet (3 Dec 2026).
// Matches module/user/pages/ExplorePages.jsx on the website, so change both together.

/** A banner picture from the admin panel behind the content, or the purple gradient when there is none. */
function Backdrop({ uri, style, children }) {
  return (
    <View style={[style, s.clip, s.banner]}>
      {uri ? <Image source={{ uri }} style={s.fill} resizeMode="cover" /> : null}
      {children}
    </View>
  );
}

// Tiles that show a picture instead of an icon (the client's testing sheet, 29 Dec 2026).
const PICTURES = { videos: videosPicture };

/** A coloured tile on Discover. With a picture, small words sit over it instead of an icon (the client's testing sheet, 29 Dec 2026). */
function Tile({ gradient, icon, picture, title, hint, live, onPress, index }) {
  const { t } = useApp();
  return (
    <FadeIn index={index} style={s.tileCell}>
      <Pressy accessibilityRole="button" accessibilityLabel={title} onPress={onPress} scaleTo={0.96} style={[s.tile, picture ? s.tilePicture : { backgroundImage: gradient }]}>
        {picture ? (
          <>
            <Image source={picture} style={s.tileImage} resizeMode="cover" />
            <View style={[s.fill, s.tileShade]} />
          </>
        ) : (
          <View style={s.tileIcon}>
            <Icon name={icon} size={34} color="#fff" />
          </View>
        )}
        <View style={[s.flex, s.tileText]}>
          {live && (
            <View style={s.live}>
              <Txt style={s.liveText} color="#fff">
                {t('discover.live')}
              </Txt>
            </View>
          )}
          <Txt style={[s.tileTitle, picture && s.tileTitleSmall, title.length > 20 && s.tileTitleLong]} color="#fff" numberOfLines={title.length > 20 ? 3 : 2}>
            {title}
          </Txt>
          <Txt style={s.tileHint} color="#fff" numberOfLines={1}>
            {hint}
          </Txt>
        </View>
        <View style={s.tileArrow}>
          <Icon name="chevron-right" size={16} color="#fff" />
        </View>
      </Pressy>
    </FadeIn>
  );
}

export function DiscoverScreen() {
  const { t } = useApp();
  const navigation = useNavigation();
  const go = (screen, params) => () => navigation.navigate(screen, params);
  const { settings, banners } = useApp();
  const hasPicture = banners.some(b => b.placement === 'discover' && b.image_url);
  // Admins can hide tiles and change their order (Settings, App sections).
  const tiles = discoverTiles(settings, [
    ['tv', 'tv', 'LiveTv', go('Live', { kind: 'tv' }), true],
    ['radio', 'radio', 'LiveRadio', go('Live', { kind: 'fm' }), true],
    ['news', 'newspaper', 'LiveNews', go('Live', { kind: 'news' })],
    ['movienews', 'file-text', 'MovieNews', go('MovieNews')],
    ['papers', 'newspaper', 'Papers', go('Papers')],
    ['videos', 'clapperboard', 'MovieVideos', go('Watch')],
    ['movies', 'film', 'Movies', go('Movies')],
    ...(settings.market_enabled !== false ? [['ott', 'tv-minimal-play', 'OttPlatforms', go('Ott')]] : []),
    ['jobs', 'briefcase-business', 'Jobs', go('Jobs')],
    ...(settings.market_enabled !== false ? [['market', 'handshake', 'Market', go('Market')]] : []),
    ['cricket', 'trophy', 'Cricket', go('Cricket'), true],
    // Meeting rooms and Fan of the Day have their own tiles (the client's testing sheet, 19 Dec 2026).
    ...(settings.rooms_enabled ? [['rooms', 'mic', 'Rooms', go('Rooms')]] : []),
    ['fotd', 'star', 'FanOfTheDay', go('FanOfTheDay')],
    ['membership', 'crown', 'Membership', go('Membership')],
    ['referral', 'gift', 'Referral', go('Points')],
  ]);
  return (
    <Page style={s.noPadding}>
      {/* Pictures added in the admin panel (Banners, Discover) replace the built-in one. */}
      {hasPicture ? (
        <BannerSlider placement="discover" ratio={0.4} style={s.heroPicture} />
      ) : (
        <Backdrop style={s.hero}>
          <View style={s.heroLogo}>
            <Logo size={26} />
          </View>
          <View style={s.heroText}>
            <Txt style={s.heroTitle} color={colors.onImage}>
              {t('discover.hero')}
            </Txt>
            <Script size={22} style={s.heroScript}>{t('discover.heroWith')}</Script>
            <View style={s.heroTag}>
              <Txt kind="small" color={colors.onAccent} style={s.bold}>
                {t('discover.heroTag')}
              </Txt>
            </View>
          </View>
        </Backdrop>
      )}
      <View style={s.tiles}>
        {tiles.map(([image, icon, key, onPress, live], i) => (
          <Tile
            key={key}
            index={i}
            gradient={gradients[image]}
            icon={icon}
            picture={PICTURES[image]}
            live={live}
            title={t(`discover.${key}`)}
            hint={t(`discover.${key}Hint`)}
            onPress={onPress}
          />
        ))}
      </View>
    </Page>
  );
}

/** A round logo, or the first letter on a coloured circle. */
function Logomark({ item, size = 46 }) {
  return <Avatar person={{ display_name: item.name, avatar_url: item.logo_url }} size={size} />;
}


/**
 * Live TV, Live News and Live Radio (the client's sheets of 19 and 26 Dec 2026): a Telugu / Hindi dropdown, then the
 * channels three to a row. Live TV leaves out Sports, which has its own place under Cricket. It also starts playing a
 * channel at the top, with the others below to switch to (the client's testing sheet).
 */
export function LiveScreen() {
  const { t } = useApp();
  const { kind } = useRoute().params;
  const navigation = useNavigation();
  const [language, setLanguage] = useContentLanguage();
  const result = useGet(`/live-links?kind=${kind}`);
  const items = inLanguage(result.data?.items ?? [], language).filter(x => kind !== 'tv' || !/sport/i.test(x.group ?? ''));
  // The channel at the top: the one the member picked, or else the first that plays. It stays while the list scrolls.
  const [picked, setPicked] = useState(null);
  const [failed, setFailed] = useState([]);
  const playable = kind === 'tv' ? items.filter(x => x.stream_url) : [];
  const playing = playable.find(x => x.id === picked) ?? playable.find(x => !failed.includes(x.id)) ?? playable[0];
  const tryNext = () => {
    if (playing.id !== picked) setFailed(ids => (ids.includes(playing.id) ? ids : [...ids, playing.id]));
  };
  const others = items.filter(x => x !== playing);
  const groups = [...new Set(others.map(x => x.group || ''))];
  // The language is above the screen's heading (the client's testing sheet, row 78).
  useLayoutEffect(() => {
    navigation.setOptions({
      aboveTitle: (
        <Dropdown
          label={t('switch.language')}
          options={[['te', t('switch.telugu')], ['hi', t('switch.hindi')]]}
          value={language}
          onChange={setLanguage}
        />
      ),
    });
  }, [navigation, t, language, setLanguage]);
  return (
    <View style={s.flexPage}>
      {playing && <TvPlayer key={playing.id} item={playing} onFail={tryNext} />}
      <Page result={result} style={playing && s.liveList}>
        {items.length === 0 && <Empty text={t('live.empty')} />}
        {groups.map(group => (
          <View key={group} style={s.liveGroup}>
            {group ? <Txt kind="heading">{groupName(group)}</Txt> : null}
            <ChannelGrid items={others.filter(x => (x.group || '') === group)} onPick={kind === 'tv' ? item => setPicked(item.id) : undefined} />
          </View>
        ))}
      </Page>
    </View>
  );
}

/** Film stories from the newspapers. Each opens on the newspaper's own site, inside the app. */
export function FilmStories({ items }) {
  const { ago } = useFormat();
  const navigation = useNavigation();
  const read = item => navigation.navigate('Epaper', { paper: { id: item.url, name: item.source, epaper_url: item.url, has_headlines: false } });
  return items.map(item => (
    <Pressy key={item.id} accessibilityRole="link" onPress={() => read(item)} scaleTo={0.98} style={s.headline}>
      {item.image ? <Image source={{ uri: item.image }} style={s.headlineImage} /> : null}
      <View style={s.flex}>
        <Txt kind="label" color={colors.cream} numberOfLines={3}>
          {item.title}
        </Txt>
        <Txt kind="small" color={colors.muted} numberOfLines={1}>
          {item.published_at ? `${item.source} · ${ago(item.published_at)}` : item.source}
        </Txt>
      </View>
    </Pressy>
  ));
}

/**
 * Movie News (the client's testing sheet, 19 Dec 2026): a Telugu / Hindi switch, then Tollywood or Bollywood film news
 * websites, or the latest film stories from the newspapers in that language. Newspapers have their own E-Paper page.
 * Everything opens inside the app.
 */
export function MovieNewsScreen() {
  const { t } = useApp();
  const navigation = useNavigation();
  const [tab, setTab] = useState('websites');
  const [language, setLanguage] = useContentLanguage();
  const sites = useGet('/live-links?kind=website');
  const news = useGet(`/film-news?language=${language}`, { enabled: tab === 'articles' });
  const items = inLanguage(sites.data?.items ?? [], language);
  const read = (name, url) => navigation.navigate('Epaper', { paper: { id: url, name, epaper_url: url, has_headlines: false } });
  return (
    <View style={s.flexPage}>
      <TextTabs options={['websites', 'articles'].map(id => ({ id, name: t(`movienews.${id}`) }))} value={tab} onChange={setTab} />
      <Page result={tab === 'articles' ? news : sites}>
        {/* The language is next to the heading, on the right (the client's testing sheet). */}
        <View style={s.headSwitch}>
          <Txt kind="heading" style={s.flex}>
            {t(language === 'hi' ? 'movienews.bollywood' : 'movienews.tollywood')}
          </Txt>
          <MiniSwitch
            label={t('switch.language')}
            options={[['te', t('switch.telugu')], ['hi', t('switch.hindi')]]}
            value={language}
            onChange={setLanguage}
          />
        </View>
        {tab === 'websites' ? (
          <LogoGrid items={items} onPress={site => read(site.name, site.url)} />
        ) : (
          <>
            {news.data?.items.length === 0 && <Empty text={t('movienews.noHeadlines')} />}
            <FilmStories items={news.data?.items ?? []} />
          </>
        )}
      </Page>
    </View>
  );
}


/** One newspaper: its latest film headlines. Each story opens on the newspaper's own site. */
export function NewspaperScreen() {
  const { t } = useApp();
  const { ago } = useFormat();
  const navigation = useNavigation();
  const { id, name } = useRoute().params;
  const result = useGet(`/newspapers/${id}`);
  const paper = result.data;
  useEffect(() => {
    navigation.setOptions({ title: name });
  }, [navigation, name]);
  const open = url => openLink(url, t('error.link'));
  return (
    <Page result={result}>
      {paper && (
        <>
          <GoldCard style={s.paper}>
            <Logomark item={paper} size={52} />
            <View style={s.flex}>
              <Txt kind="label" color={colors.cream}>
                {paper.name}
              </Txt>
              <Txt kind="small" color={colors.muted}>
                {paper.group}
              </Txt>
            </View>
            <Pill on icon="external-link" title={t('movienews.visit')} label={t('movienews.openPaper', { name: paper.name })} onPress={() => open(paper.url)} />
          </GoldCard>
          {paper.items.length === 0 && <Empty text={t('movienews.noHeadlines')} />}
          {paper.items.map(item => (
            <Pressy key={item.id} accessibilityRole="link" onPress={() => open(item.url)} scaleTo={0.98} style={s.headline}>
              {item.image ? <Image source={{ uri: item.image }} style={s.headlineImage} /> : null}
              <View style={s.flex}>
                <Txt kind="label" color={colors.cream} numberOfLines={3}>
                  {item.title}
                </Txt>
                {item.published_at ? (
                  <Txt kind="small" color={colors.muted}>
                    {ago(item.published_at)}
                  </Txt>
                ) : null}
              </View>
            </Pressy>
          ))}
          {paper.items.length > 0 && (
            <Txt kind="small" color={colors.muted}>
              {t('movienews.credit', { name: paper.name })}
            </Txt>
          )}
        </>
      )}
    </Page>
  );
}


/** Book Tickets: BookMyShow and District, each with the films the team added for it. Booking happens on their own sites. */
export function BookTicketsScreen() {
  const { t, pick, user, language } = useApp();
  // Every film shows. A member's own city only decides which booking link opens.
  const city = user?.city ?? '';
  const movies = useGet('/tickets?limit=50');
  const providers = useGet(`/tickets/providers${city ? `?city=${encodeURIComponent(city)}` : ''}`).data?.items ?? [];
  const linkFor = (movie, name) => {
    const links = (movie.ticket_links ?? []).filter(l => l.provider === name);
    return links.find(l => city && l.city?.toLowerCase() === city.toLowerCase()) ?? links.find(l => !l.city) ?? links[0];
  };
  return (
    <Page style={s.noPadding}>
      {/* No sliding pictures, city choice or search box (the client's testing sheet). */}
      <View style={s.ticketHead}>
        <Txt kind="small" color={colors.muted}>
          {t('tickets.subtitle')}
        </Txt>
      </View>
      {/* One section for each booking site, with its logo, and the films the team added for it (the client's testing
          sheet, 19 Dec 2026). Tapping a film opens it on that site. */}
      {movies.isPending && <Loading />}
      {providers.map(p => {
        const films = ownFirst(movies.data?.items ?? [], language)
          .map(movie => ({ movie, link: linkFor(movie, p.name) }))
          .filter(x => x.link);
        return (
          <View key={p.id} style={s.siteSection}>
            <Pressy accessibilityRole="link" disabled={!p.url} onPress={() => openLink(p.url, t('error.link'))} style={s.siteHead}>
              <View style={s.providerLogo}>
                {p.logo_url ? (
                  <Image source={{ uri: p.logo_url }} style={s.providerImage} />
                ) : (
                  <Txt style={s.providerInitial} color={colors.onAccent}>
                    {p.name.charAt(0)}
                  </Txt>
                )}
              </View>
              <Txt kind="heading" style={s.flex}>
                {p.name}
              </Txt>
              <Icon name="external-link" size={18} color={colors.accent} />
            </Pressy>
            {films.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.posters}>
                {films.map(({ movie, link }, i) => (
                  <FadeIn key={movie.id} index={i}>
                    <Pressy accessibilityRole="link" accessibilityLabel={`${pick(movie, 'title')}, ${p.name}`} onPress={() => openLink(link.url, t('error.link'))} style={s.poster}>
                      <Art url={movie.poster_url} title={pick(movie, 'title')} seed={movie.id} style={s.posterArt} />
                    </Pressy>
                    <Txt style={s.posterTitle} color={colors.cream} numberOfLines={2}>
                      {pick(movie, 'title')}
                    </Txt>
                  </FadeIn>
                ))}
              </ScrollView>
            ) : (
              <Txt kind="small" color={colors.muted} style={s.padded}>
                {t('tickets.noFilms', { name: p.name })}
              </Txt>
            )}
          </View>
        );
      })}
      <Txt kind="small" color={colors.muted} style={s.note}>
        {t('tickets.note')}
      </Txt>
    </Page>
  );
}

/**
 * The Clubs tab: search, a Movies / Cricket switch and, for movies, a Telugu / Hindi switch, then the categories such
 * as Hero or Batsmen (the client's testing sheet, 19 Dec 2026). No sliding pictures, so the groups come first.
 */
export function ClubCategoriesScreen() {
  const { t, pick } = useApp();
  const navigation = useNavigation();
  const memberOnly = useMemberOnly();
  const [text, setText] = useState('');
  const [field, setField] = useState('movies');
  const [language, setLanguage] = useContentLanguage();
  const q = useDelayed(text.trim());
  const categories = useGet(`/club-categories?field=${field}`);
  const insets = useSafeAreaInsets();
  const planOnly = usePlanOnly('club_creation_requires_subscription');
  const found = usePaged('/fan-clubs', { q }, { enabled: q.length >= 2 });
  const header = (
    <View style={[s.clubsHeader, { paddingTop: insets.top + 12 }]}>
      <View style={s.clubsBrand}>
        <Logo size={30} tagline="Fans • Connect • Celebrate" />
        <View style={s.flex}>
          <Txt kind="title" color={colors.cream}>
            {t('clubs.title')}
          </Txt>
          <Txt kind="small" color={colors.muted}>
            {t('clubs.subtitle')}
          </Txt>
        </View>
      </View>
      <View style={s.clubSearch}>
        <Icon name="search" size={20} color={colors.muted} />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('clubs.search')}
          placeholderTextColor={colors.muted}
          cursorColor={colors.accent}
          style={s.searchInput}
          accessibilityLabel={t('clubs.search')}
        />
        {text ? <Icon name="x" size={18} color={colors.muted} /> : null}
      </View>
      <View style={s.clubActions}>
        <Pill icon="users-round" title={t('club.mine')} onPress={() => memberOnly(() => navigation.navigate('MyClubs'))} />
        <Pill icon="plus" title={t('club.create')} onPress={() => planOnly(() => navigation.navigate('CreateClub'))} />
      </View>
      {q.length < 2 && (
        <View style={s.clubSwitches}>
          <MiniSwitch label={t('switch.field')} options={[['movies', t('home.movies')], ['cricket', t('home.cricket')]]} value={field} onChange={setField} />
          {field === 'movies' && (
            <MiniSwitch label={t('switch.language')} options={[['te', t('switch.telugu')], ['hi', t('switch.hindi')]]} value={language} onChange={setLanguage} />
          )}
        </View>
      )}
    </View>
  );
  if (q.length >= 2) {
    return (
      <PagedList
        result={found}
        header={header}
        empty={t('club.empty')}
        renderItem={({ item }) => (
          <Pressy accessibilityRole="button" onPress={() => navigation.navigate('Club', { id: item.id })} style={s.groupRow}>
            <Art url={item.photo_url} title={item.name} seed={item.id} bare style={s.groupArt} />
            <View style={s.flex}>
              <Txt kind="label" color={colors.cream}>
                {item.name}
              </Txt>
              <Txt kind="small" color={colors.muted}>
                {t(item.member_count === 1 ? 'clubs.member' : 'clubs.members', { n: compact(item.member_count) })}
              </Txt>
            </View>
            <Icon name="chevron-right" size={18} color={colors.muted} />
          </Pressy>
        )}
      />
    );
  }
  return (
    <Page result={categories} style={s.noPadding}>
      {header}
      <View style={s.categories}>
        {(categories.data?.items ?? []).map((c, i) => (
          <FadeIn key={c.id} index={i} style={s.categoryCell}>
            <Pressy accessibilityRole="button" onPress={() => navigation.navigate('ClubCategory', { id: c.id, ...(field === 'movies' && { language }) })} scaleTo={0.96} style={s.category}>
              <Art url={c.banner_url} title={pick(c, 'name')} seed={c.key ?? c.id} bare style={s.categoryArt} />
              <Txt style={s.categoryName} color={colors.cream} numberOfLines={1}>
                {pick(c, 'name')}
              </Txt>
              <Txt style={s.categoryMembers} color={colors.muted} numberOfLines={1}>
                {t(c.member_count === 1 ? 'clubs.member' : 'clubs.members', { n: compact(c.member_count) })}
              </Txt>
            </Pressy>
          </FadeIn>
        ))}
      </View>
    </Page>
  );
}

/**
 * A category page, such as Hero: its sub-groups, such as Allu Arjun Fans or Chiranjeevi Fans, and nothing else (the
 * client's testing sheet, 19 Dec 2026). Opening a sub-group shows its posts. Movie categories follow the language chosen.
 */
export function ClubCategoryScreen() {
  const { t, pick, ready } = useApp();
  const navigation = useNavigation();
  const memberOnly = useMemberOnly();
  const { id, language } = useRoute().params;
  const planOnly = usePlanOnly('club_creation_requires_subscription');
  const result = useGet(`/club-categories/${id}${language ? `?language=${language}` : ''}`);
  const join = useAction(clubId => api.put(`/fan-clubs/${clubId}/membership`), { refresh: [`/club-categories/${id}`, '/fan-clubs'] });
  useEffect(() => {
    if (result.data) navigation.setOptions({ title: pick(result.data, 'name') });
  }, [navigation, result.data, pick]);
  if (result.isPending) return <Loading />;
  if (result.error) return <Problem error={result.error} onRetry={result.refetch} />;
  const c = result.data;
  const groups = [...c.top, ...c.groups];
  const joined = ready && c.club?.membership?.status === 'active';
  return (
    <Page result={result}>
      {c.tagline ? <Script size={24}>{c.tagline}</Script> : null}
      <View style={s.catActions}>
        {c.club && (
          <Pill
            on={joined}
            icon={joined ? 'check' : 'users-round'}
            title={t(joined ? 'clubs.joined' : 'clubs.join')}
            busy={join.isPending}
            onPress={() => (joined ? navigation.navigate('Club', { id: c.club.id }) : memberOnly(() => join.mutate(c.club.id)))}
          />
        )}
        <Pill icon="plus" title={t('clubs.startGroup')} onPress={() => planOnly(() => navigation.navigate('CreateClub', { categoryId: c.id }))} />
      </View>
      {groups.length === 0 && <Empty text={t('clubs.noGroups')} />}
      <View style={s.stars}>
        {groups.map((club, i) => (
          <FadeIn key={club.id} index={i} style={s.starCell}>
            <Pressy accessibilityRole="button" onPress={() => navigation.navigate('Club', { id: club.id })} style={s.starTile}>
              <Art url={club.photo_url} title={club.star ? pick(club.star, 'name') : club.name} seed={club.id} bare style={s.starArt} />
              <Txt style={s.starName} color={colors.cream} numberOfLines={2}>
                {club.star ? pick(club.star, 'name') : club.name}
              </Txt>
              <Txt style={s.starMembers} color={colors.muted}>
                {t(club.member_count === 1 ? 'clubs.member' : 'clubs.members', { n: compact(club.member_count) })}
              </Txt>
            </Pressy>
          </FadeIn>
        ))}
      </View>
    </Page>
  );
}

const s = StyleSheet.create({
  paper: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  headline: { flexDirection: 'row', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  headlineImage: { width: 104, height: 70, borderRadius: 10, backgroundColor: colors.raised },
  flex: { flex: 1 },
  flexPage: { flex: 1, backgroundColor: colors.page },
  bold: { fontWeight: '700' },
  dim: { opacity: 0.5 },
  noPadding: { padding: 0, gap: 0 },
  hero: { height: 190, marginBottom: 12, justifyContent: 'center' },
  clip: { overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  banner: { backgroundImage: gradients.banner },
  heroPicture: { marginVertical: 12 },
  heroLogo: { position: 'absolute', top: 10, left: 14 },
  heroText: { alignItems: 'flex-end', paddingRight: 16, paddingTop: 30, gap: 2 },
  heroTitle: { fontSize: 26, lineHeight: 32, fontWeight: '800', textAlign: 'right' },
  heroScript: { color: colors.gold },
  heroTag: { marginTop: 6, paddingHorizontal: 12, paddingVertical: 3, borderRadius: 12, backgroundColor: colors.gold },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 12 },
  tileCell: { width: '48%', flexGrow: 1 },
  tile: {
    minHeight: 92,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    overflow: 'hidden',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    boxShadow: glow.soft,
  },
  tileIcon: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  // The dark shadow keeps white text readable on the bright corner of a tile.
  tileTitle: { fontSize: 15, lineHeight: 19, fontWeight: '800', textShadowColor: 'rgba(0, 0, 0, 0.6)', textShadowRadius: 4 },
  tileTitleSmall: { fontSize: 14, lineHeight: 18 },
  tileTitleLong: { fontSize: 13, lineHeight: 16 },
  tilePicture: { alignItems: 'flex-end', backgroundColor: '#140A22' },
  tileImage: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  tileShade: { backgroundImage: 'linear-gradient(180deg, rgba(10, 5, 18, 0) 20%, rgba(10, 5, 18, 0.88) 100%)' },
  tileHint: { fontSize: 11, lineHeight: 15, textShadowColor: 'rgba(0, 0, 0, 0.6)', textShadowRadius: 4 },
  tileText: { paddingRight: 18 },
  tileArrow: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  live: { alignSelf: 'flex-start', paddingHorizontal: 6, borderRadius: 4, backgroundColor: '#E81E2A', marginBottom: 2 },
  liveText: { fontSize: 10, lineHeight: 14, fontWeight: '800' },
  more: { marginTop: 18 },
  moreTitle: { paddingHorizontal: 16, paddingBottom: 6 },
  liveGroup: { gap: 8 },
  liveList: { paddingTop: 0 },
  headSwitch: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  liveCard: {
    width: 108,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(245, 184, 58, 0.5)',
    backgroundColor: colors.surface,
  },
  liveRow: { gap: 10, paddingRight: 12 },
  liveName: { fontSize: 13, lineHeight: 17, fontWeight: '700', textAlign: 'center', minHeight: 34 },
  liveSoon: { fontSize: 11, lineHeight: 14 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  liveBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: '#E81E2A' },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#fff' },
  ticketHead: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8 },
  searchInput: { flex: 1, minHeight: 48, color: colors.cream, fontSize: 15 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  viewAll: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32 },
  posters: { gap: 10, paddingHorizontal: 12 },
  siteSection: { gap: 8, paddingTop: 12 },
  siteHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  posterTitle: { width: 112, fontSize: 12, lineHeight: 16, fontWeight: '700', marginTop: 4 },
  padded: { paddingHorizontal: 16 },
  clubSwitches: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 4 },
  catActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  poster: { borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  posterArt: { width: 112, height: 168 },
  providers: { gap: 10, paddingHorizontal: 12 },
  provider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardBlue,
  },
  providerLogo: { width: 52, height: 52, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.gold },
  providerImage: { width: '100%', height: '100%' },
  providerInitial: { fontSize: 22, fontWeight: '800' },
  note: { padding: 16 },
  clubsHeader: { padding: 12, gap: 12 },
  clubsBrand: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  clubSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  clubActions: { flexDirection: 'row', gap: 8 },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 12 },
  categoryCell: { width: '31%', flexGrow: 1, maxWidth: '33%' },
  category: {
    alignItems: 'center',
    gap: 2,
    paddingBottom: 8,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(245, 184, 58, 0.5)',
    backgroundColor: colors.surface,
    boxShadow: glow.soft,
  },
  categoryArt: { width: '100%', aspectRatio: 1.25, marginBottom: 4 },
  categoryName: { fontSize: 13, lineHeight: 17, fontWeight: '700', paddingHorizontal: 4, textAlign: 'center' },
  categoryMembers: { fontSize: 11, lineHeight: 14 },
  groupArt: { width: 46, height: 46, borderRadius: 10 },
  startGroup: { alignSelf: 'flex-start' },
  catHero: { height: 190, justifyContent: 'flex-end' },
  catHeroText: { padding: 16, alignItems: 'flex-end', gap: 2 },
  catBody: { padding: 12, gap: 12 },
  catStats: { flexDirection: 'row', paddingVertical: 10 },
  catStat: { flex: 1, alignItems: 'center', gap: 2 },
  statLine: { borderLeftWidth: 1, borderLeftColor: 'rgba(245, 184, 58, 0.4)' },
  catStatValue: { fontSize: 20, lineHeight: 26, fontWeight: '800' },
  stars: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 12 },
  starCell: { width: '23%', flexGrow: 1, maxWidth: '25%' },
  starTile: { borderRadius: 10, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingBottom: 6 },
  starArt: { width: '100%', aspectRatio: 0.85 },
  starName: { fontSize: 12, lineHeight: 16, fontWeight: '700', textAlign: 'center', paddingHorizontal: 2, marginTop: 4 },
  starMembers: { fontSize: 10, lineHeight: 13, textAlign: 'center' },
  groupList: { gap: 0 },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    marginHorizontal: 12,
    marginBottom: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
});
