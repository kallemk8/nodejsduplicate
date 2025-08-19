/**
 * Template utilities for safely handling undefined values in email templates
 */

/**
 * Safely get a value from an object, with fallback for undefined or null values
 * @param {*} value - The value to check
 * @param {string} fallback - Fallback value if value is undefined/null
 * @returns {string} - The value or fallback
 */
const safeValue = (value, fallback = '') => {
    return value !== undefined && value !== null ? value : fallback;
};

/**
 * Conditionally include a section of HTML if the condition is true
 * @param {boolean} condition - Condition to check
 * @param {string} html - HTML content to include if condition is true
 * @returns {string} - HTML content or empty string
 */
const conditionalHtml = (condition, html) => {
    return condition ? html : '';
};

/**
 * Format a template using an object of values with fallbacks
 * @param {string} template - Template string with ${key} placeholders
 * @param {object} values - Object with values to replace placeholders
 * @returns {string} - Formatted string with placeholders replaced
 */
const formatTemplate = (template, values = {}) => {
    return template.replace(/\${([^}]+)}/g, (match, key) => {
        // Handle conditional rendering or nested properties
        if (key.includes('?')) {
            const [condKey, thenValue, elseValue = ''] = key.split('?').map(s => s.trim());
            const condition = !!values[condKey];
            return condition ? (thenValue || '') : (elseValue || '');
        }

        // Handle nested properties
        if (key.includes('.')) {
            const parts = key.split('.');
            let value = values;
            for (const part of parts) {
                value = value && typeof value === 'object' ? value[part] : undefined;
            }
            return safeValue(value);
        }

        // Handle simple keys
        return safeValue(values[key]);
    });
};

module.exports = {
    safeValue,
    conditionalHtml,
    formatTemplate
};
