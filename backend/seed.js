import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Bus from './models/Bus.js';
import Route from './models/Route.js';
import Trip from './models/Trip.js';
import User from './models/User.js';
import bcrypt from 'bcryptjs';
import connectDB from './config/database.js';

dotenv.config();

const seedData = async () => {
    try {
        await connectDB();

        console.log('🧹 Clearing Database...');
        await Bus.deleteMany({});
        await Route.deleteMany({});
        await Trip.deleteMany({});
        await User.deleteMany({});

        console.log('👤 Seeding Users...');
        // Pass plain passwords; User model pre-save hook handles hashing
        const password = 'password123';

        await User.create([
            {
                fullName: 'Admin User',
                email: 'admin@example.com',
                password: password,
                phone: '9999999999',
                role: 'admin'
            },
            {
                fullName: 'Conductor User',
                email: 'conductor@example.com',
                password: password,
                phone: '8888888888',
                role: 'conductor'
            },
            {
                fullName: 'Passenger User',
                email: 'passenger@example.com',
                password: password,
                phone: '7777777777',
                role: 'passenger'
            }
        ]);

        console.log('🚌 Seeding Buses...');
        const buses = await Bus.create([
            {
                registrationNumber: 'AP-01-1234',
                model: 'Volvo 9600',
                capacity: 32,
                status: 'active',
                type: 'Luxury',
                features: { hasAC: true, hasWifi: true, hasUSB: true }
            },
            {
                registrationNumber: 'AP-02-5678',
                model: 'Sleeper Coach',
                capacity: 28,
                status: 'active',
                type: 'AC',
                features: { hasAC: true, hasWifi: false, hasUSB: true }
            }
        ]);

        console.log('📍 Seeding Routes (APSRTC Style)...');
        const routes = await Route.create([
            {
                name: 'Vijayawada (PNBS) - Hyderabad (MGBS)',
                code: 'VJA-HYD-EXP',
                origin: 'Vijayawada',
                destination: 'Hyderabad',
                distance: 275,
                estimatedDuration: 300, // 5 hours
                baseFare: 450,
                stops: [
                    { name: 'Vijayawada (PNBS)', sequence: 1, distanceFromOrigin: 0, estimatedArrival: 0 },
                    { name: 'Gollapudi', sequence: 2, distanceFromOrigin: 15, estimatedArrival: 20 },
                    { name: 'Ibrahimpatnam', sequence: 3, distanceFromOrigin: 25, estimatedArrival: 35 },
                    { name: 'Nandigama', sequence: 4, distanceFromOrigin: 50, estimatedArrival: 60 },
                    { name: 'Kanchikacherla', sequence: 5, distanceFromOrigin: 60, estimatedArrival: 75 },
                    { name: 'Kodad', sequence: 6, distanceFromOrigin: 100, estimatedArrival: 110 },
                    { name: 'Suryapet', sequence: 7, distanceFromOrigin: 140, estimatedArrival: 150 },
                    { name: 'Nakrekal', sequence: 8, distanceFromOrigin: 175, estimatedArrival: 190 },
                    { name: 'Keketpally', sequence: 9, distanceFromOrigin: 200, estimatedArrival: 215 },
                    { name: 'Choutuppal', sequence: 10, distanceFromOrigin: 230, estimatedArrival: 230 },
                    { name: 'LB Nagar', sequence: 11, distanceFromOrigin: 260, estimatedArrival: 260 },
                    { name: 'Hyderabad (MGBS)', sequence: 12, distanceFromOrigin: 275, estimatedArrival: 300 }
                ]
            },
            {
                name: 'Hyderabad (MGBS) - Vijayawada (PNBS)',
                code: 'HYD-VJA-EXP',
                origin: 'Hyderabad',
                destination: 'Vijayawada',
                distance: 275,
                estimatedDuration: 300,
                baseFare: 450,
                stops: [
                    { name: 'Hyderabad (MGBS)', sequence: 1, distanceFromOrigin: 0, estimatedArrival: 0 },
                    { name: 'LB Nagar', sequence: 2, distanceFromOrigin: 15, estimatedArrival: 30 },
                    { name: 'Choutuppal', sequence: 3, distanceFromOrigin: 45, estimatedArrival: 60 },
                    { name: 'Nakrekal', sequence: 4, distanceFromOrigin: 100, estimatedArrival: 110 },
                    { name: 'Suryapet', sequence: 5, distanceFromOrigin: 135, estimatedArrival: 150 },
                    { name: 'Kodad', sequence: 6, distanceFromOrigin: 175, estimatedArrival: 190 },
                    { name: 'Nandigama', sequence: 7, distanceFromOrigin: 225, estimatedArrival: 240 },
                    { name: 'Vijayawada (PNBS)', sequence: 8, distanceFromOrigin: 275, estimatedArrival: 300 }
                ]
            },
            {
                name: 'Kadapa - Tadipatri',
                code: 'KDP-TDP-EXP',
                origin: 'Kadapa',
                destination: 'Tadipatri',
                distance: 100,
                estimatedDuration: 120, // 2 hours
                baseFare: 200,
                stops: [
                    { name: 'Kadapa', sequence: 1, distanceFromOrigin: 0, estimatedArrival: 0 },
                    { name: 'Kamalapuram', sequence: 2, distanceFromOrigin: 25, estimatedArrival: 30 },
                    { name: 'Yerraguntla', sequence: 3, distanceFromOrigin: 45, estimatedArrival: 50 },
                    { name: 'Tadipatri', sequence: 4, distanceFromOrigin: 100, estimatedArrival: 120 }
                ]
            }
        ]);

        console.log('📅 Seeding Trips...');

        // Helper to generate seats
        const generateSeats = (rows, cols) => {
            const seats = [];
            const labels = ['A', 'B', 'C', 'D'];
            for (let r = 1; r <= rows; r++) {
                for (let c = 0; c < cols; c++) {
                    seats.push({
                        id: `${r}${labels[c]}`,
                        row: r,
                        col: c,
                        status: 'available', // Default to available
                        bookings: [] // Initialize empty bookings
                    });
                }
            }
            return seats;
        };

        const today = new Date();
        today.setHours(6, 0, 0, 0); // Morning 6 AM

        // Create multiple trips for today
        const trips = [];
        const times = [6, 10, 14, 18, 22]; // 6 AM, 10 AM, 2 PM, 6 PM, 10 PM

        for (const hour of times) {
            const tripDate = new Date(today);
            tripDate.setHours(hour, 0, 0, 0);

            // VJA -> HYD
            trips.push({
                routeId: routes[0]._id,
                busId: buses[0]._id, // Alternating buses could be better but simplified
                scheduledDeparture: tripDate,
                scheduledArrival: new Date(tripDate.getTime() + 5 * 60 * 60 * 1000),
                availableSeats: 32,
                status: 'scheduled',
                seats: generateSeats(8, 4)
            });

            // HYD -> VJA
            trips.push({
                routeId: routes[1]._id,
                busId: buses[1]._id,
                scheduledDeparture: tripDate,
                scheduledArrival: new Date(tripDate.getTime() + 5 * 60 * 60 * 1000),
                availableSeats: 28,
                status: 'scheduled',
                seats: generateSeats(7, 4)
            });

            // KDP -> TDP (Kadapa - Tadipatri)
            trips.push({
                routeId: routes[2]._id,
                busId: buses[1]._id,
                scheduledDeparture: tripDate,
                scheduledArrival: new Date(tripDate.getTime() + 2 * 60 * 60 * 1000), // 2 hours
                availableSeats: 28,
                status: 'scheduled',
                seats: generateSeats(7, 4)
            });
        }

        await Trip.create(trips);

        console.log('✅ Seeding Complete!');
        process.exit();
    } catch (error) {
        console.error('❌ Seeding Error:', error);
        process.exit(1);
    }
};

seedData();
