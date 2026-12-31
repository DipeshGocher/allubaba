import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { BrandIcon } from '../components/brand';
import { Pressy } from '../components/motion';
import PagedList from '../components/PagedList';
import {
  Avatar,
  Button,
  Choices,
  Field,
  Icon,
  MiniSwitch,
  Notice,
  Page,
  Row,
  Status,
  Toggle,
  Txt,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { useAction, useFormat, useGet, useMemberOnly, usePaged } from '../hooks';
import { Alert } from '../lib/alert';
import { api } from '../lib/api';
import { openLink } from '../lib/links';
import { colors } from '../theme';
import { useStartChat } from './startChat';

// Sale/Purchase (the client's testing sheet, 19 Dec 2026): one-day OTT seats, and YouTube, Instagram and
// Facebook accounts, listed by members for sale or as wanted. ALLU BABA only shows them; see market.disclaimer.

export const SOCIAL = [
  { id: 'youtube', name: 'YouTube', icon: 'circle-play' },
  { id: 'instagram', name: 'Instagram', icon: 'camera' },
  { id: 'facebook', name: 'Facebook', icon: 'users-round' },
];
const compact = n => (n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}K` : String(n));

function usePrice() {
  const { t } = useApp();
  const { money } = useFormat();
  return price => (price ? money(price * 100) : t('market.free'));
}

/** The logo of the platform a listing is for: the social app's own icon, or the OTT logo from the admin panel. */
function PlatformLogo({ item, size }) {
  if (SOCIAL.some(x => x.id === item.platform)) return <BrandIcon name={item.platform} size={size} />;
  const shape = { width: size, height: size, borderRadius: size * 0.23 };
  if (item.platform_logo_url) return <Image source={{ uri: item.platform_logo_url }} accessible={false} resizeMode="contain" style={[s.logo, shape]} />;
  return <Avatar person={{ display_name: item.platform_name }} size={size} />;
}

function SideBadge({ side }) {
  const { t } = useApp();
  const color = side === 'sell' ? colors.good : colors.accent;
  return (
    <View style={[s.badge, { borderColor: color }]}>
      <Txt style={s.badgeText} color={color}>
        {t(side === 'sell' ? 'market.sell' : 'market.buy')}
      </Txt>
    </View>
  );
}

const Fact = ({ icon, children }) => (
  <View style={s.fact}>
    <Icon name={icon} size={14} color={colors.accent} />
    <Txt kind="small">{children}</Txt>
  </View>
);

/** One listing as a card: the platform's logo, the price and the facts, then who posted it. Matches the website. */
export function ListingRow({ item, mine }) {
  const { t } = useApp();
  const { date, ago } = useFormat();
  const price = usePrice();
  const navigation = useNavigation();
  const social = SOCIAL.find(x => x.id === item.platform);
  return (
    <Pressy accessibilityRole="button" scaleTo={0.98} style={s.card} onPress={() => navigation.navigate('MarketListing', { id: item.id })}>
      <Row style={s.rowTop}>
        <SideBadge side={item.side} />
        <Txt kind="small" color={colors.muted} style={[s.flex, s.ago]}>
          {ago(item.created_at)}
        </Txt>
        {mine && item.status !== 'open' && <Status value={item.status} />}
      </Row>
      <Row style={s.main}>
        <PlatformLogo item={item} size={52} />
        <View style={s.flex}>
          <Txt kind="label" color={colors.cream} numberOfLines={2}>
            {item.title}
          </Txt>
          <Txt kind="small" color={colors.muted} numberOfLines={1}>
            {social?.name ?? item.platform_name}
          </Txt>
        </View>
      </Row>
      <Row style={s.facts}>
        <Txt style={s.price} color={colors.accent}>
          {price(item.price)}
        </Txt>
        {item.day ? <Fact icon="calendar">{date(item.day)}</Fact> : null}
        {item.followers != null && <Fact icon="users-round">{t('market.followersCount', { n: compact(item.followers) })}</Fact>}
      </Row>
      <Row style={s.foot}>
        {item.user ? <Avatar person={item.user} size={28} /> : null}
        <Txt kind="small" style={[s.flex, s.strong]} numberOfLines={1}>
          {item.user?.display_name}
        </Txt>
        <View style={s.open}>
          <Txt kind="small" color={colors.onAccent} style={s.strong}>
            {t('market.view')}
          </Txt>
          <Icon name="chevron-right" size={16} color={colors.onAccent} />
        </View>
      </Row>
    </Pressy>
  );
}

/** Choosing the platform by its logo, on the form. */
function PlatformPicker({ platforms, value, onChange }) {
  const { t } = useApp();
  return (
    <View style={s.picker} accessibilityRole="radiogroup" accessibilityLabel={t('market.platform')}>
      <Txt kind="label">{t('market.platform')}</Txt>
      <View style={s.pickerGrid}>
        {platforms.map(p => (
          <Pressy
            key={p.platform}
            accessibilityRole="radio"
            accessibilityState={{ selected: value === p.platform }}
            onPress={() => onChange(p.platform)}
            scaleTo={0.95}
            style={[s.choice, value === p.platform && s.choiceOn]}
          >
            <PlatformLogo item={p} size={40} />
            <Txt kind="small" style={s.choiceName} numberOfLines={2}>
              {p.platform_name}
            </Txt>
          </Pressy>
        ))}
      </View>
    </View>
  );
}

/** The disclaimer and the Post button, above every list of listings. */
export function MarketTools({ kind }) {
  const { t } = useApp();
  const navigation = useNavigation();
  const memberOnly = useMemberOnly();
  return (
    <View style={s.tools}>
      <Notice>{`${t('market.disclaimer')} ${t('market.logoNote')}`}</Notice>
      <Row style={s.buttons}>
        <View style={s.flex}>
          <Button icon="plus" title={t('market.post')} onPress={() => memberOnly(() => navigation.navigate('MarketForm', { kind }))} />
        </View>
        <Button kind="secondary" title={t('market.mine')} onPress={() => memberOnly(() => navigation.navigate('MyListings'))} />
      </Row>
    </View>
  );
}

export const useSides = () => {
  const { t } = useApp();
  return [
    { id: '', name: t('market.all') },
    { id: 'sell', name: t('market.sell') },
    { id: 'buy', name: t('market.buy') },
  ];
};

export function MarketScreen() {
  const { t } = useApp();
  const sides = useSides();
  const [kind, setKind] = useState(useRoute().params?.kind ?? 'social');
  const [side, setSide] = useState('');
  return (
    <PagedList
      result={usePaged('/market', { kind, side })}
      empty={t('market.empty')}
      renderItem={({ item }) => <ListingRow item={item} />}
      header={
        <View style={s.header}>
          <MiniSwitch
            label={t('market.title')}
            options={[
              ['social', t('market.social')],
              ['ott_seat', t('market.ott')],
            ]}
            value={kind}
            onChange={setKind}
          />
          <Txt kind="heading">{t(kind === 'social' ? 'market.socialTitle' : 'market.ottTitle')}</Txt>
          <MarketTools kind={kind} />
          <Choices scroll options={sides} value={side} onChange={setSide} />
        </View>
      }
    />
  );
}

export function MyListingsScreen() {
  const { t } = useApp();
  return (
    <PagedList
      result={usePaged('/market/mine')}
      empty={t('market.noneMine')}
      renderItem={({ item }) => <ListingRow item={item} mine />}
    />
  );
}

const Detail = ({ icon, label, value }) =>
  value ? (
    <Row style={s.detail}>
      <Icon name={icon} size={20} color={colors.accent} />
      <View style={s.flex}>
        <Txt kind="small" color={colors.muted}>
          {label}
        </Txt>
        <Txt>{value}</Txt>
      </View>
    </Row>
  ) : null;

export function ListingScreen() {
  const { t } = useApp();
  const { date } = useFormat();
  const price = usePrice();
  const navigation = useNavigation();
  const memberOnly = useMemberOnly();
  const startChat = useStartChat();
  const { id } = useRoute().params;
  const result = useGet(`/market/${id}`);
  const item = result.data;
  const close = useAction(() => api.post(`/market/${id}/close`), { refresh: ['/market'] });
  const confirmClose = () =>
    Alert.alert(t('market.close'), t('market.closeHint'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('market.close'), style: 'destructive', onPress: () => close.mutate() },
    ]);
  const social = item && SOCIAL.find(x => x.id === item.platform);
  return (
    <Page result={result}>
      {item && (
        <>
          <Row style={s.rowTop}>
            <SideBadge side={item.side} />
            <View style={s.flex} />
            {item.status !== 'open' && <Status value={item.status} />}
          </Row>
          <Row style={s.main}>
            <PlatformLogo item={item} size={64} />
            <View style={s.flex}>
              <Txt kind="title" accessibilityRole="header">
                {item.title}
              </Txt>
              <Txt kind="heading" color={colors.accent}>
                {price(item.price)}
              </Txt>
            </View>
          </Row>
          <View style={s.details}>
            <Detail icon={social?.icon ?? 'tv-minimal-play'} label={t('market.platform')} value={social?.name ?? item.platform_name} />
            <Detail icon="calendar" label={t('market.day')} value={item.day && date(item.day)} />
            <Detail icon="users-round" label={t('market.followers')} value={item.followers != null && item.followers.toLocaleString('en-IN')} />
          </View>
          {item.link ? (
            <Button kind="secondary" icon="external-link" title={t('market.link')} onPress={() => openLink(item.link, t('error.link'))} />
          ) : null}
          {item.description ? <Txt>{item.description}</Txt> : null}
          <Notice>{t('market.disclaimer')}</Notice>
          {item.user && (
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Profile', { id: item.user.id })}>
              <Row style={s.seller}>
                <Avatar person={item.user} size={44} />
                <View style={s.flex}>
                  <Txt kind="small" color={colors.muted}>
                    {t('market.seller')}
                  </Txt>
                  <Txt style={s.strong}>{item.user.display_name}</Txt>
                </View>
              </Row>
            </Pressable>
          )}
          {item.is_mine ? (
            item.status === 'open' && (
              <>
                <Button title={t('market.edit')} onPress={() => navigation.navigate('MarketForm', { listing: item })} />
                <Button kind="danger" title={t('market.close')} busy={close.isPending} onPress={confirmClose} />
              </>
            )
          ) : (
            <>
              {item.user && <Button icon="message-circle" title={t('chat.message')} onPress={() => startChat(item.user)} />}
              <Button
                kind="secondary"
                icon="flag"
                title={t('market.report')}
                onPress={() => memberOnly(() => navigation.navigate('Report', { type: 'listing', id }))}
              />
            </>
          )}
        </>
      )}
    </Page>
  );
}

function inDays(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function ListingFormScreen() {
  const { t } = useApp();
  const { date } = useFormat();
  const navigation = useNavigation();
  const params = useRoute().params ?? {};
  const listing = params.listing;
  const platforms = useGet('/ott-platforms').data?.items ?? [];
  const [form, setForm] = useState({
    kind: listing?.kind ?? params.kind ?? 'social',
    side: listing?.side ?? 'sell',
    platform: listing?.platform ?? '',
    title: listing?.title ?? '',
    price: listing ? String(listing.price) : '',
    day: listing?.day ?? '',
    followers: listing?.followers != null ? String(listing.followers) : '',
    link: listing?.link ?? '',
    description: listing?.description ?? '',
  });
  const [accepted, setAccepted] = useState(false);
  const set = key => value => setForm(current => ({ ...current, [key]: value }));
  const ott = form.kind === 'ott_seat';
  const save = useAction(
    () => {
      const body = {
        kind: form.kind,
        side: form.side,
        platform: form.platform,
        title: form.title.trim(),
        price: Number(form.price || 0),
        day: ott ? form.day : null,
        followers: !ott && form.followers ? Number(form.followers) : null,
        link: !ott && form.link.trim() ? form.link.trim() : null,
        description: form.description.trim(),
        accept_terms: accepted,
      };
      return listing ? api.put(`/market/${listing.id}`, body) : api.post('/market', body);
    },
    {
      refresh: ['/market'],
      onSuccess: () => {
        navigation.goBack();
        Alert.alert(t('market.posted'));
      },
    },
  );
  const days = Array.from({ length: 30 }, (_, i) => inDays(i));
  const digits = key => v => set(key)(v.replace(/\D/g, '').slice(0, key === 'price' ? 8 : 10));
  const complete =
    accepted && form.platform && form.title.trim().length >= 3 && (!ott || form.day) && (ott || !form.link.trim() || /^https:\/\//.test(form.link.trim()));
  return (
    <Page>
      {!listing && (
        <MiniSwitch
          label={t('market.title')}
          options={[
            ['social', t('market.social')],
            ['ott_seat', t('market.ott')],
          ]}
          value={form.kind}
          onChange={kind => setForm(current => ({ ...current, kind, platform: '' }))}
        />
      )}
      <Choices
        label={t('market.side')}
        options={[
          { id: 'sell', name: t('market.sideSell') },
          { id: 'buy', name: t('market.sideBuy') },
        ]}
        value={form.side}
        onChange={set('side')}
      />
      <PlatformPicker
        platforms={ott ? platforms.map(p => ({ platform: p.id, platform_name: p.name, platform_logo_url: p.logo_url })) : SOCIAL.map(x => ({ platform: x.id, platform_name: x.name }))}
        value={form.platform}
        onChange={set('platform')}
      />
      <Field label={t('market.listingTitle')} value={form.title} onChangeText={set('title')} maxLength={120} placeholder={ott ? t('market.titleHint') : undefined} />
      <Field label={t('market.price')} value={form.price} onChangeText={digits('price')} keyboardType="number-pad" />
      {ott ? (
        <Choices scroll label={t('market.day')} options={days.map(d => ({ id: d, name: date(d) }))} value={form.day} onChange={set('day')} />
      ) : (
        <>
          <Field label={t('market.followers')} value={form.followers} onChangeText={digits('followers')} keyboardType="number-pad" hint={t('common.optional')} />
          <Field
            label={t('market.link')}
            value={form.link}
            onChangeText={set('link')}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder="https://"
            hint={t('common.optional')}
          />
        </>
      )}
      <Field label={t('market.description')} value={form.description} onChangeText={set('description')} multiline maxLength={1000} hint={t('common.optional')} />
      <Notice>{t('market.disclaimer')}</Notice>
      <Toggle label={t('market.accept')} value={accepted} onChange={setAccepted} />
      <Button title={t('market.post')} busy={save.isPending} disabled={!complete} onPress={() => save.mutate()} />
    </Page>
  );
}

const s = StyleSheet.create({
  header: { padding: 16, paddingBottom: 4, gap: 12 },
  tools: { gap: 10 },
  buttons: { gap: 10, alignItems: 'center' },
  card: { marginHorizontal: 16, padding: 14, gap: 12, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(245, 184, 58, 0.5)', backgroundColor: colors.surface },
  ago: { textAlign: 'right' },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, borderWidth: 1 },
  badgeText: { fontSize: 11, lineHeight: 15, fontWeight: '800' },
  main: { gap: 12, alignItems: 'center' },
  logo: { backgroundColor: '#fff' },
  facts: { flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  price: { fontSize: 22, lineHeight: 28, fontWeight: '800', marginRight: 4 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: colors.raised },
  foot: { gap: 8, alignItems: 'center', paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  open: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 6, paddingLeft: 14, paddingRight: 8, borderRadius: 20, backgroundColor: colors.accent },
  picker: { gap: 8 },
  pickerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { width: '31.5%', alignItems: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 6, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  choiceOn: { borderColor: colors.accent, borderWidth: 2 },
  choiceName: { textAlign: 'center' },
  rowTop: { gap: 8, alignItems: 'center' },
  strong: { fontWeight: '700' },
  flex: { flex: 1 },
  details: { gap: 12, paddingVertical: 4 },
  detail: { gap: 12, alignItems: 'center' },
  seller: { gap: 12, alignItems: 'center', paddingVertical: 4 },
});
