import {
  CheckCircle2, ChevronRight, Crown, IndianRupee, MessageSquareText, UserPlus, Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth, useGet } from '../hooks'
import { label, money, number } from '../utils/format'

const QUEUES = {
  reports: ['Reports to review', 'reports'],
  content: ['Posts and comments to review', 'content'],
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

export default function DashboardPage() {
  const { user } = useAuth()
  const { data, error, isPending, refetch } = useGet('/admin/dashboard', { refetchInterval: 60_000 })
  if (isPending) return <div className="state" role="status">Loading…</div>
  if (error) return <div className="state" role="alert"><p>{error.message}</p><button className="button" onClick={() => refetch()}>Try again</button></div>

  const waiting = Object.entries(data.queues).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1])
  const totalWaiting = waiting.reduce((sum, [, count]) => sum + count, 0)
  const t = data.totals

  const stats = t ? [
    { label: 'Total members', value: number(t.members), icon: Users },
    { label: 'New members (7d)', value: number(t.new_members), icon: UserPlus },
    { label: 'Posts (7d)', value: number(t.posts), icon: MessageSquareText },
    { label: 'Active subscribers', value: number(t.subscribers), icon: Crown },
    { label: 'Revenue (30d)', value: money(t.revenue), icon: IndianRupee },
  ] : []

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Namaste, {user.display_name}</h1>
          <p>{user.roles.map((r) => label(r.role)).join(', ')} · Overview of members, pending reviews, and activity</p>
        </div>
      </header>
      {stats.length > 0 && (
        <dl className="totals">
          {stats.map((s) => (
            <div key={s.label} className="stat-card">
              <div className="stat-head">
                <dt>{s.label}</dt>
                <span className="stat-icon" aria-hidden="true"><s.icon size={18} /></span>
              </div>
              <dd>{s.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <section className="dash-panel" aria-labelledby="queue-title">
        <div className="dash-panel-head">
          <h2 id="queue-title">Waiting for you</h2>
          {totalWaiting > 0 && <span className="dash-badge">{number(totalWaiting)} pending</span>}
        </div>
        {waiting.length === 0 ? (
          <div className="dash-empty">
            <CheckCircle2 size={28} aria-hidden="true" />
            <p>You’re all caught up. Nothing needs review right now.</p>
          </div>
        ) : (
          <ul className="queue">
            {waiting.map(([key, count]) => {
              const [text, path] = QUEUES[key]
              return (
                <li key={key}>
                  <Link to={`/admin/${path}`}>
                    <strong className="queue-count">{number(count)}</strong>
                    <span>{text}</span>
                    <ChevronRight size={18} className="queue-arrow" aria-hidden="true" />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}
