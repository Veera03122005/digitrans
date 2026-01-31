import express from 'express';
import Stripe from 'stripe';
import Ticket from '../models/Ticket.js';
import Trip from '../models/Trip.js';
import SeatLock from '../models/SeatLock.js';
import { protect } from '../middleware/auth.js';
import { sendTicketEmail } from '../utils/emailService.js';

const router = express.Router();

// Initialize Stripe (lazy initialization if env var is missing during build, but practically needed)
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder');

// @desc    Initialize Payment Intent
// @route   POST /api/payment/create-payment-intent
// @access  Private
router.post('/create-payment-intent', protect, async (req, res) => {
    try {
        const { ticketId } = req.body;

        const ticket = await Ticket.findById(ticketId).populate('tripId');
        if (!ticket) {
            return res.status(404).json({ error: 'Ticket not found' });
        }

        if (ticket.paymentStatus === 'paid') {
            return res.status(400).json({ error: 'Ticket already paid' });
        }

        // Calculate amount in cents
        // Assuming ticket.fare is in base currency (INR)
        const amount = Math.round(ticket.fare * 100);

        const paymentIntent = await stripe.paymentIntents.create({
            amount,
            currency: 'inr',
            automatic_payment_methods: {
                enabled: true,
            },
            metadata: {
                ticketId: ticket._id.toString(),
                tripId: ticket.tripId._id.toString(),
                seatId: ticket.seatNumber || ''
            },
        });

        res.json({
            clientSecret: paymentIntent.client_secret,
        });
    } catch (error) {
        console.error('Error creating payment intent:', error);
        res.status(500).json({ error: error.message });
    }
});

// @desc    Stripe Webhook
// @route   POST /api/payment/webhook
// @access  Public
router.post('/webhook', async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

    let event;

    try {
        // verify: (req, res, buf) in index.js must set req.rawBody
        if (!req.rawBody) {
            throw new Error('Raw body not found. Ensure express.json({ verify: ... }) is configured.');
        }

        event = stripe.webhooks.constructEvent(
            req.rawBody,
            sig,
            endpointSecret
        );
    } catch (err) {
        console.error(`Webhook Error: ${err.message}`);
        return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    // Handle the event
    if (event.type === 'payment_intent.succeeded') {
        const paymentIntent = event.data.object;
        const { ticketId, tripId, seatId } = paymentIntent.metadata;

        console.log(`💰 Payment succeeded for ticket: ${ticketId}`);

        try {
            // 1. Update Ticket
            const ticket = await Ticket.findById(ticketId).populate({
                path: 'tripId',
                populate: { path: 'routeId busId' }
            });
            if (ticket) {
                ticket.paymentStatus = 'paid';
                ticket.transactionId = paymentIntent.id;
                ticket.status = 'confirmed'; // Confirmed after payment
                await ticket.save();

                // Send Email Confirmation
                console.log('📧 Sending confirmation email to:', ticket.passengerEmail);
                await sendTicketEmail(ticket, ticket.tripId, ticket.passengerEmail);
            }

            // 2. Update Trip Seat Status (Permanently Booked)
            if (tripId && seatId) {
                const trip = await Trip.findById(tripId);
                if (trip) {
                    // Check if seats array exists
                    if (trip.seats && trip.seats.length > 0) {
                        const seatIndex = trip.seats.findIndex(s => s.id === seatId);
                        if (seatIndex !== -1) {
                            trip.seats[seatIndex].status = 'booked';
                            // Start filling occupancy
                            trip.currentOccupancy = (trip.currentOccupancy || 0) + 1;
                            // Optionally set userId if we had it but here we are in webhook. 
                            // ticket.userId should be used.
                            trip.seats[seatIndex].userId = ticket?.userId;
                            await trip.save();
                        }
                    } else {
                        // Fallback for trips without seat structure (legacy)
                        // Just decrement availableSeats is already done in ticket booking?
                        // In ticket booking (tickets.js) we decremented availableSeats.
                        // Here we are just marking the *status*.
                    }
                }

                // 3. Clear SeatLock
                await SeatLock.deleteOne({ tripId, seatId });
            }

        } catch (error) {
            console.error('Error updating DB after payment:', error);
        }
    }

    res.json({ received: true });
});

export default router;
