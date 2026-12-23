import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';

const Home = lazy(() => import('./pages/Home'));
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const RoleSelection = lazy(() => import('./pages/RoleSelection'));
const RenterDashboard = lazy(() => import('./pages/RenterDashboard'));
const OwnerDashboard = lazy(() => import('./pages/OwnerDashboard'));
const AddRoom = lazy(() => import('./pages/AddRoom'));
const EditRoom = lazy(() => import('./pages/EditRoom'));
const RoomDetails = lazy(() => import('./pages/RoomDetails'));
const Profile = lazy(() => import('./pages/Profile'));

function PageLoader() {
  return (
    <div
      style={{
        minHeight: '60vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--text-secondary)',
        fontWeight: 600,
      }}
    >
      Loading page...
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/rooms/:roomId" element={<RoomDetails />} />

          <Route
            path="/role-selection"
            element={
              <ProtectedRoute>
                <RoleSelection />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/renter/dashboard"
            element={
              <ProtectedRoute requiredRole="Renter">
                <RenterDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/owner/dashboard"
            element={
              <ProtectedRoute requiredRole="Owner">
                <OwnerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/owner/add-room"
            element={
              <ProtectedRoute requiredRole="Owner">
                <AddRoom />
              </ProtectedRoute>
            }
          />
          <Route
            path="/owner/edit-room/:roomId"
            element={
              <ProtectedRoute requiredRole="Owner">
                <EditRoom />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
