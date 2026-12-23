import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  Building2,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';

export default function RoleSelection() {
  const { user, selectRole, hasRole } = useAuth();
  const [loadingRole, setLoadingRole] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const notice = location.state?.notice;

  const handleChooseRole = async (roleName) => {
    setError('');
    setLoadingRole(roleName);
    try {
      await selectRole(roleName);
      navigate(
        roleName === 'Owner' ? '/owner/dashboard' : '/renter/dashboard',
        { replace: true }
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          'Could not save your role selection. Please try again.'
      );
    } finally {
      setLoadingRole('');
    }
  };

  return (
    <div>
      <Navbar />

      <main className="auth-page" style={{ alignItems: 'flex-start', paddingTop: '3.5rem' }}>
        <div className="container" style={{ maxWidth: '920px' }}>
          <div className="section-header" style={{ marginBottom: '2rem' }}>
            <span className="section-badge">
              <Sparkles size={14} />
              Choose Your Workspace
            </span>
            <h1 className="section-title">
              Welcome, {user?.full_name}! How would you like to use Rent A Room?
            </h1>
            <p className="section-subtitle">
              Pick a role to open its dedicated dashboard. You can enable both
              Renter and Owner roles on your account and switch anytime.
            </p>
          </div>

          {notice && (
            <div className="alert alert-info" style={{ maxWidth: '680px', margin: '0 auto 1.25rem' }}>
              <AlertCircle size={18} color="var(--primary-orange)" />
              <span>{notice}</span>
            </div>
          )}

          {error && (
            <div className="alert alert-error" style={{ maxWidth: '680px', margin: '0 auto 1.25rem' }}>
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          <div className="role-grid">
            <div className={`role-card ${hasRole('Renter') ? 'active' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <Search size={24} />
                </div>
                {hasRole('Renter') && (
                  <span className="badge badge-orange">
                    <CheckCircle2 size={13} />
                    Active Role
                  </span>
                )}
              </div>

              <h2 style={{ fontSize: '1.35rem', fontWeight: 800 }}>Rent a Room</h2>
              <p className="feature-desc">
                Discover verified single and shared rooms near your location,
                compare rent &amp; utilities, view maps, and contact owners directly.
              </p>

              <ul style={{ paddingLeft: '1.1rem', color: 'var(--dark-ash)', fontSize: '0.9rem', display: 'grid', gap: '0.35rem' }}>
                <li>GPS &amp; locality-based nearby room search</li>
                <li>Filter by rent, water/power quality, parking &amp; more</li>
                <li>Send enquiries, call, or WhatsApp owners</li>
              </ul>

              <button
                type="button"
                className="btn btn-primary btn-lg btn-full"
                style={{ marginTop: 'auto' }}
                disabled={Boolean(loadingRole)}
                onClick={() => handleChooseRole('Renter')}
              >
                {loadingRole === 'Renter'
                  ? 'Opening Renter Dashboard...'
                  : hasRole('Renter')
                  ? 'Go to Renter Dashboard'
                  : 'Continue as Renter'}
                <ArrowRight size={18} />
              </button>
            </div>

            <div className={`role-card ${hasRole('Owner') ? 'active' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div className="feature-icon" style={{ marginBottom: 0 }}>
                  <Building2 size={24} />
                </div>
                {hasRole('Owner') && (
                  <span className="badge badge-orange">
                    <CheckCircle2 size={13} />
                    Active Role
                  </span>
                )}
              </div>

              <h2 style={{ fontSize: '1.35rem', fontWeight: 800 }}>List Your Room</h2>
              <p className="feature-desc">
                Publish your rental room with photos, facility ratings, exact map
                coordinates, and manage enquiries &amp; room availability.
              </p>

              <ul style={{ paddingLeft: '1.1rem', color: 'var(--dark-ash)', fontSize: '0.9rem', display: 'grid', gap: '0.35rem' }}>
                <li>Upload multiple room photographs</li>
                <li>Pin your room location on an interactive map</li>
                <li>Toggle Available / Rented status anytime</li>
              </ul>

              <button
                type="button"
                className="btn btn-primary btn-lg btn-full"
                style={{ marginTop: 'auto' }}
                disabled={Boolean(loadingRole)}
                onClick={() => handleChooseRole('Owner')}
              >
                {loadingRole === 'Owner'
                  ? 'Opening Owner Dashboard...'
                  : hasRole('Owner')
                  ? 'Go to Owner Dashboard'
                  : 'Continue as Owner'}
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
