import { AuthProvider } from './context/AuthContext.jsx';
import { StayoraProvider, useStayora } from './context/StayoraContext.jsx';
import MainLayout from './layouts/MainLayout.jsx';
import AdminPage from './pages/AdminPage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import CalculatorPage from './pages/CalculatorPage.jsx';
import CityListingsPage from './pages/CityListingsPage.jsx';
import ComparePage from './pages/ComparePage.jsx';
import HomePage from './pages/HomePage.jsx';
import InfoPage from './pages/InfoPage.jsx';
import ListPgPage from './pages/ListPgPage.jsx';
import MatchPage from './pages/MatchPage.jsx';
import PgDetailsPage from './pages/PgDetailsPage.jsx';
import SavedPage from './pages/SavedPage.jsx';
import StudentDashboardPage from './pages/StudentDashboardPage.jsx';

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
          <StayoraRouter />
        </MainLayout>
      </StayoraProvider>
    </AuthProvider>
  );
}
