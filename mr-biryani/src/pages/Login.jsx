import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, LogIn } from 'lucide-react'
import Brand from '../components/Brand'
import BRAND from '../config/brand'
import { useAuth } from '../auth/AuthContext'
import { ApiError } from '../api/client'

function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const t = BRAND.theme

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      await login(email.trim(), password)
      navigate(location.state?.from || '/', { replace: true })
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 401
          ? 'Invalid email or password.'
          : err.message || 'Could not sign in. Please try again.'
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className={`relative isolate flex min-h-[75vh] items-center justify-center overflow-hidden px-4 py-16 sm:px-6 sm:py-20 ${t.pageBg}`}>
      <section className={`w-full max-w-md overflow-hidden shadow-2xl ${t.panel}`}>
        <div className={`h-1.5 ${t.footerBar}`} />
        <div className="p-6 sm:p-10">
          <div className="mb-8 text-center">
            <div className="flex justify-center">
              <Brand to="/" showText={false} tone={BRAND.tone} className="shrink-0" />
            </div>
            <h1 className="mt-5 font-serif text-3xl font-bold sm:text-4xl">
              Welcome <span className={t.accentText}>Back</span>
            </h1>
            <p className={`mt-3 text-sm ${t.textMuted}`}>Sign in with your email and password.</p>
          </div>

          {error && <p role="alert" className={`mb-5 rounded-lg border p-3 text-sm ${t.noticeError}`}>{error}</p>}

          <form onSubmit={submit} className="space-y-5">
            <div>
              <label htmlFor="login-email" className={`mb-2 block text-sm font-semibold ${t.textSecondary}`}>
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={t.fieldAuth}
              />
            </div>
            <div>
              <label htmlFor="login-password" className={`mb-2 block text-sm font-semibold ${t.textSecondary}`}>
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={t.fieldAuth}
              />
            </div>
            <button type="submit" disabled={busy} className={`flex w-full items-center justify-center gap-2 ${t.buttonPrimaryLarge}`}>
              {busy ? 'Signing in…' : 'Sign in'} <LogIn size={18} />
            </button>
          </form>

          <p className={`mt-7 text-center text-sm ${t.textMuted}`}>
            New here?{' '}
            <Link to="/register" className={`font-bold transition ${t.accentText} ${t.accentHover}`}>
              Create an account
            </Link>
          </p>
          <Link to="/" className={`mt-7 flex items-center justify-center gap-2 text-xs font-semibold transition ${t.textSubtle} ${t.accentHover}`}>
            <ArrowLeft size={14} /> Back to Home
          </Link>
        </div>
      </section>
    </main>
  )
}

export default Login
