import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import QRCode from 'qrcode';

dotenv.config();

// Create Transporter
// NOTE: For Gmail, you might need an "App Password" if 2FA is on.
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

export const sendTicketEmail = async (ticket, trip, passengerEmail) => {
    try {
        const qrCodeDataUrl = await QRCode.toDataURL(JSON.stringify({
            ref: ticket.bookingReference,
            ticketId: ticket._id
        }));

        const mailOptions = {
            from: `"Bus Booking" <${process.env.EMAIL_USER}>`,
            to: passengerEmail,
            subject: `Your Bus Ticket: ${trip.routeId.code}`,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 10px;">
                    <h2 style="color: #4F46E5; text-align: center;">Ticket Confirmed! ✅</h2>
                    <p>Hi <strong>${ticket.passengerName}</strong>,</p>
                    <p>Your booking for <strong>${trip.routeId.name}</strong> is confirmed.</p>
                    
                    <div style="background-color: #f3f4f6; padding: 15px; border-radius: 5px; margin: 20px 0;">
                        <p><strong>Booking Ref:</strong> ${ticket.bookingReference}</p>
                        <p><strong>Date:</strong> ${new Date(trip.scheduledDeparture).toLocaleString()}</p>
                        <p><strong>Seat:</strong> ${ticket.seatNumber}</p>
                        <p><strong>From:</strong> ${ticket.fromStop} ➝ <strong>To:</strong> ${ticket.toStop}</p>
                        <p><strong>Bus:</strong> ${trip.busId.registrationNumber} (${trip.busId.model})</p>
                    </div>

                    <div style="text-align: center; margin: 20px 0;">
                        <p>Show this QR Code to the conductor:</p>
                        <img src="${qrCodeDataUrl}" alt="Ticket QR Code" style="width: 200px; height: 200px;" />
                    </div>

                    <p style="text-align: center; color: #666; font-size: 12px;">
                        Have a safe journey! 🚌
                    </p>
                </div>
            `
        };

        const info = await transporter.sendMail(mailOptions);
        console.log('📧 Email sent:', info.messageId);
        return true;
    } catch (error) {
        console.error('❌ Email sending failed:', error);
        return false;
    }
};
