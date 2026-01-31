export default function MyTickets() {
    return (
        <div className="container" style={{ paddingTop: '4rem', paddingBottom: '4rem' }}>
            <h1 className="mb-8 text-center">My Tickets</h1>

            <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--md-sys-color-surface-container-low)',
                borderRadius: '24px',
                padding: '4rem 2rem',
                textAlign: 'center'
            }}>
                <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🎫</div>
                <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>No Active Bookings</h2>
                <p style={{ color: 'var(--md-sys-color-on-surface-variant)', maxWidth: '400px', marginBottom: '2rem' }}>
                    You haven't booked any trips yet. Ready to explore?
                </p>
                <a href="/" className="btn btn-primary">Book a Trip</a>
            </div>
        </div>
    )
}
