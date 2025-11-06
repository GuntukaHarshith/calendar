# HiresEntry Direct Meeting Scheduler

A simple web application that implements the direct invite workflow for scheduling meetings. Click a button, send an email with calendar invite, and schedule meetings on both sender and receiver calendars.

## Features

- ✅ Simple web interface with meeting scheduling form
- ✅ Direct email outreach with calendar invite attachment
- ✅ Automatic calendar invite generation (.ics file)
- ✅ Meeting appears on both sender and receiver calendars
- ✅ Separate calendar view to check availability
- ✅ Meeting conflict detection
- ✅ Persistent meeting storage

## Setup Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Create a `.env` file based on `.env.example`:

```bash
cp .env.example .env
```

Edit `.env` and set your email configuration:

```
EMAIL_SERVICE=gmail
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
PORT=3000
```

**For Gmail:**
1. Enable 2-factor authentication
2. Generate an App Password: Google Account → Security → App passwords
3. Use the app password (not your regular password)

### 3. Start the Server
```bash
npm start
```

### 4. Open the Application
Visit `http://localhost:3000` in your browser

## How It Works

### The Direct Invite Workflow

1. **Fill Meeting Details**: Enter client email, name, date, time, and meeting subject
2. **Click "Send Direct Invite"**: The system automatically:
   - Generates a calendar invite (.ics file)
   - Sends email to client with invite attached
   - Adds meeting to your calendar
3. **Client Receives Email**: They get an email with calendar invite attachment
4. **Client Clicks "Accept"**: Meeting is added to their calendar
5. **Both Calendars Updated**: Meeting appears on both calendars

### What the Client Receives

- Professional email with meeting details
- Calendar invite (.ics) attachment
- Clear instructions on accepting the invite
- Meeting automatically added to their calendar when accepted

### Your Calendar Management

- View all scheduled meetings in the calendar interface
- Check availability before scheduling
- Prevent double-booking with conflict detection
- Click on meetings to view details

## API Endpoints

- `POST /api/schedule-meeting` - Schedule a new meeting
- `GET /api/meetings` - Get all meetings
- `GET /api/availability/:date` - Check availability for a specific date

## File Structure

```
d:\calendar\
├── index.html          # Main scheduling interface
├── calendar.html       # Calendar view
├── server.js          # Node.js backend server
├── package.json       # Dependencies
├── meetings.json      # Meeting storage (auto-generated)
└── README.md         # This file
```

## Customization

### Email Template
Edit the email content in `server.js` around line 85 to customize the outreach message.

### Styling
Modify the CSS in `index.html` and `calendar.html` to match your brand colors and design.

### Meeting Duration Options
Update the duration dropdown in `index.html` to add or remove time options.

## Production Deployment

1. Replace in-memory storage with a proper database
2. Add user authentication
3. Use environment variables for email configuration
4. Add SSL/HTTPS support
5. Implement proper error handling and logging

## Troubleshooting

### Email Not Sending
- Check email credentials in `server.js`
- Ensure app password is correct (for Gmail)
- Check firewall/antivirus blocking SMTP

### Calendar Invite Not Working
- Ensure .ics file is properly formatted
- Check client's email client supports calendar invites
- Verify timezone settings

### Meetings Not Saving
- Check file permissions for `meetings.json`
- Ensure server has write access to directory

## Support

For issues or questions, check the console logs and ensure all dependencies are properly installed.