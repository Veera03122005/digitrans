import mongoose from 'mongoose';

const busSchema = new mongoose.Schema({
    registrationNumber: {
        type: String,
        required: true,
        unique: true
    },
    model: {
        type: String,
        required: true
    },
    capacity: {
        type: Number,
        required: true
    },
    depotId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Depot',
        default: null
    },
    status: {
        type: String,
        enum: ['active', 'maintenance', 'retired'],
        default: 'active'
    },
    features: {
        hasAC: { type: Boolean, default: false },
        hasWifi: { type: Boolean, default: false },
        hasUSB: { type: Boolean, default: false }
    },
    engineHours: {
        type: Number,
        default: 0
    },
    fuelLevel: {
        type: Number,
        default: 100
    },
    tirePressure: {
        fl: { type: Number, default: 32 },
        fr: { type: Number, default: 32 },
        bl: { type: Number, default: 32 },
        br: { type: Number, default: 32 }
    },
    lastServiceDate: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

export default mongoose.model('Bus', busSchema);
