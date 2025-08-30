/**
 * Date utility functions for the iPray application
 */

/**
 * Get current timestamp in ISO format
 * @returns {string} - ISO timestamp
 */
const getCurrentTimestamp = () => {
  return new Date().toISOString();
};

/**
 * Add days to a date
 * @param {Date} date - Base date
 * @param {number} days - Number of days to add
 * @returns {Date} - New date
 */
const addDays = (date, days) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

/**
 * Add hours to a date
 * @param {Date} date - Base date
 * @param {number} hours - Number of hours to add
 * @returns {Date} - New date
 */
const addHours = (date, hours) => {
  const result = new Date(date);
  result.setHours(result.getHours() + hours);
  return result;
};

/**
 * Add minutes to a date
 * @param {Date} date - Base date
 * @param {number} minutes - Number of minutes to add
 * @returns {Date} - New date
 */
const addMinutes = (date, minutes) => {
  const result = new Date(date);
  result.setMinutes(result.getMinutes() + minutes);
  return result;
};

/**
 * Check if a date is in the past
 * @param {Date} date - Date to check
 * @returns {boolean} - Whether the date is in the past
 */
const isPast = (date) => {
  return new Date(date) < new Date();
};

/**
 * Check if a date is in the future
 * @param {Date} date - Date to check
 * @returns {boolean} - Whether the date is in the future
 */
const isFuture = (date) => {
  return new Date(date) > new Date();
};

/**
 * Get the difference between two dates in milliseconds
 * @param {Date} date1 - First date
 * @param {Date} date2 - Second date
 * @returns {number} - Difference in milliseconds
 */
const getDifferenceInMs = (date1, date2) => {
  return Math.abs(new Date(date1) - new Date(date2));
};

/**
 * Get the difference between two dates in days
 * @param {Date} date1 - First date
 * @param {Date} date2 - Second date
 * @returns {number} - Difference in days
 */
const getDifferenceInDays = (date1, date2) => {
  const diffInMs = getDifferenceInMs(date1, date2);
  return Math.floor(diffInMs / (1000 * 60 * 60 * 24));
};

/**
 * Get the difference between two dates in hours
 * @param {Date} date1 - First date
 * @param {Date} date2 - Second date
 * @returns {number} - Difference in hours
 */
const getDifferenceInHours = (date1, date2) => {
  const diffInMs = getDifferenceInMs(date1, date2);
  return Math.floor(diffInMs / (1000 * 60 * 60));
};

/**
 * Format date for display
 * @param {Date} date - Date to format
 * @param {string} locale - Locale for formatting
 * @returns {string} - Formatted date string
 */
const formatDate = (date, locale = 'en-US') => {
  return new Date(date).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};

/**
 * Format datetime for display
 * @param {Date} date - Date to format
 * @param {string} locale - Locale for formatting
 * @returns {string} - Formatted datetime string
 */
const formatDateTime = (date, locale = 'en-US') => {
  return new Date(date).toLocaleString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

/**
 * Get relative time string (e.g., "2 hours ago", "in 3 days")
 * @param {Date} date - Date to compare
 * @param {Date} baseDate - Base date for comparison (defaults to now)
 * @returns {string} - Relative time string
 */
const getRelativeTime = (date, baseDate = new Date()) => {
  const diffInMs = new Date(date) - new Date(baseDate);
  const absDiffInMs = Math.abs(diffInMs);
  
  const minute = 1000 * 60;
  const hour = minute * 60;
  const day = hour * 24;
  const week = day * 7;
  const month = day * 30;
  const year = day * 365;
  
  const isFuture = diffInMs > 0;
  const prefix = isFuture ? 'in ' : '';
  const suffix = isFuture ? '' : ' ago';
  
  if (absDiffInMs < minute) {
    return 'just now';
  } else if (absDiffInMs < hour) {
    const minutes = Math.floor(absDiffInMs / minute);
    return `${prefix}${minutes} minute${minutes > 1 ? 's' : ''}${suffix}`;
  } else if (absDiffInMs < day) {
    const hours = Math.floor(absDiffInMs / hour);
    return `${prefix}${hours} hour${hours > 1 ? 's' : ''}${suffix}`;
  } else if (absDiffInMs < week) {
    const days = Math.floor(absDiffInMs / day);
    return `${prefix}${days} day${days > 1 ? 's' : ''}${suffix}`;
  } else if (absDiffInMs < month) {
    const weeks = Math.floor(absDiffInMs / week);
    return `${prefix}${weeks} week${weeks > 1 ? 's' : ''}${suffix}`;
  } else if (absDiffInMs < year) {
    const months = Math.floor(absDiffInMs / month);
    return `${prefix}${months} month${months > 1 ? 's' : ''}${suffix}`;
  } else {
    const years = Math.floor(absDiffInMs / year);
    return `${prefix}${years} year${years > 1 ? 's' : ''}${suffix}`;
  }
};

/**
 * Check if a date is today
 * @param {Date} date - Date to check
 * @returns {boolean} - Whether the date is today
 */
const isToday = (date) => {
  const today = new Date();
  const checkDate = new Date(date);
  
  return checkDate.getDate() === today.getDate() &&
         checkDate.getMonth() === today.getMonth() &&
         checkDate.getFullYear() === today.getFullYear();
};

/**
 * Check if a date is yesterday
 * @param {Date} date - Date to check
 * @returns {boolean} - Whether the date is yesterday
 */
const isYesterday = (date) => {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const checkDate = new Date(date);
  
  return checkDate.getDate() === yesterday.getDate() &&
         checkDate.getMonth() === yesterday.getMonth() &&
         checkDate.getFullYear() === yesterday.getFullYear();
};

/**
 * Get start of day for a given date
 * @param {Date} date - Input date
 * @returns {Date} - Start of day
 */
const getStartOfDay = (date) => {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
};

/**
 * Get end of day for a given date
 * @param {Date} date - Input date
 * @returns {Date} - End of day
 */
const getEndOfDay = (date) => {
  const result = new Date(date);
  result.setHours(23, 59, 59, 999);
  return result;
};

/**
 * Parse JWT token expiration time
 * @param {string} expiresIn - JWT expires in format (e.g., '15m', '7d', '1h')
 * @returns {Date} - Expiration date
 */
const parseJWTExpiration = (expiresIn) => {
  const now = new Date();
  const unit = expiresIn.slice(-1);
  const value = parseInt(expiresIn.slice(0, -1));
  
  switch (unit) {
    case 's': // seconds
      return addSeconds(now, value);
    case 'm': // minutes
      return addMinutes(now, value);
    case 'h': // hours
      return addHours(now, value);
    case 'd': // days
      return addDays(now, value);
    default:
      throw new Error(`Invalid JWT expiration format: ${expiresIn}`);
  }
};

/**
 * Add seconds to a date
 * @param {Date} date - Base date
 * @param {number} seconds - Number of seconds to add
 * @returns {Date} - New date
 */
const addSeconds = (date, seconds) => {
  const result = new Date(date);
  result.setSeconds(result.getSeconds() + seconds);
  return result;
};

module.exports = {
  getCurrentTimestamp,
  addDays,
  addHours,
  addMinutes,
  addSeconds,
  isPast,
  isFuture,
  getDifferenceInMs,
  getDifferenceInDays,
  getDifferenceInHours,
  formatDate,
  formatDateTime,
  getRelativeTime,
  isToday,
  isYesterday,
  getStartOfDay,
  getEndOfDay,
  parseJWTExpiration
};
