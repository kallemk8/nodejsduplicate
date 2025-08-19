const Meeting = require('../models/Meeting');
const MeetingTypeDefinition = require('../models/MeetingTypeDefinition');
const mongoose = require('mongoose');

/**
 * Gets dashboard statistics for a specific user
 * @param {string} userId - The user ID to get stats for
 * @param {boolean} formatForFrontend - Whether to format the stats for frontend display
 * @param {boolean} forceFreshData - Whether to force a fresh database query (bypassing caches)
 * @returns {Object} Dashboard statistics
 */
async function getDashboardStats(userId, formatForFrontend = false, forceFreshData = true) {
    // Add cache-busting timestamp to ensure fresh data
    const cacheBust = new Date().getTime();

    // Force database to bypass any caching
    if (forceFreshData) {
        try {
            // Force index sync to ensure we have the latest indexes
            await Meeting.syncIndexes();
            // Refresh the connection if needed
            if (mongoose.connection.readyState === 1) {
                console.log('💫 Refreshing MongoDB connection for fresh data');
                await mongoose.connection.db.command({ ping: 1 });
            }
        } catch (e) {
            console.warn('Database refresh failed:', e.message);
        }
    }

    // Convert userId to proper ObjectId if needed
    let userIdQuery;
    try {
        userIdQuery = new mongoose.Types.ObjectId(userId);
        console.log(`Using ObjectId format for userId: ${userIdQuery}`);
    } catch (e) {
        console.warn(`Invalid ObjectId format for userId: ${userId}, using as is`);
        userIdQuery = userId;
    }

    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    // Log date range for debugging
    console.log(`Getting dashboard stats for user ${userId} - Week range: ${startOfWeek.toISOString()} to ${endOfWeek.toISOString()} (cache: ${cacheBust})`);

    // Directly check what meetings exist first for debugging
    const existingMeetings = await Meeting.find({
        $or: [
            { createdBy: userIdQuery },
            { userId: userIdQuery }
        ]
    }).select('_id title');

    console.log(`📋 Found ${existingMeetings.length} actual meetings for user ${userId}`);
    if (existingMeetings.length > 0) {
        console.log(`  Example meeting IDs: ${existingMeetings.slice(0, 3).map(m => m._id).join(', ')}`);
    }

    // Get counts from database
    const [
        totalMeetings,
        weeklyMeetings,
        totalMeetingTypes,
        totalBookingsResult
    ] = await Promise.all([
        // Count meetings with both field name possibilities
        Meeting.countDocuments({
            $or: [
                { createdBy: userIdQuery },
                { userId: userIdQuery }
            ]
        }).exec(), // Force fresh query execution

        // Count this week's meetings - ensuring we're using the right field
        Meeting.countDocuments({
            $or: [
                { createdBy: userIdQuery },
                { userId: userIdQuery }
            ],
            $and: [
                {
                    $or: [
                        { scheduledAt: { $gte: startOfWeek, $lte: endOfWeek } },
                        { date: { $gte: startOfWeek.toISOString().split('T')[0], $lte: endOfWeek.toISOString().split('T')[0] } }
                    ]
                }
            ]
        }).exec(), // Force fresh query execution

        // Count meeting types
        MeetingTypeDefinition.countDocuments({
            $or: [
                { createdBy: userIdQuery },
                { userId: userIdQuery }
            ]
        }).exec(), // Force fresh query execution

        // Sum total bookings
        MeetingTypeDefinition.aggregate([
            {
                $match: {
                    $or: [
                        { createdBy: userIdQuery },
                        { userId: userIdQuery }
                    ]
                }
            },
            { $group: { _id: null, total: { $sum: '$totalBookings' } } }
        ])
    ]);

    const totalBookings = totalBookingsResult[0]?.total || 0;

    // Log the stats for debugging
    console.log('Dashboard Stats Debug:', {
        userId,
        totalMeetings,
        weeklyMeetings,
        totalMeetingTypes,
        totalBookings
    });

    // If we need the raw stats, return them
    if (!formatForFrontend) {
        return {
            totalMeetings,
            weeklyMeetings,
            totalMeetingTypes,
            totalBookings
        };
    }

    // Format statistics to match the frontend's expected response format
    return [
        {
            title: "Total Meetings",
            value: totalMeetings.toString(),
            icon: "FiCalendar",
            color: "primary"
        },
        {
            title: "This Week",
            value: weeklyMeetings.toString(),
            icon: "FiClock",
            color: "success"
        },
        {
            title: "Total Meeting Types",
            value: totalMeetingTypes.toString(),
            icon: "FiSettings",
            color: "info"
        },
        {
            title: "Total Bookings",
            value: totalBookings.toString(),
            icon: "FiUsers",
            color: "warning"
        }
    ];
}

/**
 * Force clear any cached data and get fresh dashboard statistics
 * @param {string} userId - The user ID to get stats for
 * @param {boolean} formatForFrontend - Whether to format the stats for frontend display
 * @returns {Object} Fresh dashboard statistics
 */
async function getFreshDashboardStats(userId, formatForFrontend = false) {
    console.log(`🧹 Forcing fresh data retrieval for user ${userId}`);

    // Clear any memory caches in the application
    global.dashboardStatsCache = {}; // Clear any global cache that might exist

    // Force connection refresh
    if (mongoose.connection.readyState === 1) {
        await mongoose.connection.db.command({ ping: 1 });
    }

    // Get fresh stats with cache bypass
    return getDashboardStats(userId, formatForFrontend, true);
}

module.exports = {
    getDashboardStats,
    getFreshDashboardStats
};
