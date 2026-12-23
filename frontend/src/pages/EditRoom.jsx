import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import RoomForm from '../components/RoomForm';
import { useAuth } from '../context/AuthContext';
import {
  deleteRoomImage,
  getRoomById,
  setPrimaryRoomImage,
  updateRoom,
  uploadRoomImages,
} from '../services/roomService';

export default function EditRoom() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [room, setRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');

  const loadRoom = useCallback(async () => {
    setLoading(true);
    setServerError('');
    try {
      const data = await getRoomById(roomId);
      if (user && data.owner_id !== user.user_id) {
        setRoom(null);
        setServerError('You are not authorized to edit another owner\'s listing.');
      } else {
        setRoom(data);
      }
    } catch (err) {
      setServerError(err.response?.data?.detail || 'Could not load room details.');
    } finally {
      setLoading(false);
    }
  }, [roomId, user]);

  useEffect(() => {
    loadRoom();
  }, [loadRoom]);

  const handleUpdateRoom = async (payload, newFiles, primaryIndex) => {
    setServerError('');
    setSubmitting(true);
    try {
      await updateRoom(roomId, payload);
      if (newFiles.length > 0) {
        await uploadRoomImages(roomId, newFiles, primaryIndex);
      }
      navigate('/owner/dashboard', {
        state: { toast: 'Room listing updated successfully!' },
      });
    } catch (err) {
      const detail = err.response?.data?.detail;
      setServerError(
        Array.isArray(detail)
          ? detail[0]?.msg || 'Please verify your room details.'
          : detail || 'Failed to update room listing.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteExistingImage = async (imageId) => {
    setServerError('');
    try {
      await deleteRoomImage(roomId, imageId);
      await loadRoom();
    } catch (err) {
      setServerError(err.response?.data?.detail || 'Failed to delete image.');
    }
  };

  const handleSetPrimaryExistingImage = async (imageId) => {
    setServerError('');
    try {
      const updated = await setPrimaryRoomImage(roomId, imageId);
      setRoom(updated);
    } catch (err) {
      setServerError(err.response?.data?.detail || 'Failed to set primary image.');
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
              <h1 className="dashboard-title">Edit Room Listing</h1>
              <p className="dashboard-subtitle">
                Update pricing, facilities, location, status, or room photographs.
              </p>
            </div>
          </div>

          {loading ? (
            <div className="panel-card" style={{ textAlign: 'center', padding: '3rem' }}>
              Loading room details...
            </div>
          ) : !room ? (
            <div className="alert alert-error">
              <AlertCircle size={18} />
              <span>{serverError || 'Room not found.'}</span>
            </div>
          ) : (
            <RoomForm
              initialData={room}
              isEdit
              onSubmit={handleUpdateRoom}
              onDeleteExistingImage={handleDeleteExistingImage}
              onSetPrimaryExistingImage={handleSetPrimaryExistingImage}
              submitting={submitting}
              serverError={serverError}
            />
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
