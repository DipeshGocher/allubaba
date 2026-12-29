import femaleAvatar from '@app/assets/avatars/female.png'
import maleAvatar from '@app/assets/avatars/male.png'
import { Alert } from '@app/lib/alert'
import { isMobile, phoneDigits } from '@app/lib/phone'
import { Fragment, useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { api, verifyOtp } from '../api/client'
import { BrandIcon, Script } from '../components/brand'
import { CodeField } from '../components/shared'
import { MiniSwitch, Avatar, Button, Icon, IconButton, Notice, Press, Spinner, Toggle, Txt } from '../components/ui'
import { useApp } from '../context/appContext'
import { useAction, useCountdown, useErrorText, useFormat, useGet, useGoBack } from '../hooks'
import { handleOf, safeNext, shrinkPhoto, socialUrl } from '../utils'

// The registration form the client sent on 2 Dec 2026. Editing a profile uses the same form.
// Matches mobile/src/screens/ProfileForm.js, so change both together.

const GENDERS = [['male', 'mars'], ['female', 'venus'], ['other', 'user-round']]

/** Marks a field that must be filled in. */
const Star = () => <span className="form-required" aria-hidden="true"> *</span>

/** One line of the form: an icon, a label, and the value on the right. */
/** required adds a star to the label. problem says what is still missing, and turns the row red. */
function FormRow({ icon, badge, label, required, problem, children, onClick, className = '' }) {
  const classes = `form-row${problem ? ' form-row-bad' : ''} ${className}`
  const inner = (
    <>
      <span className="form-icon">{badge ?? <Icon name={icon} size={19} color="accent" />}</span>
      <span className="form-label">
        <Txt kind="small" lines={2}>{label}{required && <Star />}</Txt>
        {problem ? <Txt className="form-hint" color="bad" lines={3} role="alert">{problem}</Txt> : null}
      </span>
      <span className="form-value">{children}</span>
    </>
  )
  return onClick
    ? <Press onClick={onClick} label={label} className={classes}>{inner}</Press>
    : <div className={classes}>{inner}</div>
}

const RowInput = ({ onChange, ...props }) => <input className="form-input" onChange={(e) => onChange(e.target.value)} {...props} />

const Chosen = ({ text, placeholder }) => (
  <span className="chosen"><Txt color={text ? 'cream' : 'muted'} lines={1} className="flex">{text || placeholder}</Txt><Icon name="chevron-down" size={18} color="accent" /></span>
)

/** A list that rises from the bottom, for one choice or several. Locked options lead to the membership plans. */
function ChoiceSheet({ title, options, value, onChange, onClose, onLocked }) {
  const { t } = useApp()
  const many = Array.isArray(value)
  useEffect(() => {
    const close = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [onClose])
  return (
    <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="sheet-shade" aria-label={t('common.close')} onClick={onClose} />
      <div className="sheet">
        <span className="sheet-handle" />
        <div className="sheet-head">
          <Txt kind="heading" as="h2" className="flex">{title}</Txt>
          <IconButton icon="x" size={20} color="muted" label={t('common.close')} onClick={onClose} className="sheet-close" />
        </div>
        <div className="sheet-list">
          {options.map((option, index) => {
            const on = many ? value.includes(option.id) : value === option.id
            // Options can come in sections, such as the designations for Free, Premium and Super Premium members.
            const section = option.section && option.section !== options[index - 1]?.section ? option.section : null
            const press = () => {
              if (option.locked) return onLocked()
              if (!many) { onChange(option.id); return onClose() }
              return onChange(on ? value.filter((v) => v !== option.id) : [...value, option.id])
            }
            return (
              <Fragment key={option.id}>
                {section && <Txt kind="small" color="accent" className="sheet-section">{section}</Txt>}
                <Press role={many ? 'checkbox' : 'radio'} aria-checked={on} onClick={press} className={`option${on ? ' option-on' : ''}${option.locked ? ' option-locked' : ''}`}>
                  <Txt color={option.locked ? 'muted' : 'cream'} className="flex">{option.name}</Txt>
                  {option.locked
                    ? <span className="plan-only"><Icon name="crown" size={13} color="accent" /><Txt className="plan-only-text" color="accent">{option.lockedText ?? t('reg.planOnly')}</Txt></span>
                    : <span className={many ? 'option-mark option-mark-many' : 'option-mark'}>{on && <Icon name="check" size={14} color="onAccent" />}</span>}
                </Press>
              </Fragment>
            )
          })}
        </div>
        {many && <Button title={t('common.save')} onClick={onClose} />}
      </div>
    </div>
  )
}

/** Round photos of the stars with an official fan club, movie stars or cricketers. The chosen one glows. */
// Without a photo, the avatar follows the gender (the client's testing sheet, 19 Dec 2026).
const AVATARS = { male: maleAvatar, female: femaleAvatar }

function StarStrip({ value, onChange, field }) {
  const { t, pick } = useApp()
  const stars = useGet(`/celebrities?fan_club=true&field=${field}&limit=50`).data?.items ?? []
  const list = useRef(null)
  return (
    <div className="form-stars">
      <div className="form-star-list" ref={list} role="radiogroup" aria-label={t('reg.fanOf')}>
        {stars.map((star) => {
          const on = value === star.id
          return (
            <Press key={star.id} role="radio" aria-checked={on} onClick={() => onChange(star.id)} className="form-star">
              <span className={`form-star-ring${on ? ' form-star-on' : ''}`}>
                <Avatar person={{ display_name: pick(star, 'name'), avatar_url: star.photo_url }} size={58} />
                {on && <span className="form-star-check"><Icon name="check" size={12} color="onAccent" /></span>}
              </span>
              <Txt className="form-star-name" color={on ? 'accent' : 'ink'} lines={2}>{pick(star, 'name')}</Txt>
            </Press>
          )
        })}
      </div>
      <Press label={t('reg.moreStars')} onClick={() => list.current?.scrollBy({ left: 200, behavior: 'smooth' })} className="form-more">
        <Icon name="chevron-right" size={18} color="cream" />
      </Press>
    </div>
  )
}

const Instagram = () => <BrandIcon name="instagram" size={24} />
const YouTube = () => <BrandIcon name="youtube" size={24} />

/** A hidden file input. camera asks phones to open the front camera. */
function PhotoInput({ inputRef, camera, onFile }) {
  return (
    <input ref={inputRef} type="file" hidden accept="image/*" {...(camera && { capture: 'user' })}
      onChange={(e) => { const [file] = e.target.files; e.target.value = ''; if (file) onFile(file) }} />
  )
}

/** Asks for the code that was sent to a new member's phone. */
function CodeSheet({ phone, code, onChange, onVerify, onResend, onClose, wait, verifying, sending, error }) {
  const { t } = useApp()
  const errorText = useErrorText()
  return (
    <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label={t('reg.verifyTitle')} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <button type="button" className="sheet-shade" aria-label={t('common.close')} onClick={onClose} />
      <form className="sheet" onSubmit={(e) => { e.preventDefault(); if (code.length === 6) onVerify() }}>
        <span className="sheet-handle" />
        <div className="sheet-head">
          <Txt kind="heading" as="h2" className="flex">{t('reg.verifyTitle')}</Txt>
          <IconButton icon="x" size={20} color="muted" label={t('common.close')} onClick={onClose} className="sheet-close" />
        </div>
        <Txt kind="small" color="muted">{t('auth.sent', { phone })}</Txt>
        <CodeField value={code} onChange={onChange} autoFocus />
        {error && <Notice bad>{errorText(error)}</Notice>}
        <Button type="submit" title={t('reg.register')} busy={verifying} disabled={code.length !== 6} />
        <Button kind="secondary" title={wait > 0 ? t('auth.resendIn', { n: wait }) : t('auth.resend')} disabled={wait > 0} busy={sending} onClick={onResend} />
        <Button kind="secondary" title={t('auth.change')} onClick={onClose} />
      </form>
    </div>
  )
}

const PLAN_RANK = { regular: 1, super: 2 }

const NOBODY = {}

/** guest: a new visitor fills in the form first, and their number is checked with a code when they press Register. */
export function ProfileForm({ mode, guest = false, onRegistered }) {
  const register = mode === 'register'
  const { t, user: account, loadUser, language, setLanguage, languages, setUser, signOut, pick, settings } = useApp()
  const user = account ?? NOBODY
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const goBack = useGoBack()
  const errorText = useErrorText()
  const { money } = useFormat()
  const designations = useGet('/designations').data?.items ?? []
  const directors = useGet('/celebrities?profession=director&limit=50').data?.items ?? []
  const plans = useGet('/subscriptions/plans').data
  const categories = useGet('/jobs/categories').data?.items ?? []
  const named = (list, field = 'name') => list.map((item) => ({ id: item.id, name: pick(item, field) }))
  const ids = (list) => (list ?? []).map((item) => item.id)
  const subscribed = Boolean(user.subscription)
  // An admin can open job alerts to everyone in Platform settings.
  const jobsOpen = subscribed || settings.job_alerts_require_subscription === false
  const gallery = useRef(null)
  const [sheet, setSheet] = useState(null)
  // Whose biggest fan: a movie star or a cricketer (the client's testing sheet, 19 Dec 2026).
  const [field, setField] = useState(user.fan_of?.profession === 'cricketer' ? 'cricket' : 'movies')
  const [photo, setPhoto] = useState(user.avatar_url)
  const [form, setForm] = useState(() => ({
    display_name: register ? '' : user.display_name, username: register ? '' : user.username, designation_id: user.designation_id ?? '',
    city: user.city ?? '', pincode: user.pincode ?? '', address_line: user.address_line ?? '', area: user.area ?? '', state: user.state ?? '', show_city: user.show_city ?? true, is_private: user.is_private ?? false,
    gender: ['male', 'female', 'other'].includes(user.gender) ? user.gender : '', fan_of_celebrity_id: user.fan_of_celebrity_id ?? '',
    instagram: handleOf(user.instagram_url), youtube: handleOf(user.youtube_url), director_ids: ids(user.favourite_celebrities),
    movie_ids: ids(user.favourite_movies), genre_ids: ids(user.favourite_genres), job_category_ids: user.job_category_ids ?? [],
    interests: (user.interests ?? []).join(', '), bio: user.bio ?? '', referral_code: '', avatar_media_id: user.avatar_media_id ?? null,
  }))
  const set = (key) => (value) => setForm((current) => ({ ...current, [key]: value }))

  // A full pincode fills in the city and state, unless someone typed their own.
  const place = useGet(`/pincodes/${form.pincode}`, { enabled: /^[1-9]\d{5}$/.test(form.pincode), retry: false, staleTime: Infinity })
  const filled = useRef({ city: '', state: '' })
  const found = place.data
  useEffect(() => {
    if (!found) return
    const before = filled.current
    filled.current = { city: found.city, state: found.state }
    setForm((current) => ({
      ...current,
      city: !current.city || current.city === before.city ? found.city : current.city,
      state: !current.state || current.state === before.state ? found.state : current.state,
    }))
  }, [found])

  // New members get the pincode of where they are, once the browser allows it. There is no button: without permission,
  // or when they have typed one already, nothing changes (the client's testing sheet). Matches the app.
  const [located, setLocated] = useState({ finding: false, pincode: '' })
  const askLocation = register && !user.pincode
  useEffect(() => {
    if (!askLocation || !navigator.geolocation) return undefined
    let gone = false
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      if (gone) return
      setLocated({ finding: true, pincode: '' })
      const here = await api.post('/pincodes/nearest', { lat: coords.latitude, lng: coords.longitude }).catch(() => null)
      if (gone) return
      setLocated({ finding: false, pincode: here?.pincode ?? '' })
      if (here) setForm((current) => (current.pincode ? current : { ...current, pincode: here.pincode }))
    }, () => {}, { timeout: 15_000, maximumAge: 60_000 })
    return () => { gone = true }
  }, [askLocation])

  const designationId = form.designation_id

  const uploadPhoto = async (file) => {
    const media = await api.upload(await shrinkPhoto(file, 1024), 'avatar')
    set('avatar_media_id')(media.id)
    return media
  }
  const upload = useAction(uploadPhoto, { onSuccess: (media) => setPhoto(media.url) })
  // Guests can't upload yet, so their photo waits here until their number is checked.
  const waitingPhoto = useRef(null)
  const choosePhoto = (file) => {
    if (!guest) return upload.mutate(file)
    waitingPhoto.current = file
    set('avatar_media_id')(null)
    return setPhoto(URL.createObjectURL(file))
  }
  const directorIds = ids(directors)
  const save = useAction(async () => {
    let avatar = form.avatar_media_id
    if (guest) {
      // The number may belong to someone who already registered. Their profile stays as it is.
      const me = await api.get('/users/me')
      if (me.onboarded_at) return { existing: true }
      if (waitingPhoto.current && !avatar) avatar = (await uploadPhoto(waitingPhoto.current)).id
    }
    // Stars followed elsewhere stay favourites. Only the directors shown here change.
    const others = ids(user.favourite_celebrities).filter((id) => !directorIds.includes(id))
    const body = {
      display_name: form.display_name, username: form.username, designation_id: designationId || null, city: form.city,
      pincode: form.pincode, address_line: form.address_line, area: form.area, state: form.state,
      show_city: form.show_city, is_private: form.is_private, preferred_language: language, gender: form.gender,
      fan_of_celebrity_id: form.fan_of_celebrity_id, instagram_url: socialUrl(form.instagram, 'instagram'), youtube_url: socialUrl(form.youtube, 'youtube'),
      celebrity_ids: [...others, ...form.director_ids.filter((id) => directorIds.includes(id))], movie_ids: form.movie_ids, genre_ids: form.genre_ids,
      job_category_ids: form.job_category_ids, interests: form.interests.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 15),
      avatar_media_id: avatar,
    }
    if (!register) return api.patch('/users/me', { ...body, bio: form.bio })
    const code = form.referral_code.trim()
    return api.post('/users/me/onboarding', { ...body, accept_terms: true, ...(code && { referral_code: code }) })
  }, {
    quiet: true, refresh: ['/profiles', '/posts'],
    onSuccess: (updated) => {
      if (guest) {
        unfinished.current = false
        if (updated.existing) Alert.alert(t('reg.haveAccount'))
        return onRegistered(Boolean(form.plan_id) && !updated.existing)
      }
      setUser(updated)
      if (!register) goBack()
      // A paid plan chosen while signing up opens the membership plans.
      else if (form.plan_id) navigate('/membership')
      return undefined
    },
  })

  // Checking a guest's number. Once it is checked they are signed in, even if saving the form has to be tried again.
  const [phone, setPhone] = useState('')
  const [verified, setVerified] = useState(false)
  const [challenge, setChallenge] = useState(null)
  const [code, setCode] = useState('')
  const [wait, setWait] = useCountdown()
  const unfinished = useRef(false)
  const send = useAction(() => api.post('/auth/otp/request', { phone }), {
    quiet: true,
    onSuccess: (result) => { setChallenge({ ...result, phone }); setCode(''); setWait(result.resendIn); verify.reset(); setSheet('code') },
  })
  const sendCode = () => send.mutate(undefined, { onError: (e) => e.details?.retryAfter && setWait(e.details.retryAfter) })
  const verify = useAction(() => verifyOtp(challenge.challengeId, code), {
    quiet: true,
    onSuccess: () => { unfinished.current = true; setVerified(true); setSheet(null); save.mutate() },
  })
  // Leaving the page after the number was checked: the website then shows them as signed in, and asks for their profile.
  useEffect(() => () => { if (unfinished.current) loadUser().catch(() => {}) }, [loadUser])

  const leave = useAction(() => signOut())
  // New members choose a designation and give their pincode, which is their address. Members from before can leave them empty.
  const username = form.username.trim()
  const complete = form.display_name.trim().length >= 2 && username.length >= 3 && (!register || designationId) && form.gender && form.fan_of_celebrity_id
  const pincodeOk = /^[1-9]\d{5}$/.test(form.pincode) || (!register && !form.pincode)
  const pincodeUnknown = place.error?.status === 404
  // After the first try, the rows that still need something say so.
  const [tried, setTried] = useState(false)
  const problems = {
    username: tried && username.length < 3 && t(username ? 'reg.displayNameShort' : 'reg.required'),
    designation: tried && register && !designationId && t('reg.required'),
    pincode: pincodeUnknown ? t('reg.pincodeUnknown') : tried && !pincodeOk && t(form.pincode ? 'reg.pincodeHint' : 'reg.required'),
  }
  const submit = () => {
    setTried(true)
    if (!complete) Alert.alert(t('reg.missing'))
    else if (!pincodeOk) Alert.alert(t('reg.missingPincode'))
    else if (register && pincodeUnknown) Alert.alert(t('reg.pincodeUnknown'))
    else if (guest && !verified) {
      if (!isMobile(phone)) Alert.alert(t('login.badPhone'))
      // The code they already have still works.
      else if (challenge?.phone === phone && wait > 0) setSheet('code')
      else sendCode()
    } else save.mutate()
  }

  // The terms open beside a guest's form, so what they typed is kept.
  const newTab = guest ? { target: '_blank' } : {}
  const designation = designations.find((d) => d.id === designationId)
  // Free titles are for everyone, Premium ones need a plan and Super Premium ones the Super plan.
  const myRank = PLAN_RANK[user.subscription?.key] ?? (subscribed ? 1 : 0)
  const designationOptions = designations.map((d) => {
    const needs = d.plan ?? (d.subscribers_only ? 'regular' : null)
    return {
      id: d.id, name: pick(d, 'name'), section: t(needs === 'super' ? 'reg.tierSuper' : needs ? 'reg.tierPremium' : 'reg.tierFree'),
      locked: Boolean(needs) && myRank < PLAN_RANK[needs] && d.id !== user.designation_id, lockedText: t(needs === 'super' ? 'reg.superOnly' : 'reg.planOnly'),
    }
  })
  const languageName = languages.find((l) => l.code === language)?.native_name
  const jobNames = named(categories).filter((c) => form.job_category_ids.includes(c.id)).map((c) => c.name)
  // Plans can only be bought after signing up.
  const lockedHint = () => Alert.alert(t('reg.planOnly'), t('reg.planOnlyHint'), [
    { text: t('common.close'), style: 'cancel' },
    ...(register ? [] : [{ text: t('membership.see'), onPress: () => navigate('/membership') }]),
  ])

  return (
    <div className="profile-form">
      {register && !guest && (
        <div className="form-header">
          <IconButton icon="chevron-left" size={26} color="cream" label={t('settings.signOut')} onClick={() => leave.mutate()} />
          <h1 className="form-title txt txt-label">{t('reg.title')}</h1>
          <Script size={15} className="form-tagline">{t('reg.tagline')}</Script>
        </div>
      )}
      <div className="form-content">
        <div className="photo-row">
          <Press label={t('reg.choosePhoto')} onClick={() => gallery.current.click()} className="form-photo">
            {photo ? <img src={photo} alt="" /> : AVATARS[form.gender] ? (
              <span className="form-photo-avatar"><img src={AVATARS[form.gender]} alt="" /><span className="form-photo-badge"><Icon name="camera" size={14} color="onAccent" /></span></span>
            ) : (
              <span className="form-photo-empty"><Icon name="camera" size={30} color="cream" /><Txt kind="small" color="cream">{t('reg.choosePhoto')}</Txt></span>
            )}
            {upload.isPending && <span className="form-photo-busy"><Spinner /></span>}
          </Press>
          {/* Name and phone sit next to the photo, so the space beside it is used. */}
          <div className="photo-side">
            <label className="mini-field">
              <Txt className="mini-label" color="muted" as="span">{t('reg.name')}<Star /></Txt>
              <input className="mini-input" value={form.display_name} onChange={(e) => set('display_name')(e.target.value)} maxLength={60} autoComplete="name" placeholder={t('reg.namePlaceholder')} />
            </label>
            {guest && !verified ? (
              <label className="mini-field">
                <Txt className="mini-label" color="muted" as="span">{t('reg.phone')} (+91)<Star /></Txt>
                <input className="mini-input" value={phone} onChange={(e) => setPhone(phoneDigits(e.target.value))} type="tel" inputMode="numeric" autoComplete="tel-national"
                  placeholder={t('login.placeholder')} aria-required aria-invalid={tried && !isMobile(phone)} />
                {(tried || phone.length === 10) && !isMobile(phone) ? <Txt className="form-hint" color="bad" as="span" role="alert">{t('login.badPhone')}</Txt> : null}
              </label>
            ) : <div className="mini-field">
              <Txt className="mini-label" color="muted" as="span">{t('reg.phone')}</Txt>
              <span className="mini-value"><Txt color="cream" className="flex" lines={1}>{guest ? phone : user.phone?.replace(/^\+91/, '')}</Txt><span role="img" aria-label={t('reg.verified')}><Icon name="circle-check" size={18} color="good" /></span></span>
            </div>}
          </div>
          <PhotoInput inputRef={gallery} onFile={choosePhoto} />
        </div>
        <FormRow icon="star" label={t('reg.displayName')} required problem={problems.username}>
          <RowInput value={form.username} onChange={(v) => set('username')(v.replace(/\s/g, ''))} maxLength={30} autoCapitalize="none" autoCorrect="off"
            spellCheck={false} placeholder={t('reg.displayNameHint')} aria-label={t('reg.displayName')} aria-required aria-invalid={Boolean(problems.username)} />
        </FormRow>
        <FormRow icon="briefcase-business" label={t('reg.designation')} required={register} problem={problems.designation} onClick={() => setSheet('designation')}>
          <Chosen text={designation ? pick(designation, 'name') : t('reg.choose')} />
        </FormRow>
        {/* The default address (the client's request of 16 Dec 2026). The pincode comes first, because it fills in the rest. */}
        <div className="fan-title"><Icon name="house" size={17} color="accent" /><Txt kind="label" color="cream">{t('reg.address')}{register && <Star />}</Txt></div>
        <FormRow icon="map-pin" label={t('reg.pincode')} required={register} problem={problems.pincode}>
          <RowInput value={form.pincode} onChange={(v) => set('pincode')(v.replace(/\D/g, ''))} inputMode="numeric" maxLength={6} autoComplete="postal-code" placeholder={t('reg.pincodeHint')} aria-label={t('reg.pincode')} aria-required={register} aria-invalid={Boolean(problems.pincode)} />
        </FormRow>
        {/* Only the pincode: the city and state come from it (the client's testing sheet, 19 Dec 2026). */}
        {form.city ? <Txt kind="small" color="cream" className="form-place">{[form.city, form.state].filter(Boolean).join(', ')}</Txt> : null}
        {located.finding && !form.pincode ? <Txt kind="small" color="muted" className="form-place">{t('reg.pincodeFinding')}</Txt> : null}
        {located.pincode && form.pincode === located.pincode ? <Txt kind="small" color="muted" className="form-place">{t('reg.pincodeFound')}</Txt> : null}
        <Txt kind="small" color="muted">{t('reg.addressNote')}</Txt>
        {/* Two small switches side by side instead of two tall rows. */}
        <div className="form-switches">
          <div className="form-switch"><Icon name="map-pin" size={17} color="accent" /><Txt kind="small" className="flex" lines={2}>{t('reg.showCity')}</Txt><Toggle bare label={t('reg.showCity')} value={form.show_city} onChange={set('show_city')} /></div>
          <span className="form-switch-line" />
          <div className="form-switch"><Icon name="lock" size={17} color="accent" /><Txt kind="small" className="flex" lines={2}>{t('reg.private')}</Txt><Toggle bare label={t('reg.private')} value={form.is_private} onChange={set('is_private')} /></div>
        </div>
        <FormRow icon="globe" label={t('reg.language')} onClick={() => setSheet('language')}>
          <Chosen text={languageName} />
        </FormRow>
        <FormRow icon="venus-and-mars" label={t('reg.gender')} required className="form-row-gender">
          <span className="genders" role="radiogroup" aria-label={t('reg.gender')}>
            {GENDERS.map(([id, icon]) => (
              <Press key={id} role="radio" aria-checked={form.gender === id} onClick={() => set('gender')(id)} className={`gender${form.gender === id ? ' gender-on' : ''}`}>
                <Icon name={icon} size={18} />
                <Txt className="gender-text">{t(`gender.${id}`)}</Txt>
              </Press>
            ))}
          </span>
        </FormRow>

        <div className="fan-title"><Icon name="star" size={17} color="accent" /><Txt kind="label" color="cream" className="flex">{t('reg.fanOf')}<Star /></Txt>
          <MiniSwitch label={t('switch.field')} options={[['movies', t('home.movies')], ['cricket', t('home.cricket')]]} value={field} onChange={setField} />
        </div>
        <StarStrip field={field} value={form.fan_of_celebrity_id} onChange={set('fan_of_celebrity_id')} />

        <FormRow badge={<Instagram />} label={t('reg.instagram')}>
          <RowInput value={form.instagram} onChange={set('instagram')} autoCapitalize="none" spellCheck={false} placeholder="name" aria-label={t('reg.instagram')} />
        </FormRow>
        <FormRow badge={<YouTube />} label={t('reg.youtube')}>
          <RowInput value={form.youtube} onChange={set('youtube')} autoCapitalize="none" spellCheck={false} placeholder="@channel" aria-label={t('reg.youtube')} />
        </FormRow>
        <FormRow icon="bell" label={t('reg.jobsShort')} onClick={() => (jobsOpen ? setSheet('jobs') : Alert.alert(t('reg.planOnly'), t('reg.jobsLocked')))}>
          {/* Always optional (asked for on 26 Dec 2026). */}
          {jobsOpen
            ? <Chosen placeholder={t('common.optional')} text={jobNames.length > 1 ? t('reg.chosen', { first: jobNames[0], n: jobNames.length - 1 }) : jobNames[0]} />
            : <span className="chosen"><Txt color="muted" className="flex" lines={1}>{t('common.optional')}</Txt><span className="plan-only"><Icon name="crown" size={13} color="accent" /><Txt className="plan-only-text" color="accent">{t('reg.planOnly')}</Txt></span><Icon name="lock" size={16} color="muted" /></span>}
        </FormRow>
        {register ? (
          <FormRow icon="gift" label={t('reg.referral')}>
            <RowInput value={form.referral_code} onChange={(v) => set('referral_code')(v.toUpperCase())} maxLength={20} placeholder={t('common.optional')} aria-label={t('reg.referral')} />
          </FormRow>
        ) : (
          <FormRow icon="pencil" label={t('profile.bio')}>
            <textarea className="form-input form-textarea" value={form.bio} onChange={(e) => set('bio')(e.target.value)} maxLength={300} aria-label={t('profile.bio')} />
          </FormRow>
        )}

        {register && plans?.enabled && plans.items.length > 0 && (
          <div className="reg-plans">
            <div className="reg-plan-title"><Icon name="crown" size={18} color="accent" /><Txt kind="label" color="cream">{t('reg.plan')}</Txt></div>
            <div className="reg-plan-row" role="radiogroup" aria-label={t('reg.plan')}>
              {[{ id: '', name: t('reg.planFree'), price: 0 }, ...plans.items].map((plan, i) => {
                const on = (form.plan_id ?? '') === plan.id
                return (
                  <Press key={plan.id || 'free'} role="radio" aria-checked={on} onClick={() => set('plan_id')(plan.id)} className={`reg-plan${on ? ' reg-plan-on' : ''}`}>
                    {i === 1 && <span className="reg-recommended">{t('reg.recommended')}</span>}
                    <Txt kind="label" color={on ? 'accent' : 'cream'} lines={1}>{plan.id ? pick(plan, 'name') : plan.name}</Txt>
                    <Txt className="reg-plan-price" color="cream">{plan.id ? t('reg.perMonth', { price: money(plan.price) }) : money(0)}</Txt>
                    {!plan.id && <Txt className="reg-plan-note" color="muted">{t('reg.limited')}</Txt>}
                  </Press>
                )
              })}
            </div>
            {form.plan_id ? <Txt kind="small" color="muted">{t('reg.planNext')}</Txt> : null}
          </div>
        )}
        {(save.error || (send.error && sheet !== 'code')) && <Notice bad>{errorText(save.error ?? send.error)}</Notice>}
        <Button title={register ? t('reg.register') : t('common.save')} icon={register ? 'user-plus' : 'check'} busy={save.isPending || (send.isPending && sheet !== 'code')}
          onClick={submit} className="form-submit" />
        {register && (
          <Txt kind="small" color="muted" className="centered">
            {t('reg.agree')}{' '}
            <Press to="/legal/terms" {...newTab} className="inline-link"><Txt kind="small" color="accent" as="span">{t('reg.terms')}</Txt></Press>{' '}
            {t('reg.and')}{' '}
            <Press to="/legal/privacy" {...newTab} className="inline-link"><Txt kind="small" color="accent" as="span">{t('legal.privacy')}</Txt></Press>
            {t('reg.agreeEnd')}
          </Txt>
        )}
        {guest && !verified && (
          <Txt kind="small" className="centered">
            {t('login.have')}{' '}
            <Press className="inline-link" onClick={() => navigate({ pathname: '/login', search: params.toString() }, { replace: true })}>
              <Txt kind="small" color="accent" as="span" className="bold">{t('login.signInInstead')}</Txt>
            </Press>
          </Txt>
        )}
      </div>

      {sheet === 'designation' && (
        <ChoiceSheet title={t('reg.designation')} options={designationOptions} value={designationId} onChange={set('designation_id')} onClose={() => setSheet(null)} onLocked={lockedHint} />
      )}
      {sheet === 'language' && (
        <ChoiceSheet title={t('reg.language')} options={languages.map((l) => ({ id: l.code, name: l.native_name }))} value={language} onChange={setLanguage} onClose={() => setSheet(null)} />
      )}
      {sheet === 'code' && (
        <CodeSheet phone={phone} code={code} onChange={setCode} wait={wait} verifying={verify.isPending} sending={send.isPending} error={verify.error ?? send.error}
          onVerify={() => verify.mutate()} onResend={sendCode} onClose={() => setSheet(null)} />
      )}
      {sheet === 'jobs' && (
        <ChoiceSheet title={t('reg.jobs')} options={named(categories)} value={form.job_category_ids} onChange={set('job_category_ids')} onClose={() => setSheet(null)} />
      )}
    </div>
  )
}

export const OnboardingPage = () => <ProfileForm mode="register" />
/** Create Account: the whole form first, then the code. Signed-in members go back to the page they came from. */
export function RegisterPage() {
  const { status, signedIn } = useApp()
  const [params] = useSearchParams()
  const [choosePlan, setChoosePlan] = useState(false)
  if (status === 'signed_in') return <Navigate to={choosePlan ? '/membership' : safeNext(params.get('next'))} replace />
  return <ProfileForm mode="register" guest onRegistered={(plan) => { setChoosePlan(plan); return signedIn() }} />
}
export const EditProfilePage = () => <ProfileForm mode="edit" />
