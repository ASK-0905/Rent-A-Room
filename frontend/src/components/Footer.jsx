import { Link } from 'react-router-dom';
import { Home, Mail, Phone, MapPin } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Link
              to="/"
              className="brand-logo"
              style={{ color: 'var(--white)', marginBottom: '0.9rem' }}
            >
              <span className="brand-icon">
                <Home size={20} />
              </span>
              <span>
                Rent A <span className="brand-accent">Room</span>
              </span>
            </Link>
            <p style={{ fontSize: '0.92rem', lineHeight: 1.7, maxWidth: '320px' }}>
              Connecting room seekers with verified room owners through transparent
              pricing, utility details, and real-time location discovery.
            </p>
          </div>

          <div>
            <h4 className="footer-heading">Platform</h4>
            <ul className="footer-links">
              <li><Link to="/">Home</Link></li>
              <li><a href="#featured-rooms">Featured Rooms</a></li>
              <li><a href="#how-it-works">How It Works</a></li>
              <li><a href="#about-us">About Us</a></li>
            </ul>
          </div>

          <div>
            <h4 className="footer-heading">Get Started</h4>
            <ul className="footer-links">
              <li><Link to="/signup">Create Account</Link></li>
              <li><Link to="/login">Login</Link></li>
              <li><Link to="/signup">Rent a Room</Link></li>
              <li><Link to="/signup">List Your Room</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="footer-heading">Contact</h4>
            <ul className="footer-links">
              <li style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Mail size={15} color="#FB923C" />
                <span>support@rentaroom.in</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Phone size={15} color="#FB923C" />
                <span>+91 98765 43210</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <MapPin size={15} color="#FB923C" />
                <span>Hyderabad, Bengaluru &amp; Pune</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>&copy; {new Date().getFullYear()} Rent A Room. All rights reserved.</span>
          <span>Built for transparent, location-first room rentals.</span>
        </div>
      </div>
    </footer>
  );
}
