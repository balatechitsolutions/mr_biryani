import { useEffect, useState } from 'react'
import { feedbackApi } from '../../api/staff'
import { button, card, errorText, field, ghost } from './shared'
import { Empty, Message, Section } from './ui'

const statusLabels = { PENDING: 'Pending', APPROVED: 'Published', REJECTED: 'Rejected' }
const dayFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
})

function useHistory(fetchHistory) {
  const [result, setResult] = useState(null)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let current = true
    fetchHistory().then((rows) => {
      if (current) setResult({ rows, revision, error: '' })
    }).catch((err) => {
      if (current) setResult({ rows: [], revision, error: errorText(err, 'Could not load history.') })
    })
    return () => { current = false }
  }, [fetchHistory, revision])

  return {
    rows: result?.rows ?? [],
    error: result?.error ?? '',
    loading: result?.revision !== revision,
    refresh: () => setRevision((value) => value + 1),
  }
}

function Review({ review, children }) {
  return (
    <article className={`${card} space-y-2 break-words`}>
      <h3 className="font-semibold">{review.name} · {review.rating}★ · {review.category}</h3>
      <p className="text-sm opacity-80">{dayFormat.format(new Date(review.created_at))} · {statusLabels[review.status]}</p>
      <p className="whitespace-pre-wrap text-sm">{review.comment}</p>
      {children}
    </article>
  )
}

function Enquiry({ enquiry }) {
  return (
    <article className={`${card} space-y-2 break-words`}>
      <h3 className="font-semibold">{enquiry.name}</h3>
      <p className="text-sm opacity-80">{enquiry.email} · {dayFormat.format(new Date(enquiry.created_at))}</p>
      <p className="whitespace-pre-wrap text-sm">{enquiry.message}</p>
    </article>
  )
}

function History({ title, history, label, searchFields, children, matches, renderRow }) {
  const [query, setQuery] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const badRange = from && to && from > to
  const term = query.trim().toLowerCase()
  const filtered = history.rows.filter((row) => {
    const day = dayFormat.format(new Date(row.created_at))
    return (!from || day >= from) && (!to || day <= to) &&
      searchFields(row).some((value) => value?.toLowerCase().includes(term)) &&
      (!matches || matches(row))
  })

  return (
    <Section title={title}>
      <button type="button" className={ghost} disabled={history.loading} onClick={history.refresh}>
        {history.error ? `Retry loading ${label}` : `Refresh ${label}`}
      </button>
      {history.loading ? <p role="status">Loading {label}…</p> : history.error ? (
        <Message text={history.error} />
      ) : (
        <>
          <div className={`${card} grid gap-3 sm:grid-cols-2`}>
            <label className="text-sm">Search {label}
              <input className={field} type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            {children}
            <label className="text-sm">From date
              <input className={field} type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            </label>
            <label className="text-sm">To date
              <input className={field} type="date" value={to} onChange={(event) => setTo(event.target.value)} />
            </label>
          </div>
          {badRange ? <Message text="The From date must be on or before the To date." /> :
            filtered.length ? (
              <>
                <p className="text-sm opacity-80">{filtered.length} {label} found</p>
                {filtered.map(renderRow)}
              </>
            ) : <Empty>No {label} match these filters.</Empty>}
        </>
      )}
    </Section>
  )
}

export function AdminReviews({ canModerate }) {
  const history = useHistory(feedbackApi.reviewHistory)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const pending = history.rows.filter((review) => review.status === 'PENDING')

  async function decide(review, approve) {
    setBusy(review.id)
    setError('')
    setNotice('')
    try {
      await feedbackApi.decideReview(review.id, approve)
      setNotice(approve ? 'Review published.' : 'Review rejected.')
      history.refresh()
    } catch (err) {
      setError(errorText(err, 'Could not save the review decision.'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="min-w-0 space-y-6">
      <Section title="Reviews waiting for publishing">
        <p className="text-sm opacity-80">Website-wide reviews.</p>
        <Message text={error} />
        <Message text={notice} tone="ok" />
        {history.loading ? <p role="status">Loading reviews…</p> : history.error ? (
          <p>Publishing queue unavailable.</p>
        ) : pending.length === 0 ? <Empty>No reviews waiting.</Empty> : pending.map((review) => (
          <Review key={review.id} review={review}>
            {canModerate && (
              <div className="flex gap-2">
                <button type="button" className={button} disabled={busy !== null} onClick={() => decide(review, true)}>Publish</button>
                <button type="button" className={ghost} disabled={busy !== null} onClick={() => decide(review, false)}>Reject</button>
              </div>
            )}
          </Review>
        ))}
      </Section>
      <History title="Review Tracker" label="reviews" history={history}
        searchFields={(row) => [row.name, row.category, row.comment]}
        matches={(row) => !status || row.status === status}
        renderRow={(row) => <Review key={row.id} review={row} />}>
        <label className="text-sm">Review status
          <select className={field} value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">All statuses</option>
            {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </History>
    </div>
  )
}

export function AdminEnquiries() {
  const history = useHistory(feedbackApi.enquiryHistory)

  return (
    <div className="min-w-0 space-y-6">
      <Section title="Latest website enquiries">
        <p className="text-sm opacity-80">Website-wide enquiries.</p>
        {history.loading ? <p role="status">Loading enquiries…</p> : history.error ? (
          <p>Latest enquiries unavailable.</p>
        ) : history.rows.length === 0 ? <Empty>No enquiries yet.</Empty> : (
          history.rows.slice(0, 6).map((enquiry) => <Enquiry key={enquiry.id} enquiry={enquiry} />)
        )}
      </Section>
      <History title="Enquiry Tracker" label="enquiries" history={history}
        searchFields={(row) => [row.name, row.email, row.message]}
        renderRow={(row) => <Enquiry key={row.id} enquiry={row} />} />
    </div>
  )
}
