import { StayoraProvider, useStayora } from './context/StayoraContext.jsx';
import MainLayout from './layouts/MainLayout.jsx';
import AdminPage from './pages/AdminPage.jsx';
import HomePage from './pages/HomePage.jsx';
import ListPgPage from './pages/ListPgPage.jsx';
import PgDetailsPage from './pages/PgDetailsPage.jsx';
import SavedPage from './pages/SavedPage.jsx';

function StayoraRouter() {
  const { route } = useStayora();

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
    <StayoraProvider>
      <MainLayout>
        <StayoraRouter />
      </MainLayout>
    </StayoraProvider>
  );
}
