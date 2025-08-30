const express = require('express');
const config = require('../config/environment');

const router = express.Router();

// Import route modules
const authRoutes = require('./auth');
const userRoutes = require('./users');
const prayerRoutes = require('./prayers');
const eventRoutes = require('./events');
const lightRoutes = require('./lights');
const globeRoutes = require('./globe');
const searchRoutes = require('./search');
const healthRoutes = require('./health');
const newsRoutes = require('./news');

// Mount routes
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/prayers', prayerRoutes);
router.use('/events', eventRoutes);
router.use('/lights', lightRoutes);
router.use('/globe', globeRoutes);
router.use('/search', searchRoutes);
router.use('/health', healthRoutes);
router.use('/news', newsRoutes);

// API info endpoint
router.get('/', (req, res) => {
  res.json({
    name: 'iPray Backend API',
    version: '1.0.0',
    status: 'active',
    version: config.API_VERSION,
    environment: config.NODE_ENV,
    endpoints: {
      auth: '/api/auth',
      users: '/api/users',
      prayers: '/api/prayers',
      events: '/api/events',
      lights: '/api/lights',
      globe: '/api/globe',
      search: '/api/search',
      health: '/api/health'
    },
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
