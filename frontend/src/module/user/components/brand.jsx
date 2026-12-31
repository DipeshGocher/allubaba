import facebookIcon from '@app/assets/brands/facebook.png'
import instagramIcon from '@app/assets/brands/instagram.png'
import logoPicture from '@app/assets/brands/logo.png'
import youtubeIcon from '@app/assets/brands/youtube.png'
import { useApp } from '../context/appContext'
import { Icon, Press, Spinner, Txt } from './ui'

// The black and gold look from the client's designs. Matches mobile/src/components/brand.js.

/**
 * ALLU above BABA in tall gold capitals (docs/brand, the client's request of 16 Dec 2026). When an admin uploads a logo
 * (Banners, "App logo"), that picture is shown instead.
 */
export function Logo({ size = 40, tagline }) {
  const { banners } = useApp()
  const custom = banners.find((b) => b.placement === 'logo' && b.image_url)
  if (custom) return <img className="logo-image" src={custom.image_url} alt="Allu Baba" style={{ width: size * 3.4, height: size * (tagline ? 2.6 : 2.2) }} />
  return (
    <div className="logo" role="img" aria-label="Allu Baba">
      <img src={logoPicture} alt="" className="logo-picture" style={{ width: size * 2.7 }} />
      {tagline ? <span className="script logo-tagline" style={{ fontSize: Math.max(10, size * 0.3) }}>{tagline}</span> : null}
    </div>
  )
}

/** The official YouTube, Instagram and Facebook app icons, for links to those apps. Matches BrandIcon in the app. */
const BRAND_ICONS = { youtube: youtubeIcon, instagram: instagramIcon, facebook: facebookIcon }
export const BrandIcon = ({ name, size = 28, round }) => (
  <img src={BRAND_ICONS[name]} alt="" width={size} height={size} className="brand-icon" style={{ borderRadius: round ? size / 2 : size * 0.23 }} />
)

/** Gold script for short lines such as "Be a part of Allu Baba!". */
export const Script = ({ children, size = 20, className = '' }) => (
  <span className={`script ${className}`} style={{ fontSize: size, lineHeight: `${size * 1.3}px` }}>{children}</span>
)

/** The tick: blue for verified fans, green for super admins, white (off) for a profile that isn't verified yet (the client's sheet of 26 Dec 2026). */
export const Verified = ({ size = 16, label, off, superAdmin }) => (
  <span className={superAdmin ? 'seal seal-super' : off ? 'seal seal-off' : 'seal'} role="img" aria-label={label} style={{ width: size, height: size }}>
    <Icon name="check" size={size * 0.68} />
  </span>
)

/** The tick next to someone's name. Shows nothing for a fan who isn't verified, except where always is set. */
export function PersonTick({ person, size, always }) {
  const { t } = useApp()
  if (person?.super_admin) return <Verified superAdmin size={size} label={t('post.superAdmin')} />
  if (person?.verified) return <Verified size={size} label={t('post.verified')} />
  return always ? <Verified off size={size} label={t('me.notVerified')} /> : null
}

/** A small rounded button, such as Follow, Join or Following. on fills it with gold. */
export function Pill({ title, icon, on, busy, label, small, className = '', ...props }) {
  return (
    <Press {...props} disabled={busy} aria-busy={busy || undefined} label={label} className={`pill-button${on ? ' pill-on' : ''} ${className}`}>
      {busy ? <Spinner /> : (
        <>
          {icon && <Icon name={icon} size={14} />}
          <Txt kind="small" lines={1} className={`pill-text${small ? ' pill-small' : ''}`}>{title}</Txt>
        </>
      )}
    </Press>
  )
}

/** A dark card with a thin gold edge and a soft gold glow. */
export const GoldCard = ({ className = '', children, ...props }) => <div {...props} className={`gold-card ${className}`}>{children}</div>
