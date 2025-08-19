# 🗓️ Calendar Features Backend Implementation

## Overview

This implementation provides comprehensive calendar features that integrate seamlessly with the public booking system. The calendar settings automatically sync with all public booking meetings, providing complete control over scheduling.

## ✨ Features Implemented

### 1. Weekly Scheduling Control

- **Configurable weekdays**: Enable/disable specific days of the week
- **Multiple time slots per day**: Set different availability windows
- **Timezone support**: Organizer timezone management
- **Flexible scheduling**: Customize availability for each day

### 2. Buffer Time Settings

- **Buffer before meetings**: Preparation time before each meeting
- **Buffer after meetings**: Wrap-up time after each meeting
- **Daily meeting limits**: Maximum meetings per day
- **Smart buffer adjustment**: Automatically adjust based on patterns

### 3. Booking Restrictions & Limits

- **Maximum advance booking**: How far ahead customers can book
- **Minimum notice**: Required notice time before meetings
- **Approval requirements**: Require manual approval for bookings
- **Rescheduling control**: Allow/prevent customer rescheduling
- **Cancellation control**: Allow/prevent customer cancellations

### 4. Blocked Dates Management

- **Single date blocking**: Block specific dates
- **Bulk date blocking**: Block multiple dates at once
- **Recurring blocks**: Weekly, monthly, yearly patterns
- **Automatic cancellations**: Cancel existing meetings on blocked dates
- **Reason tracking**: Add reasons for blocked dates

### 5. Smart Calendar Controls

- **Auto timezone detection**: Detect customer timezone
- **Double booking prevention**: Prevent overlapping meetings
- **Intelligent slot suggestions**: Suggest optimal times
- **Real-time availability**: Live availability checking

## 🏗️ Architecture

### Models

#### 1. CalendarSettings Model (`src/models/CalendarSettings.js`)

Main model for all calendar features:

```javascript
{
  userId: ObjectId,          // Reference to user (organizer)
  meetingTypeId: ObjectId,   // Optional: specific to meeting type
  weeklySchedule: {          // Weekly availability
    monday: { enabled: Boolean, timeSlots: [TimeSlot] },
    // ... other days
  },
  bufferSettings: {          // Buffer time configurations
    bufferTimeBefore: Number,
    bufferTimeAfter: Number,
    dailyMeetingLimit: Number
  },
  bookingRestrictions: {     // Booking rules
    maxAdvanceBookingDays: Number,
    minimumNoticeHours: Number,
    requireApproval: Boolean,
    allowRescheduling: Boolean,
    allowCancellation: Boolean
  },
  blockedDates: [BlockedDate], // Array of blocked dates
  smartFeatures: {           // Smart controls
    autoTimezoneDetection: Boolean,
    preventDoubleBooking: Boolean,
    // ... other features
  }
}
```

#### 2. Enhanced MeetingType Model

Extended with calendar settings integration:

```javascript
{
  // ... existing fields
  availability: {
    weeklySchedule: Object,
    timezone: String,
    blockedDates: [Object]
  },
  calendarSettingsId: ObjectId
}
```

### Controllers

#### 1. Calendar Settings Controller (`src/controllers/calendarSettingsController.js`)

- `getCalendarSettings`: Get user's calendar settings
- `updateCalendarSettings`: Update calendar settings
- `updateWeeklySchedule`: Update weekly availability
- `addBlockedDates`: Add blocked dates
- `removeBlockedDate`: Remove blocked dates
- `getAvailableSlots`: Get available time slots
- `checkTimeSlotAvailability`: Check specific slot availability

#### 2. Enhanced Public Schedule Controller (`src/controllers/enhancedPublicScheduleController.js`)

- `getAvailableDates`: Get available dates based on calendar settings
- `getAvailableTimeSlots`: Get time slots for a specific date
- `createPublicBooking`: Create booking with calendar validation
- `checkTimeSlotAvailability`: Public availability checking
- `getPublicMeetingTypeDetails`: Get meeting type with calendar info

### Services

#### 1. Calendar Settings Sync Service (`src/services/calendarSettingsSyncService.js`)

Handles synchronization between calendar settings and booking system:

- **Queue Management**: Processes sync operations efficiently
- **Validation**: Validates booking requests against calendar settings
- **Slot Generation**: Generates available time slots
- **Conflict Resolution**: Prevents double bookings

#### 2. Calendar Features Service (`src/services/calendarFeatures.js`)

Main service initializer and coordinator:

- **Service Initialization**: Starts all calendar services
- **Status Monitoring**: Tracks service health
- **Public Interface**: Provides unified access to calendar features

## 🚀 API Endpoints

### Calendar Settings Management

#### Private Endpoints (Organizer)

```
GET    /api/v1/calendar-settings              # Get calendar settings
PUT    /api/v1/calendar-settings              # Update calendar settings
PATCH  /api/v1/calendar-settings/weekly-schedule    # Update weekly schedule
POST   /api/v1/calendar-settings/blocked-dates      # Add blocked dates
DELETE /api/v1/calendar-settings/blocked-dates/:id  # Remove blocked date
GET    /api/v1/calendar-settings/summary            # Get settings summary
```

### Public Booking Integration

#### Public Endpoints (Customers)

```
GET  /api/v1/public/meeting-types/:id                      # Get meeting type details
GET  /api/v1/public/meeting-types/:id/available-dates      # Get available dates
GET  /api/v1/public/meeting-types/:id/available-slots      # Get time slots
POST /api/v1/public/meeting-types/:id/check-availability   # Check availability
POST /api/v1/public/meeting-types/:id/book                 # Create booking
```

## 🔄 Synchronization Flow

### 1. Calendar Settings Update

```
User updates calendar settings
    ↓
Settings saved to database
    ↓
Sync operation queued
    ↓
Meeting types updated with new settings
    ↓
Public booking system reflects changes
```

### 2. Public Booking Process

```
Customer selects date/time
    ↓
Availability checked against calendar settings
    ↓
Validation (day enabled, time slots, blocked dates, restrictions)
    ↓
Booking created if valid
    ↓
Calendar sync triggered to update availability
```

## 📋 Usage Examples

### 1. Setting Up Weekly Schedule

```javascript
// Set availability for Monday-Friday, 9 AM - 5 PM
const weeklySchedule = {
  monday: {
    enabled: true,
    timeSlots: [{ startTime: '09:00', endTime: '17:00', timezone: 'UTC' }]
  },
  tuesday: {
    enabled: true,
    timeSlots: [{ startTime: '09:00', endTime: '17:00', timezone: 'UTC' }]
  },
  // ... continue for other days
  saturday: { enabled: false, timeSlots: [] },
  sunday: { enabled: false, timeSlots: [] }
};

// Update via API
PUT /api/v1/calendar-settings
{
  "weeklySchedule": weeklySchedule,
  "organizerTimezone": "America/New_York"
}
```

### 2. Adding Buffer Times

```javascript
// Set 15 minutes before and after each meeting
PUT /api/v1/calendar-settings
{
  "bufferSettings": {
    "bufferTimeBefore": 15,
    "bufferTimeAfter": 15,
    "dailyMeetingLimit": 8
  }
}
```

### 3. Blocking Vacation Dates

```javascript
// Block dates for vacation
POST /api/v1/calendar-settings/blocked-dates
{
  "dates": ["2024-12-23", "2024-12-24", "2024-12-25"],
  "reason": "Christmas Holiday",
  "isRecurring": false
}
```

### 4. Setting Booking Restrictions

```javascript
// Require 24-hour notice, allow booking up to 60 days ahead
PUT /api/v1/calendar-settings
{
  "bookingRestrictions": {
    "minimumNoticeHours": 24,
    "maxAdvanceBookingDays": 60,
    "requireApproval": false,
    "allowRescheduling": true,
    "allowCancellation": true
  }
}
```

## 🔧 Configuration

### Environment Variables

```env
# Calendar features are enabled by default
CALENDAR_FEATURES_ENABLED=true
CALENDAR_SYNC_INTERVAL=300000  # 5 minutes in milliseconds
```

### Default Settings

Default calendar settings are automatically created for new users:

- **Weekdays**: Monday-Friday enabled
- **Time slots**: 9:00 AM - 5:00 PM
- **Buffer times**: 0 minutes
- **Booking restrictions**: 30 days advance, 24 hours notice
- **Smart features**: Auto timezone detection enabled

## 🧪 Testing

### Testing Calendar Settings

```bash
# Test calendar settings creation
curl -X GET "http://localhost:5000/api/v1/calendar-settings" \
  -H "Authorization: Bearer YOUR_TOKEN"

# Test public booking availability
curl -X GET "http://localhost:5000/api/v1/public/meeting-types/MEETING_TYPE_ID/available-slots?date=2024-12-01&timezone=America/New_York"
```

### Validation Testing

```bash
# Test booking validation
curl -X POST "http://localhost:5000/api/v1/public/meeting-types/MEETING_TYPE_ID/check-availability" \
  -H "Content-Type: application/json" \
  -d '{
    "date": "2024-12-01",
    "time": "14:00",
    "timezone": "America/New_York"
  }'
```

## 🔍 Monitoring & Debugging

### Service Status

```javascript
// Check service status
GET / api / v1 / calendar - settings / debug / status; // Development only
```

### Logging

The system provides comprehensive logging:

- ✅ Successful operations
- ⚠️ Warnings for edge cases
- ❌ Errors with details
- 🔄 Sync operations
- 📋 Queue status

## 🚀 Deployment

### Database Migration

Calendar settings are automatically created with default values for existing users. No manual migration required.

### Service Initialization

Add to your main server file:

```javascript
const calendarFeatures = require("./src/services/calendarFeatures");

// Initialize calendar features
await calendarFeatures.initialize();
```

## 📈 Benefits

1. **Complete Control**: Organizers have full control over their availability
2. **Automatic Sync**: Settings automatically apply to public booking
3. **Professional Experience**: Customers see accurate, real-time availability
4. **Conflict Prevention**: Smart validation prevents scheduling conflicts
5. **Flexible Configuration**: Per-meeting-type or global settings
6. **Scalable Architecture**: Built for high-volume usage

## 🔄 Future Enhancements

- Integration with external calendars (Google, Outlook)
- AI-powered scheduling suggestions
- Advanced recurring patterns
- Team scheduling coordination
- Mobile app API support
- Analytics and insights dashboard

---

This implementation provides a robust, scalable foundation for calendar features that seamlessly integrates with your existing booking system while providing the flexibility and control that organizers need.
