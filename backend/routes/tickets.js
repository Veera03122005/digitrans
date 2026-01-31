import express from 'express';
import Ticket from '../models/Ticket.js';
import Trip from '../models/Trip.js';
import SeatLock from '../models/SeatLock.js';
import QRCode from 'qrcode';
import { protect } from '../middleware/auth.js';


const router = express.Router();

// @desc    Book a new ticket
// @route   POST /api/tickets
// @access  Private
// @route   POST /api/tickets/lock-seat
// @access  Private
router.post('/lock-seat', protect, async (req, res) => {
    try {
        const { tripId, seatId } = req.body;
        const trip = await Trip.findById(tripId);

        if (!trip) return res.status(404).json({ error: 'Trip not found' });

        // Check if seat exists in trip (if trip has seats structure)
        if (!trip.seats || trip.seats.length === 0) {
            // If legacy trip without seats, we can't lock specific seat unless we initialize them
            // For now, return error or success dummy?
            // Let's assume trips are updated.
            return res.status(400).json({ error: 'This trip does not support seat selection' });
        }

        const seatIndex = trip.seats.findIndex(s => s.id === seatId);
        if (seatIndex === -1) return res.status(400).json({ error: 'Seat not found' });

        const seat = trip.seats[seatIndex];

        // Check if already booked
        if (seat.status === 'booked') {
            return res.status(400).json({ error: 'Seat already booked' });
        }

        // Check availability in SeatLock
        const existingLock = await SeatLock.findOne({ tripId, seatId });
        if (existingLock && existingLock.userId.toString() !== req.user._id.toString()) {
            return res.status(400).json({ error: 'Seat is currently locked by another user' });
        }

        // Create or Update Lock
        await SeatLock.findOneAndUpdate(
            { tripId, seatId },
            { userId: req.user._id },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        // Update Trip seat status
        trip.seats[seatIndex].status = 'locked';
        trip.seats[seatIndex].userId = req.user._id;
        await trip.save();

        res.json({ message: 'Seat locked successfully' });
    } catch (error) {
        console.error('Lock error:', error);
        res.status(500).json({ error: 'Server error locking seat' });
    }
});

router.post('/', protect, async (req, res) => {
    try {
        const {
            tripId,
            passengerName,
            passengerPhone,
            passengerEmail,
            fromStop,
            toStop,
            fare,
            seatNumber // Add seatNumber
        } = req.body;

        const trip = await Trip.findById(tripId);
        if (!trip) {
            return res.status(404).json({ error: 'Trip not found' });
        }

        if (trip.availableSeats <= 0) {
            return res.status(400).json({ error: 'No seats available' });
        }

        // Check Seat Lock/Availability if seatNumber is provided
        // Assuming seatNumber matches format in Trip seats (e.g. "1A")
        // It comes as 'seatNumber' in req.body. Ticket schema has 'seatNumber'.
        // We need to extract it from body destructuring
        if (req.body.seatNumber) {
            const seat = trip.seats && trip.seats.find(s => s.id === req.body.seatNumber);
            if (seat) {
                if (seat.status === 'booked') {
                    return res.status(400).json({ error: 'Seat already booked' });
                }
                if (seat.status === 'locked' && (!seat.userId || seat.userId.toString() !== req.user._id.toString())) {
                    // Check strict SeatLock collection too? 
                    // For now, trust the Trip status + verification
                    return res.status(400).json({ error: 'Seat is temporarily locked' });
                }
            }
        }

        // Populate route to get stops for validation
        // Populate route AND BUS to get stops for validation and email details
        const populatedTrip = await Trip.findById(tripId).populate('routeId').populate('busId');

        // Find seat index
        const seatIndex = trip.seats ? trip.seats.findIndex(s => s.id === seatNumber) : -1;

        if (seatIndex !== -1) {
            // Validate Segment Availability (Double Check)
            const stops = populatedTrip.routeId.stops || [];

            const getSeq = (name) => {
                const s = stops.find(s => s.name === name);
                if (s) return s.sequence;
                if (populatedTrip.routeId.origin === name) return 0;
                if (populatedTrip.routeId.destination === name) return 999;
                return -1;
            }

            const reqStart = getSeq(fromStop);
            const reqEnd = getSeq(toStop);

            const seat = trip.seats[seatIndex];

            // Check overlaps
            let isOverlap = false;
            // Legacy check
            if (seat.status === 'booked') isOverlap = true;

            if (seat.bookings && seat.bookings.length > 0) {
                isOverlap = seat.bookings.some(b => {
                    const bStart = getSeq(b.fromStop);
                    const bEnd = getSeq(b.toStop);
                    return (reqStart < bEnd) && (reqEnd > bStart);
                });
            }

            if (isOverlap) {
                return res.status(400).json({ error: 'Seat is no longer available for this segment' });
            }

            // Generate Booking Reference (Unique ID)
            const bookingReference = 'T' + Date.now().toString().slice(-6) + Math.random().toString(36).substring(2, 5).toUpperCase();

            // Generate QR Code Data
            const qrData = JSON.stringify({ ref: bookingReference, tripId: trip._id, passenger: passengerName });
            const qrCodeImage = await QRCode.toDataURL(qrData);

            const ticket = new Ticket({
                userId: req.user._id, tripId, passengerName, passengerPhone, passengerEmail,
                fromStop, toStop, fare, seatNumber, paymentStatus: 'pending',
                qrCode: qrCodeImage, bookingReference, boardingStatus: 'waiting'
            });

            await ticket.save();

            // Update Seat Bookings
            if (!trip.seats[seatIndex].bookings) trip.seats[seatIndex].bookings = [];

            trip.seats[seatIndex].bookings.push({
                fromStop,
                toStop,
                ticketId: ticket._id
            });

            // We do NOT change seat.status to 'booked' unless it's full length? 
            // Better to leave 'status' as 'available' or 'partial' and rely on bookings array.
            // But for simple "availableSeats" count, it's tricky with segments.
            // For now, let's just save the trip. AvailableSeats might need nuanced calculation.
            // Let's decrement global count for simplicity/safety, though technically untrue.
            // A better way is: availableSeats is just a heuristic. Real truth is the map.
            trip.availableSeats -= 1;

            await trip.save();
            await trip.save();

            // Send Email (Async, don't block response)


            return res.status(201).json(ticket);
        } else {
            return res.status(400).json({ error: 'Invalid seat number' });
        }
    } catch (error) {
        console.error('Error booking ticket:', error);
        res.status(500).json({ error: 'Server error booking ticket' });
    }
});

// @desc    Get my tickets
// @route   GET /api/tickets/my-tickets
// @access  Private
router.get('/my-tickets', protect, async (req, res) => {
    try {
        const tickets = await Ticket.find({ userId: req.user._id })
            .populate({
                path: 'tripId',
                populate: { path: 'routeId busId' } // Deep populate
            })
            .sort({ createdAt: -1 });

        res.json(tickets);
    } catch (error) {
        console.error('Error fetching tickets:', error);
        res.status(500).json({ error: 'Server error fetching tickets' });
    }
});

// @desc    Get single ticket
// @route   GET /api/tickets/:id
// @access  Private
router.get('/:id', protect, async (req, res) => {
    try {
        const ticket = await Ticket.findById(req.params.id)
            .populate({
                path: 'tripId',
                populate: { path: 'routeId busId' }
            });

        if (!ticket) {
            return res.status(404).json({ error: 'Ticket not found' });
        }

        // Ensure user owns ticket (or is admin/conductor)
        if (ticket.userId.toString() !== req.user._id.toString() && req.user.role === 'passenger') {
            return res.status(403).json({ error: 'Not authorized' });
        }

        res.json(ticket);
    } catch (error) {
        console.error('Error fetching ticket:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// @desc    Verify ticket (Conductor only)
// @route   POST /api/tickets/verify
// @access  Private (Conductor)
router.post('/verify', protect, async (req, res) => {
    try {
        const { ticketId, bookingReference } = req.body;

        // Find ticket by ID or Reference
        let ticket;
        if (ticketId) {
            ticket = await Ticket.findById(ticketId).populate({
                path: 'tripId',
                populate: { path: 'routeId' }
            });
        } else if (bookingReference) {
            ticket = await Ticket.findOne({ bookingReference }).populate({
                path: 'tripId',
                populate: { path: 'routeId' }
            });
        }

        if (!ticket) {
            return res.status(404).json({ error: 'Invalid Ticket' });
        }

        // Check auth
        if (req.user.role !== 'conductor' && req.user.role !== 'admin') {
            return res.status(403).json({ error: 'Not authorized to verify tickets' });
        }

        if (ticket.status === 'boarded' || ticket.status === 'completed') {
            return res.status(400).json({ error: 'Ticket already used/boarded', ticket });
        }

        if (ticket.status === 'cancelled') {
            return res.status(400).json({ error: 'Ticket is cancelled', ticket });
        }

        // Update status
        ticket.status = 'boarded';
        ticket.boardedAt = Date.now();
        await ticket.save();

        res.json({ message: 'Ticket Verified Successfully', ticket });
    } catch (error) {
        console.error('Error verifying ticket:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// @desc    Get tickets for a trip (Manifest)
// @route   GET /api/tickets/trip/:tripId
// @access  Private (Conductor/Admin)
router.get('/trip/:tripId', protect, async (req, res) => {
    try {
        if (req.user.role === 'passenger') {
            return res.status(403).json({ error: 'Not authorized' });
        }

        const tickets = await Ticket.find({ tripId: req.params.tripId })
            .sort({ passengerName: 1 });

        res.json(tickets);
    } catch (error) {
        console.error('Error fetching manifest:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

export default router;
