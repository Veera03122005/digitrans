import express from 'express';
import cache from 'memory-cache';
import Trip from '../models/Trip.js';
import Route from '../models/Route.js';
import Bus from '../models/Bus.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// @desc    Get all active trips with filtering
// @route   GET /api/trips
// @access  Private (Passengers)
router.get('/', protect, async (req, res) => {
    try {
        const { from, to, date } = req.query;

        // Cache Check
        const cacheKey = `trips_${JSON.stringify(req.query)}`;
        const cachedData = cache.get(cacheKey);
        if (cachedData) {
            return res.json(cachedData);
        }

        let query = { status: 'scheduled' };

        // If 'from' or 'to' is specified, we need to find matching routes first
        // If 'from' or 'to' is specified, find matching routes (including intermediate stops)
        if (from || to) {
            let matches = [];
            const allRoutes = await Route.find({});

            allRoutes.forEach(route => {
                let fromIndex = -1;
                let toIndex = 1000;

                // Check Origin/Destination
                if (from && route.origin.toLowerCase().includes(from.toLowerCase())) fromIndex = 0;
                if (to && route.destination.toLowerCase().includes(to.toLowerCase())) toIndex = 999;

                // Check Stops
                if (route.stops && route.stops.length > 0) {
                    route.stops.forEach(stop => {
                        if (from && stop.name.toLowerCase().includes(from.toLowerCase())) fromIndex = stop.sequence;
                        if (to && stop.name.toLowerCase().includes(to.toLowerCase())) toIndex = stop.sequence;
                    });
                }

                // Logic: 
                // 1. If searching "From X to Y": X and Y must exist, and Seq(X) < Seq(Y).
                // 2. If searching "From X": X must exist.
                // 3. If searching "To Y": Y must exist.

                let isMatch = false;
                if (from && to) {
                    if (fromIndex !== -1 && toIndex !== 1000 && fromIndex < toIndex) isMatch = true;
                } else if (from) {
                    if (fromIndex !== -1) isMatch = true;
                } else if (to) {
                    if (toIndex !== 1000) isMatch = true;
                } else {
                    isMatch = true; // No filters
                }

                if (isMatch) matches.push(route._id);
            });

            if (matches.length > 0) {
                query.routeId = { $in: matches };
            } else {
                return res.json([]); // No matching routes
            }
        }

        // Filter by date
        if (date) {
            const searchDate = new Date(date);
            const nextDay = new Date(searchDate);
            nextDay.setDate(nextDay.getDate() + 1);

            query.scheduledDeparture = {
                $gte: searchDate,
                $lt: nextDay
            };
        }

        const trips = await Trip.find(query)
            .populate('routeId')
            .populate('busId')
            .sort({ scheduledDeparture: 1 });

        cache.put(cacheKey, trips, 60 * 1000); // Cache for 60 seconds
        res.json(trips);
    } catch (error) {
        console.error('Error fetching trips:', error);
        res.status(500).json({ error: 'Server error fetching trips' });
    }
});

// @desc    Get single trip details
// @route   GET /api/trips/:id
// @access  Private
router.get('/:id', protect, async (req, res) => {
    try {
        const trip = await Trip.findById(req.params.id)
            .populate('routeId')
            .populate('busId'); // Populate bus details

        if (!trip) {
            return res.status(404).json({ error: 'Trip not found' });
        }

        res.json(trip);
    } catch (error) {
        console.error('Error fetching trip:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// @desc    Check seat availability for a segment
// @route   GET /api/trips/:id/availability
// @access  Private
router.get('/:id/availability', protect, async (req, res) => {
    try {
        const { from, to } = req.query;
        const trip = await Trip.findById(req.params.id).populate('routeId');

        if (!trip) return res.status(404).json({ error: 'Trip not found' });

        // If no filtering, return raw seats (simple)
        if (!from || !to) {
            return res.json(trip.seats);
        }

        // --- GAP LOGIC ---
        // 1. Get Sequence of From and To
        const stops = trip.routeId.stops || [];
        // Note: stops doesn't include Origin/Dest in Stops array in some data models, but current Seed includes them.

        const getSeq = (name) => {
            const s = stops.find(s => s.name === name);
            if (s) return s.sequence;
            if (trip.routeId.origin === name) return 0;
            if (trip.routeId.destination === name) return 999;
            return -1;
        }

        const fromSeq = getSeq(from);
        const toSeq = getSeq(to);

        if (fromSeq === -1 || toSeq === -1 || fromSeq >= toSeq) {
            // Invalid range or stops not found, return full booked just in case
            // OR return simple raw seats
            // Let's assume raw seats to avoid blocking if names mismatch
            return res.json(trip.seats);
        }

        const processedSeats = trip.seats.map(seat => {
            let status = 'available';

            // 1. Check Locks (Global/Legacy)
            if (seat.status === 'locked') {
                // Check expiry? For now assuming locked is locked globally for simplicity
                status = 'locked';
            }
            // 2. Check Bookings
            else if (seat.bookings && seat.bookings.length > 0) {
                // Check if any booking overlaps with requested range [fromSeq, toSeq]
                const isOverlap = seat.bookings.some(b => {
                    const bFrom = getSeq(b.fromStop);
                    const bTo = getSeq(b.toStop);

                    // Overlap logic: (StartA < EndB) && (EndA > StartB)
                    // Here: (fromSeq < bTo) && (toSeq > bFrom)
                    return (fromSeq < bTo) && (toSeq > bFrom);
                });

                if (isOverlap) status = 'booked';
            }

            return {
                ...seat.toObject(),
                status // Override status for this view
            };
        });

        res.json(processedSeats);

    } catch (error) {
        console.error('Error checking availability:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// @desc    Get trips for logged-in conductor
// @route   GET /api/trips/conductor
// @access  Private (Conductor)
router.get('/conductor', protect, async (req, res) => {
    try {
        if (req.user.role !== 'conductor') {
            return res.status(403).json({ error: 'Not authorized' });
        }

        const trips = await Trip.find({ conductorId: req.user._id })
            .populate('routeId')
            .populate('busId')
            .sort({ scheduledDeparture: 1 });

        res.json(trips);
    } catch (error) {
        console.error('Error fetching conductor trips:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

export default router;
