// Backend Timezone Service for Geolocation-based Timezone Detection
// Handles API requests for timezone data and integrates with frontend geolocation service

const axios = require('axios');

class BackendTimezoneService {
    constructor() {
        this.countryTimezoneMap = this.getCountryTimezoneMap();
    }

    // Country to timezone mapping (matches frontend service)
    getCountryTimezoneMap() {
        return {
            // India
            'IN': 'Asia/Kolkata',
            // United States (multiple timezones, default to Eastern)
            'US': 'America/New_York',
            // United Kingdom
            'GB': 'Europe/London',
            'UK': 'Europe/London',
            // Canada (multiple timezones, default to Eastern)
            'CA': 'America/Toronto',
            // Australia (multiple timezones, default to Sydney)
            'AU': 'Australia/Sydney',
            // Germany
            'DE': 'Europe/Berlin',
            // France
            'FR': 'Europe/Paris',
            // Japan
            'JP': 'Asia/Tokyo',
            // China
            'CN': 'Asia/Shanghai',
            // Brazil (multiple timezones, default to Sao Paulo)
            'BR': 'America/Sao_Paulo',
            // Mexico (multiple timezones, default to Mexico City)
            'MX': 'America/Mexico_City',
            // Russia (multiple timezones, default to Moscow)
            'RU': 'Europe/Moscow',
            // South Korea
            'KR': 'Asia/Seoul',
            // Singapore
            'SG': 'Asia/Singapore',
            // Thailand
            'TH': 'Asia/Bangkok',
            // Indonesia (multiple timezones, default to Jakarta)
            'ID': 'Asia/Jakarta',
            // Malaysia
            'MY': 'Asia/Kuala_Lumpur',
            // Philippines
            'PH': 'Asia/Manila',
            // Vietnam
            'VN': 'Asia/Ho_Chi_Minh',
            // UAE
            'AE': 'Asia/Dubai',
            // Saudi Arabia
            'SA': 'Asia/Riyadh',
            // South Africa
            'ZA': 'Africa/Johannesburg',
            // Egypt
            'EG': 'Africa/Cairo',
            // Nigeria
            'NG': 'Africa/Lagos',
            // Argentina
            'AR': 'America/Argentina/Buenos_Aires',
            // Chile
            'CL': 'America/Santiago',
            // Colombia
            'CO': 'America/Bogota',
            // Peru
            'PE': 'America/Lima',
            // Venezuela
            'VE': 'America/Caracas',
            // Turkey
            'TR': 'Europe/Istanbul',
            // Israel
            'IL': 'Asia/Jerusalem',
            // Netherlands
            'NL': 'Europe/Amsterdam',
            // Italy
            'IT': 'Europe/Rome',
            // Spain
            'ES': 'Europe/Madrid',
            // Switzerland
            'CH': 'Europe/Zurich',
            // Sweden
            'SE': 'Europe/Stockholm',
            // Norway
            'NO': 'Europe/Oslo',
            // Denmark
            'DK': 'Europe/Copenhagen',
            // Finland
            'FI': 'Europe/Helsinki',
            // Poland
            'PL': 'Europe/Warsaw',
            // Czech Republic
            'CZ': 'Europe/Prague',
            // Hungary
            'HU': 'Europe/Budapest',
            // Romania
            'RO': 'Europe/Bucharest',
            // Greece
            'GR': 'Europe/Athens',
            // Portugal
            'PT': 'Europe/Lisbon',
            // Ireland
            'IE': 'Europe/Dublin',
            // Belgium
            'BE': 'Europe/Brussels',
            // Austria
            'AT': 'Europe/Vienna',
            // Luxembourg
            'LU': 'Europe/Luxembourg',
            // New Zealand
            'NZ': 'Pacific/Auckland',
            // Default fallback
            'DEFAULT': 'America/New_York'
        };
    }

    // Get timezone by country code
    getTimezoneByCountry(countryCode) {
        return this.countryTimezoneMap[countryCode?.toUpperCase()] || this.countryTimezoneMap['DEFAULT'];
    }

    // Format timezone for display (server-side)
    formatTimezoneDisplay(countryName, timezone) {
        if (!countryName || !timezone) {
            return {
                value: 'America/New_York',
                label: 'United States – America/New_York',
                country: 'United States',
                timezone: 'America/New_York'
            };
        }

        return {
            value: timezone,
            label: `${countryName} – ${timezone}`,
            country: countryName,
            timezone: timezone
        };
    }

    // Server-side reverse geocoding using coordinates
    async getCountryFromCoordinates(latitude, longitude) {
        try {
            console.log(`🌍 [Backend] Reverse geocoding coordinates: ${latitude}, ${longitude}`);

            // Use OpenStreetMap Nominatim API
            const response = await axios.get(
                `https://nominatim.openstreetmap.org/reverse`,
                {
                    params: {
                        format: 'json',
                        lat: latitude,
                        lon: longitude,
                        zoom: 3,
                        addressdetails: 1
                    },
                    headers: {
                        'User-Agent': 'MeetSlot.ai Calendar Application Backend'
                    },
                    timeout: 10000
                }
            );

            if (response.data && response.data.address) {
                const countryCode = response.data.address.country_code?.toUpperCase();
                const countryName = response.data.address.country;

                console.log(`✅ [Backend] Country detected: ${countryName} (${countryCode})`);

                return {
                    success: true,
                    countryCode,
                    countryName,
                    city: response.data.address.city || response.data.address.town || response.data.address.village,
                    region: response.data.address.state || response.data.address.region,
                    address: response.data.address
                };
            } else {
                throw new Error('No country information found in geocoding response');
            }
        } catch (error) {
            console.error('❌ [Backend] Reverse geocoding error:', error.message);

            // Try backup method
            try {
                return await this.getCountryFromCoordinatesBackup(latitude, longitude);
            } catch (backupError) {
                console.error('❌ [Backend] Backup geocoding also failed:', backupError.message);
                throw new Error(`Geocoding failed: ${error.message}`);
            }
        }
    }

    // Backup geocoding service
    async getCountryFromCoordinatesBackup(latitude, longitude) {
        try {
            console.log(`🌐 [Backend] Trying backup geocoding for: ${latitude}, ${longitude}`);

            // Use ipgeolocation.io API (backup)
            const response = await axios.get(
                `https://api.ipgeolocation.io/ipgeo`,
                {
                    params: {
                        apiKey: 'demo', // Using demo key, replace with actual key if needed
                        lat: latitude,
                        long: longitude
                    },
                    timeout: 5000
                }
            );

            if (response.data && response.data.country_code2) {
                console.log(`✅ [Backend] Backup geocoding successful: ${response.data.country_name}`);

                return {
                    success: true,
                    countryCode: response.data.country_code2.toUpperCase(),
                    countryName: response.data.country_name,
                    city: response.data.city,
                    region: response.data.state_prov
                };
            } else {
                throw new Error('No country information found in backup geocoding response');
            }
        } catch (error) {
            console.error('❌ [Backend] Backup geocoding error:', error.message);
            throw error;
        }
    }

    // Get timezone information from IP address (fallback method)
    async getTimezoneFromIP(ipAddress = null) {
        try {
            console.log('🌐 [Backend] Attempting IP-based timezone detection...');

            // Use WorldTimeAPI to get timezone from IP
            const url = ipAddress ?
                `http://worldtimeapi.org/api/ip/${ipAddress}` :
                'http://worldtimeapi.org/api/ip';

            const response = await axios.get(url, { timeout: 5000 });

            if (response.data && response.data.timezone) {
                console.log(`✅ [Backend] Timezone from IP: ${response.data.timezone}`);

                // Extract country information from timezone
                const timezoneParts = response.data.timezone.split('/');
                let countryName = timezoneParts[0];

                // Map common timezone prefixes to regions
                const regionMap = {
                    'America': 'United States',
                    'Europe': 'Europe',
                    'Asia': 'Asia',
                    'Australia': 'Australia',
                    'Africa': 'Africa',
                    'Pacific': 'Pacific'
                };

                countryName = regionMap[countryName] || countryName;

                return {
                    success: true,
                    timezone: response.data.timezone,
                    country: countryName,
                    method: 'ip'
                };
            } else {
                throw new Error('No timezone information found in IP response');
            }
        } catch (error) {
            console.error('❌ [Backend] IP-based timezone detection error:', error.message);
            throw error;
        }
    }

    // Process geolocation data from frontend and determine timezone
    async processGeolocationData(locationData) {
        try {
            console.log('🔄 [Backend] Processing geolocation data:', locationData);

            let result = {
                success: false,
                timezone: null,
                location: {},
                method: 'default'
            };

            // Method 1: Use coordinates if available
            if (locationData.coordinates && locationData.coordinates.latitude && locationData.coordinates.longitude) {
                try {
                    const countryInfo = await this.getCountryFromCoordinates(
                        locationData.coordinates.latitude,
                        locationData.coordinates.longitude
                    );

                    if (countryInfo.success) {
                        const timezone = this.getTimezoneByCountry(countryInfo.countryCode);
                        const timezoneDisplay = this.formatTimezoneDisplay(countryInfo.countryName, timezone);

                        result = {
                            success: true,
                            timezone: timezoneDisplay,
                            location: {
                                country: countryInfo.countryName,
                                countryCode: countryInfo.countryCode,
                                city: countryInfo.city,
                                region: countryInfo.region,
                                coordinates: locationData.coordinates,
                                detectionMethod: 'geolocation',
                                detectedAt: new Date(),
                                accuracy: locationData.accuracy || null
                            },
                            method: 'geolocation'
                        };

                        console.log('✅ [Backend] Geolocation processing successful');
                        return result;
                    }
                } catch (geoError) {
                    console.log('⚠️ [Backend] Coordinate-based processing failed:', geoError.message);
                }
            }

            // Method 2: Use provided country information
            if (locationData.country && locationData.countryCode) {
                const timezone = this.getTimezoneByCountry(locationData.countryCode);
                const timezoneDisplay = this.formatTimezoneDisplay(locationData.country, timezone);

                result = {
                    success: true,
                    timezone: timezoneDisplay,
                    location: {
                        country: locationData.country,
                        countryCode: locationData.countryCode,
                        city: locationData.city || null,
                        region: locationData.region || null,
                        coordinates: locationData.coordinates || {},
                        detectionMethod: locationData.method || 'provided',
                        detectedAt: new Date(),
                        accuracy: locationData.accuracy || null
                    },
                    method: locationData.method || 'provided'
                };

                console.log('✅ [Backend] Country-based processing successful');
                return result;
            }

            // Method 3: Use provided timezone directly
            if (locationData.timezone) {
                // Try to extract country from timezone name
                const timezoneParts = locationData.timezone.split('/');
                let countryName = timezoneParts[0];

                const regionMap = {
                    'America': 'United States',
                    'Europe': 'Europe',
                    'Asia': 'Asia',
                    'Australia': 'Australia',
                    'Africa': 'Africa',
                    'Pacific': 'Pacific'
                };

                countryName = regionMap[countryName] || countryName;
                const timezoneDisplay = this.formatTimezoneDisplay(countryName, locationData.timezone);

                result = {
                    success: true,
                    timezone: timezoneDisplay,
                    location: {
                        country: countryName,
                        countryCode: null,
                        city: null,
                        region: null,
                        coordinates: {},
                        detectionMethod: 'timezone_direct',
                        detectedAt: new Date(),
                        accuracy: null
                    },
                    method: 'timezone_direct'
                };

                console.log('✅ [Backend] Timezone-based processing successful');
                return result;
            }

            // Fallback: Default timezone
            console.log('⚠️ [Backend] Using default timezone fallback');
            const defaultTimezone = this.formatTimezoneDisplay('United States', 'America/New_York');

            result = {
                success: false,
                timezone: defaultTimezone,
                location: {
                    country: 'United States',
                    countryCode: 'US',
                    city: null,
                    region: null,
                    coordinates: {},
                    detectionMethod: 'default',
                    detectedAt: new Date(),
                    accuracy: null
                },
                method: 'default',
                fallback: true
            };

            return result;

        } catch (error) {
            console.error('❌ [Backend] Error processing geolocation data:', error);

            // Return default timezone
            const defaultTimezone = this.formatTimezoneDisplay('United States', 'America/New_York');
            return {
                success: false,
                timezone: defaultTimezone,
                location: {
                    country: 'United States',
                    countryCode: 'US',
                    city: null,
                    region: null,
                    coordinates: {},
                    detectionMethod: 'error_fallback',
                    detectedAt: new Date(),
                    accuracy: null
                },
                method: 'error_fallback',
                error: error.message
            };
        }
    }

    // Get all available timezones for dropdown selection
    getAllTimezones() {
        const timezones = Object.entries(this.countryTimezoneMap)
            .filter(([key]) => key !== 'DEFAULT')
            .map(([countryCode, timezone]) => {
                // Get country name from a reverse lookup or predefined mapping
                const countryNames = {
                    'IN': 'India',
                    'US': 'United States',
                    'GB': 'United Kingdom',
                    'UK': 'United Kingdom',
                    'CA': 'Canada',
                    'AU': 'Australia',
                    'DE': 'Germany',
                    'FR': 'France',
                    'JP': 'Japan',
                    'CN': 'China',
                    'BR': 'Brazil',
                    'MX': 'Mexico',
                    'RU': 'Russia',
                    'KR': 'South Korea',
                    'SG': 'Singapore',
                    'TH': 'Thailand',
                    'ID': 'Indonesia',
                    'MY': 'Malaysia',
                    'PH': 'Philippines',
                    'VN': 'Vietnam',
                    'AE': 'UAE',
                    'SA': 'Saudi Arabia',
                    'ZA': 'South Africa',
                    'EG': 'Egypt',
                    'NG': 'Nigeria',
                    'AR': 'Argentina',
                    'CL': 'Chile',
                    'CO': 'Colombia',
                    'PE': 'Peru',
                    'VE': 'Venezuela',
                    'TR': 'Turkey',
                    'IL': 'Israel',
                    'NL': 'Netherlands',
                    'IT': 'Italy',
                    'ES': 'Spain',
                    'CH': 'Switzerland',
                    'SE': 'Sweden',
                    'NO': 'Norway',
                    'DK': 'Denmark',
                    'FI': 'Finland',
                    'PL': 'Poland',
                    'CZ': 'Czech Republic',
                    'HU': 'Hungary',
                    'RO': 'Romania',
                    'GR': 'Greece',
                    'PT': 'Portugal',
                    'IE': 'Ireland',
                    'BE': 'Belgium',
                    'AT': 'Austria',
                    'LU': 'Luxembourg',
                    'NZ': 'New Zealand'
                };

                const countryName = countryNames[countryCode] || countryCode;

                return {
                    value: timezone,
                    label: `${countryName} – ${timezone}`,
                    country: countryName,
                    countryCode: countryCode,
                    timezone: timezone
                };
            })
            .sort((a, b) => a.country.localeCompare(b.country));

        return timezones;
    }

    // Validate timezone string
    isValidTimezone(timezone) {
        try {
            Intl.DateTimeFormat(undefined, { timeZone: timezone });
            return true;
        } catch (error) {
            return false;
        }
    }
}

// Create and export singleton instance
const backendTimezoneService = new BackendTimezoneService();
module.exports = backendTimezoneService;
