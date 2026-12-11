import { useStayora } from '../context/StayoraContext.jsx';

const INFO_CONTENT = {
  about: {
    eyebrow: 'About Stayora',
    title: 'A straightforward way to find verified PGs in Bengaluru',
    intro:
      'Stayora helps students and working professionals compare paying guest accommodations across Bengaluru without brokerage fees or inflated claims.',
    sections: [
      {
        heading: 'Verified owner submissions',
        body: 'Property owners submit genuine room photos, monthly rents, sharing options, and verification documents. Listings appear publicly only after an admin review.',
      },
      {
        heading: 'Built for neighborhood clarity',
        body: 'Every PG listing supports OpenStreetMap neighborhood insights for nearby bus stops, metro stations, hospitals, grocery stores, restaurants, and colleges alongside Google Maps location previews.',
      },
    ],
  },
  contact: {
    eyebrow: 'Contact Stayora',
    title: 'Get help with listings, verification, or feedback',
    intro:
      'Reach out to the Stayora support team for PG verification questions, listing corrections, or general assistance in Bengaluru.',
    sections: [
      {
        heading: 'Support & verification desk',
        body: 'Email us at support@stayora.local for owner document verification updates, incorrect PG details, or student safety reports.',
      },
      {
        heading: 'PG owners',
        body: 'Ready to add your property? Use the List your PG wizard to submit your address, coordinates, rent details, photos, and verification document URL directly.',
      },
    ],
  },
  privacy: {
    eyebrow: 'Privacy Policy',
    title: 'How Stayora handles your account and listing information',
    intro:
      'Stayora stores only the information needed to run owner verification, student shortlists, and public PG reviews.',
    sections: [
      {
        heading: 'Account & shortlist data',
        body: 'Passwords are stored using salted hashes, and authentication tokens stay strictly for active session access. Shortlist and comparison selections remain private to your account or browser.',
      },
      {
        heading: 'Public listings & map data',
        body: 'Owner phone numbers and property addresses appear only on approved public listings so students can contact hosts directly. Neighborhood insights are retrieved from OpenStreetMap (ODbL-1.0).',
      },
    ],
  },
};

export default function InfoPage({ page = 'about' }) {
  const { navigate } = useStayora();
  const content = INFO_CONTENT[page] || INFO_CONTENT.about;

  return (
    <section
      className="container"
      style={{ paddingBlock: 'var(--space-10)', maxWidth: '820px', display: 'grid', gap: 'var(--space-5)' }}
    >
      <div
        style={{
          padding: 'var(--space-8)',
          backgroundColor: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-card)',
          display: 'grid',
          gap: 'var(--space-5)',
        }}
      >
        <div style={{ display: 'grid', gap: 'var(--space-2)' }}>
          <span
            style={{
              justifySelf: 'start',
              padding: '0.22rem 0.7rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--color-blush-soft)',
              color: 'var(--color-blush-ink)',
              fontSize: 'var(--text-xs)',
              fontWeight: 700,
            }}
          >
            {content.eyebrow}
          </span>
          <h1 style={{ fontSize: 'var(--text-3xl)', color: 'var(--color-navy)' }}>
            {content.title}
          </h1>
          <p style={{ color: 'var(--color-ink-secondary)', lineHeight: 1.65 }}>
            {content.intro}
          </p>
        </div>

        <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
          {content.sections.map((sec) => (
            <div
              key={sec.heading}
              style={{
                padding: 'var(--space-4)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-bg)',
                border: '1px solid var(--color-border)',
                display: 'grid',
                gap: '0.35rem',
              }}
            >
              <h2 style={{ fontSize: 'var(--text-lg)', color: 'var(--color-navy)' }}>
                {sec.heading}
              </h2>
              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--color-ink-secondary)', lineHeight: 1.6 }}>
                {sec.body}
              </p>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
          <button
            type="button"
            className="empty-reset-btn"
            onClick={() => navigate('/stays')}
          >
            Explore PGs
          </button>
          <button
            type="button"
            className="empty-secondary-btn"
            onClick={() => navigate('/')}
          >
            Back to Home
          </button>
        </div>
      </div>
    </section>
  );
}
