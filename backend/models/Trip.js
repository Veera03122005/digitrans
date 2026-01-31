import mongoose from 'mongoose';

const tripSchema = new mongoose.Schema({
    routeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Route',
        required: true
    },
    busId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Bus',
        required: true
    },
    conductorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    scheduledDeparture: {
        type: Date,
        required: true
    },
    scheduledArrival: {
        type: Date,
        required: true
    },
    actualDeparture: {
        type: Date,
        default: null
    },
    actualArrival: {
        type: Date,
        default: null
    },
    status: {
        type: String,
        enum: ['scheduled', 'in_progress', 'completed', 'cancelled'],
        default: 'scheduled'
    },
    availableSeats: {
        type: Number,
        required: true
    },
    seats: [{
        id: { type: String, required: true },
        row: { type: Number, required: true },
        col: { type: Number, required: true },
        // Legacy status for simple compat (optional, but good for caching)
        status: { type: String, enum: ['available', 'locked', 'booked'], default: 'available' },
        // Array of bookings for this specific seat
        bookings: [{
            fromStop: { type: String, required: true },
            toStop: { type: String, required: true },
            ticketId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket' }
        }],
        // Lock info
        lockedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        lockExpiresAt: { type: Date, default: null }
    }],
    estimatedDelay: {
        type: Number,
        default: 0 // in minutes
    },
    currentOccupancy: {
        type: Number,
        default: 0
    }
}, {
    timestamps: true
});

export default mongoose.model('Trip', tripSchema);
