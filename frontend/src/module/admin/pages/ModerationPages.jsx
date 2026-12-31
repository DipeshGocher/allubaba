import { X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../api/client'
import ListPage from '../components/ListPage'
import Status from '../components/Status'
import { options } from '../config/resources'
import { useAuth } from '../hooks'
import { date, dateTime, label, number } from '../utils/format'

const reason = { name: 'reason', label: 'Reason', type: 'textarea', required: true, max: 500, hint: 'Saved in the audit log. Members may see it.' }
const days = { name: 'days', label: 'Number of days', type: 'number', min: 1, hint: 'Leave blank for no end date.', showIf: (v) => v.action === 'restrict' }

function ReportViewDialog({ report, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    if (report && dialog && !dialog.open) dialog.showModal()
  }, [report])
  if (!report) return null

  const ev = report.evidence ?? {}
  const rows = [
    ['Reported', label(report.target_type)],
    ['Reason', label(report.category)],
    ['Member', report.subject || '–'],
    ['Total reports', number(report.total_reports)],
    ['Assigned to', report.assignee || 'Unassigned'],
    ['Reported by', report.reporter || '–'],
    ['Past actions on member', number(report.prior_actions ?? 0)],
    ['Sent', dateTime(report.created_at)],
    ['Reporter’s note', report.details],
    ['Link', ev.link],
    ['Contact', ev.contact],
    ['Outcome', report.outcome && label(report.outcome)],
    ['Outcome reason', report.outcome_reason],
  ].filter(([, val]) => val !== null && val !== undefined && val !== '')

  return (
    <dialog ref={ref} className="dialog" aria-labelledby="report-view-title" onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose() }}>
      <form method="dialog">
        <header>
          <div>
            <h2 id="report-view-title">Report details</h2>
            <div style={{ marginTop: '.35rem' }}><Status value={report.status} /></div>
          </div>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><X size={20} /></button>
        </header>
        <div className="dialog-body">
          {(ev.text || ev.name) && (
            <div className="report-evidence">
              <small>Reported content</small>
              <p>{ev.text || ev.name}</p>
            </div>
          )}
          <dl className="details">
            {rows.map(([name, val]) => (
              <div key={name} className="report-detail-item">
                <dt>{name}</dt>
                <dd>{val}</dd>
              </div>
            ))}
          </dl>
        </div>
        <footer>
          <button type="button" className="button primary" onClick={onClose}>Close</button>
        </footer>
      </form>
    </dialog>
  )
}

export function ReportsPage() {
  const { can, user } = useAuth()
  const admin = can('*')
  const [viewing, setViewing] = useState(null)
  const outcomes = (type) => [
    ...options('no_action', 'warning'),
    ...(type === 'profile' ? [] : [{ id: 'remove', name: type === 'club' ? 'Suspend the club' : type === 'job' ? 'Take down the job' : 'Remove the content' }]),
    ...(['post', 'comment'].includes(type) ? [{ id: 'hide', name: 'Hide the content' }] : []),
    { id: 'restrict', name: 'Restrict the account' }, { id: 'suspend', name: 'Suspend the account' },
  ]
  return (
    <>
      <ListPage title="Reports" description="The most serious reports come first. Take a report before deciding it." path="/admin/reports"
        filters={[{ name: 'status', label: 'Status', options: ['open', 'in_review', 'resolved'] }]} emptyText="There are no reports here."
        columns={[
          {
            key: 'target_type', label: 'Reported', render: (r) => {
              const preview = r.evidence?.text || r.evidence?.name
              return (
                <div className="report-target">
                  <span className="report-type">{label(r.target_type)}</span>
                  {preview && <small className="report-preview">{preview}</small>}
                </div>
              )
            },
          },
          { key: 'category', label: 'Reason', render: (r) => <span className="report-reason">{label(r.category)}</span> },
          {
            key: 'subject', label: 'Member', render: (r) => (
              <div>
                <strong>{r.subject || '–'}</strong>
                {r.prior_actions > 0 && <small className="warn" style={{ display: 'block' }}>{r.prior_actions} past actions</small>}
              </div>
            ),
          },
          { key: 'total_reports', label: 'Reports', type: 'number', render: (r) => <span className="report-count">{number(r.total_reports)}</span> },
          { key: 'assignee', label: 'Assigned to', render: (r) => r.assignee || <span className="muted">Unassigned</span> },
          { key: 'status', label: 'Status', type: 'status' },
          { key: 'created_at', label: 'Sent', type: 'datetime' },
        ]}
        actions={(r) => [
          { label: 'View', onClick: () => setViewing(r) },
          ...(r.status === 'resolved' ? [] : [
            !r.assigned_to && { label: 'Take', dialog: { title: 'Take this report?', intro: 'It will be assigned to you.', success: 'Assigned to you', onSubmit: () => api.post(`/admin/reports/${r.id}/assign`) } },
            admin && { label: 'Assign', dialog: {
              title: 'Assign this report', fields: [{ name: 'user_id', label: 'Moderator', type: 'remote', source: '/admin/moderators', required: true }], success: 'Report assigned',
              onSubmit: (body) => api.post(`/admin/reports/${r.id}/assign`, body),
            } },
            (admin || r.assigned_to === user.id) && { label: 'Decide', dialog: {
              title: 'Decide this report', intro: r.evidence.text ? `“${r.evidence.text}”` : r.evidence.name,
              fields: [{ name: 'action', label: 'Decision', type: 'select', required: true, options: outcomes(r.target_type) }, days, reason],
              success: 'Decision saved', onSubmit: (body) => api.post(`/admin/reports/${r.id}/decision`, body),
            } },
          ]),
        ]} />
      <ReportViewDialog report={viewing} onClose={() => setViewing(null)} />
    </>
  )
}

export function ContentPage() {
  const decide = (row, action, text, danger) => ({
    label: text, danger, dialog: { title: `${text} this ${row.type}?`, intro: row.body && `“${row.body}”`, fields: [reason], success: 'Saved', onSubmit: (body) => api.post(`/admin/content/${row.type}/${row.id}`, { ...body, action }) },
  })
  return (
    <ListPage title="Posts and comments" description="Review new content, or restore something that was hidden or removed." path="/admin/content" emptyText="There is nothing to review."
      filters={[
        { name: 'type', label: 'Type', required: true, initial: 'post', options: ['post', 'comment'] },
        { name: 'status', label: 'Status', required: true, initial: 'pending', options: ['pending', 'hidden', 'removed'] },
      ]}
      columns={[
        { key: 'body', label: 'Text', render: (r) => <span className="clamp">{r.body || 'No text'}</span> }, { key: 'author', label: 'Member' },
        { key: 'moderation_note', label: 'Note' }, { key: 'created_at', label: 'Posted', type: 'datetime' },
      ]}
      details={(r) => [['Full text', r.body], ['Note', r.moderation_note]]}
      actions={(r) => [
        decide(r, 'restore', r.status === 'pending' ? 'Approve' : 'Restore'),
        r.status === 'pending' && decide(r, 'hide', 'Hide'),
        r.status !== 'removed' && decide(r, 'remove', 'Remove', true),
      ]} />
  )
}

export function AppealsPage() {
  return (
    <ListPage title="Appeals" description="Overturning a decision reverses it. Jobs go back for approval. Moderators can’t review appeals against their own decisions." path="/admin/appeals"
      filters={[{ name: 'status', label: 'Status', options: ['open', 'upheld', 'overturned'] }]} emptyText="There are no appeals here."
      columns={[
        { key: 'member', label: 'Member' }, { key: 'action', label: 'Decision', type: 'label' }, { key: 'decided_by_moderator', label: 'Decided by' },
        { key: 'status', label: 'Status', type: 'status' }, { key: 'created_at', label: 'Sent', type: 'datetime' },
      ]}
      details={(a) => [['Appeal', a.message], ['Original reason', a.reason], ['Type', label(a.target_type)], ['Result reason', a.decision_reason]]}
      actions={(a) => a.status !== 'open' ? [] : [
        { label: 'Overturn', dialog: { title: 'Overturn this decision?', intro: a.message, fields: [reason], success: 'Decision overturned', onSubmit: (b) => api.post(`/admin/appeals/${a.id}/decision`, { ...b, overturn: true }) } },
        { label: 'Uphold', dialog: { title: 'Keep this decision?', intro: a.message, fields: [reason], success: 'Decision upheld', onSubmit: (b) => api.post(`/admin/appeals/${a.id}/decision`, { ...b, overturn: false }) } },
      ]} />
  )
}

export function ModerationHistoryPage() {
  return (
    <ListPage title="Moderation history" path="/admin/moderation-history" columns={[
      { key: 'created_at', label: 'When', type: 'datetime' }, { key: 'actor', label: 'Decided by' }, { key: 'action', label: 'Action', type: 'label' },
      { key: 'target_type', label: 'Type', type: 'label' }, { key: 'subject', label: 'Member' }, { key: 'reason', label: 'Reason' },
    ]} />
  )
}

export function GrievancesPage() {
  return (
    <ListPage title="Grievances and takedowns" description="Includes impersonation complaints and correction requests." path="/admin/grievances"
      filters={[{ name: 'status', label: 'Status', options: ['open', 'in_progress', 'resolved', 'rejected'] }]}
      columns={[
        { key: 'type', label: 'Type', type: 'label' }, { key: 'name', label: 'From' }, { key: 'contact', label: 'Contact' },
        { key: 'status', label: 'Status', type: 'status' }, { key: 'created_at', label: 'Sent', type: 'datetime' },
      ]}
      details={(g) => [['Request', g.description], ['Content link', g.content_url], ['Response', g.resolution], ['Updated', dateTime(g.updated_at)]]}
      actions={(g) => [{ label: 'Update', dialog: {
        title: 'Update this request', intro: g.description, initial: { resolution: g.resolution, status: g.status === 'open' ? '' : g.status },
        fields: [{ name: 'status', label: 'Status', type: 'select', required: true, options: options('in_progress', 'resolved', 'rejected') }, { name: 'resolution', label: 'What was done', type: 'textarea', required: true, max: 2000 }],
        success: 'Request updated', onSubmit: (body) => api.patch(`/admin/grievances/${g.id}`, body),
      } }]} />
  )
}

export function AuditLogPage() {
  return (
    <ListPage title="Audit log" description="Important actions and who took them. Entries can’t be edited or deleted." path="/admin/audit-logs" search="Search by action, such as refund"
      columns={[
        { key: 'created_at', label: 'When', type: 'datetime' }, { key: 'actor', label: 'Who', render: (l) => l.actor ?? (l.actor_id ? 'Unknown' : 'System') },
        { key: 'action', label: 'Action' }, { key: 'target_type', label: 'Type', type: 'label' }, { key: 'reason', label: 'Reason' },
      ]}
      details={(l) => [['Item ID', l.target_id], ['Reason', l.reason], ['Details', Object.keys(l.meta).length ? <pre>{JSON.stringify(l.meta, null, 2)}</pre> : null], ['Date', date(l.created_at)]]} />
  )
}
