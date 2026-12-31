import { Bell, ChevronDown, ChevronRight, LogOut, Menu, Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { SECTIONS } from '../config/navigation'
import { useAuth, useGet, useToast } from '../hooks'
import { label, number } from '../utils/format'

const to = (path) => (path ? `/admin/${path}` : '/admin')

const QUEUE_ITEMS = {
  reports: ['Reports to review', 'reports'],
  content: ['Posts & comments to review', 'content'],
  appeals: ['Appeals to decide', 'appeals?status=open'],
  clubs: ['New clubs to approve', 'clubs?status=pending'],
  club_admin_requests: ['Club admin requests', 'club-admin-requests?status=pending'],
  jobs: ['Jobs to approve', 'jobs?status=pending'],
  news: ['News to review', 'news?status=pending_review'],
  payment_exceptions: ['Payments to check', 'payments?exceptions=true'],
  refunds: ['Refunds to handle', 'refunds'],
  referrals: ['Referrals to check', 'referrals?status=review'],
  redemptions: ['Rewards to send', 'redemptions?status=requested'],
  deletions: ['Account deletion requests', 'deletions?status=pending'],
  grievances: ['Grievances and takedowns', 'grievances'],
}

export default function AdminLayout() {
  const { user, can, signOut } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  const sections = SECTIONS.map((s) => ({ ...s, items: s.items.filter((i) => can(i.permission)) })).filter((s) => s.items.length)
  const current = pathname.split('/')[2] ?? ''
  const section = sections.find((s) => s.items.some((i) => i.path === current))
  const SIDEBAR_GROUPS = new Set(['Reports', 'Fan clubs', 'Settings'])
  const [openGroups, setOpenGroups] = useState(() => (section && SIDEBAR_GROUPS.has(section.title) ? { [section.title]: true } : {}))
  const toggleGroup = (title) => setOpenGroups((g) => ({ ...g, [title]: !g[title] }))

  const [queryText, setQueryText] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const searchRef = useRef(null)
  const notifRef = useRef(null)

  const dash = useGet('/admin/dashboard', { refetchInterval: 60_000 })
  const waiting = Object.entries(dash.data?.queues ?? {}).filter(([k, c]) => c > 0 && QUEUE_ITEMS[k]).sort((a, b) => b[1] - a[1])
  const totalWaiting = waiting.reduce((sum, [, c]) => sum + c, 0)

  const allPages = sections.flatMap((s) => s.items.map((i) => ({ ...i, group: s.title })))
  const trimmed = queryText.trim().toLowerCase()
  const matchedPages = trimmed
    ? allPages.filter((i) => i.label.toLowerCase().includes(trimmed) || i.group.toLowerCase().includes(trimmed) || i.path.toLowerCase().includes(trimmed)).slice(0, 6)
    : []
  const searchShortcuts = trimmed ? [
    can('users') && { key: 'users-q', label: `Search members for "${queryText.trim()}"`, path: `users?q=${encodeURIComponent(queryText.trim())}` },
    can('jobs') && { key: 'jobs-q', label: `Search film jobs for "${queryText.trim()}"`, path: `jobs?q=${encodeURIComponent(queryText.trim())}` },
    can('audit') && { key: 'audit-q', label: `Search audit log for "${queryText.trim()}"`, path: `audit-log?q=${encodeURIComponent(queryText.trim())}` },
  ].filter(Boolean) : []

  useEffect(() => {
    const onDown = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false)
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setSearchOpen(false)
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  const go = (path) => {
    setSearchOpen(false)
    setNotifOpen(false)
    setQueryText('')
    navigate(to(path))
  }

  const onSearchSubmit = (e) => {
    e.preventDefault()
    if (!trimmed) return
    if (matchedPages[0]) return go(matchedPages[0].path)
    if (searchShortcuts[0]) return go(searchShortcuts[0].path)
  }

  return (
    <div className="shell">
      <a className="skip" href="#content">Skip to content</a>
      <header className="topbar">
        <button className="icon-button" aria-expanded={menuOpen} aria-controls="menu" aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
        <span className="brand">ALLU BABA</span>
      </header>
      <aside id="menu" className={`sidebar${menuOpen ? ' is-open' : ''}`}>
        <span className="brand">ALLU BABA</span>
        <nav aria-label="Main">
          {sections.map((s) => {
            if (SIDEBAR_GROUPS.has(s.title) && s.items.length > 1) {
              const isOpen = Boolean(openGroups[s.title])
              return (
                <div key={s.title} className="nav-group">
                  <button
                    type="button"
                    className={`nav-toggle${s === section ? ' active' : ''}`}
                    aria-expanded={isOpen}
                    onClick={() => toggleGroup(s.title)}
                  >
                    <s.icon size={19} aria-hidden="true" />
                    <span>{s.title}</span>
                    {isOpen ? <ChevronDown size={16} className="nav-chevron" aria-hidden="true" /> : <ChevronRight size={16} className="nav-chevron" aria-hidden="true" />}
                  </button>
                  {isOpen && (
                    <div className="nav-sub" role="group" aria-label={`${s.title} subsections`}>
                      {s.items.map((i) => (
                        <NavLink key={i.path} to={to(i.path)} end onClick={() => setMenuOpen(false)}>
                          {s.title === 'Reports' && i.path === 'reports' ? 'All reports' : i.label}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              )
            }
            return (
              <NavLink key={s.title} to={to(s.items[0].path)} end onClick={() => setMenuOpen(false)} className={() => (s === section ? 'active' : undefined)} aria-current={s === section ? 'page' : undefined}>
                <s.icon size={19} aria-hidden="true" />{s.title}
              </NavLink>
            )
          })}
        </nav>
        <div className="account">
          <div><strong>{user.display_name}</strong><small>{user.roles.map((r) => label(r.role)).join(', ')}</small></div>
          <button className="icon-button" aria-label="Sign out" title="Sign out" onClick={() => signOut().catch((e) => toast(e.message, 'error'))}><LogOut size={19} /></button>
        </div>
      </aside>
      <div className="main-col">
        <header className="admin-navbar" aria-label="Admin navigation bar">
          <div className="nav-search" ref={searchRef}>
            <form onSubmit={onSearchSubmit} role="search">
              <Search size={17} aria-hidden="true" />
              <input
                type="search"
                value={queryText}
                placeholder="Search pages, members, jobs…"
                aria-label="Search admin panel"
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => { setQueryText(e.target.value); setSearchOpen(true) }}
              />
              {queryText && (
                <button type="button" className="nav-clear" aria-label="Clear search" onClick={() => { setQueryText(''); setSearchOpen(false) }}>
                  <X size={15} />
                </button>
              )}
            </form>
            {searchOpen && trimmed && (
              <div className="nav-dropdown" role="listbox" aria-label="Search results">
                {matchedPages.length > 0 && (
                  <div className="nav-drop-group">
                    <span className="nav-drop-label">Pages</span>
                    {matchedPages.map((p) => (
                      <button key={p.path || 'dash'} type="button" className="nav-drop-item" onClick={() => go(p.path)}>
                        <strong>{p.label}</strong>
                        <small>{p.group}</small>
                      </button>
                    ))}
                  </div>
                )}
                {searchShortcuts.length > 0 && (
                  <div className="nav-drop-group">
                    <span className="nav-drop-label">Quick search</span>
                    {searchShortcuts.map((s) => (
                      <button key={s.key} type="button" className="nav-drop-item" onClick={() => go(s.path)}>
                        <span>{s.label}</span>
                      </button>
                    ))}
                  </div>
                )}
                {matchedPages.length === 0 && searchShortcuts.length === 0 && (
                  <div className="nav-drop-empty">No matching pages found.</div>
                )}
              </div>
            )}
          </div>

          <div className="nav-actions">
            <div className="nav-notif" ref={notifRef}>
              <button
                type="button"
                className="icon-button nav-bell"
                aria-label={`Notifications${totalWaiting ? ` (${totalWaiting} pending)` : ''}`}
                aria-expanded={notifOpen}
                onClick={() => { setNotifOpen((o) => !o); setSearchOpen(false) }}
              >
                <Bell size={19} />
                {totalWaiting > 0 && <span className="nav-badge">{totalWaiting > 99 ? '99+' : totalWaiting}</span>}
              </button>
              {notifOpen && (
                <div className="nav-dropdown nav-notif-menu">
                  <div className="nav-drop-head">
                    <strong>Pending notifications</strong>
                    {totalWaiting > 0 && <small>{number(totalWaiting)} waiting</small>}
                  </div>
                  {waiting.length === 0 ? (
                    <div className="nav-drop-empty">You’re all caught up.</div>
                  ) : (
                    waiting.map(([key, count]) => {
                      const [text, path] = QUEUE_ITEMS[key]
                      return (
                        <button key={key} type="button" className="nav-drop-item" onClick={() => go(path)}>
                          <span>{text}</span>
                          <span className="nav-notif-count">{number(count)}</span>
                        </button>
                      )
                    })
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              className="button small nav-signout"
              onClick={() => signOut().catch((e) => toast(e.message, 'error'))}
            >
              <LogOut size={16} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <main id="content" tabIndex={-1}>
          {section && !SIDEBAR_GROUPS.has(section.title) && section.items.length > 1 && (
            <nav className="tabs" aria-label={section.title}>
              {section.items.map((i) => <NavLink key={i.path} to={to(i.path)}>{i.label}</NavLink>)}
            </nav>
          )}
          {/* A new key for each page stops search text and open rows carrying over. */}
          <Outlet key={pathname} />
        </main>
      </div>
    </div>
  )
}
