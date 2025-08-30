const mongoose = require('mongoose');
const databaseConnection = require('../src/config/database');
const Category = require('../src/models/Category');
const { DEFAULT_CATEGORIES } = require('../src/utils/constants');
const logger = require('../src/utils/logger');

/**
 * Seed default categories
 */
const seedCategories = async () => {
  try {
    logger.info('Seeding default categories...');

    // Check if categories already exist
    const existingCategories = await Category.countDocuments();
    if (existingCategories > 0) {
      logger.info('Categories already exist, skipping seed');
      return;
    }

    // Create default categories
    const categories = await Category.insertMany(DEFAULT_CATEGORIES);
    
    logger.info(`Successfully seeded ${categories.length} categories`, {
      categories: categories.map(cat => ({ name: cat.name, slug: cat.slug }))
    });

    return categories;
  } catch (error) {
    logger.error('Failed to seed categories:', error);
    throw error;
  }
};

/**
 * Main seed function
 */
const seed = async () => {
  try {
    logger.info('Starting database seeding...');

    // Connect to database
    await databaseConnection.connect();

    // Seed categories
    await seedCategories();

    logger.info('Database seeding completed successfully');
  } catch (error) {
    logger.error('Database seeding failed:', error);
    process.exit(1);
  } finally {
    // Close database connection
    await databaseConnection.disconnect();
  }
};

// Run seed if this file is executed directly
if (require.main === module) {
  seed();
}

module.exports = {
  seed,
  seedCategories
};
