const express = require('express');
const router = express.Router();
const Meeting = require('../models/Meeting');
const MeetingTypeDefinition = require('../models/MeetingTypeDefinition');
const mongoose = require('mongoose');
const { getDashboardStats, getFreshDashboardStats } = require('../utils/dashboardStatsHelper');

// @desc    Debug endpoint to directly check meeting counts
// @route   GET /api/v1/debug/meeting-counts/:userId
// @access  Private (should be restricted in production)
router.get('/meeting-counts/:userId', async (req, res) => {
    try {
        const userId = req.params.userId;

        // Get current date info
        const now = new Date();
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay());
        startOfWeek.setHours(0, 0, 0, 0);

        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(startOfWeek.getDate() + 6);
        endOfWeek.setHours(23, 59, 59, 999);

        // Get all meetings for this user
        const allMeetings = await Meeting.find({
            $or: [
                { createdBy: userId },
                { userId: userId }
            ]
        }).select('_id title scheduledAt date');

        // Get this week's meetings using the date field
        const weeklyMeetingsByDate = await Meeting.find({
            $or: [
                { createdBy: userId },
                { userId: userId }
            ],
            date: {
                $gte: startOfWeek.toISOString().split('T')[0],
                $lte: endOfWeek.toISOString().split('T')[0]
            }
        }).select('_id title date');

        // Get this week's meetings using the scheduledAt field
        const weeklyMeetingsByScheduledAt = await Meeting.find({
            $or: [
                { createdBy: userId },
                { userId: userId }
            ],
            scheduledAt: { $gte: startOfWeek, $lte: endOfWeek }
        }).select('_id title scheduledAt');

        res.json({
            success: true,
            data: {
                dateInfo: {
                    now: now.toISOString(),
                    today: today.toISOString(),
                    startOfWeek: startOfWeek.toISOString(),
                    endOfWeek: endOfWeek.toISOString(),
                    startOfWeekDate: startOfWeek.toISOString().split('T')[0],
                    endOfWeekDate: endOfWeek.toISOString().split('T')[0]
                },
                counts: {
                    allMeetings: allMeetings.length,
                    weeklyMeetingsByDate: weeklyMeetingsByDate.length,
                    weeklyMeetingsByScheduledAt: weeklyMeetingsByScheduledAt.length,
                    combinedWeeklyMeetings: [...new Set([
                        ...weeklyMeetingsByDate.map(m => m._id.toString()),
                        ...weeklyMeetingsByScheduledAt.map(m => m._id.toString())
                    ])].length
                },
                meetings: {
                    allMeetings: allMeetings.map(m => ({
                        id: m._id,
                        title: m.title,
                        scheduledAt: m.scheduledAt,
                        date: m.date
                    })),
                    weeklyMeetingsByDate: weeklyMeetingsByDate.map(m => ({
                        id: m._id,
                        title: m.title,
                        date: m.date
                    })),
                    weeklyMeetingsByScheduledAt: weeklyMeetingsByScheduledAt.map(m => ({
                        id: m._id,
                        title: m.title,
                        scheduledAt: m.scheduledAt
                    }))
                }
            }
        });
    } catch (error) {
        console.error('Debug meeting counts error:', error);
        res.status(500).json({
            success: false,
            message: 'Error checking meeting counts',
            error: error.message
        });
    }
});

// @desc    Debug endpoint to directly test dashboard statistics
// @route   GET /api/v1/debug/dashboard/:userId
// @access  Private (should be restricted in production)
router.get('/dashboard/:userId', async (req, res) => {
    try {
        const userId = req.params.userId;

        // Convert userId to proper ObjectId if needed
        let userIdObj;
        try {
            userIdObj = new mongoose.Types.ObjectId(userId);
        } catch (e) {
            console.warn(`Invalid ObjectId format for userId: ${userId}, using as is`);
            userIdObj = userId;
        }

        // Force clear any MongoDB caches
        await mongoose.connection.db.command({ ping: 1 });

        // Direct query for total meetings using the userIdObj
        const directTotalMeetings = await Meeting.countDocuments({
            $or: [
                { createdBy: userIdObj },
                { userId: userIdObj }
            ]
        });

        // Get the meetings to see exactly what's in the database
        const actualMeetings = await Meeting.find({
            $or: [
                { createdBy: userIdObj },
                { userId: userIdObj }
            ]
        }).select('_id title scheduledAt date');

        // Get dashboard stats using both methods
        const standardStats = await getDashboardStats(userId, false);
        const freshStats = await getFreshDashboardStats(userId, false);

        res.json({
            success: true,
            data: {
                userId,
                directDatabaseQueries: {
                    totalMeetings: directTotalMeetings,
                    actualMeetingCount: actualMeetings.length,
                    actualMeetings: actualMeetings.map(m => ({
                        id: m._id,
                        title: m.title,
                        scheduledAt: m.scheduledAt,
                        date: m.date
                    }))
                },
                dashboardStats: standardStats,
                freshDashboardStats: freshStats,
                timestamp: new Date().toISOString()
            }
        });
    } catch (error) {
        console.error('Debug dashboard stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Error checking dashboard statistics',
            error: error.message
        });
    }
});

module.exports = router;
