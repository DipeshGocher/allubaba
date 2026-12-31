import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandIcon, Script } from '../components/brand';
import { PopIn, Pressy } from '../components/motion';
import {
  Avatar,
  Button,
  GoldFill,
  Icon,
  IconButton,
  MiniSwitch,
  Notice,
  Sheet,
  SheetOption,
  SheetSection,
  Toggle,
  Txt,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { useAction, useErrorText, useFormat, useGet } from '../hooks';
import { Alert } from '../lib/alert';
import { api, verifyOtp } from '../lib/api';
import { currentPosition } from '../lib/location';
import { setNextScreen } from '../lib/nextScreen';
import { isMobile, phoneDigits } from '../lib/phone';
import { colors, glow } from '../theme';
import { CodeField, useCountdown } from './AuthScreens';

// The registration form the client sent on 2 Dec 2026. Editing a profile uses the same form.
// Matches module/user/pages/ProfileForm.jsx on the website, so change both together.

const SITES = {
  instagram: 'https://www.instagram.com/',
  youtube: 'https://www.youtube.com/@',
};

/** Members can type their Instagram or YouTube name, or paste a link. Both are saved as a link. */
export function socialUrl(value, site) {
  const text = (value ?? '').trim();
  if (!text) return '';
  if (/^https?:\/\//i.test(text)) return text.replace(/^http:/i, 'https:');
  const name = text
    .replace(/^(www\.|m\.)?(instagram|youtube)\.com\/?/i, '')
    .replace(/\/?(www\.)?(instagram|youtube)\.com\/?$/i, '')
    .replace(/^@/, '')
    .replace(/\/+$/, '');
  return name ? SITES[site] + name : '';
}
/** The name part of a saved link, to show in the form. */
export const handleOf = url =>
  (url ?? '').replace(/^https:\/\/(www\.|m\.)?(instagram|youtube)\.com\/@?/i, '');

const AVATARS = { male: require('../assets/avatars/male.png'), female: require('../assets/avatars/female.png') };

const GENDERS = [
  ['male', 'mars'],
  ['female', 'venus'],
  ['other', 'user-round'],
];

/** Marks a field that must be filled in. */
const Star = () => <Text style={s.required}> *</Text>;

/** One line of the form: an icon, a label, and the value on the right. */
/** required adds a star to the label. problem says what is still missing, and turns the row red. */
function FormRow({ icon, badge, label, required, problem, children, onPress, style }) {
  const Box = onPress ? Pressy : View;
  return (
    <Box
      {...(onPress && {
        accessibilityRole: 'button',
        accessibilityLabel: label,
        onPress,
        scaleTo: 0.98,
      })}
      style={[s.row, problem && s.rowBad, style]}
    >
      <View style={s.rowIcon}>
        {badge ?? <Icon name={icon} size={19} color={colors.accent} />}
      </View>
      <View style={s.rowLabel}>
        <Txt kind="small" color={colors.ink} numberOfLines={2}>
          {label}
          {required && <Star />}
        </Txt>
        {problem ? (
          <Txt style={s.rowHint} color={colors.bad} numberOfLines={3} accessibilityLiveRegion="polite">
            {problem}
          </Txt>
        ) : null}
      </View>
      <View style={s.rowValue}>{children}</View>
    </Box>
  );
}

function RowInput(props) {
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      cursorColor={colors.accent}
      selectionColor={colors.accent}
      style={s.rowInput}
      {...props}
    />
  );
}

/** The value of a dropdown row, with its arrow. */
function Chosen({ text, placeholder }) {
  return (
    <View style={s.chosen}>
      <Txt color={text ? colors.cream : colors.muted} numberOfLines={1} style={s.flex}>
        {text || placeholder}
      </Txt>
      <Icon name="chevron-down" size={18} color={colors.accent} />
    </View>
  );
}

/** A list that rises from the bottom, for one choice or several. Locked options lead to the membership plans. */
function ChoiceSheet({ title, options, value, onChange, onClose, onLocked }) {
  const { t } = useApp();
  const many = Array.isArray(value);
  return (
    <Sheet title={title} onClose={onClose} footer={many && <Button title={t('common.save')} onPress={onClose} />}>
      {options.map((option, index) => {
        const on = many ? value.includes(option.id) : value === option.id;
        // Options can come in sections, such as the designations for Free, Premium and Super Premium members.
        const section = option.section && option.section !== options[index - 1]?.section ? option.section : null;
        const press = () => {
          if (option.locked) return onLocked();
          if (!many) {
            onChange(option.id);
            return onClose();
          }
          return onChange(on ? value.filter(v => v !== option.id) : [...value, option.id]);
        };
        return (
          <React.Fragment key={option.id}>
            {section && <SheetSection>{section}</SheetSection>}
            <SheetOption
              text={option.name}
              on={on}
              many={many}
              lockedText={option.locked ? option.lockedText ?? t('reg.planOnly') : null}
              onPress={press}
            />
          </React.Fragment>
        );
      })}
    </Sheet>
  );
}

/** Round photos of the stars with an official fan club, movie stars or cricketers. The chosen one glows. */
function StarStrip({ value, onChange, field }) {
  const { pick, t } = useApp();
  const stars = useGet(`/celebrities?fan_club=true&field=${field}&limit=50`).data?.items ?? [];
  const scroller = useRef(null);
  const offset = useRef(0);
  return (
    <View style={s.stars}>
      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        onScroll={e => {
          offset.current = e.nativeEvent.contentOffset.x;
        }}
        scrollEventThrottle={64}
        contentContainerStyle={s.starList}
      >
        {stars.map(star => {
          const on = value === star.id;
          return (
            <Pressy
              key={star.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => onChange(star.id)}
              style={s.star}
            >
              <View style={[s.starRing, on && s.starOn]}>
                <Avatar person={{ display_name: pick(star, 'name'), avatar_url: star.photo_url }} size={58} />
                {on && (
                  <PopIn from={0.2} style={s.starCheck}>
                    <Icon name="check" size={12} color={colors.onAccent} />
                  </PopIn>
                )}
              </View>
              <Txt style={s.starName} color={on ? colors.accent : colors.ink} numberOfLines={2}>
                {pick(star, 'name')}
              </Txt>
            </Pressy>
          );
        })}
      </ScrollView>
      <Pressy
        accessibilityRole="button"
        accessibilityLabel={t('reg.moreStars')}
        onPress={() => scroller.current?.scrollTo({ x: offset.current + 200, animated: true })}
        style={s.more}
      >
        <Icon name="chevron-right" size={18} color={colors.cream} />
      </Pressy>
    </View>
  );
}

/** The official Instagram and YouTube icons. */
const Instagram = () => <BrandIcon name="instagram" size={24} />;
const YouTube = () => <BrandIcon name="youtube" size={24} />;

/** Asks for the code that was sent to a new member's phone. */
function CodeSheet({ phone, code, onChange, onVerify, onResend, onClose, wait, verifying, sending, error }) {
  const { t } = useApp();
  const errorText = useErrorText();
  return (
    <Sheet title={t('reg.verifyTitle')} onClose={onClose} typing>
      <Txt kind="small" color={colors.muted}>
        {t('auth.sent', { phone })}
      </Txt>
      <CodeField value={code} onChange={onChange} autoFocus />
      {error && <Notice bad>{errorText(error)}</Notice>}
      <Button title={t('reg.register')} busy={verifying} disabled={code.length !== 6} onPress={onVerify} />
      <Button
        kind="secondary"
        title={wait > 0 ? t('auth.resendIn', { n: wait }) : t('auth.resend')}
        disabled={wait > 0}
        busy={sending}
        onPress={onResend}
      />
      <Button kind="secondary" title={t('auth.change')} onPress={onClose} />
    </Sheet>
  );
}

const PLAN_RANK = { regular: 1, super: 2 };

const NOBODY = {};

/** guest: a new visitor fills in the form first, and their number is checked with a code when they press Register. */
export function ProfileForm({ mode, guest = false }) {
  const register = mode === 'register';
  const { t, user: account, loadUser, signedIn, language, setLanguage, languages, setUser, signOut, pick, settings } = useApp();
  const user = account ?? NOBODY;
  const navigation = useNavigation();
  const errorText = useErrorText();
  const { money } = useFormat();
  const insets = useSafeAreaInsets();
  const designations = useGet('/designations').data?.items ?? [];
  const directors = useGet('/celebrities?profession=director&limit=50').data?.items ?? [];
  const plans = useGet('/subscriptions/plans').data;
  const categories = useGet('/jobs/categories').data?.items ?? [];
  const named = (list, field = 'name') => list.map(item => ({ id: item.id, name: pick(item, field) }));
  const ids = list => (list ?? []).map(item => item.id);
  const subscribed = Boolean(user.subscription);
  // An admin can open job alerts to everyone in Platform settings.
  const jobsOpen = subscribed || settings.job_alerts_require_subscription === false;
  const [sheet, setSheet] = useState(null);
  // Whose biggest fan: a movie star or a cricketer (the client's testing sheet, 19 Dec 2026).
  const [field, setField] = useState(user.fan_of?.profession === 'cricketer' ? 'cricket' : 'movies');
  const [photo, setPhoto] = useState(user.avatar_url);
  const [form, setForm] = useState(() => ({
    display_name: register ? '' : user.display_name,
    username: register ? '' : user.username,
    designation_id: user.designation_id ?? '',
    city: user.city ?? '',
    pincode: user.pincode ?? '',
    address_line: user.address_line ?? '',
    area: user.area ?? '',
    state: user.state ?? '',
    show_city: user.show_city ?? true,
    is_private: user.is_private ?? false,
    gender: ['male', 'female', 'other'].includes(user.gender) ? user.gender : '',
    fan_of_celebrity_id: user.fan_of_celebrity_id ?? '',
    instagram: handleOf(user.instagram_url),
    youtube: handleOf(user.youtube_url),
    director_ids: ids(user.favourite_celebrities),
    movie_ids: ids(user.favourite_movies),
    genre_ids: ids(user.favourite_genres),
    job_category_ids: user.job_category_ids ?? [],
    interests: (user.interests ?? []).join(', '),
    bio: user.bio ?? '',
    referral_code: '',
    avatar_media_id: user.avatar_media_id ?? null,
  }));
  const set = key => value => setForm(current => ({ ...current, [key]: value }));

  // A full pincode fills in the city and state, unless someone typed their own.
  const place = useGet(`/pincodes/${form.pincode}`, { enabled: /^[1-9]\d{5}$/.test(form.pincode), retry: false, staleTime: Infinity });
  const filled = useRef({ city: '', state: '' });
  const found = place.data;
  useEffect(() => {
    if (!found) return;
    const before = filled.current;
    filled.current = { city: found.city, state: found.state };
    setForm(current => ({
      ...current,
      city: !current.city || current.city === before.city ? found.city : current.city,
      state: !current.state || current.state === before.state ? found.state : current.state,
    }));
  }, [found]);

  // New members get the pincode of where they are, once they allow it. There is no button: without permission, or when
  // they have typed one already, nothing changes (the client's testing sheet). Matches the website.
  const [located, setLocated] = useState({ finding: false, pincode: '' });
  const askLocation = register && !user.pincode;
  useEffect(() => {
    if (!askLocation) return undefined;
    let gone = false;
    const find = async () => {
      const here = await currentPosition(() => !gone && setLocated({ finding: true, pincode: '' }));
      const nearest = here && !gone ? await api.post('/pincodes/nearest', here) : null;
      if (gone) return;
      setLocated({ finding: false, pincode: nearest?.pincode ?? '' });
      if (nearest) setForm(current => (current.pincode ? current : { ...current, pincode: nearest.pincode }));
    };
    find().catch(() => !gone && setLocated({ finding: false, pincode: '' }));
    return () => {
      gone = true;
    };
  }, [askLocation]);

  const designationId = form.designation_id;

  const uploadPhoto = async asset => {
    const media = await api.upload(asset, 'avatar');
    set('avatar_media_id')(media.id);
    return media;
  };
  const upload = useAction(uploadPhoto, { onSuccess: media => setPhoto(media.url) });
  // Guests can't upload yet, so their photo waits here until their number is checked.
  const waitingPhoto = useRef(null);
  const takePhoto = asset => {
    if (!guest) return upload.mutate(asset);
    waitingPhoto.current = asset;
    set('avatar_media_id')(null);
    return setPhoto(asset.uri);
  };
  // Tapping the photo offers the camera or the gallery (the client's testing sheet: no separate buttons).
  const askPhoto = () =>
    Alert.alert(t('reg.choosePhoto'), undefined, [
      { text: t('reg.camera'), onPress: () => choosePhoto(true) },
      { text: t('reg.gallery'), onPress: () => choosePhoto(false) },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
  async function choosePhoto(camera) {
    const options = { mediaType: 'photo', maxWidth: 1024, maxHeight: 1024, quality: 0.85, cameraType: 'front', saveToPhotos: false };
    const result = await (camera ? launchCamera(options) : launchImageLibrary(options));
    if (result.didCancel) return;
    if (result.errorCode) Alert.alert(t(camera ? 'error.camera' : 'error.photos'));
    else if (result.assets?.[0]) takePhoto(result.assets[0]);
  }

  const directorIds = ids(directors);
  const save = useAction(
    async () => {
      let avatar = form.avatar_media_id;
      if (guest) {
        // The number may belong to someone who already registered. Their profile stays as it is.
        const me = await api.get('/users/me');
        if (me.onboarded_at) return { existing: true };
        if (waitingPhoto.current && !avatar) avatar = (await uploadPhoto(waitingPhoto.current)).id;
      }
      // Stars followed elsewhere in the app stay favourites. Only the directors shown here change.
      const others = ids(user.favourite_celebrities).filter(id => !directorIds.includes(id));
      const body = {
        display_name: form.display_name,
        username: form.username,
        designation_id: designationId || null,
        city: form.city,
        pincode: form.pincode,
        address_line: form.address_line,
        area: form.area,
        state: form.state,
        show_city: form.show_city,
        is_private: form.is_private,
        preferred_language: language,
        gender: form.gender,
        fan_of_celebrity_id: form.fan_of_celebrity_id,
        instagram_url: socialUrl(form.instagram, 'instagram'),
        youtube_url: socialUrl(form.youtube, 'youtube'),
        celebrity_ids: [...others, ...form.director_ids.filter(id => directorIds.includes(id))],
        movie_ids: form.movie_ids,
        genre_ids: form.genre_ids,
        job_category_ids: form.job_category_ids,
        interests: form.interests.split(',').map(x => x.trim()).filter(Boolean).slice(0, 15),
        avatar_media_id: avatar,
      };
      if (!register) return api.patch('/users/me', { ...body, bio: form.bio });
      const code = form.referral_code.trim();
      return api.post('/users/me/onboarding', { ...body, accept_terms: true, ...(code && { referral_code: code }) });
    },
    {
      quiet: true,
      refresh: ['/profiles', '/posts'],
      onSuccess: async updated => {
        // A paid plan chosen while signing up opens the membership plans once the app is ready.
        if (register && form.plan_id && !updated.existing) setNextScreen('Membership');
        if (guest) {
          unfinished.current = false;
          await signedIn();
          if (updated.existing) Alert.alert(t('reg.haveAccount'));
          if (navigation.canGoBack()) navigation.goBack();
          return;
        }
        setUser(updated);
        if (!register) navigation.goBack();
      },
    },
  );
  // Checking a guest's number. Once it is checked they are signed in, even if saving the form has to be tried again.
  const [phone, setPhone] = useState('');
  const [verified, setVerified] = useState(false);
  const [challenge, setChallenge] = useState(null);
  const [code, setCode] = useState('');
  const [wait, setWait] = useCountdown();
  const unfinished = useRef(false);
  const send = useAction(() => api.post('/auth/otp/request', { phone }), {
    quiet: true,
    onSuccess: result => {
      setChallenge({ ...result, phone });
      setCode('');
      setWait(result.resendIn);
      verify.reset();
      setSheet('code');
    },
  });
  const sendCode = () => send.mutate(undefined, { onError: e => e.details?.retryAfter && setWait(e.details.retryAfter) });
  const verify = useAction(() => verifyOtp(challenge.challengeId, code), {
    quiet: true,
    onSuccess: () => {
      unfinished.current = true;
      setVerified(true);
      setSheet(null);
      save.mutate();
    },
  });
  // Leaving the screen after the number was checked: the app then shows them as signed in, and asks for their profile.
  useEffect(
    () => () => {
      if (unfinished.current) loadUser().catch(() => {});
    },
    [loadUser],
  );

  const leave = useAction(() => signOut());
  // New members choose a designation and give their pincode, which is their address. Members from before can leave them empty.
  const username = form.username.trim();
  const complete = form.display_name.trim().length >= 2 && username.length >= 3 && (!register || designationId) && form.gender && form.fan_of_celebrity_id;
  const pincodeOk = /^[1-9]\d{5}$/.test(form.pincode) || (!register && !form.pincode);
  const pincodeUnknown = place.error?.status === 404;
  // After the first try, the rows that still need something say so.
  const [tried, setTried] = useState(false);
  const problems = {
    username: tried && username.length < 3 && t(username ? 'reg.displayNameShort' : 'reg.required'),
    designation: tried && register && !designationId && t('reg.required'),
    pincode: pincodeUnknown ? t('reg.pincodeUnknown') : tried && !pincodeOk && t(form.pincode ? 'reg.pincodeHint' : 'reg.required'),
  };
  const submit = () => {
    setTried(true);
    if (!complete) Alert.alert(t('reg.missing'));
    else if (!pincodeOk) Alert.alert(t('reg.missingPincode'));
    else if (register && pincodeUnknown) Alert.alert(t('reg.pincodeUnknown'));
    else if (guest && !verified) {
      if (!isMobile(phone)) Alert.alert(t('login.badPhone'));
      // The code they already have still works.
      else if (challenge?.phone === phone && wait > 0) setSheet('code');
      else sendCode();
    } else save.mutate();
  };

  const designation = designations.find(d => d.id === designationId);
  // Free titles are for everyone, Premium ones need a plan and Super Premium ones the Super plan.
  const myRank = PLAN_RANK[user.subscription?.key] ?? (subscribed ? 1 : 0);
  const designationOptions = designations.map(d => {
    const needs = d.plan ?? (d.subscribers_only ? 'regular' : null);
    return {
      id: d.id,
      name: pick(d, 'name'),
      section: t(needs === 'super' ? 'reg.tierSuper' : needs ? 'reg.tierPremium' : 'reg.tierFree'),
      locked: Boolean(needs) && myRank < PLAN_RANK[needs] && d.id !== user.designation_id,
      lockedText: t(needs === 'super' ? 'reg.superOnly' : 'reg.planOnly'),
    };
  });
  const languageName = languages.find(l => l.code === language)?.native_name;
  const jobNames = named(categories).filter(c => form.job_category_ids.includes(c.id)).map(c => c.name);
  // Plans can only be bought after signing up.
  const lockedHint = () =>
    Alert.alert(t('reg.planOnly'), t('reg.planOnlyHint'), [
      { text: t('common.close'), style: 'cancel' },
      ...(register ? [] : [{ text: t('membership.see'), onPress: () => navigation.navigate('Membership') }]),
    ]);

  return (
    <KeyboardAvoidingView behavior="padding" style={s.page}>
      {register && !guest && (
        <View style={[s.header, { paddingTop: insets.top + 6 }]}>
          <IconButton
            icon="chevron-left"
            size={26}
            color={colors.cream}
            label={t('settings.signOut')}
            onPress={() => leave.mutate()}
          />
          <Txt kind="label" color={colors.cream} style={s.headerTitle} accessibilityRole="header">
            {t('reg.title')}
          </Txt>
          <Script size={15} style={s.tagline}>
            {t('reg.tagline')}
          </Script>
        </View>
      )}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 28 }]}
      >
        <View style={s.photoRow}>
          <Pressy
            accessibilityRole="button"
            accessibilityLabel={t('reg.choosePhoto')}
            onPress={askPhoto}
            style={s.photo}
          >
            {photo ? (
              <Image source={{ uri: photo }} style={s.photoImage} />
            ) : AVATARS[form.gender] ? (
              // Without a photo, the avatar follows the gender (optional photo, the client's testing sheet).
              <View>
                <Image source={AVATARS[form.gender]} style={s.photoImage} />
                <View style={s.photoBadge}>
                  <Icon name="camera" size={14} color={colors.onAccent} />
                </View>
              </View>
            ) : (
              <View style={s.photoEmpty}>
                <Icon name="camera" size={30} color={colors.cream} />
                <Txt kind="small" color={colors.cream}>
                  {t('reg.choosePhoto')}
                </Txt>
              </View>
            )}
            {upload.isPending && (
              <View style={s.photoBusy}>
                <ActivityIndicator color={colors.accent} />
              </View>
            )}
          </Pressy>
          {/* Name and phone sit next to the photo, so the space beside it is used. */}
          <View style={s.photoSide}>
            <View style={s.mini}>
              <Txt style={s.miniLabel} color={colors.muted}>
                {t('reg.name')}
                <Star />
              </Txt>
              <TextInput
                value={form.display_name}
                onChangeText={set('display_name')}
                maxLength={60}
                autoComplete="name"
                placeholder={t('reg.namePlaceholder')}
                placeholderTextColor={colors.muted}
                cursorColor={colors.accent}
                selectionColor={colors.accent}
                style={s.miniInput}
                accessibilityLabel={t('reg.name')}
              />
            </View>
            <View style={s.mini}>
              <Txt style={s.miniLabel} color={colors.muted}>
                {t('reg.phone')}
                {guest && !verified && ' (+91)'}
                {guest && !verified && <Star />}
              </Txt>
              {guest && !verified ? (
                <>
                  <TextInput
                    value={phone}
                    onChangeText={value => setPhone(phoneDigits(value))}
                    keyboardType="phone-pad"
                    autoComplete="tel"
                    placeholder={t('login.placeholder')}
                    placeholderTextColor={colors.muted}
                    cursorColor={colors.accent}
                    selectionColor={colors.accent}
                    style={s.miniInput}
                    accessibilityLabel={t('reg.phone')}
                  />
                  {(tried || phone.length === 10) && !isMobile(phone) ? (
                    <Txt style={s.rowHint} color={colors.bad} accessibilityLiveRegion="polite">
                      {t('login.badPhone')}
                    </Txt>
                  ) : null}
                </>
              ) : (
                <View style={s.miniValue}>
                  <Txt color={colors.cream} style={s.flex} numberOfLines={1}>
                    {guest ? phone : user.phone?.replace(/^\+91/, '')}
                  </Txt>
                  <View accessible accessibilityLabel={t('reg.verified')}>
                    <Icon name="circle-check" size={18} color={colors.good} />
                  </View>
                </View>
              )}
            </View>
          </View>
        </View>
        <FormRow icon="star" label={t('reg.displayName')} required problem={problems.username}>
          <RowInput
            value={form.username}
            onChangeText={v => set('username')(v.replace(/\s/g, ''))}
            maxLength={30}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={t('reg.displayNameHint')}
            accessibilityLabel={t('reg.displayName')}
          />
        </FormRow>
        <FormRow icon="briefcase-business" label={t('reg.designation')} required={register} problem={problems.designation} onPress={() => setSheet('designation')}>
          <Chosen text={designation ? pick(designation, 'name') : t('reg.choose')} />
        </FormRow>
        {/* The default address (the client's request of 16 Dec 2026). The pincode comes first, because it fills in the rest. */}
        <View style={s.fanTitle}>
          <Icon name="house" size={17} color={colors.accent} />
          <Txt kind="label" color={colors.cream}>
            {t('reg.address')}
            {register && <Star />}
          </Txt>
        </View>
        <FormRow icon="map-pin" label={t('reg.pincode')} required={register} problem={problems.pincode}>
          <RowInput
            value={form.pincode}
            onChangeText={v => set('pincode')(v.replace(/\D/g, ''))}
            keyboardType="number-pad"
            maxLength={6}
            autoComplete="postal-code"
            placeholder={t('reg.pincodeHint')}
            accessibilityLabel={t('reg.pincode')}
          />
        </FormRow>
        {located.finding && !form.pincode ? (
          <Txt kind="small" color={colors.muted} style={s.place}>
            {t('reg.pincodeFinding')}
          </Txt>
        ) : null}
        {located.pincode && form.pincode === located.pincode ? (
          <Txt kind="small" color={colors.muted} style={s.place}>
            {t('reg.pincodeFound')}
          </Txt>
        ) : null}
        {/* Only the pincode: the city and state come from it (the client's testing sheet, 19 Dec 2026). */}
        {form.city ? (
          <Txt kind="small" color={colors.cream} style={s.place}>
            {[form.city, form.state].filter(Boolean).join(', ')}
          </Txt>
        ) : null}
        <Txt kind="small" color={colors.muted}>
          {t('reg.addressNote')}
        </Txt>
        {/* Two small switches side by side instead of two tall rows. */}
        <View style={s.switches}>
          <View style={s.switchCell}>
            <Icon name="map-pin" size={17} color={colors.accent} />
            <Txt kind="small" color={colors.ink} style={s.flex} numberOfLines={2}>
              {t('reg.showCity')}
            </Txt>
            <Toggle label={t('reg.showCity')} value={form.show_city} onChange={set('show_city')} bare />
          </View>
          <View style={s.switchLine} />
          <View style={s.switchCell}>
            <Icon name="lock" size={17} color={colors.accent} />
            <Txt kind="small" color={colors.ink} style={s.flex} numberOfLines={2}>
              {t('reg.private')}
            </Txt>
            <Toggle label={t('reg.private')} value={form.is_private} onChange={set('is_private')} bare />
          </View>
        </View>
        <FormRow icon="globe" label={t('reg.language')} onPress={() => setSheet('language')}>
          <Chosen text={languageName} />
        </FormRow>
        <FormRow icon="venus-and-mars" label={t('reg.gender')} required style={s.genderRow}>
          <View style={s.genders}>
            {GENDERS.map(([id, icon]) => {
              const on = form.gender === id;
              return (
                <Pressy
                  key={id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  onPress={() => set('gender')(id)}
                  scaleTo={0.92}
                  style={[s.gender, on && s.genderOn]}
                >
                  {on && <GoldFill />}
                  <Icon name={icon} size={18} color={on ? colors.onAccent : colors.muted} />
                  <Txt style={s.genderText} color={on ? colors.onAccent : colors.muted}>
                    {t(`gender.${id}`)}
                  </Txt>
                </Pressy>
              );
            })}
          </View>
        </FormRow>

        <View style={s.fanTitle}>
          <Icon name="star" size={17} color={colors.accent} />
          <Txt kind="label" color={colors.cream} style={s.flex}>
            {t('reg.fanOf')}
            <Star />
          </Txt>
          <MiniSwitch
            label={t('switch.field')}
            options={[['movies', t('home.movies')], ['cricket', t('home.cricket')]]}
            value={field}
            onChange={setField}
          />
        </View>
        <StarStrip field={field} value={form.fan_of_celebrity_id} onChange={set('fan_of_celebrity_id')} />

        <FormRow badge={<Instagram />} label={t('reg.instagram')}>
          <RowInput value={form.instagram} onChangeText={set('instagram')} autoCapitalize="none" autoCorrect={false} placeholder="name" accessibilityLabel={t('reg.instagram')} />
        </FormRow>
        <FormRow badge={<YouTube />} label={t('reg.youtube')}>
          <RowInput value={form.youtube} onChangeText={set('youtube')} autoCapitalize="none" autoCorrect={false} placeholder="@channel" accessibilityLabel={t('reg.youtube')} />
        </FormRow>
        <FormRow
          icon="bell"
          label={t('reg.jobsShort')}
          onPress={() => (jobsOpen ? setSheet('jobs') : Alert.alert(t('reg.planOnly'), t('reg.jobsLocked')))}
        >
          {/* Always optional (asked for on 26 Dec 2026). */}
          {jobsOpen ? (
            <Chosen
              placeholder={t('common.optional')}
              text={
                jobNames.length > 1
                  ? t('reg.chosen', { first: jobNames[0], n: jobNames.length - 1 })
                  : jobNames[0]
              }
            />
          ) : (
            <View style={s.chosen}>
              <Txt color={colors.muted} style={s.flex} numberOfLines={1}>
                {t('common.optional')}
              </Txt>
              <Icon name="crown" size={14} color={colors.accent} />
              <Txt kind="small" color={colors.accent}>
                {t('reg.planOnly')}
              </Txt>
              <Icon name="lock" size={16} color={colors.muted} />
            </View>
          )}
        </FormRow>
        {register ? (
          <FormRow icon="gift" label={t('reg.referral')}>
            <RowInput
              value={form.referral_code}
              onChangeText={v => set('referral_code')(v.toUpperCase())}
              autoCapitalize="characters"
              maxLength={20}
              placeholder={t('common.optional')}
              accessibilityLabel={t('reg.referral')}
            />
          </FormRow>
        ) : (
          <FormRow icon="pencil" label={t('profile.bio')}>
            <RowInput value={form.bio} onChangeText={set('bio')} maxLength={300} multiline accessibilityLabel={t('profile.bio')} />
          </FormRow>
        )}

        {register && plans?.enabled && plans.items.length > 0 && (
          <View style={s.plans}>
            <View style={s.planTitle}>
              <Icon name="crown" size={18} color={colors.accent} />
              <Txt kind="label" color={colors.cream}>
                {t('reg.plan')}
              </Txt>
            </View>
            <View style={s.planRow}>
              {[{ id: '', name: t('reg.planFree'), price: 0 }, ...plans.items].map((plan, i) => {
                const on = (form.plan_id ?? '') === plan.id;
                return (
                  <Pressy
                    key={plan.id || 'free'}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => set('plan_id')(plan.id)}
                    scaleTo={0.95}
                    style={[s.plan, on && s.planOn]}
                  >
                    {i === 1 && (
                      <View style={s.recommended}>
                        <Txt style={s.recommendedText} color={colors.onAccent}>
                          {t('reg.recommended')}
                        </Txt>
                      </View>
                    )}
                    <Txt kind="label" color={on ? colors.accent : colors.cream} numberOfLines={1}>
                      {plan.id ? pick(plan, 'name') : plan.name}
                    </Txt>
                    <Txt style={s.planPrice} color={colors.cream}>
                      {plan.id ? t('reg.perMonth', { price: money(plan.price) }) : money(0)}
                    </Txt>
                    {!plan.id && (
                      <Txt style={s.planNote} color={colors.muted}>
                        {t('reg.limited')}
                      </Txt>
                    )}
                  </Pressy>
                );
              })}
            </View>
            {form.plan_id ? (
              <Txt kind="small" color={colors.muted}>
                {t('reg.planNext')}
              </Txt>
            ) : null}
          </View>
        )}
        {(save.error || (send.error && sheet !== 'code')) && <Notice bad>{errorText(save.error ?? send.error)}</Notice>}
        <Button
          title={register ? t('reg.register') : t('common.save')}
          icon={register ? 'user-plus' : 'check'}
          busy={save.isPending || (send.isPending && sheet !== 'code')}
          onPress={submit}
          style={s.submit}
        />
        {register && (
          <Txt kind="small" color={colors.muted} style={s.agree}>
            {t('reg.agree')}{' '}
            <Txt kind="small" color={colors.accent} accessibilityRole="link" onPress={() => navigation.navigate('Legal', { slug: 'terms' })}>
              {t('reg.terms')}
            </Txt>{' '}
            {t('reg.and')}{' '}
            <Txt kind="small" color={colors.accent} accessibilityRole="link" onPress={() => navigation.navigate('Legal', { slug: 'privacy' })}>
              {t('legal.privacy')}
            </Txt>
            {t('reg.agreeEnd')}
          </Txt>
        )}
        {guest && !verified && (
          <Txt kind="small" color={colors.ink} style={s.agree}>
            {t('login.have')}{' '}
            <Txt kind="small" color={colors.accent} style={s.strong} accessibilityRole="button" onPress={() => navigation.replace('Login')}>
              {t('login.signInInstead')}
            </Txt>
          </Txt>
        )}
      </ScrollView>

      {sheet === 'designation' && (
        <ChoiceSheet
          title={t('reg.designation')}
          options={designationOptions}
          value={designationId}
          onChange={set('designation_id')}
          onClose={() => setSheet(null)}
          onLocked={lockedHint}
        />
      )}
      {sheet === 'language' && (
        <ChoiceSheet
          title={t('reg.language')}
          options={languages.map(l => ({ id: l.code, name: l.native_name }))}
          value={language}
          onChange={setLanguage}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'code' && (
        <CodeSheet
          phone={phone}
          code={code}
          onChange={setCode}
          wait={wait}
          verifying={verify.isPending}
          sending={send.isPending}
          error={verify.error ?? send.error}
          onVerify={() => verify.mutate()}
          onResend={sendCode}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'jobs' && (
        <ChoiceSheet
          title={t('reg.jobs')}
          options={named(categories)}
          value={form.job_category_ids}
          onChange={set('job_category_ids')}
          onClose={() => setSheet(null)}
        />
      )}
    </KeyboardAvoidingView>
  );
}

export const OnboardingScreen = () => <ProfileForm mode="register" />;
/** Create Account: the whole form first, then the code. */
export const RegisterScreen = () => <ProfileForm mode="register" guest />;
export const EditProfileScreen = () => <ProfileForm mode="edit" />;

const s = StyleSheet.create({
  flex: { flex: 1 },
  strong: { fontWeight: '700' },
  page: { flex: 1, backgroundColor: colors.page },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, paddingBottom: 6 },
  headerTitle: { flex: 1, textAlign: 'center', fontWeight: '700', fontSize: 20, lineHeight: 28 },
  tagline: { width: 112, textAlign: 'center', fontSize: 14, lineHeight: 17, transform: [{ rotate: '-8deg' }], marginRight: 6 },
  content: { paddingHorizontal: 14, paddingTop: 6, gap: 8 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  photo: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2.5,
    borderColor: colors.accent,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    boxShadow: glow.soft,
  },
  photoImage: { width: '100%', height: '100%' },
  photoEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  photoBusy: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.shade },
  photoSide: { flex: 1, gap: 8 },
  photoBadge: {
    position: 'absolute', right: 2, bottom: 2, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  place: { marginTop: -4, paddingHorizontal: 4 },
  photoButtons: { flexDirection: 'row', gap: 8 },
  photoButton: {
    flex: 1,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  rowBad: { borderColor: colors.bad },
  required: { color: colors.bad },
  rowIcon: { width: 26, alignItems: 'center' },
  rowLabel: { width: 104 },
  rowHint: { fontSize: 11, lineHeight: 14 },
  rowValue: { flex: 1, minHeight: 46, justifyContent: 'center' },
  rowInput: { color: colors.cream, fontSize: 15, paddingVertical: 8, minHeight: 44 },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  genderRow: { paddingVertical: 6 },
  genders: { flexDirection: 'row', gap: 6 },
  gender: {
    flex: 1,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.raised,
  },
  genderOn: { borderColor: colors.accentLight, backgroundColor: colors.accent, boxShadow: glow.soft },
  genderText: { fontSize: 11, lineHeight: 14, fontWeight: '700' },
  fanTitle: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  stars: { flexDirection: 'row', alignItems: 'center' },
  starList: { gap: 10, paddingVertical: 4, paddingRight: 8 },
  star: { width: 70, alignItems: 'center', gap: 4 },
  starRing: { padding: 2, borderRadius: 34, borderWidth: 2, borderColor: colors.border },
  starOn: { borderColor: colors.accent, boxShadow: glow.strong },
  starCheck: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  starName: { fontSize: 11, lineHeight: 14, textAlign: 'center' },
  more: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginLeft: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.border,
  },
  instagram: {
    width: 22,
    height: 22,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D62976',
  },
  youtube: {
    width: 24,
    height: 17,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF0000',
  },
  plans: { gap: 8, marginTop: 6 },
  planTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  planRow: { flexDirection: 'row', gap: 8 },
  plan: {
    flex: 1,
    minHeight: 84,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    padding: 8,
    paddingTop: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  planOn: { borderWidth: 2, borderColor: colors.accent, boxShadow: glow.soft },
  planPrice: { fontSize: 16, lineHeight: 21, fontWeight: '800' },
  planNote: { fontSize: 11, lineHeight: 14 },
  recommended: { position: 'absolute', top: -9, paddingHorizontal: 8, borderRadius: 8, backgroundColor: colors.accent },
  recommendedText: { fontSize: 10, lineHeight: 16, fontWeight: '800' },
  submit: { marginTop: 10, minHeight: 56, borderRadius: 16 },
  agree: { textAlign: 'center' },
  mini: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  miniLabel: { fontSize: 11, lineHeight: 14 },
  miniInput: { color: colors.cream, fontSize: 16, paddingVertical: 2, paddingHorizontal: 0, minHeight: 28 },
  miniValue: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 28 },
  switches: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  switchCell: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 10, paddingRight: 4, minHeight: 52 },
  switchLine: { width: 1, alignSelf: 'stretch', backgroundColor: colors.border },
});
