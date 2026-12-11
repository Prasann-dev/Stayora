import { lazy, Suspense } from 'react';
import { AuthProvider } from './context/AuthContext.jsx';
import { StayoraProvider, useStayora } from './context/StayoraContext.jsx';
import MainLayout from './layouts/MainLayout.jsx';
import HomePage from './pages/HomePage.jsx';

const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));
const AuthPage = lazy(() => import('./pages/AuthPage.jsx'));
const CalculatorPage = lazy(() => import('./pages/CalculatorPage.jsx'));
const CityListingsPage = lazy(() => import('./pages/CityListingsPage.jsx'));
const ComparePage = lazy(() => import('./pages/ComparePage.jsx'));
const InfoPage = lazy(() => import('./pages/InfoPage.jsx'));
const ListPgPage = lazy(() => import('./pages/ListPgPage.jsx'));
const MatchPage = lazy(() => import('./pages/MatchPage.jsx'));
const PgDetailsPage = lazy(() => import('./pages/PgDetailsPage.jsx'));
const SavedPage = lazy(() => import('./pages/SavedPage.jsx'));
const StudentDashboardPage = lazy(() => import('./pages/StudentDashboardPage.jsx'));

function PageFallback() {
  return (
    <div className="container" style={{ paddingBlock: '3rem', textAlign: 'center', color: 'var(--color-ink-secondary)' }}>
      Loading page…
    </div>
  );
}

function StayoraRouter() {
  const { route } = useStayora();

  if (route.view === 'auth') {
    return <AuthPage />;
  }
  if (route.view === 'student') {
    return <StudentDashboardPage />;
  }
  if (route.view === 'city') {
    return (
      <CityListingsPage
        city={route.city}
        initialArea={route.area}
        initialGender={route.genderType}
      />
    );
  }
  if (route.view === 'detail' && route.pgId) {
    return <PgDetailsPage pgId={route.pgId} />;
  }
  if (route.view === 'saved') {
    return <SavedPage />;
  }
  if (route.view === 'compare') {
    return <ComparePage />;
  }
  if (route.view === 'calculator') {
    return <CalculatorPage pgId={route.pgId} />;
  }
  if (route.view === 'match') {
    return <MatchPage />;
  }
  if (route.view === 'list') {
    return <ListPgPage />;
  }
  if (route.view === 'admin') {
    return <AdminPage />;
  }
  if (route.view === 'about' || route.view === 'contact' || route.view === 'privacy') {
    return <InfoPage page={route.view} />;
  }
  return <HomePage />;
}

export default function App() {
  return (
    <AuthProvider>
      <StayoraProvider>
        <MainLayout>
          <Suspense fallback={<PageFallback />}>
            <StayoraRouter />
          </Suspense>
        </MainLayout>
      </StayoraProvider>
    </AuthProvider>
  );
}
