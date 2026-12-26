import { useState } from 'react'
import type { FormEvent } from 'react'
import { AlertCircle, ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, ShieldCheck, UserRound } from 'lucide-react'
import './LoginScreen.css'

type LoginScreenProps = {
  username: string
  password: string
  error: string
  loading: boolean
  onUsernameChange: (value: string) => void
  onPasswordChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

export default function LoginScreen({
  username, password, error, loading, onUsernameChange, onPasswordChange, onSubmit,
}: LoginScreenProps) {
  const [passwordVisible, setPasswordVisible] = useState(false)

  return (
    <main className="sx-login">
      <section className="sx-login-showcase" aria-label="About SentinelX">
        <div className="sx-login-art" aria-hidden="true"><div className="sx-login-art-image" /></div>
        <div className="sx-login-brand">
          <div className="sx-login-logo" aria-hidden="true"><ShieldCheck size={29} strokeWidth={1.8} /></div>
          <div>
            <div className="sx-login-wordmark">Sentinel<span>X</span></div>
            <div className="sx-login-brand-caption">SECURITY OPERATIONS CENTER</div>
          </div>
        </div>
        <div className="sx-login-intro">
          <h1>See the unseen.<br /><span>Secure what matters.</span></h1>
          <p>Intelligence, detection and incident response. One commanding view of your security operations.</p>
          
        </div>
      </section>

      <section className="sx-login-access" aria-label="Sign in">
        <div className="sx-login-access-inner">
          <div className="sx-login-form-heading">
            <div className="sx-login-access-icon" aria-hidden="true"><LockKeyhole size={23} strokeWidth={1.7} /></div>
            <div className="sx-login-kicker">SECURE ACCESS</div>
            <h2>Welcome back</h2>
            <p>Sign in to your SentinelX security workspace.</p>
          </div>

          <form className="sx-login-form" onSubmit={onSubmit} aria-busy={loading}>
            <div className="sx-login-field">
              <label htmlFor="login-username">Username</label>
              <div className="sx-login-input-wrap">
                <UserRound size={19} strokeWidth={1.7} aria-hidden="true" />
                <input
                  id="login-username"
                  name="username"
                  type="text"
                  value={username}
                  onChange={event => onUsernameChange(event.target.value)}
                  placeholder="Enter your username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  disabled={loading}
                />
              </div>
            </div>

            <div className="sx-login-field">
              <label htmlFor="login-password">Password</label>
              <div className="sx-login-input-wrap">
                <LockKeyhole size={19} strokeWidth={1.7} aria-hidden="true" />
                <input
                  id="login-password"
                  name="password"
                  type={passwordVisible ? 'text' : 'password'}
                  value={password}
                  onChange={event => onPasswordChange(event.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  disabled={loading}
                />
                <button
                  className="sx-login-password-toggle"
                  type="button"
                  aria-label={passwordVisible ? 'Hide password' : 'Show password'}
                  aria-controls="login-password"
                  aria-pressed={passwordVisible}
                  disabled={loading}
                  onClick={() => setPasswordVisible(value => !value)}
                >
                  {passwordVisible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                </button>
              </div>
            </div>

            {error && <div className="sx-login-error" role="alert"><AlertCircle size={19} aria-hidden="true" /><span>{error}</span></div>}

            <button className="sx-login-submit" type="submit" disabled={loading}>
              <span>{loading ? 'Signing in…' : 'Sign in to SentinelX'}</span>
              {loading ? <LoaderCircle size={20} className="sx-login-spinner" aria-hidden="true" /> : <ArrowRight size={20} aria-hidden="true" />}
            </button>
          </form>

          <div className="sx-login-help">Need access? Contact your organization administrator.</div>
          <div className="sx-login-permission"><ShieldCheck size={16} aria-hidden="true" /> Authorized personnel only</div>
        </div>
        <div className="sx-login-footer"><span>SentinelX</span><span>Security Operations Platform</span></div>
      </section>
    </main>
  )
}
