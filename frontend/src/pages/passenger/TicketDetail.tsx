import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import api from '@/lib/api'
import LoadingSpinner from '@/components/LoadingSpinner'

interface Ticket {
    _id: string
    bookingReference: string
    passengerName: string
    fromStop: string
    toStop: string
    fare: number
    seatNumber: string
    qrCode: string
    status: string
    tripId: {
        scheduledDeparture: string
        busId: {
            registrationNumber: string
            model: string
        }
        routeId: {
            name: string
        }
    }
}

export default function TicketDetail() {
    const { ticketId } = useParams()
    const [ticket, setTicket] = useState<Ticket | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    useEffect(() => {
        const fetchTicket = async () => {
            try {
                const res = await api.get(`/tickets/${ticketId}`)
                setTicket(res.data)
            } catch (err) {
                console.error(err)
                setError('Failed to load ticket')
            } finally {
                setLoading(false)
            }
        }

        if (ticketId) fetchTicket()
    }, [ticketId])

    if (loading) return <LoadingSpinner />
    if (error || !ticket) return <div className="container" style={{ paddingTop: '8rem', textAlign: 'center' }}><div className="card" style={{ background: 'var(--md-sys-color-error-container)', color: 'var(--md-sys-color-on-error-container)' }}>{error || 'Ticket not found'}</div></div>

    // Formatting dates
    const departureDate = new Date(ticket.tripId.scheduledDeparture);
    const dateStr = departureDate.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
    const timeStr = departureDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    return (
        <div className="container" style={{ paddingTop: '2rem', paddingBottom: '4rem', display: 'flex', justifyContent: 'center' }}>
            <div style={{ width: '100%', maxWidth: '400px' }}>
                <h1 className="text-center mb-4" style={{ fontSize: '1.5rem', opacity: 0.8 }}>Your Ticket</h1>

                {/* Boarding Pass Card */}
                <div style={{
                    backgroundColor: 'white',
                    borderRadius: '24px',
                    overflow: 'hidden',
                    boxShadow: 'var(--elevation-3)',
                    position: 'relative'
                }}>
                    {/* Header */}
                    <div style={{
                        background: 'linear-gradient(135deg, var(--md-sys-color-primary) 0%, var(--md-sys-color-tertiary) 100%)',
                        padding: '1.5rem',
                        color: 'white',
                        textAlign: 'center'
                    }}>
                        <h2 style={{ fontSize: '1.5rem', color: 'white', marginBottom: '0.25rem' }}>{ticket.tripId.routeId.name}</h2>
                        <div style={{
                            background: 'rgba(255, 255, 255, 0.2)',
                            borderRadius: '50px',
                            padding: '0.25rem 0.75rem',
                            display: 'inline-block',
                            fontSize: '0.75rem',
                            fontWeight: '600',
                            letterSpacing: '0.05em'
                        }}>
                            CONFIRMED
                        </div>
                    </div>

                    {/* Content */}
                    <div style={{ padding: '1.5rem' }}>
                        {/* Route Line */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2rem', position: 'relative' }}>
                            {/* Connector Line */}
                            <div style={{ position: 'absolute', top: '12px', left: '10%', right: '10%', height: '2px', background: 'var(--md-sys-color-surface-variant)', zIndex: 0 }}></div>

                            <div style={{ textAlign: 'left', position: 'relative', zIndex: 1, background: 'white', paddingRight: '0.5rem' }}>
                                <div style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)' }}>FROM</div>
                                <div style={{ fontSize: '1.125rem', fontWeight: 700 }}>{ticket.fromStop}</div>
                                <div style={{ fontSize: '1.5rem', fontWeight: 300, color: 'var(--md-sys-color-primary)' }}>{timeStr}</div>
                            </div>

                            <div style={{ textAlign: 'right', position: 'relative', zIndex: 1, background: 'white', paddingLeft: '0.5rem' }}>
                                <div style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)' }}>TO</div>
                                <div style={{ fontSize: '1.125rem', fontWeight: 700 }}>{ticket.toStop}</div>
                                <div style={{ fontSize: '0.875rem', color: 'var(--md-sys-color-on-surface-variant)' }}>{dateStr}</div>
                            </div>
                        </div>

                        {/* Details Grid */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '2rem', backgroundColor: 'var(--md-sys-color-surface-container)', padding: '1rem', borderRadius: '16px' }}>
                            <div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)' }}>PASSENGER</div>
                                <div style={{ fontWeight: 600 }}>{ticket.passengerName.split(' ')[0]}</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)' }}>SEAT</div>
                                <div style={{ fontWeight: 600, fontSize: '1.25rem' }}>{ticket.seatNumber || 'N/A'}</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)' }}>BUS</div>
                                <div style={{ fontWeight: 600 }}>{ticket.tripId.busId.model}</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)' }}>PRICE</div>
                                <div style={{ fontWeight: 600 }}>₹{ticket.fare}</div>
                            </div>
                        </div>

                        {/* QR Code */}
                        <div style={{ textAlign: 'center', marginBottom: '1rem' }}>
                            <img src={ticket.qrCode} alt="Ticket QR Code" style={{ width: '160px', height: '160px', margin: '0 auto', mixBlendMode: 'multiply' }} />
                        </div>
                        <div style={{ textAlign: 'center', fontSize: '0.75rem', letterSpacing: '0.1em', color: 'var(--md-sys-color-outline)' }}>
                            REF: {ticket.bookingReference}
                        </div>
                    </div>

                    {/* Cutout/Perforation effect */}
                    <div style={{
                        position: 'absolute',
                        bottom: '220px',
                        left: '-12px',
                        width: '24px',
                        height: '24px',
                        background: 'var(--md-sys-color-background)',
                        borderRadius: '50%'
                    }}></div>
                    <div style={{
                        position: 'absolute',
                        bottom: '220px',
                        right: '-12px',
                        width: '24px',
                        height: '24px',
                        background: 'var(--md-sys-color-background)',
                        borderRadius: '50%'
                    }}></div>
                </div>

                <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
                    <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => window.print()}>Save Ticket</button>
                    <Link to="/" className="btn btn-outline" style={{ flex: 1, textAlign: 'center' }}>New Trip</Link>
                </div>
            </div>
        </div>
    )
}
