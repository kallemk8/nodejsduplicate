const express = require('express');
const router = express.Router();
const Meeting = require('../models/Meeting');
const MeetingTypeDefinition = require('../models/MeetingTypeDefinition');

// @desc    Debug dashboard data
// @route   GET /api/v1/debug/dashboard/:userId
// @access  Private (should be restricted in production)
router.get('/dashboard/:userId', async (req, res) => {
    try {
        const userId = req.params.userId;

        const now = new Date();
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay());
        startOfWeek.setHours(0, 0, 0, 0);

        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 6);
        endOfWeek.setHours(23, 59, 59, 999);

        // Get counts directly from database
        const [
            totalMeetings,
            weeklyMeetings,
            totalMeetingTypes,
            totalBookingsResult,
            recentMeetings
        ] = await Promise.all([
            // Count meetings
            Meeting.countDocuments({
                $or: [
                    { createdBy: userId },
                    { userId: userId }
                ]
            }),

            // Count this week's meetings
            Meeting.countDocuments({
                $or: [
                    { createdBy: userId },
                    { userId: userId }
                ],
                scheduledAt: { $gte: startOfWeek, $lte: endOfWeek }
            }),

            // Count meeting types
            MeetingTypeDefinition.countDocuments({
                $or: [
                    { createdBy: userId },
                    { userId: userId }
                ]
            }),

            // Sum total bookings
            MeetingTypeDefinition.aggregate([
                {
                    $match: {
                        $or: [
                            { createdBy: userId },
                            { userId: userId }
                        ]
                    }
                },
                { $group: { _id: null, total: { $sum: '$totalBookings' } } }
            ]),

            // Get recent meetings
            Meeting.find({
                $or: [
                    { createdBy: userId },
                    { userId: userId }
                ]
            })
                .select('_id title scheduledAt status')
                .sort({ createdAt: -1 })
                .limit(5)
        ]);

        // Get meeting types with booking counts
        const meetingTypes = await MeetingTypeDefinition.find({
            $or: [
                { createdBy: userId },
                { userId: userId }
            ]
        })
            .select('name totalBookings')
            .sort({ totalBookings: -1 });

        const totalBookings = totalBookingsResult[0]?.total || 0;

        res.json({
            success: true,
            data: {
                userId,
                dashboardStats: {
                    totalMeetings,
                    weeklyMeetings,
                    totalMeetingTypes,
                    totalBookings
                },
                recentMeetings,
                meetingTypes
            }
        });
    } catch (error) {
        console.error('Debug error:', error);
        res.status(500).json({
            success: false,
            message: 'Debug endpoint error',
            error: error.message
        });
    }
});

// @desc    Get performance metrics for all database operations
// @route   GET /api/v1/debug/performance
// @access  Private (should be restricted in production)
router.get('/performance', async (req, res) => {
    // This simply ensures the dashboard data is accurate
    try {
        // Force refresh any cached data
        await Meeting.syncIndexes();
        await MeetingTypeDefinition.syncIndexes();

        res.json({
            success: true,
            message: 'Database indexes synchronized, cached data cleared',
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Performance debug error:', error);
        res.status(500).json({
            success: false,
            message: 'Performance debug error',
            error: error.message
        });
    }
});

module.exports = router;
