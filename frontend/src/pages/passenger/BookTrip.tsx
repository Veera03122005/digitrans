import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import LoadingSpinner from '@/components/LoadingSpinner';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';

// Initialize Stripe outside component
const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || 'pk_test_placeholder');

const CheckoutForm = ({ ticketId, onSuccess, onError }: { ticketId: string, onSuccess: () => void, onError: (msg: string) => void }) => {
    const stripe = useStripe();
    const elements = useElements();
    const [processing, setProcessing] = useState(false);
    const [message, setMessage] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!stripe || !elements) return;

        setProcessing(true);
        setMessage(null);

        // 1. Create Payment Intent via backend
        try {
            // Create intent
            const { data } = await api.post('/payment/create-payment-intent', { ticketId });

            // 2. Confirm Payment
            const { error, paymentIntent } = await stripe.confirmPayment({
                elements,
                clientSecret: data.clientSecret,
                confirmParams: {
                    return_url: window.location.origin + `/ticket/${ticketId}`, // Redirect or handle inline?
                },
                redirect: 'if_required' // Handle without redirect if possible
            });

            if (error) {
                setMessage(error.message || 'Payment failed');
                onError(error.message || 'Payment failed');
            } else if (paymentIntent && paymentIntent.status === 'succeeded') {
                setMessage('Payment succeeded!');
                onSuccess();
            }
        } catch (err: any) {
            console.error(err);
            setMessage(err.response?.data?.error || 'Payment initialization failed');
            onError(err.response?.data?.error || 'Payment initialization failed');
        } finally {
            setProcessing(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="mt-4">
            <PaymentElement />
            {message && <div className="text-red-500 mt-2 text-sm">{message}</div>}
            <button
                type="submit"
                disabled={!stripe || processing}
                className="btn btn-primary w-full mt-4"
            >
                {processing ? 'Processing...' : 'Pay Now'}
            </button>
        </form>
    );
};

export default function BookTrip() {
    const { tripId } = useParams();
    const navigate = useNavigate();
    const { user } = useAuthStore();

    const [trip, setTrip] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [step, setStep] = useState<'seat' | 'details' | 'payment'>('seat');

    // Booking State
    const [selectedSeat, setSelectedSeat] = useState<string | null>(null);
    const [ticketId, setTicketId] = useState<string | null>(null);
    const [formData, setFormData] = useState({
        passengerName: '',
        passengerPhone: '',
        passengerEmail: '',
        fromStop: '',
        toStop: ''
    });

    useEffect(() => {
        const fetchTrip = async () => {
            try {
                const res = await api.get(`/trips/${tripId}`);
                setTrip(res.data);

                // Initialize form defaults
                setFormData(prev => ({
                    ...prev,
                    fromStop: res.data.routeId.origin,
                    toStop: res.data.routeId.destination
                }));
            } catch (err) {
                console.error(err);
                setError('Failed to load trip details');
            } finally {
                setLoading(false);
            }
        };

        if (tripId) fetchTrip();
    }, [tripId]);

    useEffect(() => {
        if (user) {
            setFormData(prev => ({
                ...prev,
                passengerName: user.fullName || '',
                passengerPhone: user.phone || '',
                passengerEmail: user.email || ''
            }));
        }
    }, [user]);

    // Helpers for Boarding/Dropping Dropdowns
    // We can assume trip.routeId.stops exists based on our seed data, but check to be safe
    // stops: {name, sequence, ...}
    const stops = trip?.routeId?.stops ? trip.routeId.stops.sort((a: any, b: any) => a.sequence - b.sequence) : [];

    // Filter dropping points based on selected boarding point
    const availableDroppingPoints = stops.filter((s: any) => {
        if (!formData.fromStop) return true;
        const startSeq = stops.find((x: any) => x.name === formData.fromStop)?.sequence || -1;
        return s.sequence > startSeq;
    });

    // Seat Locking
    const handleSeatClick = async (seatId: string, status: string) => {
        if (status === 'booked' || status === 'locked') return;

        try {
            // Optimistic update? No, lock first.
            await api.post('/tickets/lock-seat', { tripId, seatId });
            setSelectedSeat(seatId);
        } catch (err: any) {
            alert(err.response?.data?.error || 'Failed to lock seat');
        }
    };

    const handleCreateTicket = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!selectedSeat) {
            setError('Please select a seat');
            return;
        }

        try {
            // Create pending ticket
            const res = await api.post('/tickets', {
                tripId,
                ...formData,
                seatNumber: selectedSeat,
                fare: trip?.routeId.baseFare || 0
            });

            setTicketId(res.data._id);
            setStep('payment');
        } catch (err: any) {
            setError(err.response?.data?.error || 'Booking failed');
        }
    };

    const handlePaymentSuccess = () => {
        navigate(`/ticket/${ticketId}`);
    };

    const [availableSeats, setAvailableSeats] = useState<any[]>([]);

    // Fetch availability when stops change
    useEffect(() => {
        const fetchAvailability = async () => {
            if (!tripId) return;
            try {
                const params = new URLSearchParams();
                if (formData.fromStop) params.append('from', formData.fromStop);
                if (formData.toStop) params.append('to', formData.toStop);

                const res = await api.get(`/trips/${tripId}/availability?${params.toString()}`);
                setAvailableSeats(res.data);
            } catch (err) {
                console.error('Failed to fetch availability', err);
            }
        };

        // Fetch initially or when points change
        if (tripId) fetchAvailability();
    }, [tripId, formData.fromStop, formData.toStop]);

    if (loading) return <LoadingSpinner />;
    if (!trip) return <div className="container pt-20">Trip not found</div>;

    // Helper to render grid
    // Assume seats are { id, row, col, status }
    // We want 2x2 layout. Col 0,1 Left. Col 2,3 Right.
    // Group by row.
    const renderGrid = () => {
        const seatsToRender = availableSeats.length > 0 ? availableSeats : (trip?.seats || []);

        if (!seatsToRender || seatsToRender.length === 0) {
            return <div style={{ color: 'var(--md-sys-color-error)' }}>Seat map not available for this trip.</div>;
        }

        // Group seats by row
        const rows: any = {};
        seatsToRender.forEach((seat: any) => {
            if (!rows[seat.row]) rows[seat.row] = [];
            rows[seat.row].push(seat);
        });

        return (
            <div style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
                alignItems: 'center',
                backgroundColor: 'var(--md-sys-color-surface-container-low)',
                padding: '2rem',
                borderRadius: 'var(--shape-corner-xl)',
                border: '1px solid var(--md-sys-color-outline-variant)'
            }}>
                <div style={{
                    width: '100%',
                    textAlign: 'center',
                    color: 'var(--md-sys-color-outline)',
                    marginBottom: '1rem',
                    fontSize: '0.875rem',
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    borderBottom: '2px solid var(--md-sys-color-outline-variant)',
                    paddingBottom: '0.5rem'
                }}>FRONT (DRIVER)</div>

                {Object.keys(rows).sort((a, b) => Number(a) - Number(b)).map(rowNum => {
                    const seatsInRow = rows[rowNum].sort((a: any, b: any) => a.col - b.col);
                    // Expected cols: 0, 1 (Aisle) 2, 3
                    return (
                        <div key={rowNum} style={{ display: 'flex', gap: '2rem' }}>
                            {/* Left Side */}
                            <div style={{ display: 'flex', gap: '0.75rem' }}>
                                {seatsInRow.filter((s: any) => s.col < 2).map((seat: any) => renderSeat(seat))}
                            </div>
                            {/* Aisle */}
                            <div style={{ width: '2rem' }}></div>
                            {/* Right Side */}
                            <div style={{ display: 'flex', gap: '0.75rem' }}>
                                {seatsInRow.filter((s: any) => s.col >= 2).map((seat: any) => renderSeat(seat))}
                            </div>
                        </div>
                    );
                })}

                <div style={{
                    width: '100%',
                    textAlign: 'center',
                    color: 'var(--md-sys-color-outline)',
                    marginTop: '1rem',
                    fontSize: '0.875rem',
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    borderTop: '2px solid var(--md-sys-color-outline-variant)',
                    paddingTop: '0.5rem'
                }}>REAR</div>
            </div>
        );
    };

    const renderSeat = (seat: any) => {
        // IMPORTANT: seat.status here comes from the /availability API
        // It correctly identifies if the seat is 'booked' for the requested segment.

        const isSelected = selectedSeat === seat.id;
        const isLocked = seat.status === 'locked' && seat.id !== selectedSeat;

        // Base styles for all seats
        const seatStyle: React.CSSProperties = {
            width: '48px',
            height: '48px',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '0.875rem',
            fontWeight: 700,
            transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
            border: 'none',
            cursor: 'pointer',
            position: 'relative',
        };

        let bg = 'var(--md-sys-color-surface-container-highest)';
        let color = 'var(--md-sys-color-on-surface-variant)';
        let boxShadow = 'none';
        let cursor = 'pointer';

        if (seat.status === 'booked') {
            bg = 'var(--md-sys-color-error-container)';
            color = 'var(--md-sys-color-on-error-container)';
            cursor = 'not-allowed';
        } else if (isLocked) {
            bg = 'var(--md-sys-color-surface-variant)';
            color = 'var(--md-sys-color-on-surface-variant)';
            cursor = 'not-allowed';
            // Add a lock icon or diagonal stripe if possible, but keep simple for now
        } else if (isSelected) {
            bg = 'var(--md-sys-color-primary)';
            color = 'var(--md-sys-color-on-primary)';
            boxShadow = 'var(--elevation-2)';
        } else {
            // Available
            bg = '#ffffff'; // White for available
            seatStyle.border = '2px solid var(--md-sys-color-primary-container)';
            color = 'var(--md-sys-color-primary)';
        }

        return (
            <button
                key={seat.id}
                onClick={async () => {
                    // If we are in "Details" step and user clicks a seat, they might want to change it.
                    // But we enforce Step 1 for selection.
                    if (step !== 'seat') return;

                    await handleSeatClick(seat.id, seat.status);
                }}
                disabled={seat.status === 'booked' || (seat.status === 'locked' && !isSelected)}
                style={{ ...seatStyle, backgroundColor: bg, color: color, boxShadow, cursor }}
                title={`Seat ${seat.id}`}
            >
                {seat.id}
            </button>
        );
    };

    return (
        <div className="container" style={{ paddingTop: '4rem', paddingBottom: '4rem' }}>
            <h1 className="mb-8 text-center" style={{ fontSize: '2.5rem' }}>Book Trip: {trip.routeId.name}</h1>

            {/* Stepper */}
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '3rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', background: 'white', padding: '1rem 2rem', borderRadius: '50px', boxShadow: 'var(--elevation-1)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: step === 'seat' ? 1 : 0.5 }}>
                        <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: step === 'seat' ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-outline)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px' }}>1</div>
                        <span style={{ fontWeight: 600 }}>Select Seat</span>
                    </div>
                    <div style={{ width: '32px', height: '2px', background: 'var(--md-sys-color-outline-variant)' }}></div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: step === 'details' ? 1 : 0.5 }}>
                        <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: step === 'details' ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-outline)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px' }}>2</div>
                        <span style={{ fontWeight: 600 }}>Details</span>
                    </div>
                    <div style={{ width: '32px', height: '2px', background: 'var(--md-sys-color-outline-variant)' }}></div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: step === 'payment' ? 1 : 0.5 }}>
                        <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: step === 'payment' ? 'var(--md-sys-color-primary)' : 'var(--md-sys-color-outline)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px' }}>3</div>
                        <span style={{ fontWeight: 600 }}>Payment</span>
                    </div>
                </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4" style={{ gap: '2rem' }}>
                {/* Visual Seat Map */}
                <div className="card">
                    <h2 style={{ marginBottom: '1.5rem' }}>Select Seat</h2>
                    {renderGrid()}

                    <div style={{ display: 'flex', gap: '1.5rem', marginTop: '2rem', justifyContent: 'center', fontSize: '0.875rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <div style={{ width: '16px', height: '16px', borderRadius: '4px', border: '2px solid var(--md-sys-color-primary-container)', background: 'white' }}></div>
                            Available
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <div style={{ width: '16px', height: '16px', borderRadius: '4px', background: 'var(--md-sys-color-error-container)' }}></div>
                            Booked
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <div style={{ width: '16px', height: '16px', borderRadius: '4px', background: 'var(--md-sys-color-primary)' }}></div>
                            Selected
                        </div>
                    </div>
                </div>

                {/* Info / Form */}
                <div className="card">
                    {step === 'seat' && (
                        <div>
                            <h2 style={{ marginBottom: '1.5rem' }}>Trip Info</h2>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '2rem' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '1rem', borderBottom: '1px solid var(--md-sys-color-outline-variant)' }}>
                                    <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>Bus Model</span>
                                    <span style={{ fontWeight: 600 }}>{trip.busId.model}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '1rem', borderBottom: '1px solid var(--md-sys-color-outline-variant)' }}>
                                    <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>Base Fare</span>
                                    <span style={{ fontWeight: 600, color: 'var(--md-sys-color-primary)' }}>₹{trip.routeId.baseFare}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '1rem', borderBottom: '1px solid var(--md-sys-color-outline-variant)' }}>
                                    <span style={{ color: 'var(--md-sys-color-on-surface-variant)' }}>Departure</span>
                                    <span style={{ fontWeight: 600 }}>{new Date(trip.scheduledDeparture).toLocaleString()}</span>
                                </div>
                            </div>

                            {selectedSeat ? (
                                <button onClick={() => setStep('details')} className="btn btn-primary" style={{ width: '100%' }}>
                                    Proceed with Seat {selectedSeat}
                                </button>
                            ) : (
                                <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--md-sys-color-on-surface-variant)', background: 'var(--md-sys-color-surface-container)', borderRadius: '12px' }}>
                                    Select a seat from the map to continue.
                                </div>
                            )}
                        </div>
                    )}

                    {step === 'details' && (
                        <form onSubmit={handleCreateTicket}>
                            <h2 style={{ marginBottom: '1.5rem' }}>Passenger Details</h2>
                            {error && <div className="text-red-500 mb-4">{error}</div>}

                            <div className="form-group">
                                <label className="form-label">Name</label>
                                <input className="form-input" required value={formData.passengerName} onChange={e => setFormData({ ...formData, passengerName: e.target.value })} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Email</label>
                                <input className="form-input" type="email" required value={formData.passengerEmail} onChange={e => setFormData({ ...formData, passengerEmail: e.target.value })} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Phone</label>
                                <input className="form-input" required value={formData.passengerPhone} onChange={e => setFormData({ ...formData, passengerPhone: e.target.value })} />
                            </div>

                            {/* Boarding Points */}
                            {stops.length > 0 && (
                                <>
                                    <div className="form-group">
                                        <label className="form-label">Boarding Point</label>
                                        <select
                                            className="form-select"
                                            required
                                            value={formData.fromStop}
                                            onChange={e => setFormData({ ...formData, fromStop: e.target.value })}
                                        >
                                            <option value="">Select Boarding Point</option>
                                            {stops.map((stop: any) => (
                                                // Don't show last stop as boarding option
                                                stop.sequence < stops[stops.length - 1].sequence &&
                                                <option key={stop._id || stop.name} value={stop.name}>{stop.name} (Arr: {stop.estimatedArrival}m)</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Dropping Point</label>
                                        <select
                                            className="form-select"
                                            required
                                            value={formData.toStop}
                                            onChange={e => setFormData({ ...formData, toStop: e.target.value })}
                                        >
                                            <option value="">Select Dropping Point</option>
                                            {availableDroppingPoints.map((stop: any) => (
                                                <option key={stop._id || stop.name} value={stop.name}>{stop.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </>
                            )}

                            <div className="flex gap-4" style={{ gap: '1rem' }}>
                                <button type="button" onClick={() => setStep('seat')} className="btn btn-secondary" style={{ flex: 1 }}>Back</button>
                                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>Proceed to Payment</button>
                            </div>
                        </form>
                    )}

                    {step === 'payment' && (
                        <div>
                            <h2 style={{ marginBottom: '1.5rem' }}>Payment</h2>
                            <div style={{ background: 'var(--md-sys-color-primary-container)', padding: '1.5rem', borderRadius: '16px', marginBottom: '2rem', color: 'var(--md-sys-color-on-primary-container)' }}>
                                <p className="flex justify-between" style={{ marginBottom: '0.5rem' }}><span>Seat:</span> <strong>{selectedSeat}</strong></p>
                                <p className="flex justify-between"><span>Total:</span> <strong style={{ fontSize: '1.5rem' }}>₹{trip.routeId.baseFare}</strong></p>
                            </div>

                            <Elements stripe={stripePromise}>
                                <CheckoutForm
                                    ticketId={ticketId!}
                                    onSuccess={handlePaymentSuccess}
                                    onError={(msg) => setError(msg)}
                                />
                            </Elements>

                            <button onClick={() => setStep('details')} className="btn btn-secondary" style={{ width: '100%', marginTop: '1rem' }}>Back</button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
