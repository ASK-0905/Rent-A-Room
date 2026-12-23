import { useState } from 'react';
import { Link } from 'react-router-dom';
import { User, Phone, Mail, Save, CheckCircle2, AlertCircle, Shield } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';

export default function Profile() {
  const { user, saveProfile, selectRole, hasRole } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phoneNumber, setPhoneNumber] = useState(user?.phone_number || '');
  const [saving, setSaving] = useState(false);
  const [roleLoading, setRoleLoading] = useState('');
  const [status, setStatus] = useState(null);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setStatus(null);
    if (fullName.trim().length < 2) {
      setStatus({ type: 'error', text: 'Full name must be at least 2 characters.' });
      return;
    }
    if (phoneNumber.replace(/\D/g, '').length < 10) {
      setStatus({ type: 'error', text: 'Please enter a valid mobile number.' });
      return;
    }

    setSaving(true);
    try {
      await saveProfile({
        full_name: fullName.trim(),
        phone_number: phoneNumber.trim(),
      });
      setStatus({ type: 'success', text: 'Profile updated successfully.' });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err.response?.data?.detail || 'Failed to update profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEnableRole = async (roleName) => {
    setStatus(null);
    setRoleLoading(roleName);
    try {
      await selectRole(roleName);
      setStatus({
        type: 'success',
        text: `${roleName} role is now active on your account.`,
      });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err.response?.data?.detail || `Failed to activate ${roleName} role.`,
      });
    } finally {
      setRoleLoading('');
    }
  };

  return (
    <div>
      <Navbar />

      <main className="dashboard-page">
        <div className="container" style={{ maxWidth: '860px' }}>
          <div className="dashboard-header">
            <div>
              <span className="section-badge">Account Settings</span>
              <h1 className="dashboard-title">My Profile &amp; Roles</h1>
              <p className="dashboard-subtitle">
                Update your contact details and manage your Renter / Owner access.
              </p>
            </div>

            <Link to="/role-selection" className="btn btn-outline">
              Back to Role Selection
            </Link>
          </div>

          {status && (
            <div className={`alert ${status.type === 'error' ? 'alert-error' : 'alert-success'}`}>
              {status.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
              <span>{status.text}</span>
            </div>
          )}

          <div className="role-grid" style={{ marginTop: 0 }}>
            <div className="panel-card">
              <h2 className="feature-title" style={{ marginBottom: '1rem' }}>
                Personal Information
              </h2>

              <form onSubmit={handleProfileSave}>
                <div className="form-group">
                  <label className="form-label" htmlFor="profile-name">Full Name</label>
                  <div className="input-wrapper">
                    <span className="input-icon"><User size={18} /></span>
                    <input
                      id="profile-name"
                      type="text"
                      className="form-input"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="profile-email">Email Address</label>
                  <div className="input-wrapper">
                    <span className="input-icon"><Mail size={18} /></span>
                    <input
                      id="profile-email"
                      type="email"
                      className="form-input"
                      value={user?.email || ''}
                      disabled
                      style={{ backgroundColor: 'var(--ash-light)', cursor: 'not-allowed' }}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="profile-phone">Mobile Number</label>
                  <div className="input-wrapper">
                    <span className="input-icon"><Phone size={18} /></span>
                    <input
                      id="profile-phone"
                      type="tel"
                      className="form-input"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <button type="submit" className="btn btn-primary btn-full" disabled={saving}>
                  <Save size={16} />
                  {saving ? 'Saving Changes...' : 'Save Profile'}
                </button>
              </form>
            </div>

            <div className="panel-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <Shield size={20} color="var(--primary-orange)" />
                <h2 className="feature-title" style={{ marginBottom: 0 }}>Active Roles</h2>
              </div>
              <p className="feature-desc" style={{ marginBottom: '1.25rem' }}>
                Your account can hold both Renter and Owner roles simultaneously.
              </p>

              <div style={{ display: 'grid', gap: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.9rem 1rem', border: '1px solid var(--ash-grey)', borderRadius: 'var(--radius-sm)' }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>Renter</div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      Search &amp; enquire about rooms
                    </div>
                  </div>
                  {hasRole('Renter') ? (
                    <Link to="/renter/dashboard" className="btn btn-outline">
                      Open Dashboard
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={Boolean(roleLoading)}
                      onClick={() => handleEnableRole('Renter')}
                    >
                      {roleLoading === 'Renter' ? 'Activating...' : 'Activate'}
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.9rem 1rem', border: '1px solid var(--ash-grey)', borderRadius: 'var(--radius-sm)' }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>Owner</div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      Publish &amp; manage room listings
                    </div>
                  </div>
                  {hasRole('Owner') ? (
                    <Link to="/owner/dashboard" className="btn btn-outline">
                      Open Dashboard
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={Boolean(roleLoading)}
                      onClick={() => handleEnableRole('Owner')}
                    >
                      {roleLoading === 'Owner' ? 'Activating...' : 'Activate'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
