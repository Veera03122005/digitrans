import mongoose from 'mongoose';

const seatLockSchema = new mongoose.Schema({
    tripId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Trip',
        required: true
    },
    seatId: {
        type: String,
        required: true
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    createdAt: {
        type: Date,
        default: Date.now,
        expires: 600 // TTL: 10 minutes (600 seconds)
    }
});

// Compound index to ensure unique lock per seat per trip
seatLockSchema.index({ tripId: 1, seatId: 1 }, { unique: true });

export default mongoose.model('SeatLock', seatLockSchema);
