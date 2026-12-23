import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import RoomForm from '../components/RoomForm';
import { createRoom, uploadRoomImages } from '../services/roomService';

export default function AddRoom() {
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const navigate = useNavigate();

  const handleCreateRoom = async (payload, imageFiles, primaryIndex) => {
    setServerError('');
    setSubmitting(true);
    try {
      const created = await createRoom(payload);
      if (imageFiles.length > 0) {
        await uploadRoomImages(created.room_id, imageFiles, primaryIndex);
      }
      navigate('/owner/dashboard', {
        state: { toast: `Room "${created.room_title}" published successfully!` },
      });
    } catch (err) {
      const detail = err.response?.data?.detail;
      setServerError(
        Array.isArray(detail)
          ? detail[0]?.msg || 'Please verify your room details.'
          : detail || 'Failed to publish room listing.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <Navbar />

      <main className="dashboard-page">
        <div className="container" style={{ maxWidth: '960px' }}>
          <div className="dashboard-header">
            <div>
              <Link
                to="/owner/dashboard"
                className="btn btn-ghost"
                style={{ paddingLeft: 0, marginBottom: '0.35rem' }}
              >
                <ArrowLeft size={16} />
                Back to Owner Dashboard
              </Link>
              <h1 className="dashboard-title">Add New Room Listing</h1>
              <p className="dashboard-subtitle">
                Fill in your room details, facilities, location, and photographs.
              </p>
            </div>
          </div>

          <RoomForm
            onSubmit={handleCreateRoom}
            submitting={submitting}
            serverError={serverError}
          />
        </div>
      </main>

      <Footer />
    </div>
  );
}
