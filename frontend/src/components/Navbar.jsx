import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Home, Menu, X, LogOut, User, Bell } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, user, activeRole, hasRole, logout } = useAuth();
  const { notifications, unreadCount, markAllRead } = useNotifications();

  const dashboardPath =
    activeRole === 'Owner' || (!activeRole && hasRole('Owner') && !hasRole('Renter'))
      ? '/owner/dashboard'
      : hasRole('Renter')
      ? '/renter/dashboard'
      : '/role-selection';

  const handleSectionLink = (sectionId) => {
    setMenuOpen(false);
    if (location.pathname !== '/') {
      navigate(`/#${sectionId}`);
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 100);
      return;
    }

    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    setNotifOpen(false);
    await logout();
    navigate('/login');
  };

  const handleToggleNotifs = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next && unreadCount > 0) {
      markAllRead();
    }
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand-logo" onClick={() => setMenuOpen(false)}>
          <span className="brand-icon">
            <Home size={22} />
          </span>
          <span>
            Rent A <span className="brand-accent">Room</span>
          </span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          <Link
            to="/"
            className={`nav-link ${location.pathname === '/' ? 'active' : ''}`}
          >
            Home
          </Link>
          <button
            type="button"
            className="nav-link"
            onClick={() => handleSectionLink('about-us')}
          >
            About Us
          </button>
          <button
            type="button"
            className="nav-link"
            onClick={() => handleSectionLink('contact-us')}
          >
            Contact Us
          </button>
          {isAuthenticated && (
            <>
              <Link
                to={dashboardPath}
                className={`nav-link ${
                  location.pathname.includes('dashboard') ? 'active' : ''
                }`}
              >
                Dashboard
              </Link>
              <Link
                to="/role-selection"
                className={`nav-link ${
                  location.pathname === '/role-selection' ? 'active' : ''
                }`}
              >
                Roles
              </Link>
            </>
          )}
        </nav>

        <div className="nav-actions">
          {isAuthenticated ? (
            <>
              <div className="notif-wrapper">
                <button
                  type="button"
                  className="notif-bell-btn"
                  onClick={handleToggleNotifs}
                  aria-label="Notifications"
                >
                  <Bell size={18} />
                  {unreadCount > 0 && (
                    <span className="notif-badge">{unreadCount}</span>
                  )}
                </button>

                {notifOpen && (
                  <div className="notif-dropdown">
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.6rem' }}>
                      Notifications
                    </div>
                    {notifications.length === 0 ? (
                      <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                        No new real-time notifications yet.
                      </p>
                    ) : (
                      <div style={{ display: 'grid', gap: '0.55rem' }}>
                        {notifications.map((n) => (
                          <div
                            key={n.id}
                            style={{
                              padding: '0.55rem',
                              borderRadius: 'var(--radius-sm)',
                              background: 'var(--background)',
                              border: '1px solid var(--ash-grey)',
                            }}
                          >
                            <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>{n.title}</div>
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                              {n.message}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <Link to="/profile" className="btn btn-outline">
                <User size={16} />
                {user?.full_name?.split(' ')[0] || 'Profile'}
              </Link>
              <button type="button" className="btn btn-primary" onClick={handleLogout}>
                <LogOut size={16} />
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-outline">
                Login
              </Link>
              <Link to="/signup" className="btn btn-primary">
                Signup
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="mobile-menu-btn"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      <div className={`mobile-drawer ${menuOpen ? 'open' : ''}`}>
        <Link to="/" className="nav-link" onClick={() => setMenuOpen(false)}>
          Home
        </Link>
        <button
          type="button"
          className="nav-link"
          style={{ textAlign: 'left' }}
          onClick={() => handleSectionLink('about-us')}
        >
          About Us
        </button>
        <button
          type="button"
          className="nav-link"
          style={{ textAlign: 'left' }}
          onClick={() => handleSectionLink('contact-us')}
        >
          Contact Us
        </button>

        {isAuthenticated ? (
          <>
            <Link
              to={dashboardPath}
              className="nav-link"
              onClick={() => setMenuOpen(false)}
            >
              Dashboard
            </Link>
            <Link
              to="/role-selection"
              className="nav-link"
              onClick={() => setMenuOpen(false)}
            >
              Switch Role
            </Link>
            <div style={{ display: 'flex', gap: '0.75rem', paddingTop: '0.4rem' }}>
              <Link
                to="/profile"
                className="btn btn-outline btn-full"
                onClick={() => setMenuOpen(false)}
              >
                Profile
              </Link>
              <button
                type="button"
                className="btn btn-primary btn-full"
                onClick={handleLogout}
              >
                Logout
              </button>
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', gap: '0.75rem', paddingTop: '0.4rem' }}>
            <Link
              to="/login"
              className="btn btn-outline btn-full"
              onClick={() => setMenuOpen(false)}
            >
              Login
            </Link>
            <Link
              to="/signup"
              className="btn btn-primary btn-full"
              onClick={() => setMenuOpen(false)}
            >
              Signup
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
