import { useEffect, useState } from 'react';
import authBackdrop from '../assets/room-studio.jpg';
import { useAuth } from '../context/AuthContext.jsx';
import { useStayora } from '../context/StayoraContext.jsx';
import './AuthPage.css';

const ROLE_DESTINATIONS = {
  student: '/student',
  owner: '/list',
  admin: '/admin',
};

const ROLE_LABELS = {
  student: 'Student',
  owner: 'PG Owner',
  admin: 'Admin',
};

function readRoleFromLocation() {
  const hash = window.location.hash.replace(/^#/, '');
  const query = hash.includes('?') ? hash.split('?')[1] : window.location.search.slice(1);
  const roleParam = new URLSearchParams(query).get('role');
  if (roleParam === 'owner' || roleParam === 'admin' || roleParam === 'student') {
    return roleParam;
  }
  return 'student';
}

function RoleIcon({ role }) {
  if (role === 'owner') {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M3 10.5L12 3.5L21 10.5V20H14.5V14H9.5V20H3V10.5Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (role === 'admin') {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3" y="7" width="18" height="13" rx="2" stroke="currentColor" strokeWidth="1.75" />
        <path d="M8 7V5C8 3.9 8.9 3 10 3H14C15.1 3 16 3.9 16 5V7" stroke="currentColor" strokeWidth="1.75" />
      </svg>
    );
  }
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M2 9L12 4L22 9L12 14L2 9Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M6 11.5V16.5C6 18.2 8.7 19.5 12 19.5C15.3 19.5 18 18.2 18 16.5V11.5" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

export default function AuthPage() {
  const { user, login, register } = useAuth();
  const { navigate } = useStayora();

  const [mode, setMode] = useState('login');
  const [role, setRole] = useState(() => readRoleFromLocation());
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      navigate(ROLE_DESTINATIONS[user.role] || '/');
    }
  }, [user, navigate]);

  function handleModeChange(nextMode) {
    setMode(nextMode);
    setError('');
    if (nextMode === 'register' && role === 'admin') {
      setRole('student');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const signedInUser =
        mode === 'register'
          ? await register({ name, email, phone, password, role })
          : await login({ email, password, role, rememberMe });
      navigate(ROLE_DESTINATIONS[signedInUser.role] || '/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const visibleRoles = mode === 'login' ? ['student', 'owner', 'admin'] : ['student', 'owner'];

  return (
    <section className="auth-hero-section">
      <img src={authBackdrop} alt="" className="auth-hero-photo" aria-hidden="true" />
      <div className="auth-hero-scrim" aria-hidden="true" />
      <div className="auth-hero-corner" aria-hidden="true" />
      <div className="auth-hero-orb" aria-hidden="true" />

      <div className="container auth-grid">
        <div className="auth-story">
          <h1 className="auth-story-title">
            Find your perfect <br />
            stay in{' '}
            <span className="auth-city-accent">
              Bengaluru
              <svg className="auth-city-underline" viewBox="0 0 220 14" fill="none" aria-hidden="true">
                <path
                  d="M4 10C62 2.5 154 2 216 9"
                  stroke="currentColor"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>

          <p className="auth-story-sub">
            Discover verified PGs, hostels and co-living spaces near you.
          </p>

          <div className="auth-trust-row">
            <span className="auth-trust-item">
              <span className="auth-trust-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M12 3L19 6V11.5C19 16.2 15.9 20.1 12 21.5C8.1 20.1 5 16.2 5 11.5V6L12 3Z"
                    stroke="currentColor"
                    strokeWidth="1.75"
                  />
                  <path d="M9 12L11 14L15 10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                </svg>
              </span>
              <span>Trusted Listings</span>
            </span>

            <span className="auth-trust-item">
              <span className="auth-trust-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M13 2L5 14H12L11 22L19 10H12L13 2Z"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span>Direct Owner Contact</span>
            </span>

            <span className="auth-trust-item">
              <span className="auth-trust-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M12 21C16 17 19 13.4 19 9.5C19 5.6 15.9 2.5 12 2.5C8.1 2.5 5 5.6 5 9.5C5 13.4 8 17 12 21Z"
                    stroke="currentColor"
                    strokeWidth="1.75"
                  />
                  <circle cx="12" cy="9.5" r="2.5" stroke="currentColor" strokeWidth="1.75" />
                </svg>
              </span>
              <span>Prime Locations</span>
            </span>
          </div>

          <svg className="auth-skyline" viewBox="0 0 420 90" fill="none" aria-hidden="true">
            <path
              d="M12 86H408M38 86V56H92V86M50 56V42H80V56M108 86V48H154V86M154 86V36H266V86M190 36V24C190 14 230 14 230 24V36M210 15V6M266 86V48H312V86M328 86V56H382V86M340 56V42H370V56"
              stroke="currentColor"
              strokeWidth="1.35"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <div className="auth-card">
          <div className="auth-card-brand">
            <span className="auth-card-brand-icon" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 10.5L12 4L20 10.5V20H14.5V14H9.5V20H4V10.5Z"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="auth-card-brand-name">Stayora</span>
          </div>

          <div className="auth-card-head">
            <h1>{mode === 'login' ? 'Welcome Back!' : 'Create Account'}</h1>
            <p>
              {mode === 'login'
                ? 'Sign in to find your perfect PG'
                : 'Register to book PGs or list your Bengaluru property'}
            </p>
          </div>

          <div className="auth-role-wrap">
            <span className="auth-field-label">Account role</span>
            <div
              className={`auth-role-group ${mode === 'register' ? 'auth-role-group--two' : ''}`}
              role="radiogroup"
              aria-label="Account role"
            >
              {visibleRoles.map((item) => {
                const active = role === item;
                return (
                  <button
                    key={item}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`auth-role-btn ${active ? 'is-active' : ''}`}
                    onClick={() => setRole(item)}
                  >
                    <RoleIcon role={item} />
                    <span>{ROLE_LABELS[item]}</span>
                    {active && <span className="auth-role-dot" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {mode === 'register' && (
              <>
                <label className="auth-field">
                  <span className="auth-field-label">Full name *</span>
                  <div className="auth-input-shell">
                    <span className="auth-input-icon" aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.75" />
                        <path d="M5 20C5 16.7 8.1 14 12 14C15.9 14 19 16.7 19 20" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                      </svg>
                    </span>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={role === 'owner' ? 'Property owner name' : 'Student full name'}
                    />
                  </div>
                </label>

                <label className="auth-field">
                  <span className="auth-field-label">Phone number</span>
                  <div className="auth-input-shell">
                    <span className="auth-input-icon" aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M22 16.9V19.9C22 21 21.1 21.9 20 21.9C11.2 21.4 2.6 12.8 2.1 4C2.1 2.9 3 2 4.1 2H7.1C8 2 8.8 2.6 9 3.5L9.7 6.5C9.9 7.2 9.6 8 9 8.5L7.4 9.7C8.8 12.6 11.4 15.2 14.3 16.6L15.5 15C16 14.4 16.8 14.1 17.5 14.3L20.5 15C21.4 15.2 22 16 22 16.9Z"
                          stroke="currentColor"
                          strokeWidth="1.75"
                        />
                      </svg>
                    </span>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="98450 00000"
                    />
                  </div>
                </label>
              </>
            )}

            <label className="auth-field">
              <span className="auth-field-label">Email address *</span>
              <div className="auth-input-shell">
                <span className="auth-input-icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.75" />
                    <path d="M4 7L12 13L20 7" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
                  </svg>
                </span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    role === 'admin'
                      ? 'admin@stayora.local'
                      : role === 'owner'
                        ? 'owner@stayora.local'
                        : 'you@example.com'
                  }
                />
              </div>
            </label>

            <label className="auth-field">
              <span className="auth-field-label">Password *</span>
              <div className="auth-input-shell">
                <span className="auth-input-icon" aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <rect x="4" y="11" width="16" height="10" rx="2" stroke="currentColor" strokeWidth="1.75" />
                    <path d="M8 11V7C8 4.8 9.8 3 12 3C14.2 3 16 4.8 16 7V11" stroke="currentColor" strokeWidth="1.75" />
                  </svg>
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' ? 6 : 1}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'}
                />
                <button
                  type="button"
                  className="auth-show-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      d="M2 12C4.6 7.5 8 5.5 12 5.5C16 5.5 19.4 7.5 22 12C19.4 16.5 16 18.5 12 18.5C8 18.5 4.6 16.5 2 12Z"
                      stroke="currentColor"
                      strokeWidth="1.75"
                    />
                    <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.75" />
                  </svg>
                  <span>{showPassword ? 'Hide' : 'Show'}</span>
                </button>
              </div>
            </label>

            {mode === 'login' && (
              <div className="auth-meta-row">
                <label className="auth-remember-label">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span>Keep me signed in</span>
                </label>
              </div>
            )}

            {error && (
              <p className="auth-error-banner" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="auth-submit-btn" disabled={busy}>
              <span>
                {busy
                  ? 'Please wait…'
                  : mode === 'register'
                    ? `Create ${ROLE_LABELS[role]} account`
                    : `Sign in as ${ROLE_LABELS[role]}`}
              </span>
              {!busy && (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M5 12H19M13 6L19 12L13 18"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          </form>

          <div className="auth-switch-row">
            <span>{mode === 'login' ? "Don't have an account?" : 'Already have an account?'}</span>
            <button
              type="button"
              className="auth-switch-btn"
              onClick={() => handleModeChange(mode === 'login' ? 'register' : 'login')}
            >
              {mode === 'login' ? 'Create account' : 'Sign in'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
