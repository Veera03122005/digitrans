import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '@/lib/api'
import LoadingSpinner from '@/components/LoadingSpinner'

interface Trip {
    _id: string
    routeId: {
        name: string
        origin: string
        destination: string
        baseFare: number
        estimatedDuration: number
        code: string
    }
    busId: {
        registrationNumber: string
        model: string
        features: {
            hasAC: boolean
            hasWifi: boolean
        }
    }
    scheduledDeparture: string
    scheduledArrival: string
    availableSeats: number
}

interface Props {
    embedded?: boolean
}

export default function TripList({ embedded = false }: Props) {
    const navigate = useNavigate()
    const [trips, setTrips] = useState<Trip[]>([])
    const [loading, setLoading] = useState(true)
    const [filters, setFilters] = useState({
        from: '',
        to: '',
        date: new Date().toISOString().split('T')[0]
    })

    const fetchTrips = async () => {
        setLoading(true)
        try {
            const params = new URLSearchParams()
            if (filters.from) params.append('from', filters.from)
            if (filters.to) params.append('to', filters.to)
            // if (filters.date) params.append('date', filters.date) // Optional date filter

            const response = await api.get(`/trips?${params.toString()}`)
            setTrips(response.data)
        } catch (error) {
            console.error('Error fetching trips:', error)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchTrips()
    }, [])

    const handleVoiceSearch = () => {
        // @ts-ignore
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            alert('Voice search not supported in this browser.');
            return;
        }

        const recognition = new SpeechRecognition();
        recognition.lang = 'en-US';
        recognition.start();

        recognition.onresult = (event: any) => {
            const transcript = event.results[0][0].transcript;

            const toIndex = transcript.toLowerCase().indexOf('to');
            const fromIndex = transcript.toLowerCase().indexOf('from');

            let newFrom = filters.from;
            let newTo = filters.to;

            if (fromIndex !== -1 && toIndex !== -1 && fromIndex < toIndex) {
                newFrom = transcript.substring(fromIndex + 4, toIndex).trim();
                newTo = transcript.substring(toIndex + 2).trim();
            } else if (toIndex !== -1) {
                newTo = transcript.substring(toIndex + 2).trim();
            } else {
                newTo = transcript;
            }

            setFilters(prev => ({ ...prev, from: newFrom, to: newTo }));
        };
    };

    const formatTime = (dateString: string) => {
        return new Date(dateString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }

    const formatDuration = (mins: number) => {
        const hours = Math.floor(mins / 60)
        const minutes = mins % 60
        return `${hours}h ${minutes}m`
    }

    return (
        <div className={embedded ? "" : "container"} style={embedded ? {} : { paddingTop: '2rem' }}>
            {!embedded && <h1 className="mb-4">🚌 Find Your Trip</h1>}

            {/* Search Bar - Floating Card Style */}
            <div className="card mb-4" style={{ padding: '2rem', border: '1px solid var(--md-sys-color-outline-variant)' }}>
                <div className="grid md:grid-cols-4 gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
                    <div className="form-group mb-0">
                        <label className="form-label">From</label>
                        <input
                            type="text"
                            className="form-input"
                            placeholder="Origin City"
                            value={filters.from}
                            onChange={(e) => setFilters({ ...filters, from: e.target.value })}
                        />
                    </div>
                    <div className="form-group mb-0">
                        <label className="form-label">To</label>
                        <input
                            type="text"
                            className="form-input"
                            placeholder="Destination City"
                            value={filters.to}
                            onChange={(e) => setFilters({ ...filters, to: e.target.value })}
                        />
                    </div>
                    <div className="form-group mb-0">
                        <label className="form-label">Date</label>
                        <input
                            type="date"
                            className="form-input"
                            value={filters.date}
                            onChange={(e) => setFilters({ ...filters, date: e.target.value })}
                        />
                    </div>
                    <div className="flex items-end gap-2" style={{ height: '56px', marginTop: 'auto' }}>
                        <button className="btn btn-primary" style={{ flex: 1, height: '100%' }} onClick={fetchTrips}>
                            Search
                        </button>
                        <button
                            className="btn btn-secondary"
                            style={{ width: '56px', height: '100%', padding: 0 }}
                            onClick={handleVoiceSearch}
                            title="Voice Search"
                        >
                            🎤
                        </button>
                    </div>
                </div>
            </div>

            {/* Results */}
            {loading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
                    <LoadingSpinner />
                </div>
            ) : trips.length === 0 ? (
                <div className="text-center" style={{ padding: '4rem' }}>
                    <h3 style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>No trips found matching your criteria.</h3>
                </div>
            ) : (
                <div className="flex flex-col gap-4">
                    {trips.map((trip) => (
                        <div key={trip._id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                                {/* Route Info */}
                                <div style={{ flex: 1, width: '100%' }}>
                                    <div className="flex items-center gap-2 mb-4">
                                        <span className="badge badge-primary">{trip.routeId.code}</span>
                                        <h3 style={{ margin: 0 }}>{trip.routeId.name}</h3>
                                    </div>

                                    <div className="flex items-center justify-between" style={{ maxWidth: '500px' }}>
                                        <div className="text-center">
                                            <p className="form-label" style={{ marginBottom: 0 }}>Departure</p>
                                            <p style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--md-sys-color-primary)' }}>{formatTime(trip.scheduledDeparture)}</p>
                                            <p style={{ fontSize: '0.875rem', color: 'var(--md-sys-color-on-surface-variant)' }}>{trip.routeId.origin}</p>
                                        </div>

                                        <div className="flex flex-col items-center" style={{ padding: '0 1rem', flex: 1 }}>
                                            <p style={{ fontSize: '0.75rem', color: 'var(--md-sys-color-outline)' }}>{formatDuration(trip.routeId.estimatedDuration)}</p>
                                            <div style={{ width: '100%', height: '2px', background: 'var(--md-sys-color-outline-variant)', position: 'relative', margin: '0.5rem 0' }}>
                                                <div style={{ position: 'absolute', right: 0, top: '-3px', width: '8px', height: '8px', borderTop: '2px solid var(--md-sys-color-outline-variant)', borderRight: '2px solid var(--md-sys-color-outline-variant)', transform: 'rotate(45deg)' }}></div>
                                            </div>
                                        </div>

                                        <div className="text-center">
                                            <p className="form-label" style={{ marginBottom: 0 }}>Arrival</p>
                                            <p style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--md-sys-color-primary)' }}>{formatTime(trip.scheduledArrival)}</p>
                                            <p style={{ fontSize: '0.875rem', color: 'var(--md-sys-color-on-surface-variant)' }}>{trip.routeId.destination}</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Price & Action */}
                                <div className="text-right" style={{ minWidth: '150px', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem' }}>
                                    <div>
                                        <p style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--md-sys-color-on-surface)' }}>₹{trip.routeId.baseFare}</p>
                                        <p style={{ fontSize: '0.875rem', color: trip.availableSeats < 5 ? 'var(--md-sys-color-error)' : 'var(--md-sys-color-tertiary)' }}>
                                            {trip.availableSeats} seats left
                                        </p>
                                    </div>
                                    <button
                                        className="btn btn-primary"
                                        style={{ width: '100%' }}
                                        onClick={() => navigate(`/book/${trip._id}`)}
                                    >
                                        Book Ticket
                                    </button>
                                </div>
                            </div>

                            <div style={{
                                borderTop: '1px solid var(--md-sys-color-outline-variant)',
                                paddingTop: '1rem',
                                marginTop: '0.5rem',
                                display: 'flex',
                                gap: '1rem',
                                color: 'var(--md-sys-color-on-surface-variant)',
                                fontSize: '0.875rem'
                            }}>
                                <span>🚌 {trip.busId.model}</span>
                                {trip.busId.features?.hasAC && <span className="flex items-center gap-2">❄️ AC</span>}
                                {trip.busId.features?.hasWifi && <span className="flex items-center gap-2">📶 WiFi</span>}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}
