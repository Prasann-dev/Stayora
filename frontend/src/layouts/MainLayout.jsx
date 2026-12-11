import { useAuth } from '../context/AuthContext.jsx';
import { useStayora } from '../context/StayoraContext.jsx';
import './MainLayout.css';

export default function MainLayout({ children }) {
  const {
    route,
    navigate,
    savedIds,
    compareIds,
    compareNotice,
    clearCompare,
  } = useStayora();
  const { user, logout } = useAuth();

  return (
    <div className="layout-shell">
      <header className="site-header">
        <div className="container header-inner">
          <button
            type="button"
            className="brand-link"
            onClick={() => navigate('/')}
            aria-label="Stayora home"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M3 10.5L12 3.5L21 10.5V20C21 20.55 20.55 21 20 21H14.5V14.5H9.5V21H4C3.45 21 3 20.55 3 20V10.5Z"
                fill="currentColor"
              />
              <rect x="10.2" y="8" width="3.6" height="3.2" rx="0.6" fill="#FFFFFF" />
            </svg>
            <span className="brand-wordmark">Stayora</span>
          </button>

          <nav className="header-nav" aria-label="Primary navigation">
            <button
              type="button"
              className={`nav-item ${route.view === 'home' ? 'is-active' : ''}`}
              onClick={() => navigate('/')}
            >
              Browse PGs
            </button>

            {(!user || user.role === 'student') && (
              <button
                type="button"
                className={`nav-item ${route.view === 'saved' ? 'is-active' : ''}`}
                onClick={() => navigate('/saved')}
              >
                Shortlist
                {savedIds.length > 0 && (
                  <span className="nav-count" aria-label={`${savedIds.length} saved`}>
                    {savedIds.length}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              className={`nav-item ${route.view === 'compare' ? 'is-active' : ''}`}
              onClick={() => navigate('/compare')}
            >
              Compare
              {compareIds.length > 0 && (
                <span className="nav-count" aria-label={`${compareIds.length} selected to compare`}>
                  {compareIds.length}
                </span>
              )}
            </button>

            <button
              type="button"
              className={`nav-item ${route.view === 'calculator' ? 'is-active' : ''}`}
              onClick={() => navigate('/calculator')}
            >
              Calculator
            </button>

            <button
              type="button"
              className={`nav-item ${route.view === 'match' ? 'is-active' : ''}`}
              onClick={() => navigate('/match')}
            >
              Stayora Match
            </button>

            {user?.role === 'student' && (
              <button
                type="button"
                className={`nav-item ${route.view === 'student' ? 'is-active' : ''}`}
                onClick={() => navigate('/student')}
              >
                Student Dashboard
              </button>
            )}

            {user?.role === 'owner' && (
              <button
                type="button"
                className={`nav-item ${route.view === 'owner' ? 'is-active' : ''}`}
                onClick={() => navigate('/owner')}
              >
                Owner Dashboard
              </button>
            )}

            {user?.role === 'admin' && (
              <button
                type="button"
                className={`nav-item ${route.view === 'admin' ? 'is-active' : ''}`}
                onClick={() => navigate('/admin')}
              >
                Admin Console
              </button>
            )}

            {!user ? (
              <>
                <button
                  type="button"
                  className={`nav-item ${route.view === 'auth' ? 'is-active' : ''}`}
                  onClick={() => navigate('/auth')}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  className={`nav-cta ${route.view === 'list' ? 'is-active' : ''}`}
                  onClick={() => navigate('/list')}
                >
                  List your PG
                </button>
              </>
            ) : (
              <>
                {user.role === 'owner' && (
                  <button
                    type="button"
                    className={`nav-cta ${route.view === 'list' ? 'is-active' : ''}`}
                    onClick={() => navigate('/list')}
                  >
                    List your PG
                  </button>
                )}
                <button
                  type="button"
                  className="nav-item"
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                >
                  Sign out ({user.name.split(' ')[0]})
                </button>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="layout-main">{children}</main>

      {(compareIds.length > 0 || compareNotice) && route.view !== 'compare' && (
        <aside className="compare-tray" aria-label="PG comparison selection">
          <div className="container compare-tray-inner">
            <div className="compare-tray-info">
              <strong>{compareIds.length} / 3 PGs selected</strong>
              <span>
                {compareNotice ||
                  (compareIds.length === 1
                    ? 'Select up to 2 more PGs to compare side by side.'
                    : 'Ready to compare rent, deposit, food, amenities, distance & ratings.')}
              </span>
            </div>
            <div className="compare-tray-actions">
              <button
                type="button"
                className="compare-tray-clear"
                onClick={clearCompare}
              >
                Clear
              </button>
              <button
                type="button"
                className="compare-tray-cta"
                onClick={() => navigate('/compare')}
              >
                Compare ({compareIds.length})
              </button>
            </div>
          </div>
        </aside>
      )}

      <footer className="site-footer">
        <div className="container footer-inner">
          <div>
            <p className="footer-brand">Stayora</p>
            <p className="footer-note">
              Paying guest homes across Bengaluru, stored in MongoDB with owner submissions and open map data.
            </p>
          </div>
          <div className="footer-meta">
            <span>
              Location maps via{' '}
              <a
                href="https://maps.google.com"
                target="_blank"
                rel="noopener noreferrer"
                className="footer-link"
              >
                Google Maps
              </a>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
