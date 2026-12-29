import { useState } from 'react'
import { Press, Txt } from './ui'

function SiteLogo({ item }) {
  const [failed, setFailed] = useState(false)
  if (!item.logo_url || failed) return <span className="site-logo"><span className="site-letter">{item.name.charAt(0)}</span></span>
  return <span className="site-logo"><img src={item.logo_url} alt="" loading="lazy" onError={() => setFailed(true)} /></span>
}

/**
 * Film news websites, two to a row, with the logo filling the card (the client's testing sheet, 29 Dec 2026).
 * items: [{ id, name, logo_url, url }]. Matches LogoGrid.js in the app.
 */
export default function LogoGrid({ items }) {
  return (
    <div className="site-cells">
      {items.map((item) => (
        <Press key={item.id} href={item.url} className="site-card">
          <SiteLogo item={item} />
          <Txt className="site-name" color="cream" lines={1}>{item.name}</Txt>
        </Press>
      ))}
    </div>
  )
}
