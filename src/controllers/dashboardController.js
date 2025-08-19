const { getDashboardStats, getFreshDashboardStats } = require('../utils/dashboardStatsHelper');
const Meeting = require('../models/Meeting');
const mongoose = require('mongoose');
const MeetingTypeDefinition = require('../models/MeetingTypeDefinition');

// @desc    Get dashboard statistics
// @route   GET /api/v1/dashboard/stats
// @access  Private
const getDashboardStatsController = async (req, res, next) => {
    try {
        // Get user ID from request (fallback to mock for testing)
        const userId = req.user?._id || '507f1f77bcf86cd799439011';

        // DIRECT DATABASE CHECK: Bypass any helper functions to verify exact counts
        // This ensures we're getting the raw data directly
        console.log(`🔍 Direct DB check for user: ${userId}`);

        // Check if userId is valid ObjectId
        let userIdQuery;
        try {
            userIdQuery = mongoose.Types.ObjectId(userId);
        } catch (e) {
            console.warn(`Invalid ObjectId format for userId: ${userId}`);
            userIdQuery = userId;
        }

        // Direct query for total meetings
        const directTotalMeetings = await Meeting.countDocuments({
            $or: [
                { createdBy: userIdQuery },
                { userId: userIdQuery }
            ]
        });

        // Direct query for meeting type count
        const directMeetingTypeCount = await MeetingTypeDefinition.countDocuments({
            $or: [
                { createdBy: userIdQuery },
                { userId: userIdQuery }
            ]
        });

        // Direct query for all meetings
        const actualMeetings = await Meeting.find({
            $or: [
                { createdBy: userIdQuery },
                { userId: userIdQuery }
            ]
        }).select('_id title');

        console.log(`🔢 DIRECT DB COUNT: Total meetings = ${directTotalMeetings}`);
        console.log(`🔢 DIRECT DB COUNT: Meeting types = ${directMeetingTypeCount}`);
        console.log(`📋 Actual meetings in DB: ${actualMeetings.length}`);
        if (actualMeetings.length > 0) {
            console.log(`Meeting examples: ${actualMeetings.slice(0, 3).map(m => m._id).join(', ')}`);
        } else {
            console.log(`NO MEETINGS FOUND IN DATABASE FOR USER ${userId}`);
        }

        // Now use the getFreshDashboardStats helper function to get fresh dashboard stats
        // This ensures we're always getting the latest data from the database
        const statistics = await getFreshDashboardStats(userId, true);

        // Add direct DB counts to response for comparison
        res.json({
            success: true,
            data: {
                statistics,
                _debug: {
                    directTotalMeetings,
                    directMeetingTypeCount,
                    actualMeetingIds: actualMeetings.map(m => m._id),
                    timestamp: new Date().toISOString()
                }
            }
        });
    } catch (error) {
        console.error('Dashboard stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching dashboard statistics',
            error: error.message
        });
    }
};

// @desc    Get recent activity
// @route   GET /api/v1/dashboard/recent-activity  
// @access  Private
const getRecentActivity = async (req, res, next) => {
    try {
        // Get real user ID from request
        const userId = req.user?._id;
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Authentication required'
            });
        }
        const limit = parseInt(req.query.limit) || 10;

        const recentMeetings = await Meeting.find({
            $or: [
                { createdBy: userId },
                { userId: userId }
            ]
        })
            .populate('meetingType', 'name color')
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean({ virtuals: true });

        const activities = recentMeetings.map(meeting => ({
            id: meeting._id,
            type: 'meeting',
            title: meeting.title,
            description: `Meeting scheduled for ${meeting.date || meeting.formattedDate} at ${meeting.time || meeting.formattedTime}`,
            timestamp: meeting.createdAt,
            status: meeting.status,
            meetingType: meeting.meetingType
        }));

        res.json({
            success: true,
            data: { activities }
        });
    } catch (error) {
        console.error('Recent activity error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fetching recent activity'
        });
    }
};

module.exports = {
    getDashboardStats: getDashboardStatsController,
    getRecentActivity
};
