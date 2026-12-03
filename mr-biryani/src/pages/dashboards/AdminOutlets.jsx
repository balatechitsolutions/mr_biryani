import { useEffect, useState } from 'react'
import { adminApi, managerApi } from '../../api/staff'
import { button, card, daysAgo, errorText, field, ghost, money, today } from './shared'
import { Empty, Message, Section } from './ui'

const emptyManager = { fullName: '', email: '', phone: '', password: '', branchIds: [] }

function OutletChoices({ outlets, selected, onChange }) {
  return (
    <fieldset className="flex flex-wrap gap-4">
      <legend className="mb-2 text-sm font-semibold">Assigned outlets</legend>
      {outlets.map(({ id, name }) => (
        <label key={id} className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={selected.includes(id)}
            onChange={(event) => onChange(event.target.checked ? [...selected, id] : selected.filter((item) => item !== id))} />
          {name}
        </label>
      ))}
    </fieldset>
  )
}

export default function AdminOutlets({ outlets, onOpen, canReadSales, onAddManager }) {
  const [sales, setSales] = useState({})
  useEffect(() => {
    if (!canReadSales) return
    let current = true
    Promise.all(outlets.map(async ({ id }) => {
      try {
        return [id, await managerApi.sales(id, daysAgo(6), today())]
      } catch {
        return [id, null]
      }
    })).then((rows) => { if (current) setSales(Object.fromEntries(rows)) })
    return () => { current = false }
  }, [outlets, canReadSales])

  return (
    <Section title="Choose an outlet">
      <p className="text-sm opacity-80">Open an outlet to see its orders, reservations, billing, and staff.</p>
      {outlets.length === 0 && <Empty>No active outlets are available.</Empty>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {outlets.map(({ id, name }) => (
          <div key={id} className={card}>
            <h3 className="font-semibold">{name}</h3>
            {canReadSales && <p className="my-2 text-sm">
              {sales[id] ? `₹${money(sales[id].net)} net sales over 7 days` :
                sales[id] === null ? 'Sales unavailable' : 'Loading sales…'}
            </p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => onOpen(id)}>Open outlet</button>
              {onAddManager && <button type="button" className={ghost} onClick={() => onAddManager(id)}>Add manager</button>}
            </div>
          </div>
        ))}
      </div>
    </Section>
  )
}

export function AdminManagers({ outlets, creating, initialOutletId, onCreate, onBack }) {
  const [managers, setManagers] = useState(null)
  const [form, setForm] = useState(() => ({ ...emptyManager, branchIds: initialOutletId ? [initialOutletId] : [] }))
  const [edit, setEdit] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (creating) return
    let current = true
    adminApi.managers().then((rows) => { if (current) setManagers(rows) })
      .catch((err) => { if (current) setError(errorText(err, 'Could not load managers.')) })
    return () => { current = false }
  }, [creating])

  async function save(operation, onSaved, message) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await operation()
      onSaved()
      setNotice(message)
      if (!creating) setManagers(await adminApi.managers())
    } catch (err) {
      setError(errorText(err, 'Could not complete the request.'))
    } finally {
      setBusy(false)
    }
  }

  function saveAssignments(event, manager) {
    event.preventDefault()
    if (manager.branchIds.some((id) => !edit.branchIds.includes(id)) &&
        !window.confirm(`Remove ${manager.fullName}'s access to the deselected outlets?`)) return
    save(() => adminApi.updateManagerAssignments(manager.userId, edit.branchIds),
      () => setEdit(null), 'Outlet assignments saved.')
  }

  return (
    <Section title={creating ? "Add a manager" : "Manage existing managers"}>
      <Message text={error} />
      <Message text={notice} tone="ok" />
      {creating && <form className={`${card} space-y-4`} onSubmit={(event) => {
        event.preventDefault()
        if (form.branchIds.length === 0) {
          setNotice('')
          setError('Select at least one outlet to create this manager.')
          return
        }
        save(() => adminApi.createManager(form), () => setForm(emptyManager), 'Manager account created.')
      }}>
        <p className="text-sm">Enter the manager’s login details, then choose the outlets they can manage. They’ll sign in with this email and password.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            ['fullName', 'Full name', 'text', 2, 120],
            ['email', 'Email', 'email', undefined, 254],
            ['phone', 'Phone', 'tel', 10, 15],
            ['password', 'Login password', 'password', 10, 128],
          ].map(([key, label, type, min, max]) => (
            <label key={key} className="grid gap-1 text-sm">{label}
              <input className={field} required type={type} minLength={min} maxLength={max} value={form[key]}
                autoComplete={key === 'password' ? 'new-password' : undefined}
                onChange={(event) => setForm({ ...form, [key]: event.target.value })} />
            </label>
          ))}
        </div>
        <OutletChoices outlets={outlets} selected={form.branchIds}
          onChange={(branchIds) => setForm({ ...form, branchIds })} />
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={button} disabled={busy || outlets.length === 0}>{busy ? 'Creating…' : 'Create manager'}</button>
          <button type="button" className={ghost} disabled={busy} onClick={onBack}>View managers</button>
        </div>
      </form>}
      {!creating && <p className="text-sm opacity-80">Choose Edit outlet assignments to add, remove, or transfer a manager’s access.</p>}
      {!creating && !managers && !error && <p role="status">Loading managers…</p>}
      {managers?.length === 0 && <div className={card}><Empty>No manager accounts yet.</Empty><button type="button" className={button} onClick={onCreate}>Add your first manager</button></div>}
      {managers?.map((manager) => (
        <div key={manager.userId} className={`${card} space-y-3`}>
          <h3 className="font-semibold">{manager.fullName}</h3>
          <p className="text-sm">{manager.email} · {manager.status}</p>
          <p className="text-sm">{manager.branchIds.map((id) =>
            outlets.find((outlet) => outlet.id === id)?.name || 'Inactive outlet').join(', ') || 'No assigned outlets'}</p>
          {edit?.userId === manager.userId ? (
            <form className="space-y-3" onSubmit={(event) => saveAssignments(event, manager)}>
              <OutletChoices outlets={outlets} selected={edit.branchIds}
                onChange={(branchIds) => setEdit({ ...edit, branchIds })} />
              <div className="flex flex-wrap gap-2">
                <button type="submit" className={button} disabled={busy}>Save assignments</button>
                <button type="button" className={ghost} disabled={busy} onClick={() => setEdit(null)}>Cancel</button>
              </div>
            </form>
          ) : (
            <button type="button" className={ghost} disabled={busy} onClick={() =>
              setEdit({ ...manager, branchIds: manager.branchIds.filter((id) => outlets.some((outlet) => outlet.id === id)) })
            }>Edit outlet assignments</button>
          )}
        </div>
      ))}
    </Section>
  )
}
