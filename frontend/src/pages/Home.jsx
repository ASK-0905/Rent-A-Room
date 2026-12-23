import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Search,
  MapPin,
  ShieldCheck,
  Droplets,
  IndianRupee,
  MessageSquare,
  CheckCircle2,
  Building2,
  Mail,
  Phone,
  Send,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import SearchBar from '../components/SearchBar';
import RoomCard from '../components/RoomCard';
import { getAvailableRooms } from '../services/roomService';

export default function Home() {
  const [searchQuery, setSearchQuery] = useState('');
  const [rooms, setRooms] = useState([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    message: '',
  });
  const [contactSubmitted, setContactSubmitted] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    async function loadFeaturedRooms() {
      setLoadingRooms(true);
      try {
        const data = await getAvailableRooms();
        setRooms(data);
      } catch {
        setRooms([]);
      } finally {
        setLoadingRooms(false);
      }
    }
    loadFeaturedRooms();
  }, []);

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = !q
      ? rooms
      : rooms.filter(
          (room) =>
            room.city.toLowerCase().includes(q) ||
            room.locality.toLowerCase().includes(q) ||
            room.room_title.toLowerCase().includes(q)
        );
    return list.slice(0, 6);
  }, [rooms, searchQuery]);

  const handleSearchSubmit = () => {
    const el = document.getElementById('featured-rooms');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleContactSubmit = (e) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.trim() || !contactForm.message.trim()) {
      return;
    }
    setContactSubmitted(true);
    setContactForm({ name: '', email: '', message: '' });
  };

  return (
    <div>
      <Navbar />

      {/* Hero Section */}
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="section-badge">
              <Sparkles size={14} />
              Smart Location-Based Room Discovery
            </span>

            <h1 className="hero-title">
              Find Your Perfect Room, <span>Right Around the Corner.</span>
            </h1>

            <p className="hero-subtitle">
              Discover verified single and shared rental rooms near your current
              location. Compare rent, inspect water and electricity quality, and
              connect directly with room owners&mdash;with zero middlemen.
            </p>

            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              onSubmit={handleSearchSubmit}
              placeholder="Search by city, area, or locality (e.g., Madhapur, Pune)..."
            />

            <div className="hero-stats">
              <div>
                <div className="hero-stat-value">100% Direct</div>
                <div className="hero-stat-label">Owner-to-Renter Connect</div>
              </div>
              <div>
                <div className="hero-stat-value">Live GPS</div>
                <div className="hero-stat-label">Distance &amp; Map Markers</div>
              </div>
              <div>
                <div className="hero-stat-value">Verified Info</div>
                <div className="hero-stat-label">Water &amp; Power Ratings</div>
              </div>
            </div>
          </div>

          <div className="hero-visual-card">
            <img
              src="https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=900&q=80"
              alt="Modern bright rental room interior"
              className="hero-visual-img"
            />
            <div className="hero-visual-meta">
              <div>
                <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text)' }}>
                  Ready to Move In
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <MapPin size={14} color="var(--primary-orange)" />
                  Explore rooms near your workplace or campus
                </div>
              </div>
              <Link to="/signup" className="btn btn-primary">
                Get Started
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Rooms Section */}
      <section id="featured-rooms" className="section">
        <div className="container">
          <div className="section-header">
            <span className="section-badge">Featured Rooms</span>
            <h2 className="section-title">Explore Available Rooms Nearby</h2>
            <p className="section-subtitle">
              Live listings from Rent A Room owners with transparent monthly rent,
              utility quality, and locality details.
            </p>
          </div>

          {loadingRooms ? (
            <div className="rooms-grid">
              <div className="skeleton-card" />
              <div className="skeleton-card" />
              <div className="skeleton-card" />
            </div>
          ) : filteredRooms.length > 0 ? (
            <div className="rooms-grid">
              {filteredRooms.map((room) => (
                <RoomCard
                  key={room.room_id}
                  room={room}
                  onViewDetails={(id) => navigate(`/rooms/${id}`)}
                />
              ))}
            </div>
          ) : (
            <div
              className="feature-card"
              style={{ textAlign: 'center', maxWidth: '560px', margin: '0 auto' }}
            >
              <h3 className="feature-title">
                {searchQuery.trim()
                  ? `No available rooms match "${searchQuery}"`
                  : 'No rooms listed yet'}
              </h3>
              <p className="feature-desc" style={{ marginBottom: '1.15rem' }}>
                {searchQuery.trim()
                  ? 'Try another city or locality, or reset your search.'
                  : 'Are you a room owner? Sign up and publish the first available room listing.'}
              </p>
              {searchQuery.trim() ? (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setSearchQuery('')}
                >
                  Reset Search
                </button>
              ) : (
                <Link to="/signup" className="btn btn-primary">
                  List Your Room
                </Link>
              )}
            </div>
          )}
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="section section-muted">
        <div className="container">
          <div className="section-header">
            <span className="section-badge">How It Works</span>
            <h2 className="section-title">From Search to Keys in 3 Simple Steps</h2>
            <p className="section-subtitle">
              Whether you are looking for a room or listing your spare property,
              getting started takes less than two minutes.
            </p>
          </div>

          <div className="steps-grid">
            <div className="feature-card">
              <div className="feature-icon">
                <Building2 size={24} />
              </div>
              <h3 className="feature-title">1. Register &amp; Pick Your Role</h3>
              <p className="feature-desc">
                Create one account and choose to browse as a Renter, publish
                properties as an Owner, or switch between both dashboards anytime.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon">
                <Search size={24} />
              </div>
              <h3 className="feature-title">2. Discover Near Your Location</h3>
              <p className="feature-desc">
                Allow browser GPS or search any locality to view nearby rooms on
                an interactive map, sorted by distance and filtered by budget.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon">
                <MessageSquare size={24} />
              </div>
              <h3 className="feature-title">3. Contact Owner Directly</h3>
              <p className="feature-desc">
                Inspect photos, water and electricity ratings, and send an enquiry,
                call, or WhatsApp message straight to the room owner.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* About Us & Why Choose Us Section */}
      <section id="about-us" className="section">
        <div className="container">
          <div className="section-header">
            <span className="section-badge">Why Choose Us</span>
            <h2 className="section-title">Built for Real-World Room Renting</h2>
            <p className="section-subtitle">
              Rent A Room bridges the trust gap between renters and owners with
              practical details that actually matter every day.
            </p>
          </div>

          <div className="why-grid">
            <div className="feature-card">
              <div className="feature-icon">
                <MapPin size={22} />
              </div>
              <h3 className="feature-title">Accurate Coordinates</h3>
              <p className="feature-desc">
                Owners pin exact room coordinates so renters see real kilometre
                distances before scheduling a visit.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon">
                <Droplets size={22} />
              </div>
              <h3 className="feature-title">Utility Transparency</h3>
              <p className="feature-desc">
                Every listing clearly states Water Supply and Electricity quality
                (Bad / Good / Best) plus Wi-Fi, parking, and furnishing.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon">
                <IndianRupee size={22} />
              </div>
              <h3 className="feature-title">Zero Brokerage</h3>
              <p className="feature-desc">
                Connect directly with room owners, see upfront security deposits,
                and filter by negotiable rent options.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon">
                <ShieldCheck size={22} />
              </div>
              <h3 className="feature-title">Live Availability</h3>
              <p className="feature-desc">
                Owners mark rooms rented in one click so unavailable rooms stay
                out of active renter searches.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Us Section */}
      <section id="contact-us" className="section section-muted">
        <div className="container">
          <div className="section-header">
            <span className="section-badge">Contact Us</span>
            <h2 className="section-title">Have Questions? Let&apos;s Talk</h2>
            <p className="section-subtitle">
              Reach out to our team for support with listings, onboarding, or
              platform feedback.
            </p>
          </div>

          <div className="contact-grid">
            <div className="contact-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1.5rem' }}>
              <div>
                <h3 style={{ fontSize: '1.35rem', fontWeight: 700, marginBottom: '0.65rem' }}>
                  Rent A Room Support Desk
                </h3>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
                  Need help finding a verified room or managing your owner listings?
                  Send us a message or reach us directly via email and phone.
                </p>

                <div style={{ display: 'grid', gap: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                    <span className="feature-icon" style={{ marginBottom: 0, width: 42, height: 42 }}>
                      <Mail size={19} />
                    </span>
                    <div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Email</div>
                      <div style={{ fontWeight: 600 }}>support@rentaroom.in</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                    <span className="feature-icon" style={{ marginBottom: 0, width: 42, height: 42 }}>
                      <Phone size={19} />
                    </span>
                    <div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Helpline</div>
                      <div style={{ fontWeight: 600 }}>+91 98765 43210</div>
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ background: 'var(--light-orange)', border: '1px solid var(--orange-border)', borderRadius: 'var(--radius-md)', padding: '1rem 1.25rem' }}>
                <div style={{ fontWeight: 700, color: 'var(--primary-orange)', marginBottom: '0.25rem' }}>
                  Own a spare room?
                </div>
                <p style={{ fontSize: '0.9rem', color: 'var(--dark-ash)', marginBottom: '0.75rem' }}>
                  Create your free owner profile and publish your room with photos in minutes.
                </p>
                <Link to="/signup" className="btn btn-primary">
                  List Your Room
                </Link>
              </div>
            </div>

            <div className="contact-card">
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '1rem' }}>
                Send Us a Message
              </h3>

              {contactSubmitted && (
                <div className="alert alert-success">
                  <CheckCircle2 size={18} />
                  <span>Thank you! Your message has been received by our support team.</span>
                </div>
              )}

              <form onSubmit={handleContactSubmit}>
                <div className="form-group">
                  <label className="form-label" htmlFor="contact-name">Your Name</label>
                  <input
                    id="contact-name"
                    type="text"
                    className="form-input no-icon"
                    placeholder="Enter your full name"
                    value={contactForm.name}
                    onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="contact-email">Email Address</label>
                  <input
                    id="contact-email"
                    type="email"
                    className="form-input no-icon"
                    placeholder="you@example.com"
                    value={contactForm.email}
                    onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="contact-message">Message</label>
                  <textarea
                    id="contact-message"
                    rows={4}
                    className="form-input no-icon"
                    placeholder="How can we help you?"
                    value={contactForm.message}
                    onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                    required
                  />
                </div>

                <button type="submit" className="btn btn-primary btn-full">
                  <Send size={16} />
                  Send Message
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
