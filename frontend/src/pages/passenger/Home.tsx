import TripList from './TripList'

export default function PassengerHome() {
    return (
        <div className="container" style={{ paddingTop: '4rem', paddingBottom: '4rem' }}>
            <div className="text-center mb-12">
                <span className="badge badge-primary mb-4" style={{ borderRadius: '20px', padding: '0.5rem 1rem', fontSize: '0.85rem' }}>
                    ✨ New Way to Travel
                </span>
                <h1 className="mb-4" style={{ fontSize: '3.5rem', fontWeight: 800, background: 'linear-gradient(135deg, var(--md-sys-color-primary) 0%, var(--md-sys-color-secondary) 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                    Where to next?
                </h1>
                <p style={{ color: 'var(--md-sys-color-on-surface-variant)', fontSize: '1.25rem', maxWidth: '600px', margin: '0 auto' }}>
                    Experience the future of bus travel. Real-time updates, digital twins, and seamless booking.
                </p>
            </div>

            <div style={{ position: 'relative', zIndex: 10 }}>
                <TripList embedded />
            </div>

            {/* Decorative background blur */}
            <div style={{
                position: 'fixed',
                top: '-20%',
                left: '-10%',
                width: '600px',
                height: '600px',
                background: 'var(--md-sys-color-primary-container)',
                filter: 'blur(100px)',
                borderRadius: '50%',
                opacity: 0.4,
                zIndex: -1,
                pointerEvents: 'none'
            }}></div>
            <div style={{
                position: 'fixed',
                bottom: '-20%',
                right: '-10%',
                width: '500px',
                height: '500px',
                background: 'var(--md-sys-color-tertiary-container)',
                filter: 'blur(100px)',
                borderRadius: '50%',
                opacity: 0.4,
                zIndex: -1,
                pointerEvents: 'none'
            }}></div>
        </div>
    )
}
