import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { resolveImageUrl } from '../services/roomService';

const FALLBACK_GALLERY_IMAGE =
  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80';

export default function ImageGallery({ images = [], title = 'Room photograph' }) {
  const [activeIndex, setActiveIndex] = useState(0);

  const photoUrls =
    images.length > 0
      ? images.map((img) => resolveImageUrl(img.image_path))
      : [FALLBACK_GALLERY_IMAGE];

  const safeIndex = activeIndex >= photoUrls.length ? 0 : activeIndex;

  const handlePrev = () => {
    setActiveIndex((prev) => (prev === 0 ? photoUrls.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev === photoUrls.length - 1 ? 0 : prev + 1));
  };

  return (
    <div className="gallery-wrapper">
      <div className="gallery-main">
        <img
          src={photoUrls[safeIndex]}
          alt={`${title} - view ${safeIndex + 1}`}
          className="gallery-main-img"
        />

        {photoUrls.length > 1 && (
          <>
            <button
              type="button"
              className="gallery-nav-btn left"
              onClick={handlePrev}
              aria-label="Previous photograph"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="gallery-nav-btn right"
              onClick={handleNext}
              aria-label="Next photograph"
            >
              <ChevronRight size={20} />
            </button>
            <span className="gallery-counter">
              {safeIndex + 1} / {photoUrls.length}
            </span>
          </>
        )}
      </div>

      {photoUrls.length > 1 && (
        <div className="gallery-thumbs">
          {photoUrls.map((url, idx) => (
            <button
              key={`${url}-${idx}`}
              type="button"
              className={`gallery-thumb-btn ${idx === safeIndex ? 'active' : ''}`}
              onClick={() => setActiveIndex(idx)}
            >
              <img src={url} alt={`Thumbnail ${idx + 1}`} className="gallery-thumb-img" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
