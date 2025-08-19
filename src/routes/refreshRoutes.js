const express = require('express');
const router = express.Router();
const { getFreshDashboardStats } = require('../utils/dashboardStatsHelper');

// @desc    Force refresh dashboard data
// @route   GET /api/v1/refresh/dashboard
// @access  Private
router.get('/dashboard', async (req, res) => {
    try {
        if (!req.user || !req.user._id) {
            return res.status(401).json({
                success: false,
                message: 'Authentication required'
            });
        }

        // Get fresh dashboard statistics
        const userId = req.user._id;
        const dashboardStats = await getFreshDashboardStats(userId, true);

        console.log('Manual dashboard refresh requested by user:', userId);

        res.json({
            success: true,
            message: 'Dashboard data refreshed successfully',
            timestamp: new Date().toISOString(),
            data: {
                statistics: dashboardStats
            }
        });
    } catch (error) {
        console.error('Dashboard refresh error:', error);
        res.status(500).json({
            success: false,
            message: 'Error refreshing dashboard data',
            error: error.message
        });
    }
});

module.exports = router;
