import stayoraLogo from '../assets/stayora-logo.png';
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
            <img src={stayoraLogo} alt="Stayora — Find Your Perfect PG in Bengaluru" className="brand-logo-img" />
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
        <div className="container footer-grid">
          <div className="footer-brand-col">
            <span className="footer-logo-badge">
              <img src={stayoraLogo} alt="Stayora" className="footer-logo-img" />
            </span>
            <p className="footer-note">
              Verified paying guest homes across Bengaluru with transparent rents, direct owner contact, and OpenStreetMap neighborhood insights.
            </p>
          </div>

          <div className="footer-col">
            <h3>Explore</h3>
            <div className="footer-link-list">
              <button type="button" className="footer-nav-btn" onClick={() => navigate('/stays')}>
                Explore PGs
              </button>
              <button type="button" className="footer-nav-btn" onClick={() => navigate('/compare')}>
                Compare PGs
              </button>
              <button
                type="button"
                className="footer-nav-btn"
                onClick={() => navigate('/calculator')}
              >
                Expense Calculator
              </button>
              <button type="button" className="footer-nav-btn" onClick={() => navigate('/match')}>
                Stayora Match
              </button>
            </div>
          </div>

          <div className="footer-col">
            <h3>Bengaluru Areas</h3>
            <div className="footer-link-list">
              {['Hebbal', 'Indiranagar', 'Koramangala', 'Whitefield', 'Manyata Tech Park'].map(
                (areaName) => (
                  <button
                    key={areaName}
                    type="button"
                    className="footer-nav-btn"
                    onClick={() => navigate(`/area/${encodeURIComponent(areaName)}`)}
                  >
                    {areaName}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="footer-col">
            <h3>Stayora &amp; Legal</h3>
            <div className="footer-link-list">
              <button type="button" className="footer-nav-btn" onClick={() => navigate('/about')}>
                About
              </button>
              <button type="button" className="footer-nav-btn" onClick={() => navigate('/contact')}>
                Contact
              </button>
              <button type="button" className="footer-nav-btn" onClick={() => navigate('/privacy')}>
                Privacy Policy
              </button>
              <button type="button" className="footer-nav-btn" onClick={() => navigate('/list')}>
                List your PG
              </button>
              <button type="button" className="footer-nav-btn" onClick={() => navigate('/auth')}>
                Sign in
              </button>
            </div>
          </div>
        </div>

        <div className="container footer-bottom-bar">
          <span>&copy; {new Date().getFullYear()} Stayora Bengaluru</span>
          <span>
            Map data via OpenStreetMap (ODbL) &amp;{' '}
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
      </footer>
    </div>
  );
}
