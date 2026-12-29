import logoPicture from '@app/assets/brands/logo.png'
import { useEffect, useState } from 'react'
import { getSignInPicture, myCredentials, passwordLogin, requestOtp, saveCredentials, verifyOtp } from '../api/client'
import { useAuth } from '../hooks'

// Sign-in with a user ID and password, or with a code by SMS. "Forgot password" checks the mobile number with a code,
// then sets the user ID and password. The first sign-in is the same, because nobody has a password until then.

/** The picture from Banners ("Admin sign-in page"), or the ALLU BABA logo in stage lights when there is none. */
function Brand() {
  const [picture, setPicture] = useState(null)
  useEffect(() => { getSignInPicture().then(setPicture, () => {}) }, [])
  return (
    <div className={picture ? 'login-brand has-picture' : 'login-brand'}>
      {picture ? <img src={picture} alt="" onError={() => setPicture(null)} /> : <img src={logoPicture} alt="ALLU BABA" className="login-logo" />}
      <p>Admin panel</p>
    </div>
  )
}

const Field = ({ id, label, hint, ...props }) => (
  <div className="field">
    <label htmlFor={id}>{label}</label>
    <input id={id} required aria-describedby={hint ? `${id}-hint` : undefined} {...props} />
    {hint && <p className="hint" id={`${id}-hint`}>{hint}</p>}
  </div>
)

export default function LoginPage() {
  const { loadUser } = useAuth()
  // password, phone, code or new (choosing the user ID and password)
  const [step, setStep] = useState('password')
  const [reset, setReset] = useState(false)
  const [form, setForm] = useState({ loginId: '', password: '', phone: '', code: '', repeat: '' })
  const [show, setShow] = useState(false)
  const [challenge, setChallenge] = useState(null)
  const [wait, setWait] = useState(0)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (key) => (e) => setForm((current) => ({ ...current, [key]: e.target.value }))

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  async function run(task) {
    setBusy(true)
    setError(null)
    try {
      await task()
    } catch (e) {
      setError(e.message)
      if (e.details?.retryAfter) setWait(e.details.retryAfter)
    } finally {
      setBusy(false)
    }
  }
  const goTo = (next, resetting = false) => {
    setStep(next)
    setReset(resetting)
    setError(null)
    setShow(false)
    setForm((current) => ({ ...current, password: '', repeat: '', code: '' }))
  }

  const signIn = async () => {
    await passwordLogin(form.loginId.trim(), form.password)
    await loadUser()
  }
  const send = async () => {
    const result = await requestOtp(form.phone)
    setChallenge(result)
    setForm((current) => ({ ...current, code: '' }))
    setWait(result.resendIn)
    setStep('code')
  }
  const verify = async () => {
    await verifyOtp(challenge.challengeId, form.code)
    if (!reset) return loadUser()
    const { login_id: loginId } = await myCredentials()
    setForm((current) => ({ ...current, loginId: loginId ?? '', password: '', repeat: '' }))
    setStep('new')
  }
  const save = async () => {
    if (form.password !== form.repeat) throw new Error('The two passwords are not the same.')
    await saveCredentials(form.loginId.trim(), form.password)
    await loadUser()
  }
  const submit = { password: signIn, phone: send, code: verify, new: save }[step]
  const passwordType = show ? 'text' : 'password'
  const showBox = <label className="check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show password</label>

  return (
    <main className="login">
      <Brand />
      <form className="login-form" onSubmit={(e) => { e.preventDefault(); run(submit) }}>
        {step === 'password' && (
          <>
            <h1>Admin sign in</h1>
            <p>Use your user ID and password.</p>
            <Field id="login-id" label="User ID" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus maxLength={100} value={form.loginId} onChange={set('loginId')} />
            <Field id="password" label="Password" type={passwordType} autoComplete="current-password" maxLength={100} value={form.password} onChange={set('password')} />
            {showBox}
            <button className="button primary wide" disabled={busy}>{busy ? 'Checking…' : 'Sign in'}</button>
            <div className="login-links">
              <button type="button" className="link" onClick={() => goTo('phone', true)}>First time, or forgot password?</button>
              <button type="button" className="link" onClick={() => goTo('phone')}>Sign in with a code by SMS</button>
            </div>
          </>
        )}
        {step === 'phone' && (
          <>
            <h1>{reset ? 'Set a new password' : 'Sign in with a code'}</h1>
            <p>{reset ? 'We’ll send a code by SMS to check it’s you. Then you choose your user ID and password.' : 'We’ll send you a code by SMS.'}</p>
            <Field id="phone" label="Mobile number" type="tel" autoComplete="tel" autoFocus value={form.phone} onChange={set('phone')} placeholder="98765 43210" />
            <button className="button primary wide" disabled={busy || wait > 0}>{busy ? 'Sending…' : wait > 0 ? `Try again in ${wait}s` : 'Send code'}</button>
            <div className="login-links"><button type="button" className="link" onClick={() => goTo('password')}>Back to user ID and password</button></div>
          </>
        )}
        {step === 'code' && (
          <>
            <h1>Enter the code</h1>
            <p>We sent a 6-digit code to {form.phone}.</p>
            <Field id="code" label="Code" className="code" inputMode="numeric" autoComplete="one-time-code" autoFocus pattern="\d{6}" maxLength={6}
              value={form.code} onChange={(e) => setForm((current) => ({ ...current, code: e.target.value.replace(/\D/g, '') }))} />
            <button className="button primary wide" disabled={busy || form.code.length !== 6}>{busy ? 'Checking…' : reset ? 'Continue' : 'Sign in'}</button>
            <div className="login-links">
              <button type="button" className="link" disabled={busy || wait > 0} onClick={() => run(send)}>{wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}</button>
              <button type="button" className="link" disabled={busy} onClick={() => goTo('phone', reset)}>Change number</button>
            </div>
          </>
        )}
        {step === 'new' && (
          <>
            <h1>Choose your user ID and password</h1>
            <p>You’ll use these to sign in from now on. Other devices signed in to this admin account will be signed out.</p>
            <Field id="login-id" label="User ID" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus={!form.loginId} minLength={4} maxLength={100} value={form.loginId} onChange={set('loginId')}
              hint="A name or an email address, at least 4 characters." />
            <Field id="new-password" label="New password" type={passwordType} autoComplete="new-password" minLength={6} maxLength={100} value={form.password} onChange={set('password')} hint="At least 6 characters. Symbols such as @ # _ are fine." />
            <Field id="repeat" label="New password again" type={passwordType} autoComplete="new-password" minLength={6} maxLength={100} value={form.repeat} onChange={set('repeat')} />
            {showBox}
            <button className="button primary wide" disabled={busy}>{busy ? 'Saving…' : 'Save and continue'}</button>
          </>
        )}
        {error && <p className="alert" role="alert">{error}</p>}
      </form>
    </main>
  )
}
