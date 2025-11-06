const express = require('express');
const nodemailer = require('nodemailer');
const fs = require('fs').promises;
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100 // limit each IP to 100 requests per windowMs
});

// Apply rate limiting to all routes
app.use(limiter);

// Enable CORS with specific options
app.use(cors({
    origin: process.env.NODE_ENV === 'production' 
        ? process.env.ALLOWED_ORIGINS?.split(',') 
        : '*'
}));

app.use(express.json());
app.use(express.static('.')); // Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({
        error: 'Something went wrong!',
        message: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
});// In-memory storage (replace with database in production)
let meetings = [];

// Email configuration from environment variables
const emailConfig = {
    service: process.env.EMAIL_SERVICE,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
};

// Create transporter with error handling
let transporter;
try {
    transporter = nodemailer.createTransport(emailConfig);
} catch (error) {
    console.error('Failed to create email transporter:', error);
    process.exit(1);
}

// Generate calendar invite (.ics file)
function generateCalendarInvite(meetingData) {
    const startDate = new Date(`${meetingData.meetingDate}T${meetingData.meetingTime}`);
    const endDate = new Date(startDate.getTime() + (meetingData.duration * 60000));
    
    const formatDate = (date) => {
        return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    };
    
    const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//HiresEntry//Direct Meeting Scheduler//EN
CALSCALE:GREGORIAN
METHOD:REQUEST
BEGIN:VEVENT
UID:${uuidv4()}@hiresentry.com
DTSTART:${formatDate(startDate)}
DTEND:${formatDate(endDate)}
SUMMARY:${meetingData.meetingSubject}
DESCRIPTION:${meetingData.meetingNotes || 'Meeting scheduled via HiresEntry Direct Scheduler'}
LOCATION:Video Call / Office
ORGANIZER:MAILTO:your-email@gmail.com
ATTENDEE;ROLE=REQ-PARTICIPANT;RSVP=TRUE:MAILTO:${meetingData.clientEmail}
STATUS:CONFIRMED
SEQUENCE:0
END:VEVENT
END:VCALENDAR`;
    
    return icsContent;
}

// API endpoint to schedule meeting
app.post('/api/schedule-meeting', async (req, res) => {
    try {
        const meetingData = req.body;
        
        // Validate required fields
        const required = ['clientEmail', 'clientName', 'meetingDate', 'meetingTime', 'duration', 'meetingSubject'];
        for (const field of required) {
            if (!meetingData[field]) {
                return res.status(400).json({ error: `Missing required field: ${field}` });
            }
        }
        
        // Check if time slot is available
        const existingMeeting = meetings.find(meeting => 
            meeting.date === meetingData.meetingDate && 
            meeting.time === meetingData.meetingTime
        );
        
        if (existingMeeting) {
            return res.status(409).json({ error: 'Time slot already booked' });
        }
        
        // Generate calendar invite
        const icsContent = generateCalendarInvite(meetingData);
        
        // Create meeting object
        const meeting = {
            id: uuidv4(),
            date: meetingData.meetingDate,
            time: meetingData.meetingTime,
            duration: parseInt(meetingData.duration),
            subject: meetingData.meetingSubject,
            clientName: meetingData.clientName,
            clientEmail: meetingData.clientEmail,
            notes: meetingData.meetingNotes || '',
            status: 'pending',
            createdAt: new Date().toISOString()
        };
        
        // Email content
        const emailSubject = `Meeting Invitation: ${meetingData.meetingSubject}`;
        const emailBody = `
Dear ${meetingData.clientName},

I hope this email finds you well. I would like to schedule a meeting with you.

Meeting Details:
📅 Date: ${new Date(meetingData.meetingDate).toLocaleDateString()}
🕐 Time: ${meetingData.meetingTime}
⏱️ Duration: ${meetingData.duration} minutes
📋 Subject: ${meetingData.meetingSubject}

${meetingData.meetingNotes ? `Additional Notes:\n${meetingData.meetingNotes}\n\n` : ''}

I have attached a calendar invite to this email. Please accept the invite to confirm your attendance and add this meeting to your calendar.

What happens next:
1. Click "Accept" in the calendar invite attached to this email
2. The meeting will be automatically added to both our calendars
3. You'll receive a confirmation and any meeting reminders

If you need to reschedule or have any questions, please reply to this email.

Looking forward to our meeting!

Best regards,
HiresEntry Team
        `;
        
        // Email options
        const mailOptions = {
            from: emailConfig.auth.user,
            to: meetingData.clientEmail,
            subject: emailSubject,
            text: emailBody,
            attachments: [
                {
                    filename: 'meeting-invite.ics',
                    content: icsContent,
                    contentType: 'text/calendar'
                }
            ]
        };
        
        // Send email
        await transporter.sendMail(mailOptions);
        
        // Add meeting to storage
        meetings.push(meeting);
        
        // Save to file (optional persistence)
        try {
            await fs.writeFile('meetings.json', JSON.stringify(meetings, null, 2));
        } catch (error) {
            console.warn('Could not save meetings to file:', error.message);
        }
        
        res.json({ 
            success: true, 
            message: 'Meeting invite sent successfully',
            meetingId: meeting.id
        });
        
    } catch (error) {
        console.error('Error scheduling meeting:', error);
        res.status(500).json({ error: 'Failed to schedule meeting: ' + error.message });
    }
});

// API endpoint to get meetings
app.get('/api/meetings', async (req, res) => {
    try {
        // Load meetings from file if exists
        try {
            const data = await fs.readFile('meetings.json', 'utf8');
            meetings = JSON.parse(data);
        } catch (error) {
            // File doesn't exist or is invalid, use in-memory data
        }
        
        res.json(meetings);
    } catch (error) {
        console.error('Error fetching meetings:', error);
        res.status(500).json({ error: 'Failed to fetch meetings' });
    }
});

// API endpoint to check availability
app.get('/api/availability/:date', (req, res) => {
    const date = req.params.date;
    const dayMeetings = meetings.filter(meeting => meeting.date === date);
    
    const bookedTimes = dayMeetings.map(meeting => meeting.time);
    
    res.json({
        date,
        bookedTimes,
        available: bookedTimes.length === 0
    });
});

// Validate environment variables
function validateEnvVars() {
    const required = ['EMAIL_SERVICE', 'EMAIL_USER', 'EMAIL_PASS'];
    const missing = required.filter(envVar => !process.env[envVar]);
    if (missing.length > 0) {
        console.error('Missing required environment variables:', missing.join(', '));
        console.error('Please check your .env file');
        process.exit(1);
    }
}

// Start server with proper initialization
async function startServer() {
    try {
        // Validate environment variables
        validateEnvVars();

        // Verify email configuration
        await transporter.verify();
        console.log('Email service connection verified');

        // Load existing meetings
        try {
            const data = await fs.readFile('meetings.json', 'utf8');
            meetings = JSON.parse(data);
            console.log(`Loaded ${meetings.length} existing meetings`);
        } catch (error) {
            console.log('No existing meetings file found, starting fresh');
            // Create empty meetings file
            await fs.writeFile('meetings.json', '[]');
        }

        // Start the server
        app.listen(PORT, () => {
            console.log(`HiresEntry Direct Meeting Scheduler running on http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}

startServer();