import './PgMap.css';

export default function PgMap({
  lat = null,
  lng = null,
  query = '',
  height = '280px',
  title = 'PG location on Google Maps',
}) {
  const hasCoords = typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng);
  const target = hasCoords ? `${lat},${lng}` : query.trim();

  if (!target) {
    return null;
  }

  const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(target)}&z=15&output=embed`;

  return (
    <div className="stayora-map" style={{ height }}>
      <iframe
        title={title}
        src={embedUrl}
        className="stayora-map-frame"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
    </div>
  );
}
