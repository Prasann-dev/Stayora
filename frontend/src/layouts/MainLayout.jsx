import { useStayora } from '../context/StayoraContext.jsx';
import './MainLayout.css';

export default function MainLayout({ children }) {
  const { route, navigate, savedIds } = useStayora();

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
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4 10.5L12 4L20 10.5V20H14.5V14H9.5V20H4V10.5Z"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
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
            <button
              type="button"
              className={`nav-item ${route.view === 'admin' ? 'is-active' : ''}`}
              onClick={() => navigate('/admin')}
            >
              Admin
            </button>
            <button
              type="button"
              className={`nav-cta ${route.view === 'list' ? 'is-active' : ''}`}
              onClick={() => navigate('/list')}
            >
              List your PG
            </button>
          </nav>
        </div>
      </header>

      <main className="layout-main">{children}</main>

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
