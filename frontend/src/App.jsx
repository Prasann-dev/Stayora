import { AuthProvider } from './context/AuthContext.jsx';
import { StayoraProvider, useStayora } from './context/StayoraContext.jsx';
import MainLayout from './layouts/MainLayout.jsx';
import AdminPage from './pages/AdminPage.jsx';
import AuthPage from './pages/AuthPage.jsx';
import CityListingsPage from './pages/CityListingsPage.jsx';
import HomePage from './pages/HomePage.jsx';
import ListPgPage from './pages/ListPgPage.jsx';
import OwnerDashboardPage from './pages/OwnerDashboardPage.jsx';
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
  if (route.view === 'owner') {
    return <OwnerDashboardPage />;
  }
  if (route.view === 'city') {
    return <CityListingsPage city={route.city} initialGender={route.genderType} />;
  }
  if (route.view === 'detail' && route.pgId) {
    return <PgDetailsPage pgId={route.pgId} />;
  }
  if (route.view === 'saved') {
    return <SavedPage />;
  }
  if (route.view === 'list') {
    return <ListPgPage />;
  }
  if (route.view === 'admin') {
    return <AdminPage />;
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
