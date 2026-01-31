import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import Bus from '../models/Bus.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env from backend root (parent of scripts)
dotenv.config({ path: path.join(__dirname, '../.env') });

const connectDB = async () => {
    try {
        console.log('Connecting to:', process.env.MONGODB_URI);
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('MongoDB Connected for IoT Simulator');
    } catch (err) {
        console.error('DB Connection Fail:', err.message);
        process.exit(1);
    }
};

const simulate = async () => {
    try {
        const buses = await Bus.find({ status: 'active' });

        console.log(`Simulating sensors for ${buses.length} buses...`);

        for (const bus of buses) {
            // Simulate Fuel Consumption (decrease slightly)
            const decrease = Math.random() * 0.5;
            let newFuel = (bus.fuelLevel || 100) - decrease;
            if (newFuel < 0) newFuel = 100; // Refuel magic

            // Simulate Tire Pressure (fluctuate around 32)
            const fl = 32 + (Math.random() * 2 - 1);
            const fr = 32 + (Math.random() * 2 - 1);
            const bl = 32 + (Math.random() * 2 - 1);
            const br = 32 + (Math.random() * 2 - 1);

            // Update Engine Hours
            const newEngineHours = (bus.engineHours || 0) + 0.01;

            bus.fuelLevel = parseFloat(newFuel.toFixed(2));
            bus.tirePressure = {
                fl: parseFloat(fl.toFixed(1)),
                fr: parseFloat(fr.toFixed(1)),
                bl: parseFloat(bl.toFixed(1)),
                br: parseFloat(br.toFixed(1))
            };
            bus.engineHours = parseFloat(newEngineHours.toFixed(2));

            await bus.save();
        }
    } catch (err) {
        console.error('Simulation Step Error:', err);
    }
};

connectDB().then(() => {
    console.log('Starting IoT Simulation (Every 5s)...');
    setInterval(simulate, 5000);
});
