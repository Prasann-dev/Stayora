import { useAuth } from '../context/AuthContext.jsx';
import { useStayora } from '../context/StayoraContext.jsx';
import '../styles/dashboard.css';

const ROLE_HOME = {
  student: '/student',
  owner: '/list',
  admin: '/admin',
};

export default function RoleGuardNotice({ requiredRole, title, description }) {
  const { user } = useAuth();
  const { navigate } = useStayora();

  const wrongRole = Boolean(user && user.role !== requiredRole);

  return (
    <section className="container portal-guard-wrap">
      <div className="portal-guard-card">
        <h1>{wrongRole ? 'Access restricted for your account role' : title}</h1>
        <p>
          {wrongRole
            ? `You are signed in as ${user.name} (${user.role}). Only ${requiredRole} accounts can open this workspace.`
            : description}
        </p>
        <div className="portal-row-actions">
          {!user ? (
            <button
              type="button"
              className="portal-btn-primary"
              onClick={() => navigate(`/auth?role=${requiredRole}`)}
            >
              Sign in as {requiredRole}
            </button>
          ) : (
            <button
              type="button"
              className="portal-btn-primary"
              onClick={() => navigate(ROLE_HOME[user.role] || '/')}
            >
              {user.role === 'owner' ? 'Go to List Your PG' : `Go to my ${user.role} dashboard`}
            </button>
          )}
          <button type="button" className="portal-btn-outline" onClick={() => navigate('/')}>
            Browse PGs
          </button>
        </div>
      </div>
    </section>
  );
}
