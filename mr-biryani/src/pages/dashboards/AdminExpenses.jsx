import { useEffect, useState } from 'react'
import { managerApi } from '../../api/staff'
import { useAuth } from '../../auth/AuthContext'
import { button, card, errorText, field, ghost, money } from './shared'
import { Empty, Message, Section } from './ui'

const statusLabels = { PENDING: 'Pending', APPROVED: 'Approved', REJECTED: 'Rejected' }

function outletDate(value, timeZone) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(value))
}

export default function AdminExpenses({ branchId, canApprove }) {
  const { user } = useAuth()
  const [result, setResult] = useState(null)
  const [revision, setRevision] = useState(0)
  const [busy, setBusy] = useState(null)
  const [decisionError, setDecisionError] = useState('')
  const [notice, setNotice] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    let current = true
    managerApi.expenseHistory(branchId)
      .then((rows) => {
        if (current) setResult({ revision, rows, error: '' })
      })
      .catch((err) => {
        if (current) setResult({ revision, rows: [], error: errorText(err, 'Could not load expenses.') })
      })
    return () => { current = false }
  }, [branchId, revision])

  const loading = result?.revision !== revision
  const rows = result?.rows ?? []
  const pending = rows.filter((expense) => expense.status === 'PENDING')
  const badRange = from && to && from > to
  const dateRows = badRange ? [] : rows.filter((expense) => {
    const date = outletDate(expense.created_at, expense.outlet_timezone)
    return (!from || date >= from) && (!to || date <= to)
  })
  const matches = dateRows.filter((expense) =>
    (!category || expense.category === category) && (!status || expense.status === status))
  const categories = [...new Set(rows.map((expense) => expense.category))].sort((a, b) => a.localeCompare(b))
  const total = (kind) => dateRows.reduce((sum, expense) =>
    expense.status === kind ? sum + Math.round(Number(expense.amount) * 100) : sum, 0) / 100

  async function decide(expense, approve) {
    setBusy(expense.id)
    setDecisionError('')
    setNotice('')
    try {
      await managerApi.decideExpense(branchId, expense.id, approve)
      setNotice(approve ? 'Expense approved.' : 'Expense rejected.')
      setRevision((value) => value + 1)
    } catch (err) {
      setDecisionError(errorText(err, 'Could not update this expense.'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="space-y-6">
      <Section title="Expenses to approve">
        <Message text={decisionError} />
        <Message text={notice} tone="ok" />
        {loading ? <p role="status">Loading expenses…</p> : result.error ? (
          <Message text={result.error} />
        ) : pending.length === 0 ? (
          <Empty>Nothing waiting for approval.</Empty>
        ) : pending.map((expense) => (
          <div key={expense.id} className={`${card} space-y-2`}>
            <p className="font-semibold">{expense.category} · ₹{money(expense.amount)}</p>
            <p className="text-sm">{expense.description}</p>
            <p className="text-sm opacity-75">Submitted by {expense.submitted_by_name || 'Unknown'}</p>
            {canApprove && expense.created_by !== user?.id && (
              <div className="flex gap-2">
                <button type="button" className={button} disabled={busy !== null} onClick={() => decide(expense, true)}>Approve</button>
                <button type="button" className={ghost} disabled={busy !== null} onClick={() => decide(expense, false)}>Reject</button>
              </div>
            )}
            {busy === expense.id && <p role="status" className="text-sm">Saving decision…</p>}
          </div>
        ))}
      </Section>

      <Section title="Expense Tracker">
        <button type="button" className={ghost} disabled={loading || busy !== null} onClick={() => setRevision((value) => value + 1)}>
          {result?.error ? 'Retry loading expenses' : 'Refresh expenses'}
        </button>
        {loading ? <p role="status">Loading expense history…</p> : result.error ? (
          <Message text="Expense history is unavailable." />
        ) : (
          <>
            <div className={`${card} grid gap-3 sm:grid-cols-2`}>
              <label className="text-sm">From date
                <input type="date" className={field} value={from} onChange={(event) => setFrom(event.target.value)} />
              </label>
              <label className="text-sm">To date
                <input type="date" className={field} value={to} onChange={(event) => setTo(event.target.value)} />
              </label>
              <label className="text-sm">Category
                <select className={field} value={category} onChange={(event) => setCategory(event.target.value)}>
                  <option value="">All categories</option>
                  {categories.map((value) => <option key={value}>{value}</option>)}
                </select>
              </label>
              <label className="text-sm">Status
                <select className={field} value={status} onChange={(event) => setStatus(event.target.value)}>
                  <option value="">All statuses</option>
                  {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            </div>
            {badRange ? <Message text="The From date must be on or before the To date." /> : (
              <>
                <div className={`${card} space-y-2`}>
                  <p className="text-xs opacity-75">Date range totals across all categories</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <p>Approved expenses <strong className="block">₹{money(total('APPROVED'))}</strong></p>
                    <p>Pending expenses <strong className="block">₹{money(total('PENDING'))}</strong></p>
                  </div>
                </div>
                {matches.length === 0 ? <Empty>No expenses match these filters.</Empty> : (
                  <div className={`${card} overflow-x-auto`}>
                    <table className="w-full text-left text-sm">
                      <thead><tr>
                        {['Date', 'Expense', 'Amount', 'Submitted by', 'Status'].map((label) =>
                          <th key={label} scope="col" className="p-2">{label}</th>)}
                      </tr></thead>
                      <tbody>
                        {matches.map((expense) => (
                          <tr key={expense.id} className="border-t border-white/10 align-top">
                            <td className="whitespace-nowrap p-2">{outletDate(expense.created_at, expense.outlet_timezone)}</td>
                            <td className="p-2"><strong>{expense.category}</strong><p>{expense.description}</p></td>
                            <td className="whitespace-nowrap p-2">₹{money(expense.amount)}</td>
                            <td className="p-2">{expense.submitted_by_name || 'Unknown'}</td>
                            <td className="p-2">
                              <strong>{statusLabels[expense.status]}</strong>
                              {expense.decided_at && <p className="mt-1 text-xs opacity-75">
                                {expense.decided_by_name || 'Unknown reviewer'} · {new Date(expense.decided_at).toLocaleString(undefined, {
                                  timeZone: expense.outlet_timezone, dateStyle: 'medium', timeStyle: 'short',
                                })}
                              </p>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </Section>
    </div>
  )
}
